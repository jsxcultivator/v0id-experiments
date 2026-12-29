import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tray, pill, glyphs, feel, show, spring, still } from '../../lib/tray.js';

// Spend so far is sample data. The rest of the month follows the pace of the last week.
const DAYS = 31, TODAY = 18, WIDE = 262, TALL = 118, TOP = 700, PITCH = WIDE / (DAYS - 1 + 0.68), BAR = PITCH * 0.68;
const BLUE = '#0a84ff', AMBER = '#f08c00', GREEN = '#30a46c', LOW = 330, HIGH = 680;
const noise = (n) => { const s = Math.sin(n * 53.3 + 2) * 43758.5453; return s - Math.floor(s); };
const daily = Array.from({ length: DAYS }, (_, n) => (n < TODAY ? 10 + noise(n) * 14 + n * 0.12 : 21.5 + noise(n) * 3));
const spent = Math.round(daily.slice(0, TODAY).reduce((a, b) => a + b, 0));
const MODES = { alert: { name: 'Alert me', note: 'Nothing stops', pace: 1 }, slow: { name: 'Slow down', note: 'A third of the speed', pace: 0.33 }, pause: { name: 'Pause', note: 'Requests stop', pace: 0 } };
const y = (v) => TALL - (v / TOP) * TALL, money = (v) => `$${Math.round(v)}`;

let limit = 480, mode = 'alert', drag = null, hover = false;
const set = (v) => { limit = clamp(Math.round(v / 10) * 10, LOW, HIGH); };
function plan() {
  let sum = 0, hit = null;
  const totals = daily.map((v, n) => {
    const over = Math.max(0, sum + v - limit);
    if (over && hit === null) { hit = n; sum = limit + over * MODES[mode].pace; } else sum += hit === null ? v : v * MODES[mode].pace;
    return sum;
  });
  return { totals, hit, bill: sum };
}
const box = tray(document.getElementById('tray'), [
  { icon: 'trend-up', text: 'Fit this month', run: () => { mode = 'alert'; set(Math.ceil((daily.reduce((a, b) => a + b, 0) + 5) / 10) * 10); } },
  { icon: 'arrow-counter-clockwise', text: 'Reset', run: () => { limit = 480; mode = 'alert'; }, off: () => limit === 480 && mode === 'alert' },
]);
box.inner.innerHTML = `<article class="sheet month"><div class="chips"><span class="chip tone"></span><span class="chip num"></span></div><h2 class="name heading"></h2><div class="sign"></div><div class="status"></div>
    <div id="chart"><svg width="${WIDE}" height="${TALL}" aria-hidden="true">${'<g><rect/><rect/></g>'.repeat(DAYS)}</svg><i id="stem"></i>
    <button id="limit" role="slider" aria-label="Monthly limit" aria-valuemin="${LOW}" aria-valuemax="${HIGH}"><i></i><span class="num"></span></button><i id="dot"></i>
    <span class="axis num" style="left:0">Dec 1</span><span class="axis num" id="today">Today</span><span class="axis num" id="when"></span></div></article>
  <article class="sheet rule"><h3>At the limit</h3><div id="note"></div><div id="modes" role="radiogroup" aria-label="At the limit"><i></i>${Object.entries(MODES).map(([key, m]) => `<button role="radio" data-key="${key}">${m.name}</button>`).join('')}</div></article>`;
const q = (s) => box.inner.querySelector(s), chart = q('#chart'), line = q('#limit');
const bars = [...chart.querySelectorAll('g')].map((g, n) => { const [a, b] = g.children; for (const r of [a, b]) { r.setAttribute('x', n * PITCH); r.setAttribute('width', BAR); r.setAttribute('rx', 1.8); } return { a, b, s: spring(0), n }; });
const chip = pill(q('.tone'), { ok: ['check-circle', 'Under limit'], alert: ['bell-ringing', 'Goes over'], slow: ['gauge', 'Slows down'], pause: ['pause', 'Pauses'] }, 31);
const says = label(q('.status')), note = label(q('#note')), sign = glyphs(q('.sign'), ['calendar-blank', 'check']);
const level = spring(limit), bill = spring(0), hot = spring(0), over = spring(1), cross = spring(0), warm = spring(1), thumb = spring(0), todayOn = spring(1);
const puckA = box.puck(q('.tone .glyph'), 'gauge'), puckB = box.puck(q('.rule h3'), 'bell-ringing');
const radios = [...q('#modes').querySelectorAll('button')];
radios.forEach((el, i) => {
  feel(el, () => { mode = el.dataset.key; });
  el.onkeydown = (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const to = radios[(i + by + 3) % 3];
    mode = to.dataset.key;
    to.focus();
  };
});

// The whole plot takes the drag, so the line can be grabbed anywhere along it.
const at = (e) => { const r = chart.getBoundingClientRect(), k = r.width / WIDE; return TOP * (1 - (e.clientY - r.top) / k / TALL); };
line.onpointerdown = (e) => { if (e.button || drag) return; drag = { id: e.pointerId, off: limit - at(e), before: limit }; line.setPointerCapture(e.pointerId); };
line.onpointermove = (e) => { hover = e.pointerType === 'mouse'; if (drag?.id === e.pointerId) set(at(e) + drag.off); };
line.onpointerup = (e) => { if (drag?.id === e.pointerId) drag = null; };
line.onpointercancel = () => { if (drag) limit = drag.before; drag = null; };
line.onpointerleave = () => { hover = false; };
line.onkeydown = (e) => {
  const to = { ArrowUp: limit + 10, ArrowRight: limit + 10, ArrowDown: limit - 10, ArrowLeft: limit - 10, PageUp: limit + 50, PageDown: limit - 50, Home: LOW, End: HIGH }[e.key];
  if (to !== undefined) { e.preventDefault(); set(to); }
};
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { limit = drag.before; drag = null; } });

function tick(dt) {
  const quick = still() ? 1000 : 1, { totals, hit, bill: end } = plan(), hits = hit !== null;
  stepSpring(level, limit, (drag ? 60 : 18) * quick, dt);
  stepSpring(bill, end, 20 * quick, dt);
  stepSpring(hot, +!!(hover || drag), 28 * quick, dt);
  stepSpring(over, +hits, 22 * quick, dt);
  stepSpring(warm, +hits, 18 * quick, dt);
  if (hits) stepSpring(cross, hit, (over.x < 0.05 ? 1000 : 30) * quick, dt);
  const ly = y(level.x);
  for (const b of bars) {
    stepSpring(b.s, totals[b.n], (drag ? 40 : 20 - Math.max(0, b.n - TODAY) * 0.35) * quick, dt);
    const top = y(b.s.x), cut = clamp(top < ly - 0.4 ? ly : top, 0, TALL), ahead = b.n >= TODAY;
    b.a.setAttribute('y', cut); b.a.setAttribute('height', TALL - cut);
    b.a.style.fill = ahead ? `color-mix(in oklab, ${BLUE} 30%, var(--card))` : BLUE;
    const extra = Math.max(0, cut - top - 2.2);
    b.b.setAttribute('y', top); b.b.setAttribute('height', extra);
    b.b.style.fill = AMBER;
  }
  line.style.transform = `translateY(${ly - 14}px)`;
  line.style.setProperty('--g', hot.x);
  line.lastChild.textContent = money(level.x);
  line.ariaValueNow = limit;
  line.setAttribute('aria-valuetext', money(limit));
  const cx = cross.x * PITCH + BAR / 2;
  q('#dot').style.transform = `translate(${cx - 4.5}px, ${ly - 4.5}px) scale(${lerp(0.4, 1, over.x)})`;
  show(q('#dot'), over.x, 0);
  q('#stem').style.cssText = `left:${cx - 0.5}px;top:${ly + 5}px;height:${Math.max(0, TALL + 3 - ly - 5)}px;opacity:${over.x}`;
  const day = `Dec ${(hits ? hit : Math.round(cross.x)) + 1}`, when = q('#when');
  if (when.textContent !== day) when.textContent = day;
  when.style.transform = `translateX(${clamp(cx - when.offsetWidth / 2, 0, WIDE - when.offsetWidth)}px)`;
  show(when, over.x, 2);
  const mid = (TODAY - 1) * PITCH + BAR / 2, today = q('#today');
  today.style.transform = `translateX(${mid - today.offsetWidth / 2}px)`;
  stepSpring(todayOn, +!(hits && Math.abs(hit * PITCH + BAR / 2 - mid) < 42), 26 * quick, dt);
  show(today, todayOn.x, 2);

  const color = `color-mix(in oklab, ${GREEN}, ${AMBER} ${warm.x * 100}%)`, left = limit - end;
  q('.month').style.setProperty('--c', color);
  chip(hits ? mode : 'ok', quick, dt);
  q('.month .num').textContent = `${money(spent)} so far`;
  q('.name').textContent = `About ${money(bill.x)} this month`;
  says.set(hits ? 'Limit reached around' : 'Stays under the limit');
  says.tick(dt, quick);
  sign(hits ? 'calendar-blank' : 'check', quick, dt);
  const tail = hits ? day : `by ${money(left)}`;
  if (q('.month').dataset.tail !== tail) q('.month').dataset.tail = tail;

  note.set(MODES[mode].note);
  note.tick(dt, quick);
  const i = radios.findIndex((r) => r.dataset.key === mode);
  stepSpring(thumb, i, 24 * quick, dt);
  q('#modes i').style.transform = `translateX(${thumb.x * 100}%)`;
  radios.forEach((r, n) => { r.ariaChecked = n === i; r.tabIndex = n === i ? 0 : -1; r.style.setProperty('--on', clamp(1 - Math.abs(thumb.x - n))); });

  puckA.set(color, spent / limit);
  puckB.set(BLUE, 1);
  box.tick(dt, quick, { say: 'Spend limit', count: money(limit), part: spent / limit, color, done: false });
}
await document.fonts.load('500 13px Allo');
{ const now = plan(); bars.forEach((b) => { b.s.x = now.totals[b.n]; }); bill.x = now.bill; cross.x = now.hit; }
run(tick, () => ({ ...box.state, limit, mode, ...(({ hit, bill: b }) => ({ day: hit === null ? null : hit + 1, bill: Math.round(b) }))(plan()), spent, shown: bill.x, status: says.text }));
