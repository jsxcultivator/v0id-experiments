export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const face = (name) => p.getByRole('button', { name: new RegExp(`^${name}`) });
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const well = (n) => p.locator('.well').nth(n);
  let s = await state();
  assert.deepEqual(s.roles, [0, 0, 0, 1, 1, 2]); assert.equal(s.picked, 'Maya Chen'); assert.equal(s.allowed, 5);
  // Dragging over a role previews it without changing anything.
  await p.mouse.move(...await mid(face('Maya'))); await p.mouse.down(); await p.mouse.move(...await mid(well(0)), { steps: 5 }); await skip(0.6);
  s = await state();
  assert.equal(s.status, 'Loses 3 permissions'); assert.equal(s.roles[3], 1); assert.equal(s.allowed, 2);
  await p.mouse.move(...await mid(well(2)), { steps: 5 }); await skip(0.6);
  assert.equal((await state()).status, 'Gains 3 permissions');
  await p.mouse.up(); await skip(1);
  s = await state();
  assert.equal(s.roles[3], 2); assert.equal(s.allowed, 8); assert.equal(s.status, 'Moved from Editor');
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); await skip(1);
  assert.equal((await state()).roles[3], 1);
  // The last admin stays.
  await p.mouse.move(...await mid(face('Sam'))); await p.mouse.down(); await p.mouse.move(...await mid(well(0)), { steps: 5 }); await skip(0.4);
  assert.equal((await state()).status, 'A workspace needs one admin');
  await p.mouse.up(); await skip(1);
  assert.equal((await state()).roles[5], 2);
  // Escape puts someone back mid-drag.
  await p.mouse.move(...await mid(face('Lena'))); await p.mouse.down(); await p.mouse.move(...await mid(well(1)), { steps: 5 }); await p.keyboard.press('Escape'); await p.mouse.up(); await skip(1);
  assert.equal((await state()).roles[2], 0);
  // Keyboard moves, and everyone fits in one role.
  await face('Jonas').focus(); await p.keyboard.press('ArrowRight');
  assert.equal((await state()).roles[1], 1);
  for (const name of ['Priya', 'Lena', 'Jonas']) { await face(name).focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); }
  for (const name of ['Maya', 'Tomás']) { await face(name).focus(); await p.keyboard.press('ArrowRight'); }
  await skip(1.5);
  s = await state();
  assert.deepEqual(s.roles, [2, 2, 2, 2, 2, 2]);
  assert.equal(new Set(s.spots.map(String)).size, 6);
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Reset roles' }).click(); await skip(1);
  assert.deepEqual((await state()).roles, [0, 0, 0, 1, 1, 2]);
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await face('Maya').focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(80);
  assert.equal((await state()).allowed, 8);
}
