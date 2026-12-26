import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';

const ITEMS = [
  ['Kitchen chorus', '0:42'],
  ['Bassline on the bus', '1:17'],
  ['Rain, window open', '3:05'],
  ['Second verse maybe', '0:58'],
  ['Mum humming', '0:23'],
];
const ROW = 60, BARS = 20, SEG = 68, PAD = 20;
const CARD_BOTTOM = 312, RAIL_Y = 358;
const WAVE_X = 212, WAVE_GAP = 4.6, SPREAD = 0.45;
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const rows = ITEMS.map(([name, time], i) => {
  const el = document.createElement('li');
  el.className = 'row';
  el.innerHTML = `<span></span><small>${time}</small><button aria-label="Delete ${name}">
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 5h11M7 5V3.2h4V5M5 5l.6 9.3h6.8L13 5M7.7 7.8v3.8M10.3 7.8v3.8"/></svg></button>`;
  el.firstChild.textContent = name;
  $('rows').append(el);
  const button = el.querySelector('button');
  button.onclick = () => remove(i);
  const bars = Array.from({ length: BARS }, (_, j) => {
    const b = document.createElement('i');
    $('bars').append(b);
    const shape = Math.abs(Math.sin(j * (0.55 + i * 0.13) + i * 2) * Math.cos(j * 0.31 + i));
    return { el: b, h: 0.16 + 0.84 * shape * (0.55 + 0.45 * Math.sin((Math.PI * (j + 1)) / (BARS + 1))) };
  });
  return { el, button, bars, name, gone: 0 };
});

// The whole interface is a function of one number: where the head sits on the tape.
const tape = [];                 // row indexes, in the order they were deleted
const head = { x: 0, v: 0 };
let target = 0, drag = null, announced = '';

function remove(i) {
  const at = tape.indexOf(i);
  if (at !== -1 && at < target) return;
  tape.length = Math.min(tape.length, Math.round(target)); // a new delete replaces the redo tail
  tape.push(i);
  target = tape.length;
}
const seek = (n) => { target = clamp(n, 0, tape.length); };

function render() {
  for (const r of rows) r.gone = 0;
  tape.forEach((i, k) => { rows[i].gone = clamp(head.x - k); });
  const size = rows.map((r) => 1 - smooth(clamp((r.gone - 0.3) / 0.7)));
  const total = size.reduce((a, b) => a + b, 0) * ROW;
  const height = Math.max(ROW, total);
  $('card').style.height = `${height}px`;
  $('empty').style.opacity = clamp(1 - total / (ROW * 0.6));

  let y = height - total;
  rows.forEach((r, i) => {
    const fade = 1 - clamp(r.gone * 1.7);
    const mid = y + (size[i] * ROW) / 2;
    r.el.style.transform = `translateY(${mid - ROW / 2}px) scale(${lerp(0.97, 1, fade)})`;
    r.el.style.opacity = fade;
    const k = tape.indexOf(i);
    r.el.inert = k !== -1 && k < target;
    r.bars.forEach((b, j) => {
      const t = clamp((r.gone * (1 + SPREAD) - j / BARS) / SPREAD);
      const rowX = WAVE_X + j * WAVE_GAP;
      const tapeX = PAD + Math.max(k, 0) * SEG + (j + 0.5) * (SEG / BARS);
      const x = lerp(rowX, tapeX, smooth(t));
      const by = lerp(CARD_BOTTOM - height + mid, RAIL_Y, t * t * (2 - t));
      b.el.style.transform = `translate(${x}px, ${by}px) scaleY(${b.h})`;
    });
    y += size[i] * ROW;
  });

  $('head').style.transform = `translateX(${head.x * SEG}px)`;
  const kept = Math.round(target);
  const text = kept ? `${kept} deleted, last was ${rows[tape[kept - 1]].name}` : 'Nothing deleted';
  if (text + tape.length !== announced) {
    announced = text + tape.length;
    $('rail').setAttribute('aria-valuemax', tape.length);
    $('rail').setAttribute('aria-valuenow', kept);
    $('rail').setAttribute('aria-valuetext', text);
  }
}

function tick(dt) {
  if (reduced.matches && !drag) { head.x = target; head.v = 0; }
  else stepSpring(head, target, drag ? 60 : 11, dt);
  render();
}

const toTape = (e) => (e.clientX - $('rail').getBoundingClientRect().left - PAD) / SEG;
const rubber = (n) => {
  const over = n < 0 ? n : Math.max(0, n - tape.length);
  return clamp(n, 0, tape.length) + (over * 0.12) / (1 + Math.abs(over));
};
$('rail').addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || drag) return;
  $('rail').setPointerCapture(e.pointerId);
  const p = toTape(e);
  // Near the head, keep the grab offset. Elsewhere, bring the head to the pointer.
  drag = { id: e.pointerId, offset: Math.abs(p - head.x) < 0.3 ? head.x - p : 0 };
  target = rubber(p + drag.offset);
});
$('rail').addEventListener('pointermove', (e) => {
  if (drag?.id === e.pointerId) target = rubber(toTape(e) + drag.offset);
});
const release = (e) => {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  seek(Math.round(head.x + head.v * 0.1));
};
$('rail').addEventListener('pointerup', release);
$('rail').addEventListener('pointercancel', release);
$('rail').addEventListener('keydown', (e) => {
  const now = Math.round(target);
  const to = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: tape.length }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  seek(to);
});
addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !drag) {
    e.preventDefault();
    seek(Math.round(target) + (e.shiftKey ? 1 : -1));
  }
});

// The recorder drives time itself so every frame is exactly 1/60 s.
window.demo = { tick, state: () => ({ head: head.x, target, tape: [...tape], gone: rows.map((r) => r.gone) }) };
if (!new URLSearchParams(location.search).has('film')) {
  let last = performance.now();
  requestAnimationFrame(function loop(now) {
    tick(Math.min(0.05, Math.max(0, now - last) / 1000));
    last = now;
    requestAnimationFrame(loop);
  });
} else render();
