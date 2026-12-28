export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const day = (name) => p.getByRole('button', { name: new RegExp(`${name}$`) });
  const at = async (name) => { const b = await day(name).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  let s = await state();
  assert.deepEqual(s.range, ['Dec 15', 'Dec 28']);
  // Drag backwards across weeks, then pull one end in.
  await p.mouse.move(...await at('December 18')); await p.mouse.down(); await p.mouse.move(...await at('December 9'), { steps: 6 }); await p.mouse.up();
  assert.deepEqual((await state()).range, ['Dec 9', 'Dec 18']);
  await p.mouse.move(...await at('December 9')); await p.mouse.down(); await p.mouse.move(...await at('December 12'), { steps: 4 }); await p.mouse.up();
  assert.deepEqual((await state()).range, ['Dec 12', 'Dec 18']);
  await skip(1);
  s = await state();
  assert.ok(Math.abs(s.orders - s.expected) <= 1, 'total matches the range');
  // Escape puts an unfinished drag back.
  await p.mouse.move(...await at('December 12')); await p.mouse.down(); await p.mouse.move(...await at('December 2'), { steps: 4 }); await p.keyboard.press('Escape'); await p.mouse.up();
  assert.deepEqual((await state()).range, ['Dec 12', 'Dec 18']);
  // Click a start in November and an end in December.
  await p.getByRole('button', { name: 'Previous month' }).click(); await skip(1);
  assert.equal((await state()).month, 'November 2026');
  await day('November 24').click();
  assert.equal((await state()).picking, true);
  await p.getByRole('button', { name: 'Next month' }).click(); await skip(1);
  await day('December 3').click();
  s = await state();
  assert.deepEqual(s.range, ['Nov 24', 'Dec 3']); assert.equal(s.picking, false); assert.equal(s.days, 10);
  assert.equal(await day('December 29').isDisabled(), true);
  // Presets, then the keyboard.
  await p.getByRole('button', { name: '30 days', exact: true }).click(); await skip(1);
  assert.equal((await state()).days, 30);
  await day('December 3').click(); await skip(0.2); await day('December 3').click(); await skip(0.2);
  assert.equal((await state()).days, 1);
  await day('December 3').focus();
  await p.keyboard.press('Enter'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown'); await skip(0.1); await p.keyboard.press('Enter');
  assert.deepEqual((await state()).range, ['Dec 3', 'Dec 11']);
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); await skip(1);
  assert.equal((await state()).month, 'November 2026');
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('button', { name: '7 days', exact: true }).click(); await p.waitForTimeout(80);
  s = await state();
  assert.equal(s.orders, s.expected);
}
