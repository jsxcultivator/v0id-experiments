export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const seen = p.getByRole('slider', { name: 'Last seen' }), spent = p.getByRole('slider', { name: 'Spent this year' });
  const spot = async (l, bin) => { const b = await l.boundingBox(); return [b.x + (b.width * bin) / 30, b.y + b.height / 2]; };
  const plan = (name) => p.getByRole('button', { name });
  const first = await state();
  assert.equal(first.by.reduce((a, b) => a + b), 396); assert.ok(first.matched > 40 && first.matched < 300, String(first.matched)); assert.equal(first.shown, first.matched);
  // Tighter rules leave fewer people, and the count settles on the exact number.
  await p.mouse.move(...await spot(seen, 14)); await p.mouse.down(); await p.mouse.move(...await spot(seen, 4), { steps: 5 }); await skip(1.5);
  let s = await state();
  assert.equal(s.days, 4); assert.ok(s.matched < first.matched); assert.equal(s.shown, s.matched); assert.ok(s.apart > 10, 'the two groups stay apart');
  await p.keyboard.press('Escape'); await p.mouse.up(); await skip(1);
  assert.equal((await state()).days, 14);
  // Any is never smaller than all.
  await p.getByRole('radio', { name: 'Any rule' }).click(); await skip(2);
  s = await state();
  assert.ok(s.matched > first.matched); assert.ok(s.apart > 10);
  await p.keyboard.press('ArrowLeft'); await skip(1);
  assert.equal((await state()).mode, 'all');
  // Turning the last plan off turns them all on.
  await plan('Pro').click(); await plan('Team').click(); await skip(1);
  assert.deepEqual((await state()).plans, [1, 1, 1]);
  // Rules at their widest drop out, so everyone matches in both modes.
  await seen.focus(); await p.keyboard.press('End'); await spent.focus(); await p.keyboard.press('Home'); await skip(2);
  s = await state();
  assert.equal(s.matched, 396); assert.deepEqual(s.says, ['any time', 'any amount']);
  await p.getByRole('radio', { name: 'Any rule' }).click(); await skip(0.5);
  assert.equal((await state()).matched, 396);
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Reset filters' }).click(); await skip(2);
  assert.equal((await state()).matched, first.matched);
  await spent.focus(); await p.keyboard.press('ArrowRight');
  assert.equal((await state()).spent, 45);
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('radio', { name: 'Any rule' }).click(); await p.waitForTimeout(120);
  s = await state();
  assert.equal(s.shown, s.matched);
}
