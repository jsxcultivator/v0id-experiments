export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const track = p.getByRole('slider', { name: 'Version' });
  const spot = async (n, of = 11) => { const b = await track.boundingBox(); return [b.x + (b.width * (n - 0.5)) / of, b.y + b.height / 2]; };
  let s = await state();
  const latest = s.text;
  assert.equal(s.at, 10); assert.equal(s.who, 'Priya Nair');
  await skip(1);
  assert.equal((await state()).seen, latest.split(' ').length);
  // Dragging shows each version, with removed words struck through.
  await p.mouse.move(...await spot(11)); await p.mouse.down(); await p.mouse.move(...await spot(10), { steps: 3 }); await skip(1);
  s = await state();
  assert.equal(s.at, 9); assert.equal(s.struck, 'Annual plans are refunded for the months not used.');
  await p.mouse.move(...await spot(1), { steps: 8 }); await skip(1);
  s = await state();
  assert.equal(s.text, 'Customers can ask for a refund within 14 days.'); assert.equal(s.seen, 9);
  // Escape goes back to where the drag began.
  await p.keyboard.press('Escape'); await p.mouse.up(); await skip(1);
  assert.equal((await state()).at, 10);
  // Restoring adds a version on top and keeps the rest.
  await p.mouse.click(...await spot(9)); await skip(1);
  const wanted = (await state()).text;
  await p.getByRole('button', { name: 'Restore' }).click(); await skip(1.5);
  s = await state();
  assert.equal(s.count, 12); assert.equal(s.at, 11); assert.equal(s.text, wanted); assert.equal(s.who, 'You'); assert.equal(s.seen, wanted.split(' ').length);
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Undo restore' }).click(); await skip(1);
  s = await state();
  assert.equal(s.count, 11); assert.equal(s.text, latest);
  // The oldest version can be restored and undone too.
  await track.focus(); await p.keyboard.press('Home'); await skip(1); await p.getByRole('button', { name: 'Restore' }).click(); await skip(1);
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Undo restore' }).click(); await skip(1);
  assert.equal((await state()).count, 11);
  // Playing runs to the end and stops. Touching the track interrupts it.
  await p.getByRole('button', { name: 'Play history' }).click(); await skip(1.5);
  s = await state();
  assert.ok(s.playing && s.at > 0 && s.at < 10);
  await track.focus(); await p.keyboard.press('ArrowLeft');
  assert.equal((await state()).playing, false);
  await p.keyboard.press('End'); await p.getByRole('button', { name: 'Play history' }).click(); await skip(8);
  s = await state();
  assert.equal(s.at, 10); assert.equal(s.playing, false);
  // Without marks, removed words are gone.
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Hide changes' }).click();
  await track.focus(); await p.keyboard.press('ArrowLeft'); await skip(1);
  assert.equal((await state()).struck, '');
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('slider', { name: 'Version' }).focus(); await p.keyboard.press('Home'); await p.waitForTimeout(120);
  assert.equal((await state()).seen, 9);
}
