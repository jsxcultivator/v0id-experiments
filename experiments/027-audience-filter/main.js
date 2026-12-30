import { stepSpring, clamp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { sharp, isDark } from '../../lib/theme.js';
import { tray, feel, spring, still } from '../../lib/tray.js';

// One dot is one customer. All of them are made up.
const PLANS = [['Starter', '#12a594'], ['Pro', '#0a84ff'], ['Team', '#8e4ec6']];
const COUNT = 396, ROWS = 12, PITCH = 6.95, SLOTS = 38, WIDE = 262, HIGH = ROWS * PITCH, BINS = 30, TALL = 28, STEP = WIDE / BINS;
const noise = (n) => { const s = Math.sin(n * 127.1 + 31) * 43758.5453; return s - Math.floor(s); };
const people = Array.from({ length: COUNT }, (_, i) => {
  const r = noise(i), plan = r < 0.48 ? 0 : r < 0.82 ? 1 : 2, a = noise(i + 900), b = noise(i + 1800), c = noise(i + 2700);
  const spent = clamp(Math.round(Math.abs([34, 68, 100][plan] + (a + b + c - 1.5) * [44, 62, 64][plan])), 2, 149);
  return { i, plan, days: 1 + Math.floor(BINS * noise(i + 3600) ** [0.95, 1.25, 1.55][plan] * 0.999), spent, x: spring(0), on: spring(1), pace: 7 + noise(i + 4500) * 8 };
});
const START = { mode: 'all', plans: [0, 1, 1], days: 14, spent: 40 };
let rule = structuredClone(START), drag = null;
const inPlan = (p) => !!rule.plans[p.plan], recent = (p) => p.days <= rule.days, big = (p) => p.spent >= rule.spent;
// A rule at its widest setting isn't filtering anything, so it doesn't count.
const active = () => [rule.plans.some((n) => !n) && inPlan, rule.days < BINS && recent, rule.spent > 0 && big].filter(Boolean);
const matches = (p, rules) => !rules.length || (rule.mode === 'all' ? rules.every((f) => f(p)) : rules.some((f) => f(p)));

const box = tray(document.getElementById('tray'), [
  { icon: 'users-three', text: 'Include everyone', run: () => { rule = { mode: 'all', plans: [1, 1, 1], days: BINS, spent: 0 }; }, off: () => !active().length },
  { icon: 'arrow-counter-clockwise', text: 'Reset filters', run: () => { rule = structuredClone(START); }, off: () => JSON.stringify(rule) === JSON.stringify(START) },
]);
const strip = (id, name) => `<div class="rule" id="${id}"><h3>${name}</h3><p></p><button role="slider" aria-label="${name}"><svg viewBox="0 0 ${WIDE} ${TALL}" aria-hidden="true">${'<rect class="all" rx="1.6"/><rect class="hit" rx="1.6"/>'.repeat(BINS)}</svg><i></i></button></div>`;
box.inner.innerHTML = `<article class="sheet crowd"><h2 class="heading" role="status"><b></b> <span></span></h2><div id="modes" role="radiogroup" aria-label="Match"><i></i><button role="radio">All rules</button><button role="radio">Any rule</button></div><canvas aria-hidden="true"></canvas></article>
  <article class="sheet rules"><div class="rule" id="plan"><h3>Plan</h3><div>${PLANS.map(([name, c]) => `<button class="opt" style="--c:${c}"><i></i>${name}</button>`).join('')}</div></div>${strip('seen', 'Last seen')}${strip('spent', 'Spent this year')}</article>`;
const q = (s) => box.inner.querySelector(s), all = (s) => [...box.inner.querySelectorAll(s)], canvas = q('canvas');
canvas.style.cssText = `width:${WIDE}px;height:${HIGH}px`;
const modes = all('#modes button'), opts = all('.opt').map((el) => ({ el, on: spring(0) })), thumb = spring(0), shown = spring(0);
const setMode = (m) => { rule.mode = m; };
modes.forEach((el, i) => {
  feel(el, () => setMode(['all', 'any'][i]));
  el.onkeydown = (e) => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); setMode(rule.mode === 'all' ? 'any' : 'all'); modes[+(rule.mode === 'any')].focus(); };
});
opts.forEach((o, i) => feel(o.el, () => { rule.plans[i] = +!rule.plans[i]; if (!rule.plans.some(Boolean)) rule.plans = [1, 1, 1]; }));

// Each strip shows everyone in grey and the current matches in ink, so the filters react to each other.
const strips = [
  { key: 'days', el: q('#seen'), bin: (p) => p.days - 1, min: 1, max: BINS, step: 1, edge: () => rule.days, inside: (n) => n < rule.days, say: () => (rule.days === BINS ? 'any time' : rule.days === 1 ? 'today' : `within ${rule.days} days`) },
  { key: 'spent', el: q('#spent'), bin: (p) => Math.floor(p.spent / 5), min: 0, max: 145, step: 5, edge: () => rule.spent / 5, inside: (n) => n >= rule.spent / 5, say: () => (rule.spent ? `$${rule.spent} or more` : 'any amount') },
];
for (const s of strips) {
  s.btn = s.el.querySelector('button');
  s.line = s.el.querySelector('button i');
  s.grey = [...s.el.querySelectorAll('.all')];
  s.ink = [...s.el.querySelectorAll('.hit')];
  s.total = s.grey.map((_, n) => people.filter((p) => s.bin(p) === n).length);
  s.most = Math.max(...s.total);
  s.hits = s.grey.map(() => spring(0));
  s.at = spring(s.edge());
  s.grab = spring(0);
  s.grey.forEach((r, n) => { const h = Math.max(s.total[n] ? 2.5 : 1.5, (s.total[n] / s.most) * TALL); for (const [k, v] of Object.entries({ x: n * STEP + 1.4, width: STEP - 2.8, y: TALL - h, height: h })) r.setAttribute(k, v); });
  const set = (v) => { rule[s.key] = clamp(Math.round(v / s.step) * s.step, s.min, s.max); };
  const pull = (e) => { const r = s.btn.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width) * BINS; drag.x = clamp(x - drag.off, s.min / s.step, s.max / s.step); set(drag.x * s.step); };
  feel(s.btn, () => {});
  s.btn.addEventListener('pointerdown', (e) => {
    if (e.button || drag) return;
    const r = s.btn.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * BINS, off = x - s.edge();
    drag = { s, id: e.pointerId, before: rule[s.key], off: Math.abs(off) < 1.2 ? off : 0 };
    s.btn.setPointerCapture(e.pointerId);
    pull(e);
  });
  s.btn.addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId && drag.s === s) pull(e); });
  for (const type of ['pointerup', 'pointercancel']) s.btn.addEventListener(type, (e) => { if (drag?.id === e.pointerId) drag = null; });
  s.btn.onkeydown = (e) => {
    const v = rule[s.key], to = { ArrowLeft: v - s.step, ArrowDown: v - s.step, ArrowRight: v + s.step, ArrowUp: v + s.step, Home: s.min, End: s.max }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    set(to);
  };
  s.btn.ariaValueMin = s.min;
  s.btn.ariaValueMax = s.max;
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { rule[drag.s.key] = drag.before; drag = null; } });
const puckA = box.puck(canvas, 'users-three'), puckB = box.puck(q('#plan h3'), 'tag');

const order = [...people].sort((a, b) => a.plan - b.plan || a.i - b.i);
// Everyone keeps one row and only slides along it. Similar people are dealt across the rows, which keeps the edge fairly even.
[...people].sort((a, b) => a.plan - b.plan || a.days - b.days || a.spent - b.spent).forEach((p, n) => { p.row = n % ROWS; });
const lines = Array.from({ length: ROWS }, (_, r) => order.filter((p) => p.row === r));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const tints = PLANS.map(([, c]) => rgb(c));
let first = true;
function tick(dt) {
  const quick = still() ? 1000 : 1, rules = active(), yes = [], no = [];
  // Matches pack in from the left, everyone else from the right.
  for (const line of lines) {
    const hit = line.filter((p) => matches(p, rules)), miss = line.filter((p) => !hit.includes(p));
    yes.push(...hit);
    no.push(...miss);
    const place = (p, col, on) => {
      const x = (col + 0.5) * PITCH - 1;
      if (first) { p.x.x = x; p.on.x = on; }
      stepSpring(p.x, x, p.pace * quick, dt);
      stepSpring(p.on, on, 16 * quick, dt);
    };
    hit.forEach((p, n) => place(p, n, 1));
    miss.forEach((p, n) => place(p, SLOTS - miss.length + n, 0));
  }
  const g = sharp(canvas, WIDE, HIGH), off = isDark() ? [66, 66, 70] : [218, 218, 221];
  for (const p of [...no, ...yes]) {
    const t = clamp(p.on.x), c = tints[p.plan];
    g.fillStyle = `rgb(${off.map((a, i) => Math.round(a + (c[i] - a) * t)).join(' ')})`;
    g.beginPath();
    g.arc(p.x.x, (p.row + 0.5) * PITCH, 1.9 + t * 0.55, 0, 7);
    g.fill();
  }

  if (first) shown.x = yes.length;
  stepSpring(shown, yes.length, 16 * quick, dt);
  const n = Math.round(shown.x);
  q('h2 b').textContent = n;
  q('h2 span').textContent = n === 1 ? 'person' : 'people';
  stepSpring(thumb, +(rule.mode === 'any'), 24 * quick, dt);
  q('#modes i').style.transform = `translateX(${thumb.x * 100}%)`;
  modes.forEach((el, i) => { const on = i === +(rule.mode === 'any'); el.ariaChecked = on; el.tabIndex = on ? 0 : -1; el.style.setProperty('--on', clamp(1 - Math.abs(thumb.x - i))); });
  opts.forEach((o, i) => { if (first) o.on.x = rule.plans[i]; stepSpring(o.on, rule.plans[i], 26 * quick, dt); o.el.style.setProperty('--on', o.on.x); o.el.ariaPressed = !!rule.plans[i]; });
  for (const s of strips) {
    const mine = drag?.s === s, hits = new Array(BINS).fill(0);
    for (const p of yes) hits[s.bin(p)]++;
    s.hits.forEach((h, k) => {
      if (first) h.x = hits[k];
      stepSpring(h, hits[k], 20 * quick, dt);
      const tall = Math.max(0, (h.x / s.most) * TALL);
      s.ink[k].setAttribute('x', k * STEP + 1.4);
      s.ink[k].setAttribute('width', STEP - 2.8);
      s.ink[k].setAttribute('y', TALL - tall);
      s.ink[k].setAttribute('height', tall);
    });
    stepSpring(s.at, mine ? drag.x : s.edge(), (mine ? 70 : 20) * quick, dt);
    stepSpring(s.grab, +mine, 26 * quick, dt);
    s.line.style.transform = `translateX(${s.at.x * STEP - 1}px)`;
    s.btn.style.setProperty('--g', s.grab.x);
    const say = s.say(), text = s.el.querySelector('p');
    if (text.textContent !== say) text.textContent = say;
    s.btn.ariaValueNow = rule[s.key];
    s.btn.setAttribute('aria-valuetext', say);
  }
  puckA.set('#0a84ff', yes.length / COUNT);
  puckB.set('#8e4ec6', rule.plans.filter(Boolean).length / 3);
  box.tick(dt, quick, { say: 'Audience', count: `${Math.round((n / COUNT) * 100)}%`, part: yes.length / COUNT, color: '#0a84ff', done: false });
  first = false;
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ ...box.state, ...structuredClone(rule), matched: people.filter((p) => matches(p, active())).length, shown: Math.round(shown.x), says: strips.map((s) => s.say()),
  by: PLANS.map((_, k) => people.filter((p) => p.plan === k).length), apart: Math.min(...lines.map((l) => Math.min(...l.filter((p) => p.on.x < 0.5).map((p) => p.x.x)) - Math.max(...l.filter((p) => p.on.x >= 0.5).map((p) => p.x.x)))) }));
