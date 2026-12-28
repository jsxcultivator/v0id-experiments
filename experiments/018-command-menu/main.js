import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, show, spring, still } from '../../lib/tray.js';

const BLUE = '#0a84ff', VIOLET = '#8e4ec6', AMBER = '#f08c00', GREEN = '#30a46c', TEAL = '#12a594', GREY = '#8f8f94', ROW = 32;
// Each command is a sentence. Every answer becomes a chip, and the list moves on to the next question.
const ISSUES = [
  { text: 'Fix checkout timeout', chip: 'ENG-482', glyph: 'bug', color: AMBER },
  { text: 'Export invoices as CSV', chip: 'ENG-479', glyph: 'package', color: VIOLET },
  { text: 'Keep card form focused', chip: 'ENG-475', glyph: 'bug', color: AMBER },
  { text: 'Move emails to a queue', chip: 'ENG-468', glyph: 'envelope-simple', color: VIOLET },
].map((i) => ({ ...i, side: i.chip }));
const PEOPLE = [['Maya Chen', '3 open', BLUE], ['Tomás Rivera', '5 open', TEAL], ['Priya Nair', '2 open', VIOLET], ['Jonas Weber', '6 open', AMBER]].map(([text, side, color]) => ({ text, side, color, chip: text, glyph: 'user-circle' }));
const STATES = [['Backlog', 'circle-dashed', GREY], ['In progress', 'circle-half', AMBER], ['In review', 'eye', BLUE], ['Done', 'check-circle', GREEN]].map(([text, glyph, color]) => ({ text, glyph, color, chip: text, side: '' }));
const DATES = [['Today', 'Dec 28'], ['Tomorrow', 'Dec 29'], ['End of week', 'Jan 1'], ['Next week', 'Jan 4']].map(([text, side]) => ({ text, side, chip: side, glyph: 'calendar-blank', color: TEAL }));
const issue = { ask: 'Which issue?', list: ISSUES };
const COMMANDS = [
  { text: 'Assign to someone', chip: 'Assign', glyph: 'user-circle', color: BLUE, side: 'A', steps: [issue, { ask: 'Who should take it?', list: PEOPLE }], done: (i, p) => `${i} is with ${p}` },
  { text: 'Change status', chip: 'Status', glyph: 'circle-half', color: AMBER, side: 'S', steps: [issue, { ask: 'What is it now?', list: STATES }], done: (i, s) => `${i} moved to ${s}` },
  { text: 'Set due date', chip: 'Due', glyph: 'calendar-blank', color: TEAL, side: 'D', steps: [issue, { ask: 'When is it due?', list: DATES }], done: (i, d) => `${i} is due ${d}` },
  { text: 'Create branch', chip: 'Branch', glyph: 'git-branch', color: VIOLET, side: 'B', steps: [issue], done: (i) => `Created ${i.toLowerCase()}` },
  { text: 'Copy link', chip: 'Link', glyph: 'link-simple', color: GREY, side: 'L', steps: [issue], done: (i) => `Copied the ${i} link` },
];
const START = { ask: 'What do you want to do?', list: COMMANDS };

let clock = 0, picked = [], active = 0, ran = null, quiet = 0, before = '', layers = [], notice = '';
const reset = () => { picked = []; ran = null; input.value = ''; active = 0; input.focus(); };
const undo = () => { if (!ran) return; ran = null; picked = picked.slice(0, -1); input.value = ''; active = 0; input.focus(); };
const box = tray(document.getElementById('tray'), [
  { icon: 'arrow-u-up-left', text: 'Undo last', run: undo, off: () => !ran },
  { icon: 'broom', text: 'Clear', run: reset, off: () => !picked.length && !input.value },
]);
box.inner.innerHTML = `<article class="sheet ask"><label id="line"><span id="entry"><span id="measure" aria-hidden="true"></span><input id="query" role="combobox" aria-label="Command" aria-expanded="true" aria-controls="options" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30"><i id="cursor"></i></span></label>
    <div class="sign"></div><div class="status" role="status"></div><button class="act"></button></article>
  <div class="drop"><article class="sheet list" id="options" role="listbox" aria-label="Options"><div id="glow"></div><div id="none">Nothing matches</div></article></div>
  <div class="base"><div class="keys" aria-hidden="true"><kbd>↑↓</kbd><span>Move</span><kbd>↵</kbd><span>Choose</span><kbd>⌫</kbd><span>Back</span></div><button class="foot"><span>${icon('plus')}</span>New command</button></div>`;
const q = (s) => box.inner.querySelector(s), input = q('#query'), measure = q('#measure'), caret = q('#cursor'), line = q('#line'), list = q('.list'), act = q('.act');
const says = label(q('.status')), sign = glyphs(q('.sign'), ['command', 'magnifying-glass', 'check']);
const button = pill(act, { undo: ['arrow-u-up-left', 'Undo'] });
const glow = spring(0), glowOn = spring(1), tall = spring(COMMANDS.length * ROW + 8), open = spring(1), finish = spring(0), caretX = spring(0), focus = spring(0), none = spring(0);
const puckA = box.puck(q('.sign'), 'command'), puckB = box.puck(q('.status'), 'list-checks');
const tokens = [];

feel(act, undo);
feel(q('.foot'), reset);
line.onclick = () => { if (!ran) input.focus(); };

const step = () => (picked.length ? picked[0].steps[picked.length - 1] : START);
const find = (text, by) => {
  const at = text.toLowerCase().search(new RegExp(`(^|\\s)${by.replace(/[^\p{L}\p{N} ]/gu, '\\$&')}`, 'iu'));
  return at < 0 ? null : [at + (at && text[at] === ' ' ? 1 : 0), by.length];
};
const matches = () => {
  const by = input.value.trim().toLowerCase();
  return step().list.filter((i) => !by || find(i.text, by) || i.side.toLowerCase().startsWith(by) || i.side.toLowerCase().endsWith(by) && by.length > 1);
};
function choose(item) {
  if (!item || ran) return;
  picked = [...picked, item];
  input.value = '';
  active = 0;
  if (picked.length > picked[0].steps.length) { ran = picked[0].done(...picked.slice(1).map((p) => p.chip)); notice = ran; }
}
input.oninput = () => { active = 0; };
input.onkeydown = (e) => {
  const found = matches();
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % (found.length || 1); }
  else if (e.key === 'Enter') { e.preventDefault(); if (ran) reset(); else choose(found[active]); }
  else if ((e.key === 'Backspace' && !input.value) || (e.key === 'Escape' && picked.length)) { e.preventDefault(); if (ran) undo(); else { picked = picked.slice(0, -1); active = 0; } }
};

function layer(now) {
  const el = document.createElement('div');
  el.className = 'layer';
  list.append(el);
  const rows = now.list.map((item, i) => {
    const b = document.createElement('button');
    b.className = 'item';
    b.tabIndex = -1;
    b.id = `option-${picked.length}-${i}`;
    b.setAttribute('role', 'option');
    b.style.setProperty('--c', item.color);
    b.innerHTML = `<span class="mark">${icon(item.glyph)}</span><span class="text"></span><span class="side num">${item.side}</span>`;
    b.onpointerdown = (e) => e.preventDefault(); // keep the field focused
    b.onpointermove = (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) active = matches().indexOf(item); };
    b.onclick = () => choose(item);
    el.append(b);
    return { item, el: b, y: spring(i), on: spring(1), hot: spring(0), text: b.querySelector('.text'), tile: b.querySelector('.mark') };
  });
  return { el, now, depth: picked.length, rows, s: spring(layers.length ? 0 : 1) };
}

function tick(dt) {
  const quick = still() ? 1000 : 1;
  clock += dt;
  const now = step(), found = ran ? [] : matches(), by = input.value.trim().toLowerCase();
  if (now && !ran && layers.at(-1)?.depth !== picked.length) {
    for (const l of layers) l.out = Math.sign(picked.length - l.depth);
    layers.push(layer(now));
    layers.at(-1).from = layers.length > 1 ? layers.at(-2).out : 0;
    glow.x = 0; glow.v = 0;
  }
  const top = layers.at(-1);
  for (const l of layers) {
    stepSpring(l.s, +(l === top), (l === top ? 20 : 34) * quick, dt);
    l.el.style.transform = `translateX(${(l === top ? l.from ?? 0 : -(l.out ?? 0)) * (1 - l.s.x) * 12}px)`;
    show(l.el, l.s.x, 4);
    l.el.inert = l !== top;
    if (l !== top) continue;
    for (const r of l.rows) {
      const i = found.indexOf(r.item), here = ran ? r.on.x > 0.5 : i >= 0;
      if (i >= 0) { if (r.on.x < 0.05) { r.y.x = i; r.y.v = 0; } stepSpring(r.y, i, 24 * quick, dt); }
      stepSpring(r.on, +here, 30 * quick, dt);
      stepSpring(r.hot, +(i === active && !ran), 30 * quick, dt);
      r.el.style.transform = `translateY(${r.y.x * ROW}px)`;
      r.el.style.pointerEvents = here && !ran ? 'auto' : 'none';
      show(r.el, r.on.x, 3);
      r.el.ariaSelected = i === active;
      r.tile.style.color = `color-mix(in oklab, var(--quiet), var(--c) ${r.hot.x * 100}%)`;
      r.tile.style.background = `color-mix(in oklab, color-mix(in oklab, var(--ink) 5%, var(--card)), color-mix(in oklab, var(--c) 17%, var(--card)) ${r.hot.x * 100}%)`;
      // Matching letters stay dark while the rest steps back.
      const hit = by && find(r.item.text, by), t = r.item.text;
      const html = hit ? `${t.slice(0, hit[0])}<b>${t.slice(hit[0], hit[0] + hit[1])}</b>${t.slice(hit[0] + hit[1])}` : t;
      if (r.html !== html) r.text.innerHTML = r.html = html;
      r.text.style.color = hit ? 'var(--mid)' : 'var(--ink)';
    }
  }
  layers = layers.filter((l) => l === top || l.s.x > 0.01 || (l.el.remove(), false));

  stepSpring(open, +!ran, 15 * quick, dt);
  if (!ran) stepSpring(tall, Math.max(found.length * ROW + 8, 40), 20 * quick, dt);
  list.style.height = `${tall.x}px`;
  q('.drop').style.height = `${(tall.x + 5) * open.x + 1}px`;
  q('.drop').inert = !!ran;
  show(q('.drop'), clamp(open.x * 1.4 - 0.4), 4);
  stepSpring(glow, Math.min(active, Math.max(0, found.length - 1)), 32 * quick, dt);
  stepSpring(glowOn, +(found.length > 0), 30 * quick, dt);
  q('#glow').style.transform = `translateY(${glow.x * ROW}px)`;
  q('#glow').style.opacity = glowOn.x;
  stepSpring(none, +(!found.length && !ran), 30 * quick, dt);
  show(q('#none'), none.x, 2);

  // Chips grow in from nothing and push the text along.
  picked.forEach((item, i) => {
    if (tokens[i]?.item === item && !tokens[i].gone) return;
    tokens[i]?.el.remove();
    const el = document.createElement('button');
    el.className = 'token';
    el.type = 'button';
    el.ariaLabel = `Change ${item.chip}`;
    el.innerHTML = `<span class="chip" style="--c:${item.color}">${icon(item.glyph)}${item.chip}</span>`;
    el.onclick = (e) => { e.preventDefault(); picked = picked.slice(0, i); ran = null; input.value = ''; active = 0; input.focus(); };
    line.insertBefore(el, q('#entry'));
    tokens[i] = { item, el, s: spring(0), wide: el.firstChild.offsetWidth, gone: false };
  });
  tokens.forEach((t, i) => {
    t.gone = i >= picked.length;
    stepSpring(t.s, +!t.gone, 24 * quick, dt);
    t.el.style.width = `${t.wide * t.s.x}px`;
    t.el.style.marginRight = `${(i === 2 ? 0 : 6) * t.s.x}px`;
    show(t.el, t.s.x, 3);
  });
  while (tokens.length > picked.length && tokens.at(-1).s.x < 0.02) tokens.pop().el.remove();

  says.set(ran ?? now.ask);
  says.tick(dt, quick);
  sign(ran ? 'check' : input.value ? 'magnifying-glass' : 'command', quick, dt);
  stepSpring(finish, +!!ran, 20 * quick, dt);
  button('undo', quick, dt);
  show(act, finish.x);
  act.inert = !ran;
  show(q('.keys'), 1 - finish.x);
  show(q('.foot'), finish.x);
  q('.foot').inert = !ran;
  q('#entry').style.minWidth = ran ? 0 : '40px';
  input.placeholder = ran ? '' : picked.length ? 'Search' : 'Type a command';
  input.ariaExpanded = !ran;
  input.setAttribute('aria-activedescendant', ran || !found.length ? '' : `option-${picked.length}-${now.list.indexOf(found[active])}`);

  const typed = input.value + input.selectionEnd + picked.length;
  quiet = typed === before ? quiet + dt : 0;
  before = typed;
  measure.textContent = input.value.slice(0, input.selectionEnd);
  const wide = measure.offsetWidth;
  if (wide < caretX.x - 12) { caretX.x = wide; caretX.v = 0; }
  stepSpring(caretX, wide, 60 * quick, dt);
  stepSpring(focus, +(document.activeElement === input && !ran), 40 * quick, dt);
  caret.style.transform = `translateX(${caretX.x + 0.5}px)`;
  caret.style.opacity = focus.x * (still() ? 1 : clamp(0.5 + Math.cos(quiet * 6) * 3));

  const need = picked.length ? picked[0].steps.length + 1 : 3, color = picked[0]?.color ?? GREY;
  puckA.set(color, picked.length / need);
  puckB.set(color, picked.length / need);
  box.tick(dt, quick, { say: ran ? 'Done' : 'Command menu', count: ran || !picked.length ? '' : `${picked.length}/${need}`, part: picked.length / need, color, done: !!ran });
}
await document.fonts.load('400 14px Geist');
input.focus({ preventScroll: true });
run(tick, () => ({ ...box.state, chips: picked.map((p) => p.chip), status: says.text, query: input.value, active, options: ran ? [] : matches().map((i) => i.text), ran }));
