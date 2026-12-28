import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { pick, sharp } from '../../lib/theme.js';
import { tray, pill, glyphs, feel, shine, spring, still } from '../../lib/tray.js';

// One square is one percent of traffic. Simulated: 2.14.0 starts failing once it serves more than 30%, and 2.14.1 fixes it.
const COLS = 20, ROWS = 5, PITCH = 262 / (COLS - 1 + 0.76), SIZE = PITCH * 0.76, VIOLET = '#8e4ec6', RED = '#e5484d';
const STEPS = [5, 25, 50, 100], LIMIT = 1, CHECK = 1.6;
const noise = (n) => { const s = Math.sin(n * 127.1 + 3) * 43758.5453; return s - Math.floor(s); };

let clock = 0, goal = 5, fixed = false, since = 0, drag = null, hover = false, tripped = false;
const share = spring(5), errors = spring(0.12), delay = spring(184), live = spring(1), edge = spring(0), ready = spring(0);
// Whole columns only, so the grip always rests between squares.
const aim = (n) => { n = clamp(Math.round(n / 5) * 5, 0, 100); if (n !== goal) { goal = n; since = 0; } };
const rollBack = () => { aim(0); };
const box = tray(document.getElementById('tray'), [
  { icon: 'arrow-u-up-left', text: 'Roll back', run: rollBack, off: () => goal === 0 },
  { icon: 'arrow-counter-clockwise', text: 'Start again', run: () => { fixed = false; tripped = false; aim(5); }, off: () => goal === 5 && !fixed },
]);
const tile = (name, glyph) => `<article class="sheet"><div class="head"><span>${icon(glyph)}</span>${name}</div><div class="big num"></div><canvas class="trace" aria-hidden="true"></canvas></article>`;
box.inner.innerHTML = `<article class="sheet release"><div class="chips"><span class="chip tone"></span><span class="chip num">from v2.13.4</span></div>
    <h2 class="name heading">Checkout service</h2><div class="sign"></div><div class="status"></div>
    <div id="field" role="slider" tabindex="0" aria-label="Traffic on the new version" aria-valuemin="0" aria-valuemax="100"><svg width="262" height="66" aria-hidden="true">${Array.from({ length: 100 }, (_, n) => `<rect x="${Math.floor(n / ROWS) * PITCH}" y="${(n % ROWS) * PITCH + 1}" width="${SIZE}" height="${SIZE}" rx="2.6"/>`).join('')}</svg><div id="grip"><i></i></div></div>
    <span class="figure num"></span><button class="act"></button></article>
  <div class="pair">${tile('Errors', 'bug')}${tile('Response', 'timer')}</div>`;
const q = (s) => box.inner.querySelector(s), field = q('#field'), grip = q('#grip'), status = q('.status');
const squares = [...field.querySelectorAll('rect')].map((el, n) => ({ el, n, beat: 0, bad: spring(0) }));
const chip = pill(q('.tone'), { old: ['git-branch', 'v2.14.0'], new: ['git-branch', 'v2.14.1'] }, 31);
const sign = glyphs(q('.sign'), ['pulse', 'warning', 'check', 'arrow-u-up-left']);
const words = label(status);
const button = pill(q('.act'), { 5: ['play', 'Start at 5%'], 25: ['arrow-up', 'Go to 25%'], 50: ['arrow-up', 'Go to 50%'], 100: ['arrow-up', 'Go to 100%'], back: ['arrow-u-up-left', 'Roll back'], fix: ['play', 'Try v2.14.1'] });
const [errTile, delayTile] = q('.pair').children;
const traces = [
  { el: errTile, at: 0, list: [], value: () => errors.x, top: 4.2, red: (v) => v > LIMIT, say: () => `${errors.x.toFixed(2)}%` },
  { el: delayTile, at: 0, list: [], value: () => delay.x, top: 340, red: () => false, say: () => `${Math.round(delay.x)} ms` },
];
traces.forEach((t, k) => { for (let n = 0; n < 26; n++) t.list.push(t.value() * (0.8 + noise(n + k * 50) * 0.4)); });
const puckA = box.puck(q('.tone .glyph'), 'git-branch'), puckB = box.puck(errTile.querySelector('.head span'), 'bug');

const failing = () => errors.x > LIMIT;
const nextStep = () => STEPS.find((s) => s > goal);
feel(q('.act'), () => {
  if (failing() && goal) rollBack();
  else if (!goal && tripped && !fixed) { fixed = true; aim(5); }
  else if (goal < 100) aim(nextStep());
  else rollBack();
});
const at = (e) => { const r = field.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };
field.onpointerdown = (e) => { if (e.button || drag) return; drag = { id: e.pointerId, off: Math.abs(at(e) - goal) < 5 ? goal - at(e) : 0, before: goal }; field.setPointerCapture(e.pointerId); aim(at(e) + drag.off); };
field.onpointermove = (e) => { hover = e.pointerType === 'mouse'; if (drag?.id === e.pointerId) aim(at(e) + drag.off); };
field.onpointerup = (e) => { if (drag?.id === e.pointerId) drag = null; };
field.onpointercancel = () => { if (drag) aim(drag.before); drag = null; };
field.onpointerleave = () => { hover = false; };
field.onkeydown = (e) => {
  const to = { ArrowRight: goal + 5, ArrowUp: goal + 5, ArrowLeft: goal - 5, ArrowDown: goal - 5, Home: 0, End: 100 }[e.key];
  if (to !== undefined) { e.preventDefault(); aim(to); }
};

function drawTrace(t, dt, k) {
  t.at += dt * 7;
  while (t.at >= 1) { t.at -= 1; t.list.push(t.value() * (0.8 + noise(clock * 9 + k * 31) * 0.4)); t.list.shift(); }
  const g = sharp(t.el.querySelector('.trace'), 118, 18);
  t.list.forEach((v, n) => {
    const x = 118 - (t.list.length - 1 - n + t.at) * 5, fade = clamp(x / 18) * clamp((118 - x) / 5);
    if (x < -4 || fade <= 0) return;
    const h = clamp((v / t.top) * 18, 2, 18);
    g.fillStyle = t.red(v) ? pick(RED, '#ff6369', fade) : pick('#b9b9bf', '#5c5c63', fade);
    g.beginPath(); g.roundRect(x, 18 - h, 3.2, h, 1.2); g.fill();
  });
}

function tick(dt) {
  const quick = still() ? 1000 : 1;
  clock += dt;
  since += dt;
  stepSpring(share, goal, (drag ? 30 : 7) * quick, dt);
  const broken = !fixed && goal > 30 && share.x > 30;
  stepSpring(errors, broken ? 2.6 + (goal - 30) * 0.018 : goal ? 0.12 : 0.09, (broken ? 2.6 : 4) * quick, dt);
  stepSpring(delay, broken ? 291 : fixed && goal ? 184 - goal * 0.32 : 184, 3 * quick, dt);
  const bad = failing() && goal > 0;
  if (bad) tripped = true;
  const checking = goal > 0 && goal < 100 && !bad && since < CHECK, done = goal === 100 && !broken && !bad && since > 1;

  const wrong = clamp((errors.x - 0.5) / 2.5);
  for (const s of squares) {
    const on = clamp(share.x - s.n), slot = Math.floor(clock * 2.6 + noise(s.n) * 7);
    if (!still() && slot !== s.slot) { s.slot = slot; if (noise(s.n * 13 + slot * 7) > 0.8) s.beat = 1; }
    s.beat = Math.max(0, s.beat - dt * 2.4);
    stepSpring(s.bad, +(on > 0.5 && noise(s.n + 40) < wrong * 0.34), 12 * quick, dt);
    const base = `color-mix(in oklab, color-mix(in oklab, var(--ink) ${11 + s.beat * 9}%, var(--card)), color-mix(in oklab, ${VIOLET} ${100 - s.beat * 28}%, var(--card)) ${on * 100}%)`;
    s.el.style.fill = s.bad.x ? `color-mix(in oklab, ${base}, ${RED} ${s.bad.x * on * 100}%)` : base;
  }
  // The grip sits in the gap after the last new square.
  const x = clamp((Math.max(share.x, 0) / 100) * COLS * PITCH, 0, 262 + 2);
  stepSpring(edge, +!!(hover || drag), 26 * quick, dt);
  grip.style.transform = `translateX(${x - (PITCH - SIZE) / 2 + clamp((share.x - 95) / 5) * 2 - clamp(1 - share.x / 5) * 2}px)`;
  grip.firstChild.style.transform = `scale(${lerp(0.8, 1, edge.x)}, ${lerp(0.93, 1, edge.x)})`;
  field.ariaValueNow = goal;
  field.setAttribute('aria-valuetext', `${goal}%`);

  chip(fixed ? 'new' : 'old', quick, dt);
  words.set(bad ? 'Errors passed the 1% limit' : done ? 'Live for everyone' : !goal ? 'Everyone is back on v2.13.4' : checking ? 'Checking errors' : goal === 100 ? 'Checking errors' : 'Healthy, ready for more');
  words.tick(dt, quick);
  sign(bad ? 'warning' : !goal ? 'arrow-u-up-left' : done || !checking && goal < 100 ? 'check' : 'pulse', quick, dt);
  stepSpring(live, +(goal > 0 && !bad && (checking || goal === 100 && !done)), 18 * quick, dt);
  stepSpring(ready, +bad, 18 * quick, dt);
  status.style.color = `color-mix(in oklab, var(--quiet), color-mix(in oklab, #ce2c31, #ff8589 var(--mix)) ${ready.x * 100}%)`;
  shine(status, clock, live.x);
  q('.release .figure').innerHTML = `${Math.round(share.x)}% <b>of traffic</b>`;
  button(bad || goal === 100 ? 'back' : !goal && tripped && !fixed ? 'fix' : nextStep(), quick, dt);
  traces.forEach((t, k) => {
    t.el.querySelector('.big').textContent = t.say();
    drawTrace(t, dt, k);
  });
  errTile.querySelector('.big').style.color = `color-mix(in oklab, var(--ink), color-mix(in oklab, #ce2c31, #ff8589 var(--mix)) ${ready.x * 100}%)`;

  puckA.set(VIOLET, share.x / 100);
  puckB.set(bad ? RED : '#30a46c', 1);
  box.tick(dt, quick, { say: bad ? 'Rollout paused' : done ? 'Rolled out' : goal ? 'Rolling out' : 'Rolled back', count: `${Math.round(share.x)}%`, part: share.x / 100, color: bad ? RED : VIOLET, done });
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ ...box.state, goal, share: share.x, errors: errors.x, status: words.text, red: squares.filter((s) => s.bad.x > 0.5).length, fixed }));
