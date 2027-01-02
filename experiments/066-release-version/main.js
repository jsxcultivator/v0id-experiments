import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { fit } from '../../lib/stage.js';
import { isDark } from '../../lib/theme.js';
import { tray, show, spring, still } from '../../lib/tray.js';
import { mark } from './icons.js';
import { KINDS, CHANGES, START, CURRENT, next, deciding, reaches } from './model.js';

// Three columns, three numbers. The leftmost column with a change in it decides the version.
const COL = (852 - 10) / 3, LEFT = (c) => c * (COL + 5) + (COL - 264) / 2, TOP = 60, PITCH = 64;
const TEXT = { major: ['Breaking changes', 'Existing code has to change'], minor: ['New features', 'Existing code keeps working'], patch: ['Fixes', 'Nothing new to learn'] };
const copy = (p) => Object.fromEntries(KINDS.map((k) => [k, [...p[k]]])), empty = () => ({ major: [], minor: [], patch: [] });
let plan = copy(START), version = CURRENT, past = null, drag = null, over = null, job = null, doneFor = 0;
// More than three cards in a column overlap like a stack, so they always fit.
const pitch = (n) => (n > 3 ? 132 / (n - 1) : PITCH);
const write = (v) => v.join('.'), total = (p) => KINDS.reduce((n, k) => n + p[k].length, 0), kindOf = (id, p = plan) => KINDS.find((k) => p[k].includes(id));
function place(id, kind, at) { const p = copy(plan); for (const k of KINDS) p[k] = p[k].filter((x) => x !== id); p[kind].splice(clamp(at, 0, p[kind].length), 0, id); return p; }
function press() {
  if (job || doneFor) return;
  if (past) { ({ plan, version } = past); past = null; } else if (total(plan)) { job = { t: 0, to: next(version, plan) }; tilt.v = -230; }
}

const box = tray(document.getElementById('tray'), [{ icon: 'arrow-counter-clockwise', text: 'Reset the plan', run: () => { plan = copy(START); version = CURRENT; past = null; }, off: () => !!job || (!past && JSON.stringify(plan) === JSON.stringify(START)) }]);
const GRIP = `<svg viewBox="0 0 10 16" aria-hidden="true">${[2.5, 8, 13.5].map((y) => `<circle cx="2" cy="${y}" r="1.45"/><circle cx="8" cy="${y}" r="1.45"/>`).join('')}</svg>`;
box.inner.innerHTML = `<article class="sheet" id="digits" role="img">${KINDS.map((k, i) => `<div class="digit" style="left:${i * (COL + 5)}px;--k:var(--${k})"><div class="reel"><span></span><span></span></div><p>${k[0].toUpperCase() + k.slice(1)}</p></div>`).join('')}<i class="dot" style="left:${COL + 2.5}px"></i><i class="dot" style="left:${2 * COL + 7.5}px"></i></article>
  <div id="board">${KINDS.map((k) => `<article class="sheet col" style="--k:var(--${k})"><h2>${TEXT[k][0]}</h2><span>${TEXT[k][1]}</span><i class="n" style="font-style:normal"></i><div class="none"><svg aria-hidden="true"><rect x="1" y="1" width="262.6" height="56" rx="10"/></svg>None</div></article>`).join('')}<div id="cards"></div></div>
  <article class="sheet" id="act"><p id="now" role="status"></p><p id="hint"></p><div id="hang"><button id="go" class="btn"></button></div></article><p id="keys" class="hide">Left and Right move it to another kind of change.</p>`;
const q = (x) => box.inner.querySelector(x), all = (x) => [...box.inner.querySelectorAll(x)];
const digits = all('.digit').map((el, i) => ({ el, reel: [...el.querySelectorAll('.reel span')], v: spring(next(CURRENT, START)[i]), hit: spring(0), zero: spring(0) }));
const cols = all('.col').map((el) => ({ el, n: el.querySelector('.n'), none: el.querySelector('.none'), aim: spring(0), bare: spring(0) }));
const cards = CHANGES.map((c) => {
  const el = document.createElement('button'), k = kindOf(c.id); el.className = 'item'; el.dataset.grab = ''; el.innerHTML = `${GRIP}<b>${c.title}</b><span><i>#${c.pr}</i>${c.note.replace(/"/g, '&quot;')}</span>`; el.setAttribute('aria-describedby', 'keys'); q('#cards').append(el);
  const s = { ...c, el, x: spring(LEFT(KINDS.indexOf(k))), y: spring(TOP + plan[k].indexOf(c.id) * pitch(plan[k].length)), lift: spring(0), hot: spring(0), on: spring(1) };
  const at = (e) => { const b = q('#board').getBoundingClientRect(), z = b.width / 852; return { x: (e.clientX - b.x) / z, y: (e.clientY - b.y) / z }; };
  el.onpointerenter = (e) => { if (e.pointerType === 'mouse') over = c.id; }; el.onpointerleave = () => { if (over === c.id) over = null; };
  el.addEventListener('pointerdown', (e) => { if (e.button || drag || job) return; el.setPointerCapture(e.pointerId); drag = { id: c.id, pointer: e.pointerId, from: at(e), home: [s.x.x, s.y.x], was: copy(plan), x: s.x.x, y: s.y.x }; });
  el.addEventListener('pointermove', (e) => {
    if (drag?.pointer !== e.pointerId) return; const p = at(e);
    drag.x = clamp(drag.home[0] + p.x - drag.from.x, 0, 852 - 264); drag.y = clamp(drag.home[1] + p.y - drag.from.y, 6, 198);
    const kind = KINDS[clamp(Math.floor((drag.x + 132) / (COL + 5)), 0, 2)], others = plan[kind].filter((x) => x !== c.id).length;
    plan = place(c.id, kind, Math.round((drag.y - TOP) / pitch(others + 1)));
  });
  el.addEventListener('pointerup', (e) => { if (drag?.pointer === e.pointerId) drag = null; });
  el.addEventListener('pointercancel', () => { if (drag) { plan = drag.was; drag = null; } });
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], i = KINDS.indexOf(kindOf(c.id)); if (!d || job || !KINDS[i + d]) return; e.preventDefault(); plan = place(c.id, KINDS[i + d], 9); });
  return s;
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { plan = drag.was; drag = null; } });
const now = label(q('#now')), hint = label(q('#hint')), pucks = [box.puck(q('.digit'), 'tag'), box.puck(q('#now'), 'git-branch')];
const go = button(q('#go'), {
  idle: ['#ececef', '#55555c', '#ececef'], idleDark: ['#303035', '#b9b9c0', '#303035'],
  major: ['#bf5600', '#ffffff', '#bf5600'], majorDark: ['#ffa04a', '#2a1500', '#ffa04a'], minor: ['#1f6fe8', '#ffffff', '#1f6fe8'], minorDark: ['#6ba6ff', '#06193a', '#6ba6ff'], patch: ['#0b7d73', '#ffffff', '#0b7d73'], patchDark: ['#45cfc0', '#032a26', '#45cfc0'],
  majorPale: ['#fce6d0', '#9c4600', '#fce6d0'], majorPaleDark: ['#3f2a14', '#ffb066', '#3f2a14'], minorPale: ['#dceaff', '#1f5fd0', '#dceaff'], minorPaleDark: ['#1d3050', '#8ab6ff', '#1d3050'], patchPale: ['#d3f1ed', '#0b6e65', '#d3f1ed'], patchPaleDark: ['#143a35', '#5fd8ca', '#143a35'],
}, 'minor');
// It hangs from its hole, so a new kind of release or a press tips it.
const tilt = spring(0); let led = 'minor';
q('#go').addEventListener('click', press);

function tick(dt) {
  const quick = still() ? 1000 : 1; doneFor = Math.max(0, doneFor - dt);
  if (job) { job.t += dt / (still() ? 0.001 : 1); if (job.t >= 1) { past = { plan, version }; version = job.to; plan = empty(); job = null; doneFor = 1.2; } }
  const to = past ? version : next(version, plan), top = past ? -1 : deciding(plan), here = drag && KINDS.indexOf(kindOf(drag.id));
  digits.forEach((d, i) => {
    stepSpring(d.v, to[i], 13 * quick, dt); stepSpring(d.hit, +(i === top), 16 * quick, dt); stepSpring(d.zero, +(top >= 0 && i > top), 16 * quick, dt);
    const low = Math.floor(d.v.x), part = d.v.x - low; d.reel[0].textContent = low; d.reel[1].textContent = low + 1; d.reel[0].style.transform = `translateY(${part * -104}px)`; d.reel[1].style.transform = `translateY(${(1 - part) * 104}px)`;
    d.el.style.setProperty('--hit', d.hit.x); d.el.style.setProperty('--zero', d.zero.x);
  });
  q('#digits').ariaLabel = `Version ${write(to)}`;
  cols.forEach((c, i) => {
    const n = plan[KINDS[i]].length; stepSpring(c.aim, +(here === i), 24 * quick, dt); stepSpring(c.bare, +!n, (n ? 30 : 15) * quick, dt);
    c.el.style.setProperty('--aim', c.aim.x); c.el.style.setProperty('--hit', digits[i].hit.x); show(c.none, c.bare.x, 2); const t = String(n || ''); if (c.n.textContent !== t) c.n.textContent = t;
  });
  const seen = past ? past.plan : plan; let order = 0;
  for (const k of KINDS) for (const id of seen[k]) {
    const s = cards.find((c) => c.id === id), held = drag?.id === id, ci = KINDS.indexOf(k), i = seen[k].indexOf(id);
    if (held) { s.x.x = drag.x; s.y.x = drag.y; s.x.v = s.y.v = 0; } else { stepSpring(s.x, LEFT(ci), 17 * quick, dt); stepSpring(s.y, TOP + i * pitch(seen[k].length), 17 * quick, dt); }
    stepSpring(s.lift, +held, 24 * quick, dt); stepSpring(s.hot, +(over === id || held), 24 * quick, dt); stepSpring(s.on, +!past, 15 * quick, dt);
    // Tagging sends each change up into the number of its column.
    const g = past ? 1 : job ? clamp(job.t * 1.5 - order++ * 0.1) : 0, e = g * g * g, back = past || job ? 1 : s.on.x;
    s.el.style.setProperty('--k', `var(--${k})`); s.el.style.setProperty('--lift', s.lift.x); s.el.style.setProperty('--hot', s.hot.x); s.el.style.zIndex = held || s.lift.x > 0.02 ? 9 : 1 + i;
    s.el.style.transform = `translate(${s.x.x}px, ${lerp(s.y.x, -86, e) - 4 * s.lift.x}px) scale(${lerp(1, 0.2, smooth(g)) * lerp(0.95, 1, back) + 0.02 * s.lift.x})`;
    show(s.el, past ? 0 : clamp((1 - e) * 1.25) * back, 3); s.el.inert = !!past || !!job; s.el.ariaLabel = `${s.title}, ${TEXT[k][0].toLowerCase()}`;
  }
  const many = total(plan), dark = isDark() ? 'Dark' : '', from = `^${write(version)}`, v = `v${write(to)}`;
  now.set(past ? `Tagged ${v}` : !many ? 'Nothing to release' : ['Breaks existing code', 'Adds features', 'Only fixes'][top]);
  hint.set(past ? `${total(past.plan)} changes, released together` : !many ? `Still on v${write(version)}` : reaches(version, to) ? `Projects on ${from} get it with their next update` : `Projects on ${from} stay on the old version until they switch`); now.tick(dt, quick); hint.tick(dt, quick);
  const lead = KINDS[deciding(past ? past.plan : plan)], face = job ? [`${lead}Pale`, 'Tagging'] : doneFor ? [`${lead}Pale`, `${icon('check')}Tagged`] : past ? ['idle', `${icon('arrow-counter-clockwise')}Undo`] : many ? [lead, `Tag ${v}`] : ['idle', 'Tag release'];
  if (lead && lead !== led) { if (!past) tilt.v = KINDS.indexOf(lead) < KINDS.indexOf(led) ? -150 : 150; led = lead; } stepSpring(tilt, 0, 11 * quick, dt); q('#hang').style.transform = `rotate(${still() ? 0 : tilt.x}deg)`;
  go.set(face[1], face[0] + dark); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#go').disabled = !!job || doneFor > 0 || !!drag || (!past && !many);
  const color = past ? '#30a46c' : ['#ee7a10', '#2b7fff', '#12a594'][top] ?? '#9a9aa0'; pucks[0].set(color, 1); pucks[1].set('#2b7fff', 1);
  box.tick(dt, quick, { say: past ? 'Released' : 'Next release', count: past ? v : `after v${write(version)}`, part: job ? job.t : past ? 1 : many ? 0.72 : 0, color, done: !!past });
}
await Promise.all(['500 13px "Hanken Grotesk"', '640 92px "Hanken Grotesk"', '400 13px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 900);
run(tick, () => ({ ...box.state, plan: copy(plan), version: write(version), next: write(past ? version : next(version, plan)), shown: digits.map((d) => Math.round(d.v.x)).join('.'), now: now.text, hint: hint.text, button: go.face().textContent, busy: !!job, tagged: !!past }));
