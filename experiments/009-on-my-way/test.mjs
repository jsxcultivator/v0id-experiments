export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const card = (n) => p.locator('.card button').nth(n);
  assert.deepEqual((await state()).eta, ['5 min', '5 min', '5 min']);
  await card(0).click(); await p.waitForTimeout(120);
  await card(1).click({ force: true }); // changed mind while the first is still opening
  await p.waitForTimeout(900);
  let s = await state();
  assert.equal(s.active, 1);
  assert.ok(s.opens[0] < 0.01 && s.opens[1] > 0.99, `opens ${s.opens}`);
  assert.equal(s.truth[1], 'On outfit number four');
  await p.waitForTimeout(1000);
  s = await state();
  assert.equal(s.truth[1], 'Back to outfit one');
  assert.ok(parseInt(s.eta[1]) < 35);
  assert.equal(await card(1).getAttribute('aria-expanded'), 'true');
  await card(1).click(); await p.waitForTimeout(1200);
  assert.deepEqual((await state()).eta, ['5 min', '5 min', '5 min']);
  p = await open({ reducedMotion: 'reduce' });
  await card(2).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(60);
  s = await state();
  assert.equal(s.opens[2], 1);
  assert.equal(s.truth[2], 'Asleep since four');
}
