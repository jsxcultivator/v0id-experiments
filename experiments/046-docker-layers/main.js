import { run } from '../../lib/run.js';
import { stepSpring, clamp, lerp } from '../../lib/spring.js';
import { button } from '../../lib/button.js';
import { rng, canvas, fit, still, inside } from '../../lib/stage.js';

// Follows Docker's rule: a layer is reused only if its instruction, its files and every layer below it are unchanged.
// Times and the project are sample values. One second on screen is about 11 seconds of build.
const all = {
  from: { code: ['FROM', 'node:24-slim'], name: 'Base image', s: 0, thick: 17 }, dir: { code: ['WORKDIR', '/app'], name: 'Folder', s: 0.1, thick: 5 }, pkg: { code: ['COPY', 'package*.json ./'], name: 'Package list', s: 0.1, thick: 5 },
  src: { code: ['COPY', '. .'], name: 'Your code', s: 0.4, thick: 8 }, ci: { code: ['RUN', 'npm ci'], name: 'Dependencies', s: 24, thick: 22 }, app: { code: ['RUN', 'npm run build'], name: 'App build', s: 6.5, thick: 10 },
};
const fixed = ['from', 'dir'], BLUE = [47, 107, 255], WARM = [255, 122, 26], ROW = 46, W = 456, H = 560, N = 13, SPEED = 11;
const $ = (id) => document.getElementById(id), g = canvas($('stack'), W, H), spring = (x) => ({ x, v: 0 }), text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
let order = ['from', 'dir', 'pkg', 'src', 'ci', 'app'], version = 1, clock = 0, building = null, result = null, held = null, over = null;
const cache = new Set(), keys = () => { let k = ''; return order.map((id) => (k += `|${all[id].code.join(' ')}${id === 'src' ? `@${version}` : ''}`)); };
const valid = (o) => o[0] === 'from' && o[1] === 'dir' && o.indexOf('pkg') < o.indexOf('ci') && o.indexOf('ci') < o.indexOf('app') && o.indexOf('src') < o.indexOf('app');
const perChange = () => order.slice(order.indexOf('src')).reduce((s, id) => s + all[id].s, 0);
for (const k of keys()) cache.add(k);
// The order dots light up in: from the front corner back, a little ragged. Ranked, so half filled means half done.
const R = rng(4), rough = Array.from({ length: N * N }, (_, i) => 1 - ((i % N) + Math.floor(i / N)) / (2 * N - 2) + R() * 0.34), ranked = [...rough].sort((a, b) => a - b), grain = rough.map((v) => ranked.indexOf(v) / (N * N));
order.forEach((id, i) => { const a = all[id], el = a.el = document.createElement('div'); el.className = 'line'; el.innerHTML = `<span class="no"></span><em>${a.code[0]}</em> ${a.code[1]}`; Object.assign(a, { id, at: spring(i), out: spring(0), warm: spring(0), hollow: spring(0), hot: spring(0), fill: 1, no: el.firstChild }); $('lines').append(el);
  el.onpointerenter = () => { over = a; }; el.onpointerleave = () => { if (over === a) over = null; };
  if (fixed.includes(id)) return;
  el.classList.add('grab'); el.dataset.grab = ''; el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${a.code.join(' ')}. Use the up and down arrow keys to move it.`); el.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 14 14"><circle cx="4" cy="2.500" r="1.400"/><circle cx="10" cy="2.500" r="1.400"/><circle cx="4" cy="7" r="1.400"/><circle cx="10" cy="7" r="1.400"/><circle cx="4" cy="11.500" r="1.400"/><circle cx="10" cy="11.500" r="1.400"/></svg>');
  const y = (e) => inside($('lines'), e).y * 292;
  el.addEventListener('pointerdown', (e) => { if (e.button || building) return; el.setPointerCapture(e.pointerId); held = { a, y: y(e), at: order.indexOf(id), was: [...order], pos: order.indexOf(id) }; });
  el.addEventListener('pointermove', (e) => { if (held?.a !== a) return; held.pos = clamp(held.at + (y(e) - held.y) / ROW, 2, 5); move(a, Math.round(held.pos)); });
  const end = (e) => { if (held?.a !== a) return; if (e.type === 'pointercancel') order = held.was; held = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', (e) => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d && !building) { move(a, clamp(order.indexOf(id) + d, 0, 5)); e.preventDefault(); } });
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && held) { order = held.was; held = null; } });
function move(a, to) { const o = order.filter((x) => x !== a.id); o.splice(to, 0, a.id); if (valid(o) && o.join() !== order.join()) { order = o; result = null; } } // an order that can't build is refused
const PENCIL = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M230.14,70.54,185.46,25.85a20,20,0,0,0-28.29,0L33.86,149.17A19.85,19.85,0,0,0,28,163.31V208a20,20,0,0,0,20,20H92.69a19.86,19.86,0,0,0,14.14-5.86L230.14,98.82a20,20,0,0,0,0-28.28ZM91,204H52V165l84-84,39,39ZM192,103,153,64l18.34-18.34,39,39Z"/></svg>', HAMMER = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M251.34,112,183.88,44.08a96.1,96.1,0,0,0-135.77,0l-.09.09L34.25,58.4A8,8,0,0,0,45.74,69.53L59.47,55.35a79.92,79.92,0,0,1,18.71-13.9L124.68,88l-96,96a16,16,0,0,0,0,22.63l20.69,20.69a16,16,0,0,0,22.63,0l96-96,32,32a16,16,0,0,0,22.63,0l28.69-28.69A16,16,0,0,0,251.34,112Zm-89,2.33L140,136.67,119.31,116l22.35-22.35a8,8,0,0,0,0-11.32L94.32,35a80,80,0,0,1,78.23,20.41l44.22,44.51L188,128.66l-14.34-14.34A8,8,0,0,0,162.34,114.32Zm49,37.66-12-12L228,111.25l12,12Z"/></svg>', CHECK = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M232.49,80.49l-128,128a12,12,0,0,1-17,0l-56-56a12,12,0,1,1,17-17L96,183,215.51,63.51a12,12,0,0,1,17,17Z"/></svg>';
const edit = button($('edit'), { on: ['#ffffff', '#17181c', '#dcdee5'], off: ['#ffffff', '#b3b5bd', '#ecedf1'] }, 'on'), go = button($('build'), { ready: ['#17181c', '#ffffff', '#17181c'], busy: ['#fff0e4', '#b34f0b', '#ffd9bd'], kept: ['#ecf1ff', '#2456d6', '#d3dffd'] }, 'kept'), nudge = spring(0);
// Three rows of dots that fill like the layers do.
const DOTS = `<svg class="dots" viewBox="0 0 52 17">${Array.from({ length: 27 }, (_, i) => `<circle cx="${3 + Math.floor(i / 3) * 5.75}" cy="${2.75 + (i % 3) * 5.75}" r="1.900"/>`).join('')}</svg>`;
$('edit').onclick = () => { if (!building) { version++; result = null; nudge.v = 16; } };
$('build').onclick = () => { if (building) return; const k = keys(), miss = k.findIndex((x) => !cache.has(x)); if (miss < 0) return; building = { k, i: miss, s: 0, total: 0, kept: miss, all: order.slice(miss).reduce((s, id) => s + all[id].s, 0) }; for (let i = miss; i < 6; i++) all[order[i]].fill = 0; };

const iso = (x, y, cx, cy) => [cx + (x - y) * 72, cy + (x + y) * 36];
const plate = (() => { const p = [], r = 0.24; for (const [cx, cy, a] of [[1 - r, 1 - r, 0], [-1 + r, 1 - r, 90], [-1 + r, -1 + r, 180], [1 - r, -1 + r, 270]]) for (let i = 0; i <= 8; i++) { const t = ((a + i * 11.25) * Math.PI) / 180; p.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } return p; })();
const path = (cx, cy) => { g.beginPath(); for (const [x, y] of plate) g.lineTo(...iso(x, y, cx, cy)); g.closePath(); }, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), rgb = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`;
function tick(dt) {
  clock += dt; const q = still.matches ? 1 : dt;
  if (building) {
    let left = dt * (still.matches ? 999 : SPEED);
    while (left > 0 && building) {
      const a = all[order[building.i]], need = Math.max(a.s, 2.4) - building.s, use = Math.min(left, need); building.s += use; left -= use; a.fill = clamp(building.s / Math.max(a.s, 2.4)); // short steps stay visible
      if (use >= need - 1e-9) { cache.add(building.k[building.i]); building.total += a.s; building.i++; building.s = 0; if (building.i === 6) { result = { s: building.total, kept: building.kept }; building = null; } }
    }
  }
  const k = keys(), miss = k.findIndex((x) => !cache.has(x)), stale = (i) => miss >= 0 && i >= miss;
  let shown = building ? building.total + Math.min(building.s, all[order[building.i]].s) : 0;
  order.forEach((id, i) => {
    const a = all[id], me = held?.a === a, run = building?.i === i; if (me) { a.at.x = held.pos; a.at.v = 0; } else stepSpring(a.at, i, 17, q);
    stepSpring(a.out, +me, 16, q); stepSpring(a.warm, +(stale(i) || run), run || stale(i) ? 14 : 7, q); stepSpring(a.hollow, +(stale(i) && !run), 14, q); stepSpring(a.hot, +(over === a || me), 20, q);
    a.el.style.transform = `translateY(${a.at.x * ROW}px)`; a.el.classList.toggle('on', over === a && !me); a.el.classList.toggle('held', me); text(a.no, `${i + 1}`);
  });
  g.clearRect(0, 0, W, H); const GAP = 63, base = 448;
  for (const a of order.map((id) => all[id]).sort((x, y) => x.at.x - y.at.x)) {
    const i = order.indexOf(a.id), cx = 166 + a.out.x * 32, cy = base - a.at.x * GAP - a.thick - a.hot.x * 3, warm = clamp(a.warm.x), hue = mix(BLUE, WARM, warm), hollow = clamp(a.hollow.x);
    g.save(); g.shadowColor = 'rgba(28,40,80,.2)'; g.shadowBlur = 44; g.shadowOffsetY = 40; path(cx, cy + a.thick); g.fillStyle = '#d5dbe8'; g.fill(); g.restore();
    for (let y = a.thick; y > 0; y -= 0.5) { path(cx, cy + y); g.fillStyle = rgb(mix(mix([203, 214, 240], [250, 213, 184], warm), [255, 255, 255], (1 - y / a.thick) * 0.25)); g.fill(); }
    path(cx, cy); g.fillStyle = rgb(mix([246, 248, 254], [255, 249, 243], warm)); g.fill(); g.strokeStyle = rgb(hue, 0.28); g.lineWidth = 1; g.stroke();
    for (let n = 0; n < N * N; n++) { const u = ((n % N) - (N - 1) / 2) / ((N - 1) / 2) * 0.84, v = (Math.floor(n / N) - (N - 1) / 2) / ((N - 1) / 2) * 0.84, on = a.fill >= 1 ? 1 : clamp((a.fill * 1.08 - grain[n]) / 0.08), [x, y] = iso(u, v, cx, cy), full = on * (1 - hollow); g.beginPath(); g.ellipse(x, y, lerp(1.5, 3.5, full), lerp(0.75, 1.75, full), 0, 0, 7); g.fillStyle = rgb(hue, lerp(0.32, 1, full)); g.fill(); }
    // Name, time and state, level with the visible front of its slab
    const near = held && held.a !== a ? clamp((Math.abs(held.a.at.x - a.at.x) * GAP - 26) / 22) : 1; g.globalAlpha = near; // makes room for the label being dragged past
    const lx = cx + 160, ly = cy + a.thick / 2 + 1; g.beginPath(); g.moveTo(cx + 138, ly - 1); g.lineTo(lx - 7, ly - 1); g.strokeStyle = rgb(hue, 0.5); g.lineWidth = 1.2; g.stroke();
    g.textBaseline = 'alphabetic'; g.fillStyle = '#17181c'; g.font = '560 14.5px "Hanken Grotesk"'; g.fillText(a.name, lx, ly - 1); const run = building?.i === i; g.font = '400 13px "Hanken Grotesk"'; g.fillStyle = run || stale(i) ? '#c2570c' : '#797b83';
    g.fillText(run ? `Running, ${Math.min(building.s, a.s).toFixed(1)} s` : stale(i) ? `Will run, ${a.s.toFixed(1)} s` : a.id === 'from' ? 'Pulled' : 'In cache', lx, ly + 16); g.globalAlpha = 1;
  }
  $('sec').textContent = `${(building ? shown : num.x).toFixed(1)} s`; $('sec').style.color = building ? '#c2570c' : ''; stepSpring(num, perChange(), 12, q); text($('cost'), building ? 'Building' : 'After a code change, a build takes');
  const todo = miss < 0 ? 0 : 6 - miss; text($('sub'), building ? `Running ${order.length - building.kept} of 6 layers` : result ? `Built in ${result.s.toFixed(1)} s, reused ${result.kept} of 6 layers` : todo ? `${todo} of 6 layers need to run` : 'Everything is in cache'); $('build').disabled = !!building || !todo; $('edit').disabled = !!building;
  edit.set(`${PENCIL}Change code`, building ? 'off' : 'on'); stepSpring(nudge, 0, 15, q); edit.face().firstElementChild.style.transform = `rotate(${nudge.x * -34}deg)`;
  if (building) { go.set(`Building${DOTS}`, 'busy', 'busy'); const f = shown / building.all * 27; go.face().querySelectorAll('circle').forEach((c, i) => { c.style.opacity = lerp(0.24, 1, clamp(f - i)); }); }
  else if (todo) { const s = order.slice(miss).reduce((v, id) => v + all[id].s, 0).toFixed(1); go.set(`${HAMMER}Build<small>${s} s</small>`, 'ready'); } else go.set(`${CHECK}Up to date`, 'kept');
  edit.tick(q); go.tick(q);
}
const num = spring(perChange());
await Promise.all(['560 15px "Hanken Grotesk"', '400 13px "Hanken Grotesk"', '400 14px "Geist Mono"', '600 14px "Geist Mono"'].map((f) => document.fonts.load(f)));
fit(document.querySelector('main'), 920);
run(tick, () => { const k = keys(), miss = k.findIndex((x) => !cache.has(x)); return { order: [...order], building: !!building, result, perChange: perChange(), shown: $('sec').textContent, stale: miss < 0 ? [] : order.slice(miss), at: Object.fromEntries(order.map((id) => [id, all[id].at.x])) }; });
