// A small face drawn into an SVG group, 52 units wide. Call draw() every frame.
export function face(parent, ink) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = `<ellipse cx="18" cy="21"/><ellipse cx="34" cy="21"/>
    <path fill="none" stroke-width="2.6" stroke-linecap="round" d="M14 21q4 3.4 8 0M30 21q4 3.4 8 0"/>
    <path stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  parent.append(g);
  const [left, right, lids, mouth] = g.children;
  g.setAttribute('fill', ink);
  lids.setAttribute('stroke', ink);
  mouth.setAttribute('stroke', ink);
  // mood: -1 sad to 1 happy. open: mouth. eye: size. closed: eyelids. x, y: where it looks.
  return { draw({ mood = 0, open = 0, eye = 1, closed = 0, x = 0, y = 0, width = 8 }) {
    g.setAttribute('transform', `translate(${x} ${y})`);
    for (const e of [left, right]) {
      e.setAttribute('rx', eye < 1 ? 2.8 + (1 - eye) * 2 : 2.8 * Math.sqrt(eye));
      e.setAttribute('ry', 3.6 * eye * (1 - closed));
      e.setAttribute('opacity', closed > 0.85 ? 0 : 1);
    }
    lids.setAttribute('opacity', Math.max(0, closed * 2 - 1));
    const m = 34 - mood * 2, half = width + Math.abs(mood) * 1.5;
    mouth.setAttribute('d', `M${26 - half} ${m}Q26 ${m + mood * 9 + open * 7} ${26 + half} ${m}Q26 ${m + mood * 9 - open * 8} ${26 - half} ${m}Z`);
  } };
}
