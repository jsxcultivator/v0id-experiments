import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { isDark, pick, sharp } from '../../lib/theme.js';
import { inside } from '../../lib/stage.js';
import { tray, feel, show, spring, still } from '../../lib/tray.js';

// 256 addresses, 10.0.0.0 to 10.0.0.255, one tile each. A subnet can only be cut exactly in half.
// AWS keeps the first four addresses and the last one in every subnet, and allows nothing smaller than a /28.
// https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html
const SMALLEST = 28, KEPT = 5, W = 366, H = 252, A = 9.1, THICK = 7, GAPS = [1.5, 1.2, 0.8, 0.6], SHOWN = 5, ROW = 32;
const HUES = [[59, 116, 246], [247, 166, 43], [24, 178, 150], [146, 96, 240], [236, 92, 160], [120, 186, 48], [40, 170, 226], [222, 128, 60]];
const START = ['24:0', '25:128'];

// A block is written "prefix:first address". Cutting it leaves two blocks with one more bit.
const parts = (id) => id.split(':').map(Number), size = (bits) => 2 ** (32 - bits), kids = (id) => { const [b, at] = parts(id); return [`${b + 1}:${at}`, `${b + 1}:${at + size(b + 1)}`]; };
const parent = (id) => { const [b, at] = parts(id); return `${b - 1}:${at - (at % size(b - 1))}`; };
const cidr = (id) => { const [b, at] = parts(id); return `10.0.0.${at}/${b}`; }, room = (id) => size(parts(id)[0]) - KEPT;
const cuts = new Map(); // every block that can be cut, with how far open the cut is
for (let b = 24; b < SMALLEST; b++) for (let at = 0; at < 256; at += size(b)) cuts.set(`${b}:${at}`, { on: START.includes(`${b}:${at}`), k: spring(+START.includes(`${b}:${at}`)) });
const leaves = (id = '24:0') => (cuts.get(id)?.on ? kids(id).flatMap(leaves) : [id]);
const canCut = (id) => parts(id)[0] < SMALLEST, canJoin = (id) => parts(id)[0] > 24 && kids(parent(id)).every((k) => !cuts.get(k)?.on);
const hue = new Map(); // the first half keeps its colour, the second takes a free one
function paint() {
  const now = leaves();
  for (const id of [...hue.keys()]) if (!now.includes(id)) { const at = parts(id)[1], heir = now.find((n) => parts(n)[1] === at); if (heir && !hue.has(heir)) hue.set(heir, hue.get(id)); hue.delete(id); }
  now.forEach((id) => { if (hue.has(id)) return; const used = [...hue.values()], n = HUES.findIndex((_, i) => !used.includes(i)); hue.set(id, n < 0 ? (used.length * 3) % HUES.length : n); });
}
let over = null, hint = null, at = null, clock = 0;
const cut = (id) => { if (!canCut(id)) return; cuts.get(id).on = true; hint = null; paint(); };
const join = (id) => { if (!canJoin(id)) return; const p = parent(id); cuts.get(p).on = false; hint = null; over = null; paint(); };
paint();

const box = tray(document.getElementById('tray'), [
  { icon: 'stack', text: 'Merge all', run: () => { cuts.forEach((c) => { c.on = false; }); paint(); }, off: () => leaves().length === 1 },
  { icon: 'arrow-counter-clockwise', text: 'Reset', run: () => { cuts.forEach((c, id) => { c.on = START.includes(id); }); paint(); }, off: () => [...cuts].every(([id, c]) => c.on === START.includes(id)) },
]);
box.inner.innerHTML = `<article class="sheet" id="map"><canvas id="land" width="${W}" height="${H}" style="width:${W}px;height:${H}px" aria-hidden="true"></canvas>
  <div class="fact" id="free"><b></b><small>usable addresses</small></div><div class="fact" id="lost"><b></b><small>reserved by AWS</small></div><div class="tip" id="tip"></div></article>
  <article class="sheet" id="list"><div id="rows" role="list" aria-label="Subnets"></div></article>`;
const q = (x) => box.inner.querySelector(x), land = q('#land'), tip = q('#tip'), list = q('#list');
const rows = new Map(), high = spring(0), tipOn = spring(0), tx = spring(0), ty = spring(0), free = spring(0), lost = spring(0);
function row(id) {
  const el = document.createElement('div'); el.className = 'net'; el.setAttribute('role', 'listitem');
  el.innerHTML = `<i class="key"></i><span class="cidr">${cidr(id)}</span><span class="room">${room(id)} usable</span><button class="join" aria-label="Merge ${cidr(id)} with its other half">Merge</button><button class="cut" aria-label="Split ${cidr(id)} in half">Split</button>`;
  q('#rows').append(el);
  const r = { id, el, key: el.firstChild, y: spring(0), on: spring(0), hot: spring(0), can: spring(0), fresh: true, join: el.querySelector('.join'), cut: el.querySelector('.cut') };
  el.onpointerenter = (e) => { if (e.pointerType === 'mouse') over = r.id; }; el.onpointerleave = () => { if (over === r.id) over = null; };
  feel(r.join, () => join(id)); feel(r.cut, () => cut(id));
  for (const [b, name] of [[r.join, 'join'], [r.cut, 'cut']]) { const enter = b.onpointerenter, leave = b.onpointerleave; b.onpointerenter = (e) => { enter(e); hint = { id, name }; }; b.onpointerleave = (e) => { leave(e); hint = null; }; }
  rows.set(id, r); return r;
}

// Each bit of an address picks a side, in turn: left or right, then back or front.
const tiles = Array.from({ length: 256 }, (_, n) => {
  let x = 0, y = 0; for (let i = 0; i < 4; i++) { x = x * 2 + ((n >> (7 - 2 * i)) & 1); y = y * 2 + ((n >> (6 - 2 * i)) & 1); }
  return { n, x, y, lift: spring(0), kept: spring(0), mix: spring(1), from: [0, 0, 0], to: null, px: 0, py: 0 };
}).sort((a, b) => a.x + a.y - b.x - b.y);
const home = (n) => { let id = '24:0'; while (cuts.get(id)?.on) { const [a, b] = kids(id); id = n < parts(b)[1] ? a : b; } return id; };
const puckA = box.puck(q('#free'), 'stack'), puckB = box.puck(q('#rows'), 'list-checks');

const point = (e) => { const p = inside(land, e); return { x: p.x * W, y: p.y * H }; };
function find({ x, y }) { // the nearest tile, a little forgiving so an opening cut doesn't lose the pointer
  let best = null, near = 1.9;
  for (const t of tiles) { const d = Math.abs(x - t.px) / A + Math.abs(y - t.py) / (A / 2); if (d < near) { near = d; best = t; } }
  return best && home(best.n);
}
land.addEventListener('pointermove', (e) => { at = point(e); });
land.addEventListener('pointerleave', () => { at = null; over = null; });
land.addEventListener('click', (e) => { const id = find(point(e)); if (id) cut(id); });

const rgb = (c) => `rgb(${c.map(Math.round).join()})`, blend = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
function draw(quick, dt, target) {
  const g = sharp(land, W, H), dark = isDark(), grey = dark ? [70, 70, 76] : [214, 215, 220], deep = dark ? [10, 10, 14] : [24, 22, 60];
  for (const t of tiles) {
    let ox = 0, oy = 0, id = '24:0';
    for (let i = 0; i < 4 && cuts.has(id); i++) { const c = cuts.get(id), [a, b] = kids(id), far = t.n >= parts(b)[1], d = GAPS[i] * c.k.x * (far ? 0.5 : -0.5); if (i % 2) oy += d; else ox += d; id = far ? b : a; }
    const u = t.x - 7.5 + ox, v = t.y - 7.5 + oy, mine = home(t.n), [bits, first] = parts(mine);
    stepSpring(t.lift, +(target === mine), 20 * quick, dt);
    stepSpring(t.kept, +(t.n < first + 4 || t.n === first + size(bits) - 1), (14 + (t.n % 5)) * quick, dt);
    const color = HUES[hue.get(mine)]; if (!t.to) t.to = t.from = color; if (t.to !== color) { t.from = blend(t.from, t.to, clamp(t.mix.x)); t.to = color; t.mix.x = 0; t.mix.v = 0; }
    stepSpring(t.mix, 1, (10 + ((t.x * 7 + t.y * 3) % 8)) * quick, dt);
    t.px = W / 2 + (u - v) * A; t.py = 140 + (u + v) * (A / 2); t.color = blend(t.from, t.to, clamp(t.mix.x)); t.draw = t.py - t.lift.x * 7 + t.kept.x * 3.5;
  }
  const quad = (pts, fill) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); g.fillStyle = fill; g.fill(); };
  g.save(); g.filter = 'blur(9px)'; g.beginPath(); // one path, because every blurred fill is slow
  for (const t of tiles) { const y = t.py + THICK + 11; g.moveTo(t.px, y - A / 2); g.lineTo(t.px + A, y); g.lineTo(t.px, y + A / 2); g.lineTo(t.px - A, y); g.closePath(); }
  g.fillStyle = dark ? 'rgba(0,0,0,.5)' : 'rgba(40,50,90,.17)'; g.fill(); g.restore();
  const e = 0.5;
  for (const t of tiles) {
    const c = blend(t.color, grey, t.kept.x), x = t.px, y = t.draw, v = A / 2, low = t.py + THICK - t.lift.x * 7;
    quad([[x - A + e, y], [x, y + v], [x, low + v], [x - A + e, low]], rgb(blend(c, deep, 0.13))); quad([[x + A - e, y], [x, y + v], [x, low + v], [x + A - e, low]], rgb(blend(c, deep, 0.3)));
    quad([[x, y - v + e / 2], [x + A - e, y], [x, y + v - e / 2], [x - A + e, y]], rgb(blend(c, [255, 255, 255], dark ? 0.06 : 0.2)));
  }
}

function tick(dt) {
  clock += dt; const quick = still() ? 1000 : 1;
  if (at) over = find(at);
  const now = leaves(); if (over && !now.includes(over)) over = null;
  const target = over, pair = hint?.name === 'join' ? parent(hint.id) : null;
  // Pointing at a block starts to open it. Pointing at Merge starts to close the gap.
  cuts.forEach((c, id) => { const peek = !c.on && canCut(id) && ((at && over === id) || (hint?.name === 'cut' && hint.id === id)); stepSpring(c.k, c.on ? (pair === id ? 0.45 : 1) : peek ? 0.32 : 0, (c.on ? 15 : 17) * quick, dt); });
  draw(quick, dt, target);
  now.forEach((id, i) => {
    let r = rows.get(id); if (!r) { r = row(id); const mum = [...rows.values()].find((o) => o.id === parent(id)) ?? kids(id).map((k) => rows.get(k)).find(Boolean); r.y.x = mum ? mum.y.x : i * ROW; if (!clock) r.on.x = 1; }
    r.i = i;
  });
  for (const [id, r] of rows) {
    const live = now.includes(id); if (live) stepSpring(r.y, r.i * ROW, 18 * quick, dt);
    stepSpring(r.on, +live, (live ? 18 : 40) * quick, dt); if (!live && r.on.x < 0.01) { r.el.remove(); rows.delete(id); continue; }
    stepSpring(r.hot, +(target === id || (pair && live && parent(id) === pair)), 28 * quick, dt); stepSpring(r.can, +canJoin(id), 24 * quick, dt);
    r.el.style.transform = `translateY(${r.y.x}px)`; r.el.style.setProperty('--on', r.hot.x); show(r.el, r.on.x, 4); r.el.inert = !live;
    if (live) r.key.style.background = rgb(HUES[hue.get(id)]);
    show(r.join, r.can.x, 2); r.join.inert = !canJoin(id); r.cut.disabled = !canCut(id); r.cut.style.opacity = canCut(id) ? 1 : 0;
  }
  if (!high.x) high.x = now.length * ROW; stepSpring(high, Math.min(SHOWN, now.length) * ROW, 18 * quick, dt);
  list.style.height = `${high.x + 10}px`; q('#rows').style.height = `${now.length * ROW}px`;
  const kept = now.length * KEPT; if (!lost.x) { lost.x = kept; free.x = 256 - kept; } stepSpring(lost, kept, 11 * quick, dt); stepSpring(free, 256 - kept, 11 * quick, dt);
  for (const [el, v] of [[q('#free b'), free], [q('#lost b'), lost]]) { const s = `${Math.round(v.x)}`; if (el.textContent !== s) el.textContent = s; }

  const say = at && over; if (say) { const s = canCut(over) ? `${cidr(over)}` : `${cidr(over)} smallest`; if (tip.textContent !== s) tip.textContent = s; const x = clamp(at.x + 16, 6, W - tip.offsetWidth - 6), y = clamp(at.y - 34, 6, H - 30); if (tipOn.x < 0.05) { tx.x = x; ty.x = y; } stepSpring(tx, x, 40 * quick, dt); stepSpring(ty, y, 40 * quick, dt); }
  stepSpring(tipOn, +!!say, 28 * quick, dt); show(tip, tipOn.x, 2); tip.style.transform = `translate(${tx.x}px, ${ty.x}px)`;
  if (over && canCut(over) && at) land.dataset.hand = ''; else delete land.dataset.hand; land.style.cursor = over && canCut(over) ? 'pointer' : 'default';
  puckA.set('#3b74f6', 1); puckB.set('#18b296', 1);
  box.tick(dt, quick, { say: 'Subnets', count: `${now.length} in 10.0.0.0/24`, part: (256 - kept) / 256, color: '#3b74f6', done: false });
}
await Promise.all(['500 13px "Hanken Grotesk"', '400 12px "Geist Mono"', '500 26px "Geist Mono"'].map((f) => document.fonts.load(f)));
run(tick, () => { const now = leaves(), hits = new Map(); for (const t of tiles) { const id = home(t.n); hits.set(id, (hits.get(id) ?? 0) + (t.kept.x < 0.5)); } return { ...box.state, subnets: now.map(cidr), usable: q('#free b').textContent, lost: q('#lost b').textContent, tiles: now.map((id) => hits.get(id)), rows: [...rows.values()].sort((a, b) => a.y.x - b.y.x).map((r) => r.el.querySelector('.cidr').textContent), over: over && cidr(over), hues: now.map((id) => hue.get(id)), spots: tiles.filter((t) => t.n % 32 === 21).map((t) => [t.n, t.px, t.py]) }; });
