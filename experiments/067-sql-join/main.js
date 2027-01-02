import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { icon } from '../../lib/icons.js';
import { label } from '../../lib/label.js';
import { fit } from '../../lib/stage.js';
import { tray, feel, glyphs, show, spring, still } from '../../lib/tray.js';
import { mark } from './icons.js';
import { AUTHORS, POSTS, matches, loneAuthors, lonePosts, kind, sql, join } from './model.js';

// `pull` is how far the two tables have been drawn together: 0 is apart, 1 is joined. Every row follows it directly.
const W = 852, AW = 226, BW = 318, GAP = 4, TOP = 72, PITCH = 47, A = [22, (W - AW - BW - GAP) / 2], B = [W - 22 - BW, (W - AW - BW - GAP) / 2 + AW + GAP], TRAVEL = B[0] - B[1];
let joined = false, keep = { left: false, right: false }, drag = null, over = false, copied = 0;
const toggle = (side) => { if (joined) { keep = { ...keep, [side]: !keep[side] }; copied = 0; } };
const setJoined = (on) => { if (joined !== on) copied = 0; joined = on; if (!on) keep = { left: false, right: false }; };

const box = tray(document.getElementById('tray'), [{ icon: 'arrow-counter-clockwise', text: 'Separate the tables', run: () => setJoined(false), off: () => !joined }]);
const GRIP = `<svg class="grip" viewBox="0 0 10 16" aria-hidden="true">${[2.5, 8, 13.5].map((y) => `<circle cx="2" cy="${y}" r="1.45"/><circle cx="8" cy="${y}" r="1.45"/>`).join('')}</svg>`;
box.inner.innerHTML = `<article class="sheet" id="stage"><svg id="wires" width="${W}" height="372" aria-hidden="true"></svg>
  <div class="head" style="--k:var(--a);width:${AW}px">${mark('user')}<b>authors</b><small style="right:14px">id</small></div>
  <button class="head" data-grab style="--k:var(--b);width:${BW}px">${mark('article')}<b>posts</b><small style="right:42px">author_id</small>${GRIP}</button></article>
  <article class="sheet" id="query"><i id="sel"></i><code>SELECT * FROM authors <span id="rest"><span id="word"></span> JOIN posts ON posts.author_id = authors.id</span></code><button id="go"><span id="copy"><i></i><p></p></span></button></article>
  <article class="sheet" id="act"><p id="now" role="status"></p><p id="hint"></p></article>`;
const q = (x) => box.inner.querySelector(x), stage = q('#stage'), [headA, headB] = stage.querySelectorAll('.head');
const half = (side, html) => { const el = document.createElement('div'); el.className = 'half'; el.style.cssText = `--k:var(--${side});width:${side === 'a' ? AW : BW}px`; el.innerHTML = html; stage.append(el); return el; };
const author = (a) => half('a', `<b style="left:14px">${AUTHORS[a][1]}</b><span style="right:14px">${AUTHORS[a][0]}</span>`);
const post = (p) => half('b', `<b style="left:14px">${POSTS[p][0]}</b><span class="${POSTS[p][1] ? '' : 'nil'}" style="right:42px">${POSTS[p][1] ?? 'NULL'}</span>`);
// Result rows from top to bottom. An author with two posts is there twice, and the copies start out exactly behind the original.
const first = matches.length, rows = [
  ...matches.map((m, i) => ({ a: m.a, p: m.p, slot: i })),
  ...loneAuthors.map((a, i) => ({ a, side: 'left', slot: first + i })), ...lonePosts.map((p, i) => ({ p, side: 'right', slot: first + loneAuthors.length + i })),
].map((r) => ({ ...r, ea: r.a === undefined ? null : author(r.a), ep: r.p === undefined ? null : post(r.p), kept: spring(0) }));
for (const r of rows.filter((x) => x.side)) {
  const el = document.createElement('button'), wide = r.side === 'left' ? BW : AW; el.className = 'hole'; el.style.cssText = `--k:var(--${r.side === 'left' ? 'a' : 'b'});width:${wide}px`;
  el.innerHTML = `<svg aria-hidden="true"><rect x=".8" y=".8" width="${wide - 1.6}" height="38.4" rx="8.4"/></svg><i>${icon('plus')}</i><p></p>`; stage.append(el); r.hole = el; r.text = label(el.querySelector('p')); feel(el, () => toggle(r.side));
  r.ask = r.side === 'left' ? 'Keep authors without posts' : 'Keep posts without authors'; el.ariaLabel = r.ask;
}
const wires = matches.map(() => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q('#wires').append(p); return p; }), pull = spring(0), hot = spring(0), lit = spring(0);

const at = (e) => { const b = stage.getBoundingClientRect(); return ((e.clientX - b.x) / b.width) * W; };
headB.onpointerenter = () => { over = true; }; headB.onpointerleave = () => { over = false; };
headB.addEventListener('pointerdown', (e) => { if (e.button || drag) return; headB.setPointerCapture(e.pointerId); drag = { pointer: e.pointerId, from: at(e), home: pull.x, was: joined, moved: false }; });
headB.addEventListener('pointermove', (e) => { if (drag?.pointer !== e.pointerId) return; const d = at(e) - drag.from; if (Math.abs(d) > 3) drag.moved = true; pull.x = clamp(drag.home - d / TRAVEL); pull.v = 0; });
headB.addEventListener('pointerup', (e) => { if (drag?.pointer !== e.pointerId) return; if (drag.moved) setJoined(pull.x > 0.5); drag = null; });
headB.addEventListener('pointercancel', () => { drag = null; });
headB.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setJoined(e.key === 'ArrowLeft'); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape') drag = null; });

const word = label(q('#word')), now = label(q('#now')), hint = label(q('#hint')), wordW = spring(5), pucks = [box.puck(headA, 'users-three'), box.puck(headB, 'chat-text')];
const does = label(q('#copy p')), sign = glyphs(q('#copy i'), ['copy', 'check']), took = spring(0), fade = spring(0), offer = spring(0);
feel(q('#go'), () => { if (!joined) return; navigator.clipboard?.writeText(sql(keep.left, keep.right)).catch(() => {}); copied = 1.6; took.x = took.v = 0; });
const move = (el, x, y, z) => { el.style.transform = `translate(${x}px, ${y}px)`; el.style.zIndex = z; };

function tick(dt) {
  const quick = still() ? 1000 : 1; copied = Math.max(0, copied - dt);
  if (!drag) stepSpring(pull, +joined, 15 * quick, dt);
  const live = drag ? pull.x > 0.5 : joined, g = pull.x, e = smooth(clamp((g - 0.1) / 0.9)), ax = lerp(A[0], A[1], g), bx = lerp(B[0], B[1], g); stepSpring(hot, +(over || !!drag), 24 * quick, dt); stepSpring(lit, +live, 14 * quick, dt);
  move(headA, ax, 0, 2); move(headB, bx, 0, 2); headB.style.setProperty('--hot', hot.x); headB.ariaLabel = joined ? 'posts, joined to authors. Right arrow separates them.' : 'posts. Left arrow joins it to authors.';
  const y = (i) => TOP + i * PITCH, mid = matches.length;
  rows.forEach((r, n) => {
    stepSpring(r.kept, +(!!r.side && keep[r.side]), 17 * quick, dt); const k = r.kept.x, out = r.side ? e * (1 - k) : 0, slotY = y(r.slot);
    const ya = r.ea && lerp(y(r.a), slotY, e), yp = r.ep && lerp(y(r.p), slotY, e), copy = r.ea && rows.findIndex((x) => x.a === r.a) !== n;
    if (r.ea) { move(r.ea, ax - out * 30, ya, r.side ? 0 : copy ? 1 : 2); r.ea.style.setProperty('--tint', r.side ? lerp(0, k, e) : lit.x); r.ea.style.opacity = 1 - out * 0.45; r.ea.ariaHidden = copy && e < 0.05; }
    if (r.ep) { move(r.ep, bx + out * 30, yp, r.side ? 0 : 2); r.ep.style.setProperty('--tint', r.side ? lerp(0, k, e) : lit.x); r.ep.style.opacity = 1 - out * 0.45; }
    if (!r.side && !r.w) r.w = wires[n];
    if (r.w) { const x1 = ax + AW + 2, x2 = bx - 2, c = (x2 - x1) * 0.45, d = clamp((x2 - x1 - 6) / 60); r.w.setAttribute('d', `M${x1} ${ya + 20}C${x1 + c} ${ya + 20} ${x2 - c} ${yp + 20} ${x2} ${yp + 20}`); r.w.style.stroke = 'color-mix(in oklab, var(--a), var(--b))'; r.w.style.opacity = d * 0.75; }
    if (r.hole) {
      const on = clamp((g - 0.8) / 0.2), x = r.side === 'left' ? bx - out * 30 : ax + out * 30 ; move(r.hole, x, slotY, 1); show(r.hole, on, 3); r.hole.inert = !joined; r.hole.ariaPressed = !!keep[r.side]; r.hole.style.setProperty('--kept', k);
      r.text.set(keep[r.side] ? 'NULL' : r.ask); r.text.tick(dt, quick); for (const s of r.hole.querySelectorAll('p span')) s.className = s.textContent === 'NULL' ? 'null' : '';
    }
  });
  const how = kind(keep.left, keep.right), count = join(keep.left, keep.right).length;
  show(q('#rest'), lit.x, 3); word.set(how); word.tick(dt, quick); stepSpring(wordW, how.length, 22 * quick, dt); q('#word').style.width = `${wordW.x}ch`; q('#word').style.setProperty('--word', how === 'LEFT' ? 'var(--a)' : how === 'RIGHT' ? 'var(--b)' : 'color-mix(in oklab, var(--a), var(--b))');
  now.set(live ? `${count} rows` : 'Two tables'); hint.set(!live ? 'Drag posts onto authors to join them' : { INNER: 'Only authors and posts that match', LEFT: 'Every author, with or without a post', RIGHT: 'Every post, with or without an author', FULL: 'Every author and every post' }[how]); now.tick(dt, quick); hint.tick(dt, quick);
  // Copying selects the line from left to right, the way you would by hand.
  stepSpring(took, +(copied > 0), 13 * quick, dt); stepSpring(fade, +(copied > 0), (copied ? 40 : 12) * quick, dt); stepSpring(offer, +joined, 18 * quick, dt);
  const sel = q('#sel'), long = q('#query code').offsetWidth + 10; if (copied) sel.style.width = `${long * clamp(took.x)}px`; sel.style.opacity = fade.x;
  does.set(copied ? 'Copied' : 'Copy'); does.tick(dt, quick); sign(copied ? 'check' : 'copy', quick, dt); q('#copy').style.setProperty('--ok', fade.x); show(q('#go'), offer.x, 2); q('#go').disabled = !joined; q('#go').ariaLabel = copied ? 'Copied' : 'Copy SQL';
  pucks[0].set('#2b7fff', 1); pucks[1].set('#7c4ddb', 1);
  box.tick(dt, quick, { say: 'SQL join', count: live ? how.toLowerCase() : '', part: g, color: '#5b66ee', done: false });
}
await Promise.all(['500 13px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '400 13px "Geist Mono"', '600 13px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 900);
run(tick, () => ({ ...box.state, joined, keep: { ...keep }, pull: pull.x, kind: kind(keep.left, keep.right), sql: sql(keep.left, keep.right), shown: `${q('#query code').firstChild.textContent}${word.text} JOIN posts ON posts.author_id = authors.id`, now: now.text, hint: hint.text, holes: rows.filter((r) => r.hole).map((r) => r.text.text), button: does.text }));
