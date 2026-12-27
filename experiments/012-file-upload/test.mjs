export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const button = (name) => p.getByRole('button', { name });
  assert.equal((await state()).title, 'Uploading');
  await button('Add files').click();
  await button('Pause all').click(); await p.waitForTimeout(100); // pause while the new card is still opening
  const before = (await state()).files.map((f) => f.part);
  await skip(2);
  let s = await state();
  assert.deepEqual(s.files.map((f) => f.part), before);
  assert.equal(s.title, 'Paused');
  assert.equal(await p.locator('#add').isDisabled(), true);
  await button('Resume all').focus(); await p.keyboard.press('Enter');
  await skip(6);
  s = await state();
  assert.ok(s.files[1].failed && s.files[2].part === 1 && s.files[3].part === 1, JSON.stringify(s));
  const stopped = s.files[1].part;
  await button('Retry Press kit.zip').click();
  assert.ok((await state()).files[1].part >= stopped, 'retry resumes, not restarts');
  await skip(14);
  assert.equal((await state()).title, 'All uploaded');
  await button('Clear all').click(); await skip(2);
  s = await state();
  assert.equal(s.title, 'No files yet');
  assert.ok(s.files.every((f) => f.height === 0));
  await button('Add files').click(); await skip(1);
  assert.equal((await state()).title, 'Uploading');
  p = await open({ reducedMotion: 'reduce' });
  await button('Add files').click(); await p.waitForTimeout(80);
  assert.ok((await state()).files[3].height > 60);
}
