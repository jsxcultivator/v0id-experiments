import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { isDark } from '../../lib/theme.js';
import { tray, pill, glyphs, feel, show, spring, still } from '../../lib/tray.js';

// WCAG 2 contrast, measured against the card the color sits on.
const W = 262, H = 150, PASS = 4.5, GREEN = '#30a46c', AMBER = '#f08c00';
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const rgb = (h, s, v) => [5, 3, 1].map((n) => { const k = (n + h / 60) % 6; return v - v * s * clamp(Math.min(k, 4 - k)); });
const eight = (c) => rgb(c.h, c.s, c.v).map((n) => Math.round(n * 255));
const hex = (c) => `#${eight(c).map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
const NIGHT = lum([28 / 255, 28 / 255, 30 / 255]);
const ratio = (c, dark) => { const l = lum(eight(c).map((n) => n / 255)); return dark ? (Math.max(l, NIGHT) + 0.05) / (Math.min(l, NIGHT) + 0.05) : 1.05 / (l + 0.05); };
const needs = (r, dark) => (dark ? r * (NIGHT + 0.05) - 0.05 : 1.05 / r - 0.05);
// The brightness at which this hue and saturation reaches a given luminance. Over 1 means it never does.
function reach(h, s, l) {
  if (lum(rgb(h, s, 1)) < l) return 1.001;
  let a = 0, b = 1;
  for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (lum(rgb(h, s, m)) < l) a = m; else b = m; }
  return (a + b) / 2;
}
const CHECKS = [['Large text', 3], ['Body text', 4.5], ['AAA text', 7]];

// Each mode has its own color. Dark mode borrows the light one until it gets its own.
const START = { h: 221, s: 0.84, v: 0.92 };
let own = { light: { ...START }, dark: null }, drag = null;
const now = () => (isDark() && own.dark) || own.light;
const edit = (patch) => { const c = { ...now(), ...patch }; own[isDark() ? 'dark' : 'light'] = c; };
function fix() {
  const c = now(), l = needs(PASS + 0.06, isDark());
  let best = null;
  for (let s = 0; s <= 1.0001; s += 0.01) {
    const v = reach(c.h, s, l), d = Math.hypot((s - c.s) * W, (v - c.v) * H);
    if (v <= 1 && (!best || d < best.d)) best = { s, v, d };
  }
  edit({ s: best.s, v: best.v });
}

const box = tray(document.getElementById('tray'), [
  { icon: 'copy', text: 'Copy hex', run: () => navigator.clipboard?.writeText(hex(now())).catch(() => {}) },
  { icon: 'arrow-counter-clockwise', text: 'Reset colors', run: () => { own = { light: { ...START }, dark: null }; }, off: () => !own.dark && hex(own.light) === hex(START) },
]);
box.inner.innerHTML = `<article class="sheet pick"><div class="chips"><span class="chip num" id="hex"><i></i><b></b></span><span class="chip" id="score"><span></span><b class="num"></b></span></div><button class="act"></button>
  <div id="field"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.1" height="6"/></pattern></defs><path id="miss" fill="url(#hatch)"/><path class="edge soft"/><path class="edge"/></svg><span class="tag num">4.5:1</span><button id="knob"></button></div>
  <button id="hue" role="slider" aria-label="Hue" aria-valuemin="0" aria-valuemax="359"><i></i></button></article>
  <article class="sheet proof"><div class="demo"><p>Your trial ends Friday</p><span class="link">Compare plans</span><span class="solid heading">Upgrade</span></div>
  <ul>${CHECKS.map(([name, r]) => `<li><span></span>${name}<b class="num">${r}</b></li>`).join('')}</ul></article>`;
const q = (s) => box.inner.querySelector(s), field = q('#field'), knob = q('#knob'), hue = q('#hue');
const button = pill(q('.act'), { fix: ['magic-wand', 'Fix contrast'] });
const mark = glyphs(q('#score span'), ['check-circle', 'warning']);
const checks = [...box.inner.querySelectorAll('li')].map((el, i) => ({ el, need: CHECKS[i][1], mark: glyphs(el.firstElementChild, ['check', 'x']), on: spring(1) }));
const s = { h: spring(START.h), s: spring(START.s), v: spring(START.v), bad: spring(0), flip: spring(0), grab: spring(0), hold: spring(0), arc: 0 };
const puckA = box.puck(q('#hex i'), 'eye'), puckB = box.puck(q('.demo p'), 'check');
feel(q('.act'), fix);

const at = (e, el) => { const r = el.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) }; };
feel(knob, () => {});
feel(hue, () => {});
function pull(el, kind, set) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button || drag) return;
    drag = { kind, id: e.pointerId, before: { light: own.light, dark: own.dark } };
    el.setPointerCapture(e.pointerId);
    set(e, true);
  });
  el.addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId && drag.kind === kind) set(e); });
  for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, (e) => { if (drag?.id === e.pointerId) drag = null; });
}
let grip = { x: 0, y: 0 };
pull(field, 'field', (e, first) => {
  const p = at(e, field), c = now();
  if (first) grip = e.target === knob ? { x: c.s - p.x, y: 1 - c.v - p.y } : { x: 0, y: 0 };
  edit({ s: clamp(p.x + grip.x), v: 1 - clamp(p.y + grip.y) });
});
pull(hue, 'hue', (e) => edit({ h: at(e, hue).x * 359 }));
knob.onkeydown = (e) => {
  const by = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[e.key];
  if (!by) return;
  e.preventDefault();
  edit({ s: clamp(now().s + by[0]), v: clamp(now().v + by[1]) });
};
hue.onkeydown = (e) => {
  const to = { ArrowLeft: now().h - 4, ArrowDown: now().h - 4, ArrowRight: now().h + 4, ArrowUp: now().h + 4, Home: 0, End: 359 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  edit({ h: clamp(to, 0, 359) });
};
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { own = drag.before; drag = null; } });

function tick(dt) {
  const quick = still() ? 1000 : 1, dark = isDark(), c = now(), score = ratio(c, dark), ok = score >= PASS;
  const follow = (drag ? 70 : 13) * quick;
  stepSpring(s.h, c.h, follow, dt);
  stepSpring(s.s, c.s, follow, dt);
  stepSpring(s.v, c.v, follow, dt);
  stepSpring(s.bad, +!ok, 24 * quick, dt);
  stepSpring(s.flip, +dark, 14 * quick, dt);
  stepSpring(s.grab, +(drag?.kind === 'field'), 28 * quick, dt);
  stepSpring(s.hold, +(drag?.kind === 'hue'), 28 * quick, dt);
  const seen = { h: s.h.x, s: clamp(s.s.x), v: clamp(s.v.x) }, color = hex(seen), shown = ratio(seen, dark);
  box.inner.style.setProperty('--pick', color);
  field.style.setProperty('--hue', hex({ h: seen.h, s: 1, v: 1 }));

  // The line where this hue starts to pass, and the side of it that doesn't.
  const l = lerp(needs(PASS, false), needs(PASS, true), s.flip.x);
  const edge = Array.from({ length: 53 }, (_, n) => { const y = (1 - reach(seen.h, n / 52, l)) * H; return [(n / 52) * W, y]; });
  const line = edge.map(([x, y], n) => `${n ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
  for (const el of box.inner.querySelectorAll('.edge')) el.setAttribute('d', line);
  const far = lerp(-4, H + 4, s.flip.x); // sweeps from the light side to the dark side
  q('#miss').setAttribute('d', `${line}L${W} ${far}L0 ${far}Z`);
  field.style.setProperty('--n', s.flip.x);
  q('.tag').style.transform = `translateY(${lerp(edge[2][1] + 5, Math.max(2, edge[10][1] - 17), s.flip.x)}px)`;

  knob.style.transform = `translate(${seen.s * W - 11}px, ${(1 - seen.v) * H - 11}px) scale(${1 + s.grab.x * 0.22})`;
  knob.ariaLabel = `${hex(c)}, contrast ${score.toFixed(1)} to 1. Use the arrow keys to change it.`;
  hue.firstChild.style.transform = `translateX(${(seen.h / 359) * W - 9}px) scale(${1 + s.hold.x * 0.14})`;
  hue.ariaValueNow = Math.round(c.h);

  const state = `color-mix(in oklab, ${GREEN}, ${AMBER} ${s.bad.x * 100}%)`;
  q('#score').style.setProperty('--c', state);
  mark(ok ? 'check-circle' : 'warning', quick, dt);
  q('#score b').textContent = `${(Math.floor(shown * 10) / 10).toFixed(1)}:1`;
  q('#hex b').textContent = color;
  button('fix', quick, dt);
  show(q('.act'), clamp(s.bad.x));
  q('.act').inert = ok;
  for (const k of checks) {
    const pass = score >= k.need;
    stepSpring(k.on, +pass, 24 * quick, dt);
    k.mark(pass ? 'check' : 'x', quick, dt);
    k.el.style.setProperty('--on', k.on.x);
    k.el.ariaLabel = `${CHECKS[checks.indexOf(k)][0]}, needs ${k.need} to 1: ${pass ? 'passes' : 'fails'}`;
  }
  puckA.set(color, 1);
  puckB.set(state, clamp(shown / 7));
  box.tick(dt, quick, { say: 'Brand color', count: dark ? 'Dark' : 'Light', part: clamp(shown / 7), color: state, done: false });
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ ...box.state, hex: hex(now()), shown: q('#hex b').textContent, ratio: ratio(now(), isDark()), dark: isDark(), passes: checks.filter((k) => k.on.x > 0.5).length, ownDark: !!own.dark }));
