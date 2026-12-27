export default async function test({ open, assert }) {
  const p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const settled = async () => { const s = await state(); s.y.forEach((y, i) => assert.ok(Math.abs(y - s.rest[i]) < 0.5, `layer ${i} did not settle`)); return s; };
  assert.equal((await state()).title, 'Sandwich');
  const cheese = await p.locator('.layer').nth(3).boundingBox(), x = cheese.x + 60, y = cheese.y + cheese.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - 140, { steps: 10 }); await p.waitForTimeout(100);
  assert.equal((await state()).order[0], 'Cheese');
  // Let go, grab it again before it lands and put it back.
  await p.mouse.up(); await p.mouse.down(); await p.mouse.move(x, y, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(900);
  let s = await settled();
  assert.deepEqual([s.order, s.verdict], [['Bread', 'Lettuce', 'Ham', 'Cheese', 'Bread'], 'Yes']);

  const press = async (n, key, times = 1) => { await p.locator('.layer').nth(n).focus(); for (let i = 0; i < times; i++) await p.keyboard.press(key); await p.waitForTimeout(700); return settled(); };
  assert.equal((await press(0, 'ArrowDown')).title, 'Open sandwich');
  assert.equal((await press(4, 'ArrowUp')).title, 'Inside out');
  assert.equal((await press(4, 'ArrowUp')).title, 'Bread sandwich');
  assert.equal((await press(4, 'ArrowDown', 9)).order[4], 'Bread');
  assert.equal((await press(0, 'ArrowDown', 2)).title, 'Fancy toast');
  assert.equal((await press(0, 'ArrowUp', 9)).title, 'Sandwich');

  const r = await open({ reducedMotion: 'reduce' });
  await r.locator('.layer').nth(3).focus(); await r.keyboard.press('ArrowUp'); await r.waitForTimeout(80);
  s = await r.evaluate(() => window.demo.state());
  assert.ok(Math.abs(s.y[2] - s.rest[2]) < 0.5);
}
