import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { pick, sharp } from '../../lib/theme.js';
import { tray, pill, glyphs, feel, show, spring, still } from '../../lib/tray.js';

// Days are whole numbers (days since 1970, UTC), so a range is just two numbers. Order counts are made up.
const DAY = 864e5, CELL = 262 / 7, ROW = 25;
const day = (y, m, d) => Date.UTC(y, m, d) / DAY, date = (n) => new Date(n * DAY);
const TODAY = day(2026, 11, 28), FIRST = day(2026, 8, 1);
const text = (n, o) => date(n).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
const short = (n) => text(n, { month: 'short', day: 'numeric' });
const noise = (n) => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };
const SHAPE = [0.62, 1.05, 1.1, 1.04, 1, 0.92, 0.7];
const orders = (n) => Math.round((58 + (n - FIRST) * 0.42) * SHAPE[date(n).getUTCDay()] * (0.86 + noise(n) * 0.3));
const sum = (a, b) => { let t = 0; for (let n = a; n <= b; n++) t += orders(n); return t; };
const PRESETS = [7, 14, 30];

let range = [TODAY - 13, TODAY], from = null, drag = null, hover = null, focus = TODAY;
let view = { y: 2026, m: 11 }, next = null, way = 1;
const go = (by) => { const d = date(day(view.y, view.m + by, 1)); next = { y: d.getUTCFullYear(), m: d.getUTCMonth() }; way = by; };
const see = (n) => { const d = date(n), by = (d.getUTCFullYear() - view.y) * 12 + d.getUTCMonth() - view.m; if (by) go(by); };
const set = (a, b) => { range = a < b ? [a, b] : [b, a]; };
const last = (n) => { set(TODAY - n + 1, TODAY); from = null; see(TODAY); };

const box = tray(document.getElementById('tray'), [
  { icon: 'calendar-blank', text: 'This month', run: () => { set(day(2026, 11, 1), TODAY); from = null; see(TODAY); } },
  { icon: 'arrow-counter-clockwise', text: 'Reset', run: () => last(14) },
]);
box.inner.innerHTML = `<article class="sheet sum"><div class="chips"><span class="chip tone"></span><span class="chip num" id="dates"></span></div>
    <h2 class="name heading" id="total"></h2><div class="sign"></div><div class="status" id="trend"></div><canvas id="bars" aria-hidden="true"></canvas></article>
  <article class="sheet month"><h2 class="heading" id="month" aria-live="polite"></h2><button class="turn" id="prev" aria-label="Previous month">${icon('caret-left')}</button><button class="turn" id="next" aria-label="Next month">${icon('caret-right')}</button>
    <div class="week" aria-hidden="true">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => `<span>${d}</span>`).join('')}</div>
    <div id="grid" role="group" aria-label="Choose dates">${'<div class="row"><div class="lane"><div class="band"></div><div class="knob"></div><div class="knob"></div></div></div>'.repeat(6)}</div>
    <div class="quick"><div id="thumb"></div>${PRESETS.map((n) => `<button data-n="${n}">${n} days</button>`).join('')}</div></article>`;
const $ = (id) => box.inner.querySelector(`#${id}`), grid = $('grid');
const rows = [...grid.children].map((el, r) => {
  const [band, a, b] = el.firstChild.children;
  const days = Array.from({ length: 7 }, (_, c) => {
    const button = document.createElement('button');
    button.className = 'day';
    button.style.left = `${c * CELL}px`;
    button.innerHTML = '<i></i><span></span>';
    el.append(button);
    return { el: button, tint: button.firstChild, word: button.lastChild, h: spring(0), n: 0, at: r * 7 + c };
  });
  return { el, band, a, b, days };
});
const cells = rows.flatMap((r) => r.days);
const chip = pill(box.inner.querySelector('.tone'), { 7: ['calendar-blank', 'Last 7 days'], 14: ['calendar-blank', 'Last 14 days'], 30: ['calendar-blank', 'Last 30 days'], custom: ['calendar-blank', 'Custom'], open: ['calendar-blank', 'Pick an end'] }, 31);
const sign = glyphs(box.inner.querySelector('.sign'), ['trend-up', 'trend-down']);
const a = spring(range[0]), b = spring(range[1]), total = spring(sum(...range)), page = spring(1), tall = spring(5 * ROW), dim = spring(0), thumb = spring(1), thumbOn = spring(1);
const puckA = box.puck(box.inner.querySelector('.tone .glyph'), 'calendar-blank'), puckB = box.puck($('month'), 'shopping-bag');

feel($('prev'), () => go(-1));
feel($('next'), () => go(1));
const quicks = [...box.inner.querySelectorAll('.quick button')];
quicks.forEach((el, i) => {
  el.style.left = `${(i * 262) / 3}px`;
  el.style.width = `${262 / 3}px`;
  feel(el, () => last(+el.dataset.n));
});

function build() {
  const first = day(view.y, view.m, 1), end = day(view.y, view.m + 1, 0), start = first - date(first).getUTCDay();
  Object.assign(view, { first, end, start, rows: Math.ceil((end - start + 1) / 7) });
  if (focus < first || focus > end) focus = Math.min(end, TODAY);
  for (const c of cells) {
    c.n = start + c.at;
    const inside = c.n >= first && c.n <= end;
    c.word.textContent = inside ? date(c.n).getUTCDate() : '';
    c.el.disabled = !inside || c.n > TODAY;
    c.el.style.visibility = inside ? 'visible' : 'hidden';
    c.el.ariaLabel = text(c.n, { weekday: 'long', month: 'long', day: 'numeric' });
    c.el.classList.toggle('now', c.n === TODAY);
  }
  $('month').textContent = text(first, { month: 'long', year: 'numeric' });
}
build();

// Click a start and an end, or drag. Dragging either end of the range adjusts it.
function choose(n) {
  if (from === null) { from = n; set(n, n); } else { set(from, n); from = null; }
}
const under = (e) => {
  const r = grid.getBoundingClientRect(), k = r.width / 262;
  const c = clamp(Math.floor((e.clientX - r.left) / k / CELL), 0, 6), l = clamp(Math.floor((e.clientY - r.top) / k / ROW), 0, view.rows - 1);
  return clamp(view.start + l * 7 + c, view.first, Math.min(view.end, TODAY));
};
grid.onpointerdown = (e) => {
  const cell = cells.find((c) => c.el === e.target.closest('.day'));
  if (!cell || cell.el.disabled || e.button || drag) return;
  const n = cell.n, [s, t] = range;
  drag = { id: e.pointerId, down: n, moved: false, before: range, anchor: from === null && s !== t && n === s ? t : from === null && s !== t && n === t ? s : from ?? n };
  grid.setPointerCapture(e.pointerId);
};
grid.onpointermove = (e) => {
  hover = e.pointerType === 'mouse' ? under(e) : null;
  if (!drag || e.pointerId !== drag.id) return;
  const n = under(e);
  if (n !== drag.down) drag.moved = true;
  if (drag.moved) { set(drag.anchor, n); from = null; }
};
grid.onpointerup = (e) => { if (drag?.id === e.pointerId) { if (!drag.moved) choose(drag.down); focus = drag.down; drag = null; } };
grid.onpointercancel = () => { if (drag) range = drag.before; drag = null; };
grid.onpointerleave = () => { hover = null; };
grid.onclick = (e) => { if (e.detail === 0) choose(focus); }; // Enter and Space
grid.onkeydown = (e) => {
  const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (!by) return;
  e.preventDefault();
  const to = clamp(focus + by, FIRST, TODAY);
  if (to < view.first || to > view.end) { go(Math.sign(by)); view = next; next = null; page.x = 0; build(); }
  focus = to;
  if (from !== null) hover = to;
  cells.find((c) => c.n === to).el.focus();
};
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { range = drag.before; drag = null; } });

let hovered = null; // the day being read off the chart
function drawBars() {
  const W = 100, H = 37, g = sharp($('bars'), W, H), span = b.x + 1 - a.x, w = W / span, gap = clamp(w * 0.28, 0.9, 2.5);
  for (let n = Math.floor(a.x); n <= Math.ceil(b.x); n++) {
    const x0 = Math.max(0, (n - a.x) * w), x1 = Math.min(W, (n + 1 - a.x) * w) - gap;
    if (x1 - x0 < 0.3) continue;
    const h = (orders(n) / 130) * H, r = Math.min(2, (x1 - x0) / 2);
    g.fillStyle = pick('#0a84ff', '#3b9cff', hovered === n ? 1 : lerp(1, 0.32, dim.x));
    g.beginPath(); g.roundRect(x0, H - h, x1 - x0, h, r); g.fill();
  }
}

function tick(dt) {
  const quick = still() ? 1000 : 1;
  // While an end date is missing, the range follows the pointer.
  const shown = from !== null && hover !== null ? [Math.min(from, hover), Math.max(from, hover)] : range;
  stepSpring(a, shown[0], 26 * quick, dt);
  stepSpring(b, shown[1], 26 * quick, dt);
  stepSpring(page, +!next, 30 * quick, dt);
  if (next && page.x < 0.06) { view = next; next = null; build(); }
  stepSpring(tall, view.rows * ROW, 18 * quick, dt);
  box.inner.querySelector('.month').style.height = `${105 + tall.x}px`;
  $('prev').disabled = view.first <= FIRST;
  $('next').disabled = view.end >= TODAY;

  const shift = (next ? -1 : 1) * way * (1 - page.x) * 10;
  grid.style.opacity = $('month').style.opacity = page.x;
  grid.style.filter = $('month').style.filter = page.x > 0.99 ? 'none' : `blur(${(1 - page.x) * 3}px)`;
  grid.style.transform = `translateX(${shift}px)`;
  rows.forEach((row, r) => {
    row.el.style.visibility = r < view.rows ? 'visible' : 'hidden';
    // The range is one long strip cut into weeks, so its ends slide off one row and onto the next.
    const lo = view.start + r * 7, left = Math.max(a.x, lo, view.first), right = Math.min(b.x + 1, lo + 7, view.end + 1);
    row.band.style.display = right > left ? 'block' : 'none';
    row.band.style.transform = `translateX(${(left - lo) * CELL}px)`;
    row.band.style.width = `${Math.max(0, right - left) * CELL}px`;
    for (const [el, at] of [[row.a, a.x], [row.b, b.x]]) {
      el.style.display = at > lo - 1 && at < lo + 7 && at > view.first - 0.6 && at < view.end + 0.6 ? 'block' : 'none';
      el.style.transform = `translateX(${(at - lo) * CELL}px)`;
    }
    for (const c of row.days) {
      const end = clamp(1 - Math.min(Math.abs(c.n - a.x), Math.abs(c.n - b.x)) * 1.6), mid = c.n > a.x && c.n < b.x;
      stepSpring(c.h, +(hover === c.n && !drag && !c.el.disabled), 34 * quick, dt);
      c.tint.style.opacity = c.h.x * 0.06 * (1 - end);
      c.el.style.color = `color-mix(in oklab, ${c.n > TODAY ? 'color-mix(in oklab, var(--quiet) 45%, var(--card))' : mid ? 'color-mix(in oklab, #0b4f94, #a5d0ff var(--mix))' : 'var(--mid)'}, #fff ${end * 100}%)`;
      c.el.ariaPressed = c.n >= range[0] && c.n <= range[1];
      c.el.tabIndex = c.n === focus ? 0 : -1;
    }
  });

  const [s, t] = shown, count = t - s + 1, now = sum(s, t), before = sum(s - count, s - 1), change = Math.round((now / before - 1) * 100);
  const preset = t === TODAY && from === null && PRESETS.includes(count) ? count : 0;
  stepSpring(total, now, 24 * quick, dt);
  $('total').textContent = `${Math.round(total.x).toLocaleString('en-US')} orders`;
  $('trend').textContent = change ? `${Math.abs(change)}% ${change > 0 ? 'more' : 'fewer'} than before` : 'Same as before';
  sign(change < 0 ? 'trend-down' : 'trend-up', quick, dt);
  const same = date(s).getUTCMonth() === date(t).getUTCMonth();
  $('dates').textContent = s === t ? short(s) : `${short(s)} – ${same ? date(t).getUTCDate() : short(t)}`;
  chip(from !== null ? 'open' : preset || 'custom', quick, dt);
  const reading = hover !== null && !drag && from === null && hover >= s && hover <= t && t > s;
  if (reading) hovered = hover;
  stepSpring(dim, +reading, 20 * quick, dt);
  drawBars();

  stepSpring(thumbOn, +!!preset, 24 * quick, dt);
  if (preset) {
    if (thumbOn.x < 0.05) { thumb.x = PRESETS.indexOf(preset); thumb.v = 0; }
    stepSpring(thumb, PRESETS.indexOf(preset), 22 * quick, dt);
  }
  show($('thumb'), thumbOn.x, 2);
  $('thumb').style.width = `${262 / 3 - 4}px`;
  $('thumb').style.transform = `translateX(${(thumb.x * 262) / 3 + 2}px) scale(${lerp(0.95, 1, thumbOn.x)})`;
  quicks.forEach((el, i) => {
    const on = clamp(1 - Math.abs(thumb.x - i)) * thumbOn.x;
    el.style.color = `color-mix(in oklab, var(--quiet), var(--ink) calc(${on * 100}% + var(--h, 0) * ${(1 - on) * 60}%))`;
    el.ariaPressed = +el.dataset.n === preset;
  });
  puckA.set('#0a84ff', count / 31);
  puckB.set('#0a84ff', 1);
  box.tick(dt, quick, { say: 'Date range', count: `${count} ${count === 1 ? 'day' : 'days'}`, part: clamp(count / 31), color: '#0a84ff', done: false });
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ ...box.state, range: range.map(short), days: range[1] - range[0] + 1, picking: from !== null, month: $('month').textContent, orders: Math.round(total.x), expected: sum(...range) }));
