import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { inside } from '../../lib/stage.js';
import { isDark } from '../../lib/theme.js';
import { tray, feel, spring, still } from '../../lib/tray.js';
import { hmac, base64url, encode } from './hs256.js';

// Anyone can read and edit a token. Only someone with the secret can sign it again.
const SECRET = 'sample-secret-for-this-demo-only', ISSUED = Date.UTC(2026, 11, 31, 7) / 1000, COLS = 37, CW = 9.14, LH = 23;
const ROLES = ['viewer', 'editor', 'admin'], LASTS = [[900, '15 min'], [3600, '1 hour'], [86400, '1 day']];
const START = { role: 'viewer', last: 3600 };
let claims = { ...START }, signature = '', over = null, clock = 0;

const header = '{"alg":"HS256","typ":"JWT"}', payload = () => JSON.stringify({ sub: '1024', role: claims.role, iat: ISSUED, exp: ISSUED + claims.last });
const unsigned = () => `${encode(header)}.${encode(payload())}`, proof = () => base64url(hmac(SECRET, unsigned())), token = () => `${unsigned()}.${signature}`;
const sign = () => { signature = proof(); };
sign();
const valid = () => signature === proof();
function answer() { // what a server that checks the token would reply
  if (!valid()) return ['401', 'Signature doesn’t match', 'bad'];
  return claims.role === 'admin' ? ['200', 'Admins can open billing', 'good'] : ['403', 'Only admins can open billing', 'bad'];
}
// Base64 packs 3 bytes into 4 characters, so each claim sits in an exact run of the token.
function ranges() {
  const out = {}, start = encode(header).length + 1, find = (json, name, from) => { const a = json.indexOf(`"${name}"`), end = json.slice(a).search(/[,}]/) + a; return [from + Math.floor((a * 4) / 3), from + Math.ceil((end * 4) / 3)]; };
  out.alg = find(header, 'alg', 0); for (const k of ['sub', 'role', 'exp']) out[k] = find(payload(), k, start); return out;
}

const box = tray(document.getElementById('tray'), [
  { icon: 'copy', text: 'Copy token', run: () => navigator.clipboard?.writeText(token()).catch(() => {}) },
  { icon: 'arrow-counter-clockwise', text: 'Reset', run: () => { claims = { ...START }; sign(); }, off: () => valid() && claims.role === START.role && claims.last === START.last },
]);
const seg = (name, items) => `<div class="seg" role="radiogroup" aria-label="${name}" data-k="${name}"><i></i>${items.map((t) => `<button role="radio">${t}</button>`).join('')}</div>`;
const row = (k, color, rest) => `<div class="row" data-k="${k}" style="--c:var(--${color})"><code>${k}</code>${rest}</div>`;
box.inner.innerHTML = `<article class="sheet" id="token"><div id="text" role="img"></div></article>
  <article class="sheet" id="claims">${row('alg', 'head', '<p>HS256</p><small>Signing method</small>')}${row('sub', 'load', '<p>1024</p><small>User ID</small>')}${row('role', 'load', seg('role', ROLES))}${row('exp', 'load', seg('exp', LASTS.map((l) => l[1])))}</article>
  <article class="sheet" id="server"><p id="asks">GET /billing</p><p id="status" role="status"></p><p id="why"></p><button id="sign" class="btn"></button></article>`;
const q = (x) => box.inner.querySelector(x), text = q('#text');
const rows = [...box.inner.querySelectorAll('.row')].map((el) => { const r = { el, k: el.dataset.k, on: spring(0) }; el.onpointerenter = (e) => { if (e.pointerType === 'mouse') over = r.k; }; el.onpointerleave = () => { over = null; }; return r; });
const pickers = [['role', (i) => { claims = { ...claims, role: ROLES[i] }; }, () => ROLES.indexOf(claims.role)], ['exp', (i) => { claims = { ...claims, last: LASTS[i][0] }; }, () => LASTS.findIndex((l) => l[0] === claims.last)]].map(([k, set, at]) => {
  const el = q(`.seg[data-k=${k}]`), items = [...el.querySelectorAll('button')].map((b, i) => { feel(b, () => set(i)); b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { const n = items[(i + d + 3) % 3]; n.b.click(); n.b.focus(); e.preventDefault(); } }; return { b, on: spring(+(i === at())) }; });
  return { key: el.firstChild, items, at, x: spring(0), w: spring(0) };
});
const status = label(q('#status')), why = label(q('#why')), KEY = icon('key'), CHECK = icon('check');
const go = button(q('#sign'), { ready: ['#1f1f1f', '#ffffff', '#1f1f1f'], readyDark: ['#f1f1f2', '#1a1a1c', '#f1f1f2'], done: ['#e6f6ec', '#1c7a45', '#c3e9d1'], doneDark: ['#17301f', '#6fd394', '#23492f'] }, 'done');
q('#sign').addEventListener('click', sign);
const pucks = [box.puck(q('#text'), 'key'), box.puck(q('.row code'), 'user-circle'), box.puck(q('#status'), 'shield-check')];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', chars = [];
text.addEventListener('pointermove', (e) => { const p = inside(text, e), n = Math.floor(p.y * 5) * COLS + Math.floor(p.x * COLS); over = Object.entries(ranges()).find(([, [a, b]]) => n >= a && n < b)?.[0] ?? null; });
text.addEventListener('pointerleave', () => { over = null; });

function tick(dt) {
  clock += dt; const quick = still() ? 1000 : 1, now = token(), dots = [now.indexOf('.'), now.lastIndexOf('.')], ok = valid(), lit = over && ranges()[over];
  while (chars.length < now.length) { const el = document.createElement('span'), i = chars.length; el.style.left = `${(i % COLS) * CW}px`; el.style.top = `${Math.floor(i / COLS) * LH}px`; text.append(el); chars.push({ el, want: null, wait: 0, left: 0, dim: spring(1), shown: '' }); }
  chars.forEach((c, i) => {
    const want = now[i] ?? '';
    if (c.want !== want) { if (c.want !== null && (i <= dots[1] || signature !== tick.signature)) { // an old signature only moves along, it never changes
      c.wait = still() ? 0 : ((i * 7) % 11) * 0.012 + (i > dots[0] ? Math.abs(i - dots[0]) * 0.0016 : 0); c.left = still() ? 0 : 0.2 + ((i * 5) % 7) * 0.025; } c.want = want; }
    let show = c.want; // changed characters flicker through a few others before they settle
    if (c.wait > 0) { c.wait -= dt; show = c.shown; } else if (c.left > 0) { c.left -= dt; show = want === '' || want === '.' ? want : ALPHABET[(Math.floor(clock * 24) * 13 + i * 29) % 64]; }
    if (c.shown !== show) { c.el.textContent = show; c.shown = show; }
    const part = i === dots[0] || i === dots[1] ? 'quiet' : i < dots[0] ? 'head' : i < dots[1] ? 'load' : ok ? 'good' : 'bad', on = lit && i >= lit[0] && i < lit[1];
    if (c.part !== part) { c.el.style.setProperty('--c', `var(--${part})`); c.part = part; }
    stepSpring(c.dim, lit && !on ? 0.32 : 1, 24 * quick, dt); c.el.style.opacity = c.dim.x;
    const cls = on ? `lit${i === lit[0] || i % COLS === 0 ? ' l' : ''}${i === lit[1] - 1 || i % COLS === COLS - 1 ? ' r' : ''}` : ''; if (c.el.className !== cls) c.el.className = cls;
  });
  tick.signature = signature;
  if (text.ariaLabel !== now) text.ariaLabel = now;
  for (const r of rows) { stepSpring(r.on, +(over === r.k), 28 * quick, dt); r.el.style.setProperty('--on', r.on.x); }
  for (const p of pickers) {
    const at = p.at(), to = p.items[at].b; if (!p.w.x) { p.x.x = to.offsetLeft; p.w.x = to.offsetWidth; } stepSpring(p.x, to.offsetLeft, 22 * quick, dt); stepSpring(p.w, to.offsetWidth, 22 * quick, dt);
    p.key.style.transform = `translateX(${p.x.x}px)`; p.key.style.width = `${p.w.x}px`; p.items.forEach((o, i) => { stepSpring(o.on, +(i === at), 22 * quick, dt); o.b.style.setProperty('--on', o.on.x); o.b.ariaChecked = i === at; o.b.tabIndex = i === at ? 0 : -1; });
  }
  const [code, reason, tone] = answer(); status.set(code); status.tick(dt, quick); why.set(reason); why.tick(dt, quick); q('#status').style.setProperty('--c', `var(--${tone})`);
  const dark = isDark() ? 'Dark' : ''; go.set(ok ? `${CHECK}Signed` : `${KEY}Sign again`, (ok ? 'done' : 'ready') + dark); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#sign').disabled = ok;
  const live = ok ? '#30a46c' : '#f08c00'; pucks[0].set('#d6409f', 1); pucks[1].set('#2b66f6', 1); pucks[2].set(live, 1);
  box.tick(dt, quick, { say: ok ? 'Valid token' : 'Changed after signing', count: 'JWT', part: ok ? 1 : 0.7, color: live, done: ok });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '400 12px "Geist Mono"', '500 14px "Geist Mono"'].map((f) => document.fonts.load(f)));
run(tick, () => ({ ...box.state, token: token(), shown: chars.map((c) => c.shown).join(''), valid: valid(), secret: SECRET, status: status.text, why: why.text, over, lit: chars.map((c, i) => (c.el.classList.contains('lit') ? i : -1)).filter((i) => i >= 0), button: go.face().textContent }));
