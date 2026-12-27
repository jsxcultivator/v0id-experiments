export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const input = p.getByRole('textbox', { name: 'Your prompt' }), button = (name) => p.getByRole('button', { name });
  for (const [text, level, reads] of [
    ['', 'Empty', 'Missing page, plans, billing, color'], ['pricing page', 'Vague', 'Missing plans, billing, color'],
    ['pricing, 2 plans', 'Almost there', 'Missing billing, color'], ['pricing, 4 plans, monthly, violet', 'Clear', 'All details added'],
  ]) {
    await input.fill(text); await skip(0.8);
    const s = await state();
    assert.equal(s.level, level); assert.equal(s.reads, reads);
  }
  assert.equal((await state()).plans, 4);
  await input.fill(''); await input.click(); await p.keyboard.type('dark pricing page'); await skip(0.5);
  assert.equal(await p.evaluate(() => +document.documentElement.style.getPropertyValue('--d')), 0); // typing d is not the theme key
  await button('Add details').click(); await skip(1);
  let s = await state();
  assert.equal(s.text, 'dark pricing page, 3 plans, yearly, blue');
  assert.equal(s.plans, 3);
  await input.focus(); await p.keyboard.press('Enter'); await skip(1);
  assert.equal((await state()).title, 'Building');
  await skip(3);
  s = await state();
  assert.equal(s.title, 'Page ready');
  assert.equal(s.work, 'Ready to view');
  await button('Start over').click(); await skip(1);
  s = await state();
  assert.equal(s.text, '');
  assert.equal(s.title, 'Writing prompt');
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  const bar = await p.locator('#tray').boundingBox(), pucks = await p.locator('.puck').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON()));
  assert.ok(pucks.every((k) => k.x > bar.x + bar.width / 2 && k.y >= bar.y && k.bottom <= bar.y + bar.height), 'icons land in the header');
  p = await open();
  const dark = () => p.evaluate(() => +document.documentElement.style.getPropertyValue('--d'));
  await button('Switch to dark mode').click(); await skip(0.5);
  assert.equal(await dark(), 1);
  await button('Switch to light mode').focus(); await p.keyboard.press('Enter'); await skip(0.5);
  assert.equal(await dark(), 0);
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('textbox').fill('pricing, 3 plans'); await p.waitForTimeout(80);
  assert.ok(Math.abs((await state()).score - 0.5) < 0.01);
}
