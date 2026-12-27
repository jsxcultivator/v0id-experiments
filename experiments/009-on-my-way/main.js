import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { face } from '../../lib/face.js';
import { label } from '../../lib/label.js';

const SHUT = 76, OPEN = 212, GAP = 10, TICKS = 48;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });
const cards = document.getElementById('cards');

// What they text you, then what is really going on. `at` is how far along they are when you look.
const people = [
  { name: 'Tobi', said: 'On my way!', truth: ['Still in the shower', 'Looking for a towel'], eta: 48, at: 0.14, tint: '#c4e4ff', ink: '#0a4a85', skin: '#64b5fa', look: { mood: -0.1, eye: 1.3, x: 6, y: -1, width: 5 } },
  { name: 'Ada', said: 'Just leaving now', truth: ['On outfit number four', 'Back to outfit one'], eta: 35, at: 0.36, tint: '#ffcfe7', ink: '#841b57', skin: '#fa86c4', look: { mood: -0.5, eye: 1.1, x: -4, y: 3, width: 6 } },
  { name: 'Mei', said: 'Basically there', truth: ['Asleep since four', 'Rolled over'], eta: 90, at: 0.05, tint: '#dcd3ff', ink: '#42309a', skin: '#a08dfb', look: { mood: 0.15, closed: 1, y: 3, width: 4 } },
].map((p, i) => {
  const el = document.createElement('div');
  el.className = 'card';
  el.innerHTML = `<div class="truth heading" id="truth${i}"></div><div class="strip" aria-hidden="true">${'<i></i>'.repeat(TICKS)}</div>
    <button aria-controls="truth${i}"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="26" fill="${p.skin}"/></svg>
    <span class="who heading">${p.name}</span><span class="said">${p.said}</span><span class="eta num">5 min</span><span class="eta num"></span></button>`;
  cards.append(el);
  const [claim, real] = el.querySelectorAll('.eta');
  const card = { ...p, el, claim, real, button: el.querySelector('button'), box: el.querySelector('.truth'), ticks: [...el.querySelectorAll('.strip i')], open: spring(0), fill: spring(0), hot: spring(0), press: spring(0), time: 0, hover: false, down: false };
  card.face = face(el.querySelector('svg'), p.ink);
  card.words = label(card.box);
  const b = card.button;
  b.onclick = () => { active = active === i ? -1 : i; };
  b.onpointerenter = (e) => { card.hover = e.pointerType === 'mouse'; };
  b.onpointerleave = () => { card.hover = card.down = false; };
  b.onpointerdown = () => { card.down = true; };
  b.onpointerup = b.onpointercancel = () => { card.down = false; };
  return card;
});
let active = -1, clock = 0;

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  clock += dt;
  let y = 0;
  people.forEach((p, i) => {
    const on = active === i;
    stepSpring(p.open, +on, 15 * quick, dt);
    stepSpring(p.fill, +on, (on ? 6 : 20) * quick, dt);
    stepSpring(p.hot, +(p.hover && !on), 26 * quick, dt);
    stepSpring(p.press, +p.down, 40 * quick, dt);
    if (on) p.time += dt;
    else if (p.open.x === 0) p.time = 0; // the truth starts over once nobody is looking
    const o = p.open.x, height = lerp(SHUT, OPEN, o);

    p.el.style.transform = `translateY(${y}px) scale(${1 - p.press.x * 0.02})`;
    p.el.style.height = `${height}px`;
    p.el.style.color = `color-mix(in oklab, #202020, ${p.ink} ${o * 100}%)`;
    p.el.style.background = `color-mix(in oklab, #fff, ${p.tint} ${Math.max(o, p.hot.x * 0.35) * 100}%)`;
    p.el.style.boxShadow = `0 0 0 1px rgb(0 0 0 / ${0.06 * (1 - o)}), 0 1px 2px -1px rgb(0 0 0 / ${0.06 * (1 - o)}), 0 2px 4px rgb(0 0 0 / ${0.04 * (1 - o)})`;
    y += height + GAP;

    // Shut, everyone is five minutes away, forever. Open, the real number counts down.
    const show = clamp((o - 0.35) / 0.65), minutes = Math.max(1, Math.round(p.eta - p.time * 1.6));
    p.claim.style.opacity = clamp(1 - o * 2.2);
    p.claim.style.transform = `translateY(${o * -12}px)`;
    p.real.style.opacity = show;
    p.real.style.transform = `translateY(${(1 - o) * 12}px)`;
    p.real.textContent = `${minutes} min`;
    p.claim.ariaHidden = on;
    p.real.ariaHidden = !on;
    p.button.setAttribute('aria-expanded', on);

    p.words.set(p.truth[p.time > 1.35 ? 1 : 0]);
    p.words.tick(dt, quick);
    p.box.style.opacity = show;
    p.box.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    p.box.style.transform = `translateY(${(1 - o) * -10}px)`;
    const done = (p.at + p.time * 0.022) * p.fill.x * TICKS;
    p.ticks.forEach((t, k) => {
      const past = clamp(done - k), near = reduced.matches ? 0 : Math.exp(-((k - done + 0.5) ** 2) / 5) * (0.5 + 0.5 * Math.sin(clock * 7 - k));
      t.style.opacity = lerp(0.16, 1, past) * show;
      t.style.transform = `scaleY(${lerp(0.62, 1, past) + near * 0.16})`;
    });

    const { mood, closed = 0, eye = 1, x = 0, y: down = 0, width } = p.look, blink = !reduced.matches && (clock + i * 1.3) % 4.3 > 4.17 ? 1 : 0;
    const breathe = closed && !reduced.matches ? Math.sin(clock * 2.4) * 0.8 * o : 0;
    p.face.draw({ mood: lerp(0.9, mood, o), eye: lerp(1, eye, o), closed: Math.max(blink, closed * o), x: x * o, y: down * o + breathe, width: lerp(8, width, o), open: closed * o * 0.25 });
  });
  cards.style.height = `${y - GAP}px`;
}
run(tick, () => ({ active, opens: people.map((p) => p.open.x), truth: people.map((p) => p.words.text), eta: people.map((p) => (active === people.indexOf(p) ? p.real : p.claim).textContent) }));
