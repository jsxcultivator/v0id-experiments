import { run } from '../../lib/run.js';
import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { rng, canvas, fit, still, inside } from '../../lib/stage.js';
import { W, H, K, PANEL, CODE, draw, foil, fill, scratch } from './art.js';

await Promise.all(['600 20px Allo', '500 12px "Geist Mono"', '600 12px "Geist Mono"'].map((f) => document.fonts.load(f)));
const $ = (id) => document.getElementById(id), R = rng(5);
const card = $('card'), { art, mask } = draw(), layer = foil();
const VW = W + 80, VH = H + 80, DEPTH = 1300; // the canvas is larger than the card, so it has room to tilt
card.width = VW * K; card.height = VH * K;

// One shader lights the whole card, so ink, foil and the scratch layer all react to the same tilt.
const gl = card.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, `attribute vec2 p; varying vec2 uv; uniform vec4 turn; // cos and sin of the turn around x, then around y
void main() {
  uv = vec2(p.x, 1.0 - p.y); vec2 c = (uv - 0.5) * vec2(${W}.0, ${H}.0);
  float z = -c.x * turn.w, y = c.y * turn.x - z * turn.y, depth = c.y * turn.y + z * turn.x;
  gl_Position = vec4(c.x * turn.z / ${VW / 2}.0, -y / ${VH / 2}.0, 0.0, 1.0 - depth / ${DEPTH}.0);
}`));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, `precision highp float;
varying vec2 uv; uniform sampler2D art, mask, foil; uniform vec2 tilt; uniform vec4 panel; uniform vec2 px;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 pearl(float x) { vec3 c = 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.02, 0.36, 0.64))); return mix(c, vec3(1.0, 0.93, 0.84), 0.24); }
void main() {
  vec3 col = texture2D(art, uv).rgb;
  float shiny = texture2D(mask, uv).r;
  vec2 q = uv - vec2(0.28, 0.54); q.x *= 1.587;
  float ring = length(q) * 2.3 + 0.12 * sin(atan(q.y, q.x) * 3.0) + 0.05 * sin(uv.x * 31.0 + uv.y * 17.0);
  vec3 rainbow = pearl(ring + dot(uv, vec2(0.35, -0.55)) + tilt.x * 0.95 + tilt.y * 0.7);
  float sweep = exp(-pow((uv.x * 0.86 + uv.y * 0.5 - 0.62 - tilt.x * 1.05 + tilt.y * 0.4) * 3.4, 2.0));
  col = mix(col, rainbow * (0.80 + 0.35 * sweep), shiny * 0.92);
  col += (0.13 + 0.12 * shiny) * sweep;
  col += (hash(floor(uv / px)) - 0.5) * 0.022;
  vec2 f = (uv - panel.xy) / panel.zw;
  if (f.x > -0.02 && f.x < 1.02 && f.y > -0.06 && f.y < 1.06) {
    vec2 e = px / panel.zw;
    vec4 s = texture2D(foil, f);
    float inBox = step(0.0, f.x) * step(f.x, 1.0) * step(0.0, f.y) * step(f.y, 1.0);
    float left = s.a * inBox;
    float up = texture2D(foil, f - e * vec2(1.6, 2.2)).a, down = texture2D(foil, f + e * vec2(1.6, 2.2)).a;
    float drop = texture2D(foil, f - e * vec2(3.0, 4.5)).a;
    col *= 1.0 - 0.34 * drop * (1.0 - left) * inBox;
    float grain = hash(floor(uv / px * vec2(0.12, 1.0))) * 0.5 + hash(floor(uv / px)) * 0.5;
    float band = exp(-pow((f.x + f.y * 0.25 - 0.45 - tilt.x * 1.7) * 2.3, 2.0));
    float print = s.a > 0.01 ? s.r / max(s.a, 0.01) : 1.0;
    vec3 silver = vec3(0.60, 0.585, 0.63) + (grain - 0.5) * 0.09 + band * 0.27 + (print - 1.0) * 0.22;
    silver = mix(silver, silver * (0.55 + 0.75 * pearl(f.x * 0.9 + f.y * 0.35 + tilt.x * 1.1)), 0.42);
    silver += (down - up) * 0.55 * -1.0 * 0.6;
    col = mix(col, silver, left);
  }
  // Corners are cut here and not with border-radius, which softens the card when it is enlarged.
  vec2 size = vec2(600.0, 378.0), k = abs(uv * size - size * 0.5) - size * 0.5 + 24.0;
  float edge = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - 24.0;
  col = mix(col, vec3(0.99, 0.93, 0.88), smoothstep(-1.3, -0.5, edge) * (0.25 + 0.5 * sweep));
  float a = 1.0 - smoothstep(-0.35, 0.0, edge);
  gl_FragColor = vec4(col * a, a);
}`));
gl.linkProgram(prog); gl.useProgram(prog);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
const u = (n) => gl.getUniformLocation(prog, n);
const textures = [art, mask, layer.canvas].map((src, i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, i < 2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (i < 2) gl.generateMipmap(gl.TEXTURE_2D); return t; });
['art', 'mask', 'foil'].forEach((n, i) => gl.uniform1i(u(n), i));
gl.uniform4f(u('panel'), PANEL.x / W, PANEL.y / H, PANEL.w / W, PANEL.h / H); gl.uniform2f(u('px'), 1 / (W * K), 1 / (H * K));
const uTilt = u('tilt'), uTurn = u('turn');
let turn = [1, 0, 1, 0];

const bits = canvas($('bits'), 720, 620, 4), crumbs = [];
const GX = 58, GY = 15, clear = new Uint8Array(GX * GY);
let cleared = 0, phase = 'covered', aim = null, last = null, dirty = false, auto = null, t = 0, copiedAt = -9;
const tx = { x: 0, v: 0 }, ty = { x: 0, v: 0 }, swap = { x: 1 };

function cut(a, b, wide = 1) { // a and b are in panel coordinates
  scratch(layer, a, b, wide); dirty = true;
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2)), r = 8 * wide; let fresh = 0;
  for (let i = 0; i <= n; i++) {
    const x = lerp(a.x, b.x, i / n), y = lerp(a.y, b.y, i / n);
    for (let gy = Math.max(0, Math.floor((y - r) / 4.13)); gy < Math.min(GY, (y + r) / 4.13); gy++) for (let gx = Math.max(0, Math.floor((x - r) / 4.03)); gx < Math.min(GX, (x + r) / 4.03); gx++) if (!clear[gy * GX + gx] && Math.hypot(gx * 4.03 + 2 - x, gy * 4.13 + 2 - y) < r) { clear[gy * GX + gx] = 1; fresh++; }
  }
  cleared = clear.reduce((s, v) => s + v, 0) / clear.length;
  if (!still.matches) for (let i = 0; i < Math.min(9, fresh * 0.5); i++) crumbs.push({ x: 60 + PANEL.x + b.x + (R() - 0.5) * 14, y: 60 + PANEL.y + b.y + (R() - 0.5) * 12, vx: clamp((b.x - a.x) * 9, -120, 120) * R() + (R() - 0.5) * 70, vy: -30 - R() * 80, a: R() * 6, va: (R() - 0.5) * 16, w: 1.5 + R() * 5, h: 1 + R() * 1.8, l: R(), life: 0.9 + R() * 0.6 });
  if (cleared > 0.8 && phase === 'covered') finish();
}
function finish() { // the last scraps let go on their own
  phase = 'open'; aim = null; auto = null; label('Copy code'); $('status').textContent = `Gift card code ${CODE}`;
  if (still.matches) { layer.clearRect(0, 0, PANEL.w, PANEL.h); dirty = true; return; }
  sweepOut = 0;
}
let sweepOut = null;
let shown = 'a';
function label(s) { const next = shown === 'a' ? 'b' : 'a'; $(next).textContent = s; $(next).removeAttribute('aria-hidden'); $(shown).setAttribute('aria-hidden', 'true'); shown = next; swap.x = 0; }
$('a').textContent = 'Reveal code';

// From the pointer back through the perspective to a point on the tilted card.
const local = (e) => {
  const m = inside(card, e), X = (m.x - 0.5) * VW, Y = (m.y - 0.5) * VH, [ca, sa, cb, sb] = turn;
  const a = cb - (X * sb * ca) / DEPTH, b = (X * sa) / DEPTH, c = sb * sa - (Y * sb * ca) / DEPTH, d = ca + (Y * sa) / DEPTH, det = a * d - b * c;
  return { x: (X * d - b * Y) / det + W / 2 - PANEL.x, y: (a * Y - c * X) / det + H / 2 - PANEL.y };
};
const over = (p, pad = 8) => p.x > -pad && p.y > -pad && p.x < PANEL.w + pad && p.y < PANEL.h + pad;
card.addEventListener('pointermove', (e) => {
  const m = inside($('stage'), e); aim = { x: clamp(m.x) * 2 - 1, y: clamp(m.y) * 2 - 1 };
  const p = local(e); card.style.cursor = over(p) && phase === 'covered' ? 'grab' : ''; card.toggleAttribute('data-hand', over(p) && phase === 'covered');
  if (last) { cut(last, p); last = phase === 'covered' ? p : null; }
});
card.addEventListener('pointerdown', (e) => { const p = local(e); if (phase !== 'covered' || !over(p)) return; card.setPointerCapture(e.pointerId); last = p; cut(p, { x: p.x + 0.5, y: p.y }); });
for (const n of ['pointerup', 'pointercancel']) card.addEventListener(n, () => { last = null; });
card.addEventListener('pointerleave', () => { if (!last) aim = null; });
$('go').addEventListener('click', async () => {
  if (phase === 'covered') { if (still.matches) finish(); else auto ??= { i: 0, p: { x: -4, y: 6 } }; return; }
  let ok = true; try { await navigator.clipboard.writeText(CODE); } catch { ok = false; }
  label(ok ? 'Copied' : 'Couldn\u2019t copy'); copiedAt = t;
});

function tick(dt) {
  t += dt;
  if (auto) for (let k = 0; k < 2 && auto; k++) { // back and forth, working down
    auto.i += dt * 1.25 / 2; const y = 6 + auto.i * 52, x = PANEL.w * (0.5 - 0.53 * Math.cos(auto.i * 27)), p = { x, y }; cut(auto.p, p, 1.25); if (auto) auto.p = p; if (auto && auto.i > 1) finish();
  }
  if (sweepOut !== null) {
    const before = sweepOut; sweepOut += dt / 0.45;
    for (let gx = Math.floor(before * GX); gx < Math.min(GX, sweepOut * GX); gx++) { layer.globalCompositeOperation = 'destination-out'; layer.fillStyle = '#000'; layer.fillRect(gx * 4.03, 0, 4.3, PANEL.h); for (let gy = 0; gy < GY; gy++) if (!clear[gy * GX + gx]) crumbs.push({ x: 62 + PANEL.x + gx * 4.03, y: 62 + PANEL.y + gy * 4.13, vx: 20 + R() * 60, vy: -20 - R() * 70, a: R() * 6, va: (R() - 0.5) * 14, w: 3 + R() * 3, h: 2 + R() * 2, l: R(), life: 0.8 + R() * 0.6 }); dirty = true; }
    if (sweepOut >= 1) { sweepOut = null; layer.clearRect(0, 0, PANEL.w, PANEL.h); dirty = true; }
  }
  if (phase === 'open' && copiedAt > 0 && t - copiedAt > 1.8) { copiedAt = -9; label('Copy code'); }
  const calm = last || auto ? 0.35 : 1, goal = still.matches ? null : aim;
  stepSpring(tx, goal ? goal.x * calm : 0, 9, dt); stepSpring(ty, goal ? goal.y * calm : 0, 9, dt);
  // The tilt happens in the shader. A CSS 3D transform resamples the canvas and makes the fine lines jagged.
  const ax = (-ty.x * 9 * Math.PI) / 180, ay = (tx.x * 12 * Math.PI) / 180; turn = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay)];
  gl.uniform4f(uTurn, ...turn); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  $('shade').style.transform = `translate(${-tx.x * 12}px, ${12 - ty.x * 7}px)`;
  swap.x = Math.min(1, swap.x + dt / 0.24);
  for (const id of ['a', 'b']) { const k = id === shown ? clamp(swap.x * 2 - 1) : clamp(1 - swap.x * 2), s = $(id).style; s.opacity = k; s.filter = k < 1 ? `blur(${(1 - k) * 4}px)` : ''; }
  if (dirty) { gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer.canvas); dirty = false; }
  gl.uniform2f(uTilt, tx.x * 0.5, ty.x * 0.5); gl.viewport(0, 0, card.width, card.height); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  bits.clearRect(0, 0, 720, 620);
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i]; c.life -= dt; if (c.life <= 0) { crumbs.splice(i, 1); continue; }
    c.vy += 620 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
    const l = Math.round(lerp(120, 205, 0.5 + 0.5 * Math.sin(c.a * 2 + c.l * 6)));
    bits.save(); bits.globalAlpha = clamp(c.life * 4); bits.translate(c.x, c.y); bits.rotate(c.a); bits.fillStyle = `rgb(${l},${l - 5},${l + 6})`; bits.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * (0.4 + 0.6 * Math.abs(Math.cos(c.a * 1.7)))); bits.restore();
  }
}
fit(document.querySelector('main'), 730);
run(tick, () => ({ phase, cleared, label: $(shown).textContent, crumbs: crumbs.length, tilt: [tx.x, ty.x], left: (() => { const d = layer.getImageData(0, 0, PANEL.w * 4, PANEL.h * 4).data; let n = 0; for (let i = 3; i < d.length; i += 64) n += d[i] > 20; return n / (d.length / 64); })() }));
