import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { fit } from '../../lib/stage.js';
import { isDark } from '../../lib/theme.js';
import { tray, feel, show, spring, still } from '../../lib/tray.js';
import { mark } from './icons.js';
import { FILES, START, matches, ruleFor, left, scopes } from './model.js';

// Pick a file up and the .gitignore offers every way to write the rule. Pointing at one shows what it would catch.
const ROW = 33, TREE = ['dist/', 'dist/app.css', 'dist/app.js', 'logs/', 'logs/access.log', 'src/', 'src/index.js', 'src/search.js', ...FILES.filter((f) => !f.includes('/'))];
const LOOK = (p) => (p.endsWith('/') ? ['folder', 'dir'] : p.endsWith('.js') ? ['file-js', 'js'] : p.endsWith('.css') ? ['file-css', 'css'] : p.endsWith('.log') ? ['file-text', 'log'] : p.startsWith('.env') ? ['file-dashed', 'env'] : p.endsWith('.json') ? ['brackets-curly', 'js'] : ['file-text', 'doc']);
const short = (p) => p.replace(/\/$/, '').split('/').at(-1), plural = (n) => `${n} file${n === 1 ? '' : 's'}`, under = (p) => (p.endsWith('/') ? FILES.filter((f) => f.startsWith(p)) : [p]);
let rules = [...START], saved = [...START], past = null, pick = null, aim = -1, over = null, overRule = null, doneFor = 0, clock = 0;
const dirty = () => rules.join() !== saved.join(), gone = (p, list = rules) => under(p).every((f) => ruleFor(list, f));
const catches = (rule) => left(rules).filter((f) => matches(rule, f));
function add(rule) { if (!rules.includes(rule)) rules = [...rules, rule]; past = null; fresh = rule; freshFor = 0.9; }
function press() { if (doneFor) return; if (past) { rules = [...past]; saved = [...past]; past = null; } else if (dirty()) { past = saved; saved = [...rules]; doneFor = 1.2; } }
let fresh = null, freshFor = 0;

const box = tray(document.getElementById('tray'), [
  { icon: 'copy', text: 'Copy the rules', run: () => navigator.clipboard?.writeText(`${rules.join('\n')}\n`).catch(() => {}) },
  { icon: 'arrow-counter-clockwise', text: 'Undo changes', run: () => { rules = [...saved]; }, off: () => !dirty() },
]);
const GRIP = `<svg class="grip" viewBox="0 0 9 14" aria-hidden="true">${[2, 7, 12].map((y) => `<circle cx="2" cy="${y}" r="1.3"/><circle cx="7" cy="${y}" r="1.3"/>`).join('')}</svg>`;
box.inner.innerHTML = `<div id="panes"><article class="sheet" id="tree" aria-label="Untracked files"></article><article class="sheet" id="rules"><i class="kind">${mark('file-text')}</i><h2>.gitignore</h2><p id="tell"></p><button id="go" class="btn"></button><div id="list"><div id="spot"><svg aria-hidden="true"><rect x="1" y="1" rx="10" style="width:calc(100% - 2px);height:calc(100% - 2px)"/></svg><p>Drag a file here</p></div></div><div id="zones"></div></article></div>
  <article class="sheet" id="act"><p id="now" role="status"></p><p id="hint"></p></article><div id="ghost" aria-hidden="true"></div>`;
const q = (x) => box.inner.querySelector(x), tree = q('#tree'), ghost = { el: q('#ghost'), on: spring(0), x: 0, y: 0 };
const at = (e) => { const b = box.inner.getBoundingClientRect(), z = b.width / box.inner.offsetWidth; return { x: (e.clientX - b.x) / z, y: (e.clientY - b.y) / z }; };
const drop = () => { pick = null; aim = -1; };
const rows = TREE.map((path, i) => {
  const el = document.createElement('button'), [glyph, c] = LOOK(path), deep = path.includes('/') && !path.endsWith('/'); el.className = 'row'; el.dataset.grab = ''; el.style.setProperty('--x', `${deep ? 54 : 29}px`); el.innerHTML = `${GRIP}<div class="in"><i class="kind" style="--c:var(--${c})">${mark(glyph)}</i><b>${short(path)}</b></div><code></code>`; tree.append(el);
  const r = { path, el, code: el.querySelector('code'), y: spring(8 + i * ROW), on: spring(1), off: spring(0), hot: spring(0), aim: spring(0) };
  el.onpointerenter = (e) => { if (e.pointerType === 'mouse') over = path; }; el.onpointerleave = () => { if (over === path) over = null; };
  el.addEventListener('pointerdown', (e) => { if (e.button || (pick && pick.drag) || gone(path)) return; el.setPointerCapture(e.pointerId); pick = { path, pointer: e.pointerId, from: at(e), drag: false, scopes: scopes(path) }; aim = -1; build(); });
  el.addEventListener('pointermove', (e) => {
    if (pick?.pointer !== e.pointerId) return; const p = at(e); if (Math.hypot(p.x - pick.from.x, p.y - pick.from.y) > 4) pick.drag = true; ghost.x = p.x; ghost.y = p.y;
    if (pick.drag) aim = zones.findIndex((z) => { const b = z.el.getBoundingClientRect(); return e.clientX > b.left && e.clientX < b.right && e.clientY > b.top - 4 && e.clientY < b.bottom + 4; });
  });
  el.addEventListener('pointerup', (e) => { if (pick?.pointer !== e.pointerId) return; pick.pointer = null; if (!pick.drag) return; if (aim >= 0) add(pick.scopes[aim].rule); drop(); });
  el.addEventListener('pointercancel', drop);
  el.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (gone(path)) return; pick = { path, scopes: scopes(path), drag: false, pointer: null, keys: true }; aim = -1; build(); });
  return r;
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && pick) { const r = rows.find((x) => x.path === pick.path); drop(); r.el.focus(); } });
addEventListener('pointerdown', (e) => { if (pick && !pick.drag && !e.target.closest('.zone, .row')) drop(); });

let zones = [];
function build() {
  q('#zones').innerHTML = ''; ghost.el.innerHTML = `<i class="kind" style="--c:var(--${LOOK(pick.path)[1]})">${mark(LOOK(pick.path)[0])}</i>${short(pick.path)}`;
  zones = pick.scopes.map((s, i) => {
    const el = document.createElement('button'), n = catches(s.rule).length; el.className = 'zone'; el.innerHTML = `<svg aria-hidden="true"><rect x="1" y="1" rx="10" style="width:calc(100% - 2px);height:calc(100% - 2px)"/></svg><div><b>${s.text}</b><code>${s.rule}</code><span>${plural(n)}</span></div>`;
    el.onpointerenter = () => { if (!pick?.drag) aim = i; }; el.onpointerleave = () => { if (!pick?.drag) aim = -1; }; el.onfocus = () => { aim = i; }; el.onclick = () => { if (!pick) return; add(s.rule); drop(); }; q('#zones').append(el); return { el, on: spring(0) };
  });
}
const lines = new Map();
function line(rule) {
  const el = document.createElement('div'); el.className = 'rule'; el.innerHTML = `<i></i><code>${rule}</code><span></span><button aria-label="Remove ${rule}">${icon('x')}</button>`; q('#list').append(el);
  const l = { el, y: spring(0), on: spring(0), hot: spring(0), fresh: spring(0), bar: spring(0), placed: false }; feel(el.querySelector('button'), () => { if (rules.includes(rule)) { rules = rules.filter((r) => r !== rule); past = null; } });
  el.onpointerenter = () => { overRule = rule; }; el.onpointerleave = () => { if (overRule === rule) overRule = null; }; return l;
}
const now = label(q('#now')), hint = label(q('#hint')), tell = label(q('#tell')), open = spring(0), tall = spring(0), spot = spring(1), low = spring(37 * START.length), pucks = [box.puck(tree, 'stack'), box.puck(q('#rules'), 'eye-slash')];
const go = button(q('#go'), { ready: ['#e6f0ff', '#1f5fd0', '#cfe0fd'], readyDark: ['#1a2840', '#8ab6ff', '#273c60'], undo: ['#f4f4f6', '#55555c', '#ececef'], undoDark: ['#2a2a2e', '#b9b9c0', '#37373c'], done: ['#e6f6ec', '#1c7a45', '#c3e9d1'], doneDark: ['#17301f', '#6fd394', '#23492f'] }, 'ready'), ask = spring(0);
q('#go').addEventListener('click', press);

function tick(dt) {
  const quick = still() ? 1000 : 1; clock += dt; doneFor = Math.max(0, doneFor - dt); freshFor = Math.max(0, freshFor - dt);
  const rule = pick ? pick.scopes[aim]?.rule : overRule, lit = rule ? (pick ? catches(rule) : FILES.filter((f) => matches(rule, f))) : []; let y = 8;
  for (const r of rows) {
    const off = gone(r.path), hidden = gone(r.path, saved), held = pick?.path === r.path, why = ruleFor(rules, under(r.path)[0]), near = lit.length && under(r.path).every((f) => lit.includes(f));
    stepSpring(r.on, +!hidden, (hidden ? 24 : 16) * quick, dt); stepSpring(r.y, y, 17 * quick, dt); if (!hidden) y += ROW;
    stepSpring(r.off, +(off && !near), 18 * quick, dt); stepSpring(r.hot, +((over === r.path && !pick && !off) || held), 26 * quick, dt); stepSpring(r.aim, +!!near, 26 * quick, dt);
    const t = near ? rule : off ? why : null; if (t && r.code.textContent !== t) r.code.textContent = t;
    r.el.style.transform = `translateY(${r.y.x}px)`; show(r.el, r.on.x, 2); for (const k of ['off', 'hot', 'aim']) r.el.style.setProperty(`--${k}`, r[k].x); r.el.disabled = off; r.el.inert = hidden; r.el.ariaLabel = off ? `${r.path}, ignored by ${why}` : `Ignore ${r.path}`;
  }
  const size = Math.max(y + 8, 8 + 46 + rules.length * 37 + 12, 228); stepSpring(tall, size, 17 * quick, dt); if (!tall.set) { tall.set = true; tall.x = size; } tree.style.height = q('#rules').style.height = `${tall.x}px`;
  stepSpring(open, +!!pick, 24 * quick, dt); show(q('#zones'), open.x, 4); q('#zones').style.transform = `translateY(${(1 - open.x) * 8}px)`; q('#zones').inert = !pick; if (pick?.keys && open.x > 0.3) { pick.keys = false; zones[0].el.focus(); } show(q('#list'), 1 - open.x, 4); q('#list').inert = !!pick;
  zones.forEach((z, i) => { stepSpring(z.on, +(aim === i), 28 * quick, dt); z.el.style.setProperty('--on', z.on.x); });
  rules.forEach((r, i) => { if (!lines.has(r)) lines.set(r, line(r)); const l = lines.get(r); if (!l.placed) { l.placed = true; l.y.x = i * 37; if (!clock) l.on.x = 1; } stepSpring(l.y, i * 37, 18 * quick, dt); const n = FILES.filter((f) => matches(r, f)).length, t = r === START[0] ? 'Packages' : plural(n); l.el.children[0].textContent = i + 1; l.el.children[2].textContent = t; });
  stepSpring(low, rules.length * 37, 18 * quick, dt); stepSpring(spot, +!past, 22 * quick, dt); const room = tall.x - 46 - low.x - 7 - 9; q('#spot').style.cssText = `transform:translateY(${low.x + 7}px);height:${Math.max(0, room)}px`; show(q('#spot'), spot.x * clamp((room - 36) / 30), 2);
  for (const [r, l] of lines) {
    const on = rules.includes(r); stepSpring(l.on, +on, 20 * quick, dt); stepSpring(l.hot, +(overRule === r), 26 * quick, dt); stepSpring(l.fresh, +(fresh === r && freshFor > 0), (freshFor > 0 ? 30 : 8) * quick, dt); l.el.inert = !on; if (!on && l.on.x < 0.01) { l.el.remove(); lines.delete(r); if (overRule === r) overRule = null; continue; }
    l.el.style.transform = `translate(${(1 - l.on.x) * -8}px, ${l.y.x}px)`; show(l.el, l.on.x, 3); l.el.style.setProperty('--hot', l.hot.x); l.el.style.setProperty('--new', l.fresh.x);
    // Saving clears the bars from the top line down.
    const row = rules.indexOf(r); stepSpring(l.bar, +(on && (!saved.includes(r) || (doneFor > 0 && !past?.includes(r) && 1.2 - doneFor < 0.1 + row * 0.07))), 22 * quick, dt); l.el.style.setProperty('--bar', l.bar.x);
  }
  stepSpring(ghost.on, +!!pick?.drag, 30 * quick, dt); show(ghost.el, ghost.on.x, 3); ghost.el.style.transform = `translate(${ghost.x + 17}px, ${ghost.y + 7}px) scale(${lerp(0.85, 1, ghost.on.x)})`; ghost.el.style.transformOrigin = '0 50%';
  const seen = left(rules).length, dark = isDark() ? 'Dark' : '', hid = FILES.length - seen;
  tell.set(pick ? 'Choose what to ignore' : `${rules.length} rule${rules.length === 1 ? '' : 's'}`); tell.tick(dt, quick);
  now.set(`${plural(seen)} to commit`); hint.set(past ? 'Git no longer lists the rest' : hid ? `${plural(hid)} ignored` : 'Nothing ignored yet'); now.tick(dt, quick); hint.tick(dt, quick);
  const can = !!past || dirty(), face = doneFor ? ['done', `${icon('check')}Saved`] : past ? ['undo', `${icon('arrow-counter-clockwise')}Undo`] : ['ready', 'Save'];
  stepSpring(ask, +(can && !pick), 24 * quick, dt); if (can || ask.x < 0.01) go.set(face[1], face[0] + dark); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#go').disabled = doneFor > 0 || !can; show(q('#go'), ask.x, 2);
  pucks[0].set('#2b7fff', 1); pucks[1].set('#e8730c', 1);
  box.tick(dt, quick, { say: 'Untracked files', count: String(seen), part: clamp(hid / 5), color: past ? '#30a46c' : '#2b7fff', done: !!past });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '400 13px "Geist Mono"', '500 13px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 800);
run(tick, () => ({ ...box.state, rules: [...rules], saved: [...saved], left: left(rules), picked: pick?.path ?? null, aim, lit: rows.filter((r) => r.aim.x > 0.5).map((r) => r.path), rows: rows.filter((r) => r.on.x > 0.5).length, now: now.text, hint: hint.text, button: go.face().textContent, zones: pick ? pick.scopes.map((s) => s.rule) : [] }));
