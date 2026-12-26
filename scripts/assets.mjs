// Renders the README banners and the preview GIFs.
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await serve(0);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 360 }, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${server.address().port}/assets/banner.html`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${root}assets/banner-light.png` });
await page.evaluate(() => document.body.classList.add('dark'));
await page.screenshot({ path: `${root}assets/banner-dark.png` });
await browser.close();
server.close();
for (const name of await readdir(`${root}experiments`)) {
  const dir = `${root}experiments/${name}`;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${dir}/video.mp4`, '-vf', 'fps=25,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none', `${dir}/preview.gif`], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed on ${name}`);
}
