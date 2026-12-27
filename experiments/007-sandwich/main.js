import { stepSpring, clamp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { face } from '../../lib/face.js';
import { label } from '../../lib/label.js';

const FLOOR = 279, HALF = 130;
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });
let drag = null, clock = 0;

// Fillings are outlines: x runs -1 to 1 across, and edge(x) gives the top and bottom.
const LAYERS = [
  ['Bread', 54],
  ['Lettuce', 17, '#5bb974', 1.04, (x) => [-8 + Math.sin(x * 17) * 1.5, 7 + Math.sin(x * 23) * 5]],
  ['Ham', 17, '#f49ab8', 0.95, (x) => [-9 + Math.cos(x * 9) * 1.5, 7 + Math.cos(x * 13) * 3]],
  ['Cheese', 16, '#ffc53d', 1, (x) => [-7, 7 + 15 * Math.max(0, 1 - Math.abs(x + 0.52) * 3.4) + 10 * Math.max(0, 1 - Math.abs(x - 0.45) * 4.5)]],
  ['Bread', 54],
];
const layers = LAYERS.map(([name, h, color, wide, edge]) => {
  const bread = !edge, el = document.createElement('div');
  el.className = 'layer';
  el.style.height = `${h}px`;
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.innerHTML = bread
    ? `<svg viewBox="0 0 260 ${h}"><rect x="6" y="1" width="248" height="${h - 2}" rx="20" fill="#d8944a"/><rect x="13" y="8" width="234" height="${h - 16}" rx="13" fill="#fbe0b0"/><g transform="translate(106 3) scale(.92)"></g></svg>`
    : `<svg viewBox="${-HALF} ${-h / 2} 260 ${h}"><path fill="${color}" stroke="${color}" stroke-width="5" stroke-linejoin="round"/></svg>`;
  $('stack').append(el);
  const layer = { el, name, h, bread, wide, edge, path: el.querySelector('path'), x: spring(0), y: spring(0), bend: spring(0), mood: spring(0.8), look: spring(0), grab: 0 };
  if (bread) layer.face = face(el.querySelector('g'), '#5c3305');
  el.onpointerdown = (e) => {
    if (e.button || drag) return;
    el.setPointerCapture(e.pointerId);
    const box = $('stack').getBoundingClientRect(), scale = box.width / 400;
    layer.grab = clamp((e.clientX - box.left) / scale - 200 - layer.x.x, -HALF, HALF) / HALF;
    drag = { layer, id: e.pointerId, scale, x: e.clientX, y: e.clientY, fromX: layer.x.x, fromY: layer.y.x, toX: layer.x.x, toY: layer.y.x };
  };
  el.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || drag.layer !== layer) return;
    drag.toX = drag.fromX + (e.clientX - drag.x) / drag.scale;
    drag.toY = drag.fromY + (e.clientY - drag.y) / drag.scale;
    // Take the slot whose resting place is closest.
    const others = order.filter((l) => l !== layer);
    let best = 0, gap = Infinity;
    for (let n = 0; n <= others.length; n++) {
      const y = FLOOR - others.slice(n).reduce((s, l) => s + l.h, 0) - layer.h / 2, d = Math.abs(y - drag.toY);
      if (d < gap) { gap = d; best = n; }
    }
    others.splice(best, 0, layer);
    order = others;
  };
  el.onpointerup = el.onpointercancel = (e) => { if (drag?.id === e.pointerId) drag = null; };
  el.onkeydown = (e) => {
    const d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const to = order.indexOf(layer) + d;
    if (to < 0 || to >= order.length) return;
    order = order.filter((l) => l !== layer);
    order.splice(to, 0, layer);
  };
  return layer;
});
let order = [...layers]; // top to bottom
function resting() {
  const at = new Map();
  let y = FLOOR;
  for (const l of [...order].reverse()) { at.set(l, y - l.h / 2); y -= l.h; }
  return at;
}
for (const [l, y] of resting()) l.y.x = y;

const VERDICT = { Yes: [[214, 243, 220], [29, 91, 52]], Technically: [[255, 236, 184], [107, 68, 0]], No: [[228, 228, 228], [90, 90, 90]] };
const tint = VERDICT.Yes.map((c) => c.map(spring));
const name = label($('name')), verdict = label($('verdict'));

function judge() {
  const [a, b] = order.flatMap((l, i) => (l.bread ? [i] : [])), end = order.length - 1;
  if (a === 0 && b === end) return ['Sandwich', 'Yes'];
  if (b - a === 1) return a === 0 ? ['Salad with a hat', 'No'] : b === end ? ['Fancy toast', 'No'] : ['Bread sandwich', 'Technically'];
  if (b === end) return ['Open sandwich', 'Technically'];
  if (a === 0) return ['Messy hands', 'Technically'];
  return ['Inside out', 'No'];
}

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1, floppy = reduced.matches ? 0 : 1;
  clock += dt;
  const at = resting(), breads = order.filter((l) => l.bread);
  for (const l of layers) {
    const held = drag?.layer === l, place = order.indexOf(l);
    stepSpring(l.x, held ? drag.toX : 0, held ? 60 : 20 * quick, dt);
    stepSpring(l.y, held ? drag.toY : at.get(l), held ? 60 : 20 * quick, dt);
    l.el.style.zIndex = held ? 9 : order.length - place; // cheese drips over whatever is below it
    l.el.style.transform = `translate(${l.x.x}px, ${l.y.x - l.h / 2}px)`;
    l.el.setAttribute('aria-label', `${l.name}, layer ${place + 1} of ${order.length} from the top. Use the arrow keys to move it.`);
    if (l.bread) {
      const other = breads.find((b) => b !== l), outside = place === 0 || place === order.length - 1;
      stepSpring(l.mood, held ? 0.1 : outside ? 0.8 : -0.9, 14 * quick, dt);
      stepSpring(l.look, clamp((other.y.x - l.y.x) / 40, -1, 1) * 2.5, 16 * quick, dt);
      const blink = floppy && (clock + layers.indexOf(l) * 0.8) % 3.7 > 3.57 ? 1 : 0;
      l.face.draw({ mood: l.mood.x, eye: held ? 1.25 : 1, closed: blink, y: l.look.x - 1, x: clamp((other.x.x - l.x.x) / 40, -3, 3) });
      continue;
    }
    // Soft layers hang from the point you hold and trail behind the movement.
    stepSpring(l.bend, floppy * (held ? clamp(15 - l.y.v * 0.035, -16, 34) : 0), 20 * quick, dt);
    const upper = [], lower = [];
    for (let i = 0; i <= 48; i++) {
      const x = i / 24 - 1, sag = l.bend.x * (x - l.grab) ** 2 * (1 - Math.abs(l.grab) * 0.45), [t, b] = l.edge(x), px = x * (HALF - 9) * l.wide;
      upper.push(`${px.toFixed(2)} ${(t + 1 + sag).toFixed(2)}`);
      lower.unshift(`${px.toFixed(2)} ${(b - 1 + sag).toFixed(2)}`);
    }
    l.path.setAttribute('d', `M${upper.join('L')}L${lower.join('L')}Z`);
  }
  const [title, answer] = judge();
  name.set(title); name.tick(dt, quick);
  verdict.set(answer); verdict.tick(dt, quick);
  tint.forEach((c, i) => c.forEach((s, k) => stepSpring(s, VERDICT[answer][i][k], 22 * quick, dt)));
  const rgb = (c) => `rgb(${c.map((s) => Math.round(clamp(s.x, 0, 255))).join(' ')})`;
  $('verdict').style.background = rgb(tint[0]);
  $('verdict').style.color = rgb(tint[1]);
}
run(tick, () => { const at = resting(); return { order: order.map((l) => l.name), title: name.text, verdict: verdict.text, y: order.map((l) => l.y.x), rest: order.map((l) => at.get(l)) }; });
