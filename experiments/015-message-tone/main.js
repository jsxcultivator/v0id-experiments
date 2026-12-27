import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, shine, show, spring, still, cells } from '../../lib/tray.js';

// Simple punctuation rules decide the tone. `heat` is how warm it reads, 0 to 100.
const TONES = {
  none: ['pencil-simple', 'No tone yet', 0x8f8f94, 0, 'Maya is waiting'],
  plain: ['minus-circle', 'Neutral', 0x8f8f94, 45, 'Maya won\u2019t read into it'],
  cold: ['snowflake', 'Cold', 0x0a84ff, 9, 'Maya will think you\u2019re annoyed'],
  loaded: ['dots-three-circle', 'Loaded', 0x8e4ec6, 22, 'Maya will ask what\u2019s wrong'],
  loud: ['megaphone', 'Shouting', 0xe5484d, 3, 'Maya will hear you from there'],
  warm: ['sun', 'Warm', 0xf08c00, 86, 'Maya will feel better'],
  much: ['sparkle', 'Too much', 0xe93d82, 100, 'Maya will wonder if you\u2019re okay'],
  smile: ['smiley', 'Suspicious', 0x30a46c, 34, 'Maya will stare at that smile'],
};
const WARMER = 'No worries, see you soon', HARSH = ['cold', 'loaded', 'loud', 'smile'];
function toneOf(text) {
  const t = text.trim();
  if (!t) return 'none';
  if (/[:;]-?\)$/.test(t)) return 'smile';
  if (/(\.\.|\u2026)$/.test(t)) return 'loaded';
  if (/!!$/.test(t)) return 'much';
  if (/[A-Z]{2}/.test(t) && t === t.toUpperCase()) return 'loud';
  if (/!$/.test(t) || /no worries|no rush|see you|thank/i.test(t)) return 'warm';
  if (/\.$/.test(t)) return 'cold';
  return 'plain';
}

let clock = 0, sent = -1, next = null, quiet = 0, before = '';
const clear = () => { next = ''; sent = -1; };
const box = tray(document.getElementById('tray'), [
  { icon: 'magic-wand', text: 'Make it warmer', run: () => { next = WARMER; }, off: () => sent >= 0 || reply.value === WARMER },
  { icon: 'broom', text: 'Clear draft', run: clear, off: () => !reply.value },
]);
box.inner.innerHTML = `<article class="sheet from" style="--c:#12a594"><div class="chips"><span class="chip">${icon('chat-circle')}Maya</span><span class="chip num">9:41</span></div>
    <h2 class="name heading"></h2><div class="sign"></div><div class="status"></div></article>
  <article class="sheet draft"><div class="chips"><span class="chip tone"></span><span class="chip num" id="length"></span></div>
    <label id="field"><span id="measure" aria-hidden="true"></span><input id="reply" aria-label="Your reply" placeholder="Reply to Maya" value="fine" maxlength="26" autocomplete="off" autocapitalize="off" spellcheck="false"><i id="cursor"></i></label>
    <div class="sign"></div><div class="status"></div>${cells(15, 2)}<span class="figure num" style="left:95px"></span><button class="act"></button></article>`;
const q = (s) => box.inner.querySelector(s), [from, draft] = box.inner.querySelectorAll('.sheet');
const reply = q('#reply'), measure = q('#measure'), caret = q('#cursor'), act = q('.act'), dots = [...q('.draft .cells').children];
const message = label(from.querySelector('.name')), maya = label(from.querySelector('.status')), reads = label(draft.querySelector('.status'));
const mayaSign = glyphs(from.querySelector('.sign'), ['clock', 'eye', 'pencil-simple', 'check']), readSign = glyphs(draft.querySelector('.sign'), ['eye', 'check']);
const chip = pill(q('.tone'), Object.fromEntries(Object.entries(TONES).map(([k, t]) => [k, [t[0], t[1]]])), 31);
const button = pill(act, { warm: ['magic-wand', 'Make it warmer'], send: ['paper-plane-tilt', 'Send'], undo: ['arrow-counter-clockwise', 'Start over'] });
const puckA = box.puck(from.querySelector('.chip'), 'chat-circle'), puckB = box.puck(q('.tone .glyph'), 'pencil-simple');
const rgb = [143, 143, 148].map(spring), heat = spring(45), caretX = spring(0), focus = spring(0), text = spring(1), waiting = spring(1);

feel(act, () => {
  if (sent >= 0) clear();
  else if (HARSH.includes(toneOf(reply.value))) next = WARMER;
  else if (reply.value.trim()) { sent = 0; reply.blur(); }
});
reply.onkeydown = (e) => { if (e.key === 'Enter' && !act.disabled) act.click(); };
const widthOf = (t) => { measure.textContent = t; return measure.offsetWidth; };

function tick(dt) {
  const quick = still() ? 1000 : 1;
  clock += dt;
  if (sent >= 0) sent += dt;
  // A rewrite blurs the old words out before the new ones arrive.
  stepSpring(text, +(next === null), 32 * quick, dt);
  if (next !== null && text.x < 0.08) { reply.value = next; reply.setSelectionRange(next.length, next.length); caretX.x = widthOf(next); next = null; }
  reply.style.opacity = text.x;
  reply.style.filter = text.x > 0.99 ? 'none' : `blur(${(1 - text.x) * 4}px)`;
  reply.readOnly = sent >= 0;

  const name = toneOf(reply.value), [, , color, warmth, say] = TONES[name], gone = sent >= 0, delivered = sent > 0.8, typing = sent > 1.5, answered = sent > 3;
  [color >> 16, (color >> 8) & 255, color & 255].forEach((c, i) => stepSpring(rgb[i], c, 18 * quick, dt));
  const now = `rgb(${rgb.map((s) => Math.round(clamp(s.x, 0, 255))).join(' ')})`;
  draft.style.setProperty('--c', now);
  stepSpring(heat, warmth, 13 * quick, dt);
  stepSpring(waiting, +!answered, 18 * quick, dt);
  chip(name, quick, dt);
  q('#length').textContent = `${reply.value.length}/26`;
  dots.forEach((c, n) => {
    const wave = still() || gone ? 0 : 0.35 * Math.max(0, Math.sin(clock * 4 - Math.floor(n / 2) * 0.55)) ** 4;
    c.style.opacity = lerp(0.15, 1, clamp((heat.x / 100) * dots.length - n) * (1 - wave));
  });
  draft.querySelector('.figure').textContent = `${Math.round(heat.x)}\u00b0`;
  reads.set(delivered ? 'Delivered' : gone ? 'Sending' : say);
  reads.tick(dt, quick);
  readSign(delivered ? 'check' : 'eye', quick, dt);
  button(gone ? 'undo' : HARSH.includes(name) ? 'warm' : 'send', quick, dt);
  act.disabled = !gone && !reply.value.trim();
  act.style.opacity = act.disabled ? 0.5 : 1;

  message.set(answered ? 'You\u2019re the best' : 'Running late again, sorry');
  message.tick(dt, quick);
  maya.set(answered ? 'Just now' : typing ? 'Typing' : delivered ? 'Reading your reply' : 'Waiting for your reply');
  maya.tick(dt, quick);
  mayaSign(answered ? 'check' : typing ? 'pencil-simple' : delivered ? 'eye' : 'clock', quick, dt);
  shine(from.querySelector('.status'), clock, waiting.x);

  const typed = reply.value + reply.selectionEnd;
  quiet = typed === before ? quiet + dt : 0;
  before = typed;
  stepSpring(focus, +(document.activeElement === reply && !gone), 40 * quick, dt);
  stepSpring(caretX, widthOf(reply.value.slice(0, reply.selectionEnd)), 60 * quick, dt);
  caret.style.transform = `translateX(${caretX.x + 1 - reply.scrollLeft}px)`;
  caret.style.opacity = focus.x * text.x * (still() ? 1 : clamp(0.5 + Math.cos(quiet * 6) * 3));

  puckA.set('#12a594', answered ? 1 : typing ? 0.6 : 0.3);
  puckB.set(now, warmth / 100);
  box.tick(dt, quick, { say: delivered ? 'Delivered' : gone ? 'Sending' : 'Replying', part: warmth / 100, color: now, done: delivered });
}
await document.fonts.load('550 18px Allo');
run(tick, () => ({ ...box.state, text: reply.value, tone: toneOf(reply.value), reads: reads.text, maya: maya.text, message: message.text, heat: heat.x }));
