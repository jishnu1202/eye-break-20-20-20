const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');

app.setAppUserModelId('com.eyebreak.202020');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const DEF = { work: 20, brk: 20, sound: true, login: false };
const ICON = path.join(__dirname, 'icon.png');
const PRELOAD = path.join(__dirname, 'preload.js');
const today = () => new Date().toDateString();
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, parseInt(v, 10) || d));
const stateFile = () => path.join(app.getPath('userData'), 'state.json');

let st = { phase: 'idle', running: false, endAt: 0, left: DEF.work * 60000, cfg: Object.assign({}, DEF), count: 0, day: today() };
let win = null, brkWin = null, tray = null, quitting = false, hinted = false, lastTip = '';

function load() {
  try {
    const d = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    st.cfg = Object.assign({}, DEF, d.cfg);
    if (d.day === today()) { st.count = d.count || 0; st.day = d.day; }
  } catch (e) {}
  st.left = st.cfg.work * 60000;
}
function persist() {
  try { fs.writeFileSync(stateFile(), JSON.stringify({ cfg: st.cfg, count: st.count, day: st.day })); } catch (e) {}
}

function tipText() {
  if (st.phase === 'idle') return '20-20-20: not started';
  if (!st.running) return '20-20-20: paused';
  if (st.phase === 'break') return '20-20-20: eye break in progress';
  return '20-20-20: next eye break in ' + Math.max(0, Math.ceil((st.endAt - Date.now()) / 60000)) + ' min';
}
function refreshTip() {
  if (!tray) return;
  const t = tipText();
  if (t !== lastTip) { tray.setToolTip(t); lastTip = t; }
}
function buildMenu() {
  if (!tray) return;
  const go = st.phase === 'idle' ? 'start' : st.running ? 'pause' : 'resume';
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open 20-20-20', click: showWin },
    { label: go === 'start' ? 'Start' : go === 'pause' ? 'Pause' : 'Resume', click: () => act({ a: go }) },
    { label: 'Break now', click: () => act({ a: 'break' }) },
    { type: 'separator' },
    { label: 'Quit', click: () => { quitting = true; app.quit(); } }
  ]));
}
function push() {
  const s = Object.assign({}, st);
  [win, brkWin].forEach((w) => { if (w && !w.isDestroyed()) w.webContents.send('state', s); });
  buildMenu();
  refreshTip();
}

function showWin() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function closeBreak() {
  if (brkWin && !brkWin.isDestroyed()) brkWin.destroy();
  brkWin = null;
}
function showBreak() {
  closeBreak();
  const w = new BrowserWindow({
    width: 520, height: 400, frame: false, resizable: false, alwaysOnTop: true,
    skipTaskbar: true, show: false, center: true, backgroundColor: '#12303A', icon: ICON,
    webPreferences: { preload: PRELOAD }
  });
  brkWin = w;
  w.setAlwaysOnTop(true, 'screen-saver');
  w.loadFile(path.join(__dirname, 'break.html'));
  // showInactive so stray keystrokes in your other window do not land on this one
  w.once('ready-to-show', () => { if (!w.isDestroyed()) w.showInactive(); });
  w.on('closed', () => { if (brkWin === w) brkWin = null; });
}

function startWork() {
  st.phase = 'work';
  st.running = true;
  st.endAt = Date.now() + st.cfg.work * 60000;
  push();
}
function startBreak() {
  st.phase = 'break';
  st.running = true;
  st.endAt = Date.now() + st.cfg.brk * 1000;
  push();
  showBreak();
  try {
    new Notification({ title: 'Eye break', body: 'Look at something 20 feet (6 m) away for ' + st.cfg.brk + ' seconds.', icon: ICON }).show();
  } catch (e) {}
}
function advance() {
  const late = Date.now() - st.endAt;
  if (st.phase === 'work') {
    // If the computer slept through the timer, start fresh instead of nagging on wake.
    if (late > 120000) startWork(); else startBreak();
    return;
  }
  if (late < 5000) {
    const t = today();
    if (st.day !== t) { st.day = t; st.count = 0; }
    st.count++;
    persist();
  }
  const w = brkWin; // let the end chime finish before the window goes
  if (w) setTimeout(() => { if (!w.isDestroyed()) w.destroy(); if (brkWin === w) brkWin = null; }, 1500);
  startWork();
}
function tick() {
  if (st.running && Date.now() >= st.endAt) advance();
  refreshTip();
}

function applyCfg(c) {
  const n = st.cfg;
  if ('work' in c) n.work = clamp(c.work, 1, 120, 20);
  if ('brk' in c) n.brk = clamp(c.brk, 5, 120, 20);
  if ('sound' in c) n.sound = !!c.sound;
  if ('login' in c) {
    n.login = !!c.login;
    try { app.setLoginItemSettings({ openAtLogin: n.login, args: ['--hidden'] }); } catch (e) {}
  }
  if (st.phase === 'idle') st.left = n.work * 60000;
  persist();
  push();
}

function act(m) {
  switch (m.a) {
    case 'start': closeBreak(); startWork(); break;
    case 'pause':
      if (!st.running) break;
      if (st.phase === 'break') { closeBreak(); st.phase = 'work'; st.left = st.cfg.work * 60000; }
      else st.left = Math.max(0, st.endAt - Date.now());
      st.running = false;
      push();
      break;
    case 'resume': st.running = true; st.endAt = Date.now() + st.left; push(); break;
    case 'reset': closeBreak(); st.phase = 'idle'; st.running = false; st.left = st.cfg.work * 60000; push(); break;
    case 'break': startBreak(); break;
    case 'skip': closeBreak(); startWork(); break;
    case 'cfg': applyCfg(m.cfg || {}); break;
  }
}
ipcMain.on('act', (_e, m) => act(m || {}));
ipcMain.handle('get', () => Object.assign({}, st));

function createWindow(hidden) {
  win = new BrowserWindow({
    width: 480, height: 720, minWidth: 380, minHeight: 560, show: false, icon: ICON,
    title: '20-20-20 Eye Break', autoHideMenuBar: true, webPreferences: { preload: PRELOAD }
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => { if (!hidden) win.show(); });
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    if (!hinted) {
      hinted = true;
      try { new Notification({ title: '20-20-20 is still running', body: 'It lives in the system tray near the clock. Right-click the icon to quit.', icon: ICON }).show(); } catch (err) {}
    }
  });
}
function createTray() {
  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 32, height: 32 }));
  tray.on('click', showWin);
  buildMenu();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWin);
  app.on('before-quit', () => { quitting = true; });
  app.on('window-all-closed', () => {});
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    load();
    createWindow(process.argv.includes('--hidden'));
    createTray();
    startWork();
    setInterval(tick, 250);
    powerMonitor.on('resume', tick);
  });
}
