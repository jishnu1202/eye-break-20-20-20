let end = 0, total = 1, sound = true, done = false, ctx = null;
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
window.eye.get().then((s) => {
  if (s.phase !== 'break') return;
  end = s.endAt; total = s.cfg.brk * 1000; sound = s.cfg.sound !== false;
  if (sound) chime([660, 880]);
});
function tick() {
  if (!end) return;
  const left = Math.max(0, end - Date.now());
  document.getElementById('t').textContent = Math.ceil(left / 1000);
  document.getElementById('bar').style.width = (left / total * 100) + '%';
  if (left === 0 && !done) { done = true; if (sound) chime([880, 660]); }
}
setInterval(tick, 200);
document.getElementById('skip').onclick = () => window.eye.act('skip');
