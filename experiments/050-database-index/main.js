import { run } from '../../lib/run.js';
import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { button } from '../../lib/button.js';
import { canvas, fit, still } from '../../lib/stage.js';
import { TABLE, LEAVES, SPLIT, PEOPLE } from './data.js';

const W = 472, H = 560, A = 8.1, COLS = 30, ROWS = 24, LCOLS = 15, LROWS = 11, HOT = [255, 106, 61], GREEN = [15, 163, 107], $ = (id) => document.getElementById(id), g = canvas($('stage'), W, H), spring = (x) => ({ x, v: 0 }), text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const PLAY = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M240,128a15.74,15.74,0,0,1-7.6,13.51L88.32,229.65a16,16,0,0,1-16.2.3A15.86,15.86,0,0,1,64,216.13V39.87a15.86,15.86,0,0,1,8.12-13.82,16,16,0,0,1,16.2.3L232.4,114.49A15.74,15.74,0,0,1,240,128Z"/></svg>', PLUS = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z"/></svg>', MINUS = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M228,128a12,12,0,0,1-12,12H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,128Z"/></svg>';
// Every tile is one 4 KB page. The table lies on the floor, the index floats over it: 165 leaves, 2 pages above them, 1 root.
const iso = (c, r, cols, rows, cx, cy, a = A) => [cx + (c - r - (cols - rows) / 2) * a, cy + ((c + r - (cols + rows) / 2 + 1) * a) / 2];
const floor = Array.from({ length: TABLE }, (_, i) => { const [x, y] = iso(i % COLS, Math.floor(i / COLS), COLS, ROWS, 236, 412); return { x, y, base: y, a: A, read: -9, k: spring(0), i }; });
const leaf = Array.from({ length: LEAVES }, (_, i) => { const [x, y] = iso(i % LCOLS, Math.floor(i / LCOLS), LCOLS, LROWS, 236, 236); return { x, y, a: A, read: -9, k: spring(0), i, wait: 0.35 + i * 0.0045 }; });
const mid = [0, 1].map((i) => ({ x: 206 + i * 60, y: 134 + i * 14, a: 13, read: -9, k: spring(0), i, wait: 0.18 + i * 0.06 })), root = { x: 236, y: 72, a: 17, read: -9, k: spring(0), i: 0, wait: 0 };
const all = [...floor, ...leaf, ...mid, root];
const drop = spring(-118); // the table makes room for the index above it
let t = 0, who = 1, index = false, changed = -9, job = null, last = null, before = null, links = [];
const people = PEOPLE.map((p, i) => { const b = document.createElement('button'); b.textContent = p.name[0].toUpperCase() + p.name.slice(1); b.onclick = () => { if (i !== who) { who = i; clear(); } }; b.onpointerenter = (e) => b.classList.toggle('hot', e.pointerType === 'mouse'); b.onpointerleave = () => b.classList.remove('hot'); $('who').append(b); return b; });
function clear() { job = null; last = null; links = []; for (const p of all) p.read = -9; }
function reads() { // the pages the database opens, with the moment each one lights up
  const p = PEOPLE[who]; if (!index) return floor.map((f) => [f, 0.1 + (f.i / TABLE) * 2.1]);
  const o = [[root, 0.1]]; for (const m of p.mid) o.push([mid[m], 0.42]); for (const l of p.leaf) o.push([leaf[l], 0.76]); for (const f of p.inner) o.push([floor[f], 1.0]); p.found.forEach((f, i) => o.push([floor[f], 1.16 + i * 0.09]));
  for (const m of p.mid) links.push([root, mid[m], 0.14]); for (const l of p.leaf) links.push([mid[l < SPLIT ? 0 : 1], leaf[l], 0.46]); p.found.forEach((f, i) => links.push([leaf[p.leaf[0]], floor[f], 0.82 + i * 0.09])); return o;
}
$('run').onclick = () => { if (job) return; clear(); const list = reads().sort((a, b) => a[1] - b[1]); job = { at: t, list, n: 0, end: list.at(-1)[1] + 0.25 }; };
$('add').onclick = () => { if (job) return; index = !index; changed = t; clear(); };
const go = button($('run'), { on: ['#14201b', '#ffffff', '#14201b'], off: ['#e9efeb', '#7d8a83', '#e0e7e3'] }, 'on'), add = button($('add'), { on: ['#ffffff', '#14201b', '#d8dfdb'], off: ['#ffffff', '#b1bab5', '#e8edea'] }, 'on');
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), rgb = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`;
function tile(p, hue, on, thick, rest) {
  const { x, a } = p, y = p.y - on * 9, s = 0.84, u = a * s, v = (a * s) / 2, top = mix(rest, hue, on), h = thick + on * 9;
  g.fillStyle = rgb(mix(top, [20, 40, 50], 0.2)); g.beginPath(); g.moveTo(x - u, y); g.lineTo(x, y + v); g.lineTo(x, y + v + h); g.lineTo(x - u, y + h); g.fill();
  g.fillStyle = rgb(mix(top, [20, 40, 50], 0.32)); g.beginPath(); g.moveTo(x + u, y); g.lineTo(x, y + v); g.lineTo(x, y + v + h); g.lineTo(x + u, y + h); g.fill();
  g.fillStyle = rgb(top); g.beginPath(); g.moveTo(x, y - v); g.lineTo(x + u, y); g.lineTo(x, y + v); g.lineTo(x - u, y); g.fill();
}
function tick(dt) {
  t += dt; const q = still.matches ? 1 : dt, p = PEOPLE[who];
  if (job) { const at = still.matches ? 99 : t - job.at; while (job.n < job.list.length && job.list[job.n][1] <= at) job.list[job.n++][0].read = t; if (at > job.end) { last = { n: job.n, index, rows: p.rows }; if (!index) before = job.n; job = null; } }
  const found = new Set(index || last || job ? p.found.map((i) => floor[i]) : []), age = still.matches ? 9 : t - changed;
  g.clearRect(0, 0, W, H);
  const shade = (cx, cy, w2, a) => { g.save(); g.shadowColor = `rgba(20,50,40,${a})`; g.shadowBlur = 90; g.shadowOffsetY = 2000 * 4; g.beginPath(); g.moveTo(cx, cy - w2 / 2 - 2000); g.lineTo(cx + w2, cy - 2000); g.lineTo(cx, cy + w2 / 2 - 2000); g.lineTo(cx - w2, cy - 2000); g.fillStyle = '#000'; g.fill(); g.restore(); };
  stepSpring(drop, index ? 0 : -118, 9, q); const D = drop.x; for (const f of floor) f.y = f.base + D;
  shade(236, 432 + D, 206, 0.16);
  const paint = (list, hue, thick, rest) => { for (const f of list) {
    const lit = f.read > 0, hit = found.has(f) && lit, fresh = lit ? Math.exp(-(t - f.read) * 7) : 0; stepSpring(f.k, lit ? (hit || list !== floor ? 1 : index ? 0.75 : 0.3) : 0, 16, q); tile(f, hue, clamp(Math.max(f.k.x, still.matches ? 0 : fresh)), thick, rest); } };
  paint(floor, index ? GREEN : HOT, 4, [220, 229, 225]);
  const part = (f) => { const k = clamp((age - (index ? f.wait : (1 - f.wait) * 0.25)) / 0.32); return index ? smooth(k) : 1 - smooth(k); }, shown = index || age < 0.8;
  if (shown) {
    const k = part(leaf[80]); shade(236, 250, 104 * k, 0.12 * k);
    for (const list of [leaf, mid, [root]]) for (const f of list) { const a = part(f); if (a < 0.01) continue; g.globalAlpha = a; const y = f.y; f.y -= (1 - a) * 26; const lit = f.read > 0; stepSpring(f.k, +lit, 16, q); tile(f, GREEN, clamp(f.k.x), list === leaf ? 4 : 7, [186, 226, 207]); f.y = y; g.globalAlpha = 1; }
    if (age < 9 || index) { const a = clamp((age - 0.7) / 0.3) * +index; g.globalAlpha = a; g.fillStyle = '#14201b'; g.font = '560 14.5px "Hanken Grotesk"'; g.fillText('Index', 348, 226); g.fillStyle = '#74807a'; g.font = '400 13px "Hanken Grotesk"'; g.fillText('168 pages', 348, 243); g.globalAlpha = 1; }
  }
  const since = job ? t - job.at : last ? 9 : -1; if (since >= 0) for (const [a, b, at] of links) { const k = smooth(clamp((since - at) / 0.3)); if (!k) continue; const ay = a.y - 9 * a.k.x + a.a / 2 + 2, by = b.y - 11 - b.a / 4, x = lerp(a.x, b.x, k), y = lerp(ay, by, k); g.beginPath(); g.moveTo(a.x, ay); g.lineTo(x, y); g.strokeStyle = '#fff'; g.lineWidth = 4.500; g.lineCap = 'round'; g.globalAlpha = 0.85; g.stroke(); g.globalAlpha = 1; g.strokeStyle = rgb(GREEN); g.lineWidth = 2; g.stroke(); if (k < 1) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = rgb(GREEN); g.fill(); } }
  g.fillStyle = '#14201b'; g.font = '560 14.5px "Hanken Grotesk"'; g.fillText('Orders table', 28, 494 + D); g.fillStyle = '#74807a'; g.font = '400 13px "Hanken Grotesk"'; g.fillText('710 pages, 24,000 rows', 28, 511 + D);

  const n = job ? job.n : last ? last.n : 0; text($('count'), `${n}`); $('count').style.color = !n ? '#b9c2bd' : index ? '#08734b' : '#cf4517';
  text($('then'), job ? (index ? 'Following the index' : 'Checking every page') : last ? `Found ${last.rows} ${last.rows === 1 ? 'order' : 'orders'}${index && before ? `, down from ${before} pages` : ''}` : 'Run the query to count them'); text($('sub'), index ? 'Orders are indexed by email' : 'Orders have no index on email');
  if ($('sql').dataset.who !== p.name) { $('sql').dataset.who = p.name; $('sql').innerHTML = `<b>SELECT</b> * <b>FROM</b> orders\n<b>WHERE</b> email =\n  <span>'${p.name}@example.com'</span>`; }
  people.forEach((b, i) => { b.setAttribute('aria-pressed', i === who); b.disabled = !!job; });
  $('run').disabled = $('add').disabled = !!job; go.set(job ? 'Reading' : `${PLAY}Run query`, job ? 'off' : 'on'); add.set(index ? `${MINUS}Drop index` : `${PLUS}Add index`, job ? 'off' : 'on'); go.tick(q); add.tick(q);
}
await Promise.all(['560 15px "Hanken Grotesk"', '600 15px "Hanken Grotesk"', '400 14px "Hanken Grotesk"', '400 14px "Geist Mono"', '600 14px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 920);
run(tick, () => ({ who: PEOPLE[who].name, index, busy: !!job, last, read: all.filter((p) => p.read > 0).length, count: $('count').textContent, then: $('then').textContent }));
