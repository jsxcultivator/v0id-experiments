import { run } from '../../lib/run.js';
import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { canvas, fit, still, rng } from '../../lib/stage.js';

// Real sizes in bytes, bundled and minified with esbuild 0.28.2 on 30 December 2026. jsPDF is without its optional add-ons.
// react 19.3.1 (with react-dom), chart.js 4.6.4, highlight.js 11.13.0, jspdf 4.2.1, moment 2.31.0
const packs = [
  { id: 'react', name: 'React', from: 'react', bytes: 222689, hue: [58, 170, 226], fixed: true }, { id: 'chart', name: 'Chart', from: 'chart.js/auto', bytes: 222024, hue: [250, 98, 140] },
  { id: 'hljs', name: 'hljs', from: 'highlight.js', bytes: 1118658, hue: [128, 98, 240] }, { id: 'pdf', name: 'jsPDF', from: 'jspdf', bytes: 418438, hue: [38, 176, 126] }, { id: 'moment', name: 'moment', from: 'moment', bytes: 63944, hue: [250, 170, 38] },
];
const W = 468, H = 560, A = 17.5, UP = 19.5, SIDE = 6, UNIT = 10000, $ = (id) => document.getElementById(id), g = canvas($('stage'), W, H), spring = (x) => ({ x, v: 0 }), text = (el, s) => { if (el.textContent !== s) el.textContent = s; }, R = rng(8);
const size = (b) => (b >= 1e6 ? `${(b / 1e6).toFixed(2)} MB` : `${Math.round(b / 1000)} KB`), rgb = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// Two pallets share one space, so a cube can fly from one to the other. The lazy one stands behind.
const HOME = { now: [0, 0], later: [-8.200, -15.200] }, OX = 166, OY = 372;
const cubes = packs.flatMap((p) => Array.from({ length: Math.round(p.bytes / UNIT) }, () => ({ p, seed: R(), pos: [0, 0, 0], from: null })));
let t = 0, over = null; const total = spring(packs.reduce((s, p) => s + p.bytes, 0));
function arrange(moved = null) { // packages keep their order, and each pallet closes its gaps
  const n = { now: 0, later: 0 }; for (const c of cubes) { const side = c.p.lazy ? 'later' : 'now', i = n[side]++, l = Math.floor(i / 36), k = i % 36, to = [HOME[side][0] + (k % SIDE), HOME[side][1] + Math.floor(k / SIDE), l]; if (c.to && to.every((v, j) => v === c.to[j])) continue; c.to = to; if (!t) { c.pos = [...to]; continue; } const jump = c.p === moved; c.from = { pos: [...c.pos], at: t + (jump ? (1 - i / 260) * 0.1 + c.seed * 0.55 : 0.3 + l * 0.05 + c.seed * 0.12), s: jump ? 0.72 : 0.42, jump }; }
}
for (const p of packs) {
  const b = p.el = document.createElement('button'), h = p.hue; b.className = 'pkg'; b.innerHTML = `<svg viewBox="0 0 21 24"><path d="M10.500 1l9.500 5.200-9.500 5.200L1 6.200z" fill="${rgb(mix(h, [255, 255, 255], 0.28))}"/><path d="M1 6.200l9.500 5.200v11L1 17.200z" fill="${rgb(h)}"/><path d="M20 6.200l-9.500 5.200v11l9.500-5.200z" fill="${rgb(mix(h, [20, 10, 40], 0.22))}"/></svg><code><span>import ${p.id === 'pdf' ? '{ jsPDF }' : p.name} from '${p.from}'</span><span>await import('${p.from}')</span></code><small></small>${p.fixed ? '' : '<span class="sw"><i></i></span>'}`;
  p.lazy = false; p.k = spring(0); p.fade = spring(1); [p.a, p.b] = b.querySelectorAll('code span'); p.note = b.querySelector('small'); p.sw = b.querySelector('.sw'); $('list').append(b);
  b.onpointerenter = (e) => { if (e.pointerType === 'mouse') over = p; }; b.onpointerleave = () => { over = null; };
  if (p.fixed) { b.disabled = true; continue; } b.setAttribute('role', 'switch'); b.setAttribute('aria-label', `Load ${p.from} lazily`); b.onclick = () => { p.lazy = !p.lazy; arrange(p); };
}
arrange();
const at = ([x, y, z]) => [OX + (x - y) * A, OY + ((x + y - 5) * A) / 2 - z * UP];
function pallet(home, label, value, lx, ly) {
  const p = (x, y, z) => at([home[0] + x, home[1] + y, z]), c = [[-0.9, -0.9], [5.900, -0.9], [5.900, 5.900], [-0.9, 5.900]], quad = (a, z) => { g.beginPath(); a.forEach(([x, y]) => g.lineTo(...p(x, y, z))); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(60,50,30,.22)'; g.shadowBlur = 70; g.shadowOffsetY = 60; quad(c, -0.55); g.fillStyle = '#dcd7cd'; g.fill(); g.restore();
  for (const [a, b, f] of [[c[3], c[2], '#d9d4c9'], [c[1], c[2], '#cbc5b8']]) { g.beginPath(); g.moveTo(...p(...a, 0)); g.lineTo(...p(...b, 0)); g.lineTo(...p(...b, -0.55)); g.lineTo(...p(...a, -0.55)); g.fillStyle = f; g.fill(); }
  quad(c, 0); g.fillStyle = '#f0ede7'; g.fill(); g.fillStyle = '#1d1b18'; g.font = '560 14.5px "Hanken Grotesk"'; g.fillText(label, lx, ly); g.fillStyle = '#7f7b73'; g.font = '400 13px "Hanken Grotesk"'; g.fillText(value, lx, ly + 17);
}
function cube(c) {
  const [x, y] = at(c.pos), f = c.p.fade.x, tone = (k, to) => rgb(mix([240, 237, 231], mix(c.p.hue, to, k), f)), v = A / 2, e = 0.4, face = (pts, fill) => { g.beginPath(); pts.forEach((p) => g.lineTo(...p)); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = `rgba(255,255,255,${0.5 * f + 0.2})`; g.lineWidth = 0.8; g.stroke(); };
  const top = y - UP; face([[x, top - v], [x + A - e, top], [x, top + v], [x - A + e, top]], tone(0.28, [255, 255, 255])); face([[x - A + e, top], [x, top + v], [x, y + v], [x - A + e, y]], tone(0, [0, 0, 0])); face([[x + A - e, top], [x, top + v], [x, y + v], [x + A - e, y]], tone(0.22, [20, 10, 40]));
}
function tick(dt) {
  t += dt; const q = still.matches ? 1 : dt;
  for (const c of cubes) if (c.from) { const f = still.matches ? 1 : clamp((t - c.from.at) / c.from.s), k = c.from.jump ? smooth(f) : f * f * (2 - f) ; c.pos = c.to.map((v, i) => lerp(c.from.pos[i], v, k)); if (c.from.jump) c.pos[2] += Math.sin(Math.PI * k) * (2.400 + c.seed * 3); if (f >= 1) { c.pos = [...c.to]; c.from = null; } }
  const now = packs.filter((p) => !p.lazy).reduce((s, p) => s + p.bytes, 0), later = packs.reduce((s, p) => s + p.bytes, 0) - now; stepSpring(total, now, 8, q);
  g.clearRect(0, 0, W, H); pallet(HOME.later, 'Loads when needed', size(later), 312, 262); pallet(HOME.now, 'First load', size(now), 300, 462);
  const key = (c) => c.pos[0] + c.pos[1] + c.pos[2]; for (const c of [...cubes].sort((a, b) => key(a) - key(b))) cube(c);
  for (const p of packs) {
    stepSpring(p.k, +p.lazy, 17, q); stepSpring(p.fade, over && over !== p ? 0.3 : 1, 18, q); const k = clamp(p.k.x), put = (el, a) => { el.style.opacity = a; el.style.filter = a > 0.98 ? '' : `blur(${(1 - a) * 3}px)`; }; put(p.a, clamp(1 - k * 2)); put(p.b, clamp(k * 2 - 1));
    text(p.note, `${size(p.bytes)}${p.fixed ? ', needed to start' : p.lazy ? ', loads when needed' : ''}`); p.el.classList.toggle('hot', over === p); if (p.sw) { p.sw.style.background = rgb(mix([214, 210, 201], [29, 27, 24], k)); p.sw.firstChild.style.transform = `translateX(${16 * k}px)`; p.el.setAttribute('aria-checked', p.lazy); }
  }
  const [n, unit] = size(total.x).split(' '), s = `${n}<span>${unit}</span>`; if ($('size').dataset.s !== s) { $('size').dataset.s = s; $('size').innerHTML = s; } text($('then'), later ? `${Math.round((later / (later + now)) * 100)}% smaller` : 'Each cube is 10 KB of JavaScript');
}
await Promise.all(['560 15px "Hanken Grotesk"', '400 14px "Hanken Grotesk"', '500 14px "Geist Mono"', '400 56px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 920);
run(tick, () => ({ lazy: packs.filter((p) => p.lazy).map((p) => p.id), size: total.x, says: $('size').textContent, then: $('then').textContent, moving: cubes.filter((c) => c.from).length, now: cubes.filter((c) => c.pos[1] > -6).length, spots: new Set(cubes.map((c) => c.pos.join())).size, cubes: cubes.length }));
