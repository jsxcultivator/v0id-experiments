import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { face } from '../../lib/face.js';
import { label } from '../../lib/label.js';

// Remaining charge is an area: height is how hard the apps pull, width is how long it lasts.
// Switch an app off and the same charge gets flatter and longer.
const CHARGE = 360, FULL = 9, HOME = 90, WINDOW = 120; // load x minutes, percent, minutes, minutes
const W = 440, H = 264, TOP = 44, UNIT = (H - TOP) / 10;
const STEP = 1.5, PITCH = (W * STEP) / WINDOW;
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });

const apps = [
  ['Maps', 2, '#8e6cf5', '#e4dcff', '#46309c'],
  ['Chat', 1.5, '#f25fae', '#ffd9ec', '#8a1c5a'],
  ['Screen', 2.5, '#ffbe2e', '#ffeab8', '#6b4400'],
  ['Videos', 4, '#1f95ff', '#cfe8ff', '#0a4c8c'],
].map(([name, load, color, tint, ink]) => {
  const el = document.createElement('button');
  el.textContent = name;
  $('apps').append(el);
  const app = { el, name, load, color, tint, ink, on: true, hover: false, down: false, amount: spring(1), press: spring(0), dim: spring(0) };
  el.onclick = () => { app.on = !app.on; };
  el.onpointerenter = (e) => { app.hover = e.pointerType === 'mouse'; };
  el.onpointerleave = () => { app.hover = app.down = false; };
  el.onpointerdown = () => { app.down = true; };
  el.onpointerup = el.onpointercancel = () => { app.down = false; };
  return app;
});

const canvas = $('chart'), g = canvas.getContext('2d');
const cell = face(document.querySelector('header svg'), '#202020'), says = label($('says'));
const safe = spring(0), mood = spring(-0.8), lost = spring(0);
let clock = 0, used = 0;

function bar(x, y, w, h, r) {
  if (h <= 0.2 || w <= 0.2) return;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2));
  g.fill();
}

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1, still = reduced.matches;
  clock += dt;
  const hovered = apps.find((a) => a.hover && a.on);
  for (const a of apps) {
    stepSpring(a.amount, +a.on, 9 * quick, dt);
    stepSpring(a.press, +a.down, 40 * quick, dt);
    stepSpring(a.dim, +(!!hovered && hovered !== a), 22 * quick, dt);
  }
  const pull = apps.reduce((n, a) => n + a.load * a.amount.x, 0);
  const minute = Math.min(clock * 0.25, HOME); // the trip keeps moving
  used = Math.min(CHARGE, used + pull * dt * 0.25);
  const left = CHARGE - used, lasts = Math.min(left / Math.max(pull, 0.01), 999), home = HOME - minute;

  // What the words say follows the switches, not the animation.
  const settled = apps.reduce((n, a) => n + a.load * a.on, 0), short = home - left / Math.max(settled, 0.01);
  const makesIt = short <= 0, blind = !apps[0].on;
  says.set(!makesIt ? `Dies ${Math.max(1, Math.round(short))} min from home` : blind ? 'Alive, but lost' : 'You\u2019ll make it home');
  says.tick(dt, quick);
  stepSpring(safe, +(lasts >= home), 16 * quick, dt);
  stepSpring(lost, +(makesIt && blind), 16 * quick, dt);
  stepSpring(mood, makesIt ? (blind ? -0.2 : 1) : clamp(-short / 55, -0.95, -0.25), 12 * quick, dt);
  $('percent').textContent = `${Math.ceil((left / CHARGE) * FULL)}%`;

  const good = safe.x * (1 - lost.x);
  $('cell').style.fill = $('cap').style.fill = `color-mix(in oklab, color-mix(in oklab, #ff9f8a, #ffd35c ${clamp((mood.x + 0.95) * 140, 0, 100)}%), #6fd48b ${good * 100}%)`;
  const fear = clamp(-mood.x), wobble = still ? 0 : fear * Math.sin(clock * 46) * 0.45;
  cell.draw({ mood: mood.x, eye: 1 + fear * 0.35, open: good * 0.45, x: (still ? 0 : lost.x * Math.sin(clock * 4) * 6) + wobble, y: 1, closed: !still && clock % 3.7 > 3.58 ? 1 : 0 });

  const dpr = Math.max(2, devicePixelRatio);
  if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const offset = minute % STEP;
  for (let i = 0; i <= WINDOW / STEP; i++) {
    const t = i * STEP - offset, x = (t / WINDOW) * W, full = clamp((lasts - t) / STEP);
    if (x < -PITCH) continue;
    g.globalAlpha = 1;
    g.fillStyle = '#dcdcdc';
    if (full < 1) bar(x, H - 4, PITCH - 1.8, 4, 2);
    let y = H;
    for (const a of apps) {
      const ripple = still ? 1 : 1 + 0.07 * Math.sin(t * 0.32 + clock * 3.2 + a.load * 2);
      const h = a.load * a.amount.x * UNIT * ripple * 0.94;
      y -= h;
      g.globalAlpha = lerp(1, 0.45, a.dim.x) * full;
      g.fillStyle = a.color;
      bar(x, y, PITCH - 1.8, h - Math.min(2, h * 0.3), 2);
    }
  }
  // Home, and the line the charge has to reach.
  const hx = (home / WINDOW) * W, up = 24 - safe.x * 3;
  g.globalAlpha = 1;
  g.fillStyle = g.strokeStyle = safe.x > 0.5 ? '#2b9a66' : '#202020';
  bar(hx - 1, up + 8, 2, H - up - 8, 1);
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.beginPath();
  for (const [dx, dy] of [[-11, -9], [0, -19], [11, -9], [8, -9], [8, 2], [-8, 2], [-8, -9]]) g.lineTo(hx + dx, up + dy);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = `rgb(255 211 92 / ${good})`; // the light is on
  bar(hx - 3, up - 8, 6, 10, 1.5);

  for (const a of apps) {
    const on = a.amount.x * 100;
    a.el.style.background = `color-mix(in oklab, #ebebeb, ${a.tint} ${on}%)`;
    a.el.style.color = `color-mix(in oklab, #6f6f6f, ${a.ink} ${on}%)`;
    a.el.style.setProperty('--press', a.press.x);
    a.el.setAttribute('aria-pressed', a.on);
  }
}
run(tick, () => ({ says: says.text, lasts: (CHARGE - used) / apps.reduce((n, a) => n + a.load * a.amount.x, 0), on: apps.filter((a) => a.on).map((a) => a.name) }));
