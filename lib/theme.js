import { stepSpring } from './spring.js';

// Press D for dark. pick(light, dark) gives canvas the same in-between colours CSS gets.
const s = { x: 0, v: 0 };
let dark = false;
export const isDark = () => dark;
export const toggleTheme = () => { dark = !dark; };
addEventListener('keydown', (e) => { if (!(e.target instanceof HTMLInputElement) && e.key.toLowerCase() === 'd' && !e.metaKey && !e.ctrlKey) dark = !dark; });
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export function tickTheme(dt, quick = 1) {
  stepSpring(s, +dark, 22 * quick, dt);
  document.documentElement.style.setProperty('--d', s.x);
}
export function pick(light, night = light, alpha = 1) {
  const a = rgb(light), b = rgb(night);
  return `rgb(${a.map((n, i) => Math.round(n + (b[i] - n) * s.x)).join(' ')} / ${alpha})`;
}
export function sharp(canvas, width, height) {
  const k = Math.max(3, devicePixelRatio * 1.5), g = canvas.getContext('2d');
  if (canvas.width !== width * k) { canvas.width = width * k; canvas.height = height * k; }
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, width, height);
  return g;
}
