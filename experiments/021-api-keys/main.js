import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, glyphs, feel, show, shine, spring, still } from '../../lib/tray.js';

// Hold timing (1200 ms linear, 180 ms release) comes from https://microinteractions.dev/hold-confirm/ (MIT).
const HOLD = 1.2, RELEASE = 0.18, SHUT = 40, OPEN = 166, DAYS = 30, MOST = 4;
const GREEN = '#30a46c', BLUE = '#0a84ff', GREY = '#8f8f94', RED = '#e5484d';
const noise = (n) => { const s = Math.sin(n * 91.7 + 5) * 43758.5453; return s - Math.floor(s); };
// Keys and call counts are sample data. `quiet` is how many days ago the key was last used.
const START = [
  { name: 'Production server', live: true, secret: 'acme_live_t7Qm2xVbR9sKe4Lw4f2a', today: 48210, quiet: 0 },
  { name: 'Staging', live: false, secret: 'acme_test_Zc81pYhNd3uGa6Tj90be', today: 1284, quiet: 0 },
  { name: 'Old mobile app', live: true, secret: 'acme_live_Fk5rWn0qXe8vCi2Md71c', today: 0, quiet: 19 },
];
const NEXT = [
  { name: 'Billing worker', live: true, secret: 'acme_live_Hs3yBt6oJz9mPg1Uc58d' },
  { name: 'Data export', live: true, secret: 'acme_live_Vx2aLq7iEf4kRw0Sn36b' },
  { name: 'Partner sandbox', live: false, secret: 'acme_test_Du9jOm5cTh1zYb8Xg24e' },
];

let clock = 0, made = 0, keys = [], open = null, hold = null, asked = null;
const here = () => keys.filter((k) => !k.gone);
const box = tray(document.getElementById('tray'), [
  { icon: 'copy', text: 'Copy open key', run: () => open && copy(open), off: () => !open },
  { icon: 'eye-slash', text: 'Hide all keys', run: () => keys.forEach((k) => { k.seen = false; }), off: () => !keys.some((k) => k.seen) },
]);
box.inner.innerHTML = `<div id="keys"></div><button class="foot"><span>${icon('plus')}</span>New key</button><p id="help" hidden>Hold for 1.2 seconds to revoke this key. Letting go early cancels.</p><p id="live" role="status"></p>
  <dialog id="sure" aria-labelledby="ask"><p id="ask"></p><button value="no">Cancel</button><button value="yes">Revoke</button></dialog>`;
const q = (s) => box.inner.querySelector(s), list = q('#keys'), foot = q('.foot'), sure = q('#sure'), tell = (t) => { q('#live').textContent = t; };

function add(data, from) {
  const el = document.createElement('div');
  el.className = 'slot';
  el.style.setProperty('--c', data.live ? GREEN : BLUE);
  el.innerHTML = `<article class="sheet key"><button class="head"><span class="mark">${icon('key')}</span><b class="heading">${data.name}</b><span class="chip">${data.live ? 'Live' : 'Test'}</span></button>
    <div class="more"><div class="secret"><code class="num" aria-label="Secret key"></code><button class="see"><span></span></button><button class="copy"><span></span></button></div>
    <svg class="days" viewBox="0 0 262 34" aria-hidden="true">${`<rect width="5.2" rx="1.8"/>`.repeat(DAYS)}</svg>
    <div class="sign"></div><div class="status"></div>
    <button class="revoke" aria-label="Revoke ${data.name}" aria-describedby="help"><span class="under"></span><span class="over"><span></span></span></button></div></article>`;
  list.append(el);
  const s = (c) => el.querySelector(c), days = data.today || data.quiet;
  const k = { ...data, el, id: data.name, size: spring(from), tall: spring(SHUT), seen: false, shown: 0, copied: 0, part: 0, over: false, gone: false, done: spring(0), leave: 0, hot: spring(0),
    uses: Array.from({ length: DAYS }, (_, n) => (days && DAYS - 1 - n >= data.quiet ? (0.42 + 0.58 * noise(n + data.name.length * 9)) * (data.quiet ? clamp((DAYS - n - data.quiet) / 9 + 0.2) : 1) * ([5, 6].includes(n % 7) ? 0.55 : 1) : 0)),
    bars: [...el.querySelectorAll('rect')], body: s('.key'), more: s('.more'), head: s('.head'), code: s('code'), btn: s('.revoke'), fill: s('.over'), says: label(s('.status')), sign: glyphs(s('.sign'), ['pulse', 'clock', 'plus']), statusEl: s('.status'),
    eye: glyphs(s('.see span'), ['eye', 'eye-slash']), dup: glyphs(s('.copy span'), ['copy', 'check']), seeEl: s('.see'), copyEl: s('.copy') };
  k.grow = k.bars.map(() => spring(0));
  k.words = [label(s('.under')), label(s('.over span'))];
  k.puck = box.puck(s('.mark'), 'key');
  feel(k.head, () => { if (hold) stop(); open = open === k ? null : k; if (open !== k) k.seen = false; });
  feel(k.seeEl, () => { k.seen = !k.seen; });
  feel(k.copyEl, () => copy(k));
  feel(k.btn, (e) => { if (e.detail === 0 && !hold && !k.gone && !k.confirmed) { asked = k; q('#ask').textContent = `Revoke ${k.name}?`; sure.showModal(); } });
  // Pointer and keyboard both start the same timer.
  const inside = (e) => { const r = k.btn.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  k.btn.addEventListener('pointerdown', (e) => { if (e.button || e.ctrlKey || e.metaKey || e.altKey || hold) return; k.btn.setPointerCapture(e.pointerId); begin(k, { id: e.pointerId }); });
  k.btn.addEventListener('pointermove', (e) => { if (hold?.k !== k || hold.id !== e.pointerId) return; const on = inside(e); if (!on && hold.on) { hold.on = false; release(k); } else if (on && !hold.on) { hold.on = true; k.part = 0; k.drain = null; } });
  k.btn.addEventListener('lostpointercapture', () => { if (hold?.k === k && hold.id !== undefined) stop(); });
  k.btn.onkeydown = (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (!e.repeat && !hold) begin(k, { key: e.key }); };
  k.btn.onkeyup = (e) => { if (e.key === ' ') e.preventDefault(); if (hold?.k === k && hold.key === e.key) stop(); };
  k.btn.onblur = () => { if (hold?.k === k) stop(); };
  keys.push(k);
  return k;
}
const begin = (k, by) => { if (k.confirmed) return; hold = { k, on: true, ...by }; k.part = 0; k.drain = null; };
const release = (k) => { if (k.part > 0.25) tell('Cancelled'); k.drain = { from: k.part, t: 0 }; };
function stop() { const { k, on } = hold; hold = null; if (on && !k.confirmed) release(k); }
function revoke(k) { hold = null; k.confirmed = true; k.part = 1; k.leave = 0.55; tell(`${k.name} was revoked`); }
function copy(k) { k.copied = 1.5; navigator.clipboard?.writeText(k.secret).catch(() => {}); tell('Copied'); }
sure.onclick = (e) => { const v = e.target.value; if (!v) return; sure.close(); if (v === 'yes' && asked) revoke(asked); asked = null; };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && hold) { e.preventDefault(); stop(); } });
addEventListener('blur', () => { if (hold) stop(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && hold) stop(); });
document.addEventListener('scroll', () => { if (hold) stop(); }, true);
feel(foot, () => {
  if (here().length >= MOST) return;
  const k = add({ ...NEXT[made++ % NEXT.length], today: 0, quiet: 0 }, 0);
  if (open) open.seen = false;
  k.fresh = true;
  k.seen = true;
  open = k;
});

function tick(dt) {
  const quick = still() ? 1000 : 1;
  clock += dt;
  for (const k of [...keys]) {
    const isOpen = open === k && !k.gone, holding = hold?.k === k && hold.on;
    if (holding) { k.part = Math.min(1, k.part + dt / HOLD); if (k.part >= 1) revoke(k); }
    else if (k.drain) {
      k.drain.t += dt / RELEASE * quick;
      k.part = k.drain.from * (1 - clamp(k.drain.t)) ** 3;
      if (k.drain.t >= 1) { k.drain = null; k.part = 0; }
    }
    if (k.confirmed && !k.gone) { k.leave -= dt * quick; if (k.leave <= 0) { k.gone = true; if (open === k) open = null; } }
    stepSpring(k.tall, isOpen ? OPEN : SHUT, 17 * quick, dt);
    stepSpring(k.size, +!k.gone, 17 * quick, dt);
    const o = clamp((k.tall.x - SHUT) / (OPEN - SHUT));
    k.body.style.height = `${k.tall.x}px`;
    k.el.style.height = `${(k.tall.x + 5) * k.size.x}px`;
    show(k.el, clamp(k.size.x * 1.3 - 0.3), 4);
    k.el.inert = k.gone;
    show(k.more, clamp(o * 1.5 - 0.5), 4);
    k.more.inert = !isOpen;
    k.head.ariaExpanded = isOpen;
    k.el.style.setProperty('--o', o);

    // The hidden middle of the key turns over one character at a time.
    k.shown = still() ? +k.seen : clamp(k.shown + (k.seen ? dt : -dt) / 0.42);
    const edge = k.shown * 17, slot = Math.floor(clock * 24);
    const text = [...k.secret].map((c, n) => (n < 10 || n > 25 || n - 10 < edge - 1 ? c : n - 10 < edge ? 'x7Kq3Rm9Tz'[Math.floor(noise(n * 7 + slot) * 10)] : '•')).join('');
    if (k.code.textContent !== text) k.code.textContent = text;
    k.eye(k.seen ? 'eye-slash' : 'eye', quick, dt);
    k.seeEl.ariaLabel = k.seen ? 'Hide key' : 'Show key';
    k.copied = Math.max(0, k.copied - dt);
    k.dup(k.copied ? 'check' : 'copy', quick, dt);
    k.copyEl.ariaLabel = 'Copy key';
    k.copyEl.style.setProperty('--ok', +!!k.copied);

    // Holding runs through the last 30 days and takes each one away.
    stepSpring(k.done, +!!k.confirmed, 14 * quick, dt);
    k.bars.forEach((b, n) => {
      const eaten = clamp(k.part * DAYS - n);
      stepSpring(k.grow[n], +isOpen, (still() ? 1000 : 26 - n * 0.55), dt);
      const h = Math.max(3, k.uses[n] * 34 * k.grow[n].x * (1 - eaten * 0.45) * (1 - k.done.x));
      b.setAttribute('x', n * 8.855);
      b.setAttribute('y', 34 - h);
      b.setAttribute('height', h);
      b.style.fill = `color-mix(in oklab, ${k.uses[n] ? 'var(--c)' : 'color-mix(in oklab, var(--ink) 13%, var(--card))'}, ${RED} ${eaten * 100}%)`;
    });
    k.says.set(k.fresh ? 'Not used yet' : k.quiet ? `Unused for ${k.quiet} days` : `${k.today.toLocaleString('en-US')} calls today`);
    k.says.tick(dt, quick);
    k.sign(k.fresh ? 'plus' : k.quiet ? 'clock' : 'pulse', quick, dt);
    shine(k.statusEl, clock, k.quiet || k.fresh ? 0 : 1);

    const verb = k.confirmed ? 'Revoked' : holding ? 'Keep holding' : 'Hold to revoke';
    k.words.forEach((w) => { w.set(verb); w.tick(dt, quick); });
    stepSpring(k.hot, +(holding || !!k.confirmed), 28 * quick, dt);
    k.btn.style.setProperty('--w', k.hot.x);
    k.fill.style.clipPath = `inset(0 ${(1 - k.part) * 100}% 0 0 round 8px)`;
    k.puck.set(k.live ? GREEN : BLUE, k.uses.reduce((n, u) => n + +!!u, 0) / DAYS);
    if (k.gone && k.size.x < 0.004) { k.el.remove(); k.puck.drop(); keys = keys.filter((j) => j !== k); }
  }
  const n = here().length, live = here().filter((k) => k.live).length, risk = hold?.k.part ?? 0;
  foot.disabled = n >= MOST;
  box.tick(dt, quick, { say: 'API keys', count: String(n), part: n / MOST, color: `color-mix(in oklab, ${live ? GREEN : GREY}, ${RED} ${risk * 100}%)`, done: false });
}
await document.fonts.load('500 13px Allo');
START.forEach((k) => add(k, 1));
open = keys[0];
open.tall.x = OPEN;
open.grow.forEach((g) => { g.x = 1; });
run(tick, () => ({ ...box.state, keys: here().map((k) => k.name), open: open?.name ?? null, part: hold?.k.part ?? open?.part ?? 0, code: open?.code.textContent, status: open?.says.text }));
