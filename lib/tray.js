import { stepSpring, clamp, lerp } from './spring.js';
import { label } from './label.js';
import { icon } from './icons.js';
import { tickTheme, toggleTheme, isDark } from './theme.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const spring = (x) => ({ x, v: 0 });
export const still = () => reduced.matches;
export const show = (el, x, blur = 3) => {
  el.style.opacity = x;
  el.style.filter = x > 0.99 || x < 0.01 ? 'none' : `blur(${(1 - x) * blur}px)`;
  el.style.visibility = x < 0.01 ? 'hidden' : 'visible';
};

const buttons = [];
export function feel(el, onclick) {
  const b = { el, hover: false, down: false, h: spring(0), p: spring(0) };
  el.onpointerenter = (e) => { b.hover = e.pointerType === 'mouse'; };
  el.onpointerleave = () => { b.hover = b.down = false; };
  el.onpointerdown = () => { b.down = true; };
  el.onpointerup = el.onpointercancel = () => { b.down = false; };
  el.onclick = onclick;
  buttons.push(b);
}

// Several icons in one place, one visible at a time.
export function glyphs(box, names) {
  const all = [...new Set(names)].map((name) => {
    const el = document.createElement('span');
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

// An icon and a word that swap together while the pill resizes. `options` is { key: [icon, word] }.
export function pill(el, options, pad = 34) {
  el.classList.add('pill');
  el.innerHTML = '<div class="glyph"></div><div class="words"></div>';
  const mark = glyphs(el.firstChild, Object.values(options).map((o) => o[0])), words = label(el.lastChild), width = spring(0);
  return (key, quick, dt) => {
    const [name, word] = options[key];
    mark(name, quick, dt);
    words.set(word);
    words.tick(dt, quick);
    const wide = pad + [...el.lastChild.children].find((s) => s.textContent === word).offsetWidth;
    if (!width.x) width.x = wide;
    stepSpring(width, wide, 24 * quick, dt);
    el.style.width = `${width.x}px`;
    return word;
  };
}

// Light passes over text while something is happening. `live` is 0 to 1.
export function shine(el, clock, live) {
  const x = ((clock * 0.62) % 1) * 210 - 40, dim = still() ? 1 : 1 - 0.62 * live;
  el.style.maskImage = `linear-gradient(90deg, #000 ${x - 34}px, rgb(0 0 0 / ${dim}) ${x}px, #000 ${x + 34}px)`;
}

export function cells(cols, rows, pitch = 5) {
  const w = cols * pitch - 1.5, h = rows * pitch - 1.5, size = pitch - 1.5;
  const rects = Array.from({ length: cols * rows }, (_, n) => `<rect x="${Math.floor(n / rows) * pitch}" y="${(n % rows) * pitch}" width="${size}" height="${size}" rx="1"/>`);
  return `<svg class="cells" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${rects.join('')}</svg>`;
}

// The tray: a header that folds everything away, a menu, and cards whose icons fly up into the header.
// menu: [{ icon, text, run, off }], where each can be a function.
export function tray(root, menu) {
  root.innerHTML = `<header><button id="fold" aria-controls="body">
      <svg id="ring" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><circle id="arc" cx="8" cy="8" r="6" pathLength="1"/></svg>
      <span id="good">${icon('check-circle')}</span><span id="title" class="heading" role="status"></span><span id="count" class="num"></span><span id="caret">${icon('caret-down')}</span></button>
    <button id="theme"><span></span></button><button id="more" aria-label="More" aria-haspopup="menu">${icon('dots-three')}</button></header>
    <div id="body"><div id="inner"></div></div><div id="fly" aria-hidden="true"></div><div id="menu" role="menu"></div>`;
  const $ = (id) => root.querySelector(`#${id}`), read = (v) => (typeof v === 'function' ? v() : v);
  const title = label($('title')), cards = [];
  const foldS = spring(0), menuS = spring(0), good = spring(0), arc = spring(0);
  let folded = false, menuOpen = false;
  const items = menu.map((m) => {
    const el = document.createElement('button');
    el.setAttribute('role', 'menuitem');
    $('menu').append(el);
    feel(el, () => { m.run(); menuOpen = false; });
    return { ...m, el };
  });
  feel($('fold'), () => { folded = !folded; menuOpen = false; });
  feel($('theme'), toggleTheme);
  const themeIcon = glyphs($('theme').firstChild, ['moon', 'sun']);
  feel($('more'), () => { menuOpen = !menuOpen; });
  addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu, #more')) menuOpen = false; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { menuOpen = false; $('more').focus(); } });

  return {
    inner: $('inner'), fly: $('fly'),
    get state() { return { title: title.text, folded, menuOpen, height: root.offsetHeight }; },
    get fold() { return foldS.x; },
    // `at` is the element inside the card whose place the icon flies from.
    puck(at, glyph) {
      const el = document.createElement('div');
      el.className = 'puck';
      el.innerHTML = `<svg class="wheel" viewBox="0 0 23 23"><circle cx="11.5" cy="11.5" r="10"/><circle cx="11.5" cy="11.5" r="10" pathLength="1"/></svg>${icon(glyph)}`;
      $('fly').prepend(el);
      const card = { at, el, wheel: el.querySelector('circle + circle'), set(color, part) { el.style.setProperty('--c', color); card.wheel.style.strokeDasharray = `${part} 2`; }, drop() { el.remove(); cards.splice(cards.indexOf(card), 1); } };
      cards.push(card);
      return card;
    },
    tick(dt, quick, { say, count = '', part, color, done }) {
      tickTheme(dt, 1000); // light to dark in one frame
      for (const b of buttons) {
        stepSpring(b.h, +(b.hover && !b.el.disabled), 28 * quick, dt);
        stepSpring(b.p, +b.down, 40 * quick, dt);
        b.el.style.setProperty('--h', b.h.x);
        b.el.style.setProperty('--p', b.p.x);
      }
      stepSpring(foldS, +folded, 13 * quick, dt);
      stepSpring(menuS, +menuOpen, 26 * quick, dt);
      stepSpring(good, +done, 16 * quick, dt);
      stepSpring(arc, part, 14 * quick, dt);

      const open = 1 - foldS.x;
      themeIcon(isDark() ? 'sun' : 'moon', quick, dt);
      $('theme').ariaLabel = isDark() ? 'Switch to light mode' : 'Switch to dark mode';
      show($('theme'), clamp(open * 2 - 1)); // makes room for the icons when folded
      $('theme').inert = folded;
      $('body').style.height = `${($('inner').offsetHeight - 1) * open}px`;
      $('body').inert = folded;
      show($('inner'), clamp(open * 1.35 - 0.35), 4);
      $('inner').style.transform = `scale(${lerp(0.97, 1, open)})`;
      $('fold').ariaExpanded = !folded;
      $('caret').style.transform = `rotate(${foldS.x * -90}deg)`;
      cards.forEach((c, i) => {
        const n = cards.length, t = clamp(foldS.x * 1.18 - (n - 1 - i) * 0.07);
        let top = 0, left = 0;
        for (let el = c.at; el && el !== $('inner'); el = el.offsetParent) { top += el.offsetTop; left += el.offsetLeft; }
        c.el.style.transform = `translate(${lerp(left - 3, root.offsetWidth - 47 - (n - i) * 17, t)}px, ${lerp(34 + top * open - 4, 6, t)}px) scale(${lerp(0.8, 1, t)})`;
        show(c.el, clamp(t * 1.7 - 0.25), 2);
      });

      title.set(say);
      title.tick(dt, quick);
      $('title').style.width = `${[...$('title').children].find((s) => s.textContent === say).offsetWidth}px`;
      if ($('count').textContent !== count) $('count').textContent = count;
      root.style.setProperty('--state', color);
      $('arc').style.strokeDasharray = `${arc.x} 2`;
      $('arc').style.opacity = clamp(arc.x * 50);
      show($('ring'), 1 - good.x, 0);
      show($('good'), good.x, 0);
      $('good').style.transform = `scale(${lerp(0.5, 1, good.x)})`;

      show($('menu'), menuS.x, 4);
      $('menu').style.transform = `translateY(${(1 - menuS.x) * -4}px) scale(${lerp(0.95, 1, menuS.x)})`;
      $('menu').inert = !menuOpen;
      $('more').ariaExpanded = menuOpen;
      if (menuS.x < 0.01) { // rows only change while the menu is out of sight
        for (const m of items) {
          const html = `<span>${icon(read(m.icon))}</span>${read(m.text)}`;
          if (m.html !== html) m.el.innerHTML = m.html = html;
          m.el.disabled = !!read(m.off);
        }
      }
    },
  };
}
