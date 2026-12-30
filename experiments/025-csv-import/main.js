import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, show, shine, spring, still } from '../../lib/tray.js';

// The file is sample data, and the import is simulated.
const ROWS = 1284, TIME = 2.7, BEAT = 0.45, AMBER = '#f08c00', GREEN = '#30a46c';
const KIND = { date: ['calendar-blank', '#12a594', 'a date'], email: ['at', '#0a84ff', 'an email'], text: ['text-t', '#8e4ec6', 'text'], money: ['currency-dollar', '#d6409f', 'an amount'] };
const COLS = [
  { name: 'created', kind: 'date', data: ['2026-03-14', '2026-04-02', '2026-04-19', '2026-05-07', '2026-06-23', '2026-07-11'] },
  { name: 'mail', kind: 'email', data: ['ana@lumen.co', 'ben@atlas.io', 'chloe@cedar.org', 'diego@kestrel.com', 'elif@harbor.co', 'finn@brightpath.io'] },
  { name: 'full_name', kind: 'text', data: ['Ana Duarte', 'Ben Adeyemi', 'Chloe Martin', 'Diego Santos', 'Elif Kaya', 'Finn Larsen'] },
  { name: 'monthly', kind: 'money', data: ['240.00', '89.00', '410.00', '129.00', '320.00', '59.00'] },
  { name: 'ref_code', kind: 'text', data: ['LX-4471', 'AR-1032', 'CC-7718', 'KB-2205', 'HF-9040', 'BP-3316'] },
];
const FIELDS = [{ name: 'Name', kind: 'text' }, { name: 'Email', kind: 'email' }, { name: 'Signup date', kind: 'date' }, { name: 'Revenue', kind: 'money' }, { name: 'New field', extra: true }];
const LEFT = 140, RIGHT = 204, TOP = 34, STEP = 43, TALL = 38;
const mid = (i) => TOP + i * STEP + TALL / 2;
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const tidy = (kind, v) => (kind === 'date' ? `${MONTHS[v.slice(5, 7) - 1]} ${+v.slice(8)}, ${v.slice(0, 4)}` : kind === 'money' ? `$${v}` : v);
const title = (s) => (s[0].toUpperCase() + s.slice(1)).replace('_', ' ');

let drag = null, stage = 'match', t = 0, clock = 0, queue = [];
const start = () => COLS.map((_, i) => (i === 1 ? 1 : null));
let to = start(); // the field each column goes to
const from = (f) => to.indexOf(f);
const accepts = (f, c) => FIELDS[f].extra || FIELDS[f].kind === COLS[c].kind;
const left = () => FIELDS.filter((f, i) => !f.extra && from(i) < 0).length;
function link(c, f) {
  if (f !== null && from(f) >= 0) to[from(f)] = null;
  to[c] = f;
}
const act = () => { if (stage === 'match') { if (!left()) { stage = 'run'; t = 0; } } else { stage = 'match'; t = 0; } };
const box = tray(document.getElementById('tray'), [
  { icon: 'magic-wand', text: 'Match by type', run: () => { queue = FIELDS.map((f, i) => i).filter((i) => !FIELDS[i].extra && from(i) < 0).map((f, n) => ({ f, wait: n * 0.12 })); }, off: () => stage !== 'match' || !left() },
  { icon: 'arrow-counter-clockwise', text: 'Start over', run: () => { to = start(); stage = 'match'; t = 0; queue = []; }, off: () => stage === 'run' || (stage === 'match' && String(to) === String(start())) },
]);
box.inner.innerHTML = `<article class="sheet map"><h3 style="left:12px">customers.csv</h3><h3 style="left:208px">Customer</h3>
  ${COLS.map((c, i) => `<button class="end col" style="top:${TOP + i * STEP}px;--c:${KIND[c.kind][1]}"><span class="kind">${icon(KIND[c.kind][0])}</span><b class="num">${c.name}</b><em></em></button>`).join('')}
  ${FIELDS.map((f, i) => `<div class="end field${f.extra ? ' extra' : ''}" style="top:${TOP + i * STEP}px"><svg class="dash" aria-hidden="true"><rect x=".6" y=".6" width="130.8" height="36.8" rx="8.4"/></svg><span class="kind"></span><b></b><em></em></div>`).join('')}
  <svg id="wires" viewBox="0 0 344 250" aria-hidden="true">${COLS.map(() => '<g><path/><circle class="a" r="3.4"/><circle class="b" r="3.4"/><circle class="p" r="2.4"/><circle class="p" r="2.4"/><circle class="p" r="2.4"/></g>').join('')}</svg></article>
  <article class="sheet finish"><div class="sign"></div><div class="status" role="status"></div><button class="act"></button></article>`;
const q = (s) => box.inner.querySelector(s), all = (s) => [...box.inner.querySelectorAll(s)], sheet = q('.map');
const wires = all('#wires g').map((el, i) => ({ el, path: el.firstChild, a: el.querySelector('.a'), b: el.querySelector('.b'), dots: [...el.querySelectorAll('.p')], x: spring(to[i] === null ? LEFT : RIGHT), y: spring(mid(to[i] ?? i)), on: spring(+(to[i] !== null)), bad: spring(0) }));
const cols = all('.col').map((el, i) => ({ el, i, says: label(el.querySelector('em')), on: spring(0), lift: spring(0) }));
const fields = all('.field').map((el, i) => ({ el, i, name: label(el.querySelector('b')), says: label(el.querySelector('em')), mark: glyphs(el.querySelector('.kind'), FIELDS[i].extra ? ['plus', ...Object.values(KIND).map((k) => k[0])] : [KIND[FIELDS[i].kind][0]]), on: spring(0), aim: spring(0), dim: spring(0) }));
const says = label(q('.status')), sign = glyphs(q('.sign'), ['link-simple', 'check', 'warning', 'upload-simple', 'check-circle']);
const button = pill(q('.act'), { match: ['upload-simple', 'Import'], run: ['x', 'Cancel'], done: ['arrow-u-up-left', 'Undo import'] });
const ready = spring(0), flow = spring(0), warm = spring(1);
const puckA = box.puck(cols[1].el.querySelector('.kind'), 'at'), puckB = box.puck(q('.sign'), 'link-simple');
feel(q('.act'), act);

const local = (e) => { const r = sheet.getBoundingClientRect(), k = r.width / sheet.offsetWidth; return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; };
const under = (p) => { const f = Math.floor((p.y - TOP + 2.5) / STEP); return p.x > RIGHT - 26 && p.x < 352 && p.y > TOP - 6 && f >= 0 && f < FIELDS.length ? f : null; };
// A column starts a new wire. A matched field gives its wire back.
function grab(el, column) {
  el.addEventListener('pointerdown', (e) => {
    const c = column();
    if (e.button || drag || c < 0 || stage !== 'match') return;
    drag = { c, el, id: e.pointerId, from: local(e), at: local(e), moved: false, over: null };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId || drag.el !== el) return;
    drag.at = local(e);
    if (Math.hypot(drag.at.x - drag.from.x, drag.at.y - drag.from.y) > (e.pointerType === 'mouse' ? 3 : 8)) drag.moved = true;
    drag.over = drag.moved ? under(drag.at) : null;
  });
  el.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    const { c, over, moved } = drag;
    drag = null;
    if (moved) { if (over === null) link(c, null); else if (accepts(over, c)) link(c, over); }
  });
  el.addEventListener('pointercancel', () => { drag = null; });
}
cols.forEach((c) => {
  feel(c.el, () => {});
  grab(c.el, () => c.i);
  c.el.onkeydown = (e) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!by || stage !== 'match') return;
    e.preventDefault();
    const spots = [null, ...FIELDS.map((_, i) => i).filter((f) => accepts(f, c.i) && (from(f) < 0 || from(f) === c.i))];
    link(c.i, spots[(spots.indexOf(to[c.i]) + by + spots.length) % spots.length]);
  };
});
fields.forEach((f) => grab(f.el, () => from(f.i)));
addEventListener('keydown', (e) => { if (e.key === 'Escape') drag = null; });

function tick(dt) {
  const quick = still() ? 1000 : 1, held = drag?.moved ? drag : null;
  clock += dt;
  queue = queue.filter((j) => { j.wait -= dt * quick; if (j.wait > 0) return true; const c = COLS.findIndex((k, i) => k.kind === FIELDS[j.f].kind && to[i] === null); if (c >= 0 && from(j.f) < 0) link(c, j.f); return false; });
  if (stage === 'run') { t += dt; if (t >= TIME) stage = 'done'; }
  const part = stage === 'run' ? clamp(t / TIME) : stage === 'done' ? 1 : 0, need = left();
  const row = (late) => (stage === 'match' ? 0 : clamp(Math.floor((Math.min(t, TIME) - late) / BEAT), 0, 5));
  const blocked = held && held.over !== null && !accepts(held.over, held.c);

  stepSpring(flow, +(stage === 'run'), 14 * quick, dt);
  wires.forEach((w, c) => {
    const mine = held?.c === c, snap = mine && held.over !== null && !blocked, goal = mine ? (snap ? held.over : null) : to[c];
    // A wire that doesn't fit stops just short of the field.
    const stop = mine && blocked, x = stop ? RIGHT - 13 : mine && !snap ? held.at.x : goal === null ? LEFT : RIGHT, y = stop ? mid(held.over) : mine && !snap ? held.at.y : mid(goal ?? c);
    stepSpring(w.x, x, (mine ? (snap || stop ? 34 : 60) : 17) * quick, dt);
    stepSpring(w.y, y, (mine ? (snap || stop ? 34 : 60) : 17) * quick, dt);
    const far = Math.hypot(w.x.x - LEFT, w.y.x - mid(c));
    stepSpring(w.on, +(goal !== null || !!mine), 26 * quick, dt);
    stepSpring(w.bad, +(mine && !!blocked), 26 * quick, dt);
    const ax = LEFT, ay = mid(c), bend = Math.max(Math.min(far * 0.5, 14), Math.abs(w.x.x - ax) * 0.55);
    w.path.setAttribute('d', `M${ax} ${ay}C${ax + bend} ${ay} ${w.x.x - bend} ${w.y.x} ${w.x.x} ${w.y.x}`);
    w.el.style.setProperty('--c', `color-mix(in oklab, ${KIND[COLS[c].kind][1]}, ${AMBER} ${w.bad.x * 100}%)`);
    w.el.style.setProperty('--on', w.on.x);
    w.path.style.opacity = clamp(far / 8);
    w.a.setAttribute('cx', ax); w.a.setAttribute('cy', ay);
    w.b.setAttribute('cx', w.x.x); w.b.setAttribute('cy', w.y.x);
    w.b.style.opacity = clamp(far / 8);
    // Rows travel along the wire while the import runs.
    const long = flow.x > 0.01 && to[c] !== null && !still() ? w.path.getTotalLength() : 0;
    w.dots.forEach((d, n) => {
      const u = (clock * 1.15 + n / 3 + c * 0.13) % 1;
      if (long) { const p = w.path.getPointAtLength(u * long); d.setAttribute('cx', p.x); d.setAttribute('cy', p.y); }
      d.style.opacity = long ? flow.x * clamp(Math.min(u, 1 - u) * 7) : 0;
    });
  });
  for (const c of cols) {
    const mine = held?.c === c.i;
    stepSpring(c.on, +(to[c.i] !== null || mine), 24 * quick, dt);
    c.el.style.setProperty('--on', c.on.x);
    c.says.set(COLS[c.i].data[row(0)]);
    c.says.tick(dt, quick);
    c.el.ariaLabel = `${COLS[c.i].name}, ${to[c.i] === null ? 'not matched' : `matched to ${FIELDS[to[c.i]].extra ? 'a new field' : FIELDS[to[c.i]].name}`}`;
  }
  for (const f of fields) {
    const spec = FIELDS[f.i], over = held?.over === f.i, c = over && !blocked ? held.c : from(f.i) >= 0 && held?.c !== from(f.i) ? from(f.i) : -1;
    stepSpring(f.on, +(c >= 0), 24 * quick, dt);
    stepSpring(f.aim, +over, 28 * quick, dt);
    stepSpring(f.dim, +(!!held && !accepts(f.i, held.c)), 24 * quick, dt);
    const kind = spec.kind ?? (c >= 0 ? COLS[c].kind : null);
    f.color = kind ? KIND[kind][1] : f.color ?? '#8e4ec6';
    f.el.style.setProperty('--c', over && blocked ? AMBER : f.color);
    f.el.style.setProperty('--on', f.on.x);
    f.el.style.setProperty('--aim', f.aim.x);
    f.el.style.setProperty('--dim', f.dim.x * (1 - f.aim.x));
    f.el.style.cursor = from(f.i) >= 0 && stage === 'match' ? 'grab' : '';
    f.mark(kind ? KIND[kind][0] : 'plus', quick, dt);
    f.name.set(spec.extra && c >= 0 ? title(COLS[c].name) : spec.name);
    f.name.tick(dt, quick);
    f.says.set(c >= 0 ? tidy(COLS[c].kind, COLS[c].data[row(0.2)]) : spec.extra ? 'Optional' : 'Not matched');
    f.says.tick(dt, quick);
  }

  const done = stage === 'done', key = blocked ? 'warning' : done ? 'check-circle' : stage === 'run' ? 'upload-simple' : need ? 'link-simple' : 'check';
  says.set(blocked ? `${FIELDS[held.over].name} needs ${KIND[FIELDS[held.over].kind][2]}` : done ? `${ROWS.toLocaleString('en-US')} customers added` : stage === 'run' ? 'Adding customers' : need ? `${need} ${need === 1 ? 'field' : 'fields'} left to match` : 'Ready to import');
  says.tick(dt, quick);
  sign(key, quick, dt);
  q('.finish').style.setProperty('--tone', blocked ? AMBER : done || (!need && stage === 'match') ? GREEN : 'var(--quiet)');
  shine(q('.status'), clock, stage === 'run' ? 1 : 0);
  button(stage, quick, dt);
  stepSpring(ready, +(stage !== 'match' || !need), 22 * quick, dt);
  q('.act').disabled = stage === 'match' && !!need;
  q('.act').style.setProperty('--r', ready.x);

  stepSpring(warm, +(stage === 'match'), 18 * quick, dt);
  const color = `color-mix(in oklab, ${GREEN}, #0a84ff ${warm.x * 100}%)`, matched = (4 - need) / 4;
  puckA.set('#0a84ff', 1);
  puckB.set(color, matched);
  box.tick(dt, quick, { say: 'Import customers', count: stage === 'run' ? `${Math.round(part * ROWS).toLocaleString('en-US')} of ${ROWS.toLocaleString('en-US')}` : `${ROWS.toLocaleString('en-US')} rows`, part: stage === 'match' ? matched : part, color, done });
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ ...box.state, to: [...to], stage, status: says.text, fields: fields.map((f) => `${f.name.text}: ${f.says.text}`) }));
