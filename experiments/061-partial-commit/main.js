import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { isDark } from '../../lib/theme.js';
import { tray, feel, show, spring, still } from '../../lib/tray.js';
import { LINES, CHANGES, MESSAGE, check, hashOf, baseHash, size } from './model.js';

// Picked changes go into the commit, the rest stay in the file as changes.
const ROW = 21, NAMES = { import: 'the wait import', tries: 'the new limit', log: 'the debug line', wait: 'the backoff' };
let picked = [], done = null, job = null, paint = null, over = null, clock = 0, doneFor = 0;
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const set = (id, on) => { if (job || done) return; picked = CHANGES.filter((c) => (c === id ? on : picked.includes(c))); };
function press() {
  if (job || doneFor) return;
  if (done) { picked = done; done = null; } else if (picked.length && !check(picked)) job = { t: 0 };
}
const box = tray(document.getElementById('tray'), [
  { icon: 'list-checks', text: 'Pick everything', run: () => { picked = [...CHANGES]; }, off: () => !!job || !!done || picked.length === 4 },
  { icon: 'arrow-counter-clockwise', text: 'Clear the picks', run: () => { picked = []; }, off: () => !!job || !!done || !picked.length },
]);
box.inner.innerHTML = `<article class="sheet" id="diff"><div id="lines"></div></article>
  <article class="sheet" id="commits"><svg id="node" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="none" stroke-width="2"/></svg><p id="msg">${MESSAGE}</p><p id="sum"></p><span id="hash" class="mono"></span></article>
  <article class="sheet" id="act"><p id="now" role="status"></p><p id="hint"></p><button id="go" class="btn"></button></article><div id="bits" aria-hidden="true"></div>`;
const q = (x) => box.inner.querySelector(x), list = q('#lines'), safe = (t) => t.replace(/[&<]/g, (c) => ({ '&': '&amp;', '<': '&lt;' })[c]);
const lines = LINES.map(([kind, text, id], i) => {
  const el = document.createElement('div'); el.className = `ln${kind === '-' ? ' cut' : ''}${id === 'wait' ? ' bad' : ''}`;
  el.innerHTML = `<i class="wash"></i><span class="sign2">${kind === '-' ? '−' : '+'}</span><code>${safe(text)}</code>`; list.append(el);
  if (id === 'wait') { el.style.setProperty('--from', '10ch'); el.style.setProperty('--wide', '4ch'); }
  return { el, kind, id, y: spring(i * ROW), fresh: spring(+(kind !== ' ')), here: spring(1) };
});
const boxes = CHANGES.map((id) => {
  const mine = lines.filter((l) => l.id === id), el = document.createElement('button'); el.className = 'box'; el.innerHTML = `<i>${icon('check')}</i>`; el.setAttribute('role', 'checkbox'); el.ariaLabel = `Add ${NAMES[id]} to the commit`; list.append(el);
  const b = { id, el, mine, on: spring(0), hot: spring(0), here: spring(1) }; feel(el, null);
  const enter = el.onpointerenter, leave = el.onpointerleave; el.onpointerenter = (e) => { enter(e); over = id; }; el.onpointerleave = () => { leave(); if (over === id) over = null; };
  // Press one and keep going: every box you pass gets the same answer.
  el.addEventListener('pointerdown', (e) => { if (e.button || job || done) return; el.setPointerCapture(e.pointerId); paint = { pointer: e.pointerId, on: !picked.includes(id) }; set(id, paint.on); });
  el.addEventListener('pointermove', (e) => { if (paint?.pointer !== e.pointerId) return; for (const o of boxes) { const r = o.el.getBoundingClientRect(); if (e.clientY > r.top && e.clientY < r.bottom) { set(o.id, paint.on); over = o.id; } } });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { paint = null; });
  el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); set(id, !picked.includes(id)); } });
  return b;
});
// A small block per line, which carries it from the file to the commit.
const bits = lines.filter((l) => l.id).map((l) => { const el = document.createElement('i'); el.style.cssText = 'position:absolute;left:0;top:0;height:5px;border-radius:2.5px'; q('#bits').append(el); return { l, el }; });
const now = label(q('#now')), hint = label(q('#hint')), sum = label(q('#sum')), bad = spring(0), tall = spring(LINES.length), full = spring(0);
const pucks = [box.puck(q('.ln .sign2'), 'list-checks'), box.puck(q('#node'), 'git-branch')];
const light = ['#f2f2f4', '#4a4a50', '#e4e4e8'], dim = ['#2a2a2e', '#b9b9c0', '#37373c'];
const go = button(q('#go'), { idle: light, idleDark: dim, ready: ['#1f1f1f', '#ffffff', '#1f1f1f'], readyDark: ['#f1f1f2', '#1a1a1c', '#f1f1f2'], warn: ['#fff1de', '#a85700', '#f8dcb6'], warnDark: ['#3a2812', '#ffb55f', '#543b1d'], busy: ['#e8f1ff', '#1f5fd0', '#cfe0fd'], busyDark: ['#1a2840', '#8ab6ff', '#273c60'], done: ['#e6f6ec', '#1c7a45', '#c3e9d1'], doneDark: ['#17301f', '#6fd394', '#23492f'] }, 'idle');
q('#go').addEventListener('click', press);

function tick(dt) {
  clock += dt; doneFor = Math.max(0, doneFor - dt); const quick = still() ? 1000 : 1;
  if (job) { job.t += dt / (still() ? 0.001 : 1.15); if (job.t >= 1) { done = picked; job = null; doneFor = 1.1; } }
  const fault = check(picked), t = job ? job.t : 0; let y = 0;
  for (const l of lines) {
    const went = done?.includes(l.id), gone = went && l.kind === '-'; stepSpring(l.here, +!gone, 18 * quick, dt); stepSpring(l.fresh, +(!!l.id && !went), 9 * quick, dt); stepSpring(l.y, y, 18 * quick, dt); if (!gone) y += ROW;
    l.el.style.transform = `translateY(${l.y.x}px)`; show(l.el, l.here.x, 2); l.el.style.setProperty('--new', l.fresh.x);
  }
  stepSpring(tall, y / ROW, 18 * quick, dt); q('#diff').style.height = `${tall.x * ROW + 18}px`;
  for (const b of boxes) {
    const on = picked.includes(b.id), here = !done?.includes(b.id);
    stepSpring(b.on, +(on && here), 28 * quick, dt); stepSpring(b.hot, +(over === b.id && !done && !job), 28 * quick, dt); stepSpring(b.here, +here, 20 * quick, dt);
    b.el.style.transform = `translateY(${b.mine[0].y.x}px)`; b.el.style.height = `${b.mine.length * ROW}px`; show(b.el, b.here.x, 2); b.el.ariaChecked = on; b.el.disabled = !!job || !!done;
    for (const e of [b.el, ...b.mine.map((l) => l.el)]) { e.style.setProperty('--on', b.on.x); e.style.setProperty('--hot', b.hot.x); }
  }
  stepSpring(bad, +!!fault, 22 * quick, dt); lines.find((l) => l.id === 'wait').el.style.setProperty('--bad', bad.x);
  const from = q('#diff').offsetTop + 9, goal = q('#commits').offsetTop + 26, order = bits.filter((b) => picked.includes(b.l.id));
  for (const b of bits) {
    const n = order.indexOf(b), k = job && n >= 0 ? clamp(t * 1.5 - n * 0.09) : 0, e = k * k * (3 - 2 * k), wide = lerp(b.l.el.querySelector('code').offsetWidth, 6, clamp(e * 1.6));
    b.el.style.opacity = k > 0 && k < 1 ? Math.min(1, k * 8, (1 - k) * 8) : 0; b.el.style.width = `${wide}px`; b.el.style.background = b.l.kind === '-' ? 'var(--cut)' : 'var(--add)';
    b.el.style.transform = `translate(${lerp(65, 24, e)}px, ${lerp(from + b.l.y.x + 8, goal - 2.5, e * e)}px)`;
  }
  const [plus, minus] = size(done ?? picked), some = picked.length, dark = isDark() ? 'Dark' : '', left = CHANGES.length - (done ?? picked).length;
  stepSpring(full, +!!done, 20 * quick, dt); const ring = q('#node circle'); ring.style.stroke = done || job ? 'var(--add)' : some ? 'var(--pick)' : 'color-mix(in oklab, var(--quiet) 60%, var(--card))'; ring.style.fill = `color-mix(in oklab, var(--add) ${full.x * 100}%, transparent)`;
  sum.set(some || done ? `${count(plus, 'line')} added${minus ? `, ${minus} removed` : ''}` : 'Nothing in it yet'); sum.tick(dt, quick);
  const code = done ? hashOf(done).slice(0, 7) : job ? [...'0000000'].map((_, i) => '0123456789abcdef'[(Math.floor(clock * 26) * 7 + i * 5) % 16]).join('') : baseHash.slice(0, 7); if (q('#hash').textContent !== code) q('#hash').textContent = code;
  q('#hash').style.opacity = done || job ? 1 : 0;
  now.set(done ? (left ? `${count(left, 'change')} still uncommitted` : 'Nothing left to commit') : job ? 'Committing' : fault ? fault : some ? `${some} of 4 changes picked` : '4 changes in this file');
  hint.set(done ? (left ? 'Left in the file' : 'The file is clean') : job ? MESSAGE : fault ? 'Pick its import too' : some ? (left ? 'The rest stay in the file' : 'The whole file') : 'Pick the ones to commit'); now.tick(dt, quick); hint.tick(dt, quick);
  const face = job ? ['busy', `${icon('git-branch')}Committing`] : doneFor ? ['done', `${icon('check')}Committed`] : done ? ['idle', `${icon('arrow-counter-clockwise')}Undo`] : fault ? ['warn', `${icon('warning')}Check fails`] : some ? ['ready', `${icon('git-branch')}Commit ${some}`] : ['idle', `${icon('git-branch')}Commit`];
  go.set(face[1], face[0] + dark); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#go').disabled = !!job || doneFor > 0 || (!done && (!some || !!fault));
  pucks[0].set('#2b7fff', 1); pucks[1].set(done ? '#30a46c' : '#7c4ddb', 1);
  box.tick(dt, quick, { say: done ? 'Committed' : 'Partial commit', count: 'load.js', part: done ? 1 : some / 4, color: fault ? '#f08c00' : done ? '#30a46c' : '#2b7fff', done: !!done });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '400 13px "Geist Mono"'].map((f) => document.fonts.load(f)));
run(tick, () => ({ ...box.state, picked: [...picked], done, now: now.text, hint: hint.text, sum: sum.text, hash: q('#hash').textContent, button: go.face().textContent, lit: lines.filter((l) => l.fresh.x > 0.5).length, rows: lines.filter((l) => l.here.x > 0.5).length }));
