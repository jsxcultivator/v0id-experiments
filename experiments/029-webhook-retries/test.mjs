export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const spot = async (i) => { const b = await p.locator('#chart').boundingBox(); return [b.x + (b.width * (i + 0.5)) / 48, b.y + b.height / 2]; };
  const outage = [27, 28, 29, 30, 31, 32, 33, 34, 35];
  await skip(1);
  let s = await state();
  assert.deepEqual(s.failed, [14, ...outage]); assert.equal(s.button, 'Replay 10 failed');
  // Replaying one leaves the others alone.
  await p.locator('#single').click(); await skip(1.5);
  s = await state();
  assert.deepEqual(s.replayed, [14]); assert.deepEqual(s.failed, outage); assert.match(s.says, /^Delivered on try 4/);
  // A range counts only the failures inside it, and Escape puts the old selection back.
  await p.mouse.move(...await spot(20)); await p.mouse.down(); await p.mouse.move(...await spot(29), { steps: 5 }); await skip(0.5);
  s = await state();
  assert.deepEqual(s.range, [20, 29]); assert.equal(s.button, 'Replay 3 failed'); assert.equal(s.scope, '14:20 to 14:29');
  await p.keyboard.press('Escape'); await p.mouse.up(); assert.equal((await state()).range, null);
  // Dragging backwards works too.
  await p.mouse.move(...await spot(37)); await p.mouse.down(); await p.mouse.move(...await spot(33), { steps: 3 }); await p.mouse.up(); await skip(0.5);
  assert.equal((await state()).button, 'Replay 3 failed');
  // Stop keeps what was not sent yet as failed, and nothing is left hanging.
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; }); await p.waitForTimeout(60);
  await p.locator('#all').click(); await skip(0.1);
  assert.equal((await state()).busy, true); await skip(0.1);
  await p.locator('#all').click(); await skip(1);
  s = await state();
  assert.equal(s.busy, false); assert.deepEqual(s.replayed, [14, 33]); assert.deepEqual(s.failed, [27, 28, 29, 30, 31, 32, 34, 35]);
  // Replaying everything leaves the one the server rejects, and shows why.
  const menu = async (n) => { await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: n }).click(); await skip(1); };
  await menu('Clear selection'); await p.locator('#all').click(); await skip(5);
  s = await state();
  assert.deepEqual(s.failed, [31]); assert.equal(s.focus, 31); assert.equal(s.says, 'Rejected, currency is missing');
  for (let i = 0; i < 3; i++) { await p.locator('#single').click(); await skip(1.2); }
  assert.equal((await state()).tries, 7);
  await menu('Reset sample');
  assert.equal((await state()).failed.length, 10);
  await p.locator('#chart').focus(); await p.keyboard.press('ArrowRight'); assert.equal((await state()).focus, 15);
  await p.keyboard.press('Shift+ArrowLeft'); await skip(0.5); assert.equal((await state()).button, 'Replay 1 failed');
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.locator('#single').click(); await p.waitForTimeout(900);
  assert.deepEqual((await state()).replayed, [14]);
}
