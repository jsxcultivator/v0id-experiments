import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { fit } from '../../lib/stage.js';
import { isDark } from '../../lib/theme.js';
import { tray, feel, glyphs, show, spring, still } from '../../lib/tray.js';
import { COMMANDS, LOCKED, START, on, bind, file } from './model.js';

// `keys` holds the key of every command, in the order of COMMANDS. `saved` is what the editor uses now.
const PITCH = 57, TALL = 63, PAD = 9.5;
let keys = [...START], saved = keys, past = null, shift = false, drag = null, over = null, last = 13, doneFor = 0, clock = 0;
const changed = () => keys.filter((k, i) => k !== saved[i]).length;
const spot = {}; ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].forEach((row, r) => [...row].forEach((c, i) => { spot[c.toLowerCase()] = { x: PAD + [0, 28.5, 85.5][r] + i * PITCH, y: PAD + r * TALL }; }));
const combo = (letter, up = shift) => `${up ? 'shift+' : ''}cmd+${letter}`, letterOf = (key) => key.at(-1), upOf = (key) => key.startsWith('shift');
const pretty = (key) => `${upOf(key) ? '⇧' : ''}⌘${letterOf(key).toUpperCase()}`;
function put(id, key) { const next = bind(keys, id, key); if (!next) return false; keys = next; last = id; past = null; doneFor = 0; return true; }
function press() {
  if (doneFor) return;
  if (past) { keys = saved = past; past = null; } else if (changed()) { past = saved; saved = keys; doneFor = 1.1; }
}
const box = tray(document.getElementById('tray'), [
  { icon: 'copy', text: 'Copy as JSON', run: () => navigator.clipboard?.writeText(JSON.stringify(file(keys), null, 2)).catch(() => {}), off: () => !file(keys).length },
  { icon: 'arrow-counter-clockwise', text: 'Reset to default', run: () => { keys = [...START]; past = null; doneFor = 0; }, off: () => keys.every((k, i) => k === START[i]) },
]);
box.inner.innerHTML = `<article class="sheet" id="top"><i id="tile"><div></div></i><p id="name"></p><p id="sub" role="status"></p><div id="combo" aria-hidden="true"><i></i><i></i><i></i></div></article>
  <article class="sheet" id="board">${Object.entries(spot).map(([c, s]) => `<div class="key" data-c="${c}" style="left:${s.x}px;top:${s.y}px"><b>${c.toUpperCase()}</b><i class="pad">${icon('lock-simple')}</i></div>`).join('')}
  <button class="key mod" id="shift" style="left:${PAD}px;top:${PAD + 2 * TALL}px"><b>⇧</b><small>Shift</small></button><div class="key mod" id="cmd" style="left:494.5px;top:${PAD + 2 * TALL}px"><b>⌘</b><small>Command</small></div><div id="caps"></div></article>
  <article class="sheet" id="act"><p id="now"></p><p id="hint"></p><button id="go" class="btn"></button></article><p id="help" class="hide">Press a letter to move it there. Shift adds or removes the Shift key.</p>`;
const q = (x) => box.inner.querySelector(x), all = (x) => [...box.inner.querySelectorAll(x)];
const board = all('.key[data-c]').map((el) => ({ el, c: el.dataset.c, lock: spring(0), aim: spring(0) })), up = spring(0);
feel(q('#shift'), () => { shift = !shift; });
const caps = COMMANDS.map((c) => {
  const el = document.createElement('button'); el.className = 'cap'; el.dataset.grab = ''; el.style.setProperty('--c', `var(--${c.group})`); el.innerHTML = `<b></b>${icon(c.icon)}`; el.setAttribute('aria-describedby', 'help'); q('#caps').append(el);
  const s = spot[letterOf(c.key)], r = { ...c, el, tag: el.firstChild, x: spring(s.x), y: spring(s.y), on: spring(+!upOf(c.key)), lift: spring(0), hot: spring(0), fresh: spring(0) };
  const at = (e) => { const b = q('#board').getBoundingClientRect(), k = b.width / q('#board').offsetWidth; return { x: (e.clientX - b.x) / k, y: (e.clientY - b.y) / k }; };
  el.onpointerenter = (e) => { if (e.pointerType === 'mouse') over = c.id; }; el.onpointerleave = () => { if (over === c.id) over = null; };
  el.addEventListener('pointerdown', (e) => { if (e.button || drag) return; el.setPointerCapture(e.pointerId); const p = at(e); drag = { r, pointer: e.pointerId, from: p, p, home: [r.x.x, r.y.x], moved: false, was: shift, rest: 0 }; last = c.id; });
  el.addEventListener('pointermove', (e) => { if (drag?.pointer !== e.pointerId) return; drag.p = at(e); if (Math.hypot(drag.p.x - drag.from.x, drag.p.y - drag.from.y) > 3) drag.moved = true; });
  el.addEventListener('pointerup', (e) => { if (drag?.pointer !== e.pointerId) return; const t = drag.moved && target(), was = drag.was; drag = null; if (!t || !put(c.id, t)) shift = was; });
  el.addEventListener('pointercancel', () => { if (drag) shift = drag.was; drag = null; });
  el.addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (e.metaKey || e.ctrlKey || e.altKey) return; if (spot[k]) { e.preventDefault(); e.stopPropagation(); put(c.id, combo(k)); } else if (k === 'shift' && !e.repeat) { if (put(c.id, combo(letterOf(keys[c.id]), !shift))) shift = !shift; } });
  return r;
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { shift = drag.was; drag = null; } });
// The key under the pointer, as a shortcut on the layer that is showing.
function target() { const { x, y } = drag.p, hit = Object.entries(spot).find(([, s]) => x > s.x - 2.5 && x < s.x + 54.5 && y > s.y - 2.5 && y < s.y + 60.5); return hit ? combo(hit[0]) : null; }

const tile = glyphs(q('#tile > div'), COMMANDS.map((c) => c.icon)), name = label(q('#name')), sub = label(q('#sub')), now = label(q('#now')), hint = label(q('#hint')), no = spring(0), parts = all('#combo i').map((el) => ({ el, text: label(el, 'sym') }));
for (const el of all('#combo i')) el.style.position = 'relative';
const first = spring(0), pucks = [box.puck(q('#tile'), 'command'), box.puck(q('#now'), 'check')];
const go = button(q('#go'), { idle: ['#f2f2f4', '#4a4a50', '#e4e4e8'], idleDark: ['#2a2a2e', '#b9b9c0', '#37373c'], ready: ['#1f1f1f', '#ffffff', '#1f1f1f'], readyDark: ['#f1f1f2', '#1a1a1c', '#f1f1f2'], done: ['#e6f6ec', '#1c7a45', '#c3e9d1'], doneDark: ['#17301f', '#6fd394', '#23492f'] }, 'idle');
q('#go').addEventListener('click', press);

function tick(dt) {
  clock += dt; doneFor = Math.max(0, doneFor - dt); const quick = still() ? 1000 : 1, held = drag?.moved ? drag.r : null;
  // Resting a held shortcut on Shift turns it on or off.
  if (held) { const { x, y } = drag.p, rests = x > PAD && x < PAD + 80 && y > PAD + 2 * TALL && y < PAD + 2 * TALL + 58; drag.rest = rests ? drag.rest + dt : 0; if (drag.rest > 0.4 && drag.rest - dt <= 0.4) shift = !shift; }
  const aim = held ? target() : null, own = held && aim === keys[held.id], taken = aim && !own ? on(keys, aim) : -1, refused = aim && LOCKED[aim], tone = refused ? 'var(--stop)' : held ? `var(--${held.group})` : 'var(--ink)';
  for (const k of board) { const key = combo(k.c); stepSpring(k.lock, +!!LOCKED[key], 20 * quick, dt); stepSpring(k.aim, +(aim === key), 30 * quick, dt); k.el.style.setProperty('--lock', k.lock.x); k.el.style.setProperty('--aim', k.aim.x); k.el.style.setProperty('--aim-c', tone); }
  stepSpring(up, +shift, 26 * quick, dt); q('#shift').style.setProperty('--down', up.x); q('#shift').ariaPressed = shift; q('#cmd').style.setProperty('--down', 1);
  for (const r of caps) {
    const key = keys[r.id], s = spot[letterOf(key)], mine = r === held, here = mine || upOf(key) === shift, swap = taken === r.id && !refused;
    if (mine) { r.x.x = clamp(drag.home[0] + drag.p.x - drag.from.x, 2, 530); r.y.x = clamp(drag.home[1] + drag.p.y - drag.from.y, -70, 150); r.x.v = r.y.v = 0; }
    else { stepSpring(r.x, s.x, 15 * quick, dt); stepSpring(r.y, s.y + (swap ? 5 : 0), 15 * quick, dt); }
    stepSpring(r.on, +here, 22 * quick, dt); stepSpring(r.lift, +mine, 24 * quick, dt); stepSpring(r.hot, +(over === r.id || swap), 26 * quick, dt); stepSpring(r.fresh, +(key !== saved[r.id]), 18 * quick, dt);
    for (const [n, v] of [['lift', r.lift], ['hot', r.hot], ['new', r.fresh]]) r.el.style.setProperty(`--${n}`, v.x);
    show(r.el, clamp(r.on.x), 2); r.el.inert = !here; const c = letterOf(key).toUpperCase(); if (r.tag.textContent !== c) r.tag.textContent = c; r.el.ariaLabel = `${r.name}, ${pretty(key)}`;
    r.el.style.zIndex = mine || r.lift.x > 0.02 ? 4 : Math.abs(r.x.x - s.x) > 1 ? 3 : 0; r.el.style.transform = `translate(${r.x.x}px, ${r.y.x - r.lift.x * 5}px) scale(${lerp(0.9, 1, r.on.x) + r.lift.x * 0.05 - (swap ? 0.04 : 0)})`;
  }
  const seen = COMMANDS[held?.id ?? over ?? last], key = held ? (aim && !refused ? aim : keys[seen.id]) : keys[seen.id];
  q('#tile').style.setProperty('--c', `var(--${seen.group})`); tile(seen.icon, quick, dt); name.set(seen.name); name.tick(dt, quick);
  sub.set(refused ? `${LOCKED[aim]} keeps ${pretty(aim)}` : held ? (own || !aim ? 'Drop it on a key' : taken >= 0 ? `Swaps with ${COMMANDS[taken].name}` : `${pretty(aim)} is free`) : key !== saved[seen.id] ? `Was ${pretty(saved[seen.id])}` : key !== START[seen.id] ? `Default is ${pretty(START[seen.id])}` : 'Default'); sub.tick(dt, quick);
  stepSpring(no, +!!refused, 26 * quick, dt); q('#sub').style.setProperty('--no', no.x);
  stepSpring(first, +upOf(key), 24 * quick, dt); ['⇧', '⌘', letterOf(key).toUpperCase()].forEach((t, i) => { parts[i].text.set(t); parts[i].text.tick(dt, quick); for (const el of parts[i].el.children) el.style.cssText += ';position:absolute;inset:0'; }); show(parts[0].el, first.x, 2);

  const many = changed(), dark = isDark() ? 'Dark' : ''; now.set(past ? 'Shortcuts saved' : many ? `${many} shortcut${many === 1 ? '' : 's'} changed` : 'Visual Studio Code'); hint.set(past ? 'Undo to get the old ones back' : many ? 'Not saved yet' : 'Drag a shortcut to another key'); now.tick(dt, quick); hint.tick(dt, quick);
  const face = doneFor ? ['done', `${icon('check')}Saved`] : past ? ['idle', `${icon('arrow-counter-clockwise')}Undo`] : many ? ['ready', `${icon('check')}Save changes`] : ['idle', `${icon('check')}Save changes`];
  go.set(face[1], face[0] + dark); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#go').disabled = doneFor > 0 || (!past && !many);
  pucks[0].set('#2b7fff', 1); pucks[1].set('#30a46c', 1);
  box.tick(dt, quick, { say: 'Keyboard shortcuts', count: shift ? '⇧⌘' : '⌘', part: past ? 1 : many ? 0.6 : 0, color: past ? '#30a46c' : '#2b7fff', done: !!past });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 612);
run(tick, () => ({ ...box.state, keys: [...keys], saved: [...saved], shift, now: now.text, hint: hint.text, name: name.text, sub: sub.text, button: go.face().textContent, file: file(keys), shown: caps.filter((c) => c.on.x > 0.5).length, home: caps.every((c) => Math.abs(c.x.x - spot[letterOf(keys[c.id])].x) < 0.5) }));
