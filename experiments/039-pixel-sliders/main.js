import { run } from '../../lib/run.js';
import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { rng, canvas, fit, still, inside } from '../../lib/stage.js';

// Every bar is 88 x 14 square cells. The handle is 14 x 14 of them.
const C = 8, COLS = 88, ROWS = 14, KNOB = 14, W = COLS * C, SPAN = W - KNOB * C;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const bayer = (c, r) => BAYER[(r & 3) * 4 + (c & 3)];
const R = rng(7), noise = Array.from({ length: COLS * ROWS }, R);

// Each paint(c, r, s) returns a colour. s has the value, the handle's edges in cells, and a clock.
const bars = {
  speed: {
    label: 'Speed', value: 1, min: 0.5, max: 2, step: 0.25, text: (v) => `${v}\u00d7`, say: (v) => `${v} times`,
    ground: '#B9CCFF', knob: '#1B1FE0', on: '#fff', ink: '#0B0B45', sleeve: '#1B1FE0', sleeveInk: '#fff',
    lanes: Array.from({ length: ROWS }, (_, r) => ({ rate: 0.8 + ((r * 5) % 14) / 9, at: r * 8.3, hot: r === 2 || r === 7 || r === 11 })),
    // Streaks are thrown back from the handle. Faster playback makes them longer and quicker.
    paint(c, r, s) {
      if (c >= s.edge) { // a few cells pushed ahead of the handle
        const d = c - s.edge - KNOB + 1, reach = 1.5 + 13 * s.v * s.v;
        return d < reach && ((noise[(r * 7 + Math.floor(s.t * 9)) % 400] < (1 - d / reach) * 0.5)) ? (d < 4 ? '#1B1FE0' : '#7F9BFF') : this.ground;
      }
      const lane = this.lanes[r], gap = 21 + (r % 3) * 4, length = lerp(2.5, 19, s.v);
      const x = (((s.edge - c + 400 - s.flow * lane.rate - lane.at) % gap) + gap) % gap;
      if (x < length) return lane.hot ? (x < 3 ? '#fff' : '#FFE92E') : x < 2.5 ? '#fff' : x > length * 0.62 ? '#5B78FF' : '#B9CCFF';
      return '#1414A8';
    },
  },
  volume: {
    label: 'Volume', value: 60, min: 0, max: 100, step: 1, text: (v) => (v ? `${v}` : 'Mute'), say: (v) => (v ? `${v} percent` : 'Muted'),
    ground: '#FFC2DA', knob: '#FF4A1C', on: '#fff', ink: '#3E0618', sleeve: '#3E0618', sleeveInk: '#fff',
    // A waveform that leaves the handle and runs left. Its height is the volume.
    paint(c, r, s) {
      if (c >= s.edge) return this.ground;
      const n = Math.floor(s.edge - c + 1000 - s.t * 20); if (((n % 3) + 3) % 3 === 2) return '#3E0618';
      const k = Math.floor(n / 3), beat = 0.5 + 0.5 * Math.sin(k * 1.23), slow = 0.5 + 0.5 * Math.sin(k * 0.28 + 1), kick = ((k % 6) + 6) % 6 === 0 ? 0.3 : 0;
      const h = Math.max(s.v > 0.004 ? 0.55 : 0, (0.08 + beat * 0.62 * slow + noise[((k % 400) + 400) % 400] * 0.5 + kick) * s.v * 9.4);
      const d = Math.abs(r - 6.5);
      if (d < 0.6 && s.v <= 0.004) return '#7A1A35';
      if (d > h) return '#3E0618';
      return d > 4.9 ? '#FF4A1C' : d > 2.9 ? '#FF9FC4' : '#FFF1E2';
    },
  },
  brightness: {
    label: 'Brightness', value: 35, min: 0, max: 100, step: 1, text: (v) => `${v}`, say: (v) => `${v} percent`,
    ground: '#23124A', knob: '#FFB300', on: '#23124A', ink: '#fff', sleeve: '#FFB300', sleeveInk: '#23124A',
    // Ordered dither of a glow around the handle, with slow rings moving outward.
    shades: ['#23124A', '#4A22A8', '#B03FD0', '#FF7A3D', '#FFB300', '#FFE27A', '#FFF8DC'],
    paint(c, r, s) {
      const mid = s.edge + KNOB / 2, dx = Math.max(0, Math.abs(c + 0.5 - mid) - 6.5), d = Math.hypot(dx, (r - 6.5) * 1.25);
      const reach = 5 + 102 * s.v ** 1.35;
      const light = clamp(1.12 * s.v ** 0.55 * (1 - d / reach) + 0.055 * Math.sin(d * 0.45 - s.t * 3.4) * (s.v > 0.02 ? 1 : 0));
      const l = light * 6; return this.shades[Math.min(6, Math.floor(l + bayer(c, r)))];
    },
  },
};

for (const [id, b] of Object.entries(bars)) {
  const el = b.el = document.getElementById(id);
  el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="label right" aria-hidden="true">${b.label}</div><div class="label left" aria-hidden="true">${b.label}</div><button class="knob" role="slider" aria-label="${b.label}" aria-valuemin="${b.min}" aria-valuemax="${b.max}"></button>`;
  b.g = canvas(el.querySelector('canvas'), W, ROWS * C, 3);
  b.knobEl = el.querySelector('.knob'); b.right = el.querySelector('.right'); b.left = el.querySelector('.left');
  b.right.style.color = b.ink; b.left.style.color = b.sleeveInk;
  b.knobEl.style.background = b.knob; b.knobEl.style.color = b.on;
  b.first = b.value; b.x = { x: frac(b, b.value), v: 0 }; b.side = { x: 0, v: 0 }; b.flow = 0; b.t = 0; b.want = null;
  b.wide = Math.ceil((b.right.offsetWidth + 24) / C); // label width in whole cells
  b.right.style.right = `${2 * C + 12}px`; b.left.style.left = `${2 * C + 12}px`;
  const set = (v) => { b.value = clamp(Math.round(v / b.step) * b.step, b.min, b.max); b.want = null; };
  const drag = (e) => {
    const f = clamp((inside(el, e).x * W - KNOB * C / 2 - b.grab) / SPAN), raw = b.min + f * (b.max - b.min);
    b.value = clamp(Math.round(raw / b.step) * b.step, b.min, b.max); b.want = f;
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    el.setPointerCapture(e.pointerId); b.held = true; b.before = b.value;
    const off = inside(el, e).x * W - (b.x.x * SPAN + KNOB * C / 2);
    b.grab = Math.abs(off) <= KNOB * C / 2 ? off : 0; drag(e); b.knobEl.focus({ focusVisible: false }); e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => { if (b.held) drag(e); });
  const end = () => { b.held = false; b.want = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { b.value = b.before; end(); });
  el.addEventListener('dblclick', () => set(b.first));
  b.knobEl.addEventListener('keydown', (e) => {
    const big = b.step === 1 ? 10 : b.step, by = { ArrowRight: b.step, ArrowUp: b.step, ArrowLeft: -b.step, ArrowDown: -b.step, PageUp: big, PageDown: -big }[e.key];
    if (e.key === 'Escape' && b.held) { b.value = b.before; end(); } else if (e.key === 'Home') set(b.min); else if (e.key === 'End') set(b.max); else if (by) set(b.value + by); else return;
    e.preventDefault();
  });
}
function frac(b, v) { return (v - b.min) / (b.max - b.min); }

function draw(b) {
  const { g } = b, edge = (b.x.x * SPAN) / C, s = { v: clamp(b.x.x), edge, t: b.t, flow: b.flow };
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    let colour = b.paint(c, r, s);
    // The label sits in a sleeve cut out of the pattern. It opens and closes cell by cell.
    const mid = r > 3 && r < 10;
    if (mid && c >= 2 && c < b.wide + 2 && noise[c * ROWS + r] < b.side.x) colour = b.sleeve;
    if (mid && c >= COLS - b.wide - 2 && c < COLS - 2 && noise[c * ROWS + r] < 1 - b.side.x) colour = b.ground;
    g.fillStyle = colour; g.fillRect(c * C, r * C, C + 0.35, C + 0.35);
  }
}
function tick(dt) {
  for (const b of Object.values(bars)) {
    const f = frac(b, b.value), target = b.want === null ? f : lerp(b.want, f, b.step === 1 ? 0 : 0.8);
    if (still.matches) { b.x.x = target; b.x.v = 0; } else stepSpring(b.x, target, b.held ? 34 : 20, dt);
    if (!still.matches) { b.t += dt; b.flow += dt * lerp(7, 46, b.x.x ** 1.5); }
    const right = b.x.x * SPAN + KNOB * C > W - (b.wide + 0.5) * C;
    stepSpring(b.side, right ? 1 : 0, 22, still.matches ? 1 : dt);
    b.right.style.opacity = smooth(clamp(1 - b.side.x * 2)); b.left.style.opacity = smooth(clamp(b.side.x * 2 - 1));
    b.knobEl.style.transform = `translateX(${b.x.x * SPAN}px)`;
    const text = b.text(b.value); if (b.shown !== text) { b.knobEl.textContent = b.shown = text; b.knobEl.setAttribute('aria-valuenow', b.value); b.knobEl.setAttribute('aria-valuetext', b.say(b.value)); }
    draw(b);
  }
}
fit(document.querySelector('main'), 740);
run(tick, () => Object.fromEntries(Object.entries(bars).map(([k, b]) => [k, { value: b.value, x: b.x.x, held: !!b.held, labelLeft: b.side.x > 0.5 }])));
