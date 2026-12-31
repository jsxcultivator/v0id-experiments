import { run } from '../../lib/run.js';
import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { fit, still } from '../../lib/stage.js';
import { icon } from '../../lib/icons.js';
import { LOGOS } from './logos.js';

// Real facts, checked on 30 December 2026. The search itself is simulated, nothing here calls these sites.
// anthropic.com/news/model-context-protocol, techcrunch.com/2025/03/26 and 2025/04/09, news.ycombinator.com/item?id=42237424,
// github.blog/changelog/2025-04-04-github-mcp-server-public-preview, api.npmjs.org/downloads/point/last-week/@modelcontextprotocol/sdk,
// linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation
// `after` means a search only starts once another one finds something.
const sources = [
  { id: 'anthropic', name: 'Anthropic', task: 'Find where it started', find: 'Open-sourced MCP in 2024', meta: '25 November 2024', at: 0.35, takes: 1.6 },
  { id: 'openai', name: 'OpenAI', task: 'See if rivals joined', find: 'Added MCP to its Agents SDK', meta: 'Sam Altman on X, 26 March 2025', after: 'anthropic', takes: 1.5 },
  { id: 'gemini', name: 'Gemini', task: 'See if Google joined', find: 'Google announced support', meta: 'Demis Hassabis on X, 9 April 2025', after: 'anthropic', takes: 2.2 },
  { id: 'hn', name: 'Hacker News', task: 'Read the launch thread', find: '872 points', meta: 'Posted on 25 November 2024', at: 0.6, takes: 2 },
  { id: 'github', name: 'GitHub', task: 'Look for an official server', find: 'Released its own MCP server', meta: 'Public preview, 4 April 2025', at: 0.85, takes: 2.5 },
  { id: 'npm', name: 'npm', task: 'Count SDK downloads', find: '98.2 million in one week', meta: '23 to 29 December 2026', at: 1.1, takes: 1.8 },
  { id: 'linux', name: 'Linux Foundation', task: 'Find who runs it', find: 'Home to MCP since 2025', meta: '9 December 2025', at: 1.3, takes: 2.9 },
];
const answer = [['*', 'Rival labs adopted it.'], ['anthropic', 'Anthropic open-sourced MCP in November 2024.'], ['openai', 'OpenAI added it to its Agents SDK four months later.'],
  ['github', 'In April 2025 GitHub released its own server,'], ['gemini', 'and Google announced support for Gemini.'], ['linux', 'The Linux Foundation is its home now,'], ['npm', 'and its SDK gets 98 million npm downloads a week.']];
const ROW = 36, PAD = 9, LEFT = 18, IN = 30, BIG = 26, SMALL = 21;
const $ = (id) => document.getElementById(id), spring = (x) => ({ x, v: 0 }), by = Object.fromEntries(sources.map((s) => [s.id, s]));
const put = (el, k, blur = 3) => { el.style.opacity = k; el.style.filter = k > 0.99 || k < 0.01 ? '' : `blur(${(1 - k) * blur}px)`; el.style.visibility = k < 0.01 ? 'hidden' : ''; };
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };

for (const s of sources) {
  s.row = document.createElement('div'); s.row.className = 'row';
  s.row.innerHTML = `<b>${s.name}</b><div class="t"><span class="task">${s.task}</span><span class="find">${s.find}</span></div><svg viewBox="0 0 17 17" aria-hidden="true"><circle class="track" cx="8.5" cy="8.5" r="6.6"/><circle class="arc" cx="8.5" cy="8.5" r="6.6" pathLength="1" stroke-dasharray=".28 1" stroke="var(--blue)"/><g class="ok"><circle cx="8.5" cy="8.5" r="7.5" fill="var(--soft)"/><path d="M5.6 8.8l2 2 3.8-4.2" stroke="var(--mid)"/></g></svg>`;
  $('rows').append(s.row); for (const c of ['task', 'find', 'track', 'arc', 'ok']) s[`$${c}`] = s.row.querySelector(`.${c}`);
  s.logo = document.createElement('button'); s.logo.className = 'logo'; s.logo.innerHTML = LOGOS[s.id]; $('logos').append(s.logo);
  s.logo.onpointerenter = () => { hover = s; }; s.logo.onpointerleave = () => { if (hover === s) hover = null; };
  s.logo.onfocus = () => { if (s.logo.matches(':focus-visible')) hover = s; }; s.logo.onblur = s.logo.onpointerleave;
  if (s.after) { s.wire = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.wire.setAttribute('pathLength', 1); $('wires').append(s.wire); }
  Object.assign(s, { born: spring(0), lit: spring(0), got: spring(0), fly: spring(0), up: spring(0) });
}
// Each clause remembers its source, so pointing at a logo keeps its words and fades the rest.
const words = [];
for (const [id, line, tail] of answer) {
  const parts = line.split(' ').map((t) => { const el = document.createElement(id === '*' ? 'strong' : 's'); el.style.display = 'inline-block'; el.textContent = t; words.push({ el, id, k: spring(0), dim: spring(1) }); return el; });
  parts.forEach((el, i) => {
    const slot = i === parts.length - 1 && id !== '*' && !tail;
    if (!slot) { $('answer').append(el, ' '); return; }
    const keep = document.createElement('u'), i2 = document.createElement('i'); i2.dataset.slot = id; keep.append(el, i2); $('answer').append(keep, ' '); // a logo never starts a line
  });
}
for (const el of document.querySelectorAll('[data-slot]')) by[el.dataset.slot].slot = el;

let clock = 0, phase = 'run', view = 'steps', shown = 0, endAt = 0, hover = null, spin = 0, dark = false, lastTip = null;
const height = spring(PAD * 2), tip = spring(0), mode = spring(0), foot = spring(0);
function start() { clock = 0; phase = 'run'; view = 'steps'; shown = 0; hover = null; for (const s of sources) { s.state = 'hidden'; s.began = null; } }
start();
$('main').onclick = () => { if (phase === 'run') { phase = 'stopped'; endAt = clock; for (const s of sources) if (s.state === 'queued' || s.state === 'busy') s.state = 'stopped'; } else start(); };
$('steps').onclick = () => { view = view === 'answer' ? 'steps' : 'answer'; shown = 0; hover = null; };
$('theme').onclick = () => { dark = !dark; document.body.classList.toggle('dark', dark); paintTheme(); };
function paintTheme() { $('theme').innerHTML = icon(dark ? 'sun' : 'moon'); $('theme').ariaLabel = dark ? 'Switch to light mode' : 'Switch to dark mode'; }
paintTheme();
for (const id of ['main', 'steps', 'theme']) { $(id).onpointerenter = (e) => $(id).classList.toggle('hot', e.pointerType === 'mouse'); $(id).onpointerleave = () => $(id).classList.remove('hot'); }

function work(dt) {
  if (phase !== 'run') return;
  clock += dt;
  sources.forEach((s, i) => {
    const lead = s.after && by[s.after];
    if (s.state === 'hidden' && (lead ? lead.state === 'done' && clock > lead.began + lead.takes + 0.2 : clock > i * 0.06)) { s.state = 'queued'; if (lead) s.start = clock + 0.35; else s.start = s.at; }
    if (s.state === 'queued' && clock >= s.start) { s.state = 'busy'; s.began = clock; }
    if (s.state === 'busy' && clock >= s.began + s.takes) s.state = 'done';
  });
  if (sources.every((s) => s.state === 'done')) { if (!endAt || endAt > clock) endAt = clock; if (clock > endAt + 0.75) { phase = 'done'; view = 'answer'; shown = 0; } } else endAt = 0;
}
// Position inside the card, without transforms.
function place(el) { let x = 0, y = 0; for (let n = el; n && n !== $('card'); n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x, y }; }

function tick(dt) {
  const q = still.matches ? 1 : dt; if (!still.matches) spin += dt; work(dt);
  const reading = view === 'answer'; if (reading) shown += still.matches ? 9 : dt;
  stepSpring(mode, +reading, 15, q); stepSpring(foot, +(phase === 'done'), 15, q);
  const focus = hover && hover.state === 'done' ? hover : null;

  let y = PAD, full = PAD * 2;
  for (const s of sources) {
    const alive = s.state !== 'hidden', busy = s.state === 'busy';
    if (!alive) for (const k of ['born', 'lit', 'got']) { s[k].x = 0; s[k].v = 0; }
    stepSpring(s.born, +alive, 15, q); stepSpring(s.lit, busy || s.state === 'done' ? 1 : 0, 18, q); stepSpring(s.got, +(s.state === 'done'), 17, q);
    const k = clamp(s.born.x) * (1 - clamp(mode.x * 1.9)), inset = LEFT + (s.after ? IN : 0);
    s.row.style.paddingLeft = `${inset + 37}px`; s.row.style.transform = `translateY(${y}px)`; put(s.row, k);
    s.row.firstChild.style.opacity = lerp(0.42, 1, s.lit.x);
    put(s.$task, clamp(1 - s.got.x * 2) * lerp(0.42, 1, s.lit.x), 2); put(s.$find, clamp(s.got.x * 2 - 1));
    const x = ((spin * 0.7 + y * 0.003) % 1) * 250 - 40; // light passes over a task while it runs
    s.$task.style.maskImage = busy && !still.matches ? `linear-gradient(90deg, #000 ${x - 36}px, #0005 ${x}px, #000 ${x + 36}px)` : '';
    s.$track.setAttribute('stroke', busy ? 'var(--soft)' : 'var(--wire)'); s.$track.style.strokeDasharray = busy ? '' : '1.4 2.74'; s.$track.style.strokeWidth = busy ? 1.8 : 1.4; s.$track.style.opacity = 1 - s.got.x;
    s.$arc.style.opacity = busy ? 1 : 0; s.$arc.setAttribute('transform', `rotate(${spin * 400 + s.takes * 90} 8.5 8.5)`);
    s.$ok.style.opacity = s.got.x; s.$ok.setAttribute('transform', `translate(8.5 8.5) scale(${lerp(0.5, 1, s.got.x)}) translate(-8.5 -8.5)`);
    s.home = { x: inset, y: y + 5 }; y += ROW * s.born.x; full += ROW * s.born.x;
  }
  for (const s of sources) if (s.wire) { // the find that opened this search
    const a = by[s.after].home, x = a.x + BIG / 2, top = a.y + BIG + 3, end = s.home.y + BIG / 2, k = clamp(s.born.x);
    s.wire.setAttribute('d', `M${x} ${top}V${Math.max(top, end - 8)}Q${x} ${end} ${x + 8} ${end}H${s.home.x - 3}`); s.wire.style.strokeDasharray = `${k} 2`; s.wire.style.opacity = k * (1 - clamp(mode.x * 1.9));
  }
  stepSpring(height, reading ? $('answer').offsetHeight + 30 : full, 13, q); $('body').style.height = `${height.x}px`;

  words.forEach((w, i) => {
    stepSpring(w.k, +(reading && shown > 0.16 + i * 0.026), 17, q); stepSpring(w.dim, !focus || !reading || w.id === focus.id ? 1 : 0.32, 18, q);
    put(w.el, clamp(w.k.x) * w.dim.x, w.dim.x > 0.99 ? 4 : 0); w.el.style.transform = `translateY(${(1 - w.k.x) * 4}px)`;
  });
  // One element per logo: it starts beside its search and ends inside the sentence it supports.
  const top = $('body').offsetTop;
  sources.forEach((s, i) => {
    stepSpring(s.fly, +(reading && shown > 0.08 + i * 0.055), 11.5, q); stepSpring(s.up, +(focus === s), 20, q);
    const to = place(s.slot), f = s.fly.x, arc = Math.sin(clamp(f) * Math.PI) * 13, size = lerp(BIG, SMALL, f) * (1 + s.up.x * 0.13), grow = (size - lerp(BIG, SMALL, f)) / 2;
    s.logo.style.transform = `translate(${lerp(s.home.x, to.x, f) + arc - grow}px, ${lerp(Math.min(s.home.y, height.x - BIG - 5) + top, to.y, f) - arc - grow}px) scale(${(size / BIG) * lerp(0.6, 1, clamp(s.born.x))})`;
    const other = focus && reading && focus !== s ? 0.45 : 1; s.fade ??= spring(1); stepSpring(s.fade, other, 18, q);
    const k = clamp(s.born.x); s.logo.style.opacity = k; s.logo.style.visibility = k < 0.01 ? 'hidden' : ''; s.logo.firstChild.style.opacity = lerp(0.4, 1, s.lit.x) * s.fade.x;
    s.logo.disabled = s.state !== 'done'; s.logo.ariaLabel = `${s.name}: ${s.find}. ${s.meta}`;
  });
  if (focus) { lastTip = focus; text($('tip').firstChild, focus.find); text($('tip').lastChild, `${focus.name}. ${focus.meta}`); }
  stepSpring(tip, +(!!focus && s_settled(focus)), 24, q); put($('tip'), tip.x, 3);
  if (lastTip) { const big = lerp(BIG, SMALL, lastTip.fly.x), p = reading ? place(lastTip.slot) : { x: lastTip.home.x, y: lastTip.home.y + top }, wide = $('tip').offsetWidth; $('tip').style.transform = `translate(${clamp(p.x + big / 2 - wide / 2, 8, 412 - wide)}px, ${p.y + big + 15 - (1 - tip.x) * 4}px)`; } // below, so it never covers the words it explains

  const out = sources.filter((s) => s.state !== 'hidden'), done = out.filter((s) => s.state === 'done').length, busy = out.filter((s) => s.state === 'busy').length;
  text($('sub'), phase === 'done' ? 'Answered from 6 of 7 sources' : phase === 'stopped' ? 'Stopped before an answer' : done === 7 ? 'Agent is writing the answer' : `Agent is checking ${out.length} ${out.length === 1 ? 'source' : 'sources'}`);
  $('pill').classList.toggle('on', phase === 'run'); text($('pill').lastChild, phase === 'done' ? 'Done' : phase === 'stopped' ? 'Stopped' : done === 7 ? 'Writing' : busy ? `${busy} searching` : 'Starting');
  $('pill').querySelector('circle + circle').setAttribute('transform', `rotate(${spin * 400} 7 7)`);
  text($('progress'), `${done} of ${out.length} done, ${(phase === 'run' ? clock : endAt).toFixed(1)} s`);
  put($('progress'), phase === 'done' ? clamp(1 - foot.x * 2) : 1); put($('also'), clamp(mode.x * 2 - 1)); if (phase === 'done' && !reading) put($('progress'), clamp(1 - mode.x * 2));
  text($('main'), phase === 'run' ? 'Stop' : 'Ask again'); text($('steps'), reading || phase !== 'done' ? 'Show steps' : 'Show answer'); put($('steps'), foot.x); $('steps').disabled = phase !== 'done';
}
const s_settled = (s) => view === 'answer' ? s.fly.x > 0.97 : s.fly.x < 0.03;
await Promise.all(['400 17px Newsreader', '600 17px Newsreader', '500 14px "Hanken Grotesk"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 448);
run(tick, () => ({ phase, view, dark, focus: hover?.id ?? null, tip: tip.x, height: height.x, elapsed: phase === 'run' ? clock : endAt, sources: sources.map((s) => ({ id: s.id, state: s.state, fly: s.fly.x })) }));
