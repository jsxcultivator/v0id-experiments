import { stepSpring, clamp, lerp } from './spring.js';
const spring = (x) => ({ x, v: 0 }), hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), rgb = (c) => `rgb(${c.map(Math.round).join()})`;
// A button that presses in, changes tone, and swaps its label through a short blur.
// tones: { name: [background, text, edge] }. Call set(html, tone) at any time and tick(dt) every frame.
export function button(el, tones, first, give = 0.045) {
  const push = spring(0), hot = spring(0), mix = spring(1), faces = []; let down = false, over = false, tone = first, from = tones[first].map(hex), key = null;
  el.addEventListener('pointerdown', () => { down = !el.disabled; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { down = false; });
  el.addEventListener('pointerenter', (e) => { over = e.pointerType === 'mouse'; }); el.addEventListener('pointerleave', () => { over = false; });
  const now = () => tones[tone].map((c, i) => hex(c).map((v, k) => lerp(from[i][k], v, clamp(mix.x))));
  return {
    set(html, next = tone, id = html) {
      if (next !== tone) { from = now(); tone = next; mix.x = 0; mix.v = 0; }
      if (id === key) return; key = id; const f = document.createElement('span'); f.className = 'face'; f.innerHTML = html; el.append(f); faces.unshift({ f, k: spring(faces.length ? 0 : 1) });
    },
    face: () => faces[0]?.f,
    tick(dt) {
      stepSpring(push, +down, down ? 45 : 22, dt); stepSpring(hot, +(over && !el.disabled), 26, dt); stepSpring(mix, 1, 16, dt);
      const [bg, ink, edge] = now(), h = hot.x * 0.05; el.style.background = rgb(bg.map((v) => lerp(v, bg[0] < 90 ? 255 : 20, bg[0] < 90 ? h * 2 : h))); el.style.color = rgb(ink);
      el.style.boxShadow = `inset 0 0 0 1px ${rgb(edge)}, 0 ${lerp(1.5, 0.5, push.x)}px ${lerp(3, 1, push.x)}px rgba(20,24,40,${lerp(0.1, 0.04, push.x)})`; el.style.transform = `scale(${1 - give * push.x})`;
      for (let i = faces.length - 1; i >= 0; i--) { const { f, k } = faces[i]; stepSpring(k, i ? 0 : 1, i ? 34 : 20, dt); const a = clamp(k.x); f.style.opacity = a; f.style.filter = a > 0.98 ? '' : `blur(${(1 - a) * 4}px)`; if (i && a < 0.02) { f.remove(); faces.splice(i, 1); } }
    },
  };
}
