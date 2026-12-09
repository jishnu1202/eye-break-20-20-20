const $ = (id) => document.getElementById(id);
const fmt = (ms) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const send = (m) => chrome.runtime.sendMessage(m);
let st = null, filled = false;

async function load() {
  const d = await chrome.storage.local.get('st');
  st = d.st || { running: false, phase: 'idle', cfg: { work: 20, brk: 20, sound: true }, count: 0 };
  const cfg = st.cfg;
  if (!filled) { $('w').value = cfg.work; $('b').value = cfg.brk; $('snd').checked = cfg.sound !== false; filled = true; }
  render();
}
function render() {
  if (!st) return;
  const cfg = st.cfg;
  const left = st.running ? Math.max(0, st.endAt - Date.now()) : (st.phase === 'idle' ? cfg.work * 60000 : st.left);
  $('time').textContent = fmt(left);
  $('status').textContent = st.phase === 'idle' ? 'Not started.'
    : st.running ? (st.phase === 'work' ? 'Next eye break in' : 'Eye break in progress.') : 'Paused.';
  $('go').textContent = st.phase === 'idle' ? 'Start' : st.running ? 'Pause' : 'Resume';
  $('count').textContent = 'Eye breaks today: ' + (st.day === new Date().toDateString() ? st.count : 0);
}
$('go').onclick = () => send({ a: st.phase === 'idle' ? 'start' : st.running ? 'pause' : 'resume' });
$('reset').onclick = () => send({ a: 'reset' });
$('now').onclick = () => send({ a: 'break' });
function saveCfg() {
  const c = (v, lo, hi, d) => Math.min(hi, Math.max(lo, parseInt(v, 10) || d));
  send({ a: 'cfg', cfg: { work: c($('w').value, 1, 120, 20), brk: c($('b').value, 5, 120, 20), sound: $('snd').checked } });
}
['w', 'b', 'snd'].forEach((id) => $(id).addEventListener('change', saveCfg));
chrome.storage.onChanged.addListener(load);
setInterval(render, 500);
load();
