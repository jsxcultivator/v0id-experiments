import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { inside } from '../../lib/stage.js';
import { pick, sharp } from '../../lib/theme.js';
import { tray, glyphs, feel, spring, still } from '../../lib/tray.js';

// A rectangle over a week is exactly what a cron line can say: these hours, on these days.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], SHORT = DAYS.map((d) => d.slice(0, 3));
const EVERY = [[15, '15 min'], [30, '30 min'], [60, '1 hour'], [120, '2 hours'], [180, '3 hours']];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NOW = Date.UTC(2026, 11, 31, 14, 40); // the sample clock: a Thursday
const LEFT = 46, COL = 12.9, ROW = 19, W = 366, H = 170;
const START = { h0: 9, h1: 17, d0: 0, d1: 4, every: 60 };
let s = { ...START }, drag = null, over = null, field = null, copied = 0, clock = 0;

const two = (n) => String(n).padStart(2, '0');
const hits = (h, d) => d >= s.d0 && d <= s.d1 && h >= s.h0 && h <= s.h1 && (h - s.h0) % Math.max(1, s.every / 60) === 0;
const perHour = () => Math.max(1, 60 / s.every);
const hours = () => Array.from({ length: 24 }, (_, h) => h).filter((h) => hits(h, s.d0));
function cron() {
  const step = s.every / 60, list = hours(), full = s.h0 === 0 && s.h1 === 23, by = step > 1 ? `/${step}` : '';
  const hour = list.length === 1 ? `${list[0]}` : full ? `*${by}` : `${s.h0}-${s.h1}${by}`;
  const day = (d) => (d + 1) % 7; // cron counts from Sunday
  const week = s.d0 === 0 && s.d1 === 6 ? '*' : s.d0 === s.d1 ? `${day(s.d0)}` : s.d1 < 6 ? `${day(s.d0)}-${day(s.d1)}` : s.d0 === 5 ? '6,0' : `${day(s.d0)}-6,0`;
  return [s.every < 60 ? `*/${s.every}` : '0', hour, '*', '*', week];
}
function sentence() {
  const list = hours(), last = `${two(list.at(-1))}:${two(60 - Math.min(60, s.every))}`;
  const days = s.d0 === 0 && s.d1 === 6 ? 'Every day' : s.d0 === s.d1 ? DAYS[s.d0] : `${SHORT[s.d0]} ${s.d1 - s.d0 === 1 ? 'and' : 'to'} ${SHORT[s.d1]}`;
  if (list.length === 1 && s.every >= 60) return `${days} at ${two(list[0])}:00`;
  const often = { 15: 'every 15 minutes', 30: 'every 30 minutes', 60: 'every hour', 120: 'every 2 hours', 180: 'every 3 hours' }[s.every];
  return `${days}, ${often}${list.length === 24 ? '' : `, ${two(s.h0)}:00 to ${last}`}`;
}
function next(count) {
  const found = [];
  for (let t = Math.ceil((NOW + 1) / 9e5) * 9e5; found.length < count; t += 9e5) {
    const at = new Date(t), h = at.getUTCHours(), d = (at.getUTCDay() + 6) % 7;
    if (hits(h, d) && at.getUTCMinutes() % Math.min(60, s.every) === 0) found.push({ t, h, d, time: `${two(h)}:${two(at.getUTCMinutes())}`, day: ['Today', 'Tomorrow'][Math.floor(t / 864e5) - Math.floor(NOW / 864e5)] ?? `${SHORT[d]} ${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}` });
  }
  return found;
}

const copy = () => { navigator.clipboard?.writeText(cron().join(' ')).catch(() => {}); copied = 1.6; };
const box = tray(document.getElementById('tray'), [
  { icon: 'copy', text: 'Copy cron line', run: copy },
  { icon: 'calendar-blank', text: 'Whole week', run: () => { s = { ...s, h0: 0, h1: 23, d0: 0, d1: 6 }; } },
  { icon: 'arrow-counter-clockwise', text: 'Reset', run: () => { s = { ...START }; }, off: () => JSON.stringify(s) === JSON.stringify(START) },
]);
const FIELDS = [['minute', 63], ['hour', 88], ['day', 42], ['month', 53], ['weekday', 64]];
box.inner.innerHTML = `<article class="sheet" id="plan"><div id="fields" role="img">${FIELDS.map(([name, w]) => `<div class="f" data-f="${name}" style="width:${w}px"><b></b><small>${name}</small></div>`).join('')}</div>
  <button id="copy"><span></span></button><p id="says" role="status"></p>
  <canvas id="grid" width="${W}" height="${H}" style="width:${W}px;height:${H}px" tabindex="0" role="application" aria-label="Hours and days. Arrow keys move the block, Shift and arrow keys resize it."></canvas>
  <div id="every"><label id="lab">Every</label><div class="seg" role="radiogroup" aria-labelledby="lab"><i></i>${EVERY.map(([, t]) => `<button role="radio">${t}</button>`).join('')}</div></div></article>
  <article class="sheet" id="next"><span class="ic">${icon('clock')}</span><p>Next, UTC</p>${[0, 1, 2].map((i) => `<div class="run" style="left:${116 + i * 86}px"><b></b><small></small></div>`).join('')}</article>`;
const q = (x) => box.inner.querySelector(x), grid = q('#grid'), key = q('.seg i');
const fields = [...box.inner.querySelectorAll('.f')].map((el, i) => {
  const f = { el, name: FIELDS[i][0], text: label(el.firstChild), on: spring(0) };
  if (f.name === 'hour') el.style.setProperty('--c', 'var(--hours)');
  if (f.name === 'weekday') el.style.setProperty('--c', 'var(--days)');
  if (f.name === 'minute') el.style.setProperty('--c', 'var(--ink)');
  el.onpointerenter = (e) => { if (e.pointerType === 'mouse') field = f.name; };
  el.onpointerleave = () => { field = null; };
  return f;
});
const says = label(q('#says')), mark = glyphs(q('#copy').firstChild, ['copy', 'check']);
feel(q('#copy'), copy);
const opts = [...box.inner.querySelectorAll('.seg button')].map((el, i) => {
  feel(el, () => { s = { ...s, every: EVERY[i][0] }; });
  el.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { const n = opts[(i + d + opts.length) % opts.length]; n.el.click(); n.el.focus(); e.preventDefault(); } };
  return { el, on: spring(+(EVERY[i][0] === s.every)) };
});
const runs = [...box.inner.querySelectorAll('.run')].map((el) => ({ a: label(el.children[0]), b: label(el.children[1]) }));
const cells = DAYS.flatMap((_, d) => Array.from({ length: 24 }, (_, h) => ({ h, d, k: spring(+hits(h, d)), hot: spring(0) })));
const edge = { h0: spring(s.h0), h1: spring(s.h1 + 1), d0: spring(s.d0), d1: spring(s.d1 + 1) }, glide = { x: spring(0), w: spring(0) };
const hourOn = spring(0), dayOn = spring(0), ringX = spring(0), ringY = spring(0), ringOn = spring(1);
const dayInk = DAYS.map((_, d) => spring(+(d >= s.d0 && d <= s.d1)));
const puckA = box.puck(q('#says'), 'calendar-blank'), puckB = box.puck(q('#next .ic'), 'clock');

const cell = (e) => { const p = inside(grid, e); return { h: clamp(Math.floor((p.x * W - LEFT) / COL), 0, 23), d: clamp(Math.floor((p.y * H - 1) / ROW), 0, 6) }; };
const span = (a, b) => ({ h0: Math.min(a.h, b.h), h1: Math.max(a.h, b.h), d0: Math.min(a.d, b.d), d1: Math.max(a.d, b.d) });
grid.addEventListener('pointerdown', (e) => { if (e.button || drag) return; grid.setPointerCapture(e.pointerId); drag = { id: e.pointerId, from: cell(e), was: s }; s = { ...s, ...span(drag.from, drag.from) }; });
grid.addEventListener('pointermove', (e) => { over = e.pointerType === 'mouse' ? cell(e) : null; if (drag?.id === e.pointerId) s = { ...s, ...span(drag.from, cell(e)) }; });
grid.addEventListener('pointerleave', () => { over = null; });
grid.addEventListener('pointerup', (e) => { if (drag?.id === e.pointerId) drag = null; });
const cancel = () => { if (drag) s = drag.was; drag = null; };
grid.addEventListener('pointercancel', cancel);
addEventListener('keydown', (e) => { if (e.key === 'Escape') cancel(); });
grid.addEventListener('keydown', (e) => {
  const [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [];
  if (x === undefined) return;
  e.preventDefault();
  const n = { ...s };
  if (e.shiftKey) { n.h1 = clamp(s.h1 + x, s.h0, 23); n.d1 = clamp(s.d1 + y, s.d0, 6); }
  else { const a = clamp(x, -s.h0, 23 - s.h1), b = clamp(y, -s.d0, 6 - s.d1); n.h0 += a; n.h1 += a; n.d0 += b; n.d1 += b; }
  s = n;
});

function draw(dt, quick, upcoming) {
  const g = sharp(grid, W, H), blue = (a) => pick('#2b66f6', '#6d9bff', a), purple = (a) => pick('#7c4ddb', '#ae8bff', a);
  const x0 = LEFT + edge.h0.x * COL, x1 = LEFT + edge.h1.x * COL, y0 = 1 + edge.d0.x * ROW, y1 = 1 + edge.d1.x * ROW;
  const block = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  // Pointing at a field shows the part of the week it controls.
  if (hourOn.x > 0.01) block(x0 - 1, 1, x1 - x0 + 0.6, 7 * ROW, 6, blue(0.09 * hourOn.x));
  if (dayOn.x > 0.01) block(LEFT - 1, y0, 24 * COL + 0.6, y1 - y0, 6, purple(0.11 * dayOn.x));
  block(x0 - 1, y0, x1 - x0 + 0.6, y1 - y0, 6, blue(0.11));
  g.font = '500 12px "Hanken Grotesk"'; g.textBaseline = 'middle';
  dayInk.forEach((k, d) => {
    g.fillStyle = pick('#97979c', '#77777d', 1 - k.x); g.fillText(SHORT[d], 20, 1 + (d + 0.5) * ROW + 0.5);
    if (k.x > 0.01) { g.fillStyle = purple(k.x); g.fillText(SHORT[d], 20, 1 + (d + 0.5) * ROW + 0.5); }
  });
  const n = perHour(), cw = COL - 3, ch = ROW - 5;
  for (const c of cells) {
    const x = LEFT + c.h * COL + 1, y = 1 + c.d * ROW + 2.5, k = c.k.x;
    if (k < 0.99) { const r = 1.4 + c.hot.x * 1.1; g.beginPath(); g.arc(x + cw / 2, y + ch / 2, r, 0, 7); g.fillStyle = pick('#c9c9cd', '#4b4b50', 1 - k); g.fill(); }
    if (k < 0.01) continue;
    const w = lerp(3, cw, k), h = lerp(3, ch, k), gap = 1.1, one = (w - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) block(x + (cw - w) / 2 + i * (one + gap), y + (ch - h) / 2, Math.max(0.6, one), h, clamp(one / 2.4, 0, 2.6), blue(clamp(k * 1.4)));
  }
  // A ring marks the next run.
  const first = upcoming[0], pulse = still() ? 0 : 0.5 - 0.5 * Math.cos(clock * 3.2);
  if (ringX.to !== first.h || ringY.to !== first.d) { ringX.to = first.h; ringY.to = first.d; ringOn.x = 0; ringOn.v = 0; }
  stepSpring(ringOn, 1, 12 * quick, dt);
  const grow = lerp(4, 0.6 + pulse * 0.9, ringOn.x);
  g.beginPath(); g.roundRect(LEFT + first.h * COL + 1 - grow - 0.6, 1 + first.d * ROW + 2.5 - grow - 0.6, cw + 2 * grow + 1.2, ch + 2 * grow + 1.2, 3.6 + grow); g.strokeStyle = pick('#1f1f1f', '#f1f1f2', ringOn.x); g.lineWidth = 1.3; g.stroke();
  // Hours along the bottom. The two ends of the block push the regular ones aside.
  g.font = '400 11.5px "Geist Mono"'; g.textAlign = 'center';
  const a = edge.h0.x, b = edge.h1.x - 1, mid = (h) => LEFT + (h + 0.5) * COL, base = 7 * ROW + 15;
  for (const h of [0, 6, 12, 18, 23]) { g.fillStyle = pick('#97979c', '#77777d', clamp(Math.min(Math.abs(h - a), Math.abs(h - b)) - 1.2)); g.fillText(two(h), mid(h), base); }
  g.fillStyle = blue(1); g.font = '500 11.5px "Geist Mono"';
  g.fillText(two(Math.round(a)), mid(a), base); if (b - a > 0.5) { g.fillStyle = blue(clamp(b - a - 1)); g.fillText(two(Math.round(b)), mid(b), base); }
  g.textAlign = 'left';
}

function tick(dt) {
  clock += dt; copied = Math.max(0, copied - dt);
  const quick = still() ? 1000 : 1, line = cron(), upcoming = next(3);
  for (const [k, to] of [['h0', s.h0], ['h1', s.h1 + 1], ['d0', s.d0], ['d1', s.d1 + 1]]) stepSpring(edge[k], to, (drag ? 34 : 20) * quick, dt);
  for (const c of cells) {
    const far = drag ? 0 : Math.hypot(c.h - s.h0, (c.d - s.d0) * 1.5);
    stepSpring(c.k, +hits(c.h, c.d), (hits(c.h, c.d) ? 26 - Math.min(13, far * 0.7) : 24) * quick, dt);
    stepSpring(c.hot, +(!drag && over?.h === c.h && over?.d === c.d), 30 * quick, dt);
  }
  dayInk.forEach((k, d) => stepSpring(k, +(d >= s.d0 && d <= s.d1), 24 * quick, dt));
  stepSpring(hourOn, +(field === 'hour'), 22 * quick, dt); stepSpring(dayOn, +(field === 'weekday'), 22 * quick, dt);
  draw(dt, quick, upcoming);
  fields.forEach((f, i) => { f.text.set(line[i]); f.text.tick(dt, quick); stepSpring(f.on, +(field === f.name), 24 * quick, dt); f.el.style.setProperty('--on', f.on.x); });
  q('#fields').ariaLabel = line.join(' ');
  says.set(sentence()); says.tick(dt, quick);
  mark(copied ? 'check' : 'copy', quick, dt); q('#copy').ariaLabel = copied ? 'Copied' : 'Copy cron line';
  const at = EVERY.findIndex(([m]) => m === s.every), to = opts[at].el;
  if (!glide.w.x) { glide.x.x = to.offsetLeft; glide.w.x = to.offsetWidth; }
  stepSpring(glide.x, to.offsetLeft, 22 * quick, dt); stepSpring(glide.w, to.offsetWidth, 22 * quick, dt);
  key.style.transform = `translateX(${glide.x.x}px)`; key.style.width = `${glide.w.x}px`;
  opts.forEach((o, i) => { stepSpring(o.on, +(i === at), 22 * quick, dt); o.el.style.setProperty('--on', o.on.x); o.el.ariaChecked = i === at; o.el.tabIndex = i === at ? 0 : -1; });
  runs.forEach((r, i) => { r.a.set(upcoming[i].time); r.b.set(upcoming[i].day); r.a.tick(dt, quick); r.b.tick(dt, quick); });
  const week = hours().length * perHour() * (s.d1 - s.d0 + 1);
  puckA.set('#2b66f6', 1); puckB.set('#7c4ddb', 1);
  box.tick(dt, quick, { say: 'Cron schedule', count: week === 1 ? '1 run a week' : `${week} runs a week`, part: hours().length * (s.d1 - s.d0 + 1) / 168, color: '#2b66f6', done: false });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '400 12px "Geist Mono"', '500 20px "Geist Mono"'].map((f) => document.fonts.load(f)));
run(tick, () => ({ ...box.state, cron: cron().join(' '), says: says.text, next: next(3).map((r) => `${r.day} ${r.time}`), lit: cells.filter((c) => c.k.x > 0.5).map((c) => `${c.d}:${c.h}`), count: document.getElementById('count').textContent, copied: copied > 0 }));
