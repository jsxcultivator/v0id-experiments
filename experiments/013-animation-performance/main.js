import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { pick, sharp } from '../../lib/theme.js';
import { tray, pill, glyphs, feel, shine, show, spring, still } from '../../lib/tray.js';

// One square is a third of a 60 fps frame. Squares above the line are time the frame didn't have.
const W = 262, H = 30, PITCH = 6, BUDGET = 1000 / 60, UNIT = BUDGET / 3, SPEED = 11, COLS = Math.ceil(W / PITCH) + 1;
const RED = '#e5484d', PARTS = ['Script', 'Layout', 'Paint'];
const noise = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const total = (f) => f[0] + f[1] + f[2], late = (f) => Math.ceil(total(f) / BUDGET) - 1;

let clock = 0;
const setAll = (v) => anims.forEach((a) => { a.fixed = v; });
const box = tray(document.getElementById('tray'), [
  { icon: 'lightning', text: 'Fix all', run: () => setAll(true), off: () => anims.every((a) => a.fixed) },
  { icon: 'arrow-counter-clockwise', text: 'Undo all', run: () => setAll(false), off: () => !anims.some((a) => a.fixed) },
]);
box.fly.insertAdjacentHTML('beforeend', `<div id="tip">${PARTS.map((p) => `<div>${p}<b class="num"></b></div>`).join('')}</div>`);
const tip = box.fly.querySelector('#tip'), parts = [...tip.querySelectorAll('b')], tipShow = spring(0), tipX = spring(0);
let hover = null;

// Timings are simulated. Moving `left` costs layout and paint; a growing shadow costs paint.
const anims = [
  { name: 'Slide in the drawer', chip: 'Drawer', glyph: 'sidebar-simple', stage: 'drawer', color: '#8e4ec6', bad: 'left', good: 'transform', pain: 'Layout on every frame', cost: (n) => [1.5 + noise(n) * 1.5, 6 + noise(n + 0.3) * 8, 3.5 + noise(n + 0.6) * 7] },
  { name: 'Lift the card on hover', chip: 'Card', glyph: 'cards', stage: 'hover', color: '#0a84ff', bad: 'box-shadow', good: 'opacity', pain: 'Repaint on every frame', cost: (n) => [1 + noise(n) * 1.2, 0, 9 + noise(n + 0.8) * 16] },
].map((data, i) => {
  const el = document.createElement('article');
  el.className = 'sheet';
  el.style.setProperty('--c', data.color);
  el.innerHTML = `<div class="chips"><span class="chip">${icon(data.glyph)}${data.chip}</span><span class="chip num prop"></span></div><div class="stage ${data.stage}" aria-hidden="true"><i></i></div>
    <h2 class="name heading">${data.name}</h2><div class="sign"></div><div class="status"></div>
    <canvas class="chart" aria-hidden="true"></canvas><span class="figure num" style="left:11px"></span><button class="act"></button>`;
  box.inner.append(el);
  const q = (s) => el.querySelector(s);
  const a = { ...data, i, el, fixed: false, ok: spring(0), head: COLS + i * 0.4, next: 0, n: 0, at: 0, fps: 60,
    frames: Array.from({ length: COLS + 2 }, (_, n) => data.cost(n + i * 90)), prop: q('.prop'), status: q('.status'), chart: q('.chart'), fig: q('.figure'), act: q('.act'), toy: q('.stage i') };
  a.text = label(a.status);
  a.sign = glyphs(q('.sign'), ['warning', 'lightning']);
  a.button = pill(a.act, { fix: ['magic-wand', `Use ${data.good}`], undo: ['arrow-counter-clockwise', 'Undo'] });
  a.puck = box.puck(q('.chip'), data.glyph);
  feel(a.act, () => { a.fixed = !a.fixed; });
  a.chart.onpointermove = (e) => { const r = a.chart.getBoundingClientRect(); hover = { a, x: ((e.clientX - r.left) / r.width) * W }; };
  a.chart.onpointerleave = () => { hover = null; };
  return a;
});

function draw(a, picked) {
  const g = sharp(a.chart, W, H), last = Math.floor(a.head), slide = a.head - last;
  for (let n = Math.max(0, last - COLS); n <= last; n++) {
    const x = W - PITCH - (last - n + slide) * PITCH + PITCH + 1.5, f = a.frames[n];
    const edge = clamp(x / 24) * (n === last ? slide : 1), dim = a === hover?.a && n !== picked ? lerp(1, 0.35, tipShow.x) : 1;
    const tall = total(f) / UNIT;
    for (let k = 0; k < 5; k++) {
      const on = clamp(tall - k), over = k > 2;
      if (over && on < 0.05) continue;
      g.fillStyle = over ? pick(RED, '#ff6369', edge * dim * on) : pick(a.color, a.color, edge * dim * lerp(0.13, 1, on));
      g.beginPath(); g.roundRect(x, H - 4.5 - k * PITCH, 4.5, 4.5, 1.2); g.fill();
    }
  }
}

function tick(dt) {
  const quick = still() ? 1000 : 1;
  clock += dt;
  let picked = null;
  for (const a of anims) {
    if (hover?.a !== a) a.head += dt * SPEED; // hold still while someone is reading
    while (a.frames.length < a.head + 2) {
      const n = a.frames.length;
      a.frames.push(a.fixed ? [1 + noise(n) * 1.2, 0, 0.4 + noise(n + 0.6) * 0.5] : a.cost(n + a.i * 90));
    }
    const last = Math.floor(a.head), recent = a.frames.slice(last - 9, last + 1);
    a.fps = Math.round(60 / (1 + recent.reduce((n, f) => n + late(f), 0) / recent.length));
    stepSpring(a.ok, +a.fixed, 16 * quick, dt);
    if (hover?.a === a) picked = clamp(Math.round(last + (hover.x - W + 1) / PITCH + a.head - last), last - COLS + 3, last);
    draw(a, picked);

    a.prop.textContent = a.fixed ? a.good : a.bad;
    a.prop.style.color = `color-mix(in oklab, var(--mid), color-mix(in oklab, #1b7a4b, #5fdc9e var(--mix)) ${a.ok.x * 100}%)`;
    a.prop.style.background = `color-mix(in oklab, color-mix(in oklab, var(--ink) 5.5%, var(--card)), color-mix(in oklab, #30a46c 15%, var(--card)) ${a.ok.x * 100}%)`;
    a.text.set(a.fixed ? 'Runs on the GPU' : a.pain);
    a.text.tick(dt, quick);
    a.sign(a.fixed ? 'lightning' : 'warning', quick, dt);
    shine(a.status, clock + a.i * 0.55, 1 - a.ok.x);
    a.fig.textContent = `${a.fps} fps`;
    a.act.ariaLabel = `${a.button(a.fixed ? 'undo' : 'fix', quick, dt)}, ${a.name}`;
    a.puck.set(a.fps < 58 ? RED : '#30a46c', a.fps / 60);

    // The preview only moves when a frame lands, so you can see the drops.
    if (clock >= a.next) {
      a.n += 1;
      a.next = clock + (a.fixed ? 1 : 3 + Math.floor(noise(a.n + a.i) * 6)) / 60 - 0.004;
      const u = 1 - Math.abs(((clock + a.i * 0.5) % 2) - 1), e = u * u * u * (10 + u * (6 * u - 15));
      a.at = still() ? 1 : e;
    }
    if (a.stage === 'drawer') a.toy.style.transform = `translateX(${lerp(-28, 3, a.at)}px)`;
    else {
      a.toy.style.transform = `translateY(${a.at * -2}px)`;
      a.toy.style.boxShadow = `0 ${1 + a.at * 5}px ${2 + a.at * 9}px rgb(0 0 0 / ${0.12 + a.at * 0.16})`;
    }
  }

  const bad = anims.filter((a) => a.fps < 58).length, fps = Math.min(...anims.map((a) => a.fps));
  box.tick(dt, quick, { say: bad ? 'Dropping frames' : 'Running smoothly', count: `${fps} fps`, part: fps / 60, color: RED, done: !bad });

  stepSpring(tipShow, +!!hover, 26 * quick, dt);
  if (hover) {
    if (tipShow.x < 0.05) { tipX.x = hover.x; tipX.v = 0; }
    hover.a.frames[picked].forEach((v, k) => { parts[k].textContent = `${v.toFixed(1)} ms`; });
    tip.dataset.y = 35 + hover.a.el.offsetTop + 88 - 74;
    stepSpring(tipX, hover.x, 30 * quick, dt);
  }
  show(tip, tipShow.x, 3);
  tip.style.transform = `translate(${clamp(tipX.x - 46, 4, 166)}px, ${tip.dataset.y ?? 0}px) scale(${lerp(0.96, 1, tipShow.x)})`;
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ ...box.state, fps: anims.map((a) => a.fps), fixed: anims.map((a) => a.fixed), tip: tipShow.x, parts: parts.map((p) => p.textContent) }));
