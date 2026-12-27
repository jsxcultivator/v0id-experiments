import { stepSpring, clamp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { face } from '../../lib/face.js';
import { label } from '../../lib/label.js';

const RATE = 2; // demo speed, minutes per second
const PX = 8, NOW = 100, FIRST = 20, LATEST = 27;
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });

// Bar height is heat: chicken roasts then rests, rice boils then simmers, sauce builds up.
const FOOD = [
  ['Chicken', 18, '#f5a623', '#fbdfae', (k) => (k < 2 ? 18 + k * 8 : k < 14 ? 34 - (k % 3) * 3 : 26 - (k - 13) * 4)],
  ['Rice', 12, '#4aa8ec', '#c3e2fa', (k) => (k < 3 ? 20 + k * 7 : k < 9 ? 20 - (k % 2) * 4 : 12)],
  ['Sauce', 8, '#46a758', '#c0e6c7', (k) => 11 + k * 3 - (k % 2) * 4],
];
let now = 0, finish = FIRST, drag = null, ready = false, open = true, held = false, over = 0, clock = 0, down = false;

const lanes = FOOD.map(([name, cook, color, tint, heat]) => {
  const text = document.createElement('div');
  text.className = 'name';
  text.innerHTML = `<b class="heading">${name}</b><small></small>`;
  $('names').append(text);
  const el = document.createElement('div');
  el.className = 'lane';
  el.tabIndex = 0;
  for (const [k, v] of Object.entries({ role: 'slider', 'aria-label': `${name}, finish time`, 'aria-valuemin': 0, 'aria-valuemax': 60 })) el.setAttribute(k, v);
  $('lanes').append(el);
  const add = () => el.appendChild(document.createElement('i'));
  const bars = Array.from({ length: cook }, (_, k) => {
    const b = add(), h = heat(k);
    b.style.height = `${h}px`;
    b.style.marginTop = `${-h / 2}px`;
    return b;
  });
  const lane = { el, name, cook, color, tint, bars, warm: [], status: text.lastChild, startedAt: null, end: spring(FIRST), add };
  el.onpointerdown = (e) => {
    if (e.button || drag || ready) return;
    el.setPointerCapture(e.pointerId);
    drag = { lane, id: e.pointerId, x: e.clientX, from: finish, scale: $('card').getBoundingClientRect().width / 440 };
  };
  el.onpointermove = (e) => {
    if (drag?.id === e.pointerId && drag.lane === lane) finish = limit(drag.from + (e.clientX - drag.x) / drag.scale / PX);
  };
  el.onpointerup = el.onpointercancel = (e) => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    finish = limit(Math.round(finish));
  };
  el.onkeydown = (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!d || ready) return;
    e.preventDefault();
    finish = limit(Math.round(finish) + d);
  };
  return lane;
});

const fold = spring(1), done = spring(0), mood = spring(0.35), look = spring(0), press = spring(0), line = spring(FIRST);
const pot = face($('face'), '#fff'), next = label($('next'));
const [lead, count, unit] = $('title').children;

// Food that is already cooking can't start later, so it waits instead. Food that isn't can't start in the past.
function limit(to) {
  const earliest = Math.max(...lanes.map((l) => (l.startedAt ?? now) + l.cook));
  return clamp(to, earliest, Math.max(earliest, now + LATEST));
}
function reset() {
  now = 0; finish = FIRST; ready = false; held = true; over = 0;
  for (const l of lanes) { l.startedAt = null; l.end = spring(FIRST); }
  Object.assign(line, spring(FIRST));
}
const head = $('head');
head.onclick = () => { open = !open; if (open) held = false; };
head.onpointerdown = () => { down = true; };
head.onpointerup = head.onpointerleave = head.onpointercancel = () => { down = false; };

const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const time = (m) => `7:${String(Math.round(m)).padStart(2, '0')}`;

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  clock += dt;
  if (!held && !ready) now = Math.min(finish, now + dt * RATE);
  for (const l of lanes) if (l.startedAt === null && now >= finish - l.cook) l.startedAt = finish - l.cook;
  if (now >= finish && !drag) ready = true;
  if (ready) over += dt;
  stepSpring(fold, +open, 17 * quick, dt);
  if (ready && !open && over > 1.2 && fold.x < 0.01) reset(); // folded away, so start another dinner

  stepSpring(done, +ready, 16 * quick, dt);
  stepSpring(press, +down, 40 * quick, dt);
  stepSpring(line, finish, drag ? 40 : 18 * quick, dt);
  const later = drag ? clamp((finish - drag.from) / 4, -1, 1) : 0;
  stepSpring(mood, ready ? 1 : 0.35 - later * 1.2, 14 * quick, dt);
  stepSpring(look, drag ? 3 : 0, 16 * quick, dt);

  const at = (m) => NOW + (m - now) * PX;
  for (const l of lanes) {
    stepSpring(l.end, finish, drag?.lane === l ? 60 : 17 * quick, dt);
    const start = l.startedAt ?? l.end.x - l.cook;
    l.bars.forEach((b, k) => {
      const p = clamp((now - start - k - 0.2) / 0.6) * 100;
      b.style.transform = `translateX(${at(start + k) + 1.5}px)`;
      b.style.background = p <= 0 ? l.tint : p >= 100 ? l.color : `linear-gradient(90deg, ${l.color} ${p}%, ${l.tint} ${p}%)`;
    });
    // Waiting shows as dots between the end of cooking and dinner.
    const wait = l.end.x - start - l.cook;
    while (l.warm.length < Math.ceil(wait - 0.01)) {
      const b = l.add();
      b.style.cssText = 'height:5px;margin-top:-2.5px';
      l.warm.push(b);
    }
    l.warm.forEach((b, k) => {
      const m = start + l.cook + k;
      b.style.transform = `translateX(${at(m) + 1.5}px) scale(${clamp(wait - k)})`;
      b.style.background = now > m + 0.5 ? l.color : l.tint;
    });
    const left = start + l.cook - now;
    setText(l.status, ready ? 'Done' : l.startedAt === null ? `in ${Math.max(1, Math.ceil(finish - l.cook - now))} min` : left > 0.02 ? `${Math.ceil(left)} min left` : 'Keep warm');
    l.el.setAttribute('aria-valuenow', Math.round(finish));
    l.el.setAttribute('aria-valuetext', `Everything is ready at ${time(finish)}`);
  }

  const waiting = lanes.filter((l) => l.startedAt === null).sort((a, b) => b.cook - a.cook)[0];
  next.set(ready ? 'Everything finished together' : waiting ? `${waiting.name} goes on next` : 'Everything is cooking');
  next.tick(dt, quick);
  setText(lead, ready ? 'is ready' : 'in ');
  setText(count, ready ? '' : String(Math.max(1, Math.ceil(finish - now - 0.001))));
  setText(unit, ready ? '' : ' min');

  const flag = $('finish');
  flag.style.transform = `translateX(${at(line.x)}px)`;
  flag.style.setProperty('--ready', done.x);
  setText(flag.firstChild, time(finish));
  $('now').style.opacity = 1 - done.x;
  $('body').style.height = `${fold.x * 256}px`;
  $('inner').style.opacity = clamp(fold.x * 1.6 - 0.6);
  $('body').inert = !open;
  head.setAttribute('aria-expanded', open);
  head.style.transform = `scale(${1 - press.x * 0.02})`;
  $('chevron').style.transform = `rotate(${fold.x * 180}deg)`;

  // The lid rattles while something cooks and lifts when dinner is ready.
  const cooking = !ready && !reduced.matches && lanes.some((l) => l.startedAt !== null) ? 1 : 0;
  const rattle = cooking * Math.max(0, Math.sin(clock * 9)) * Math.max(0, Math.sin(clock * 31));
  $('lid').setAttribute('transform', `translate(0 ${-rattle * 2.4 - done.x * 5}) rotate(${rattle * 3 - done.x * 9} 12 20)`);
  [...$('steam').children].forEach((s, i) => {
    const rise = reduced.matches ? 0.5 : (clock * 0.7 + i * 0.33) % 1, x = 24 + i * 9, y = 6 - rise * 10;
    s.setAttribute('d', `M${x} ${y}q3 -3 0 -6t0 -6`);
    s.setAttribute('opacity', done.x * Math.sin(rise * Math.PI));
  });
  const blink = !reduced.matches && clock % 3.4 > 3.25 ? 1 : 0;
  pot.draw({ mood: mood.x, open: done.x, closed: blink, x: look.x });
}
run(tick, () => ({
  now, finish, ready, open, title: $('title').textContent,
  starts: lanes.map((l) => l.startedAt ?? finish - l.cook),
  ends: lanes.map((l) => l.end.x),
  waits: lanes.map((l) => (l.startedAt === null ? 0 : Math.round(finish - l.startedAt - l.cook))),
}));
