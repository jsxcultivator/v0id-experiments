import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, show, spring, still } from '../../lib/tray.js';

const ROLES = [{ name: 'Viewer', glyph: 'eye', color: '#0a84ff' }, { name: 'Editor', glyph: 'pencil-simple', color: '#8e4ec6' }, { name: 'Admin', glyph: 'shield-check', color: '#12a594' }];
// `from` is the lowest role that has the permission. The list fills the left column first.
const CAN = [['View projects', 0], ['Comment', 0], ['Edit projects', 1], ['Publish', 1], ['Export data', 1], ['Invite people', 2], ['Manage billing', 2], ['Delete projects', 2]].map(([name, from]) => ({ name, from }));
const TEAM = [['Priya Nair', 0], ['Jonas Weber', 0], ['Lena Fischer', 0], ['Maya Chen', 1], ['Tomás Rivera', 1], ['Sam Okafor', 2]];
const WELL = 86, STEP = 91, FACE = 28, AMBER = '#f08c00';

const people = TEAM.map(([name, role], i) => ({ name, role, i, start: role }));
let picked = people[3], drag = null, last = null, fresh = 0;
const inRole = (r) => people.filter((p) => p.role === r).sort((a, b) => a.i - b.i);
const stuck = (p, r) => p.role === 2 && r !== 2 && inRole(2).length === 1;
function move(p, r) {
  if (r === p.role || stuck(p, r)) return;
  last = { p, from: p.role };
  fresh = 2.2;
  p.role = r;
}
const undo = () => { if (!last) return; picked = last.p; last.p.role = last.from; last = null; fresh = 0; };
const box = tray(document.getElementById('tray'), [
  { icon: 'arrow-u-up-left', text: 'Undo last move', run: undo, off: () => !last },
  { icon: 'arrow-counter-clockwise', text: 'Reset roles', run: () => { people.forEach((p) => { p.role = p.start; }); last = null; fresh = 0; }, off: () => people.every((p) => p.role === p.start) },
]);
box.inner.innerHTML = `<article class="sheet people">${ROLES.map((r, i) => `<div class="well" style="left:${8 + i * STEP}px;--c:${r.color}"><span>${icon(r.glyph)}</span>${r.name}<b class="num"></b></div>`).join('')}<i id="seat"></i></article>
  <article class="sheet access"><div class="chips"><span class="chip tone"></span><span class="chip num"></span></div><h2 class="name heading"></h2><div class="sign"></div><div class="status" role="status"></div><button class="act"></button>
  <ul>${CAN.map((c, i) => `<li style="left:${6 + Math.floor(i / 4) * 137}px;top:${(i % 4) * 27}px"><svg viewBox="0 0 15 15" aria-hidden="true"><rect width="15" height="15" rx="4.5"/><path d="M4 7.9l2.4 2.4 4.7-5.2" pathLength="1"/><path d="M4.2 7.5h6.6" pathLength="1"/></svg><span>${c.name}</span></li>`).join('')}</ul></article>`;
const q = (s) => box.inner.querySelector(s), sheet = q('.people'), seat = q('#seat');
const wells = [...box.inner.querySelectorAll('.well')].map((el) => ({ el, count: el.querySelector('b'), hot: spring(0) }));
const rows = [...box.inner.querySelectorAll('li')].map((el, i) => ({ el, ...CAN[i], on: spring(0), gain: spring(0), loss: spring(0), tick: el.querySelector('path'), dash: el.querySelector('path + path') }));
const chip = pill(q('.tone'), Object.fromEntries(ROLES.map((r, i) => [i, [r.glyph, r.name]])), 31);
const name = label(q('.name')), says = label(q('.status')), sign = glyphs(q('.sign'), ['key', 'arrow-up', 'arrow-down', 'lock-simple', 'check']);
const button = pill(q('.act'), { undo: ['arrow-u-up-left', 'Undo'] }), actOn = spring(0), seatOn = spring(0), tint = [18, 142, 198, 0].map(spring);
const puckA = box.puck(wells[0].el.querySelector('span'), 'eye'), puckB = box.puck(q('.tone .glyph'), 'key');
feel(q('.act'), undo);

const local = (e) => { const r = sheet.getBoundingClientRect(), k = r.width / sheet.offsetWidth; return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; };
const roleAt = (at) => (at.y < -40 || at.y > 165 ? drag.p.role : clamp(Math.floor((at.x - 5.5) / STEP), 0, 2));
people.forEach((p) => {
  const el = p.el = document.createElement('button');
  el.className = 'face';
  el.innerHTML = `<span>${p.name.split(' ').map((w) => w[0]).join('')}</span>`;
  Object.assign(p, { x: spring(0), y: spring(0), lift: spring(0), sel: spring(0), hue: spring(p.role) });
  sheet.append(el);
  feel(el, () => { picked = p; });
  el.addEventListener('pointerdown', (e) => {
    if (e.button || drag) return;
    if (picked !== p) fresh = 0;
    picked = p;
    const at = local(e);
    drag = { p, id: e.pointerId, from: at, at, dx: at.x - p.x.x, dy: at.y - p.y.x, moved: false, over: p.role };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId || drag.p !== p) return;
    drag.at = local(e);
    if (Math.hypot(drag.at.x - drag.from.x, drag.at.y - drag.from.y) > (e.pointerType === 'mouse' ? 3 : 8)) { if (!drag.moved) fresh = 0; drag.moved = true; }
    if (drag.moved) drag.over = roleAt(drag.at);
  });
  el.addEventListener('pointerup', (e) => { if (drag?.id !== e.pointerId) return; const { over, moved } = drag; drag = null; if (moved) move(p, over); });
  el.addEventListener('pointercancel', () => { drag = null; });
  el.onkeydown = (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    picked = p;
    move(p, clamp(p.role + by, 0, 2));
  };
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') drag = null; });

// Two to a row, or three slightly overlapped once a role gets busy.
function place(r, n, many) {
  const wide = many > 4 ? 3 : 2, pitch = many > 4 ? 26 : 36, left = (WELL - FACE - pitch * (wide - 1)) / 2;
  return { x: 8 + r * STEP + left + (n % wide) * pitch, y: 40 + Math.floor(n / wide) * 34 };
}

function tick(dt) {
  const quick = still() ? 1000 : 1, held = drag?.moved ? drag : null;
  fresh = Math.max(0, fresh - dt);
  const blocked = held && stuck(held.p, held.over), next = held && !blocked ? held.over : null;
  const role = next ?? picked.role, was = held ? picked.role : fresh && last?.p === picked ? last.from : picked.role;

  wells.forEach((w, r) => {
    const here = inRole(r).filter((p) => p !== held?.p), many = here.length + (held && (next ?? held.p.role) === r ? 1 : 0);
    here.forEach((p, n) => {
      const to = place(r, n, many);
      stepSpring(p.x, to.x, 20 * quick, dt);
      stepSpring(p.y, to.y, 20 * quick, dt);
    });
    if (held && many > here.length) { const to = place(r, here.length, many); seat.style.transform = `translate(${to.x}px, ${to.y}px)`; seat.style.setProperty('--c', ROLES[r].color); }
    stepSpring(w.hot, +(!!held && next === r), 26 * quick, dt);
    w.el.style.setProperty('--on', w.hot.x);
    w.count.textContent = many;
  });
  stepSpring(seatOn, +!!held, 30 * quick, dt);
  seat.style.opacity = seatOn.x;
  for (const p of people) {
    const up = held?.p === p;
    if (up) { p.x.x = drag.at.x - drag.dx; p.y.x = drag.at.y - drag.dy; p.x.v = p.y.v = 0; }
    stepSpring(p.lift, +up, 26 * quick, dt);
    stepSpring(p.sel, +(picked === p), 26 * quick, dt);
    const mix = ROLES[up ? role : p.role].color;
    if (p.mix !== mix) { p.old = p.mix ?? mix; p.mix = mix; p.hue.x = p.old === mix ? 1 : 0; }
    stepSpring(p.hue, 1, 18 * quick, dt);
    p.el.style.setProperty('--c', `color-mix(in oklab, ${p.old}, ${p.mix} ${clamp(p.hue.x) * 100}%)`);
    p.el.style.setProperty('--s', p.sel.x);
    p.el.style.setProperty('--l', p.lift.x);
    p.el.style.zIndex = up || p.lift.x > 0.02 ? 3 : 1;
    p.el.style.transform = `translate(${p.x.x}px, ${p.y.x}px)`;
    p.el.ariaLabel = `${p.name}, ${ROLES[p.role].name}`;
    p.el.ariaPressed = picked === p;
  }

  const total = CAN.filter((c) => c.from <= role).length, diff = total - CAN.filter((c) => c.from <= was).length;
  const hex = parseInt(ROLES[role].color.slice(1), 16);
  [hex >> 16, (hex >> 8) & 255, hex & 255].forEach((c, i) => stepSpring(tint[i], c, 18 * quick, dt));
  const color = `rgb(${tint.slice(0, 3).map((s) => Math.round(clamp(s.x, 0, 255))).join(' ')})`;
  q('.access').style.setProperty('--c', color);
  for (const r of rows) {
    const has = r.from <= role, had = r.from <= was;
    stepSpring(r.on, +has, 24 * quick, dt);
    stepSpring(r.gain, +(has && !had), 22 * quick, dt);
    stepSpring(r.loss, +(!has && had), 22 * quick, dt);
    r.el.style.setProperty('--on', r.on.x);
    r.el.style.setProperty('--gain', r.gain.x);
    r.el.style.setProperty('--loss', r.loss.x);
    r.tick.style.strokeDasharray = `${r.on.x} 2`;
    r.tick.style.opacity = clamp(r.on.x * 4);
    r.dash.style.strokeDasharray = `${r.loss.x} 2`;
    r.dash.style.opacity = clamp(r.loss.x * 4 - r.on.x * 4);
    r.el.ariaLabel = `${r.name}: ${has ? 'allowed' : 'not allowed'}`;
  }
  chip(role, quick, dt);
  q('.access .num').textContent = `${total} of ${CAN.length}`;
  name.set(picked.name);
  name.tick(dt, quick);
  const n = Math.abs(diff);
  says.set(blocked ? 'A workspace needs one admin' : held && diff ? `${diff > 0 ? 'Gains' : 'Loses'} ${n} permissions` : last?.p === picked && !held ? `Moved from ${ROLES[last.from].name}` : ['Can view and comment', 'Can edit and publish', 'Can do everything'][role]);
  says.tick(dt, quick);
  sign(blocked ? 'lock-simple' : held && diff ? (diff > 0 ? 'arrow-up' : 'arrow-down') : last?.p === picked && !held ? 'check' : 'key', quick, dt);
  stepSpring(actOn, +(last?.p === picked && !held), 24 * quick, dt);
  button('undo', quick, dt);
  show(q('.act'), actOn.x);
  q('.act').inert = actOn.x < 0.5;

  puckA.set(ROLES[0].color, inRole(0).length / people.length);
  puckB.set(color, total / CAN.length);
  box.tick(dt, quick, { say: 'Roles', count: `${people.length} people`, part: total / CAN.length, color, done: false });
}
await document.fonts.load('500 13px Allo');
people.forEach((p) => { const to = place(p.role, inRole(p.role).indexOf(p), inRole(p.role).length); p.x.x = to.x; p.y.x = to.y; });
rows.forEach((r) => { r.on.x = +(r.from <= picked.role); });
[142, 78, 198].forEach((c, i) => { tint[i].x = c; });
run(tick, () => ({ ...box.state, roles: people.map((p) => p.role), picked: picked.name, status: says.text, allowed: rows.filter((r) => r.on.x > 0.5).length, spots: people.map((p) => [p.x.x, p.y.x]) }));
