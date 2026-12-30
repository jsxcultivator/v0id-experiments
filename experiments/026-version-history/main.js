import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { tray, pill, glyphs, feel, show, spring, still } from '../../lib/tray.js';

// Sample document. Every version is stored as plain text, and the changes come from comparing words.
const PEOPLE = { maya: ['Maya Chen', 'MC', '#d6409f'], priya: ['Priya Nair', 'PN', '#8e4ec6'], tomas: ['Tomás Rivera', 'TR', '#12a594'], you: ['You', 'Y', '#0a84ff'] };
const PAST = [
  ['maya', 'Dec 14, 9:12 am', 'Customers can ask for a refund within 14 days.'],
  ['maya', 'Dec 14, 9:40 am', 'Customers can ask for a refund within 14 days. Refunds go back to the original card.'],
  ['priya', 'Dec 15, 2:05 pm', 'Customers can ask for a refund within 30 days. Refunds go back to the original card.'],
  ['priya', 'Dec 15, 2:31 pm', 'Customers can ask for a refund within 30 days. Annual plans are refunded for the months not used. Refunds go back to the original card.'],
  ['tomas', 'Dec 17, 11:20 am', 'Customers can request a full refund within 30 days. Annual plans are refunded for the months not used. Refunds go back to the original card.'],
  ['tomas', 'Dec 17, 4:48 pm', 'Customers can request a full refund within 30 days. Annual plans are refunded for the months not used. Refunds are paid to the original payment method.'],
  ['maya', 'Dec 19, 10:02 am', 'Customers can request a full refund within 30 days. Annual plans are refunded for the months not used. Refunds are paid to the original payment method. We reply within two business days.'],
  ['priya', 'Dec 21, 3:15 pm', 'Customers can request a full refund within 30 days. Annual plans are refunded for the months not used. Refunds are paid to the original payment method. We reply within one business day.'],
  ['tomas', 'Dec 22, 9:36 am', 'Customers can request a full refund within 30 days of purchase. Annual plans are refunded for the months not used. Refunds are paid to the original payment method. We reply within one business day.'],
  ['maya', 'Dec 28, 5:52 pm', 'Customers can request a full refund within 30 days of purchase. Refunds are paid to the original payment method. We reply within one business day.'],
  ['priya', 'Dec 29, 10:18 am', 'Customers can request a full refund within 30 days of purchase. Refunds are paid to the original payment method. We reply by email within one business day.'],
];
const WIDE = 262, LINE = 22, GAP = 4.3, TRACK = 224, BASE = 38, UNIT = 5.5, BEAT = 0.62;

let at = PAST.length - 1, drag = null, marks = true, playing = false, beat = 0, spots = new Map();
const versions = [], words = new Map();
const box = tray(document.getElementById('tray'), [
  { icon: () => (marks ? 'eye-slash' : 'eye'), text: () => (marks ? 'Hide changes' : 'Show changes'), run: () => { marks = !marks; spots.clear(); } },
  { icon: 'arrow-u-up-left', text: 'Undo restore', run: undo, off: () => versions.at(-1)?.who !== 'you' },
]);
box.inner.innerHTML = `<article class="sheet time"><h2 class="name heading"></h2><div class="status" role="status"></div><button class="act"></button>
  <button id="play"><span></span></button><button id="track" role="slider" aria-label="Version" aria-valuemin="1"><svg viewBox="0 0 ${TRACK} 64" aria-hidden="true"></svg><i></i></button><div id="who"></div></article>
  <article class="sheet doc"><h2 class="heading">Refund policy</h2><div id="delta" class="num"><b></b><u></u></div><div id="text"></div></article>`;
const q = (s) => box.inner.querySelector(s), track = q('#track'), chart = q('#track svg'), page = q('#text');
const name = label(q('.name')), says = label(q('.status')), face = label(q('#who')), playIcon = glyphs(q('#play span'), ['play', 'pause']);
const button = pill(q('.act'), { back: ['clock-counter-clockwise', 'Restore'] });
const head = spring(0), tall = spring(100), older = spring(0), grab = spring(0), pitch = spring(TRACK / PAST.length), tint = [0, 0, 0].map(spring);

// Longest common run of words, so moved lines keep the same words and only real edits light up.
function commit(v) {
  const old = versions.at(-1)?.kept ?? [], next = v.text.split(' '), n = old.length, m = next.length;
  const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) best[i][j] = old[i].text === next[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const all = [], kept = [], added = new Set(), removed = new Set();
  for (let i = 0, j = 0; i < n || j < m;) {
    if (i < n && j < m && old[i].text === next[j]) { all.push(old[i]); kept.push(old[i++]); j++; }
    else if (i < n && (j === m || best[i + 1][j] >= best[i][j + 1])) { removed.add(old[i]); all.push(old[i++]); }
    else { const w = word(next[j++]); added.add(w); all.push(w); kept.push(w); }
  }
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), up = Math.min(6, Math.ceil(added.size / 2)), low = Math.min(4, Math.ceil(removed.size / 3));
  const square = (y, c) => `<rect class="${c}" x="-5" y="${y}" width="10" height="4" rx="1.2"/>`;
  g.innerHTML = Array.from({ length: up }, (_, k) => square(BASE - 4 - k * UNIT, 'up')).join('') + Array.from({ length: low }, (_, k) => square(BASE + 3.5 + k * UNIT, 'low')).join('');
  g.style.setProperty('--c', PEOPLE[v.who][2]);
  chart.append(g);
  versions.push({ ...v, all, kept, added, removed, g, x: spring(versions.length * (TRACK / PAST.length)), on: spring(0), lit: spring(0) });
}
function word(text) {
  const el = document.createElement('span');
  el.innerHTML = '<i></i><b></b><u></u>';
  el.children[1].textContent = text;
  page.append(el);
  const w = { text, el, wide: el.offsetWidth, x: spring(0), y: spring(0), on: spring(0), add: spring(0), cut: spring(0) };
  words.set(el, w);
  return w;
}
// Line breaking by hand, so words can travel to their new place.
function layout(i) {
  if (spots.has(i)) return spots.get(i);
  const v = versions[i], list = v.all.filter((w) => marks || !v.removed.has(w)), map = new Map();
  let x = 0, y = 0;
  list.forEach((w) => { if (x && x + w.wide > WIDE) { x = 0; y += LINE; } map.set(w, { x, y, add: marks && v.added.has(w), cut: v.removed.has(w) }); x += w.wide + GAP; });
  list.forEach((w, n) => { // neighbours with the same mark join up
    const a = map.get(w), b = map.get(list[n + 1]);
    a.joins = !!b && b.y === a.y && a.add === b.add && a.cut === b.cut;
    if (b) b.joined = a.joins;
  });
  const out = { map, high: y + LINE };
  spots.set(i, out);
  return out;
}
const go = (i) => { at = clamp(i, 0, versions.length - 1); };
function restore() {
  const v = versions[at];
  playing = false;
  commit({ who: 'you', when: `From ${v.when}`, text: v.text });
  go(versions.length - 1);
}
function undo() {
  versions.pop().g.remove();
  spots.delete(versions.length);
  go(Math.min(at, versions.length - 1));
}
feel(q('.act'), restore);
feel(q('#play'), () => { playing = !playing; beat = 0; if (playing && at === versions.length - 1) at = 0; });
feel(track, () => {});
const left = () => pitch.x / 2;
const point = (e) => { const r = track.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * TRACK; };
const pull = (e) => { drag.x = clamp(point(e) - drag.off, left(), TRACK - left()); go(Math.round((drag.x - left()) / pitch.x)); };
track.addEventListener('pointerdown', (e) => { if (e.button || drag) return; playing = false; const off = point(e) - head.x; drag = { id: e.pointerId, before: at, off: Math.abs(off) < 14 ? off : 0 }; track.setPointerCapture(e.pointerId); pull(e); });
track.addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) pull(e); });
for (const type of ['pointerup', 'pointercancel']) track.addEventListener(type, (e) => { if (drag?.id === e.pointerId) drag = null; });
track.onkeydown = (e) => {
  const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: versions.length - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  playing = false;
  go(to);
};
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) { go(drag.before); drag = null; } });

function tick(dt) {
  const quick = still() ? 1000 : 1, last = versions.length - 1;
  if (playing) { beat += dt; if (beat >= BEAT) { beat = 0; go(at + 1); if (at === last) playing = false; } }
  const v = versions[at], [full, initials, color] = PEOPLE[v.who], plan = layout(at);

  for (const w of words.values()) {
    const to = plan.map.get(w);
    if (to) {
      if (w.on.x < 0.02) { w.x.x = to.x; w.y.x = to.y; w.x.v = w.y.v = 0; w.add.x = +to.add; w.cut.x = 0; }
      // A word that changes line fades across instead of sliding through the others.
      if (Math.abs(w.y.x - to.y) > LINE * 0.6 && Math.abs(w.x.x - to.x) > 60) w.hop = true;
      if (!w.hop) { stepSpring(w.x, to.x, 18 * quick, dt); stepSpring(w.y, to.y, 18 * quick, dt); }
      stepSpring(w.add, +to.add, 20 * quick, dt);
      stepSpring(w.cut, +to.cut, 20 * quick, dt);
      w.el.style.setProperty('--right', to.joins ? `${-GAP}px` : '-1.8px');
      w.el.style.setProperty('--round', `${to.joined ? 0 : 4}px ${to.joins ? 0 : 4}px ${to.joins ? 0 : 4}px ${to.joined ? 0 : 4}px`);
      w.el.style.setProperty('--left', to.joined ? '0px' : '-1.8px');
      if (to.add) w.el.style.setProperty('--c', color);
    } else w.hop = false;
    stepSpring(w.on, +(!!to && !w.hop), (to && !w.hop ? 22 : 40) * quick, dt);
    if (w.hop && w.on.x < 0.05) { w.hop = false; w.on.x = 0; }
    w.el.style.transform = `translate(${w.x.x}px, ${w.y.x}px)`;
    w.el.style.setProperty('--add', w.add.x);
    w.el.style.setProperty('--cut', w.cut.x);
    show(w.el, w.on.x, 3);
    w.el.setAttribute('aria-hidden', !to || to.cut);
  }
  stepSpring(tall, 40 + plan.high + 9, 18 * quick, dt);
  q('.doc').style.height = `${tall.x}px`;

  stepSpring(pitch, TRACK / versions.length, 18 * quick, dt);
  versions.forEach((k, i) => {
    stepSpring(k.x, (i + 0.5) * pitch.x, 30 * quick, dt);
    stepSpring(k.on, 1, 14 * quick, dt);
    stepSpring(k.lit, +(i <= at), 26 * quick, dt);
    k.g.style.transform = `translateX(${k.x.x}px)`;
    k.g.style.opacity = k.on.x;
    k.g.style.setProperty('--lit', k.lit.x);
  });
  stepSpring(head, drag ? drag.x : (at + 0.5) * pitch.x, (drag ? 60 : 22) * quick, dt);
  stepSpring(grab, +!!drag, 26 * quick, dt);
  const hex = parseInt(color.slice(1), 16);
  [hex >> 16, (hex >> 8) & 255, hex & 255].forEach((c, i) => stepSpring(tint[i], c, 22 * quick, dt));
  const mix = `rgb(${tint.map((s) => Math.round(clamp(s.x, 0, 255))).join(' ')})`;
  q('.time').style.setProperty('--c', mix);
  q('.doc').style.setProperty('--c', mix);
  q('#track i').style.transform = `translateX(${head.x - 0.75}px)`;
  q('#who').style.transform = `translateX(${head.x - 11}px) scale(${lerp(1, 1.12, grab.x)})`;
  face.set(initials);
  face.tick(dt, quick);
  name.set(full);
  name.tick(dt, quick);
  says.set(v.when);
  says.tick(dt, quick);
  track.ariaValueNow = at + 1;
  track.ariaValueMax = versions.length;
  track.setAttribute('aria-valuetext', `${full}, ${v.when}`);
  playIcon(playing ? 'pause' : 'play', quick, dt);
  q('#play').ariaLabel = playing ? 'Pause' : 'Play history';

  stepSpring(older, +(at < last && !playing), 24 * quick, dt);
  button('back', quick, dt);
  show(q('.act'), older.x);
  q('.act').inert = older.x < 0.5;
  q('#delta b').textContent = v.added.size ? `+${v.added.size}` : '';
  q('#delta u').textContent = v.removed.size ? `−${v.removed.size}` : '';

  puckA.set(mix, (at + 1) / versions.length);
  puckB.set('#8f8f94', 1);
  box.tick(dt, quick, { say: 'Version history', count: String(versions.length), part: (at + 1) / versions.length, color: mix, done: false });
}
await Promise.all([document.fonts.load('500 13px Allo'), document.fonts.load('400 14px Geist')]);
for (const [who, when, text] of PAST) commit({ who, when, text });
versions.forEach((v) => { v.on.x = v.lit.x = 1; });
const puckA = box.puck(q('.name'), 'pencil-simple'), puckB = box.puck(q('#play'), 'clock');
head.x = (at + 0.5) * pitch.x;
tall.x = 40 + layout(at).high + 9;
[214, 64, 159].forEach((c, i) => { tint[i].x = c; });
run(tick, () => ({ ...box.state, at, count: versions.length, playing, who: name.text, when: says.text, text: versions[at].kept.map((w) => w.text).join(' '),
  seen: [...words.values()].filter((w) => w.on.x > 0.5 && w.cut.x < 0.5).length, struck: [...words.values()].filter((w) => w.on.x > 0.5 && w.cut.x > 0.5).map((w) => w.text).join(' ') }));
