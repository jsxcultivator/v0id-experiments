import { run } from '../../lib/run.js';
import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { rng, canvas, fit, still, inside } from '../../lib/stage.js';
import { LOGOS } from './logos.js';

// Sample fares. Rows are departures on 1 to 12 March 2027, columns are returns on 3 to 28 March.
const ROWS = 12, COLS = 26, P = 22, X = 60, Y = 20, S = 18, FIRST = 3, MIN = 2, MAX = 27; // nights 2 to 27 use the same columns below
const R = rng(41), DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], day = (d) => DAYS[d % 7]; // 1 March 2027 is a Monday
const flights = { ANA: ['11:20 to 15:25', '16:50 to 10:05'], JAL: ['12:55 to 17:10', '18:05 to 11:10'], United: ['10:45 to 14:40', '18:10 to 11:15'] };
const names = Object.keys(LOGOS);
const out = Array.from({ length: ROWS }, (_, r) => ({ fare: Math.round(318 + { Fri: 92, Sat: 74, Thu: 30, Sun: 22, Mon: 0, Tue: -34, Wed: -28 }[day(r + 1)] + 34 * Math.sin(r * 0.62 + 2.2) + R() * 26), by: names[Math.floor(R() * 3)] }));
const back = Array.from({ length: COLS }, (_, c) => ({ fare: Math.round(322 + { Sun: 96, Sat: 62, Mon: 34, Fri: 26, Thu: 0, Tue: -30, Wed: -38 }[day(c + FIRST)] + 58 * Math.sin(c * 0.29 + 0.4) + R() * 24), by: names[Math.floor(R() * 3)] }));
const cells = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const n = c + FIRST - (r + 1); if (n < MIN) { cells.push(null); continue; }
  const stay = n < 6 ? (6 - n) * 46 : n > 20 ? (n - 20) * 17 : 0;
  cells.push({ r, c, n, price: out[r].fare + back[c].fare + stay + Math.round((R() - 0.5) * 44), stay });
}
const real = cells.filter(Boolean), low = Math.min(...real.map((c) => c.price)), top = [...real].sort((a, b) => a.price - b.price)[Math.floor(real.length * 0.93)].price;
const byNight = Array.from({ length: MAX - MIN + 1 }, (_, i) => Math.min(...real.filter((c) => c.n === i + MIN).map((c) => c.price)));

let lo = MIN, hi = MAX, hover = null, picked = null, drag = null;
const inBand = (n) => n >= lo && n <= hi, best = () => real.reduce((a, c) => (inBand(c.n) && (!a || c.price < a.price) ? c : a), null);
const on = byNight.map(() => ({ x: 1, v: 0 })), pin = { x: { x: best().c, v: 0 }, y: { x: best().r, v: 0 } }, gl = { x: 0, v: 0 }, edge = { lo: { x: lo, v: 0 }, hi: { x: hi + 1, v: 0 } }, cash = { x: best().price, v: 0 };
const rowOn = out.map(() => ({ x: 0, v: 0 })), colOn = back.map(() => ({ x: 0, v: 0 })), nightOn = byNight.map(() => ({ x: 0, v: 0 }));
const $ = (id) => document.getElementById(id), g = canvas($('grid'), 768, 408); g.translate(8, 0); // room for the date chips

const ramp = [[11, 112, 72], [38, 158, 104], [126, 205, 160], [201, 231, 210], [234, 236, 229], [238, 235, 229]];
function tint(price) { const t = clamp((price - low) / (top - low)) ** 0.85 * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(t)); return ramp[i].map((v, k) => Math.round(lerp(v, ramp[i + 1][k], t - i))); }
for (const c of real) c.rgb = `rgb(${tint(c.price)})`;

const area = $('cells');
const cellAt = (e) => { const m = inside(area, e), r = clamp(Math.floor(m.y * ROWS), 0, ROWS - 1), c = clamp(Math.floor(m.x * COLS), 0, COLS - 1), k = cells[r * COLS + c]; return k && inBand(k.n) ? k : null; };
area.addEventListener('pointermove', (e) => { hover = cellAt(e); }); area.addEventListener('pointerleave', () => { hover = null; });
area.addEventListener('click', (e) => { const k = cellAt(e); if (k) picked = picked === k ? null : k; });
area.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key], now = hover ?? picked ?? best();
  if (step) { const r = now.r + step[0], c = now.c + step[1], k = r >= 0 && r < ROWS && c >= 0 && c < COLS ? cells[r * COLS + c] : null; if (k && inBand(k.n)) hover = k; }
  else if (e.key === 'Enter') picked = now; else if (e.key === 'Escape') { picked = null; hover = null; } else return;
  e.preventDefault();
});
area.addEventListener('blur', () => { hover = null; });
function setBand(a, b) { lo = a; hi = b; if (picked && !inBand(picked.n)) picked = null; if (hover && !inBand(hover.n)) hover = null; }
const nightX = (e) => inside($('plot'), e).x * 752 - X;
for (const [id, kind] of [['lo', 'lo'], ['hi', 'hi'], ['band', 'band']]) {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); drag = { kind, x: nightX(e), lo, hi }; el.style.cursor = kind === 'band' ? 'grabbing' : ''; });
  el.addEventListener('pointermove', (e) => {
    if (drag?.kind !== kind) return; const by = Math.round((nightX(e) - drag.x) / P), wide = drag.hi - drag.lo;
    if (kind === 'lo') setBand(clamp(drag.lo + by, MIN, hi), hi); else if (kind === 'hi') setBand(lo, clamp(drag.hi + by, lo, MAX));
    else { const a = clamp(drag.lo + by, MIN, MAX - wide); setBand(a, a + wide); }
  });
  const end = () => { drag = null; el.style.cursor = ''; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
for (const id of ['lo', 'hi']) $(id).addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && drag) { setBand(drag.lo, drag.hi); drag = null; return; }
  const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!by) return; e.preventDefault();
  if (id === 'lo') setBand(clamp(lo + by, MIN, hi), hi); else setBand(lo, clamp(hi + by, lo, MAX));
});

const text = (id, s) => { if ($(id).textContent !== s) $(id).textContent = s; };
const type = (w, size, colour, align = 'left') => { g.font = `${w} ${size}px Geist`; g.fillStyle = colour; g.textAlign = align; };
const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const GREEN = '#17945D', INK = '#1b1b1a';
function units(x, y, count, colour, up) { g.fillStyle = colour; for (let i = 0; i < count; i++) { if (up) box(x, y - i * 4.6, S, 3, 1); else box(x + i * 5, y, 3.4, 12, 1); g.fill(); } }

function tick(dt) {
  const q = still.matches ? 1 : dt, b = best(), f = hover ?? picked ?? b;
  on.forEach((s, i) => stepSpring(s, inBand(i + MIN) ? 1 : 0, 17, q));
  stepSpring(gl, hover && !drag ? 1 : 0, 18, q); stepSpring(pin.x, f.c, 24, q); stepSpring(pin.y, f.r, 24, q); stepSpring(cash, f.price, 20, q);
  stepSpring(edge.lo, lo, 38, q); stepSpring(edge.hi, hi + 1, 38, q);
  rowOn.forEach((s, i) => stepSpring(s, f.r === i ? 1 : 0, 24, q)); colOn.forEach((s, i) => stepSpring(s, f.c === i ? 1 : 0, 24, q)); nightOn.forEach((s, i) => stepSpring(s, f.n === i + MIN ? 1 : 0, 24, q));

  g.clearRect(-8, 0, 768, 408); g.textBaseline = 'middle'; g.letterSpacing = '0px';
  type(400, 11.5, '#a09e97'); g.fillText('March', 0, 9);
  // The matrix. A cell shrinks to a dot when its length of stay is filtered out.
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = cells[r * COLS + c], x = X + c * P + P / 2, y = Y + r * P + P / 2;
    if (!k) { g.fillStyle = '#e9e7e2'; g.fillRect(x - 1, y - 1, 2, 2); continue; }
    const s = clamp(on[k.n - MIN].x, 0, 1.1), size = lerp(4, S, s), line = Math.max(rowOn[r].x, colOn[c].x);
    g.globalAlpha = 1 - 0.38 * gl.x * (1 - line) * s; g.fillStyle = s < 0.04 ? '#dddbd5' : k.rgb; box(x - size / 2, y - size / 2, size, size, lerp(1.5, 4.5, s)); g.fill();
  }
  g.globalAlpha = 1;
  // Dates. The one in focus becomes a dark chip.
  for (let r = 0; r < ROWS; r++) { const y = Y + r * P + P / 2, k = rowOn[r].x; if (k > 0.02) { g.globalAlpha = k; g.fillStyle = INK; box(-6, y - 9, 52, 18, 6); g.fill(); g.globalAlpha = 1; } type(k > 0.5 ? 500 : 400, 11.5, k > 0.5 ? '#fff' : '#85837d'); g.fillText(day(r + 1), 0, y + 0.5); type(k > 0.5 ? 500 : 400, 11.5, k > 0.5 ? '#fff' : '#85837d', 'right'); g.fillText(r + 1, 40, y + 0.5); }
  for (let c = 0; c < COLS; c++) { const x = X + c * P + P / 2, k = colOn[c].x, d = c + FIRST, rest = d % 7 === 0 || d % 7 === 6; if (k > 0.02) { g.globalAlpha = k; g.fillStyle = INK; box(x - 10.5, 0, 21, 17, 6); g.fill(); g.globalAlpha = 1; } type(k > 0.5 || rest ? 500 : 400, 11, k > 0.5 ? '#fff' : rest ? '#4d4b47' : '#a09e97', 'center'); g.fillText(d, x, 9); }
  // What each leg costs on its own: outbound to the right, return below.
  type(400, 11.5, '#a09e97'); g.fillText('Out', 646, 9); g.fillText('Back', 0, 300);
  out.forEach((o, r) => { const k = rowOn[r].x, y = Y + r * P + 5; units(646, y, Math.round((o.fare - 200) / 24), k > 0.5 ? INK : '#dcdad4'); if (k > 0.02) { g.globalAlpha = k; type(500, 12, INK, 'right'); g.fillText(`$${o.fare}`, 752, y + 6.5); g.globalAlpha = 1; } });
  back.forEach((o, c) => units(X + c * P + 2, 309, Math.round((o.fare - 200) / 55), colOn[c].x > 0.5 ? INK : '#dcdad4', true));
  type(500, 12, INK); g.fillText(`$${back[f.c].fare}`, 646, 301);
  // Cheapest fare for each length of stay. The selected range is the same diagonal as above.
  const L = X + (edge.lo.x - MIN) * P, Rr = X + (edge.hi.x - MIN) * P;
  g.fillStyle = '#f1f6f2'; box(L, 340, Rr - L, 62, 6); g.fill();
  type(400, 11.5, '#a09e97'); g.fillText('Nights', 0, 393);
  byNight.forEach((p, i) => {
    const x = X + i * P, s = clamp(on[i].x), k = nightOn[i].x, h = Math.round(2 + 7 * clamp((p - low) / 420));
    units(x + 2, 380, h, k > 0.5 ? INK : s > 0.5 ? GREEN : '#dcdad4', true); type(k > 0.5 ? 600 : 400, 10.5, k > 0.5 ? INK : s > 0.5 ? '#5d6b62' : '#b9b7b0', 'center'); g.fillText(i + MIN, x + P / 2, 393);
  });
  type(500, 12, INK); g.fillText(lo === hi ? `${lo} nights` : lo === MIN && hi === MAX ? 'Any length' : `${lo} to ${hi} nights`, 646, 371);
  // The ring marks the fare in focus. It travels to the cheapest one when the range changes.
  const px = X + pin.x.x * P + 2, py = Y + pin.y.x * P + 2;
  g.strokeStyle = '#fff'; g.lineWidth = 5; box(px - 1.5, py - 1.5, S + 3, S + 3, 6); g.stroke(); g.strokeStyle = INK; g.lineWidth = 2; box(px - 1.5, py - 1.5, S + 3, S + 3, 6); g.stroke();

  $('lo').style.left = `${L}px`; $('hi').style.left = `${Rr}px`; $('band').style.left = `${L}px`; $('band').style.width = `${Rr - L}px`;
  text('price', `$${Math.round(cash.x).toLocaleString('en-US')}`);
  const more = f.price - b.price; text('note', more ? `$${more} more than the cheapest` : lo === MIN && hi === MAX ? 'Cheapest in March' : lo === hi ? `Cheapest for ${lo} nights` : `Cheapest for ${lo} to ${hi} nights`);
  const legs = [[out[f.r], `${day(f.r + 1)} 1`.replace('1', f.r + 1), 0], [back[f.c], `${day(f.c + FIRST)} ${f.c + FIRST}`, 1]];
  legs.forEach(([o, when, i]) => {
    if ($(`l${i}`).dataset.by !== o.by) { const [fill, d] = LOGOS[o.by]; $(`l${i}`).dataset.by = o.by; $(`l${i}`).innerHTML = `<svg width="21" height="21" viewBox="0 0 24 24" role="img" aria-label="${o.by}"><path fill="${fill}" d="${d}"/></svg>`; }
    text(`a${i}`, `${i ? 'Return' : 'Leave'} ${when} March`); text(`b${i}`, `${o.by}, ${flights[o.by][i]}${i ? '' : ' next day'}`);
  });
  text('a2', `${f.n} nights`); text('b2', picked === f ? 'Selected' : 'in Tokyo');
  for (const [id, v] of [['lo', lo], ['hi', hi]]) { const e = $(id); if (e.getAttribute('aria-valuenow') !== `${v}`) { e.setAttribute('aria-valuemin', id === 'lo' ? MIN : lo); e.setAttribute('aria-valuemax', id === 'lo' ? hi : MAX); e.setAttribute('aria-valuenow', v); e.setAttribute('aria-valuetext', `${v} nights`); } }
}
fit(document.querySelector('main'), 840);
run(tick, () => { const f = hover ?? picked ?? best(); return { lo, hi, focus: f, best: best(), picked, price: Math.round(cash.x), shown: real.filter((c) => inBand(c.n)).length, all: real, pin: [pin.x.x, pin.y.x] }; });
