export default async function test({ open, assert }) {
  const p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const near = (a, b, by = 0.3) => assert.ok(Math.abs(a - b) <= by, `${a} is not near ${b}`);
  assert.equal((await state()).finish, 20);
  const b = await p.locator('.lane').nth(1).boundingBox(), scale = (await p.locator('#card').boundingBox()).width / 440;
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 40 * scale, y, { steps: 8 }); await p.waitForTimeout(500);
  let s = await state();
  near(s.finish, 25);
  s.ends.forEach((e) => near(e, s.finish)); // every lane follows the one being dragged
  await p.mouse.up();
  await p.locator('.lane').nth(2).focus(); await p.keyboard.press('ArrowRight');
  assert.equal((await state()).finish, 26);
  // Fold it, then change direction halfway.
  await p.locator('#head').click(); await p.waitForTimeout(60); await p.locator('#head').click(); await p.waitForTimeout(700);
  assert.equal((await state()).open, true);
  near((await p.locator('#body').boundingBox()).height, 256 * scale, 2);
  // Once the chicken is on, pushing dinner back makes it wait instead of moving its start.
  await p.waitForFunction(() => window.demo.state().now > 9.5);
  const before = await state();
  await p.locator('.lane').nth(2).focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  s = await state();
  assert.equal(s.starts[0], before.starts[0]);
  assert.deepEqual(s.waits, [2, 0, 0]);
  await p.waitForFunction(() => window.demo.state().ready, null, { timeout: 20000 });
  assert.equal((await state()).title, 'Dinner is ready');
  await p.locator('#head').click(); await p.waitForFunction(() => !window.demo.state().ready); // folds, then starts over
  assert.equal((await state()).title, 'Dinner in 20 min');

  const r = await open({ reducedMotion: 'reduce' });
  await r.locator('#head').press('Enter'); await r.waitForTimeout(80);
  assert.ok(await r.evaluate(() => document.getElementById('body').offsetHeight) < 1);
}
