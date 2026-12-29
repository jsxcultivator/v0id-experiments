export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const col = (key) => p.locator(`.col[data-key=${key}]`);
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const START = ['Lumen Labs', 'Atlas Rail', 'Harbor Foods', 'Fieldnote', 'Kestrel Bank', 'Brightpath', 'Cedar Clinic'];
  assert.deepEqual((await state()).rows, START);
  // A click sorts: down, up, then back to the original order.
  await col('amount').click(); await skip(1.5);
  assert.deepEqual((await state()).rows.slice(0, 2), ['Atlas Rail', 'Kestrel Bank']);
  await col('amount').click(); await skip(1.5);
  assert.equal((await state()).rows[0], 'Fieldnote');
  await col('amount').click(); await skip(1.5);
  assert.deepEqual((await state()).rows, START);
  // Dropping a column anywhere else changes nothing, and doesn't count as a click.
  await p.mouse.move(...await mid(col('status'))); await p.mouse.down(); await p.mouse.move(...await mid(p.locator('.row').nth(4)), { steps: 5 }); await p.mouse.up(); await skip(1);
  let s = await state();
  assert.equal(s.group, null); assert.equal(s.sort, null);
  await p.mouse.move(...await mid(col('status'))); await p.mouse.down(); await p.mouse.move(...await mid(p.locator('#slot')), { steps: 5 }); await p.mouse.up(); await skip(1.5);
  s = await state();
  assert.equal(s.group, 'status'); assert.equal(s.sort, null);
  assert.deepEqual(s.heads, ['Overdue 2 $1,890', 'Due 2 $5,500', 'Paid 3 $3,260']);
  assert.deepEqual(s.rows, ['Harbor Foods', 'Brightpath', 'Atlas Rail', 'Kestrel Bank', 'Lumen Labs', 'Fieldnote', 'Cedar Clinic']);
  await p.getByRole('button', { name: /^Paid/ }).click(); await skip(1);
  assert.equal((await state()).rows.length, 4);
  // Another column takes over the slot, even while rows are still moving.
  await p.mouse.move(...await mid(col('owner'))); await p.mouse.down(); await p.mouse.move(...await mid(p.locator('#slot')), { steps: 5 }); await skip(0.1); await p.mouse.up(); await skip(0.1);
  await col('amount').click(); await skip(1.5);
  s = await state();
  assert.equal(s.group, 'owner'); assert.deepEqual(s.rows.slice(0, 3), ['Atlas Rail', 'Brightpath', 'Fieldnote']);
  await p.getByRole('button', { name: 'Remove grouping' }).click(); await skip(1);
  assert.equal((await state()).heads.length, 0);
  // Escape drops the lifted column. The menu does the same job from the keyboard.
  await p.mouse.move(...await mid(col('status'))); await p.mouse.down(); await p.mouse.move(...await mid(p.locator('#slot')), { steps: 5 }); await p.keyboard.press('Escape'); await p.mouse.up(); await skip(1);
  assert.equal((await state()).group, null);
  await p.getByRole('button', { name: 'More' }).focus(); await p.keyboard.press('Enter'); await skip(0.5); await p.getByRole('menuitem', { name: 'Group by status' }).press('Enter'); await skip(1);
  assert.equal((await state()).group, 'status');
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await col('amount').click(); await p.waitForTimeout(80);
  assert.equal((await state()).rows[0], 'Atlas Rail');
}
