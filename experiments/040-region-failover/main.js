import { run } from '../../lib/run.js';
import { stepSpring, clamp, lerp, smooth } from '../../lib/spring.js';
import { rng, canvas, fit, still, inside } from '../../lib/stage.js';
import { LAND } from './land.js';

const COLS = 128, ROWS = 50, P = 5, SKIP = 0;
const cell = (lon, lat) => ({ c: Math.round(((lon < -168 ? lon + 360 : lon) + 168) / (354 / COLS) - 0.5), r: Math.round((76 - lat) / (130 / 54) - 0.5) - SKIP });
const regions = [
  ['San Francisco', -122.4, 37.8, '#4C8DFF', 34], ['Virginia', -77.5, 39, '#A47CFF', 62], ['S\u00e3o Paulo', -46.6, -23.5, '#FF6FAE', 24],
  ['Frankfurt', 8.7, 50.1, '#35C98B', 58], ['Singapore', 103.8, 1.3, '#F2A33A', 66], ['Sydney', 151.2, -33.9, '#3CC6DD', 20],
].map(([name, lon, lat, colour, cap], i) => ({ i, name, colour, cap, ...cell(lon, lat), up: true, glow: 0, open: 0, req: { x: 0, v: 0 }, ms: { x: 0, v: 0 }, dim: { x: 1, v: 0 } }));
// Where requests come from, in thousands a second.
const cities = [
  [-122.4, 45.5, 4], [-118, 34, 9], [-104, 39.7, 3], [-99, 19.4, 6], [-96.8, 32.8, 6], [-87.6, 41.9, 7], [-74, 40.7, 13], [-79.4, 43.7, 4], [-80.2, 25.8, 4],
  [-74, 4.7, 3], [-58.4, -34.6, 4], [-46.6, -20, 8], [-70.6, -33, 2], [0, 51.5, 10], [2.3, 47, 7], [-3.7, 40.4, 4], [18, 59.3, 3], [21, 52.2, 4], [28, 41, 4],
  [37.6, 55.7, 3], [31, 30, 3], [3.4, 7, 3], [28, -26, 2], [37, 0, 2], [55, 25, 3], [77, 28.6, 8], [73, 19, 7], [100.5, 14, 4], [107, -6.5, 5], [121, 15, 3], [114, 23, 5], [127, 37.5, 5], [139.7, 36, 9],
  [151, -32, 5], [145, -37, 4], [116, -31, 1],
].map(([lon, lat, w]) => ({ ...cell(lon, lat), w, next: 0 }));
const far = (a, b) => { let dc = Math.abs(a.c - b.c); dc = Math.min(dc, COLS - dc); return Math.hypot(dc * 0.86, a.r - b.r); };
const nearest = (d) => { let best = null, m = 1e9; for (const g of regions) if (g.up) { const x = far(d, g); if (x < m) { m = x; best = g; } } return best; };
const R = rng(11);

// Every land dot belongs to the closest region that is up. A change spreads across the map as a wave.
const dots = [], at = new Map();
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (LAND[r + SKIP][c] === '#') {
  const d = { c, r, k: R() }; d.owner = nearest(d); d.old = d.owner; d.t0 = -9; d.dead = -9; dots.push(d); at.set(r * COLS + c, d);
}
for (const city of cities) city.owner = nearest(city);
let t = 0, focus = null, packets = [];

function reassign(from) {
  for (const d of [...dots, ...cities]) {
    const to = nearest(d); if (to === (d.goal ?? d.owner)) continue;
    d.goal = to;
    // Draining lets go from the centre outward, then the new region moves in from its own side.
    d.dead = from.up ? null : t + far(d, from) * 0.012;
    d.t0 = t + (from.up ? far(d, from) * 0.028 : 0.42 + far(d, to) * 0.021) + (d.k ?? 0) * 0.12;
  }
}
function toggle(g) {
  if (g.up && regions.filter((x) => x.up).length === 1) return; // the last one has to stay
  g.up = !g.up; reassign(g);
}

const ul = document.getElementById('rows');
regions.forEach((g) => {
  const li = document.createElement('li');
  li.innerHTML = `<svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<rect x="${(i % 3) * 4}" y="${Math.floor(i / 3) * 4}" width="3" height="3"/>`).join('')}</svg><span>${g.name}</span><canvas aria-hidden="true"></canvas><span class="num req"></span><span class="num ms"></span><button><span></span></button>`;
  ul.append(li); g.li = li; g.sq = [...li.querySelectorAll('rect')]; g.bar = canvas(li.querySelector('canvas'), 226, 13); g.button = li.querySelector('button');
  li.addEventListener('pointerenter', () => { focus = g; }); li.addEventListener('pointerleave', () => { if (focus === g) focus = null; });
  g.button.addEventListener('focus', () => { if (g.button.matches(':focus-visible')) focus = g; }); g.button.addEventListener('blur', () => { if (focus === g) focus = null; });
  g.button.addEventListener('click', () => toggle(g));
});
const map = document.getElementById('map'), ctx = canvas(map, COLS * P, ROWS * P);
const under = (e) => { const m = inside(map, e), d = at.get(Math.floor(m.y * ROWS) * COLS + Math.floor(m.x * COLS)); const q = { c: m.x * COLS, r: m.y * ROWS }; return regions.find((g) => far(q, g) < 3) ?? d?.goal ?? d?.owner ?? null; };
map.addEventListener('pointermove', (e) => { focus = under(e); }); map.addEventListener('pointerleave', () => { focus = null; });

const mix = (a, b, k) => { const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(n(a, i), n(b, i), k))).join()})`; };
function put(c, r, size, colour, alpha = 1) { ctx.globalAlpha = alpha; ctx.fillStyle = colour; const o = (P - size) / 2; ctx.fillRect(c * P + o, r * P + o, size, size); }
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const load = (g) => g.req.x / g.cap;
const status = (g) => (!g.up ? (g.flight || g.req.x > 0.6 ? 'Draining' : 'Offline') : load(g) > 1 ? 'Over capacity' : load(g) > 0.85 ? 'Near capacity' : 'Serving');

function tick(dt) {
  t += dt;
  // Ownership settles dot by dot, city by city. Everything below is counted from it.
  for (const d of [...dots, ...cities]) if (d.goal && t >= d.t0) { d.owner = d.goal; d.goal = null; }
  const req = regions.map(() => 0), dist = regions.map(() => 0); let all = 0, allDist = 0;
  for (const c of cities) {
    const live = c.owner; // draining keeps serving until the new region takes over
    const ms = 8 + far(c, live) * 3.1; req[live.i] += c.w; dist[live.i] += c.w * ms; all += c.w; allDist += c.w * ms;
  }
  for (const g of regions) {
    const quick = still.matches ? 1 : dt; g.flight = 0;
    stepSpring(g.req, req[g.i], 7, quick); if (req[g.i]) stepSpring(g.ms, dist[g.i] / req[g.i], 7, quick);
    stepSpring(g.dim, !focus?.up || focus === g ? 1 : 0.3, 16, quick); g.glow *= Math.exp(-dt * 5); stepSpring(g, 0, 1, 0);
  }
  // Requests travel along arcs, drawn only on the grid.
  if (!still.matches) for (const c of cities) if ((c.next -= dt) <= 0) {
    c.next = (3.4 / c.w) * (0.6 + R() * 0.8); const to = c.goal ? (c.goal.up && t > c.t0 - 0.2 ? c.goal : null) : c.owner;
    if (to?.up && far(c, to) > 1.5) packets.push({ a: c, b: to, x: 0, len: Math.max(3, far(c, to)) });
  }
  packets = packets.filter((p) => { p.x += (dt * 17) / p.len; if (p.x < 1) { p.b.flight++; return true; } p.b.glow = Math.min(1, p.b.glow + 0.35); return p.x < 1 + 4 / p.len; });

  ctx.clearRect(0, 0, COLS * P, ROWS * P);
  for (const d of dots) {
    const g = d.owner; let level = 0.3 + 0.2 * d.k, colour = g.colour, size = 2.5, dim = g.dim.x;
    const e = far(d, g); level += Math.max(0, 0.42 - e * 0.028);
    if (d.goal && d.dead !== null && t > d.dead) { // let go: a red edge, then nothing
      const f = clamp((t - d.dead) / 0.3); colour = '#F2504B'; level = lerp(0.95, 0.12, f); size = lerp(3.6, 2.2, f); dim = 1; if (f >= 1) colour = '#8a8a8a';
    } else {
      const f = clamp((t - d.t0) / 0.5); if (f < 1) { level = lerp(1, level, smooth(f)); size = lerp(4, 2.5, smooth(f)); dim = lerp(1, dim, f); }
    }
    put(d.c, d.r, size, colour, level * dim);
  }
  for (const p of packets) {
    const dc = p.b.c - p.a.c, dr = p.b.r - p.a.r, lift = Math.min(9, Math.abs(dc) * 0.24 + 0.5);
    for (let i = 0; i < 5; i++) {
      const x = p.x - (i * 0.95) / p.len; if (x < 0 || x > 1) continue;
      put(Math.round(p.a.c + dc * x), Math.round(p.a.r + dr * x - lift * 4 * x * (1 - x)), i ? 3 : 4, i ? p.b.colour : '#fff', [1, 0.95, 0.7, 0.45, 0.22][i] * p.b.dim.x);
    }
  }
  for (const g of regions) {
    const hot = g.up && load(g) > 1, colour = g.up ? (hot ? '#F2504B' : g.colour) : '#6b6b6b';
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      const m = Math.abs(x) + Math.abs(y); if (m > 3) continue;
      ctx.clearRect((g.c + x) * P, (g.r + y) * P, P, P);
      if (g.up) put(g.c + x, g.r + y, m < 2 ? 4 : 3, m === 0 ? '#fff' : colour, (m < 2 ? 1 : m === 2 ? 0.35 + 0.65 * g.glow : 0.12 + 0.6 * g.glow) * Math.max(0.45, g.dim.x));
      else if (Math.abs(x) === Math.abs(y)) put(g.c + x, g.r + y, 3.6, '#F2504B', 0.9);
    }
  }
  ctx.globalAlpha = 1;

  let up = 0;
  for (const g of regions) {
    up += g.up; const s = status(g), over = load(g), tone = !g.up ? '#F2504B' : over > 1 ? '#F2504B' : over > 0.85 ? '#F2A33A' : '#8f8f8f';
    g.li.classList.toggle('on', focus === g); g.li.style.color = g.up ? '#ededed' : '#8a8a8a';
    g.sq.forEach((q, i) => { const x = !g.up; q.setAttribute('fill', x ? '#F2504B' : over > 1 ? '#F2504B' : g.colour); q.setAttribute('opacity', x ? (i % 2 ? 0.18 : 1) : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5 - (i % 3) - Math.floor(i / 3)))); });
    const b = g.bar; b.clearRect(0, 0, 226, 13);
    for (let i = 0; i < 36; i++) for (let j = 0; j < 2; j++) { // 30 columns are full capacity, the last six are past it
      const lit = over * 30 > i + (j ? 0.5 : 0) && g.req.x > 0.2; b.fillStyle = lit ? (i >= 30 ? '#F2504B' : g.up ? g.colour : '#F2504B') : i >= 30 ? '#1c1c1c' : '#2c2c2c'; b.fillRect(i * 5.4 + (i >= 30 ? 3 : 0), 2.5 + j * 5, 3, 3);
    }
    const [q, m] = [g.li.querySelector('.req'), g.li.querySelector('.ms')];
    const rq = g.req.x < 0.05 ? '0' : `${g.req.x.toFixed(1)}k`; if (q.dataset.v !== rq) { q.dataset.v = rq; q.innerHTML = `${rq}<i>/s</i>`; }
    const ms = g.up ? `${Math.round(g.ms.x)}` : '\u2013'; if (m.dataset.v !== ms) { m.dataset.v = ms; m.innerHTML = g.up ? `${ms}<i> ms</i>` : ms; }
    const last = g.up && regions.filter((x) => x.up).length === 1, act = focus === g && !last;
    g.button.classList.toggle('act', act); g.button.disabled = last; text(g.button.firstChild, act ? (g.up ? 'Drain' : 'Restore') : s); g.button.style.color = tone;
    g.button.setAttribute('aria-label', `${g.up ? 'Drain' : 'Restore'} ${g.name}, ${s.toLowerCase()}`);
  }
  text(document.getElementById('says'), up === 6 ? 'All 6 regions serving' : `${up} of 6 regions serving`);
  text(document.getElementById('total'), `${regions.reduce((a, g) => a + g.req.x, 0).toFixed(1)}k req/s`);
  text(document.getElementById('median'), `${Math.round(all ? allDist / all : 0)} ms average latency`);
}
fit(document.querySelector('main'), 720);
for (let i = 0; i < 240; i++) tick(1 / 60);
run(tick, () => ({ regions: regions.map((g) => ({ name: g.name, up: g.up, req: g.req.x, ms: g.ms.x, load: load(g), status: status(g), dots: dots.filter((d) => d.owner === g && !d.goal).length })), total: regions.reduce((a, g) => a + g.req.x, 0), focus: focus?.name ?? null }));
