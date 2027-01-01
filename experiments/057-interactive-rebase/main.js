import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { isDark } from '../../lib/theme.js';
import { tray, feel, show, spring, still } from '../../lib/tray.js';
import { START, REBASED, mainHash, check, replay } from './model.js';

// The list runs oldest first, like `git rebase -i`. Every commit after the first change gets a new hash.
const ROW = 48, STEP = 0.52;
let before = START, plan = START.map((u) => [u]), past = null, drag = null, job = null, over = null, doneFor = 0, times = 0, clock = 0;

const changedFrom = () => { const i = plan.findIndex((g, n) => g.length > 1 || g[0] !== before[n]); return i >= 0 ? i : plan.length; };
const changed = () => changedFrom() < plan.length || plan.length !== before.length;
const rewrites = () => plan.length - changedFrom();
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('sh') ? 'es' : 's'}`;
const edit = (next) => { if (job) return; plan = next; past = null; doneFor = 0; };
const at = (id) => plan.findIndex((g) => g[0].id === id);
const moved = (from, to) => { const next = plan.filter((_, i) => i !== from); next.splice(to, 0, plan[from]); return next; };
const folded = (from, into) => plan.map((g, i) => (i === into ? [...g, ...plan[from]] : g)).filter((_, i) => i !== from);
const drop = (id) => { if (plan.length > 1) edit(plan.filter((g) => g[0].id !== id)); };
const separate = (id) => edit(plan.flatMap((g) => (g[0].id === id ? g.map((u) => [u]) : [g])));
function rebase() {
  if (job || !changed() || check(plan)) return;
  const result = replay(plan, before, REBASED + times * 3600);
  job = { result, from: changedFrom(), i: changedFrom(), t: 0, was: before };
}
function undo() { if (past) { before = past; plan = past.map((u) => [u]); past = null; doneFor = 0; } }

const box = tray(document.getElementById('tray'), [
  { icon: 'arrow-counter-clockwise', text: 'Reset the plan', run: () => edit(before.map((u) => [u])), off: () => !!job || !changed() },
]);
box.inner.innerHTML = `<article class="sheet" id="log"><i class="rail" id="old"></i><i class="rail" id="fresh"></i><i id="start"></i><p id="root">main</p><span class="mono">${mainHash.slice(0, 7)}</span><ol id="rows" aria-label="Commits, oldest first"></ol></article>
  <article class="sheet" id="act"><p id="now" role="status"></p><p id="hint"></p><button id="go" class="btn"></button></article><p id="keys" class="hide">Up and Down move it. C combines it with the commit above. Delete drops it.</p>`;
const q = (x) => box.inner.querySelector(x), list = q('#rows');
const GRIP = `<svg viewBox="0 0 9 14" aria-hidden="true">${[2, 7, 12].map((y) => `<circle cx="2" cy="${y}" r="1.35"/><circle cx="7" cy="${y}" r="1.35"/>`).join('')}</svg>`;
const rows = new Map(), tall = spring(plan.length), freshY = spring(plan.length), freshOn = spring(0);
function row(unit) {
  const el = document.createElement('li'), id = unit.id; el.className = 'commit';
  el.innerHTML = `<i class="plate"></i><i class="join"></i><button class="grab" data-grab aria-describedby="keys">${GRIP}</button><i class="node"><svg viewBox="0 0 19 19"><circle cx="9.5" cy="9.5" r="8" pathLength="1" stroke-dasharray=".3 1"/></svg></i><span class="msg"></span><span class="sub"></span><span class="hash"></span><button class="split"></button><button class="drop">${icon('trash')}</button>`;
  list.append(el);
  const r = { id, el, y: spring(0), x: spring(0), on: spring(0), hot: spring(0), lift: spring(0), join: spring(0), fresh: spring(0), many: spring(0), busy: spring(0), told: spring(0), sub: label(el.querySelector('.sub')), hash: unit.hash, flip: 0, message: unit.message };
  for (const k of ['grab', 'msg', 'hash', 'split', 'drop']) r[k] = r[k] === undefined ? el.querySelector(`.${k}`) : r[k];
  r.code = el.querySelector('.hash'); r.wheel = el.querySelector('.node svg');
  r.msg.textContent = unit.message; r.drop.ariaLabel = `Drop ${unit.message}`;
  el.onpointerenter = (e) => { if (e.pointerType === 'mouse') over = id; }; el.onpointerleave = () => { if (over === id) over = null; };
  feel(r.drop, () => drop(id)); feel(r.split, () => separate(id));
  r.grab.addEventListener('pointerdown', (e) => { if (e.button || drag || job) return; r.grab.setPointerCapture(e.pointerId); drag = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, zoom: el.getBoundingClientRect().height / ROW, from: at(id), gap: at(id), dx: 0, dy: 0, moved: false }; });
  r.grab.addEventListener('pointermove', (e) => { if (drag?.pointer !== e.pointerId) return; drag.dx = (e.clientX - drag.x) / drag.zoom; drag.dy = (e.clientY - drag.y) / drag.zoom; if (Math.hypot(drag.dx, drag.dy) > 3) drag.moved = true; });
  r.grab.addEventListener('pointerup', (e) => { if (drag?.pointer !== e.pointerId) return; const t = drag.moved && target(); drag = null; if (t) edit(t.plan); });
  r.grab.addEventListener('pointercancel', () => { drag = null; });
  r.grab.addEventListener('keydown', (e) => {
    const i = at(id), step = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (i < 0 || job) return;
    if (step && plan[i + step]) edit(moved(i, i + step)); else if (e.key.toLowerCase() === 'c' && i) edit(folded(i, i - 1)); else if (e.key === 'Delete') drop(id); else if (!step) return; e.preventDefault();
  });
  return r;
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') drag = null; });
// The others close up and leave a gap that follows the lifted row. Half over a neighbour means combine, further past it means swap.
function target() {
  const rest = plan.filter((_, i) => i !== drag.from), y = clamp(drag.from + drag.dy / ROW, -0.3, plan.length - 0.7);
  while (y > drag.gap + 0.78 && drag.gap < rest.length) drag.gap++; while (y < drag.gap - 0.78 && drag.gap > 0) drag.gap--;
  const by = y - drag.gap, near = by > 0.36 ? rest[drag.gap] : by < -0.36 ? rest[drag.gap - 1] : null;
  return near ? { y, rest, into: near[0].id, plan: folded(drag.from, plan.indexOf(near)) } : { y, rest, plan: moved(drag.from, drag.gap) };
}

const now = label(q('#now')), hint = label(q('#hint')), pucks = [box.puck(q('#root'), 'git-branch'), box.puck(q('#now'), 'list-checks')];
const light = ['#f2f2f4', '#4a4a50', '#e4e4e8'], dim = ['#2a2a2e', '#b9b9c0', '#37373c'];
const go = button(q('#go'), { idle: light, idleDark: dim, ready: ['#1f1f1f', '#ffffff', '#1f1f1f'], readyDark: ['#f1f1f2', '#1a1a1c', '#f1f1f2'], warn: ['#fff1de', '#a85700', '#f8dcb6'], warnDark: ['#3a2812', '#ffb55f', '#543b1d'], busy: ['#f0eafd', '#6a3cc9', '#dccff8'], busyDark: ['#2b2340', '#c0a8ff', '#413461'], done: ['#e6f6ec', '#1c7a45', '#c3e9d1'], doneDark: ['#17301f', '#6fd394', '#23492f'] }, 'idle');
q('#go').addEventListener('click', () => (past ? undo() : rebase()));

function tick(dt) {
  clock += dt; doneFor = Math.max(0, doneFor - dt); const quick = still() ? 1000 : 1;
  if (job) { // one commit at a time, because each needs the hash before it
    job.t += dt / (still() ? 0.001 : STEP);
    while (job && job.t >= 1) {
      job.t -= 1; if (job.i < plan.length) { const r = rows.get(plan[job.i][0].id); r.hash = job.result[job.i].hash; r.flip = still() ? 0 : 0.3; } job.i++;
      if (job.i >= plan.length) { past = job.was; before = job.result; plan = before.map((u) => [u]); times++; doneFor = 1.5; job = null; }
    }
  }
  const t = drag?.moved ? target() : null, shape = plan, clash = check(t ? t.plan : plan), first = changedFrom(), held = drag && rows.get(drag.id), live = new Set();
  shape.forEach((group, i) => {
    const unit = group[0]; live.add(unit.id); let r = rows.get(unit.id);
    if (!r) { r = row(unit); const home = shape.findIndex((g) => g.some((u) => u.id === unit.id)); r.y.x = home * ROW; if (!clock) r.on.x = 1; rows.set(unit.id, r); }
    r.gone = null; if (!job && !r.flip && r.hash !== unit.hash) { r.hash = unit.hash; r.flip = still() ? 0 : 0.3; }
    const lifted = held === r && drag.moved, n = t ? t.rest.indexOf(group) : i;
    if (lifted) { r.y.x = t.y * ROW; r.y.v = 0; r.x.x = Math.tanh(drag.dx / 60) * 16; r.x.v = 0; }
    else { stepSpring(r.y, (n + (t && n >= drag.gap ? 1 : 0)) * ROW, 20 * quick, dt); stepSpring(r.x, 0, 24 * quick, dt); }
    const warned = clash && !t && group.includes(clash.unit), into = lifted && t.into && plan.find((g) => g[0].id === t.into)[0].message;
    const files = [...new Set(group.flatMap((u) => u.edits.map((e) => e[0])))].join(', ');
    r.sub.set(lifted && clash ? `Conflicts in ${clash.file}` : into ? `Combine with ${into}` : warned ? `Conflicts in ${clash.file}` : files);
    stepSpring(r.told, +!!((lifted && (clash || into)) || warned), 26 * quick, dt); r.el.style.setProperty('--tone', warned || clash ? 'var(--warn)' : 'var(--new)');
    stepSpring(r.lift, +!!lifted, 26 * quick, dt); stepSpring(r.join, +!!(t && t.into === unit.id), 30 * quick, dt);
    stepSpring(r.hot, +(over === unit.id && !drag && !job), 28 * quick, dt); stepSpring(r.many, +(group.length > 1), 24 * quick, dt);
    stepSpring(r.busy, +!!(job && job.i === i), 30 * quick, dt); stepSpring(r.fresh, +(i >= first && (!job || i >= job.i)), (job ? 9 : 22) * quick, dt); // a new hash cools down once it is final
    r.el.style.zIndex = lifted || r.lift.x > 0.02 ? 2 : 0; r.grab.ariaLabel = `${unit.message}, ${i + 1} of ${shape.length}`;
    r.split.inert = group.length < 2 || !!job; if (group.length > 1) r.split.textContent = plural(group.length, 'commit'); r.split.ariaLabel = `Separate the ${group.length} commits`; r.drop.disabled = !!job || shape.length < 2;
  });
  for (const [id, r] of rows) {
    const on = live.has(id);
    if (!on) { const home = shape.findIndex((g) => g.some((u) => u.id === id)); if (home >= 0) stepSpring(r.y, home * ROW, 26 * quick, dt); stepSpring(r.lift, 0, 26 * quick, dt); stepSpring(r.join, 0, 30 * quick, dt); } // a folded commit slides into the one that keeps it
    stepSpring(r.on, +on, (on ? 18 : 24) * quick, dt); r.el.inert = !on; if (!on && r.on.x < 0.01) { r.el.remove(); rows.delete(id); continue; }
    r.sub.tick(dt, quick); r.flip = Math.max(0, r.flip - dt);
    const code = r.flip ? [...r.hash.slice(0, 7)].map((c, i) => (r.flip > i * 0.04 ? '0123456789abcdef'[(Math.floor(clock * 26) * 7 + i * 5) % 16] : c)).join('') : r.hash.slice(0, 7); if (r.code.textContent !== code) r.code.textContent = code;
    for (const k of ['hot', 'lift', 'join', 'fresh', 'many', 'busy', 'told']) r.el.style.setProperty(`--${k}`, r[k].x);
    r.wheel.style.transform = `rotate(${(clock * 400) % 360}deg)`; show(r.split, r.many.x, 2); show(r.el, r.on.x, 3);
    r.el.style.transform = `translate(${r.x.x}px, ${r.y.x}px) scale(${lerp(0.96, 1, r.on.x) - 0.02 * r.lift.x})`;
  }
  stepSpring(tall, shape.length, 18 * quick, dt); q('#log').style.height = `${46 + tall.x * ROW}px`; list.style.height = `${shape.length * ROW}px`;
  // The rail turns violet from the first commit that will be rewritten.
  const edge = job ? Math.max(job.i, first) : first; stepSpring(freshY, Math.min(edge, shape.length - 1), 18 * quick, dt); stepSpring(freshOn, +(edge < shape.length), 20 * quick, dt);
  q('#old').style.height = `${(tall.x - 1) * ROW + 41}px`; const top = freshY.x * ROW + 41 - ROW * (freshY.x ? 1 : 41 / ROW); q('#fresh').style.cssText = `top:${21 + Math.max(0, top)}px;height:${Math.max(0, (tall.x - 1) * ROW + 41 - Math.max(0, top))}px;opacity:${freshOn.x}`;

  const many = rewrites(), kept = plan.length - many, dark = isDark() ? 'Dark' : '', stuck = check(plan), dirty = changed();
  now.set(job ? `Replaying ${job.i - job.from + 1} of ${plan.length - job.from}` : stuck ? 'This order won’t apply' : past ? `${plural(plan.length, 'commit')} on main` : dirty ? (many ? `${plural(many, 'hash')} will change` : 'No hashes will change') : 'No changes yet');
  hint.set(job ? plan[job.i]?.[0].message ?? '' : stuck ? (stuck.missing ? `${stuck.file} doesn’t exist yet` : `${stuck.file} has changed`) : past ? 'Push with --force-with-lease' : dirty ? (kept ? `${plural(kept, 'commit')} ${kept === 1 ? 'stays' : 'stay'} the same` : 'Every commit is rewritten') : 'Drop one on another to combine');
  now.tick(dt, quick); hint.tick(dt, quick);
  const face = job ? ['busy', `${icon('arrow-clockwise')}Rebasing`] : doneFor ? ['done', `${icon('check')}Rebased`] : past ? ['idle', `${icon('arrow-counter-clockwise')}Undo`] : stuck ? ['warn', `${icon('warning')}Conflict`] : dirty ? ['ready', `${icon('git-branch')}Rebase`] : ['idle', `${icon('git-branch')}Rebase`];
  go.set(face[1], face[0] + dark); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#go').disabled = !!job || doneFor > 0 || (!past && (!!stuck || !dirty));
  const spin = go.face().querySelector('svg'); if (job && spin) spin.style.transform = `rotate(${(clock * 300) % 360}deg)`;
  pucks[0].set('#7c4ddb', 1); pucks[1].set(stuck ? '#f08c00' : '#30a46c', 1);
  box.tick(dt, quick, { say: past ? 'Rebased' : job ? 'Rebasing' : 'Rebase search', count: past || job ? 'search' : 'onto main', part: job ? (job.i - job.from + job.t) / (plan.length - job.from) : stuck ? 0.7 : dirty ? 1 : 0, color: stuck ? '#f08c00' : past ? '#30a46c' : '#7c4ddb', done: !!past });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '500 12px "Geist Mono"'].map((f) => document.fonts.load(f)));
run(tick, () => ({ ...box.state, plan: plan.map((g) => g.map((u) => u.id)), hashes: plan.map((g) => rows.get(g[0].id)?.code.textContent), full: before.map((u) => u.hash), fresh: plan.map((g) => (rows.get(g[0].id)?.fresh.x ?? 0) > 0.5), now: now.text, hint: hint.text, button: go.face().textContent, subs: plan.map((g) => rows.get(g[0].id)?.sub.text), lifted: !!drag?.moved, rows: rows.size, target: drag?.moved ? { into: target().into ?? null, gap: drag.gap } : null }));
