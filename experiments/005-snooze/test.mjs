export default async function test({ open, assert }) {
  const p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  assert.deepEqual((await state()).plans, ['Shower', 'Breakfast', 'Walk to the bus']);
  const b = await p.locator('#snooze').boundingBox();
  await p.mouse.move(b.x + 80, b.y + 20);
  await p.mouse.down(); await p.waitForTimeout(40); await p.mouse.up(); await p.waitForTimeout(700);
  assert.equal((await state()).alarm, '7:01'); // a tap is one minute
  await p.mouse.down(); await p.waitForTimeout(900); await p.mouse.up();
  const once = (await state()).slept;
  assert.ok(once > 3 && Number.isInteger(once));
  await p.waitForTimeout(300);
  assert.equal((await state()).slept, once); // letting go stops it
  await p.mouse.down(); await p.waitForFunction(() => window.demo.state().slept === 45, null, { timeout: 15000 }); await p.mouse.up(); await p.waitForTimeout(700);
  assert.deepEqual(await state(), { slept: 45, holding: false, alarm: '7:45', face: 'Oh no', plans: ['Run'] });
  await p.getByRole('button', { name: 'Undo' }).click(); await p.waitForTimeout(100);
  // Snooze again while the morning is still coming back.
  await p.locator('#snooze').focus(); await p.keyboard.down(' '); await p.waitForTimeout(500); await p.keyboard.up(' '); await p.waitForTimeout(900);
  const s = await state();
  assert.ok(s.slept >= 1 && s.slept < 15);
  assert.equal(s.plans.length, 3);
  assert.equal(s.alarm, `7:${String(s.slept).padStart(2, '0')}`);

  const r = await open({ reducedMotion: 'reduce' });
  await r.locator('#snooze').focus(); await r.keyboard.press('Enter'); await r.waitForTimeout(80);
  assert.equal((await r.evaluate(() => window.demo.state())).alarm, '7:01');
}
