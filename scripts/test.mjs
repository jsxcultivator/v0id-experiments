import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const server = await serve(0);
const browser = await chromium.launch({ channel: 'chrome' });
const url = `http://127.0.0.1:${server.address().port}/experiments/001-tape-undo/`;
const errors = [];
const open = async (opts = {}) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 700 }, ...opts });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  return page;
};
const state = (p) => p.evaluate(() => window.demo.state());
const settle = async (p, n) => { await p.waitForFunction((n) => window.demo.state().head === n, n); return state(p); };
const del = (p, name) => p.getByRole('button', { name: `Delete ${name}` }).click();

let p = await open();
const trash = p.getByRole('button', { name: 'Delete Rain, window open' });
await trash.hover(); await p.waitForTimeout(500);
assert.equal(await trash.evaluate((e) => getComputedStyle(e).backgroundColor), 'rgba(255, 219, 220, 0.75)');
assert.equal(await p.evaluate(() => document.querySelectorAll('.bars i')[40].style.background.includes('100%')), true);
await p.mouse.move(5, 5); await p.waitForTimeout(500);
assert.equal(await trash.evaluate((e) => getComputedStyle(e).backgroundColor), 'rgba(255, 219, 220, 0)');
await del(p, 'Kitchen chorus'); await del(p, 'Mum humming'); // second click lands mid-animation
assert.deepEqual((await settle(p, 2)).gone, [1, 0, 0, 0, 1]);
const box = await p.locator('#head').boundingBox(); const x = box.x + 1, y = box.y + 25;
await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 34, y, { steps: 5 });
await p.waitForTimeout(300);
const half = (await state(p)).head; assert.ok(Math.abs(half - 1.5) < 0.02, `half scrub was ${half}`);
await p.mouse.move(x - 136, y, { steps: 8 }); await p.waitForTimeout(400);
assert.ok(await p.locator('#tip span').first().evaluate((e) => +e.style.opacity) > 0.99); // 'All restored'
await p.mouse.up();
assert.deepEqual((await settle(p, 0)).gone, [0, 0, 0, 0, 0]);
await p.locator('#rail').focus(); await p.keyboard.press('End'); await settle(p, 2);
await p.keyboard.press('Control+z'); await settle(p, 1);
await del(p, 'Rain, window open');
assert.deepEqual((await settle(p, 2)).tape, [0, 2]); // redo tail replaced
for (const n of ['Bassline on the bus', 'Second verse maybe', 'Mum humming']) await del(p, n);
await settle(p, 5);
assert.equal(await p.locator('#empty').evaluate((e) => e.style.opacity), '1');
assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

p = await open({ reducedMotion: 'reduce' });
await del(p, 'Mum humming'); await p.waitForTimeout(50);
assert.equal((await state(p)).head, 1);
assert.deepEqual(errors, []);
await browser.close(); server.close();
console.log('All checks passed');
