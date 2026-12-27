import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tickTheme } from '../../lib/theme.js';

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });
const DONE = 54, BUSY = 68, GAP = 4;

const buttons = [];
function feel(el) {
  const b = { el, hover: false, down: false, h: spring(0), p: spring(0) };
  el.onpointerenter = (e) => { b.hover = e.pointerType === 'mouse'; };
  el.onpointerleave = () => { b.hover = b.down = false; };
  el.onpointerdown = () => { b.down = true; };
  el.onpointerup = el.onpointercancel = () => { b.down = false; };
  buttons.push(b);
  return el;
}

// Uploads are simulated: size in MB, speed in MB per second. The zip loses its connection once.
const files = [
  ['Launch film.mp4', 'film-strip', '#8e4ec6', 248, 15, 0.5],
  ['Press kit.zip', 'file-zip', '#e09000', 64, 8.5, 0.32],
  ['Pricing deck.key', 'presentation-chart', '#0a84ff', 12, 3, 0.45],
  ['Team photo.png', 'image', '#12a594', 9, 3.4, -1],
].map(([name, kind, color, size, speed, start], i) => {
  const el = document.createElement('div');
  el.className = 'file';
  el.style.setProperty('--c', color);
  el.innerHTML = `<div class="sheet"><div class="kind">${icon(kind)}</div><div class="name heading">${name}</div><div class="status num"></div>
    <span class="chip num"></span><span class="chip ok">${icon('check-circle')}Done</span>
    <button class="retry" aria-label="Retry ${name}">${icon('arrow-clockwise')}Retry</button>
    <div class="bar" role="progressbar" aria-label="${name}"><i></i><b></b></div></div>`;
  $('files').append(el);
  const q = (s) => el.querySelector(s), here = start >= 0;
  const f = { i, el, name, size, speed, sent: Math.max(0, start) * size, here, failed: false, breaks: i === 1, show: spring(+here), done: spring(0), bad: spring(0),
    sheet: q('.sheet'), status: q('.status'), pct: q('.chip'), ok: q('.ok'), retry: q('.retry'), bar: q('.bar'), fill: q('.bar i'), glint: q('.bar b') };
  feel(f.retry).onclick = () => { f.failed = false; paused = false; };
  return f;
});
let paused = false, clock = 0;
const title = label($('title')), addText = label($('addtext'));
const full = spring(0), all = spring(0), held = spring(0), arc = spring(0), rate = spring(0);
$('allgood').innerHTML = icon('check-circle');
$('plus').innerHTML = icon('plus');
$('broom').innerHTML = icon('broom');
const [pauseIcon, playIcon] = $('pause').children;
pauseIcon.innerHTML = icon('pause');
playIcon.innerHTML = icon('play');

const present = () => files.filter((f) => f.here), isDone = (f) => f.sent >= f.size;
const finished = () => present().length > 0 && present().every(isDone);
feel($('pause')).onclick = () => { paused = !paused; };
feel($('add')).onclick = () => {
  if (finished()) { files.forEach((f) => { f.here = false; }); return; }
  const next = files.find((f) => !f.here);
  if (next) Object.assign(next, { here: true, sent: 0, failed: false });
};

const show = (el, x, blur = 3) => {
  el.style.opacity = x;
  el.style.filter = x > 0.99 || x < 0.01 ? 'none' : `blur(${(1 - x) * blur}px)`;
  el.style.visibility = x < 0.01 ? 'hidden' : 'visible';
};
const mb = (n) => (n < 10 ? (Math.floor(n * 10) / 10).toFixed(1) : Math.floor(n));

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  clock += dt;
  tickTheme(dt, quick);
  for (const b of buttons) {
    stepSpring(b.h, +(b.hover && !b.el.disabled), 26 * quick, dt);
    stepSpring(b.p, +b.down, 40 * quick, dt);
    b.el.style.setProperty('--h', b.h.x);
    b.el.style.setProperty('--p', b.p.x);
  }

  let speed = 0;
  for (const f of files) {
    const moving = f.here && !paused && !f.failed && !isDone(f);
    if (moving) {
      const now = f.speed * (1 + 0.12 * Math.sin(clock * 2.1 + f.i * 2));
      f.sent = Math.min(f.size, f.sent + now * dt);
      speed += now;
      if (f.breaks && f.sent > f.size * 0.61) { f.failed = true; f.breaks = false; }
    }
    const done = isDone(f), part = f.sent / f.size;
    stepSpring(f.show, +f.here, 16 * quick, dt);
    stepSpring(f.done, +done, 15 * quick, dt);
    stepSpring(f.bad, +f.failed, 18 * quick, dt);
    const o = f.show.x, d = f.done.x, tall = lerp(BUSY, DONE, d);
    f.el.style.height = `${(tall + GAP) * o}px`;
    f.el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    f.el.style.opacity = o;
    f.sheet.style.height = `${tall}px`;
    f.sheet.style.transform = `scale(${lerp(0.96, 1, o)})`;
    const seconds = Math.ceil((f.size - f.sent) / f.speed);
    f.status.textContent = done ? `${f.size} MB` : f.failed ? 'Connection lost' : paused ? `Paused at ${mb(f.sent)} MB` : `${mb(f.sent)} of ${f.size} MB, ${seconds}s left`;
    f.status.classList.toggle('num', done || !(f.failed || paused)); // words in Geist, numbers in Geist Mono
    f.status.style.color = `color-mix(in oklab, var(--soft), color-mix(in oklab, #ce2c31, #ff8589 var(--mix)) ${f.bad.x * 100}%)`;
    f.pct.textContent = `${Math.floor(part * 100)}%`;
    show(f.pct, clamp(1 - d - f.bad.x));
    show(f.ok, d);
    f.ok.firstChild.style.transform = `scale(${lerp(0.5, 1, d)})`;
    show(f.retry, f.bad.x);
    f.bar.style.opacity = 1 - d;
    f.bar.ariaValueNow = Math.round(part * 100);
    f.fill.style.transform = `translateX(${(part - 1) * 100}%)`;
    f.fill.style.background = `color-mix(in oklab, #0a84ff, #e5484d ${f.bad.x * 100}%)`;
    const sweep = ((clock * 0.6 + f.i * 0.23) % 1) * 1.4 - 0.2, width = 306 * part;
    f.glint.style.transform = `translateX(${sweep * width - 30}px)`;
    f.glint.style.opacity = moving && !reduced.matches ? clamp((1 - sweep) * 5) : 0;
  }

  const list = present(), good = finished(), broken = list.filter((f) => f.failed).length;
  const busy = list.some((f) => !isDone(f) && !f.failed);
  title.set(!list.length ? 'No files yet' : good ? 'All uploaded' : paused ? 'Paused' : busy ? 'Uploading' : `${broken} failed`);
  title.tick(dt, quick);
  const total = list.reduce((n, f) => n + f.size, 0) || 1;
  stepSpring(arc, list.reduce((n, f) => n + f.sent, 0) / total, 14 * quick, dt);
  stepSpring(all, +good, 15 * quick, dt);
  stepSpring(held, +paused, 26 * quick, dt);
  stepSpring(rate, speed, 8 * quick, dt);
  $('arc').style.strokeDasharray = `${arc.x} 2`;
  $('arc').style.opacity = clamp(arc.x * 50);
  show($('ring'), 1 - all.x, 0);
  show($('allgood'), all.x, 0);
  $('allgood').style.transform = `scale(${lerp(0.5, 1, all.x)})`;
  $('speed').textContent = `${Math.round(rate.x)} MB/s`;
  show($('speed'), clamp(rate.x / 2) * (1 - held.x));
  show(pauseIcon, 1 - held.x);
  show(playIcon, held.x);
  $('pause').ariaLabel = paused ? 'Resume all' : 'Pause all';
  $('pause').style.opacity = 1 - all.x;
  $('pause').disabled = good || !list.length;
  if (good) paused = false;
  $('add').disabled = !good && list.length === files.length;
  stepSpring(full, +$('add').disabled, 20 * quick, dt);
  $('add').style.color = `color-mix(in oklab, var(--soft), var(--tray) ${full.x * 50}%)`;
  addText.set(good ? 'Clear all' : 'Add files');
  addText.tick(dt, quick);
  show($('plus'), 1 - all.x);
  show($('broom'), all.x);
}
run(tick, () => ({ title: title.text, paused, files: files.map((f) => ({ name: f.name, here: f.here, failed: f.failed, part: f.sent / f.size, height: f.el.offsetHeight })) }));
