export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const app = (name) => p.getByRole('button', { name });
  assert.match((await state()).says, /^Dies 5\d min from home$/);
  await app('Videos').click(); await app('Screen').click(); // second press lands mid-animation
  await p.waitForTimeout(1200);
  let s = await state();
  assert.match(s.says, /make it home/);
  assert.ok(s.lasts > 95 && s.lasts < 104, `lasts ${s.lasts}`);
  assert.equal(await app('Videos').getAttribute('aria-pressed'), 'false');
  await app('Maps').focus(); await p.keyboard.press('Space'); await p.waitForTimeout(100);
  assert.equal((await state()).says, 'Alive, but lost');
  await app('Chat').click(); await p.waitForTimeout(1200); // nothing running at all
  assert.deepEqual((await state()).on, []);
  for (const n of ['Maps', 'Chat', 'Screen', 'Videos']) await app(n).click();
  await p.waitForTimeout(1200);
  assert.match((await state()).says, /^Dies/);
  p = await open({ reducedMotion: 'reduce' });
  await app('Videos').click(); await p.waitForTimeout(60);
  s = await state();
  assert.ok(Math.abs(s.lasts - 60) < 1.5, `reduced motion lasts ${s.lasts}`);
}
