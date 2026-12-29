import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, show, spring, still } from '../../lib/tray.js';

// Invoices are sample data.
const STATUS = { Overdue: ['warning', '#f08c00'], Due: ['clock', '#0a84ff'], Paid: ['check-circle', '#30a46c'] };
const OWNER = { Maya: '#d6409f', Priya: '#8e4ec6', Tomás: '#12a594' };
const DATA = [['Lumen Labs', 'Paid', 'Tomás', 860], ['Atlas Rail', 'Due', 'Maya', 3100], ['Harbor Foods', 'Overdue', 'Priya', 1250], ['Fieldnote', 'Paid', 'Maya', 420], ['Kestrel Bank', 'Due', 'Tomás', 2400], ['Brightpath', 'Overdue', 'Maya', 640], ['Cedar Clinic', 'Paid', 'Priya', 1980]];
const COLS = { name: { text: 'Customer' }, status: { text: 'Status', glyph: 'tag', groups: Object.keys(STATUS) }, owner: { text: 'Owner', glyph: 'user-circle', groups: Object.keys(OWNER) }, amount: { text: 'Amount' } };
const ROW = 29, HEAD = 29, WIDTH = 344, BLUE = '#0a84ff';
const money = (n) => `$${n.toLocaleString('en-US')}`;
const statusHtml = (v) => `<span class="mini" style="--c:${STATUS[v][1]}">${icon(STATUS[v][0])}${v}</span>`;
const ownerHtml = (v) => `<span class="who" style="--c:${OWNER[v]}"><i>${v[0]}</i>${v}</span>`;

let group = null, sort = null, drag = null, over = null;
const shut = new Set();
const regroup = (by) => { group = by; shut.clear(); };
const sortBy = (key) => { sort = sort?.key !== key ? { key, down: key === 'amount' } : sort.down === (key === 'amount') ? { key, down: !sort.down } : null; };
const box = tray(document.getElementById('tray'), [
  { icon: 'tag', text: 'Group by status', run: () => regroup('status'), off: () => group === 'status' },
  { icon: 'user-circle', text: 'Group by owner', run: () => regroup('owner'), off: () => group === 'owner' },
  { icon: 'arrow-counter-clockwise', text: 'Reset view', run: () => { regroup(null); sort = null; }, off: () => !group && !sort },
]);
box.inner.innerHTML = `<article class="sheet grid"><div id="slot"><svg aria-hidden="true"><rect x=".6" y=".6" width="326.8" height="28.8" rx="8.4"/></svg><div id="by"></div><button id="clear" aria-label="Remove grouping">${icon('x')}</button></div>
  <div id="heads">${Object.entries(COLS).map(([key, c]) => `<button class="col" data-key="${key}">${c.text}<span>${icon('arrow-down')}</span></button>`).join('')}</div><div id="rows" role="table" aria-label="Invoices"></div>
  <div id="ghost" aria-hidden="true"></div></article>`;
const q = (s) => box.inner.querySelector(s), sheet = q('.grid'), slot = q('#slot'), list = q('#rows'), ghost = q('#ghost');
const by = pill(q('#by'), { none: ['stack', 'Drag a column here to group'], status: ['tag', 'Status'], owner: ['user-circle', 'Owner'] }, 33);
const cols = Object.fromEntries([...box.inner.querySelectorAll('.col')].map((el) => {
  const key = el.dataset.key, c = { el, key, x: spring(0), on: spring(1), sorted: spring(0), turn: spring(0), arrow: el.querySelector('span'), dim: spring(0) };
  feel(el, () => { if (c.dragged) c.dragged = false; else sortBy(key); });
  return [key, c];
}));
const rows = DATA.map(([name, status, owner, amount], i) => {
  const el = document.createElement('div');
  el.className = 'row';
  el.setAttribute('role', 'row');
  el.innerHTML = `<b role="cell">${name}</b><div role="cell">${statusHtml(status)}</div><div role="cell">${ownerHtml(owner)}</div><em class="num" role="cell">${money(amount)}</em>`;
  list.append(el);
  const r = { el, i, name, status, owner, amount, y: spring(i * ROW), on: spring(1), h: spring(0), cells: { name: el.children[0], status: el.children[1], owner: el.children[2], amount: el.children[3] } };
  el.onpointerenter = (e) => { if (e.pointerType === 'mouse') over = r; };
  el.onpointerleave = () => { if (over === r) over = null; };
  return r;
});
const groups = ['status', 'owner'].flatMap((key) => COLS[key].groups.map((value) => {
  const el = document.createElement('button');
  el.className = 'group';
  const mine = rows.filter((r) => r[key] === value), color = key === 'status' ? STATUS[value][1] : OWNER[value];
  el.style.setProperty('--c', color);
  el.innerHTML = `<span class="caret">${icon('caret-down')}</span>${key === 'status' ? statusHtml(value) : ownerHtml(value)}<u class="num">${mine.length}</u><em class="num">${money(mine.reduce((n, r) => n + r.amount, 0))}</em>`;
  list.append(el);
  const g = { el, key, value, mine, y: spring(0), on: spring(0), turn: spring(0), id: `${key}:${value}`, caret: el.firstChild };
  feel(el, () => { if (!shut.delete(g.id)) shut.add(g.id); });
  return g;
}));
const tall = spring(rows.length * ROW), ready = spring(0), aimed = spring(0), set = spring(0), carry = spring(0), gx = spring(0), gy = spring(0);
const puckA = box.puck(q('#by .glyph'), 'receipt'), puckB = box.puck(rows[0].cells.status, 'check-circle');
feel(q('#clear'), () => regroup(null));

const local = (e) => { const r = sheet.getBoundingClientRect(), k = r.width / sheet.offsetWidth; return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; };
for (const key of ['status', 'owner']) {
  const c = cols[key];
  c.el.addEventListener('pointerdown', (e) => {
    if (e.button || drag) return;
    c.dragged = false;
    const at = local(e), left = c.x.x - 8;
    drag = { c, id: e.pointerId, from: at, at, dx: at.x - left, dy: at.y - 43, moved: false };
    c.el.setPointerCapture(e.pointerId);
  });
  c.el.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId || drag.c !== c) return;
    drag.at = local(e);
    if (!drag.moved && Math.hypot(drag.at.x - drag.from.x, drag.at.y - drag.from.y) > (e.pointerType === 'mouse' ? 3 : 8)) {
      drag.moved = c.dragged = true;
      ghost.innerHTML = `<span>${icon(COLS[key].glyph)}</span>${COLS[key].text}`;
      gx.x = c.x.x - 8; gy.x = 43;
    }
    drag.over = drag.moved && drag.at.y < 41 && drag.at.y > -30;
  });
  c.el.addEventListener('pointerup', (e) => { if (drag?.id !== e.pointerId) return; const d = drag; drag = null; if (d.over) { regroup(key); landing = { x: 8, y: 9 }; } else landing = { x: c.x.x - 8, y: 43 }; });
  c.el.addEventListener('pointercancel', () => { drag = null; });
}
let landing = { x: 0, y: 0 };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { landing = { x: drag.c.x.x - 8, y: 43 }; drag = null; } });

function order(list) {
  const rank = (r) => (sort.key === 'status' ? COLS.status.groups.indexOf(r.status) : r[sort.key]);
  return sort ? [...list].sort((a, b) => { const x = rank(a), y = rank(b); return ((x > y) - (x < y)) * (sort.down ? -1 : 1) || a.i - b.i; }) : [...list].sort((a, b) => a.i - b.i);
}

function tick(dt) {
  const quick = still() ? 1000 : 1, held = drag?.moved ? drag : null;
  // Work out where every line goes, then let each one travel there.
  let y = 0;
  const spots = new Map();
  if (!group) for (const r of order(rows)) { spots.set(r, { y, on: 1 }); y += ROW; }
  else for (const g of groups.filter((k) => k.key === group)) {
    spots.set(g, { y, on: 1 });
    y += HEAD;
    const closed = shut.has(g.id);
    for (const r of order(g.mine)) { spots.set(r, { y: closed ? y - ROW : y, on: +!closed }); if (!closed) y += ROW; }
    y += 3;
  }
  if (group) y -= 3;
  stepSpring(tall, y, 16 * quick, dt);
  const height = 72 + tall.x + 7;
  sheet.style.height = `${height}px`;
  for (const g of groups) {
    const to = spots.get(g);
    if (to) { if (g.on.x < 0.03) { g.y.x = to.y; g.y.v = 0; } stepSpring(g.y, to.y, 16 * quick, dt); }
    stepSpring(g.on, +!!to, (to ? 18 : 34) * quick, dt);
    stepSpring(g.turn, +shut.has(g.id), 24 * quick, dt);
    g.el.style.transform = `translateY(${g.y.x}px)`;
    show(g.el, g.on.x, 4);
    g.el.inert = !to;
    g.el.ariaExpanded = !shut.has(g.id);
    g.caret.style.transform = `rotate(${g.turn.x * -90}deg)`;
  }
  rows.forEach((r) => {
    const to = spots.get(r);
    stepSpring(r.y, to.y, (15 - r.i * 0.35) * quick, dt);
    stepSpring(r.on, to.on, 26 * quick, dt);
    stepSpring(r.h, +(over === r && !held), 30 * quick, dt);
    r.el.style.transform = `translateY(${r.y.x}px)`;
    r.el.style.setProperty('--h', r.h.x);
    r.el.style.pointerEvents = to.on ? 'auto' : 'none';
    show(r.el, r.on.x, 3);
    r.el.style.opacity = r.on.x * (1 - 0.65 * clamp(Math.abs(r.y.v) / 320)); // rows step back while they pass each other
  });
  // The grouped column leaves the table and the other one takes its place.
  const at = { name: 12, status: group === 'owner' ? 176 : 126, owner: group === 'status' ? 176 : 212, amount: WIDTH - 12 };
  for (const c of Object.values(cols)) {
    if (!c.x.x) c.x.x = at[c.key];
    if (group !== c.key) { if (c.on.x < 0.03) { c.x.x = at[c.key]; c.x.v = 0; } stepSpring(c.x, at[c.key], 18 * quick, dt); }
    stepSpring(c.on, +(group !== c.key), 24 * quick, dt);
    stepSpring(c.dim, +(held?.c === c), 30 * quick, dt);
    stepSpring(c.sorted, +(sort?.key === c.key), 28 * quick, dt);
    stepSpring(c.turn, +(sort?.key === c.key ? !sort.down : c.turn.x > 0.5), 24 * quick, dt);
    const x = c.key === 'amount' ? c.x.x - c.el.offsetWidth + 8 : c.x.x - 8;
    c.el.style.transform = `translateX(${x}px)`;
    show(c.el, c.on.x * lerp(1, 0.35, c.dim.x), 0);
    c.el.inert = group === c.key;
    c.el.style.setProperty('--s', c.sorted.x);
    c.arrow.style.transform = `rotate(${c.turn.x * 180}deg) scale(${lerp(0.6, 1, c.sorted.x)})`;
    c.el.setAttribute('aria-pressed', sort?.key === c.key);
    for (const r of rows) {
      const cell = r.cells[c.key];
      if (c.key === 'amount') continue;
      cell.style.transform = `translateX(${c.x.x}px)`;
      show(cell, c.on.x, 3);
      cell.style.opacity = c.on.x * lerp(1, 0.35, c.dim.x);
    }
  }

  stepSpring(ready, +!!held, 24 * quick, dt);
  stepSpring(aimed, +!!held?.over, 28 * quick, dt);
  stepSpring(set, +!!group, 24 * quick, dt);
  slot.style.setProperty('--r', ready.x);
  slot.style.setProperty('--a', aimed.x);
  slot.style.setProperty('--g', set.x);
  by(group ?? 'none', quick, dt);
  show(q('#clear'), set.x, 2);
  q('#clear').inert = !group;
  // The lifted column name follows the pointer, then settles into the slot or back home.
  stepSpring(carry, +!!held, (held ? 34 : 16) * quick, dt);
  if (held) { gx.x = held.at.x - held.dx; gy.x = held.at.y - held.dy; gx.v = gy.v = 0; }
  else { stepSpring(gx, landing.x, 24 * quick, dt); stepSpring(gy, landing.y, 24 * quick, dt); }
  ghost.style.transform = `translate(${gx.x}px, ${gy.x}px) scale(${lerp(0.96, 1.04, carry.x)})`;
  show(ghost, clamp(carry.x * 1.6 - 0.3), 2);

  const total = DATA.reduce((n, d) => n + d[3], 0), paid = DATA.reduce((n, d) => n + (d[1] === 'Paid' ? d[3] : 0), 0);
  puckA.set(BLUE, 1);
  puckB.set('#30a46c', paid / total);
  box.tick(dt, quick, { say: 'Invoices', count: money(total), part: paid / total, color: '#30a46c', done: false });
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ ...box.state, group, sort, rows: [...rows].filter((r) => r.on.x > 0.5).sort((a, b) => a.y.x - b.y.x).map((r) => r.name), heads: groups.filter((g) => g.on.x > 0.5).map((g) => g.el.innerText.replace(/\s+/g, ' ').trim()) }));
