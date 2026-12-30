import { stepSpring, clamp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { tray, feel, glyphs, pill, shine, spring, still, show } from '../../lib/tray.js';

// One bar is one delivery, a minute apart. The endpoint is made up, and so is its outage from 14:27 to 14:35.
const COUNT = 48, WIDE = 262, TALL = 44, STEP = WIDE / COUNT, TAKES = 0.62, GAP = 0.24;
const COLORS = { ok: 'color-mix(in oklab, var(--ink) 24%, var(--card))', failed: '#f59e0b', sending: '#0a84ff', replayed: '#30a46c' };
const EVENTS = ['invoice.paid', 'order.created', 'customer.updated', 'refund.issued', 'order.shipped'];
const noise = (n) => { const s = Math.sin(n * 91.7 + 13) * 43758.5453; return s - Math.floor(s); };
const fresh = () => Array.from({ length: COUNT }, (_, i) => {
  const code = i >= 27 && i <= 35 ? 503 : i === 14 ? 504 : 200;
  return { i, time: `14:${String(i).padStart(2, '0')}`, event: EVENTS[Math.floor(noise(i) * EVENTS.length)], ms: 90 + Math.round(noise(i + 70) ** 2 * 240),
    state: code === 200 ? 'ok' : 'failed', tries: code === 200 ? [200] : [code, code, code] };
});
let log = fresh(), focus = 14, range = null, hover = null, drag = null, queue = [], flying = [], wait = 0, batch = null;
const failed = (list = log) => list.filter((d) => d.state === 'failed');
const picked = () => (range ? log.slice(Math.min(...range), Math.max(...range) + 1) : log);
const busy = () => queue.length + flying.length > 0;
function replay(list) {
  if (busy() || !list.length) return;
  queue = [...list];
  batch = { all: list.map((d) => d.i), done: 0 };
  wait = 0;
}
function land(d) {
  // Everything recovered with the server except 14:31, which the server now reads and turns down.
  const code = d.i === 31 ? 422 : 200;
  d.tries[d.tries.length - 1] = code;
  d.state = code === 200 ? 'replayed' : 'failed';
  batch.done++;
  if (!busy()) focus = batch.all.find((i) => log[i].state === 'failed') ?? focus;
}

const box = tray(document.getElementById('tray'), [
  { icon: 'x', text: 'Clear selection', run: () => { range = null; }, off: () => !range },
  { icon: 'arrow-counter-clockwise', text: 'Reset sample', run: () => { log = fresh(); range = null; focus = 14; }, off: busy },
]);
box.inner.innerHTML = `<article class="sheet log"><h2 class="heading">acme.com/webhooks</h2>
    <button id="chart" role="slider" aria-label="Deliveries" aria-valuemin="1" aria-valuemax="${COUNT}"><svg viewBox="0 0 ${WIDE} 58" aria-hidden="true"><rect id="brush" y="-4" height="${TALL + 8}" rx="5"/>${'<rect class="bar" rx="1.5"/>'.repeat(COUNT)}<circle id="mark" r="2" cy="${TALL + 9}"/></svg></button>
    <p class="scope num"></p><button class="act" id="all"></button></article>
  <article class="sheet one"><div class="chips"><span class="chip" id="code"></span><span class="chip num" id="time"></span></div><button class="act" id="single"></button>
    <div class="name heading"></div><div class="sign"></div><div class="status"></div>
    <svg id="tries" viewBox="0 0 262 34" aria-hidden="true">${'<g><line/><circle class="halo" r="5.5"/><circle class="node" r="3"/><text y="29"></text></g>'.repeat(5)}</svg></article>`;
const q = (s) => box.inner.querySelector(s), all = (s) => [...box.inner.querySelectorAll(s)], chart = q('#chart');
const bars = all('.bar').map((el, i) => ({ el, h: spring(0), dim: spring(1), from: 'ok', to: log[i].state, t: spring(1) }));
bars.forEach(({ el }, i) => { el.setAttribute('x', i * STEP + 0.85); el.setAttribute('width', STEP - 1.7); });
const nodes = all('#tries g').map((el) => ({ el, on: spring(0) })), SPOTS = [6, 48, 112, 170, 222];
const name = label(q('.name')), status = label(q('.status')), sign = glyphs(q('.sign'), ['check', 'arrow-up', 'clock', 'warning', 'x']), left = spring(focus), right = spring(focus), brush = spring(0), mark = spring(focus), one = spring(1), live = spring(0);
const allPill = pill(q('#all'), { replay: ['arrow-clockwise', 'Replay failed'], stop: ['x', 'Stop'], none: ['check', 'None failed'], ...Object.fromEntries(Array.from({ length: COUNT }, (_, n) => [n + 1, ['arrow-clockwise', `Replay ${n + 1} failed`]])) });
const onePill = pill(q('#single'), { replay: ['arrow-clockwise', 'Replay'] });
feel(q('#all'), () => { if (busy()) { queue.forEach(() => batch.all.pop()); queue = []; } else replay(failed(picked())); });
feel(q('#single'), () => { const d = log[focus]; if (d.state === 'failed') replay([d]); });

const at = (e) => { const r = chart.getBoundingClientRect(); return clamp(Math.floor(((e.clientX - r.left) / r.width) * COUNT), 0, COUNT - 1); };
feel(chart, () => {});
chart.addEventListener('pointerdown', (e) => {
  if (e.button || drag || busy()) return;
  drag = { id: e.pointerId, from: at(e), before: { range, focus } };
  chart.setPointerCapture(e.pointerId);
  range = null;
  focus = drag.from;
});
chart.addEventListener('pointermove', (e) => {
  hover = e.pointerType === 'mouse' ? at(e) : null;
  if (drag?.id !== e.pointerId) return;
  const to = at(e);
  if (range || to !== drag.from) range = [drag.from, to];
  focus = failed(picked())[0]?.i ?? to;
  if (!range) focus = drag.from;
});
chart.addEventListener('pointerleave', () => { hover = null; });
for (const type of ['pointerup', 'pointercancel']) chart.addEventListener(type, (e) => { if (drag?.id === e.pointerId) drag = null; });
chart.onkeydown = (e) => {
  const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
  if (!step || busy()) return;
  e.preventDefault();
  if (e.shiftKey) { range ??= [focus, focus]; range = [range[0], clamp(range[1] + step, 0, COUNT - 1)]; focus = range[1]; }
  else { range = null; focus = clamp(focus + step, 0, COUNT - 1); }
};
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (drag) { ({ range, focus } = drag.before); drag = null; } else if (!busy()) range = null;
});
const puckA = box.puck(q('.log h2'), 'pulse'), puckB = box.puck(q('#code'), 'paper-plane-tilt');

function explain(d) {
  const code = d.tries.at(-1), n = d.tries.length;
  if (d.state === 'sending') return `Sending try ${n}`;
  if (d.state === 'ok') return `Delivered in ${d.ms} ms`;
  if (d.state === 'replayed') return `Delivered on try ${n} in ${d.ms} ms`;
  return code === 422 ? 'Rejected, currency is missing' : code === 504 ? `Timed out ${n} times` : `Server unavailable, ${n} tries failed`;
}
let clock = 0, first = true;
function tick(dt) {
  const quick = still() ? 1000 : 1;
  clock += dt;
  for (const f of [...flying]) { f.left -= dt; if (f.left <= 0) { flying.splice(flying.indexOf(f), 1); land(f.d); } }
  wait -= dt;
  if (queue.length && wait <= 0) {
    const d = queue.shift();
    d.state = 'sending';
    d.tries.push(0);
    focus = d.i;
    flying.push({ d, left: TAKES });
    wait = GAP;
  }

  const lo = range ? Math.min(...range) : focus, hi = range ? Math.max(...range) : focus;
  const now = busy() || drag ? focus : hover ?? focus, d = log[now];
  bars.forEach((b, i) => {
    const e = log[i], beat = e.state === 'sending' && !still() ? 0.72 + 0.18 * Math.sin(clock * 13) : 1;
    const tall = e.state === 'failed' || e.state === 'sending' ? TALL * beat : 7 + (e.ms / 330) * 25;
    if (e.state !== b.to) { b.from = b.to; b.to = e.state; b.t = spring(0); }
    if (first) b.h.x = tall;
    stepSpring(b.h, tall, 17 * quick, dt);
    stepSpring(b.t, 1, 20 * quick, dt);
    stepSpring(b.dim, range && (i < lo || i > hi) ? 0.38 : 1, 22 * quick, dt);
    b.el.setAttribute('y', TALL - b.h.x);
    b.el.setAttribute('height', b.h.x);
    b.el.style.fill = `color-mix(in oklab, ${COLORS[b.from]}, ${COLORS[b.to]} ${b.t.x * 100}%)`;
    b.el.style.opacity = b.dim.x;
  });
  if (range && brush.x < 0.02) { left.x = lo; right.x = hi; }
  stepSpring(left, lo, 38 * quick, dt);
  stepSpring(right, hi, 38 * quick, dt);
  stepSpring(brush, +!!range, 24 * quick, dt);
  q('#brush').setAttribute('x', left.x * STEP - 2);
  q('#brush').setAttribute('width', Math.max(0, (right.x - left.x + 1) * STEP + 4));
  q('#brush').style.opacity = brush.x;
  stepSpring(mark, now, 40 * quick, dt);
  q('#mark').setAttribute('cx', (mark.x + 0.5) * STEP);

  const bad = failed(picked()).length, scope = `${log[range ? lo : 0].time} to ${log[range ? hi : COUNT - 1].time}`;
  if (q('.scope').textContent !== scope) q('.scope').textContent = scope;
  q('#all').ariaLabel = allPill(busy() ? 'stop' : bad || 'none', quick, dt);
  q('#all').disabled = !busy() && !bad;

  const kind = d.state, code = d.tries.at(-1);
  q('#code').style.setProperty('--c', kind === 'ok' ? '#30a46c' : COLORS[kind]);
  const word = kind === 'sending' ? 'Sending' : code === 200 ? '200 OK' : `${code} ${{ 503: 'Unavailable', 504: 'Timeout', 422: 'Invalid' }[code]}`;
  if (q('#code').textContent !== word) q('#code').textContent = word;
  if (q('#time').textContent !== d.time) q('#time').textContent = d.time;
  name.set(d.event);
  name.tick(dt, quick);
  status.set(explain(d));
  status.tick(dt, quick);
  sign(kind === 'sending' ? 'arrow-up' : code === 200 ? 'check' : code === 504 ? 'clock' : code === 422 ? 'x' : 'warning', quick, dt);
  stepSpring(live, +(kind === 'sending'), 20 * quick, dt);
  shine(q('.status'), clock, live.x);
  onePill('replay', quick, dt);
  const can = kind === 'failed' && !busy();
  stepSpring(one, +can, 26 * quick, dt);
  show(q('#single'), one.x, 2);
  q('#single').inert = !can;
  q('#single').ariaLabel = `Replay ${d.event} from ${d.time}`;

  // Tries sit further apart as the waits get longer. A replay adds one on the end.
  const tries = d.tries.length > 5 ? [...d.tries.slice(0, 3), ...d.tries.slice(-2)] : d.tries;
  nodes.forEach(({ el, on }, k) => {
    const has = k < tries.length, [line, halo, node, text] = el.children;
    stepSpring(on, +has, 22 * quick, dt);
    const color = !has ? null : tries[k] === 0 ? COLORS.sending : tries[k] === 200 ? COLORS.replayed : COLORS.failed;
    if (color) {
      el.style.setProperty('--n', color);
      const say = k === 0 ? d.time : ['', '+5s', '+30s', 'Replay', 'Replay'][k];
      if (text.textContent !== say) text.textContent = say;
    }
    const x = SPOTS[k], back = k ? SPOTS[k - 1] + 9 : x;
    for (const [a, v] of Object.entries({ x1: back, x2: back + (x - 9 - back) * clamp(on.x), y1: 9, y2: 9 })) line.setAttribute(a, v);
    line.style.opacity = k ? clamp(on.x * 3) : 0;
    halo.style.opacity = on.x * 0.2;
    node.style.opacity = text.style.opacity = on.x;
    for (const c of [halo, node]) { c.setAttribute('cx', x); c.setAttribute('cy', 9); }
    text.setAttribute('x', x - 5.5);
  });

  const total = failed().length, share = 1 - total / COUNT;
  chart.ariaValueNow = now + 1;
  chart.setAttribute('aria-valuetext', `${d.time}, ${d.event}, ${explain(d)}`);
  puckA.set(total ? '#f59e0b' : '#30a46c', share);
  puckB.set('#0a84ff', busy() ? batch.done / batch.all.length : 1);
  box.tick(dt, quick, { say: busy() ? 'Replaying' : 'Webhooks', count: busy() ? `${batch.done}/${batch.all.length}` : total ? `${total} failed` : 'All delivered',
    part: busy() ? batch.done / batch.all.length : share, color: busy() ? '#0a84ff' : '#f59e0b', done: !busy() && !total });
  first = false;
}
await Promise.all(['500 13px Allo', '500 12px Geist', '400 12px "Geist Mono"'].map((f) => document.fonts.load(f)));
run(tick, () => ({ ...box.state, focus, range, busy: busy(), failed: failed().map((d) => d.i), replayed: log.filter((d) => d.state === 'replayed').map((d) => d.i), tries: log[focus].tries.length, says: status.text, button: q('#all').ariaLabel, scope: q('.scope').textContent }));
