import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { fit } from '../../lib/stage.js';
import { isDark } from '../../lib/theme.js';
import { tray, feel, glyphs, show, spring, still } from '../../lib/tray.js';
import { mark, logo } from './icons.js';
import { FILE, CURRENT, readFile, merge } from './model.js';

// A dropped file opens as plain text. Then each line comes apart: the name and value stay, everything else leaves.
const ROW = 46, LINE = 23, CH = 8.1, KEY = 54, VAL = 232, READ = 1.25, HOME = { x: 232, y: 372 };
const BRAND = [[/^STRIPE/, 'stripe'], [/^(DATABASE|POSTGRES|PG)/, 'postgresql'], [/^REDIS/, 'redis'], [/^RESEND/, 'resend'], [/^SENTRY/, 'sentry']], brand = (key) => BRAND.find(([r]) => r.test(key))?.[1];
const plural = (n) => `${n} variable${n === 1 ? '' : 's'}`, dots = (text) => '●'.repeat(Math.min(16, text.length));
let current = CURRENT.map((c) => ({ ...c })), file = null, past = null, doneFor = 0, drag = null, near = false, overFile = false;
const taken = (v) => current.some((c) => c.key === v.key), used = (v) => !!v.value && (!taken(v) || v.replace), ready = () => !!file && file.t > READ + 0.9;

const box = tray(document.getElementById('tray'), [{ icon: 'x', text: 'Close the file', run: () => close(), off: () => !file }]);
const GRIP = `<svg class="grip" viewBox="0 0 10 16" aria-hidden="true">${[2.5, 8, 13.5].map((y) => `<circle cx="2" cy="${y}" r="1.45"/><circle cx="8" cy="${y}" r="1.45"/>`).join('')}</svg>`;
box.inner.innerHTML = `<article class="sheet" id="now-set" aria-label="Current variables"></article>
  <article class="sheet" id="import"><div id="zone"><svg class="edge" aria-hidden="true"><rect x="1" y="1" rx="8" style="width:calc(100% - 2px);height:calc(100% - 2px)"/></svg><p>Drop a .env file here, or paste it</p></div><div id="bits" aria-hidden="true"></div></article>
  <article class="sheet" id="act"><p id="now" role="status"></p><p id="hint"></p><button id="go" class="btn"><span id="chips" aria-hidden="true"></span></button></article><div id="rows"></div>`;
const tile = document.createElement('button'); tile.id = 'file'; tile.dataset.grab = ''; tile.innerHTML = `${GRIP}${mark('file-text')}<b>.env</b><small>${FILE.split('\n').length} lines</small>`; tile.ariaLabel = 'Open the .env file'; document.querySelector('main').append(tile);
const q = (x) => box.inner.querySelector(x), rows = new Set();

function row(v, kind) {
  const el = document.createElement('div'), b = brand(v.key); el.className = 'var';
  el.innerHTML = `<i class="wash"></i><i class="logo" style="--c:var(--${b ?? 'plain'})">${b ? logo(b) : mark('brackets-curly')}</i><span class="key"></span><span class="val"></span><button class="eye"><div></div></button><div class="right"><p></p></div>`;
  q('#rows').append(el); el.querySelector('.key').textContent = v.key;
  const r = { v, kind, el, key: el.querySelector('.key'), val: el.querySelector('.val'), logo: el.querySelector('.logo'), eye: el.querySelector('.eye'), y: spring(0), on: spring(1), wash: spring(0), seen: false, open: spring(0), placed: false, said: label(el.querySelector('.right p')) };
  r.eyes = glyphs(el.querySelector('.eye div'), ['eye', 'eye-slash']); feel(r.eye, () => { r.seen = !r.seen; }); rows.add(r); return r;
}
function seg(r) {
  const el = document.createElement('div'); el.className = 'seg'; el.setAttribute('role', 'radiogroup'); el.ariaLabel = `${r.v.key} is already set`; el.innerHTML = '<i></i><button role="radio">Keep</button><button role="radio">Replace</button>'; r.el.querySelector('.right').append(el);
  r.seg = { el, x: spring(0), w: spring(0), buttons: [...el.querySelectorAll('button')].map((b, i) => { feel(b, () => { if (!past) r.v.replace = !!i; }); return { b, on: spring(+!i) }; }) };
}
function field(r) {
  const el = document.createElement('input'); el.className = 'fill'; el.placeholder = 'Add a value'; el.ariaLabel = `Value for ${r.v.key}`; el.spellcheck = false; el.autocomplete = 'off'; r.el.append(el); r.fill = el; r.focus = spring(0);
  el.addEventListener('input', () => { r.v.value = el.value.trim(); });
}
for (const c of current) row(c, 'current');

function open(text) {
  const all = readFile(text); if (!all.some((l) => l.key) || file) return; past = null; doneFor = 0;
  const vars = all.filter((l, i) => l.key && !all.slice(i + 1).some((m) => m.key === l.key)).map((l) => ({ key: l.key, value: l.value, replace: false, line: l, n: all.indexOf(l) }));
  file = { t: still() ? 9 : 0, all, vars, rows: vars.map((v) => { const r = row(v, 'new'); if (taken(v)) seg(r); else if (!v.value) field(r); return r; }), bits: [] };
  q('#bits').innerHTML = ''; const bit = (text, n, at) => { if (!text) return; const el = document.createElement('span'); el.className = 'bit'; el.textContent = text; q('#bits').append(el); file.bits.push({ el, n, at }); };
  all.forEach((l, n) => { if (!vars.some((v) => v.line === l)) return bit(l.text, n, 0); bit(l.before, n, 0); bit(l.equals, n, l.before.length + l.key.length); bit(l.after, n, l.before.length + l.key.length + l.equals.length + l.value.length); });
}
function close() { if (!file) return; for (const r of file.rows) r.leave = true; file = null; q('#bits').innerHTML = ''; }
function press() {
  if (doneFor) return;
  if (past) { const was = past; past = null; current = was.current; for (const r of rows) if (r.kind === 'current') { if (!current.includes(r.v)) r.leave = true; } for (const c of current) if (![...rows].some((r) => r.v === c && !r.leave)) row(c, 'current'); return; }
  if (!ready() || !file.vars.some(used)) return;
  const before = current, next = merge(current, file.vars).map((m) => before.find((c) => c.key === m.key && c.value === m.value) ?? file.vars.find((v) => v.key === m.key));
  for (const r of rows) { if (r.kind === 'current' && !next.includes(r.v)) r.leave = true; if (r.kind === 'new') { if (next.includes(r.v)) { r.kind = 'current'; r.added = 1.6; r.seen = false; } else r.leave = true; } }
  past = { current: before, added: file.vars.filter(used).length }; current = next; file = null; q('#bits').innerHTML = ''; doneFor = 1.3;
}
addEventListener('paste', (e) => { if (e.target instanceof HTMLInputElement) return; open(e.clipboardData.getData('text')); });
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', async (e) => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f && f.size < 20000) open(await f.text()); });

const at = (e) => { const m = document.querySelector('main').getBoundingClientRect(), z = m.width / 640; return { x: (e.clientX - m.x) / z, y: (e.clientY - m.y) / z }; };
const tx = spring(HOME.x), ty = spring(HOME.y), here = spring(1), lift = spring(0), nearS = spring(0), topH = spring(0), lowH = spring(0);
tile.onpointerenter = () => { overFile = true; }; tile.onpointerleave = () => { overFile = false; };
tile.addEventListener('pointerdown', (e) => { if (e.button || file || past) return; tile.setPointerCapture(e.pointerId); drag = { pointer: e.pointerId, from: at(e), home: [tx.x, ty.x], moved: false }; });
tile.addEventListener('pointermove', (e) => { if (drag?.pointer !== e.pointerId) return; const p = at(e); if (Math.hypot(p.x - drag.from.x, p.y - drag.from.y) > 4) drag.moved = true; tx.x = drag.home[0] + p.x - drag.from.x; ty.x = drag.home[1] + p.y - drag.from.y; tx.v = ty.v = 0; const z = q('#import').getBoundingClientRect(); near = drag.moved && e.clientX > z.left && e.clientX < z.right && e.clientY > z.top && e.clientY < z.bottom; });
tile.addEventListener('pointerup', (e) => { if (drag?.pointer !== e.pointerId) return; if (near) { open(FILE); } drag = null; near = false; });
tile.addEventListener('pointercancel', () => { drag = null; near = false; });
tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(FILE); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (drag) { drag = null; near = false; } else close(); } });

const now = label(q('#now')), hint = label(q('#hint')), pucks = [box.puck(q('#now-set'), 'key'), box.puck(q('#import'), 'upload-simple')];
const go = button(q('#go'), { ready: ['#1f6fe8', '#ffffff', '#1f6fe8'], readyDark: ['#3b82f6', '#ffffff', '#3b82f6'], undo: ['#f2f2f4', '#4a4a50', '#e4e4e8'], undoDark: ['#2a2a2e', '#b9b9c0', '#37373c'], done: ['#e6f6ec', '#1c7a45', '#c3e9d1'], doneDark: ['#17301f', '#6fd394', '#23492f'] }, 'ready', 0.012);
const bar = spring(0), wide = spring(1), chips = new Map();
q('#go').addEventListener('click', press);

function tick(dt) {
  const quick = still() ? 1000 : 1; doneFor = Math.max(0, doneFor - dt); if (file) file.t += dt;
  const t = file ? file.t : 0, turn = (n) => smooth(clamp((t - READ - n * 0.07) / 0.5)), lines = file?.all.length ?? 0;
  const listT = current.length * ROW + 12, settle = file ? smooth(clamp((t - READ) / 0.7)) : 0, lowT = file ? lerp(lines * LINE + 26, file.vars.length * ROW + 12, settle) : 88;
  if (!topH.x) { topH.x = listT; lowH.x = lowT; } stepSpring(topH, listT, 18 * quick, dt); stepSpring(lowH, lowT, 20 * quick, dt); q('#now-set').style.height = `${topH.x}px`; q('#import').style.height = `${lowH.x}px`;
  const top = q('#now-set').offsetTop + 6, low = q('#import').offsetTop + 6;
  for (const r of rows) {
    const isNew = r.kind === 'new', i = isNew && file ? file.rows.indexOf(r) : current.indexOf(r.v), goal = (isNew ? low : top) + Math.max(0, i) * ROW, k = isNew && !r.leave ? turn(r.v.n) : 1;
    if (!r.placed) { r.placed = true; r.y.x = goal; if (tick.ran) r.on.x = 0; } if (!r.leave) stepSpring(r.y, goal, (isNew ? 40 : 15) * quick, dt);
    stepSpring(r.on, +!r.leave, (r.leave ? 36 : 16) * quick, dt); if (r.leave && r.on.x < 0.01) { r.el.remove(); rows.delete(r); continue; }
    r.added = Math.max(0, (r.added ?? 0) - dt); const going = r.kind === 'current' && file?.vars.some((v) => v.key === r.v.key && v.replace && v.value), mine = !!(isNew && r.seg && r.v.replace);
    stepSpring(r.wash, +(r.added > 0 || going || mine), 14 * quick, dt); r.el.style.setProperty('--wash', r.wash.x); if (r.added || mine || going) r.el.style.setProperty('--tone', going ? 'var(--warn)' : 'var(--ok)');
    show(r.el, r.on.x, 3); r.el.style.transform = `translateY(${r.y.x}px)`; r.el.style.zIndex = r.added ? 2 : 1; r.el.inert = !!r.leave || k < 1;
    // From its place in the text to its place in the list.
    const l = r.v.line, rawY = isNew && l ? 9 + r.v.n * LINE - Math.max(0, i) * ROW - 9 : 0, kx = l && isNew ? lerp(20 + l.before.length * CH, KEY, k) : KEY, vx = l && isNew ? lerp(20 + (l.before.length + l.key.length + l.equals.length) * CH, VAL, k) : VAL, dy = lerp(rawY, 0, k);
    r.key.style.transform = `translate(${kx}px, ${dy}px)`; r.val.style.transform = `translate(${vx}px, ${dy}px)`; r.logo.style.opacity = clamp(k * 2 - 1); r.logo.style.transform = `scale(${lerp(0.6, 1, k)})`;
    stepSpring(r.open, +r.seen, 15 * quick, dt); const full = r.v.value, mask = dots(full), cover = isNew ? k : 1, shown = Math.round(lerp(cover, 0, r.open.x) * full.length), text = r.fill ? '' : cover * (1 - r.open.x) > 0.995 ? mask : [...full].map((c, n) => (n < shown ? '●' : c)).join('');
    if (r.val.textContent !== text) r.val.textContent = text; r.val.style.maxWidth = k < 1 ? 'none' : '';
    r.eyes(r.seen ? 'eye-slash' : 'eye', quick, dt); const side = clamp(k * 3 - 2); show(r.eye, r.fill && isNew ? 0 : side, 2); r.eye.ariaLabel = `${r.seen ? 'Hide' : 'Show'} ${r.key.textContent}`;
    const said = r.added ? 'Added' : !isNew ? (going ? 'Will be replaced' : '') : r.seg ? '' : r.v.value ? 'New' : 'No value yet'; r.said.set(said); r.said.tick(dt, quick); r.el.querySelector('.right p').style.opacity = side; r.el.style.setProperty('--said', going || (isNew && !r.v.value) ? 'var(--warn)' : 'var(--ok)');
    if (r.seg) { const s = r.seg, pick = s.buttons[+r.v.replace].b; if (!s.w.x) { s.x.x = pick.offsetLeft; s.w.x = pick.offsetWidth; } stepSpring(s.x, pick.offsetLeft, 22 * quick, dt); stepSpring(s.w, pick.offsetWidth, 22 * quick, dt); s.el.firstChild.style.cssText = `width:${s.w.x}px;transform:translateX(${s.x.x}px)`; s.buttons.forEach((b, n) => { stepSpring(b.on, +(n === +r.v.replace), 24 * quick, dt); b.b.style.setProperty('--on', b.on.x); b.b.ariaChecked = n === +r.v.replace; }); s.out ??= spring(1); stepSpring(s.out, +isNew, 24 * quick, dt); show(s.el, side * s.out.x, 2); s.el.inert = !isNew; }
    if (r.fill) { stepSpring(r.focus, +(document.activeElement === r.fill), 24 * quick, dt); r.fill.style.setProperty('--focus', r.focus.x); if (!isNew) { r.fill.remove(); r.fill = null; } else show(r.fill, side, 2); }
  }
  for (const b of file?.bits ?? []) { const k = turn(b.n), out = clamp(1 - k * 2.4) * clamp(t * 7); show(b.el, out, 4); b.el.style.transform = `translate(${20 + b.at * CH - k * 6}px, ${6 + b.n * LINE}px)`; }
  stepSpring(nearS, +near, 26 * quick, dt); const empty = spotOf(dt, quick); show(q('#zone'), empty, 3); q('#zone').style.setProperty('--near', nearS.x);
  // The file waits below the tray, and comes back after an undo.
  const rest = !file && !past; if (!drag && rest) { stepSpring(tx, HOME.x, 15 * quick, dt); stepSpring(ty, HOME.y, 15 * quick, dt); } stepSpring(here, +rest, (rest ? 12 : 30) * quick, dt); if (!rest && here.x < 0.01) { tx.x = HOME.x; ty.x = HOME.y; }
  stepSpring(lift, +!!drag?.moved, 24 * quick, dt); tile.style.setProperty('--lift', lift.x); show(tile, here.x * (1 - box.fold), 3); tile.style.transform = `translate(${tx.x}px, ${ty.x}px) scale(${lerp(0.9, 1, here.x) + 0.03 * lift.x})`; tile.inert = !rest || box.fold > 0.5;

  const add = file ? file.vars.filter((v) => used(v)).length : 0, blank = file?.vars.find((v) => !v.value), clash = file?.vars.find((v) => taken(v)), dark = isDark() ? 'Dark' : '', set = ready();
  now.set(past ? `${plural(past.added)} added` : !file ? plural(current.length) : set ? `${plural(file.vars.length)} found` : 'Reading the file');
  hint.set(past ? `${current.length} in total` : !file ? 'Production' : !set ? '.env' : blank ? `${blank.key} needs a value` : clash ? `${clash.key} ${clash.replace ? 'gets the new value' : 'keeps its current value'}` : 'None of them are set yet'); now.tick(dt, quick); hint.tick(dt, quick);
  const face = doneFor ? ['done', `${icon('check')}Added`] : past ? ['undo', `${icon('arrow-counter-clockwise')}Undo`] : ['ready', `Add ${plural(add)}`], can = !!past || !!(set && add), full = !past || doneFor > 0;
  if (can) go.set(face[1], face[0] + dark); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#go').disabled = doneFor > 0 || !can;
  // Full width while there is something to add, then it shrinks to a small Undo and the status comes back.
  stepSpring(bar, +can, (can ? 16 : 30) * quick, dt); if (bar.x < 0.01 && !can) wide.x = 1; else if (can) stepSpring(wide, +full, 15 * quick, dt); const w = wide.x, el = q('#go');
  el.style.width = `${lerp(104, 616, w)}px`; el.style.height = `${lerp(40, 48, w)}px`; el.style.top = `${lerp(12, 8, w) + (1 - bar.x) * 6}px`; el.style.right = `${lerp(11, 8, w)}px`; show(el, bar.x, 3);
  const clear = 1 - bar.x * clamp(w * 1.6); for (const p of [q('#now'), q('#hint')]) { p.style.opacity = clear; p.style.filter = clear > 0.99 || clear < 0.01 ? '' : `blur(${(1 - clear) * 3}px)`; }
  const going = file && set ? file.vars.filter(used) : []; for (const v of going) if (!chips.has(v.key)) { const c = document.createElement('i'), b = brand(v.key); c.style.setProperty('--c', `var(--${b ?? 'plain'})`); c.innerHTML = b ? logo(b) : mark('brackets-curly'); q('#chips').append(c); chips.set(v.key, { c, on: spring(0), x: spring(0) }); }
  let n = 0; for (const key of (file?.vars ?? []).map((v) => v.key).filter((k) => chips.has(k))) { const c = chips.get(key), on = going.some((v) => v.key === key); c.to = n * 21; if (on) n++; if (c.on.x < 0.01) c.x.x = c.to; }
  for (const [key, c] of chips) { const on = going.some((v) => v.key === key); stepSpring(c.on, +on, (on ? 18 : 30) * quick, dt); stepSpring(c.x, c.to ?? 0, 18 * quick, dt); c.c.style.transform = `translateX(${c.x.x}px) scale(${lerp(0.5, 1, c.on.x)})`; c.c.style.opacity = clamp(c.on.x); if (!on && c.on.x < 0.01) { c.c.remove(); chips.delete(key); } }
  pucks[0].set('#e8730c', 1); pucks[1].set('#2b7fff', 1); tick.ran = true;
  box.tick(dt, quick, { say: 'Environment variables', count: String(current.length), part: file ? clamp(t / (READ + 1)) * 0.75 : past ? 1 : 0, color: past ? '#30a46c' : '#2b7fff', done: !!past });
}
const vacant = spring(1);
function spotOf(dt, quick) { stepSpring(vacant, +!file, (file ? 30 : 16) * quick, dt); return vacant.x; }
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '400 13px "Geist Mono"', '500 13px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 680);
run(tick, () => ({ ...box.state, current: current.map(({ key, value }) => [key, value]), file: file && { ready: ready(), vars: file.vars.map((v) => [v.key, v.value, used(v)]) }, near, now: now.text, hint: hint.text, button: go.face()?.textContent ?? '', rows: rows.size, values: [...rows].map((r) => r.val.textContent) }));
