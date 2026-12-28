export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const keys = async (...all) => { for (const k of all) await p.keyboard.press(k); };
  assert.equal((await state()).options.length, 5);
  // Keyboard only: assign ENG-482 to Priya.
  await p.keyboard.type('ass');
  assert.deepEqual((await state()).options, ['Assign to someone']);
  await keys('Enter'); await skip(0.5);
  assert.equal((await state()).status, 'Which issue?');
  await p.keyboard.type('482');
  assert.deepEqual((await state()).options, ['Fix checkout timeout']);
  await keys('Enter'); await skip(0.5); await keys('ArrowDown', 'ArrowDown', 'Enter'); await skip(1);
  let s = await state();
  assert.equal(s.ran, 'ENG-482 is with Priya Nair'); assert.equal(s.title, 'Done');
  assert.deepEqual(s.chips, ['Assign', 'ENG-482', 'Priya Nair']);
  const overflow = await p.locator('#line').evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(overflow <= 0, 'three chips fit');
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); await skip(0.6);
  s = await state();
  assert.deepEqual(s.chips, ['Assign', 'ENG-482']); assert.equal(s.ran, null);
  await keys('Backspace', 'Backspace'); await skip(0.1); // back twice, mid-animation
  assert.deepEqual((await state()).chips, []);
  await skip(1);
  assert.equal(await p.locator('.token').count(), 0);
  assert.equal(await p.locator('.layer').count(), 1);
  // No match, then wrap upwards.
  await p.keyboard.type('zzz'); await keys('Enter'); await skip(0.4);
  assert.deepEqual((await state()).chips, []);
  await keys('Backspace', 'Backspace', 'Backspace', 'ArrowUp');
  assert.equal((await state()).active, 4);
  await p.keyboard.type('d');
  assert.equal(await p.evaluate(() => +document.documentElement.style.getPropertyValue('--d')), 0);
  await keys('Backspace');
  // Pointer only: change a status.
  await p.getByRole('option', { name: 'Change status' }).click(); await skip(0.6);
  await p.getByRole('option', { name: /Export invoices/ }).click(); await skip(0.6);
  await p.getByRole('option', { name: 'Done' }).click(); await skip(1);
  assert.equal((await state()).ran, 'ENG-479 moved to Done');
  await p.getByRole('button', { name: 'New command' }).click(); await skip(1);
  assert.equal((await state()).options.length, 5);
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.keyboard.type('copy'); await keys('Enter', 'Enter'); await p.waitForTimeout(80);
  assert.equal((await state()).ran, 'Copied the ENG-482 link');
}
