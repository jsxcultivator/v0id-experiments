// Runs tick(dt) in real time, or leaves time to the recorder when the URL has ?film.
export function run(tick, state) {
  window.demo = { tick, state };
  tick(0);
  if (new URLSearchParams(location.search).has('film')) return;
  let last = performance.now();
  requestAnimationFrame(function loop(now) {
    tick(Math.min(0.05, Math.max(0, now - last) / 1000));
    last = now;
    requestAnimationFrame(loop);
  });
}
