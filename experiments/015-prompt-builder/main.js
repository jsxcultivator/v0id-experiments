import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, shine, show, spring, still, cells } from '../../lib/tray.js';

// Keyword rules, no AI. Each detail found in the prompt sketches its part of the page.
const COLORS = { blue: '#0a84ff', violet: '#8e4ec6', green: '#30a46c', orange: '#f08c00' };
const DETAILS = [
  { name: 'page', find: /pricing/i, add: 'pricing page', doing: 'Laying out the page' },
  { name: 'plans', find: /\b[2-4] plans\b/i, add: '3 plans', doing: 'Adding the plans' },
  { name: 'billing', find: /yearly|monthly/i, add: 'yearly', doing: 'Adding yearly billing' },
  { name: 'color', find: /\b(blue|violet|green|orange)\b/i, add: 'blue', doing: 'Applying the color' },
];
const STEP = 0.75;
const LEVELS = {
  none: ['circle-dashed', 'Empty', 0x8f8f94],
  vague: ['circle-dashed', 'Vague', 0xf08c00],
  close: ['circle-half', 'Almost there', 0x8e4ec6],
  clear: ['check-circle', 'Clear', 0x30a46c],
};

let clock = 0, built = -1, next = null, quiet = 0, before = '';
const missing = () => DETAILS.filter((d) => !d.find.test(reply.value));
const fill = () => { next = [reply.value.trim().replace(/,$/, ''), ...missing().map((d) => d.add)].filter(Boolean).join(', '); };
const clear = () => { next = ''; built = -1; };
const box = tray(document.getElementById('tray'), [
  { icon: 'magic-wand', text: 'Add details', run: fill, off: () => built >= 0 || !missing().length },
  { icon: 'broom', text: 'Clear prompt', run: clear, off: () => !reply.value },
]);
const plan = '<g class="plan"><rect y="25" height="37" rx="3.5"/><rect y="30" height="3.5" rx="1.2"/><rect y="37" height="2" rx="1"/><rect y="41.5" height="2" rx="1"/><rect y="53" height="5" rx="2"/></g>';
box.inner.innerHTML = `<article class="sheet from" style="--c:#0a84ff"><div class="chips"><span class="chip">${icon('browser')}Preview</span></div>
    <h2 class="name heading">Pricing page</h2><div class="sign"></div><div class="status"></div>
    <svg class="preview" viewBox="0 0 78 69" aria-hidden="true"><rect class="head" x="25" y="8" width="28" height="4" rx="1.5"/><g class="switch"><rect x="33" y="15.5" width="12" height="6" rx="3"/><circle cy="18.5" r="2"/></g>${plan.repeat(4)}</svg></article>
  <article class="sheet draft"><div class="chips"><span class="chip tone"></span><span class="chip num" id="length"></span></div>
    <label id="field"><span id="measure" aria-hidden="true"></span><input id="reply" aria-label="Your prompt" placeholder="Describe the page" value="pricing page" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false"><i id="cursor"></i></label>
    <div class="sign"></div><div class="status"></div>${cells(16, 2)}<span class="figure num" style="left:100px"></span><button class="act"></button></article>`;
const q = (s) => box.inner.querySelector(s), [from, draft] = box.inner.querySelectorAll('.sheet');
const reply = q('#reply'), measure = q('#measure'), caret = q('#cursor'), act = q('.act'), dots = [...q('.draft .cells').children];
const work = label(from.querySelector('.status')), reads = label(draft.querySelector('.status'));
const workSign = glyphs(from.querySelector('.sign'), ['clock', 'hammer', 'check']), readSign = glyphs(draft.querySelector('.sign'), ['list-checks', 'check']);
const chip = pill(q('.tone'), LEVELS, 31);
const button = pill(act, { add: ['magic-wand', 'Add details'], build: ['hammer', 'Build'], undo: ['arrow-counter-clockwise', 'Start over'] });
const puckA = box.puck(from.querySelector('.chip'), 'browser'), puckB = box.puck(q('.tone .glyph'), 'pencil-simple');
const rgb = [240, 140, 0].map(spring), score = spring(0.25), caretX = spring(0), focus = spring(0), text = spring(1), live = spring(1);
const plans = [...box.inner.querySelectorAll('.plan')].map((el) => ({ el, parts: [...el.children], show: spring(0) }));
const count = spring(3), color = spring(0), sketch = DETAILS.map(() => spring(0)), solid = DETAILS.map(() => spring(0));
let accent = COLORS.blue;

feel(act, () => {
  if (built >= 0) clear();
  else if (missing().length) fill();
  else { built = 0; reply.blur(); }
});
reply.onkeydown = (e) => { if (e.key === 'Enter' && !act.disabled) act.click(); };
const widthOf = (t) => { measure.textContent = t; return measure.offsetWidth; };

function drawPreview(dt, quick, found) {
  sketch.forEach((s, i) => stepSpring(s, +found[i], 13 * quick, dt));
  solid.forEach((s, i) => stepSpring(s, +(built > (i + 0.55) * STEP), 11 * quick, dt));
  const wanted = +(/\b([2-4]) plans\b/i.exec(reply.value)?.[1] ?? 0);
  if (wanted) stepSpring(count, wanted, 14 * quick, dt);
  const named = /\b(blue|violet|green|orange)\b/i.exec(reply.value)?.[1].toLowerCase();
  if (named) accent = COLORS[named];
  stepSpring(color, solid[3].x, 20 * quick, dt);
  // Sketched parts are faint until they are built.
  const alpha = (i) => sketch[i].x * lerp(0.13, 0.4, solid[i].x), tone = `color-mix(in oklab, var(--ink), ${accent} ${color.x * 100}%)`;
  const head = q('.head'), knob = q('.switch circle'), track = q('.switch rect');
  head.style.fill = 'var(--ink)';
  head.style.opacity = sketch[0].x * lerp(0.15, 0.75, solid[0].x);
  track.style.fill = tone;
  track.style.opacity = lerp(alpha(2), sketch[2].x, color.x);
  knob.style.fill = 'var(--card)';
  knob.style.opacity = sketch[2].x;
  knob.setAttribute('cx', lerp(36, 42, solid[2].x));
  const each = (66 - (count.x - 1) * 3) / count.x;
  plans.forEach((p, i) => {
    stepSpring(p.show, +(i < (wanted || Math.round(count.x))), 16 * quick, dt);
    const x = 6 + i * (each + 3), best = i === 1, built1 = solid[1].x;
    p.el.style.opacity = p.show.x * sketch[1].x;
    p.el.style.transform = `translateY(${(1 - sketch[1].x) * 5}px)`;
    p.parts.forEach((r, k) => {
      const inset = k ? 3.5 : 0, full = Math.max(1, each - inset * 2);
      r.setAttribute('x', x + inset);
      r.setAttribute('width', k === 1 ? full * 0.6 : k === 3 ? full * 0.75 : full);
      r.style.fill = k === 0 ? `color-mix(in oklab, var(--card), ${accent} ${best ? color.x * 16 : 0}%)` : k === 4 && best ? tone : 'var(--ink)';
      r.style.opacity = k === 0 ? 1 : k === 4 && best ? lerp(lerp(0.08, 0.3, built1), 1, color.x) : lerp(0.08, k === 1 ? 0.6 : 0.2, built1);
      if (k === 0) { r.style.stroke = best ? tone : 'var(--ink)'; r.style.strokeWidth = 0.7; r.style.strokeOpacity = lerp(lerp(0.14, 0.2, built1), best ? 0.8 : 0.2, color.x); r.style.strokeDasharray = built1 > 0.5 ? 'none' : '2 1.6'; }
    });
  });
}

function tick(dt) {
  const quick = still() ? 1000 : 1;
  clock += dt;
  if (built >= 0) built += dt;
  // A rewrite blurs the old words out before the new ones arrive.
  stepSpring(text, +(next === null), 32 * quick, dt);
  if (next !== null && text.x < 0.08) { reply.value = next; reply.setSelectionRange(next.length, next.length); caretX.x = widthOf(next); next = null; }
  reply.style.opacity = text.x;
  reply.style.filter = text.x > 0.99 ? 'none' : `blur(${(1 - text.x) * 4}px)`;
  reply.readOnly = built >= 0;

  const found = DETAILS.map((d) => d.find.test(reply.value)), have = found.filter(Boolean).length, gaps = missing();
  const name = !reply.value.trim() ? 'none' : have === 4 ? 'clear' : have > 1 ? 'close' : 'vague';
  const busy = built >= 0, step = Math.floor(built / STEP), ready = busy && step >= DETAILS.length;
  const hue = LEVELS[name][2];
  [hue >> 16, (hue >> 8) & 255, hue & 255].forEach((c, i) => stepSpring(rgb[i], c, 18 * quick, dt));
  const now = `rgb(${rgb.map((s) => Math.round(clamp(s.x, 0, 255))).join(' ')})`;
  draft.style.setProperty('--c', now);
  stepSpring(score, have / 4, 13 * quick, dt);
  stepSpring(live, +!ready, 18 * quick, dt);
  chip(name, quick, dt);
  q('#length').textContent = `${have}/4`;
  dots.forEach((c, n) => { c.style.opacity = lerp(0.15, 1, clamp(score.x * dots.length - n)); });
  draft.querySelector('.figure').textContent = `${Math.round(score.x * 100)}%`;
  reads.set(gaps.length ? `Missing ${gaps.map((d) => d.name).join(', ')}` : 'All details added');
  reads.tick(dt, quick);
  readSign(gaps.length ? 'list-checks' : 'check', quick, dt);
  button(busy ? 'undo' : gaps.length ? 'add' : 'build', quick, dt);

  work.set(ready ? 'Ready to view' : busy ? DETAILS[step].doing : 'Waiting for a prompt');
  work.tick(dt, quick);
  workSign(ready ? 'check' : busy ? 'hammer' : 'clock', quick, dt);
  shine(from.querySelector('.status'), clock, live.x);
  drawPreview(dt, quick, found);

  const typed = reply.value + reply.selectionEnd;
  quiet = typed === before ? quiet + dt : 0;
  before = typed;
  stepSpring(focus, +(document.activeElement === reply && !busy), 40 * quick, dt);
  stepSpring(caretX, widthOf(reply.value.slice(0, reply.selectionEnd)), 60 * quick, dt);
  caret.style.transform = `translateX(${caretX.x + 1 - reply.scrollLeft}px)`;
  caret.style.opacity = focus.x * text.x * (still() ? 1 : clamp(0.5 + Math.cos(quiet * 6) * 3));

  const part = busy ? clamp(built / (STEP * DETAILS.length)) : have / 4;
  puckA.set('#0a84ff', busy ? part : 0);
  puckB.set(now, have / 4);
  box.tick(dt, quick, { say: ready ? 'Page ready' : busy ? 'Building' : 'Writing prompt', part, color: busy ? '#0a84ff' : now, done: ready });
}
await document.fonts.load('550 15px Allo');
run(tick, () => ({ ...box.state, text: reply.value, level: chipLevel(), reads: reads.text, work: work.text, score: score.x, plans: plans.filter((p) => p.show.x > 0.5 && sketch[1].x > 0.5).length }));
function chipLevel() { return [...q('.tone .words').children].find((s) => s.getAttribute('aria-hidden') === 'false')?.textContent; }
