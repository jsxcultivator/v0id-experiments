import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { run } from '../../lib/run.js';
import { label } from '../../lib/label.js';
import { icon } from '../../lib/icons.js';
import { tickTheme } from '../../lib/theme.js';

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const spring = (x) => ({ x, v: 0 });
const CARD = 124, GAP = 5, HEAD = 35, FOOT = 41, COLS = 15, ROWS = 2;

const buttons = [];
function feel(el, onclick) {
  const b = { el, hover: false, down: false, h: spring(0), p: spring(0) };
  el.onpointerenter = (e) => { b.hover = e.pointerType === 'mouse'; };
  el.onpointerleave = () => { b.hover = b.down = false; };
  el.onpointerdown = () => { b.down = true; };
  el.onpointerup = el.onpointercancel = () => { b.down = false; };
  el.onclick = onclick;
  buttons.push(b);
}
const show = (el, x, blur = 3) => {
  el.style.opacity = x;
  el.style.filter = x > 0.99 || x < 0.01 ? 'none' : `blur(${(1 - x) * blur}px)`;
  el.style.visibility = x < 0.01 ? 'hidden' : 'visible';
};

// Several icons in one place, one visible at a time.
function glyphs(box, names) {
  const all = names.map((name) => {
    const el = document.createElement('span');
    el.className = 'ic';
    el.style.cssText = 'position:absolute;inset:0';
    el.innerHTML = icon(name);
    box.append(el);
    return { name, el, s: spring(0) };
  });
  return (current, quick, dt) => all.forEach(({ name, el, s }) => {
    stepSpring(s, +(name === current), 30 * quick, dt);
    show(el, s.x, 2);
    el.style.transform = `scale(${lerp(0.7, 1, s.x)})`;
  });
}
const ACTIONS = { pause: 'Pause', play: 'Resume', 'arrow-clockwise': 'Retry', 'link-simple': 'Copy link', check: 'Copied' };

// Uploads are simulated: size in MB, speed in MB per second. The zip loses its connection once.
const files = [
  { name: 'Launch film.mp4', kind: 'Video', glyph: 'film-strip', color: '#8e4ec6', size: 248, speed: 18.5, start: 0.3, steps: Array.from({ length: 6 }, (_, i) => `Sending scene ${i + 1} of 6`) },
  { name: 'Press kit.zip', kind: 'Archive', glyph: 'file-zip', color: '#f08c00', size: 64, speed: 5.2, start: 0.42, breaks: 0.51, steps: ['Sending logos', 'Sending logos', 'Sending photos', 'Sending founder bios'] },
  { name: 'Pricing deck.key', kind: 'Slides', glyph: 'presentation-chart', color: '#0a84ff', size: 12, speed: 2, start: -1, steps: ['Sending slides', 'Sending speaker notes'] },
].map((data, i) => {
  const el = document.createElement('article');
  el.className = 'file';
  el.style.setProperty('--c', data.color);
  el.innerHTML = `<div class="sheet"><div class="chips"><span class="chip">${icon(data.glyph)}${data.kind}</span><span class="chip num">${data.size} MB</span></div>
    <h2 class="name heading">${data.name}</h2><div class="sign"></div><div class="status"></div>
    <svg class="cells" viewBox="0 0 73.5 8.5" role="progressbar" aria-label="${data.name}">${'<rect width="3.5" height="3.5" rx="1"/>'.repeat(COLS * ROWS)}</svg><span class="pct num"></span>
    <div class="right"><span class="time num">${icon('clock')}<span></span></span><button class="act"><div class="glyph"></div><div class="words"></div></button></div></div>`;
  $('files').append(el);
  const puck = document.createElement('div');
  puck.className = 'puck';
  puck.style.setProperty('--c', data.color);
  puck.innerHTML = `<svg class="wheel" viewBox="0 0 23 23"><circle cx="11.5" cy="11.5" r="10"/><circle cx="11.5" cy="11.5" r="10" pathLength="1"/></svg>${icon(data.glyph)}`;
  $('fly').prepend(puck);
  const q = (s) => el.querySelector(s), here = data.start >= 0;
  const f = { ...data, i, el, puck, here, sent: Math.max(0, data.start) * data.size, failed: false, paused: false, copied: 0,
    show: spring(+here), bad: spring(0), live: spring(1), width: spring(0), cells: [...el.querySelectorAll('.cells rect')],
    sheet: q('.sheet'), status: q('.status'), bar: q('.cells'), pct: q('.pct'), time: q('.time'), clock: q('.time span'), act: q('.act'), words: q('.words'), wheel: puck.querySelector('circle + circle') };
  f.cells.forEach((c, n) => { c.setAttribute('x', Math.floor(n / ROWS) * 5); c.setAttribute('y', (n % ROWS) * 5); });
  f.text = label(f.status);
  f.verb = label(f.words);
  f.sign = glyphs(q('.sign'), ['arrow-up', 'pause', 'wifi-slash', 'check']);
  f.icon = glyphs(q('.glyph'), Object.keys(ACTIONS));
  feel(f.act, () => {
    if (isDone(f)) { f.copied = 1.6; navigator.clipboard?.writeText(`https://files.example/${encodeURIComponent(f.name)}`).catch(() => {}); }
    else if (f.failed) f.failed = false;
    else f.paused = !f.paused;
  });
  return f;
});

let folded = false, menuOpen = false, clock = 0;
const isDone = (f) => f.sent >= f.size;
const present = () => files.filter((f) => f.here), unfinished = () => present().filter((f) => !isDone(f));
const allPaused = () => unfinished().length > 0 && unfinished().every((f) => f.paused);
const fold = spring(0), menu = spring(0), good = spring(0), grey = spring(0), total = spring(0), held = spring(0);
const title = label($('title'));
$('good').innerHTML = icon('check-circle');
$('caret').innerHTML = icon('caret-down');
$('more').innerHTML = icon('dots-three');
$('add').firstChild.innerHTML = icon('plus');
const [holdIcon, goIcon, holdText] = $('hold').children;
holdIcon.innerHTML = icon('pause');
goIcon.innerHTML = icon('play');
$('clear').firstChild.innerHTML = icon('broom');

feel($('fold'), () => { folded = !folded; menuOpen = false; });
feel($('more'), () => { menuOpen = !menuOpen; });
feel($('hold'), () => { const stop = !allPaused(); unfinished().forEach((f) => { f.paused = stop; }); menuOpen = false; });
feel($('clear'), () => { files.forEach((f) => { if (isDone(f)) f.here = false; }); menuOpen = false; });
feel($('add'), () => {
  const next = files.find((f) => !f.here);
  if (next) Object.assign(next, { here: true, sent: 0, failed: false, paused: false });
});
addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu, #more')) menuOpen = false; });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { menuOpen = false; $('more').focus(); } });

function tick(dt) {
  const quick = reduced.matches ? 1000 : 1, still = reduced.matches;
  clock += dt;
  tickTheme(dt, 1000); // light to dark in one frame
  for (const b of buttons) {
    stepSpring(b.h, +(b.hover && !b.el.disabled), 28 * quick, dt);
    stepSpring(b.p, +b.down, 40 * quick, dt);
    b.el.style.setProperty('--h', b.h.x);
    b.el.style.setProperty('--p', b.p.x);
  }
  stepSpring(fold, +folded, 13 * quick, dt);
  stepSpring(menu, +menuOpen, 26 * quick, dt);

  let top = HEAD, slot = 0;
  const shown = present().length;
  for (const f of files) {
    const moving = f.here && !f.paused && !f.failed && !isDone(f);
    if (moving) {
      f.sent = Math.min(f.size, f.sent + f.speed * (1 + 0.15 * Math.sin(clock * 2.1 + f.i * 2)) * dt);
      if (f.breaks && f.sent > f.size * f.breaks) { f.failed = true; f.breaks = 0; }
    }
    f.copied = Math.max(0, f.copied - dt);
    const done = isDone(f), part = f.sent / f.size;
    stepSpring(f.show, +f.here, 15 * quick, dt);
    stepSpring(f.bad, +f.failed, 18 * quick, dt);
    stepSpring(f.live, +moving, 18 * quick, dt);

    f.el.style.height = `${(CARD + GAP + 1) * f.show.x}px`; // 1px spare, so the hairline isn't clipped
    f.el.style.visibility = f.show.x < 0.01 ? 'hidden' : 'visible';
    f.el.style.opacity = f.show.x;
    f.text.set(done ? 'Ready to share' : f.failed ? 'Connection lost' : f.paused ? 'Paused' : f.steps[Math.floor(part * f.steps.length)]);
    f.text.tick(dt, quick);
    f.sign(done ? 'check' : f.failed ? 'wifi-slash' : f.paused ? 'pause' : 'arrow-up', quick, dt);
    // Light passes over the text while this file is moving.
    const sweep = ((clock * 0.62 + f.i * 0.35) % 1) * 190 - 40, dim = still ? 1 : 1 - 0.62 * f.live.x;
    f.status.style.maskImage = `linear-gradient(90deg, #000 ${sweep - 34}px, rgb(0 0 0 / ${dim}) ${sweep}px, #000 ${sweep + 34}px)`;
    f.status.style.color = `color-mix(in oklab, var(--quiet), color-mix(in oklab, #ce2c31, #ff8589 var(--mix)) ${f.bad.x * 100}%)`;

    f.pct.textContent = `${Math.floor(part * 100)}%`;
    f.bar.setAttribute('aria-valuenow', Math.floor(part * 100));
    const filled = part * COLS * ROWS;
    f.cells.forEach((c, n) => {
      const on = clamp(filled - n), next = n === Math.floor(filled) && !still ? f.live.x * (0.5 + 0.5 * Math.sin(clock * 9)) : 0;
      const wave = still ? 0 : f.live.x * 0.4 * Math.max(0, Math.sin(clock * 5 - Math.floor(n / ROWS) * 0.55)) ** 4;
      c.style.opacity = lerp(0.15, 1, Math.max(on * (1 - wave), next * 0.7));
      c.style.fill = `color-mix(in oklab, color-mix(in oklab, var(--c), #a3a3a8 ${done ? 0 : (1 - f.live.x) * 100}%), #e5484d ${f.bad.x * 100}%)`;
    });
    f.clock.textContent = `${Math.ceil((f.size - f.sent) / f.speed)}s`;
    show(f.time, f.live.x);

    const verb = done ? (f.copied ? 'check' : 'link-simple') : f.failed ? 'arrow-clockwise' : f.paused ? 'play' : 'pause';
    f.verb.set(ACTIONS[verb]);
    f.verb.tick(dt, quick);
    f.icon(verb, quick, dt);
    f.act.ariaLabel = `${ACTIONS[verb]} ${f.name}`;
    const wide = 34 + [...f.words.children].find((s) => s.textContent === ACTIONS[verb]).offsetWidth;
    if (!f.width.x) f.width.x = wide;
    stepSpring(f.width, wide, 24 * quick, dt);
    f.act.style.width = `${f.width.x}px`;

    // Folding: each file's icon leaves its card and lands in the header.
    const t = clamp(fold.x * 1.18 - (shown - 1 - slot) * 0.09), to = 292 - 41 - (shown - slot) * 17 - 6;
    f.puck.style.transform = `translate(${lerp(13, to, t)}px, ${lerp(top + 11, 6, t)}px) scale(${lerp(0.8, 1, t)})`;
    show(f.puck, clamp(t * 1.7 - 0.25) * f.show.x, 2);
    f.wheel.style.strokeDasharray = `${part} 2`;
    top += (CARD + GAP) * f.show.x * (1 - fold.x);
    if (f.here) slot += 1;
  }

  const cards = files.reduce((n, f) => n + (CARD + GAP) * f.show.x, 0), open = 1 - fold.x;
  $('body').style.height = `${(cards + FOOT) * open}px`;
  $('body').inert = folded;
  show($('inner'), clamp(open * 1.35 - 0.35), 4);
  $('inner').style.transform = `scale(${lerp(0.97, 1, open)})`;
  $('fold').ariaExpanded = !folded;
  $('caret').style.transform = `rotate(${fold.x * -90}deg)`;

  const list = present(), finished = shown > 0 && !unfinished().length, paused = allPaused();
  title.set(!shown ? 'No files yet' : finished ? 'All uploaded' : paused ? 'Paused' : 'Uploading');
  title.tick(dt, quick);
  const current = [...$('title').children].find((s) => s.textContent === title.text);
  $('title').style.width = `${current.offsetWidth}px`;
  $('count').textContent = shown || '';
  stepSpring(good, +finished, 16 * quick, dt);
  stepSpring(grey, +paused, 20 * quick, dt);
  stepSpring(total, list.reduce((n, f) => n + f.sent, 0) / (list.reduce((n, f) => n + f.size, 0) || 1), 14 * quick, dt);
  $('tray').style.setProperty('--state', `color-mix(in oklab, #0a84ff, #8f8f94 ${grey.x * 100}%)`);
  $('arc').style.strokeDasharray = `${total.x} 2`;
  $('arc').style.opacity = clamp(total.x * 50);
  show($('ring'), 1 - good.x, 0);
  show($('good'), good.x, 0);
  $('good').style.transform = `scale(${lerp(0.5, 1, good.x)})`;

  show($('menu'), menu.x, 4);
  $('menu').style.transform = `translateY(${(1 - menu.x) * -4}px) scale(${lerp(0.95, 1, menu.x)})`;
  $('menu').inert = !menuOpen;
  $('more').ariaExpanded = menuOpen;
  if (menu.x < 0.01) { // the label only changes once the menu is out of sight
    held.x = +paused;
    holdText.textContent = paused ? 'Resume all' : 'Pause all';
  }
  holdIcon.style.opacity = 1 - held.x;
  goIcon.style.opacity = held.x;
  $('hold').disabled = !unfinished().length;
  $('clear').disabled = !list.some(isDone);
  $('add').disabled = shown === files.length;
}
await document.fonts.load('500 13px Allo');
run(tick, () => ({ title: title.text, folded, menuOpen, tray: $('tray').offsetHeight, files: files.map((f) => ({ name: f.name, here: f.here, failed: f.failed, paused: f.paused, part: f.sent / f.size, action: f.verb.text })) }));
