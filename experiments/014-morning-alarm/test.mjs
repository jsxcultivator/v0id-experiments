export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const button = (name) => p.getByRole('button', { name });
  assert.deepEqual((await state()).plans, ['Shower', 'Breakfast', 'Walk to the bus']);
  await button('Snooze').click(); await skip(1.5);
  let s = await state();
  assert.equal(s.time, '7:09');
  assert.equal(s.plans[0], 'Quick rinse');
  await button('Snooze').focus();
  for (let i = 0; i < 4; i++) await p.keyboard.press('Enter'); // faster than the clock can roll
  await skip(2);
  s = await state();
  assert.equal(s.time, '7:45');
  assert.equal(s.title, 'Running late');
  assert.deepEqual(s.plans, ['Deodorant', 'A banana', 'Run']);
  assert.equal(s.left.reduce((a, b) => a + b) + 45, 50); // always adds up to the bus
  await button('I\u2019m up').click(); await skip(1);
  assert.equal((await state()).title, 'Up at 7:45');
  await p.locator('#fold').click(); await skip(1);
  assert.equal((await state()).height, 35);
  await p.locator('#fold').click(); await skip(1);
  await button('More').click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Start over' }).click(); await skip(2);
  s = await state();
  assert.equal(s.time, '7:00');
  assert.equal(s.title, 'On time');
  p = await open();
  await p.locator('#fold').click(); await skip(1.5);
  const bar = await p.locator('#tray').boundingBox(), pucks = await p.locator('.puck').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON()));
  assert.ok(pucks.every((k) => k.x > bar.x + bar.width / 2 && k.y >= bar.y && k.bottom <= bar.y + bar.height), 'icons land in the header');
  p = await open({ reducedMotion: 'reduce' });
  await button('Snooze').click(); await p.waitForTimeout(80);
  assert.equal((await state()).time, '7:09');
}
