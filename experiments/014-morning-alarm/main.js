import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, shine, show, spring, still, cells } from '../../lib/tray.js';

// Every snooze is nine minutes, and sleep eats the morning from the top.
const SNOOZE = 9, MOST = 5, BUS = 50;
const PLANS = [
  { mins: 15, keep: 0, glyphs: ['shower', 'shower', 'sparkle'], names: ['Shower', 'Quick rinse', 'Deodorant'], color: '#0a84ff' },
  { mins: 20, keep: 0, glyphs: ['coffee', 'coffee', 'coffee'], names: ['Breakfast', 'Just toast', 'A banana'], color: '#f08c00' },
  { mins: 15, keep: 5, glyphs: ['person-simple-walk', 'person-simple-walk', 'person-simple-run'], names: ['Walk to the bus', 'Walk faster', 'Run'], color: '#30a46c' },
];
const SAYS = ['Time for everything', 'Shorter shower', 'No shower', 'Toast, not eggs', 'Breakfast on the way', 'Run for the bus'];

let snoozes = 0, up = false, clock = 0;
const reset = () => { snoozes = 0; up = false; };
const box = tray(document.getElementById('tray'), [
  { icon: 'sun', text: 'I\u2019m up', run: () => { up = true; }, off: () => up },
  { icon: 'arrow-counter-clockwise', text: 'Start over', run: reset, off: () => !snoozes && !up },
]);
box.inner.innerHTML = `<article class="sheet alarm" style="--c:#8e4ec6"><div class="chips"><span class="chip">${icon('alarm')}Alarm</span><span class="chip num">Mon to Fri</span></div>
    <time class="name"></time><div class="sign"></div><div class="status"></div>${cells(MOST * 2, 2)}<span class="figure num" style="left:71px"></span><button class="act"></button></article>
  <article class="sheet plan">${PLANS.map((p) => `<div class="row" style="--c:${p.color}"><div class="mark"></div><div class="what heading"></div>${cells(10, 2)}<span class="mins num"></span></div>`).join('')}</article>
  <div class="foot"><span>${icon('bus')}</span>Bus leaves<span class="num">7:50</span></div>`;
const q = (s) => box.inner.querySelector(s);
const time = q('.name'), status = q('.status'), says = label(status), sign = glyphs(q('.sign'), ['clock', 'check']), act = q('.act'), used = [...q('.alarm .cells').children];
const bell = q('.chip .icon');
const button = pill(act, { snooze: ['moon', 'Snooze'], up: ['sun', 'I\u2019m up'], reset: ['arrow-counter-clockwise', 'Start over'] });
feel(act, () => { if (up) reset(); else if (snoozes < MOST) snoozes += 1; else up = true; });
const slept = spring(0), live = spring(1), count = spring(0);
const plans = PLANS.map((p, i) => {
  const el = box.inner.querySelectorAll('.row')[i], f = (s) => el.querySelector(s);
  return { ...p, el, what: f('.what'), text: label(f('.what')), mark: glyphs(f('.mark'), p.glyphs), dots: [...f('.cells').children], out: f('.mins'), none: spring(0), left: p.mins, stage: 0, puck: box.puck(f('.mark'), p.glyphs[0]) };
});

// How much of each plan survives after `minutes` more in bed.
const share = (minutes) => PLANS.map((p) => {
  const n = clamp(p.mins - minutes, p.keep, p.mins);
  minutes = Math.max(0, minutes - (p.mins - n));
  return n;
});

function tick(dt) {
  const quick = still() ? 1000 : 1, target = snoozes * SNOOZE;
  clock += dt;
  stepSpring(slept, target, 9 * quick, dt);
  stepSpring(live, +!up, 18 * quick, dt);
  stepSpring(count, snoozes, 14 * quick, dt);
  const now = Math.round(slept.x);
  time.textContent = `7:${String(now).padStart(2, '0')}`;
  says.set(up ? 'Out of bed' : SAYS[snoozes]);
  says.tick(dt, quick);
  sign(up ? 'check' : 'clock', quick, dt);
  shine(status, clock, live.x);
  const ring = still() ? 0 : live.x * Math.sin(clock * 34) * clamp(Math.sin(clock * 3.4) * 3); // rings in short bursts
  bell.style.transform = `rotate(${ring * 9}deg)`;
  used.forEach((c, n) => { c.style.opacity = lerp(0.15, 1, clamp(count.x * 4 - n)); });
  q('.figure').textContent = `${snoozes} of ${MOST}`;
  button(up ? 'reset' : snoozes < MOST ? 'snooze' : 'up', quick, dt);

  const moving = share(slept.x), settled = share(target);
  plans.forEach((p, i) => {
    p.left = settled[i];
    p.stage = p.left <= p.keep ? 2 : p.left < p.mins * 0.7 ? 1 : 0;
    p.text.set(p.names[p.stage]);
    p.text.tick(dt, quick);
    p.mark(p.glyphs[p.stage], quick, dt);
    stepSpring(p.none, +(p.left === 0), 16 * quick, dt);
    p.what.style.color = `color-mix(in oklab, var(--ink), var(--quiet) ${p.none.x * 100}%)`;
    p.dots.forEach((c, n) => {
      show(c, n < p.mins ? lerp(0.15, 1, clamp(moving[i] - n)) : 0, 0);
    });
    p.out.textContent = `${Math.round(moving[i])} min`;
    p.puck.set(p.color, moving[i] / p.mins);
  });

  const level = snoozes < 2 ? 0 : snoozes < 4 ? 1 : 2;
  box.tick(dt, quick, { say: up ? `Up at 7:${String(target).padStart(2, '0')}` : ['On time', 'Cutting it close', 'Running late'][level], count: `${BUS - now} min`, part: (BUS - target) / BUS, color: ['#0a84ff', '#f08c00', '#e5484d'][level], done: up });
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ ...box.state, time: time.textContent, snoozes, up, says: says.text, plans: plans.map((p) => p.text.text), left: plans.map((p) => p.left) }));
