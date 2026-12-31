import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { fit } from '../../lib/stage.js';
import { isDark } from '../../lib/theme.js';
import { tray, feel, show, spring, still } from '../../lib/tray.js';

// One file changed on two branches. `both` lines are the same in each, `only` was changed on one side and merges
// by itself, and the rest are real conflicts: git merge-file stops at exactly these three (see test.mjs).
const FILE = [
  { both: ["import { get, wait } from './io'"] },
  { main: ["import { log } from './log'"], branch: ["import { jitter } from './math'"] },
  { both: ['', 'async function load(url) {'] },
  { only: 'branch', was: ['  for (let i = 0; i < 3; i++) {'], now: ['  for (let i = 0; i < 5; i++) {'] },
  { both: ['    const res = await get(url)', '    if (res.ok) return res'] },
  { was: ['    await wait(500)'], main: ['    await wait(1000)'], branch: ['    await wait(jitter(2 ** i))'] },
  { both: ['  }'] },
  { only: 'main', was: [], now: ['  log(url)'] },
  { both: ["  throw Error('No response')", '}', '', 'export const options = {'] },
  { was: ['  timeout: 5000,'], main: ['  timeout: 8000,'], branch: ['  timeout: 3000,'] },
  { both: ['}'] },
];
const ROW = 25, TOP = 44, GUT = 55, PANE = 282, X = { main: 4, result: 4 + PANE + GUT, branch: 4 + 2 * (PANE + GUT) }, TEXT = 36, SIDES = ['main', 'branch'], COLOR = { main: '#2b7fff', branch: '#8b5cf6' };
const conflicts = FILE.filter((s) => s.main); conflicts.forEach((c) => { c.picks = []; });
let over = null, commit = null, clock = 0;

const reset = () => { conflicts.forEach((c) => { c.picks = []; }); commit = null; };
const all = (side) => conflicts.forEach((c) => { c.picks = [side]; });
const locked = () => commit !== null;
const box = tray(document.getElementById('tray'), [
  { icon: 'git-branch', text: 'Use all of main', run: () => all('main'), off: locked },
  { icon: 'git-branch', text: 'Use all of retry', run: () => all('branch'), off: locked },
  { icon: 'arrow-counter-clockwise', text: 'Start over', run: reset, off: () => !locked() && conflicts.every((c) => !c.picks.length) },
]);
const ARROW = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z"/></svg>';
const NAME = { main: 'main', branch: 'retry' };
const chip = (side) => `<span class="chip" style="--c:${COLOR[side]}">${icon('git-branch')}${NAME[side]}</span>`;
box.inner.innerHTML = `<article class="pane" style="left:${X.main}px;width:${PANE}px">${chip('main')}<p>Current branch</p><div class="code"></div></article>
  <article class="pane" style="left:${X.result}px;width:${PANE}px"><span class="chip num">load.ts</span><p>Result</p><div class="code"></div></article>
  <article class="pane" style="left:${X.branch}px;width:${PANE}px">${chip('branch')}<p>Incoming branch</p><div class="code"></div></article>
  <svg id="bands" width="966" height="482" aria-hidden="true"></svg><div id="layer"></div>
  <div id="foot"><p id="note" role="status"></p><button id="commit" class="btn"></button></div>`;
const q = (x) => box.inner.querySelector(x), layer = q('#layer'), svg = q('#bands'), codes = [...box.inner.querySelectorAll('.code')];
layer.style.cssText = 'position:absolute;left:0;top:0';
const paint = (t) => t.replace(/[&<]/g, (c) => ({ '&': '&amp;', '<': '&lt;' })[c]).replace(/('[^']*')|\b(import|from|async|function|for|let|const|await|if|return|throw|export)\b/g, (m, s) => (s ? `<i>${s}</i>` : `<b>${m}</b>`));
const line = (text, parent) => { const el = document.createElement('div'); el.className = 'ln'; el.innerHTML = paint(text); parent.append(el); return el; };
const path = () => { const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); svg.append(el); return el; };

// The two sides never move, so their rows are placed once.
for (const [i, side] of [[0, 'main'], [2, 'branch']]) {
  let n = 0;
  for (const seg of FILE) { const lines = seg.both ?? (seg.only ? (seg.only === side ? seg.now : seg.was) : seg[side]); (seg.at ??= {})[side] = [n, n + lines.length]; for (const t of lines) { line(t, codes[i]).style.transform = `translate(${TEXT}px, ${n * ROW}px)`; codes[i].insertAdjacentHTML('beforeend', `<span class="no" style="top:${n * ROW}px">${n + 1}</span>`); n++; } }
}
// Every line that could end up in the result, waiting where it comes from.
const made = [];
FILE.forEach((seg) => {
  seg.top = spring(0); seg.h = spring(0);
  const add = (text, side, i) => made.push({ el: line(text, layer), seg, side, i, x: spring(0), y: spring(0), on: spring(0) });
  if (seg.both) seg.both.forEach((t, i) => add(t, null, i)); else if (seg.only) seg.now.forEach((t, i) => add(t, null, i)); else for (const side of SIDES) seg[side].forEach((t, i) => add(t, side, i));
  if (seg.both) return;
  seg.bands = Object.fromEntries((seg.only ? [seg.only] : SIDES).map((side) => [side, { el: path(), a: spring(0), b: spring(0), on: spring(+!!seg.only), hot: spring(0) }]));
  if (seg.only) return;
  seg.ask = document.createElement('p'); seg.ask.className = 'ask'; seg.ask.textContent = 'Pick a side, or both'; layer.append(seg.ask); seg.open = spring(1); seg.blank = path();
  for (const side of SIDES) {
    const b = seg.bands[side], el = document.createElement('button'); el.className = 'take'; el.style.setProperty('--c', COLOR[side]); el.innerHTML = `<span style="transform:scaleX(${side === 'main' ? 1 : -1})">${ARROW}</span><span class="no2">${icon('check')}</span><span class="no2">1</span><span class="no2">2</span>`; box.inner.append(el);
    b.button = el; b.faces = [...el.children].map((f, i) => ({ f, s: spring(+!i) })); feel(el, () => pickSide(seg, side)); const enter = el.onpointerenter, leave = el.onpointerleave;
    el.onpointerenter = (e) => { enter(e); over = b; }; el.onpointerleave = () => { leave(); over = null; };
  }
});
function pickSide(seg, side) { if (locked()) return; seg.picks = seg.picks.includes(side) ? seg.picks.filter((p) => p !== side) : [...seg.picks, side]; } // both sides keep the order you picked them in
const numbers = Array.from({ length: 24 }, (_, i) => { codes[1].insertAdjacentHTML('beforeend', `<span class="no" style="top:${i * ROW}px">${i + 1}</span>`); return { el: codes[1].lastChild, on: spring(0) }; });
const note = label(q('#note')), MERGE = icon('git-branch'), go = button(q('#commit'), { wait: ['#fff3e2', '#a45a00', '#fbdcae'], waitDark: ['#35281a', '#ffb35c', '#51391d'], ready: ['#1f1f1f', '#ffffff', '#1f1f1f'], readyDark: ['#f1f1f2', '#1a1a1c', '#f1f1f2'], done: ['#e6f6ec', '#1c7a45', '#c3e9d1'], doneDark: ['#17301f', '#6fd394', '#23492f'] }, 'wait');
q('#commit').addEventListener('click', () => { if (conflicts.every((c) => c.picks.length) && !locked()) commit = 0; });
const puck = box.puck(q('.pane'), 'git-branch');

const rowsOf = (seg) => (seg.both ? seg.both.length : seg.only ? seg.now.length : seg.picks.reduce((n, s) => n + seg[s].length, 0) || 1);
function band(el, x0, a0, a1, x1, b0, b1) { const m = (x0 + x1) / 2, y = (v) => TOP + v; el.setAttribute('d', `M${x0} ${y(a0)}C${m} ${y(a0)} ${m} ${y(b0)} ${x1} ${y(b0)}V${y(b1)}C${m} ${y(b1)} ${m} ${y(a1)} ${x0} ${y(a1)}Z`); }
function tick(dt) {
  clock += dt; if (commit !== null && commit < 1) commit = Math.min(1, commit + dt / 0.5);
  const quick = still() ? 1000 : 1, first = !tick.ran; tick.ran = true;
  let y = 0;
  for (const seg of FILE) {
    const h = rowsOf(seg) * ROW; if (first) { seg.top.x = y; seg.h.x = h; } stepSpring(seg.top, y, 17 * quick, dt); stepSpring(seg.h, h, 17 * quick, dt); seg.to = y; y += h;
  }
  const total = y / ROW; numbers.forEach((n, i) => { stepSpring(n.on, +(i < total), 24 * quick, dt); n.el.style.opacity = n.on.x; });
  for (const l of made) {
    const { seg, side } = l, live = !side || seg.picks.includes(side), before = side && live ? seg.picks.slice(0, seg.picks.indexOf(side)).reduce((n, s) => n + seg[s].length, 0) : 0;
    const home = side ? { x: X[side] - X.result, y: seg.at[side][0] * ROW + l.i * ROW } : { x: 0, y: seg.to + l.i * ROW }, to = live ? { x: 0, y: seg.to + (before + l.i) * ROW } : home;
    if (first) { l.x.x = to.x; l.y.x = to.y; l.on.x = +live; }
    stepSpring(l.x, to.x, (live ? 11.5 : 15) * quick, dt); stepSpring(l.y, to.y, (live && side ? 11.5 : 17) * quick, dt); stepSpring(l.on, +live, (live ? 40 : 14) * quick, dt);
    l.el.style.transform = `translate(${X.result + TEXT + l.x.x}px, ${TOP + l.y.x}px)`; show(l.el, l.on.x, 0);
    // A moving line comes out from under its own side, so it never covers the text it was copied from.
    if (side) { const x = X.result + TEXT + l.x.x, cut = side === 'main' ? X.main + PANE - x : x + (l.w ??= l.el.offsetWidth) - X.branch; l.el.style.clipPath = cut > 0 ? `inset(0 ${side === 'main' ? 0 : cut}px 0 ${side === 'main' ? cut : 0}px)` : ''; }
  }
  for (const seg of FILE) {
    if (!seg.bands) continue; let used = 0;
    for (const side of SIDES.filter((s) => seg.bands[s])) {
      const b = seg.bands[side], [p0, p1] = seg.at[side], taken = !!seg.only || seg.picks.includes(side), n = seg.only ? 0 : seg.picks.indexOf(side), skip = n > 0 ? seg[seg.picks[0]].length : 0; used += +taken;
      const full = seg.picks?.length ?? 1, r0 = seg.only ? 0 : taken ? skip * ROW : full ? (side === 'main' ? 0 : seg.h.x) : 0, r1 = seg.only ? seg.h.x : taken ? r0 + seg[side].length * ROW : full ? r0 : ROW;
      if (first) { b.a.x = r0; b.b.x = r1; } stepSpring(b.a, r0, 17 * quick, dt); stepSpring(b.b, r1, 17 * quick, dt); stepSpring(b.on, +taken, 16 * quick, dt); stepSpring(b.hot, +(over === b), 24 * quick, dt);
      const left = side === 'main', x0 = X[side], inner = left ? x0 + PANE : x0, edge = left ? X.result : X.result + PANE, t0 = seg.top.x + b.a.x, t1 = seg.top.x + b.b.x, a0 = p0 * ROW, a1 = p1 * ROW, m = (inner + edge) / 2, Y = (v) => TOP + v, far = left ? x0 : x0 + PANE, end = left ? X.result + PANE : X.result, reach = taken ? end : edge;
      // One shape: the lines on their own side, the ribbon across the gap, and the lines in the result.
      const stop = lerp(edge, reach, clamp(b.on.x));
      b.el.setAttribute('d', `M${far} ${Y(a0)}H${inner}C${m} ${Y(a0)} ${m} ${Y(t0)} ${edge} ${Y(t0)}H${stop}V${Y(t1)}H${edge}C${m} ${Y(t1)} ${m} ${Y(a1)} ${inner} ${Y(a1)}H${far}Z`);
      b.el.style.fill = COLOR[side]; b.el.style.opacity = seg.only ? 0.09 : lerp(full && !taken ? 0.05 : 0.11, 0.2, clamp(b.on.x)) + b.hot.x * 0.06;
      if (!b.button) continue;
      const mid = (a0 + a1) / 2 * 0.5 + (t0 + t1) / 2 * 0.5; b.button.style.transform = `translate(${m}px, ${TOP + mid}px) scale(calc(1 - var(--p) * .07))`; b.button.style.setProperty('--on', clamp(b.on.x));
      const face = !taken ? 0 : seg.picks.length < 2 ? 1 : 2 + n; b.faces.forEach(({ f, s }, i) => { stepSpring(s, +(i === face), 28 * quick, dt); show(f, s.x, 2); });
      const lines = seg[side].join(' ').trim(); b.button.ariaLabel = `Use ${lines} from ${NAME[side]}`; b.button.ariaPressed = taken; b.button.disabled = locked();
    }
    if (seg.only) continue;
    stepSpring(seg.open, +!used, 24 * quick, dt); seg.ask.style.transform = `translate(${X.result + TEXT}px, ${TOP + seg.top.x}px)`; show(seg.ask, seg.open.x, 3);
    band(seg.blank, X.result, seg.top.x, seg.top.x + seg.h.x, X.result + PANE, seg.top.x, seg.top.x + seg.h.x); seg.blank.style.fill = '#f08c00'; seg.blank.style.opacity = 0.15 * seg.open.x;
  }
  const left = conflicts.filter((c) => !c.picks.length).length, done = commit === 1, dark = isDark() ? 'Dark' : '';
  note.set(done ? 'retry is merged into main' : left ? '2 other changes merged on their own' : 'All 3 conflicts resolved'); note.tick(dt, quick);
  const words = done ? `${icon('check')}Merged` : left ? `${icon('warning')}${left} conflict${left === 1 ? '' : 's'} left` : `${MERGE}Commit merge`; go.set(words, (done ? 'done' : left ? 'wait' : 'ready') + dark, words); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#commit').disabled = !!left || locked();
  puck.set('#8b5cf6', (3 - left) / 3);
  box.tick(dt, quick, { say: done ? 'Merged' : 'Merge conflicts', count: 'load.ts', part: (3 - left) / 3, color: left ? '#f08c00' : '#30a46c', done });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '400 12px "Geist Mono"', '600 13px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 1000);
const plain = (f) => FILE.flatMap(f);
run(tick, () => ({ ...box.state, picks: conflicts.map((c) => [...c.picks]), left: conflicts.filter((c) => !c.picks.length).length, done: commit === 1, button: q('#commit').innerText.trim(),
  result: made.filter((l) => l.on.x > 0.5).sort((a, b) => a.y.x - b.y.x).map((l) => l.el.textContent), rows: made.filter((l) => l.on.x > 0.5).map((l) => l.y.x), away: made.filter((l) => l.on.x > 0.5 && Math.abs(l.x.x) > 0.5).length,
  files: { base: plain((s) => s.both ?? s.was ?? []), main: plain((s) => s.both ?? (s.only ? (s.only === 'main' ? s.now : s.was) : s.main)), branch: plain((s) => s.both ?? (s.only ? (s.only === 'branch' ? s.now : s.was) : s.branch)) } }));
