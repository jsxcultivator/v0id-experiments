import { stepSpring, clamp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { tray, feel, spring, still, show } from '../../lib/tray.js';

// Every size in the site is cut from one photo. Positions are fractions of that photo.
const ASPECT = 1.9, ZOOM = 1.3, START = { x: 0.57, y: 0.36 };
const crops = [
  { name: 'Banner', ratio: '5:2', w: 169, h: 67.6, x: 11, y: 11 },
  { name: 'Thumbnail', ratio: '16:9', w: 101.8, h: 57.2, x: 11, y: 100.6 },
  { name: 'Square', ratio: '1:1', w: 57.2, h: 57.2, x: 122.8, y: 100.6 },
  { name: 'Story', ratio: '9:16', w: 82, h: 146.8, x: 190, y: 11 },
].map((c, i) => {
  const a = c.w / c.h;
  return { ...c, fw: Math.min(1, a / ASPECT) / ZOOM, fh: Math.min(1, ASPECT / a) / ZOOM, own: null, pace: [15, 13, 11.5, 10][i], back: spring(0) };
});
const point = { ...START };
let drag = null;
const fit = (c, p) => ({ x: clamp(p.x, c.fw / 2, 1 - c.fw / 2), y: clamp(p.y, c.fh / 2, 1 - c.fh / 2) });
const aim = (c) => fit(c, c.own ?? point);
const custom = () => crops.filter((c) => c.own).length;
const put = (p) => { point.x = clamp(p.x); point.y = clamp(p.y); };

const box = tray(document.getElementById('tray'), [
  { icon: 'cursor-click', text: 'Center point', run: () => put({ x: 0.5, y: 0.5 }), off: () => point.x === 0.5 && point.y === 0.5 },
  { icon: 'arrow-counter-clockwise', text: 'Reset all crops', run: () => crops.forEach((c) => { c.own = null; }), off: () => !custom() },
]);
box.inner.innerHTML = `<article class="sheet source"><button id="photo"><img src="./photo.webp" alt="" draggable="false"><span id="frame"><b class="num"></b></span><i id="point"></i></button></article>
  <article class="sheet sizes">${crops.map((c) => `<div class="crop" style="left:${c.x}px;top:${c.y}px;width:${c.w}px"><button class="view" style="height:${c.h}px" aria-label="${c.name} crop"><img src="./photo.webp" alt="" draggable="false" style="width:${c.w / c.fw}px;height:${c.h / c.fh}px"></button><span>${c.name}</span><button class="undo" aria-label="Reset ${c.name} crop">${icon('arrow-counter-clockwise')}</button></div>`).join('')}</article>`;
const q = (s) => box.inner.querySelector(s), photo = q('#photo'), dot = q('#point'), frame = q('#frame'), tag = q('#frame b');

const px = spring(point.x), py = spring(point.y), held = spring(0), lit = spring(0);
const edge = { x: spring(0), y: spring(0), w: spring(0), h: spring(0) };
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const where = (e, el) => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
const release = (e) => { if (drag?.id === e.pointerId) drag = null; };

feel(photo, () => {});
photo.addEventListener('pointerdown', (e) => {
  if (e.button || drag) return;
  const at = where(e, photo), near = Math.hypot((at.x - point.x) * 276, (at.y - point.y) * 145) < 16;
  drag = { id: e.pointerId, before: { ...point }, off: near ? { x: at.x - point.x, y: at.y - point.y } : { x: 0, y: 0 } };
  photo.setPointerCapture(e.pointerId);
  if (!near) put(at);
});
photo.addEventListener('pointermove', (e) => {
  if (drag?.id !== e.pointerId || drag.c) return;
  const at = where(e, photo);
  put({ x: at.x - drag.off.x, y: at.y - drag.off.y });
});
photo.addEventListener('pointerup', release);
photo.addEventListener('pointercancel', release);
photo.onkeydown = (e) => {
  const d = arrows[e.key];
  if (!d) return;
  e.preventDefault();
  put({ x: point.x + d[0] * 0.02, y: point.y + d[1] * 0.02 });
};

box.inner.querySelectorAll('.crop').forEach((el, i) => {
  const c = crops[i], at = aim(c);
  Object.assign(c, { el, view: el.querySelector('.view'), img: el.querySelector('img'), undo: el.querySelector('.undo'), sx: spring(at.x), sy: spring(at.y) });
  c.view.addEventListener('pointerenter', (e) => { c.over = e.pointerType === 'mouse'; });
  c.view.addEventListener('pointerleave', () => { c.over = false; });
  feel(c.undo, () => { c.own = null; });
  // Dragging inside a preview pans that crop alone. It stops following the point until it's reset.
  c.view.addEventListener('pointerdown', (e) => {
    if (e.button || drag) return;
    drag = { id: e.pointerId, c, before: c.own, from: aim(c), at: where(e, c.view), moved: false };
    c.view.setPointerCapture(e.pointerId);
  });
  c.view.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId || drag.c !== c) return;
    const now = where(e, c.view), dx = now.x - drag.at.x, dy = now.y - drag.at.y;
    drag.moved ||= Math.hypot(dx * c.w, dy * c.h) > 2;
    if (drag.moved) c.own = fit(c, { x: drag.from.x - dx * c.fw, y: drag.from.y - dy * c.fh });
  });
  c.view.addEventListener('pointerup', release);
  c.view.addEventListener('pointercancel', release);
  c.view.onkeydown = (e) => {
    const d = arrows[e.key], now = aim(c);
    if (!d) return;
    e.preventDefault();
    c.own = fit(c, { x: now.x + d[0] * 0.02, y: now.y + d[1] * 0.02 });
  };
});
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !drag) return;
  if (drag.c) drag.c.own = drag.before; else put(drag.before);
  drag = null;
});
const puckA = box.puck(photo, 'cursor-click'), puckB = box.puck(q('.crop'), 'cards');

let last = null;
function tick(dt) {
  const quick = still() ? 1000 : 1, moving = drag && !drag.c;
  stepSpring(px, point.x, (moving ? 60 : 18) * quick, dt);
  stepSpring(py, point.y, (moving ? 60 : 18) * quick, dt);
  stepSpring(held, +!!moving, 26 * quick, dt);
  dot.style.left = `${px.x * 100}%`;
  dot.style.top = `${py.x * 100}%`;
  dot.style.transform = `translate(-50%, -50%) scale(${1 + held.x * 0.18})`;

  for (const c of crops) {
    const to = aim(c), pace = (drag?.c === c ? 70 : c.pace) * quick;
    stepSpring(c.sx, to.x, pace, dt);
    stepSpring(c.sy, to.y, pace, dt);
    c.img.style.transform = `translate(${-(c.sx.x - c.fw / 2) * (c.w / c.fw)}px, ${-(c.sy.x - c.fh / 2) * (c.h / c.fh)}px)`;
    stepSpring(c.back, +!!c.own, 26 * quick, dt);
    c.el.style.setProperty('--own', c.back.x);
    show(c.undo, c.back.x, 2);
    c.undo.inert = !c.own;
  }

  // The preview in use is outlined on the photo, so you can see what it leaves out.
  const now = drag ? drag.c : crops.find((c) => c.over) ?? crops.find((c) => c.view.matches(':focus-visible'));
  if (now) {
    const goal = { x: now.sx.x - now.fw / 2, y: now.sy.x - now.fh / 2, w: now.fw, h: now.fh };
    for (const k in edge) {
      if (lit.x < 0.02 || last === now && Math.abs(edge[k].x - goal[k]) < 0.004) Object.assign(edge[k], { x: goal[k], v: 0 });
      else stepSpring(edge[k], goal[k], 24 * quick, dt);
    }
    if (tag.textContent !== now.ratio) tag.textContent = now.ratio;
  }
  last = now;
  stepSpring(lit, +!!now, 20 * quick, dt);
  show(frame, lit.x, 0);
  for (const [k, prop] of [['x', 'left'], ['y', 'top'], ['w', 'width'], ['h', 'height']]) frame.style[prop] = `${edge[k].x * 100}%`;
  dot.style.opacity = 1 - lit.x * 0.55;

  const across = Math.round(point.x * 100), down = Math.round(point.y * 100), following = crops.length - custom();
  photo.ariaLabel = `Focal point, ${across}% across, ${down}% down. Use the arrow keys to move it`;
  puckA.set('#0a84ff', 1);
  puckB.set('#0a84ff', following / crops.length);
  box.tick(dt, quick, { say: 'Focal point', count: `${across}% ${down}%`, part: following / crops.length, color: '#0a84ff', done: false });
}
await Promise.all([document.fonts.load('500 13px Allo'), ...[...document.images].map((i) => i.decode())]);
run(tick, () => ({ ...box.state, point: { ...point }, custom: crops.filter((c) => c.own).map((c) => c.name), framed: last?.name ?? null,
  crops: crops.map((c) => ({ name: c.name, x: c.sx.x, y: c.sy.x, fw: c.fw, fh: c.fh })) }));
