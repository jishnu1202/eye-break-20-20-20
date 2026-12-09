const $ = (id) => document.getElementById(id);
const fmt = (ms) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
let st = null, filled = false;

function render() {
  if (!st) return;
  const c = st.cfg;
  const left = st.running ? Math.max(0, st.endAt - Date.now()) : (st.phase === 'idle' ? c.work * 60000 : st.left);
  const p = st.phase === 'work' ? Math.min(1, Math.max(0, 1 - left / (c.work * 60000))) : 0;
  $('sun').style.left = (p * 100) + '%';
  $('sun').style.bottom = (16 + Math.sin(Math.PI * p) * 50) + 'px';
  $('time').textContent = fmt(left);
  $('status').textContent = st.phase === 'idle' ? 'Press start, then get on with your work.'
    : st.running ? (st.phase === 'work' ? 'Focus time. Your eye break begins when the sun sets.' : 'Eye break in progress.') : 'Paused.';
  $('go').textContent = st.phase === 'idle' ? 'Start' : st.running ? 'Pause' : 'Resume';
  $('count').textContent = 'Eye breaks completed today: ' + (st.day === new Date().toDateString() ? st.count : 0);
  document.title = st.phase === 'idle' ? '20-20-20 Eye Break' : fmt(left) + ' | 20-20-20';
}
function setState(s) {
  st = s;
  if (!filled) {
    $('w').value = s.cfg.work; $('b').value = s.cfg.brk;
    $('snd').checked = s.cfg.sound !== false; $('login').checked = !!s.cfg.login;
    filled = true;
  }
  render();
}
$('go').onclick = () => window.eye.act(st.phase === 'idle' ? 'start' : st.running ? 'pause' : 'resume');
$('reset').onclick = () => window.eye.act('reset');
$('now').onclick = () => window.eye.act('break');
function saveCfg() {
  window.eye.act('cfg', { work: $('w').value, brk: $('b').value, sound: $('snd').checked, login: $('login').checked });
}
['w', 'b', 'snd', 'login'].forEach((id) => $(id).addEventListener('change', saveCfg));
window.eye.get().then(setState);
window.eye.onState((s) => { st = s; render(); });
setInterval(render, 250);
