export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const phase = (name) => p.waitForFunction((n) => window.demo.state().phase === n, name);
  assert.equal((await state()).title, 'Checkout is failing');
  await p.getByRole('button', { name: 'Find it' }).click();
  await phase('found'); await p.waitForTimeout(500);
  let s = await state();
  assert.deepEqual(s.tested, [31, 47, 39, 43, 41, 40]);
  assert.equal(s.left, '1 commit');
  const row = await p.locator('#steps li').nth(1).boundingBox();
  await p.mouse.move(row.x - 60, row.y + row.height / 2); await p.waitForTimeout(300);
  assert.equal((await state()).tip, 'Fix typo in footer');
  await p.keyboard.press('d'); await p.waitForTimeout(500);
  assert.ok(await p.evaluate(() => +document.documentElement.style.getPropertyValue('--d')) > 0.99);
  await p.getByRole('button', { name: 'Revert' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  assert.equal((await state()).title, 'Checkout is passing');
  await p.getByRole('button', { name: 'Undo' }).click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Find it' }).click(); await p.waitForTimeout(1100); // runs again from the start
  assert.deepEqual((await state()).tested, [31]);
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('button', { name: 'Find it' }).click(); await phase('found');
}
