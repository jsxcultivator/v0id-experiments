export default async function test({ open, assert }) {
  let p = await open();
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; }); // only skip() moves time, so holds last exactly as long as asked
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const revoke = (name) => p.getByRole('button', { name: `Revoke ${name}` });
  let s = await state();
  assert.deepEqual(s.keys, ['Production server', 'Staging', 'Old mobile app']);
  assert.match(s.code, /^acme_live_•+4f2a$/);
  await p.getByRole('button', { name: 'Show key' }).click(); await skip(1);
  assert.equal((await state()).code, 'acme_live_t7Qm2xVbR9sKe4Lw4f2a');
  await p.locator('.head').nth(2).click(); await skip(1);
  s = await state();
  assert.equal(s.open, 'Old mobile app'); assert.equal(s.status, 'Unused for 19 days'); assert.match(s.code, /•/);
  const b = await revoke('Old mobile app').boundingBox(), mid = [b.x + b.width / 2, b.y + b.height / 2];
  // Letting go early cancels, and so does sliding off the button.
  await p.mouse.move(...mid); await p.mouse.down(); await skip(0.6);
  assert.ok((await state()).part > 0.4);
  await p.mouse.up(); await skip(0.4);
  s = await state();
  assert.equal(s.part, 0); assert.equal(s.keys.length, 3);
  await p.mouse.down(); await skip(0.5); await p.mouse.move(mid[0], mid[1] - 90); await skip(2);
  assert.equal((await state()).keys.length, 3);
  await p.mouse.up();
  // Escape during a hold cancels it too.
  await p.mouse.move(...mid); await p.mouse.down(); await skip(0.5); await p.keyboard.press('Escape'); await skip(2); await p.mouse.up();
  assert.equal((await state()).keys.length, 3);
  await p.mouse.down(); await skip(1.3); await p.mouse.up(); await skip(2);
  assert.deepEqual((await state()).keys, ['Production server', 'Staging']);
  // A new key opens with its secret showing.
  await p.getByRole('button', { name: 'New key' }).click(); await skip(1.5);
  s = await state();
  assert.equal(s.open, 'Billing worker'); assert.doesNotMatch(s.code, /•/);
  // Keyboard hold.
  await revoke('Billing worker').focus(); await p.keyboard.down('Enter'); await skip(1.3); await p.keyboard.up('Enter'); await skip(2);
  assert.equal((await state()).keys.length, 2);
  // Assistive tech that only sends a click gets a dialog.
  await p.locator('.head').nth(1).click(); await skip(1);
  await revoke('Staging').evaluate((el) => el.click());
  await p.getByRole('button', { name: 'Cancel' }).click(); await skip(1);
  assert.equal((await state()).keys.length, 2);
  await revoke('Staging').evaluate((el) => el.click());
  await p.getByRole('button', { name: 'Revoke', exact: true }).click(); await skip(2);
  assert.deepEqual((await state()).keys, ['Production server']);
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('button', { name: 'Show key' }).click(); await p.waitForTimeout(80);
  assert.doesNotMatch((await state()).code, /•/);
}
