import { stepSpring } from './spring.js';

// Text that cross-fades when it changes. Each message keeps its own element inside `box`.
export function label(box, className = '') {
  const all = new Map();
  let current;
  return {
    get text() { return current; },
    set(text) {
      if (!all.has(text)) {
        const el = document.createElement('span');
        el.className = className;
        el.textContent = text;
        box.append(el);
        all.set(text, { el, s: { x: all.size ? 0 : 1, v: 0 } });
      }
      current = text;
    },
    tick(dt, quick = 1) {
      for (const [text, { el, s }] of all) {
        stepSpring(s, +(text === current), 30 * quick, dt);
        el.style.opacity = s.x;
        el.style.filter = s.x > 0.99 || s.x < 0.01 ? 'none' : `blur(${(1 - s.x) * 3}px)`;
        el.setAttribute('aria-hidden', text !== current);
      }
    },
  };
}
