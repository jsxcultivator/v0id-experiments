export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  let s = await state();
  assert.ok(s.fps < 50 && s.dropped > 10, JSON.stringify(s));
  const b = await p.locator('#chart').boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height - 10); await p.waitForTimeout(350);
  s = await state();
  assert.ok(s.tip > 0.95);
  assert.ok(parseFloat(s.parts[1]) > 6, 'layout cost shows');
  await p.waitForTimeout(200);
  assert.equal((await state()).head, s.head); // holds still while reading
  await p.mouse.move(2, 2);
  await p.getByRole('button', { name: 'transform' }).focus(); await p.keyboard.press('Enter');
  await p.waitForTimeout(3400);
  s = await state();
  assert.equal(s.fps, 60);
  assert.equal(s.dropped, 0);
  assert.equal(await p.getByRole('button', { name: 'transform' }).getAttribute('aria-pressed'), 'true');
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('button', { name: 'transform' }).click(); await p.waitForTimeout(60);
  assert.match(await p.locator('#thumb').evaluate((e) => e.style.transform), /84px/);
}
