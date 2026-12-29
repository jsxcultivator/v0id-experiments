export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const line = p.getByRole('slider');
  const mid = async () => { const b = await line.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  let s = await state();
  const first = s;
  assert.equal(s.limit, 480); assert.ok(s.day > 18 && s.day < 31); assert.ok(s.bill > 480);
  // Lowering the limit brings the day forward. Raising it past the bill clears it.
  let [x, y] = await mid();
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 14, { steps: 4 }); await p.mouse.up(); await skip(1);
  s = await state();
  assert.ok(s.limit < 480); assert.ok(s.day < first.day);
  [x, y] = await mid();
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - 90, { steps: 6 }); await p.mouse.up(); await skip(1);
  s = await state();
  assert.equal(s.limit, 680); assert.equal(s.day, null); assert.equal(s.status, 'Stays under the limit');
  // Escape puts the line back where the drag began.
  [x, y] = await mid();
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 40, { steps: 4 }); await p.keyboard.press('Escape'); await p.mouse.up();
  assert.equal((await state()).limit, 680);
  await line.focus(); await p.keyboard.press('Home'); await skip(1);
  s = await state();
  assert.equal(s.limit, 330); assert.ok(s.limit > s.spent);
  // Each rule changes the bill.
  const full = s.bill;
  await p.getByRole('radio', { name: 'Slow down' }).click(); await skip(1);
  s = await state();
  assert.ok(s.bill < full && s.bill > 330);
  await p.keyboard.press('ArrowRight'); await skip(1);
  s = await state();
  assert.equal(s.mode, 'pause'); assert.equal(s.bill, 330); assert.ok(Math.abs(s.shown - 330) < 1);
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Fit this month' }).click(); await skip(1);
  assert.equal((await state()).day, null);
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('radio', { name: 'Pause' }).click(); await p.waitForTimeout(80);
  assert.ok(Math.abs((await state()).shown - 480) < 1);
}
