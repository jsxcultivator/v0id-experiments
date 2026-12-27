// Usage: npm run record -- 001-tape-undo
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const name = process.argv[2];
if (!name) throw new Error('Which experiment? e.g. npm run record -- 001-tape-undo');
const dir = join(root, 'experiments', name), frames = join(root, '.frames', name);
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });

const server = await serve(0);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 540, height: 540 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => { throw e; });
await page.goto(`http://127.0.0.1:${server.address().port}/experiments/${name}/?film`);
await page.evaluate(async () => {
  await document.fonts.ready;
  const c = document.createElement('div');
  c.id = 'film-cursor';
  c.style.cssText = 'position:fixed;left:0;top:0;z-index:9;pointer-events:none;transform-origin:0 0';
  c.innerHTML = '<svg width="22" height="28" viewBox="0 0 22 28" style="display:block;filter:drop-shadow(0 1px 1.5px #0005)"><path d="M1.5 1.5v20l4.8-4.4 3.3 7.8 3.7-1.6-3.3-7.6h6.7z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  c.innerHTML += `<svg id="film-hand" width="30" height="30" viewBox="0 0 256 256" style="position:absolute;left:-11px;top:-2px;visibility:hidden;filter:drop-shadow(0 1px 1.5px #0005)"><g fill="#fff" stroke="#fff" stroke-width="14"><path d="M224,104v50.93c0,46.2-36.85,84.55-83,85.06A83.71,83.71,0,0,1,80.6,215.4C58.79,192.33,34.15,136,34.15,136a16,16,0,0,1,6.53-22.23c7.66-4,17.1-.84,21.4,6.62l21,36.44a6.09,6.09,0,0,0,6,3.09l.12,0A8.19,8.19,0,0,0,96,151.74V32a16,16,0,0,1,16.77-16c8.61.4,15.23,7.82,15.23,16.43V104a8,8,0,0,0,8.53,8,8.17,8.17,0,0,0,7.47-8.25V88a16,16,0,0,1,16.77-16c8.61.4,15.23,7.82,15.23,16.43V112a8,8,0,0,0,8.53,8,8.17,8.17,0,0,0,7.47-8.25v-7.28c0-8.61,6.62-16,15.23-16.43A16,16,0,0,1,224,104Z"/></g><g fill="#111"><path d="M196,88a27.86,27.86,0,0,0-13.35,3.39A28,28,0,0,0,144,74.7V44a28,28,0,0,0-56,0v80l-3.82-6.13A28,28,0,0,0,35.73,146l4.67,8.23C74.81,214.89,89.05,240,136,240a88.1,88.1,0,0,0,88-88V116A28,28,0,0,0,196,88Zm12,64a72.08,72.08,0,0,1-72,72c-37.63,0-47.84-18-81.68-77.68l-4.69-8.27,0-.05A12,12,0,0,1,54,121.61a11.88,11.88,0,0,1,6-1.6,12,12,0,0,1,10.41,6,1.76,1.76,0,0,0,.14.23l18.67,30A8,8,0,0,0,104,152V44a12,12,0,0,1,24,0v68a8,8,0,0,0,16,0V100a12,12,0,0,1,24,0v20a8,8,0,0,0,16,0v-4a12,12,0,0,1,24,0Z"/></g></svg>`;
  document.body.append(c);
});

let n = 0, pos = { x: 430, y: 500 }, pressed = false, scale = 1;
async function frame() {
  await page.mouse.move(pos.x, pos.y);
  scale += ((pressed ? 0.86 : 1) - scale) * 0.3;
  await page.evaluate(([x, y, s]) => {
    document.getElementById('film-cursor').style.transform = `translate(${x - 1.5}px,${y - 1.5}px) scale(${s})`;
    const hand = !!document.elementFromPoint(x, y)?.closest('button:not(:disabled)');
    document.getElementById('film-hand').style.visibility = hand ? 'visible' : 'hidden';
    document.querySelector('#film-cursor svg').style.visibility = hand ? 'hidden' : 'visible';
    window.demo.tick(1 / 60);
  }, [pos.x, pos.y, scale]);
  await page.screenshot({ path: join(frames, `${String(n++).padStart(5, '0')}.png`) });
}
const ease = (t) => t * t * t * (10 + t * (6 * t - 15)); // minimum jerk, how a hand moves
const { default: film } = await import(pathToFileURL(join(dir, 'film.mjs')));
await film({
  wait: async (s) => { for (let i = 0; i < Math.round(s * 60); i++) await frame(); },
  moveTo: async (to, s) => {
    const from = pos, count = Math.round(s * 60);
    for (let i = 1; i <= count; i++) {
      const t = ease(i / count);
      pos = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      await frame();
    }
  },
  center: (sel) => page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }),
  down: () => { pressed = true; return page.mouse.down(); },
  up: () => { pressed = false; return page.mouse.up(); },
  key: (k) => page.keyboard.press(k),
  // Sent as a plain event, so the browser doesn't switch to showing keyboard focus rings.
  theme: () => page.evaluate(() => { dispatchEvent(new KeyboardEvent('keydown', { key: 'd' })); }),
});
console.log('end state', JSON.stringify(await page.evaluate(() => window.demo.state())));
await browser.close();
server.close();

const out = join(dir, 'video.mp4');
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '60', '-i', join(frames, '%05d.png'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: 'inherit' });
if (r.status !== 0) throw new Error('ffmpeg failed');
console.log(`${n} frames -> ${out}`);
