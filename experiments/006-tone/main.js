import { stepSpring, clamp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { face } from '../../lib/face.js';
import { label } from '../../lib/label.js';

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });

// Each tone changes the corners, the letterforms, the colour and how the other person feels.
const calm = { say: 'Sounds okay', bubble: 0xe6e6e6, ink: 0x202020, skin: 0xd2d2d2, radius: 34, round: 32, weight: 550, mood: 0.1, open: 0, eye: 1, width: 7, x: 0, y: 0, shake: 0, size: 1 };
const TONES = {
  none: { ...calm, say: '' },
  plain: calm,
  cold: { ...calm, say: 'Sounds cold', bubble: 0xc9e6ff, ink: 0x0b4a80, skin: 0x7cc1f7, radius: 3, round: 0, weight: 600, mood: -0.8, eye: 1.15, width: 6, y: 2 },
  trouble: { ...calm, say: 'Sounds like trouble', bubble: 0xddd6ff, ink: 0x3f2f96, skin: 0xa696fb, radius: 20, round: 20, weight: 400, mood: -0.3, eye: 1.35, width: 4, x: 5, y: -1 },
  warm: { ...calm, say: 'Sounds happy', bubble: 0xffe49a, ink: 0x5c3b00, skin: 0xffc53d, radius: 52, round: 100, weight: 650, mood: 1, open: 0.4, width: 8, y: -1 },
  much: { ...calm, say: 'Sounds too happy', bubble: 0xffd0e8, ink: 0x7d1a55, skin: 0xf78fc8, radius: 52, round: 100, weight: 800, mood: 0.5, open: 1, eye: 1.5, width: 8, y: -2, shake: 0.7, size: 1.05 },
  smile: { ...calm, say: 'Sounds suspicious', bubble: 0xcdf0d2, ink: 0x1c5530, skin: 0x7dce8d, radius: 44, round: 70, weight: 500, mood: 0.05, eye: 0.42, width: 5, x: 5, y: 1 },
  loud: { ...calm, say: 'Sounds loud', bubble: 0x202020, ink: 0xffffff, skin: 0xb5b5b5, radius: 14, round: 0, weight: 900, mood: -0.6, open: 0.9, eye: 1.5, width: 6, y: 3, shake: 0.7, size: 1.05 },
};
function toneOf(text) {
  const t = text.trim();
  if (!t) return 'none';
  if (/[:;]-?\)$/.test(t)) return 'smile';
  if (/(\.\.|…)$/.test(t)) return 'trouble';
  if (/!!$/.test(t)) return 'much';
  if (/[A-Z]{2}/.test(t) && t === t.toUpperCase()) return 'loud';
  if (/!$/.test(t)) return 'warm';
  if (/\.$/.test(t)) return 'cold';
  return 'plain';
}

const reply = $('reply'), measure = $('measure'), mine = $('mine'), circle = document.querySelector('#them circle');
const them = face(document.querySelector('#them svg'), '#202020'), words = label($('tone'), 'heading');
const channels = (n) => [n >> 16, (n >> 8) & 255, n & 255];
const COLORS = ['bubble', 'ink', 'skin'], values = {}; // one spring per number, so any change can be interrupted
for (const [k, v] of Object.entries(calm)) if (k !== 'say') values[k] = COLORS.includes(k) ? channels(v).map(spring) : spring(v);
const width = spring(0), caretX = spring(0), focus = spring(0);
let clock = 0, still = 0, first = true, before = '';

function widthOf(text) {
  measure.textContent = text;
  return measure.offsetWidth;
}

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1;
  clock += dt;
  const name = toneOf(reply.value), tone = TONES[name];
  for (const [k, s] of Object.entries(values)) {
    if (COLORS.includes(k)) channels(tone[k]).forEach((c, i) => stepSpring(s[i], c, 20 * quick, dt));
    else stepSpring(s, tone[k], (k === 'mood' || k === 'open' ? 15 : 20) * quick, dt);
  }
  const rgb = (k) => `rgb(${values[k].map((s) => Math.round(clamp(s.x, 0, 255))).join(' ')})`;
  for (const el of [measure, mine]) {
    el.style.fontWeight = values.weight.x;
    el.style.fontVariationSettings = `"ROND" ${values.round.x}`;
  }

  const w = widthOf(reply.value), caret = widthOf(reply.value.slice(0, reply.selectionEnd));
  if (first) { width.x = w; caretX.x = caret; first = false; }
  stepSpring(width, w, 44 * quick, dt);
  stepSpring(caretX, caret, 60 * quick, dt);
  const shake = reduced.matches ? 0 : values.shake.x * Math.sin(clock * 70), r = values.radius.x;
  mine.style.width = `${clamp(width.x + 68, 110, 420)}px`;
  mine.style.background = rgb('bubble');
  mine.style.color = rgb('ink');
  mine.style.borderRadius = `${r}px ${r}px ${Math.min(8, r)}px ${r}px`;
  mine.style.transform = `translateX(${shake}px) scale(${values.size.x})`;

  const typed = reply.value + reply.selectionEnd;
  still = typed === before ? still + dt : 0;
  before = typed;
  stepSpring(focus, +(document.activeElement === reply), 40 * quick, dt);
  $('caret').style.transform = `translateX(${caretX.x + 3 - reply.scrollLeft}px)`;
  $('caret').style.opacity = focus.x * (reduced.matches ? 1 : clamp(0.5 + Math.cos(still * 6) * 3));

  circle.setAttribute('fill', rgb('skin'));
  const blink = !reduced.matches && clock % 4.1 > 3.97 ? 1 : 0;
  them.draw({ mood: values.mood.x, open: values.open.x, eye: values.eye.x, width: values.width.x, x: values.x.x + shake, y: values.y.x, closed: blink });

  words.set(tone.say);
  words.tick(dt, quick);
  $('tone').style.color = name === 'loud' ? '#202020' : rgb('ink');
}
await document.fonts.load('550 58px Allo');
run(tick, () => ({ text: reply.value, tone: toneOf(reply.value), says: words.text, radius: values.radius.x, mood: values.mood.x }));
