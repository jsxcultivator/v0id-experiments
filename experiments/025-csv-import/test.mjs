export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const col = (n) => p.locator('.col').nth(n), field = (n) => p.locator('.field').nth(n);
  const act = p.locator('.act');
  const pull = async (a, b) => { await p.mouse.move(...await mid(a)); await p.mouse.down(); await p.mouse.move(...await mid(b), { steps: 5 }); };
  let s = await state();
  assert.deepEqual(s.to, [null, 1, null, null, null]); assert.equal(s.status, '3 fields left to match'); assert.ok(await act.isDisabled());
  // Hovering a field previews the value. Letting go keeps it.
  await pull(col(2), field(0)); await skip(0.5);
  s = await state();
  assert.equal(s.fields[0], 'Name: Ana Duarte'); assert.equal(s.to[2], null);
  await p.mouse.up(); await skip(1);
  assert.equal((await state()).to[2], 0);
  // The wrong type says why, and doesn't stick.
  await pull(col(0), field(3)); await skip(0.4);
  assert.equal((await state()).status, 'Revenue needs an amount');
  await p.mouse.up(); await skip(1);
  assert.equal((await state()).to[0], null);
  // Pulling a wire off a field and dropping it elsewhere disconnects it. Escape keeps it.
  await pull(field(0), col(4)); await p.keyboard.press('Escape'); await p.mouse.up(); await skip(0.5);
  assert.equal((await state()).to[2], 0);
  await pull(field(0), col(4)); await p.mouse.up(); await skip(0.5);
  assert.equal((await state()).to[2], null);
  // A second column takes over a field that is already matched.
  await pull(col(2), field(4)); await p.mouse.up(); await pull(col(4), field(4)); await p.mouse.up(); await skip(0.5);
  s = await state();
  assert.equal(s.to[2], null); assert.equal(s.to[4], 4); assert.equal(s.fields[4], 'Ref code: LX-4471');
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Match by type' }).click(); await skip(1.5);
  s = await state();
  assert.deepEqual(s.to, [2, 1, 0, 3, 4]); assert.equal(s.fields[2], 'Signup date: Mar 14, 2026'); assert.equal(s.status, 'Ready to import');
  // Import can be cancelled, finished and undone, and matches are locked meanwhile.
  await act.click(); await skip(0.5);
  await pull(col(0), col(4)); await p.mouse.up();
  s = await state();
  assert.equal(s.stage, 'run'); assert.equal(s.to[0], 2);
  await act.click(); await skip(0.3);
  assert.equal((await state()).stage, 'match');
  await act.click(); await skip(3);
  assert.equal((await state()).status, '1,284 customers added');
  await act.click(); await skip(0.3);
  assert.equal((await state()).stage, 'match');
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Start over' }).click(); await skip(1);
  assert.deepEqual((await state()).to, [null, 1, null, null, null]);
  // Arrow keys go through the fields that fit.
  await col(0).focus(); await p.keyboard.press('ArrowDown');
  assert.equal((await state()).to[0], 2);
  await p.keyboard.press('ArrowDown');
  assert.equal((await state()).to[0], 4);
  await p.keyboard.press('ArrowDown');
  assert.equal((await state()).to[0], null);
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await col(2).focus(); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(80);
  assert.equal((await state()).fields[0], 'Name: Ana Duarte');
}
