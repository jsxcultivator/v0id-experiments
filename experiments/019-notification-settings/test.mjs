export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const cell = (name) => p.getByRole('switch', { name }), button = (name) => p.getByRole('button', { name, exact: true });
  const at = async (name) => { const b = await cell(name).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  assert.equal((await state()).sum, 64);
  // One fast drag down the email column turns all four off.
  await p.mouse.move(...await at('Mentions by Email')); await p.mouse.down(); await p.mouse.move(...await at('Invoices by Email')); await p.mouse.up();
  let s = await state();
  assert.deepEqual(s.on, [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0]);
  await skip(1);
  assert.equal((await state()).name, '38 alerts a day');
  // Escape undoes a drag that is still going.
  await p.mouse.move(...await at('Mentions by Push')); await p.mouse.down(); await p.mouse.move(...await at('Deploys by Push')); await p.keyboard.press('Escape'); await p.mouse.up();
  assert.deepEqual((await state()).on, s.on);
  await cell('Mentions by Email').click();
  assert.equal((await state()).on[1], 1);
  // Keyboard.
  await cell('Mentions by Email').focus(); await p.keyboard.press('Space'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await skip(0.1);
  s = await state();
  assert.equal(s.on[1], 0); assert.equal(s.on[4], 1);
  assert.equal(await cell('Comments by Email').getAttribute('aria-checked'), 'true');
  // Whole rows and columns.
  await button('All SMS').click();
  assert.deepEqual((await state()).on.filter((_, i) => i % 3 === 2), [1, 1, 1, 1]);
  await button('All SMS').click(); await button('All Invoices').click(); await skip(0.5);
  assert.deepEqual((await state()).on.slice(9), [1, 1, 1]);
  await button('More').click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Turn all off' }).click(); await skip(1);
  s = await state();
  assert.equal(s.name, '0 alerts a day'); assert.equal(s.status, 'Nothing will reach you');
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await cell('Comments by Push').click(); await p.waitForTimeout(80);
  assert.equal((await state()).name, '52 alerts a day');
}
