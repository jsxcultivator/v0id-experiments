import { stepSpring, clamp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';

const TOTAL = 126, EVEN = [42, 84];
const WIDTH = 440, MIN = 64, GAP = 14;
const PX = (WIDTH - MIN * 3 - GAP * 2) / TOTAL; // pixels per dollar
const bar = document.getElementById('bar'), even = document.getElementById('even');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });

const people = [
  ['Ada', '#ffc53d', '#ffeebf', '#6b4400'],
  ['Tobi', '#9b8afb', '#e6e0ff', '#46369c'],
  ['Mei', '#5fb8f5', '#d6efff', '#0b558f'],
].map(([name, face, tint, ink]) => {
  const el = document.createElement('div');
  el.className = 'person';
  el.style.cssText = `--tint:${tint};--ink:${ink}`;
  el.innerHTML = `<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="26" fill="${face}"/>
    <g><ellipse class="eye" cx="18" cy="21" rx="2.8" ry="3.6" fill="${ink}"/><ellipse class="eye" cx="34" cy="21" rx="2.8" ry="3.6" fill="${ink}"/>
    <path fill="${ink}" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g></svg>
    <div><small>${name}</small><b class="num"></b></div>`;
  bar.append(el);
  return { el, name, features: el.querySelector('g'), eyes: [...el.querySelectorAll('.eye')], mouth: el.querySelector('path'), amount: el.querySelector('b') };
});

// Two cuts in the total, in dollars. Everything on screen follows from them.
const cuts = EVEN.map(spring), target = [...EVEN], look = spring(0);
let drag = null;

function moveCut(i, to, start = target) {
  to = clamp(to, 0, TOTAL);
  target[i] = to;
  // Pushing past a neighbour takes it along. Coming back leaves it where it was.
  target[1 - i] = i === 0 ? Math.max(start[1], to) : Math.min(start[0], to);
}

const grips = [0, 1].map((i) => {
  const el = document.createElement('div');
  el.className = 'grip';
  el.tabIndex = 0;
  for (const [k, v] of Object.entries({ role: 'slider', 'aria-valuemin': 0, 'aria-valuemax': TOTAL, 'aria-label': `Split between ${people[i].name} and ${people[i + 1].name}` })) el.setAttribute(k, v);
  bar.append(el);
  const g = { el, hot: spring(0), hover: false };
  el.onpointerenter = () => { g.hover = true; };
  el.onpointerleave = () => { g.hover = false; };
  el.onpointerdown = (e) => {
    if (e.button || drag) return;
    el.setPointerCapture(e.pointerId);
    drag = { i, id: e.pointerId, x: e.clientX, scale: bar.getBoundingClientRect().width / WIDTH, from: cuts[i].x, start: cuts.map((c) => c.x) };
  };
  el.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || drag.i !== i) return;
    let to = drag.from + (e.clientX - drag.x) / drag.scale / PX;
    if (Math.abs(to - EVEN[i]) < 2) to = EVEN[i]; // an even share is slightly sticky
    moveCut(i, to, drag.start);
  };
  el.onpointerup = el.onpointercancel = (e) => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    target.forEach((t, k) => { target[k] = Math.round(t); });
  };
  el.onkeydown = (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    moveCut(i, Math.round(target[i]) + d * (e.shiftKey ? 10 : 1));
  };
  return g;
});
const evenOn = spring(0), press = spring(0);
let down = false;
even.onclick = () => { target.splice(0, 2, ...EVEN); };
even.onpointerdown = () => { down = true; };
even.onpointerup = even.onpointerleave = even.onpointercancel = () => { down = false; };

const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  const uneven = target.some((t, i) => Math.round(t) !== EVEN[i]);
  cuts.forEach((c, i) => stepSpring(c, target[i], drag ? 60 : 13 * quick, dt));
  grips.forEach((g, i) => stepSpring(g.hot, drag ? +(drag.i === i) : +g.hover, 28 * quick, dt));
  stepSpring(look, drag ? 1 : 0, 16 * quick, dt);
  stepSpring(evenOn, +uneven, 20 * quick, dt);
  stepSpring(press, +down, 40 * quick, dt);

  const [a, b] = cuts.map((c) => clamp(c.x, 0, TOTAL));
  const share = [a, b - a, TOTAL - b], ra = Math.round(a), rb = Math.round(b);
  const dollars = [ra, rb - ra, TOTAL - rb];
  let x = 0;
  people.forEach((p, i) => {
    const w = MIN + share[i] * PX;
    p.el.style.transform = `translateX(${x}px)`;
    p.el.style.width = `${w}px`;
    setText(p.amount, `$${dollars[i]}`);
    const mood = clamp((42 - share[i]) / 42, -1, 1); // 1 pays nothing, -1 pays double or more
    const y = 34 - mood * 2, half = 8 + Math.abs(mood) * 1.5, open = clamp((mood - 0.55) / 0.45);
    // Two curves: they separate into an open grin as the share nears zero.
    p.mouth.setAttribute('d', `M${26 - half} ${y}Q26 ${y + mood * 9 + open * 7} ${26 + half} ${y}Q26 ${y + mood * 9 - open * 8} ${26 - half} ${y}Z`);
    p.eyes.forEach((e) => e.setAttribute('ry', 3.6 - Math.max(0, -mood) * 1.1));
    const near = drag ? Math.sign(drag.i + 0.5 - i) : p.near ?? 0; // eyes follow the grip
    p.near = near;
    p.look ??= spring(0);
    stepSpring(p.look, near * look.x * 3, 18 * quick, dt);
    p.features.style.transform = `translate(${p.look.x}px, ${Math.max(0, -mood) * 1.5}px)`;
    x += w + GAP;
    if (grips[i]) {
      const g = grips[i];
      g.el.style.transform = `translateX(${x - GAP / 2}px)`;
      g.el.style.setProperty('--hot', g.hot.x);
      g.el.setAttribute('aria-valuenow', [ra, rb][i]);
      g.el.setAttribute('aria-valuetext', `${people[i].name} $${dollars[i]}, ${people[i + 1].name} $${dollars[i + 1]}`);
    }
  });
  even.style.opacity = evenOn.x;
  even.style.transform = `scale(${0.95 + evenOn.x * 0.05 - press.x * 0.04})`;
  even.inert = !uneven;
}
run(tick, () => ({ cuts: cuts.map((c) => c.x), amounts: people.map((p) => p.amount.textContent) }));
