// npm test            every experiment
// npm test -- 002-x   just one
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const dir = new URL('../experiments/', import.meta.url);
const names = process.argv[2] ? [process.argv[2]] : (await readdir(dir)).sort();
const server = await serve(0);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const name of names) {
    const errors = [];
    const open = async (opts = {}) => {
      const page = await browser.newPage({ viewport: { width: 390, height: 700 }, ...opts });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/experiments/${name}/`);
      await page.waitForFunction(() => window.demo);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'overflows on a phone');
      return page;
    };
    const { default: test } = await import(new URL(`${name}/test.mjs`, dir));
    await test({ open, assert });
    assert.deepEqual(errors, []);
    console.log(`${name} passed`);
  }
} finally {
  await browser.close();
  server.close();
}
