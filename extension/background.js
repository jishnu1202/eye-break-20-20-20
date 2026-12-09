const DEF = { work: 20, brk: 20, sound: true };
let busy = false;

async function getSt() {
  const d = await chrome.storage.local.get('st');
  const st = Object.assign({ running: false, phase: 'idle', endAt: 0, left: 0, count: 0, day: '', winId: null }, d.st);
  st.cfg = Object.assign({}, DEF, st.cfg);
  if (st.phase === 'idle') st.left = st.cfg.work * 60000;
  return st;
}

function badgeText(st) {
  if (!st.running && st.phase === 'idle') return '';
  if (!st.running) return '||';
  if (st.phase === 'break') return 'rest';
  return String(Math.max(0, Math.ceil((st.endAt - Date.now()) / 60000)));
}
async function badge(st) {
  st = st || await getSt();
  await chrome.action.setBadgeText({ text: badgeText(st) });
  await chrome.action.setBadgeBackgroundColor({ color: '#1F6F80' });
}
async function setSt(st) {
  await chrome.storage.local.set({ st });
  await badge(st);
}
async function closeBreak(st) {
  if (st.winId != null) { try { await chrome.windows.remove(st.winId); } catch (e) {} }
  st.winId = null;
}

async function startWork(st) {
  st.phase = 'work';
  st.running = true;
  st.endAt = Date.now() + st.cfg.work * 60000;
  await chrome.alarms.create('phase', { when: st.endAt });
  await setSt(st);
}

async function startBreak(st) {
  const ms = st.cfg.brk * 1000;
  st.phase = 'break';
  st.running = true;
  st.endAt = Date.now() + ms;
  const end = st.endAt;
  await chrome.alarms.create('phase', { when: end });
  setTimeout(() => advance(end), ms + 300);
  chrome.notifications.create('eyebreak', {
    type: 'basic',
    iconUrl: 'icon128.png',
    title: 'Eye break',
    message: 'Look at something 20 feet (6 m) away for ' + st.cfg.brk + ' seconds.',
    priority: 2
  });
  try {
    const w = await chrome.windows.create({
      url: 'break.html?end=' + end + '&total=' + ms,
      type: 'popup', width: 440, height: 340, focused: true
    });
    st.winId = w.id;
  } catch (e) {}
  await setSt(st);
}

async function advance(expected) {
  if (busy) return;
  busy = true;
  try {
    const st = await getSt();
    if (!st.running || st.phase === 'idle') return;
    if (expected && st.endAt !== expected) return;
    if (Date.now() < st.endAt - 500) return;
    const late = Date.now() - st.endAt;
    if (st.phase === 'work') {
      // If the laptop slept through the timer, start fresh instead of nagging on wake.
      if (late > 120000) await startWork(st); else await startBreak(st);
    } else {
      const id = st.winId;
      st.winId = null;
      if (id != null) setTimeout(() => chrome.windows.remove(id).catch(() => {}), 2000);
      if (late < 5000) {
        const today = new Date().toDateString();
        if (st.day !== today) { st.day = today; st.count = 0; }
        st.count++;
      }
      await startWork(st);
    }
  } finally {
    busy = false;
  }
}

async function handle(m) {
  const st = await getSt();
  switch (m.a) {
    case 'start':
      await startWork(st); break;
    case 'pause':
      if (!st.running) break;
      await chrome.alarms.clear('phase');
      if (st.phase === 'break') { await closeBreak(st); st.phase = 'work'; st.left = st.cfg.work * 60000; }
      else st.left = Math.max(0, st.endAt - Date.now());
      st.running = false;
      await setSt(st); break;
    case 'resume':
      st.running = true;
      st.endAt = Date.now() + st.left;
      await chrome.alarms.create('phase', { when: st.endAt });
      await setSt(st); break;
    case 'reset':
      await chrome.alarms.clear('phase');
      await closeBreak(st);
      st.phase = 'idle'; st.running = false; st.left = st.cfg.work * 60000;
      await setSt(st); break;
    case 'break':
      await closeBreak(st); await startBreak(st); break;
    case 'skip':
      await closeBreak(st); await startWork(st); break;
    case 'cfg':
      st.cfg = Object.assign({}, st.cfg, m.cfg);
      if (st.phase === 'idle') st.left = st.cfg.work * 60000;
      await setSt(st); break;
  }
}

chrome.runtime.onMessage.addListener((m, _s, send) => {
  handle(m).then(() => send({ ok: true }));
  return true;
});
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'phase') advance();
  if (a.name === 'badge') badge();
});
chrome.runtime.onInstalled.addListener(async () => {
  chrome.alarms.create('badge', { periodInMinutes: 1 });
  await startWork(await getSt());
});
chrome.runtime.onStartup.addListener(async () => {
  chrome.alarms.create('badge', { periodInMinutes: 1 });
  const st = await getSt();
  if (st.running) await startWork(st); else await badge(st);
});
