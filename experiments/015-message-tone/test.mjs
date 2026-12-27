export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const input = p.getByRole('textbox', { name: 'Your reply' }), button = (name) => p.getByRole('button', { name });
  for (const [text, tone] of [['fine', 'plain'], ['fine.', 'cold'], ['fine...', 'loaded'], ['fine!', 'warm'], ['fine!!!', 'much'], ['fine :)', 'smile'], ['FINE', 'loud'], ['', 'none']]) {
    await input.fill(text);
    assert.equal((await state()).tone, tone, text);
  }
  await skip(0.5);
  assert.equal(await p.locator('.act').isDisabled(), true);
  await input.click(); await p.keyboard.type('ok...'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await skip(1); // lands on the last tone
  let s = await state();
  assert.equal(s.tone, 'cold');
  assert.ok(s.heat < 10);
  await button('Make it warmer').click(); await skip(1);
  s = await state();
  assert.equal(s.text, 'No worries, see you soon');
  assert.equal(s.tone, 'warm');
  await input.focus(); await p.keyboard.press('Enter'); await skip(1);
  assert.equal((await state()).title, 'Delivered');
  await skip(3);
  assert.equal((await state()).message, 'You\u2019re the best');
  await button('Start over').click(); await skip(1);
  s = await state();
  assert.equal(s.text, '');
  assert.equal(s.title, 'Replying');
  await p.locator('#fold').click(); await skip(1);
  assert.equal((await state()).height, 35);
  p = await open();
  await p.locator('#fold').click(); await skip(1.5);
  const bar = await p.locator('#tray').boundingBox(), pucks = await p.locator('.puck').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON()));
  assert.ok(pucks.every((k) => k.x > bar.x + bar.width / 2 && k.y >= bar.y && k.bottom <= bar.y + bar.height), 'icons land in the header');
  p = await open({ reducedMotion: 'reduce' });
  await p.getByRole('textbox').fill('fine!'); await p.waitForTimeout(80);
  assert.ok(Math.abs((await state()).heat - 86) < 0.1);
}
