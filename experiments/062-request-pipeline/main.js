import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { button } from '../../lib/button.js';
import { fit } from '../../lib/stage.js';
import { isDark } from '../../lib/theme.js';
import { tray, feel, show, spring, still } from '../../lib/tray.js';
import { START, REQUESTS, REASON, send } from './model.js';

const W = 852, CARD = 152, GAP = 13, LEFT = 20, LINE = 224, LEG = 0.5, slot = (i) => LEFT + i * (CARD + GAP), middle = (i) => slot(i) + CARD / 2;
const STEPS = { limit: ['gauge', 'Rate limit', 'rateLimit(5)'], login: ['key', 'Login check', 'requireLogin'], check: ['list-checks', 'Body check', 'requireName'], json: ['text-t', 'JSON parser', 'express.json()'], create: ['plus', 'Create project', '(req, res) => …'] };
const KINDS = { valid: 'Logged in', anon: 'No token', sixth: '6th this minute' };
let order = [...START], kind = 'valid', trip = null, drag = null, over = null, clock = 0;
const busy = () => !!trip && !trip.done, clear = () => { if (!busy()) trip = null; };
function move(id, to) { const next = order.filter((x) => x !== id); next.splice(to, 0, id); if (next.join() !== order.join()) { order = next; clear(); } }
function press() { if (!busy()) trip = { ...send(order, REQUESTS[kind]), at: -0.55, done: false }; }

const box = tray(document.getElementById('tray'), [{ icon: 'arrow-counter-clockwise', text: 'Reset the order', run: () => { order = [...START]; trip = null; }, off: () => busy() || order.join() === START.join() }]);
const GRIP = `<svg viewBox="0 0 10 15" aria-hidden="true">${[2, 7.5, 13].map((y) => `<circle cx="2" cy="${y}" r="1.45"/><circle cx="8" cy="${y}" r="1.45"/>`).join('')}</svg>`;
box.inner.innerHTML = `<article class="sheet" id="pipe"><svg id="track" width="${W}" height="268" aria-hidden="true"><path d="M0 ${LINE}H${W}" stroke="var(--dull)"/><path id="gone"/>${Object.keys(STEPS).map(() => '<g><path/><circle r="5"/></g>').join('')}</svg>
  ${Object.entries(STEPS).map(([id, [glyph, name, code]]) => `<${id === 'create' ? 'div' : 'button data-grab aria-describedby="keys"'} class="step"><i class="mark">${icon(glyph)}</i>${id === 'create' ? '' : GRIP}<b>${name}</b><span class="code">${code}</span><span class="what"></span></${id === 'create' ? 'div' : 'button'}>`).join('')}<div id="req">POST /projects</div></article>
  <div id="low"><article class="sheet"><h2>Request so far</h2><span class="field" style="top:36px">req.user</span><span class="val" style="top:36px"></span><span class="field" style="top:61px">req.body</span><span class="val" style="top:61px"></span></article><article class="sheet"><h2>Response</h2><p id="status" role="status"></p><p id="why"></p></article></div>
  <article class="sheet" id="act"><div class="seg" id="kinds" role="radiogroup" aria-label="Request to send"><i></i>${Object.entries(KINDS).map(([, n]) => `<button role="radio">${n}</button>`).join('')}</div><p id="now"></p><button id="go" class="btn"></button></article><p id="keys" class="hide">Left and Right move it.</p>`;
const q = (x) => box.inner.querySelector(x), all = (x) => [...box.inner.querySelectorAll(x)], nodes = all('#track g');
const steps = Object.fromEntries(all('.step').map((el, i) => {
  const id = Object.keys(STEPS)[i], s = { id, el, x: spring(0), hit: spring(0), lift: spring(0), hot: spring(0), what: label(el.querySelector('.what')), node: nodes[i] };
  if (id === 'create') return [id, s];
  const at = (e) => { const r = q('#pipe').getBoundingClientRect(); return ((e.clientX - r.x) / r.width) * W; };
  el.onpointerenter = () => { over = id; }; el.onpointerleave = () => { if (over === id) over = null; };
  el.addEventListener('pointerdown', (e) => { if (e.button || busy() || drag) return; el.setPointerCapture(e.pointerId); drag = { id, pointer: e.pointerId, from: at(e), home: slot(order.indexOf(id)), was: [...order], x: slot(order.indexOf(id)) }; });
  el.addEventListener('pointermove', (e) => { if (drag?.pointer !== e.pointerId) return; drag.x = clamp(drag.home + at(e) - drag.from, slot(0) - 10, slot(3) + 10); move(id, Math.round((drag.x - LEFT) / (CARD + GAP))); });
  el.addEventListener('pointerup', (e) => { if (drag?.pointer === e.pointerId) drag = null; }); el.addEventListener('pointercancel', () => { if (drag) { order = drag.was; drag = null; } });
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || busy()) return; e.preventDefault(); move(id, clamp(order.indexOf(id) + d, 0, 3)); });
  return [id, s];
}));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { order = drag.was; drag = null; } });
const kinds = all('#kinds button').map((el, i) => { const id = Object.keys(KINDS)[i]; feel(el, () => { if (!busy() && kind !== id) { kind = id; trip = null; } }); return { id, el, on: spring(+!i) }; }), thumb = { x: spring(0), w: spring(0) };
const vals = all('.val').map((el) => ({ el, text: label(el), has: spring(0) })), status = label(q('#status')), why = label(q('#why')), now = label(q('#now')), here = spring(0), bad = spring(0), fall = spring(0);
const pucks = [box.puck(q('.step .mark'), 'swap'), box.puck(q('#kinds'), 'paper-plane-tilt')];
const go = button(q('#go'), { ready: ['#1f1f1f', '#ffffff', '#1f1f1f'], readyDark: ['#f1f1f2', '#1a1a1c', '#f1f1f2'], busy: ['#e8f1ff', '#1f5fd0', '#cfe0fd'], busyDark: ['#1a2840', '#8ab6ff', '#273c60'] }, 'ready');
q('#go').addEventListener('click', press);

function tick(dt) {
  clock += dt; const quick = still() ? 1000 : 1, last = trip ? trip.trace.length - 1 : 0;
  if (trip && !trip.done) { trip.at += dt / (still() ? 0.0001 : LEG); if (trip.at >= last + 0.35) { trip.at = last; trip.done = true; } }
  const line = [...order, 'create'], reached = trip ? Math.min(last, Math.floor(trip.at + 0.12)) : -1, failed = trip && trip.status >= 400, ended = !!trip?.done, stopped = trip && failed && trip.at >= last - 0.02;
  for (const s of Object.values(steps)) {
    const i = line.indexOf(s.id), held = drag?.id === s.id; if (!tick.ran) s.x.x = slot(i);
    if (held) { s.x.x = drag.x; s.x.v = 0; } else stepSpring(s.x, slot(i), 17 * quick, dt);
    const hit = reached >= i, halt = stopped && i === last;
    stepSpring(s.hit, +hit, 16 * quick, dt); stepSpring(s.lift, +held, 24 * quick, dt); stepSpring(s.hot, +(over === s.id || held), 24 * quick, dt);
    const tone = halt ? 'var(--stop)' : 'var(--ok)'; s.el.style.setProperty('--tone', tone); for (const k of ['hit', 'lift', 'hot']) s.el.style.setProperty(`--${k}`, s[k].x);
    s.what.set(halt ? (trip.status === 500 ? 'Throws an error' : `Answers ${trip.status}`) : hit ? (s.id === 'create' ? 'Answers 201' : 'Passes it on') : ended ? 'Never runs' : ''); s.what.tick(dt, quick);
    s.el.style.transform = `translate(${s.x.x}px, ${-4 * s.lift.x}px) scale(${1 + 0.015 * s.lift.x})`; s.el.style.zIndex = held || s.lift.x > 0.02 ? 2 : 0; if (s.id !== 'create') s.el.ariaLabel = `${STEPS[s.id][1]}, ${i + 1} of 4`;
    const [stem, dot] = s.node.children, cx = s.x.x + CARD / 2; stem.setAttribute('d', `M${cx} 184V${LINE - 6}`); dot.setAttribute('cx', cx); dot.setAttribute('cy', LINE); s.node.style.stroke = s.hit.x > 0.4 ? tone : 'var(--dull)';
  }
  tick.ran = true;
  // The request waits at each step for a moment, and drops off the line where it gets stopped.
  const a = trip ? trip.at : -0.55, whole = Math.floor(a), part = smooth(clamp((a - whole - 0.12) / 0.76)), px = trip ? (a < 0 ? lerp(-70, middle(0), smooth(clamp((a + 0.55) / 0.55))) : lerp(middle(whole), middle(Math.min(whole + 1, last)), whole >= last ? 0 : part)) : -70;
  stepSpring(here, +!!trip, 26 * quick, dt); stepSpring(bad, +!!stopped, 20 * quick, dt); stepSpring(fall, +!!stopped, 14 * quick, dt);
  if (trip) tick.px = px; const shown = tick.px ?? -70; show(q('#req'), here.x, 3); q('#req').style.setProperty('--bad', bad.x); q('#req').style.transform = `translate(${shown - 59}px, ${LINE - 16 + fall.x * 13}px)`;
  q('#gone').setAttribute('d', `M0 ${LINE}H${Math.max(0, shown)}`); q('#gone').style.cssText = `stroke:${failed && stopped ? 'var(--stop)' : trip?.done ? 'var(--ok)' : 'var(--go)'};opacity:${here.x}`;

  const seen = reached >= 0 ? trip.trace[reached] : { user: null, body: null };
  [[vals[0], seen.user && `'${seen.user}'`], [vals[1], seen.body && `{ name: '${seen.body}' }`]].forEach(([v, text]) => { v.text.set(text || 'undefined'); v.text.tick(dt, quick); stepSpring(v.has, +!!text, 20 * quick, dt); v.el.style.setProperty('--has', v.has.x); });
  const answered = trip && (stopped || ended); q('#status').style.setProperty('--tint', !answered ? 'var(--quiet)' : failed ? 'var(--stop)' : 'var(--ok)');
  status.set(answered ? `${trip.status} ${REASON[trip.status]}` : trip ? 'Waiting' : 'Not sent yet'); why.set(answered ? trip.data.error ?? `{ name: '${trip.data.name}' }` : ''); status.tick(dt, quick); why.tick(dt, quick);
  const unread = ended && trip.status === 500; now.set(unread ? 'The body check ran before the JSON parser' : ended ? `Ran ${trip.trace.length} of 5 steps` : trip ? 'Running the steps in order' : 'Drag the steps to reorder them'); now.tick(dt, quick);
  const chosen = kinds.find((k) => k.id === kind).el; for (const k of kinds) { stepSpring(k.on, +(k.id === kind), 24 * quick, dt); k.el.style.setProperty('--on', k.on.x); k.el.ariaChecked = k.id === kind; k.el.disabled = busy(); }
  if (!thumb.w.x) { thumb.x.x = chosen.offsetLeft; thumb.w.x = chosen.offsetWidth; } stepSpring(thumb.x, chosen.offsetLeft, 22 * quick, dt); stepSpring(thumb.w, chosen.offsetWidth, 22 * quick, dt); q('#kinds i').style.cssText = `width:${thumb.w.x}px;transform:translateX(${thumb.x.x}px)`;
  const dark = isDark() ? 'Dark' : ''; go.set(busy() ? `${icon('paper-plane-tilt')}Sending` : trip ? `${icon('arrow-clockwise')}Send again` : `${icon('paper-plane-tilt')}Send`, (busy() ? 'busy' : 'ready') + dark); go.tick(still() || dark !== tick.dark ? 1 : dt); tick.dark = dark; q('#go').disabled = busy();
  const color = answered ? (failed ? '#f08c00' : '#30a46c') : '#2b7fff'; pucks[0].set(color, 1); pucks[1].set('#2b7fff', 1);
  box.tick(dt, quick, { say: 'Request pipeline', count: 'server.js', part: trip ? clamp((trip.at + 1) / 5) : 0, color, done: ended && !failed });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '400 13px "Geist Mono"', '500 13px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 900);
run(tick, () => ({ ...box.state, order: [...order], kind, busy: busy(), result: trip?.done ? { status: trip.status, data: trip.data, ran: trip.trace.map((t) => t.id) } : null, status: status.text, why: why.text, now: now.text, what: [...order, 'create'].map((id) => steps[id].what.text), vals: vals.map((v) => v.text.text), x: order.map((id) => steps[id].x.x) }));
