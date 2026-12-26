import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';

const PEOPLE = [['Maya', 'San Francisco', -9], ['Tobi', 'Lagos', 0], ['Omar', 'Dubai', 3]]; // hours from Lagos, winter
const CELL = 440 / 24, WAKE = 8, SLEEP = 22, START = 10;
const SKY = [[0, 0x343c80], [4, 0x4f51b5], [5, 0x7a68cf], [6, 0xc98bc8], [7, 0xf7a795], [8, 0xffc58a], [9, 0xffe09a], [10, 0xfdeebb], [11, 0xd8efff], [13, 0xbce4ff], [16, 0xa3d6ff], [17, 0xffe3a0], [18, 0xffc37d], [19, 0xff9f7d], [20, 0xe486ad], [21, 0x9a77d6], [22, 0x5d58be], [24, 0x343c80]];
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });
const mod = (h) => ((h % 24) + 24) % 24;
const awake = (h) => h >= WAKE && h < SLEEP;
const clock = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const sky = (h) => {
  const n = SKY.findIndex(([at]) => at > h), [a, from] = SKY[n - 1], [b, to] = SKY[n];
  return `color-mix(in oklab, #${from.toString(16).padStart(6, '0')}, #${to.toString(16).padStart(6, '0')} ${((h - a) / (b - a)) * 100}%)`;
};

const rows = PEOPLE.map(([name, city, offset]) => {
  const el = document.createElement('div');
  el.className = 'row';
  el.innerHTML = `<header><span class="heading">${name}</span><small>${city}</small><time class="num"></time></header><div class="cells"></div>`;
  const cells = Array.from({ length: 24 }, (_, i) => {
    const c = document.createElement('i');
    c.style.left = `${i * CELL + (CELL - 14) / 2}px`;
    c.style.background = sky(mod(i + offset));
    el.lastChild.append(c);
    return c;
  });
  $('rows').append(el);
  return { el, name, offset, cells, time: el.querySelector('time'), asleep: spring(0) };
});

const pos = spring(START), ok = spring(0), hot = spring(0), press = spring(0), lift = spring(0);
let target = START, drag = null, hover = false, down = false, sent = false;

// Button labels cross-fade, so each message gets its own element.
const labels = new Map();
function label(text) {
  if (!labels.has(text)) {
    const el = document.createElement('span');
    el.textContent = text;
    $('invite').append(el);
    labels.set(text, { el, on: spring(labels.size ? 0 : 1) });
  }
  return text;
}
const win = $('win');
win.onpointerenter = () => { hover = true; };
win.onpointerleave = () => { hover = false; };
win.onpointerdown = (e) => {
  if (e.button || drag) return;
  win.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, from: pos.x, scale: $('days').getBoundingClientRect().width / 440 };
};
win.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  target = clamp(drag.from + (e.clientX - drag.x) / drag.scale / CELL, 0, 23);
  sent = false;
};
win.onpointerup = win.onpointercancel = (e) => {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  target = Math.round(clamp(target, 0, 23));
};
win.onkeydown = (e) => {
  const to = { ArrowLeft: target - 1, ArrowDown: target - 1, ArrowRight: target + 1, ArrowUp: target + 1, Home: 0, End: 23 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  target = Math.round(clamp(to, 0, 23));
  sent = false;
};
const invite = $('invite');
invite.onpointerdown = () => { down = true; };
invite.onpointerup = invite.onpointerleave = invite.onpointercancel = () => { down = false; };
invite.onclick = () => { if (invite.getAttribute('aria-disabled') === 'false') sent = true; };

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  stepSpring(pos, target, drag ? 60 : 18 * quick, dt);
  const hour = Math.round(clamp(pos.x, 0, 23));
  const asleep = rows.filter((r) => !awake(mod(hour + r.offset)));
  const works = !asleep.length;
  stepSpring(ok, +works, 24 * quick, dt);
  stepSpring(hot, +(hover || !!drag), 28 * quick, dt);
  stepSpring(lift, drag ? 1 : 0.55, 18 * quick, dt);
  stepSpring(press, +(down && works), 40 * quick, dt);

  for (const r of rows) {
    const h = mod(hour + r.offset), text = clock(h);
    if (r.time.textContent !== text) r.time.textContent = text;
    stepSpring(r.asleep, +!awake(h), 24 * quick, dt);
    r.el.style.setProperty('--asleep', r.asleep.x);
    r.cells.forEach((c, i) => {
      const near = Math.exp(-((i - pos.x) ** 2) / 2.6) * lift.x;
      c.style.transform = `scaleY(${1 + near * 0.3})`;
      c.style.opacity = awake(mod(i + r.offset)) ? 1 : lerp(0.8, 1, near);
    });
  }
  const names = asleep.map((r) => r.name).join(' and ');
  const current = label(sent && works ? 'Invite sent' : works ? `Invite for ${clock(hour)}` : `${names} ${asleep.length > 1 ? 'are' : 'is'} asleep`);
  for (const [text, l] of labels) {
    stepSpring(l.on, +(text === current), 30 * quick, dt);
    l.el.style.opacity = l.on.x;
    l.el.style.filter = l.on.x > 0.99 || l.on.x < 0.01 ? 'none' : `blur(${(1 - l.on.x) * 3}px)`;
    l.el.setAttribute('aria-hidden', text !== current);
  }
  invite.setAttribute('aria-disabled', !works);
  invite.style.color = `color-mix(in oklab, #6f6f6f, #fff ${ok.x * 100}%)`;
  invite.style.setProperty('--ok', ok.x);
  invite.style.setProperty('--press', press.x);
  win.style.setProperty('--ok', ok.x);
  win.style.setProperty('--hot', hot.x);
  win.style.transform = `translateX(${(pos.x + 0.5) * CELL - 12}px)`;
  win.setAttribute('aria-valuenow', hour);
  win.setAttribute('aria-valuetext', `${clock(hour)} in Lagos. ${works ? 'Everyone is awake' : current}`);
}
run(tick, () => ({ hour: Math.round(pos.x), label: [...labels].find(([, l]) => l.el.getAttribute('aria-hidden') === 'false')[0], times: rows.map((r) => r.time.textContent) }));
