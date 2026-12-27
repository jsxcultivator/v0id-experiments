import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { tickTheme, pick, sharp } from '../../lib/theme.js';

const W = 332, H = 132, PITCH = 8, BAR = 5, LEFT = 52, SHOWN = Math.ceil((W - LEFT) / PITCH) + 1;
const BUDGET = 1000 / 60, SCALE = (H - 8) / 30, SPEED = 15; // pixels per ms, frames drawn per second
const PARTS = [['Script', '#f0b100', '#ffca16'], ['Layout', '#8e5cf0', '#9d78ff'], ['Paint', '#12a594', '#1fc7b0']];
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });
const noise = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// `left` makes the browser lay out and paint every frame. `transform` skips both.
const cost = (n, mode) => mode === 'left'
  ? [1.6 + noise(n) * 1.8, 6.4 + noise(n + 0.3) * 6.6, 4.2 + noise(n + 0.6) * 5.6]
  : [1.1 + noise(n) * 1.2, 0, 0.5 + noise(n + 0.6) * 0.6];
const total = (f) => f[0] + f[1] + f[2], missed = (f) => Math.ceil(total(f) / BUDGET) - 1;

let mode = 'left', head = SHOWN, clock = 0, hover = null, pointer = { x: 0, y: 0 };
const frames = Array.from({ length: SHOWN + 1 }, (_, n) => cost(n, mode));
const thumb = spring(0), tip = spring(0), tipX = spring(0), smooth = spring(0);
const drawer = { at: 0, next: 0, n: 0 };

const buttons = [...$('mode').querySelectorAll('button')];
buttons.forEach((b, i) => { b.onclick = () => { mode = i ? 'transform' : 'left'; }; });
$('tip').innerHTML = PARTS.map(([name, c]) => `<div style="--c:${c}"><i></i>${name}<span class="num"></span></div>`).join('');
const values = [...$('tip').querySelectorAll('.num')];
$('chart').onpointermove = (e) => {
  const r = $('chart').getBoundingClientRect();
  pointer = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  hover = true;
};
$('chart').onpointerleave = () => { hover = null; };

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  clock += dt;
  tickTheme(dt, quick);
  if (!hover) head += dt * SPEED; // hold still while someone is reading
  while (frames.length < head + 1) frames.push(cost(frames.length, mode));
  const last = Math.floor(head), recent = frames.slice(last - 11, last + 1);
  const fps = Math.round(60 / (1 + recent.reduce((n, f) => n + missed(f), 0) / recent.length));
  const visible = frames.slice(Math.max(0, last - SHOWN + 2), last + 1), dropped = visible.reduce((n, f) => n + missed(f), 0);
  stepSpring(smooth, +(fps >= 55), 12 * quick, dt);
  $('fps').textContent = `${fps} fps`;
  $('dropped').textContent = `${dropped} frames`;
  $('fps').style.color = `color-mix(in oklab, ${pick('#d93d42', '#ff6369')}, ${pick('#1f8a57', '#3dd68c')} ${smooth.x * 100}%)`;
  $('tile').style.background = `color-mix(in oklab, ${pick('#ffe5e5', '#3b1719')}, ${pick('#ddf3e4', '#132d21')} ${smooth.x * 100}%)`;
  $('tile').style.color = `color-mix(in oklab, #e5484d, #30a46c ${smooth.x * 100}%)`;

  // Bars slide left and the newest one grows in on the right.
  const g = sharp($('chart'), W, H), slide = head - last;
  let picked = null;
  if (hover) picked = clamp(Math.round(last + (pointer.x - W + BAR / 2) / PITCH + slide), last - SHOWN + 2, last);
  const line = H - BUDGET * SCALE;
  for (let n = Math.max(0, last - SHOWN); n <= last; n++) {
    const x = W - BAR - (last - n + slide) * PITCH + PITCH, f = frames[n], grow = n === last ? slide : 1;
    const edge = clamp((x - LEFT) / 22), fade = lerp(1, n === picked ? 1 : 0.28, tip.x) * edge;
    let y = H;
    PARTS.forEach(([, light, dark], i) => {
      const h = f[i] * SCALE * grow;
      if (h < 0.3) return;
      y -= h;
      g.fillStyle = pick(light, dark, fade);
      g.beginPath(); g.roundRect(x, y, BAR, Math.max(0.6, h - 1), 1.3); g.fill();
    });
    if (missed(f) && grow === 1) {
      g.fillStyle = pick('#e5484d', '#ff6369', fade);
      g.beginPath(); g.arc(x + BAR / 2, y - 5, 1.5, 0, 7); g.fill();
    }
  }
  g.strokeStyle = pick('#1f1f1f', '#f1f1f2', 0.42);
  g.lineWidth = 1;
  g.setLineDash([3, 3]);
  g.beginPath(); g.moveTo(LEFT, line); g.lineTo(W, line); g.stroke();
  g.setLineDash([]);
  g.fillStyle = pick('#6b6b6b', '#a2a2a8');
  g.font = '400 10.5px "Geist Mono"';
  g.fillText('16.7 ms', 2, line + 3.5);

  stepSpring(tip, +!!hover, 26 * quick, dt);
  if (hover) {
    if (tip.x < 0.05) { tipX.x = pointer.x; tipX.v = 0; }
    frames[picked].forEach((v, i) => { values[i].textContent = `${v.toFixed(1)} ms`; });
  }
  stepSpring(tipX, pointer.x, 30 * quick, dt);
  const flip = tipX.x + 14 + 132 > 338;
  $('tip').style.opacity = tip.x;
  $('tip').style.transform = `translate(${14 + clamp(flip ? tipX.x - 146 : tipX.x + 14, 0, 200)}px, 64px) scale(${lerp(0.96, 1, tip.x)})`;

  // The drawer only moves when a frame lands, so you can see the drops.
  if (clock >= drawer.next) {
    drawer.n += 1;
    const janky = mode === 'left' ? 2 + Math.floor(noise(drawer.n) * 4) : 1;
    drawer.next = clock + janky / 60 - 0.004;
    const t = (clock % 2.4) / 1.2, u = t < 1 ? t : 2 - t, e = u < 0.5 ? 8 * u ** 4 : 1 - (-2 * u + 2) ** 4 / 2;
    drawer.at = reduced.matches ? 0 : e * 228;
  }
  $('drawer').style.transform = `translateX(${drawer.at}px)`;
  stepSpring(thumb, +(mode === 'transform'), 20 * quick, dt);
  $('thumb').style.transform = `translateX(${thumb.x * 84}px)`;
  buttons.forEach((b, i) => { b.ariaPressed = (mode === 'transform') === !!i; b.style.opacity = lerp(0.55, 1, i ? thumb.x : 1 - thumb.x); });
}
await document.fonts.load('400 11px "Geist Mono"');
run(tick, () => ({ mode, fps: parseInt($('fps').textContent), dropped: parseInt($('dropped').textContent), head, tip: tip.x, parts: values.map((v) => v.textContent) }));
