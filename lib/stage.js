// Small shared pieces for wide, canvas-drawn experiments.
export function rng(seed) { // mulberry32, so every run and recording is the same
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Sharp enough for the recorder to zoom in.
export function canvas(el, w, h, k = 4) {
  el.width = w * k; el.height = h * k; el.style.width = `${w}px`; el.style.height = `${h}px`;
  const g = el.getContext('2d'); g.scale(k, k); return g;
}
export function fit(main, need) {
  const set = () => { main.style.zoom = Math.min(1, innerWidth / need); };
  set(); addEventListener('resize', set);
}
export const still = matchMedia('(prefers-reduced-motion: reduce)');
// Pointer position inside an element, 0 to 1 on both axes, whatever the zoom.
export const inside = (el, e) => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.x) / r.width, y: (e.clientY - r.y) / r.height }; };
