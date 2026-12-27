export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const button = (name) => p.getByRole('button', { name });
  let s = await state();
  assert.equal(s.title, 'Dropping frames');
  assert.ok(s.fps.every((f) => f < 50), `fps ${s.fps}`);
  const b = await p.locator('.chart').first().boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height - 4); await skip(0.5);
  s = await state();
  assert.ok(s.tip > 0.95 && parseFloat(s.parts[1]) >= 6, JSON.stringify(s));
  await p.mouse.move(2, 2);
  await button('Use transform').click(); await skip(2);
  s = await state();
  assert.equal(s.fps[0], 60);
  assert.equal(s.title, 'Dropping frames'); // the other one is still slow
  await button('Use opacity').focus(); await p.keyboard.press('Enter'); await skip(2);
  assert.equal((await state()).title, 'Running smoothly');
  await p.locator('#fold').click(); await skip(0.1); await p.locator('#fold').click(); await skip(1); // change of mind
  assert.ok((await state()).height > 300);
  await button('More').click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Undo all' }).click(); await skip(2);
  assert.equal((await state()).title, 'Dropping frames');
  p = await open();
  await p.locator('#fold').click(); await skip(1.5);
  const bar = await p.locator('#tray').boundingBox(), pucks = await p.locator('.puck').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON()));
  assert.ok(pucks.every((k) => k.x > bar.x + bar.width / 2 && k.y >= bar.y && k.bottom <= bar.y + bar.height), 'icons land in the header');
  p = await open();
  const dark = () => p.evaluate(() => +document.documentElement.style.getPropertyValue('--d'));
  await button('Switch to dark mode').click(); await skip(0.5);
  assert.equal(await dark(), 1);
  await button('Switch to light mode').focus(); await p.keyboard.press('Enter'); await skip(0.5);
  assert.equal(await dark(), 0);
  p = await open({ reducedMotion: 'reduce' });
  await p.locator('#fold').click(); await p.waitForTimeout(80);
  assert.equal((await state()).height, 35);
}
