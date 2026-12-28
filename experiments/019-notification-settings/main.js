import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, spring, still, cells } from '../../lib/tray.js';

// One square is one alert a day. Daily volumes are sample data.
const EVENTS = [{ name: 'Mentions', glyph: 'at', many: 5 }, { name: 'Comments', glyph: 'chat-circle', many: 12 }, { name: 'Deploys', glyph: 'rocket-launch', many: 8 }, { name: 'Invoices', glyph: 'credit-card', many: 1 }];
const WAYS = [{ name: 'Push', color: '#0a84ff' }, { name: 'Email', color: '#f08c00' }, { name: 'SMS', color: '#8e4ec6' }];
const START = [[1, 1, 1], [1, 1, 0], [1, 1, 1], [0, 1, 0]], MOST = 78;
const LEVELS = { off: ['bell-slash', 'Off', '#8f8f94'], quiet: ['bell', 'Quiet', '#30a46c'], steady: ['bell', 'Steady', '#0a84ff'], noisy: ['bell', 'Noisy', '#f08c00'] };

let paint = null, over = null;
const setAll = (f) => grid.forEach((c) => { c.on = !!f(c); });
const box = tray(document.getElementById('tray'), [
  { icon: 'at', text: 'Only mentions', run: () => setAll((c) => c.e === 0) },
  { icon: 'bell-slash', text: 'Turn all off', run: () => setAll(() => 0), off: () => !grid.some((c) => c.on) },
  { icon: 'arrow-counter-clockwise', text: 'Reset', run: () => setAll((c) => START[c.e][c.w]) },
]);
box.inner.innerHTML = `<article class="sheet load"><div class="chips"><span class="chip tone"></span></div><h2 class="name heading"></h2><div class="sign"></div><div class="status"></div>${cells(26, 3, 10.13)}</article>
  <article class="sheet matrix"><div class="heads">${WAYS.map((w) => `<button aria-label="All ${w.name}">${w.name}</button>`).join('')}</div>
    ${EVENTS.map((e, i) => `<div class="line" style="top:${37 + i * 36}px"><button class="who" aria-label="All ${e.name}"><span>${icon(e.glyph)}</span><b>${e.name}</b></button>${WAYS.map((w, k) => `<button class="cell" role="switch" aria-label="${e.name} by ${w.name}" style="left:${125 + k * 50}px;--c:${w.color}"><i></i><svg viewBox="0 0 13 13" aria-hidden="true"><path d="M2.6 6.9l2.7 2.7 5.2-5.9" pathLength="1"/></svg></button>`).join('')}</div>`).join('')}</article>`;
const q = (s) => box.inner.querySelector(s), all = (s) => [...box.inner.querySelectorAll(s)];
const grid = all('.cell').map((el, n) => {
  const e = Math.floor(n / 3), w = n % 3, on = !!START[e][w];
  return { el, e, w, on, s: spring(+on), h: spring(0), p: spring(0), path: el.querySelector('path') };
});
const squares = [...q('.load .cells').children].map((el) => { el.setAttribute('rx', 2); el.setAttribute('width', 7.7); el.setAttribute('height', 7.7); return el; });
const chip = pill(q('.tone'), LEVELS, 31), says = label(q('.status')), sign = glyphs(q('.sign'), ['chat-text', 'bell-slash']);
const rgb = [240, 140, 0].map(spring), total = spring(0);
const puckA = box.puck(q('.tone .glyph'), 'bell'), puckB = box.puck(q('.who span'), 'device-mobile');
// A row or column name turns its whole line on, or off if it is already all on.
const flip = (list) => { const on = !list.every((c) => c.on); list.forEach((c) => { c.on = on; }); };
all('.heads button').forEach((el, w) => feel(el, () => flip(grid.filter((c) => c.w === w))));
all('.who').forEach((el, e) => feel(el, () => flip(grid.filter((c) => c.e === e))));

// Press a switch and keep dragging: every switch you cross takes the same value.
const at = (x, y) => { const hit = document.elementFromPoint(x, y)?.closest('.cell'); return grid.find((c) => c.el === hit); };
q('.matrix').addEventListener('pointerdown', (e) => {
  const c = grid.find((c) => c.el === e.target.closest('.cell'));
  if (!c || e.button || paint) return;
  c.el.releasePointerCapture?.(e.pointerId);
  c.on = !c.on;
  paint = { id: e.pointerId, to: c.on, x: e.clientX, y: e.clientY, was: grid.map((k) => (k === c ? !c.on : k.on)) };
});
addEventListener('pointermove', (e) => {
  over = e.pointerType === 'mouse' ? at(e.clientX, e.clientY) : null;
  if (paint?.id !== e.pointerId) return;
  // Fast drags skip pixels, so check the points in between.
  const steps = Math.ceil(Math.hypot(e.clientX - paint.x, e.clientY - paint.y) / 8) || 1;
  for (let i = 1; i <= steps; i++) { const c = at(lerp(paint.x, e.clientX, i / steps), lerp(paint.y, e.clientY, i / steps)); if (c) c.on = paint.to; }
  Object.assign(paint, { x: e.clientX, y: e.clientY });
});
const drop = (e) => { if (paint?.id === e.pointerId) paint = null; };
const cancel = () => { if (paint) grid.forEach((c, i) => { c.on = paint.was[i]; }); paint = null; };
addEventListener('pointerup', drop);
addEventListener('pointercancel', cancel);
grid.forEach((c, n) => {
  c.el.onclick = (e) => { if (e.detail === 0) c.on = !c.on; }; // Enter, Space and screen readers
  c.el.onkeydown = (e) => {
    const to = { ArrowLeft: c.w > 0 && n - 1, ArrowRight: c.w < 2 && n + 1, ArrowUp: n - 3, ArrowDown: n + 3 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (to !== false) grid[to]?.el.focus();
  };
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') cancel(); });

function tick(dt) {
  const quick = still() ? 1000 : 1;
  for (const c of grid) {
    stepSpring(c.s, +c.on, 22 * quick, dt);
    stepSpring(c.h, +(over === c), 28 * quick, dt);
    stepSpring(c.p, +(!!paint && over === c), 36 * quick, dt);
    c.el.style.setProperty('--on', c.s.x);
    c.el.style.setProperty('--o', c.h.x);
    c.el.firstChild.style.transform = `scale(${1 - c.p.x * 0.05})`;
    c.path.style.strokeDasharray = `${c.s.x} 2`;
    c.path.style.opacity = clamp(c.s.x * 4);
    c.el.ariaChecked = c.on;
  }
  // Squares are grouped by channel, so switching something off closes the gap.
  const by = WAYS.map((_, w) => grid.filter((c) => c.w === w).reduce((n, c) => n + c.s.x * EVENTS[c.e].many, 0));
  const ends = [by[0], by[0] + by[1], by[0] + by[1] + by[2]];
  squares.forEach((el, n) => {
    const w = ends.findIndex((end) => n + 0.5 < end), last = clamp(ends[2] - n);
    el.style.fill = w < 0 ? 'var(--ink)' : WAYS[w].color;
    el.style.opacity = w < 0 ? 0.08 : lerp(0.08, 1, last);
  });

  const loud = grid.filter((c) => c.on), sum = loud.reduce((n, c) => n + EVENTS[c.e].many, 0);
  const level = !sum ? 'off' : sum <= 15 ? 'quiet' : sum <= 35 ? 'steady' : 'noisy', hue = parseInt(LEVELS[level][2].slice(1), 16);
  stepSpring(total, sum, 22 * quick, dt);
  [hue >> 16, (hue >> 8) & 255, hue & 255].forEach((c, i) => stepSpring(rgb[i], c, 18 * quick, dt));
  const color = `rgb(${rgb.map((s) => Math.round(clamp(s.x, 0, 255))).join(' ')})`;
  q('.load').style.setProperty('--c', color);
  chip(level, quick, dt);
  const shown = Math.round(total.x);
  q('.name').textContent = `${shown} ${shown === 1 ? 'alert' : 'alerts'} a day`;
  const parts = EVENTS.map((e, i) => ({ name: e.name.toLowerCase(), n: loud.filter((c) => c.e === i).length * e.many })).sort((a, b) => b.n - a.n);
  says.set(sum ? `Mostly ${parts[0].name}` : 'Nothing will reach you');
  says.tick(dt, quick);
  sign(sum ? 'chat-text' : 'bell-slash', quick, dt);

  puckA.set(color, total.x / MOST);
  puckB.set(color, loud.length / 12);
  box.tick(dt, quick, { say: 'Notifications', count: `${loud.length} on`, part: total.x / MOST, color, done: false });
}
await document.fonts.load('500 13px Allo');
rgb.forEach((s) => { s.v = 0; });
total.x = grid.reduce((n, c) => n + c.on * EVENTS[c.e].many, 0);
run(tick, () => ({ ...box.state, on: grid.map((c) => +c.on), sum: grid.reduce((n, c) => n + c.on * EVENTS[c.e].many, 0), name: q('.name').textContent, status: says.text }));
