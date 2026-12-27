import { stepSpring, clamp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { face } from '../../lib/face.js';
import { label } from '../../lib/label.js';

const PX = 5, GAP = 6, SMALL = 26, SPEED = 8; // px per minute, smallest block, minutes slept per second held
const day = document.getElementById('day'), snooze = document.getElementById('snooze'), undo = document.getElementById('undo');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });

// Sleep eats the morning from the top. Each plan gets worse as its time runs out.
const PLANS = [
  { mins: 15, keep: 0, names: [[10, 'Shower'], [5, 'Quick rinse'], [0, 'Deodorant']], tint: '#d6efff', ink: '#0b558f' },
  { mins: 20, keep: 0, names: [[13, 'Breakfast'], [6, 'Just toast'], [0, 'A banana']], tint: '#ffeebf', ink: '#6b4400' },
  { mins: 15, keep: 5, names: [[11, 'Walk to the bus'], [7, 'Walk faster'], [0, 'Run']], tint: '#d3f2da', ink: '#1d5b34' },
];
const MAX = PLANS.reduce((n, p) => n + p.mins - p.keep, 0);

function block(tint, ink) {
  const el = document.createElement('div');
  el.className = 'block';
  el.style.cssText = `--tint:${tint};--ink:${ink}`;
  el.innerHTML = '<div class="words"></div><time class="num"></time>';
  day.append(el);
  return { el, words: label(el.firstChild, 'heading'), time: el.lastChild };
}
const sleep = block('#e6e0ff', '#46369c');
sleep.el.classList.add('sleep');
sleep.el.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="26" fill="#9b8afb"/></svg>' + '<b class="heading" aria-hidden="true">z</b>'.repeat(3));
const sleeper = face(sleep.el.querySelector('svg'), '#372a80'), zs = [...sleep.el.querySelectorAll('b')];
const plans = PLANS.map((p) => ({ ...p, ...block(p.tint, p.ink), height: spring(p.mins * PX - GAP), gap: spring(1) }));

let slept = 0, holding = false, heldFor = 0, clock = 0, downUndo = false;
const shown = spring(0), press = spring(0), wake = spring(0), back = spring(0), pressUndo = spring(0), action = label(snooze);

const start = () => { if (!holding && slept < MAX) { holding = true; heldFor = 0; } };
const stop = () => { if (holding) { holding = false; slept = Math.min(MAX, Math.max(1, Math.ceil(slept))); } }; // a tap is one minute
snooze.onpointerdown = (e) => { if (!e.button) { snooze.setPointerCapture(e.pointerId); start(); } };
snooze.onpointerup = snooze.onpointercancel = snooze.onblur = stop;
snooze.oncontextmenu = (e) => e.preventDefault();
snooze.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start(); } };
snooze.onkeyup = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stop(); } };
undo.onclick = () => { slept = 0; };
undo.onpointerdown = () => { downUndo = true; };
undo.onpointerup = undo.onpointerleave = undo.onpointercancel = () => { downUndo = false; };

const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const time = (m) => `7:${String(Math.round(m)).padStart(2, '0')}`;

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  clock += dt;
  if (holding) {
    heldFor += dt;
    slept = Math.min(MAX, slept + dt * SPEED * clamp(heldFor / 0.35, 0.15, 1));
  }
  const late = slept >= MAX;
  stepSpring(shown, slept, holding ? 60 : 13 * quick, dt);
  stepSpring(wake, +late, 34 * quick, dt);
  stepSpring(press, +holding, 34 * quick, dt);
  stepSpring(pressUndo, +downUndo, 40 * quick, dt);
  stepSpring(back, +(slept > 0 && !holding), 18 * quick, dt);

  let eaten = shown.x, y = 330, leaves = 50;
  const left = plans.map((p) => {
    const n = clamp(p.mins - eaten, p.keep, p.mins);
    eaten = Math.max(0, eaten - (p.mins - n));
    return n;
  });
  for (let i = plans.length - 1; i >= 0; i--) {
    const p = plans[i], n = left[i], gone = n <= 0.4;
    stepSpring(p.height, gone ? 0 : Math.max(SMALL, n * PX - GAP), (holding ? 40 : 26) * quick, dt);
    stepSpring(p.gap, +!gone, 26 * quick, dt);
    const h = Math.max(0, p.height.x);
    y -= h;
    leaves -= n;
    p.el.style.transform = `translateY(${y}px)`;
    p.el.style.height = `${h}px`;
    p.el.style.borderRadius = `${Math.min(18, h / 2)}px`;
    p.el.style.opacity = clamp(h / 18);
    p.el.setAttribute('aria-hidden', gone);
    y -= GAP * p.gap.x;
    if (!gone) p.words.set(p.names.find(([min]) => n > min || min === 0)[1]);
    p.words.tick(dt, quick);
    setText(p.time, time(leaves));
  }
  sleep.el.style.height = `${y}px`;
  sleep.words.set(late ? 'Oh no' : 'Asleep');
  sleep.words.tick(dt, quick);
  setText(sleep.time, time(shown.x));

  const breath = reduced.matches ? 0 : Math.sin(clock * 2.2);
  sleeper.draw({ mood: 0.55 - wake.x * 1.1, closed: 1 - wake.x, eye: 1 + wake.x * 0.45, open: wake.x * 0.5, width: 5 + wake.x * 1.5, y: 1 + breath * 0.8 * (1 - wake.x) });
  zs.forEach((z, i) => {
    const t = reduced.matches ? 0.3 + i * 0.2 : (clock * 0.45 + i / 3) % 1;
    z.style.transform = `translate(${t * 14}px, ${-22 - t * 26}px) scale(${0.6 + t * 0.6})`;
    z.style.opacity = Math.sin(t * Math.PI) * (1 - wake.x) * clamp((y - 74) / 30);
  });

  action.set(late ? 'No time left' : holding ? 'Snoozing' : 'Hold to snooze');
  action.tick(dt, quick);
  snooze.style.width = `${360 - back.x * 98}px`;
  snooze.style.transform = `scale(${1 - press.x * 0.03})`;
  snooze.style.background = `color-mix(in oklab, #202020, #6e56cf ${press.x * 100}%)`;
  snooze.setAttribute('aria-disabled', late);
  undo.style.opacity = back.x;
  undo.style.transform = `scale(${0.95 + back.x * 0.05 - pressUndo.x * 0.04})`;
  undo.inert = !(slept > 0 && !holding);
}
run(tick, () => ({ slept, holding, alarm: sleep.time.textContent, face: sleep.words.text, plans: plans.filter((p) => p.el.getAttribute('aria-hidden') === 'false').map((p) => p.words.text) }));
