import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { tickTheme, pick, sharp } from '../../lib/theme.js';

const COMMITS = 64, CULPRIT = 41, STEP = 0.82, TEST = 0.5; // seconds per step, seconds spent testing
const W = 236, H = 144, ROW = 24, PITCH = W / COMMITS;
const NAMES = { 31: ['Add gift cards', '7be02d'], 47: ['Fix typo in footer', 'c19f4a'], 39: ['Update tax rates', '02ad8e'], 43: ['Resize thumbnails', 'e5510c'], 41: ['Round prices down', 'a41f9c'], 40: ['Cache the cart', '3d76b1'] };
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });

// A real binary search. Everything up to `low` passes, `high` and later fails.
const steps = [];
for (let low = -1, high = COMMITS - 1; high - low > 1;) {
  const at = (low + high) >> 1, passes = at < CULPRIT;
  const el = document.createElement('li');
  el.className = 'num';
  el.style.top = `${steps.length * ROW}px`;
  el.innerHTML = `${NAMES[at][1]}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${passes ? 'm2.5 6.4 2.4 2.4 4.6-5' : 'm3 3 6 6M9 3 3 9'}" stroke="${passes ? '#30a46c' : '#e5484d'}"/></svg>`;
  $('steps').append(el);
  steps.push({ low, high, at, passes, el, mark: el.querySelector('svg'), seen: spring(0), done: spring(0) });
  if (passes) low = at; else high = at;
}

let phase = 'idle', time = 0, clock = 0, hover = null;
const open = spring(0), found = spring(0), fixed = spring(0), idle = spring(1), tip = spring(0);
const title = label($('title'));
const go = (next) => { phase = next; time = 0; };
$('find').onclick = () => go('run');
$('revert').onclick = () => go('fixed');
$('again').onclick = () => go('idle');
$('body').onpointermove = (e) => {
  const r = $('body').getBoundingClientRect(), k = 360 / r.width;
  const row = Math.floor(((e.clientY - r.top) * k - 4) / ROW);
  hover = steps[row]?.done.x > 0.5 ? row : null;
};
$('body').onpointerleave = () => { hover = null; };

const show = (el, x, blur = 3) => {
  el.style.opacity = x;
  el.style.filter = x > 0.99 || x < 0.01 ? 'none' : `blur(${(1 - x) * blur}px)`;
  el.inert = x < 0.5;
};
const nodeX = (i) => (i + 0.5) * PITCH, rowY = (k) => k * ROW + ROW / 2;

function draw() {
  const g = sharp($('chart'), W, H);
  steps.forEach((s, k) => {
    if (s.seen.x < 0.01) return;
    const y = rowY(k);
    for (let i = 0; i < COMMITS; i++) {
      const inside = i > s.low && i <= s.high, x = i * PITCH + 0.7;
      // The strip is dealt outwards from the commit being tested.
      const shown = clamp(s.seen.x * 1.6 - (Math.abs(i - s.at) / COMMITS) * 1.2);
      const h = lerp(4, inside ? 10 : 4, shown);
      g.fillStyle = pick('#e6e6e6', '#2c2c30', shown * (inside ? 1 : 0.55));
      g.beginPath(); g.roundRect(x, y - h / 2, 2.3, h, 1.1); g.fill();
      const known = s.passes ? i <= s.at : i >= s.at;
      if (inside && known) {
        const wave = clamp(s.done.x * 2.2 - (Math.abs(i - s.at) / (s.high - s.low)) * 1.2);
        g.fillStyle = s.passes ? pick('#30a46c', '#3dd68c', wave * 0.62) : pick('#e5484d', '#ff6369', wave * 0.72);
        g.fill();
      }
    }
  });
  // How each result leads to the next commit.
  steps.forEach((s, k) => {
    const next = steps[k + 1];
    if (!next || next.seen.x < 0.01) return;
    const x0 = nodeX(s.at), x1 = nodeX(next.at), y0 = rowY(k) + 4, y1 = rowY(k + 1) - 4, mid = (y0 + y1) / 2, r = Math.min(4, Math.abs(x1 - x0) / 2);
    const long = Math.abs(x1 - x0) + y1 - y0;
    g.strokeStyle = pick('#0190fe', '#3b9eff');
    g.lineWidth = 1.2;
    g.setLineDash([long * clamp(next.seen.x * 1.3), 999]);
    g.beginPath(); g.moveTo(x0, y0); g.arcTo(x0, mid, x1, mid, r); g.arcTo(x1, mid, x1, y1, r); g.lineTo(x1, y1); g.stroke();
    g.setLineDash([]);
  });
  steps.forEach((s, k) => {
    const x = nodeX(s.at), y = rowY(k), pop = clamp(s.seen.x * 1.6 - 0.4), last = s.at === CULPRIT ? found.x : 0;
    if (pop <= 0) return;
    const testing = pop * (1 - s.done.x), pulse = reduced.matches ? 0.5 : (clock * 1.6) % 1;
    g.fillStyle = pick('#0190fe', '#3b9eff', testing * 0.28 * (1 - pulse));
    g.beginPath(); g.arc(x, y, 4 + pulse * 8, 0, 7); g.fill();
    g.fillStyle = pick('#e5484d', '#ff6369', last * 0.2);
    g.beginPath(); g.arc(x, y, 4 + last * 4, 0, 7); g.fill();
    g.fillStyle = pick('#ffffff', '#0f0f11');
    g.beginPath(); g.arc(x, y, 5.2 * pop, 0, 7); g.fill();
    g.lineWidth = 1.6;
    g.strokeStyle = s.done.x < 0.5 ? pick('#0190fe', '#3b9eff') : s.passes ? pick('#30a46c', '#3dd68c') : pick('#e5484d', '#ff6369');
    g.fillStyle = g.strokeStyle;
    g.beginPath(); g.arc(x, y, 3 * pop, 0, 7); g.stroke();
    if (last > 0.05) { g.beginPath(); g.arc(x, y, 3 * last, 0, 7); g.fill(); }
  });
}

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  clock += dt;
  time += dt;
  tickTheme(dt, quick);
  const at = phase === 'run' ? (time - 0.3) / STEP : phase === 'found' ? 99 : -1;
  if (phase === 'run' && at >= steps.length) go('found');
  const active = phase === 'run' || phase === 'found';
  stepSpring(open, +active, 15 * quick, dt);
  stepSpring(idle, +(phase === 'idle'), 24 * quick, dt);
  stepSpring(found, +(phase === 'found'), 15 * quick, dt);
  stepSpring(fixed, +(phase === 'fixed'), 18 * quick, dt);
  let tested = 0, rows = 0;
  steps.forEach((s, k) => {
    const done = at >= k + TEST / STEP;
    if (done) tested = k + 1;
    if (!active && open.x < 0.01) { s.seen.x = s.done.x = 0; s.seen.v = s.done.v = 0; }
    if (active) {
      stepSpring(s.seen, +(at >= k), 13 * quick, dt);
      stepSpring(s.done, +done, 15 * quick, dt);
    }
    rows += s.seen.x;
    show(s.el, s.seen.x);
    s.mark.style.opacity = s.done.x;
    s.mark.style.transform = `scale(${lerp(0.6, 1, s.done.x)})`;
  });

  title.set(phase === 'fixed' ? 'Checkout is passing' : phase === 'found' ? 'Found it' : phase === 'run' ? 'Testing commits' : 'Checkout is failing');
  title.tick(dt, quick);
  const suspects = COMMITS >> tested, text = suspects === 1 ? '1 commit' : `${suspects} commits`;
  if (active) $('left').textContent = text;
  show($('left'), clamp(open.x * 1.6 - 0.6));
  show($('find'), idle.x);
  show($('again'), fixed.x);
  const ok = fixed.x;
  $('tile').style.background = `color-mix(in oklab, color-mix(in oklab, #ffe5e5, #3b1719 var(--mix)), color-mix(in oklab, #ddf3e4, #132d21 var(--mix)) ${ok * 100}%)`;
  $('tile').style.color = `color-mix(in oklab, #e5484d, #30a46c ${ok * 100}%)`;
  show($('bad'), 1 - ok, 0);
  show($('good'), ok, 0);

  $('card').style.height = `${52 + open.x * (10 + rows * ROW) + found.x * open.x * 54}px`;
  show($('body'), clamp(open.x * 1.5 - 0.5), 5);
  show($('found'), found.x, 4);
  const hovering = active && hover !== null;
  stepSpring(tip, +hovering, 28 * quick, dt);
  if (hovering) {
    const s = steps[hover];
    $('tip').textContent = NAMES[s.at][0];
    const x = clamp(16 + nodeX(s.at) - $('tip').offsetWidth / 2, 8, 352 - $('tip').offsetWidth);
    $('tip').style.transform = `translate(${x}px, ${56 + rowY(hover) + (hover ? -34 : 12)}px)`;
  }
  $('tip').style.opacity = tip.x;
  draw();
}
await document.fonts.load('550 13px Allo');
run(tick, () => ({ phase, title: title.text, left: $('left').textContent, tested: steps.filter((s) => s.done.x > 0.9).map((s) => s.at), tip: tip.x > 0.5 ? $('tip').textContent : null }));
