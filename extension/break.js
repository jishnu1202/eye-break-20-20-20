const q = new URLSearchParams(location.search);
const end = +q.get('end'), total = +q.get('total') || 20000;
let ctx = null;
function chime(seq) {
  try {
    ctx = ctx || new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime;
    seq.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * 0.3;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.6);
    });
  } catch (e) {}
}
let sound = true, done = false;
chrome.storage.local.get('st').then((d) => {
  sound = !(d.st && d.st.cfg && d.st.cfg.sound === false);
  if (sound) chime([660, 880]);
});
function tick() {
  const left = Math.max(0, end - Date.now());
  document.getElementById('t').textContent = Math.ceil(left / 1000);
  document.getElementById('bar').style.width = (left / total * 100) + '%';
  if (left === 0 && !done) {
    done = true;
    if (sound) chime([880, 660]);
    setTimeout(() => window.close(), 900);
  }
}
setInterval(tick, 200);
tick();
document.getElementById('skip').onclick = () => { chrome.runtime.sendMessage({ a: 'skip' }); };
