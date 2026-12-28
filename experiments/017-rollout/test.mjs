export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const button = (name) => p.getByRole('button', { name, exact: true }), field = p.getByRole('slider');
  const to = async (n) => { const b = await field.boundingBox(); return [b.x + (b.width * n) / 100, b.y + b.height / 2]; };
  assert.equal((await state()).goal, 5);
  await p.locator('.act').click(); await skip(3);
  let s = await state();
  assert.equal(s.goal, 25); assert.equal(s.status, 'Healthy, ready for more'); assert.equal(s.red, 0);
  // Dragging past 30% trips the error limit.
  await p.mouse.move(...await to(25)); await p.mouse.down(); await p.mouse.move(...await to(60), { steps: 5 }); await p.mouse.up(); await skip(3);
  s = await state();
  assert.equal(s.goal, 60); assert.equal(s.title, 'Rollout paused'); assert.ok(s.red > 4);
  await p.locator('.act').click(); await skip(3);
  s = await state();
  assert.equal(s.goal, 0); assert.equal(s.title, 'Rolled back'); assert.equal(s.red, 0); assert.ok(s.errors < 0.2);
  await p.locator('.act').click(); await skip(2);
  s = await state();
  assert.ok(s.fixed); assert.equal(s.goal, 5);
  await field.focus(); await p.keyboard.press('End'); await skip(3);
  s = await state();
  assert.equal(s.title, 'Rolled out'); assert.equal(s.red, 0);
  await p.keyboard.press('ArrowLeft');
  assert.equal((await state()).goal, 95);
  // A change of mind mid-move settles on the last choice.
  await p.keyboard.press('Home'); await skip(0.1); await p.keyboard.press('End'); await skip(3);
  assert.ok(Math.abs((await state()).share - 100) < 0.1);
  await button('More').click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Start again' }).click(); await skip(2);
  assert.equal((await state()).goal, 5);
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.locator('.act').click(); await p.waitForTimeout(80);
  assert.ok(Math.abs((await state()).share - 25) < 0.1);
}
