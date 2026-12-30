import { rng } from '../../lib/stage.js';
import { clamp, lerp, smooth } from '../../lib/spring.js';

// All artwork is drawn here from formulas: an ammonite in engraved lines, a rosette and a tide.
export const W = 600, H = 378, K = 4, PANEL = { x: 338, y: 262, w: 234, h: 62 }, CODE = '7QK4 M9XR 2HDC';
const INK = '#2B0F3A', TAU = Math.PI * 2;
const layer = () => { const c = document.createElement('canvas'); c.width = W * K; c.height = H * K; const g = c.getContext('2d'); g.scale(K, K); return g; };

export function draw() {
  const g = layer(), m = layer(); // g is what is printed, m (red) is where the paper is foil
  m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
  let f = g.createLinearGradient(0, 0, W, H);
  [[0, '#FFD9A0'], [0.38, '#FFB48A'], [0.7, '#FF8F7E'], [1, '#F0708C']].forEach(([a, c]) => f.addColorStop(a, c));
  g.fillStyle = f; g.fillRect(0, 0, W, H);
  let glow = g.createRadialGradient(470, 90, 10, 470, 90, 250); glow.addColorStop(0, '#FFF0C9'); glow.addColorStop(1, '#FFF0C900');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);

  // Rosette behind the amount
  g.lineWidth = 0.55;
  for (let i = 0; i < 34; i++) {
    g.beginPath(); const base = 26 + i * 5.6, k = i / 34;
    for (let j = 0; j <= 720; j++) { const a = (j / 720) * TAU, r = base + (9 + i * 0.55) * Math.sin(a * 12 + i * 0.21) + 6 * Math.sin(a * 5 - i * 0.13); g.lineTo(486 + r * Math.cos(a), 96 + r * Math.sin(a)); }
    g.strokeStyle = `rgba(${lerp(224, 120, k)},${lerp(70, 40, k)},${lerp(60, 130, k)},${0.62 - k * 0.42})`; g.stroke();
  }
  // Tide: stacked contour lines that swell
  for (let i = 0; i < 44; i++) {
    const k = i / 43, y0 = 236 + i * 3.9; g.beginPath();
    for (let x = -4; x <= W + 4; x += 3) { const amp = 15 * (1 - k * 0.45); g.lineTo(x, y0 + amp * Math.sin(x * 0.0125 + i * 0.062 + 0.7) + amp * 0.42 * Math.sin(x * 0.031 - i * 0.1) + 2.4 * Math.sin(x * 0.083 + i * 0.4)); }
    g.strokeStyle = `rgba(${lerp(20, 60, k)},${lerp(128, 24, k)},${lerp(140, 120, k)},${0.3 + 0.55 * smooth(k)})`; g.lineWidth = lerp(0.5, 1.7, k); g.stroke();
  }

  // Ammonite. Each whorl is a tube that grows along a spiral.
  const cx = 168, cy = 204, R0 = 178, turns = 4, grow = Math.log(2.15) / TAU, end = -1.02;
  const outer = (a) => R0 * Math.exp(-grow * a), inner = (a) => outer(a + TAU) * 0.985; // a counts back from the mouth
  const pt = (a, s) => { const r = lerp(inner(a), outer(a), (s + 1) / 2), t = end - a; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  const outline = (c) => { c.beginPath(); for (let a = 0; a <= TAU + 0.02; a += 0.02) c.lineTo(...pt(a, 1)); for (let a = TAU; a >= 0; a -= 0.02) c.lineTo(...pt(a, -1)); };
  const whole = (c) => { c.beginPath(); for (let a = 0; a <= TAU; a += 0.02) c.lineTo(...pt(a, 1)); c.closePath(); };
  g.save(); g.shadowColor = '#5b174a'; g.shadowBlur = 26 * K; g.shadowOffsetY = 9 * K; whole(g); g.fillStyle = '#FBE3C4'; g.fill(); g.restore();
  whole(m); m.fillStyle = 'rgb(205,0,0)'; m.fill();
  const lx = -0.46, ly = -0.62, lz = 0.64;
  for (let whorl = turns - 1; whorl >= 0; whorl--) {
    const from = whorl * TAU, size = outer(from) - inner(from), lines = Math.max(7, Math.round(size / 2.9));
    for (let i = 0; i <= lines; i++) {
      const s = (i / lines) * 2 - 1;
      for (let a = from; a < from + TAU; a += 0.012 + whorl * 0.012) {
        const t = end - a, tube = outer(a) - inner(a), rib = Math.sin(a * 23 + s * s * 1.5 + 0.35 * s), side = Math.cos(a * 23 + s * s * 1.5 + 0.35 * s);
        const nz = Math.sqrt(Math.max(0.02, 1 - s * s * 0.97)), radial = s * 0.98, along = side * 0.75 * (1 - 0.6 * s * s);
        const nx = radial * Math.cos(t) - along * Math.sin(t), ny = radial * Math.sin(t) + along * Math.cos(t), len = Math.hypot(nx, ny, nz);
        const light = clamp((nx * lx + ny * ly + nz * lz) / len);
        const dark = clamp(1.04 - light * 1.12 - rib * 0.1 + (Math.abs(s) > 0.9 ? 0.25 : 0));
        const width = Math.min(3, (tube / lines) * 1.08) * clamp(dark, 0.07, 1); if (width < 0.16) continue;
        g.beginPath(); g.moveTo(...pt(a - 0.002, s)); g.lineTo(...pt(a + 0.014 + whorl * 0.012, s)); g.lineWidth = width; g.strokeStyle = INK; g.stroke();
        m.beginPath(); m.moveTo(...pt(a - 0.002, s)); m.lineTo(...pt(a + 0.014 + whorl * 0.012, s)); m.lineWidth = width; m.strokeStyle = '#000'; m.stroke();
      }
    }
  }
  g.strokeStyle = INK; g.lineWidth = 1.5; whole(g); g.stroke();
  // Mouth of the shell
  const [ax, ay] = pt(0, -1), [bx, by] = pt(0, 1), mx = (ax + bx) / 2, my = (ay + by) / 2, half = Math.hypot(bx - ax, by - ay) / 2;
  for (const c of [g, m]) { c.save(); c.translate(mx, my); c.rotate(end); c.beginPath(); c.ellipse(0, 0, half, half * 0.36, 0, 0, TAU); c.fillStyle = c === g ? INK : '#000'; c.fill(); c.restore(); }
  g.save(); g.translate(mx, my); g.rotate(end); g.strokeStyle = '#FFB48A'; g.lineWidth = 0.7;
  for (let i = 1; i < 7; i++) { g.beginPath(); g.ellipse(0, half * 0.03 * i, half * (1 - i * 0.12), half * 0.36 * (1 - i * 0.13), 0, 0.15, Math.PI - 0.15); g.stroke(); } g.restore();

  // Type
  g.fillStyle = INK; g.textBaseline = 'alphabetic';
  const allo = (size, w = 650) => { g.font = `${w} ${size}px Allo`; g.letterSpacing = `${-0.02 * size}px`; };
  allo(25); g.fillText('Tidewater', 340, 52);
  allo(92, 600); g.letterSpacing = '-4px'; g.fillText('$50', 336, 164);
  allo(15, 550); g.letterSpacing = '0px'; g.fillText('Gift card', 341, 191);
  g.font = '500 10.5px "Geist Mono"'; g.letterSpacing = '0.2px'; g.textAlign = 'right'; g.fillText('No. 0048 2217', 572, 49); g.textAlign = 'left';
  // Microprint around the edge
  g.font = '500 3.6px "Geist Mono"'; g.letterSpacing = '0.35px'; g.globalAlpha = 0.75; const micro = 'TIDEWATER GIFT CARD FIFTY DOLLARS \u00b7 '.repeat(9);
  g.save(); g.beginPath(); g.rect(26, 0, W - 52, H); g.clip(); g.fillText(micro, 28, 15); g.fillText(micro, 28, H - 11); g.restore(); g.globalAlpha = 1;

  // The clean strip under the scratch layer
  const p = PANEL; g.fillStyle = '#FFF4E2'; g.beginPath(); g.roundRect(p.x, p.y, p.w, p.h, 9); g.fill(); m.fillStyle = '#000'; m.beginPath(); m.roundRect(p.x, p.y, p.w, p.h, 9); m.fill();
  g.save(); g.clip(); g.strokeStyle = '#F0708C55'; g.lineWidth = 0.6;
  for (let i = 0; i < 13; i++) { g.beginPath(); for (let x = 0; x <= p.w; x += 2) g.lineTo(p.x + x, p.y + i * 5.2 + 3 * Math.sin(x * 0.07 + i * 0.5)); g.stroke(); } g.restore();
  g.fillStyle = INK; g.font = '600 22.5px "Geist Mono"'; g.letterSpacing = '-0.2px'; g.textAlign = 'center'; g.fillText(CODE, p.x + p.w / 2, p.y + p.h / 2 + 7.5); g.textAlign = 'left';
  return { art: g.canvas, mask: m.canvas };
}

export function foil() { // the scratch layer: alpha is how much is left, red carries its own print
  const p = PANEL, c = document.createElement('canvas'); c.width = p.w * 4; c.height = p.h * 4; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(4, 4);
  fill(g); return g;
}
export function fill(g) {
  const p = PANEL; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, p.w, p.h); g.save();
  g.beginPath(); g.roundRect(0, 0, p.w, p.h, 8); g.fillStyle = 'rgb(255,0,0)'; g.fill(); g.clip();
  g.strokeStyle = 'rgb(150,0,0)'; g.lineWidth = 1.1; // rows of small arches, like a tide mark
  for (let y = -4; y < p.h + 12; y += 7) for (let x = -14; x < p.w + 14; x += 14) for (const r of [6, 3.4]) { g.beginPath(); g.arc(x + ((y / 7) & 1) * 7, y + 6, r, Math.PI, TAU); g.stroke(); }
  g.restore();
}
const R = rng(23);
export function scratch(g, a, b, wide = 1) { // one stroke: a few rough parallel cuts
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
  g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.strokeStyle = '#000';
  for (let i = 0; i < 7; i++) {
    const o = ((i - 3) * 2.5 + (R() - 0.5) * 2) * wide; g.lineWidth = (1.6 + R() * 3) * (Math.abs(i - 3) > 2 ? 0.55 : 1.15) * wide;
    if (Math.abs(i - 3) === 3 && R() < 0.4) continue;
    g.beginPath(); g.moveTo(a.x + nx * o, a.y + ny * o); g.lineTo(b.x + nx * o + (R() - 0.5) * 1.6, b.y + ny * o + (R() - 0.5) * 1.6); g.stroke();
  }
}
