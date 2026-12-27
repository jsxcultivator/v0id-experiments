export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const button = (name) => p.getByRole('button', { name });
  const item = (name) => p.getByRole('menuitem', { name });
  assert.equal((await state()).title, 'Uploading');
  await skip(2);
  let s = await state();
  assert.ok(s.files[1].failed);
  const stopped = s.files[1].part;
  await button('Retry Press kit.zip').click();
  s = await state();
  assert.ok(!s.files[1].failed && s.files[1].part >= stopped, 'retry resumes, not restarts');

  await p.locator('#fold').click(); await skip(0.1); await p.locator('#fold').click(); // change of mind mid-fold
  await skip(1);
  assert.ok((await state()).tray > 300);
  await p.locator('#fold').focus(); await p.keyboard.press('Enter'); await skip(1);
  assert.equal((await state()).tray, 35);
  await p.keyboard.press('Enter'); await skip(1);

  await button('More').click(); await skip(0.5);
  await item('Pause all').click(); await skip(0.5);
  const before = (await state()).files.map((f) => f.part);
  await skip(2);
  s = await state();
  assert.equal(s.title, 'Paused');
  assert.deepEqual(s.files.map((f) => f.part), before);
  await button('More').click(); await skip(0.5); await p.keyboard.press('Escape');
  assert.equal((await state()).menuOpen, false);
  await skip(0.5);
  await button('More').click(); await skip(0.5); await item('Resume all').click();

  await button('Add files').click(); await skip(1);
  assert.ok((await state()).files[2].here);
  assert.equal(await p.locator('#add').isDisabled(), true);
  await skip(15);
  assert.equal((await state()).title, 'All uploaded');
  await button('Copy link Launch film.mp4').click(); await skip(0.2);
  assert.equal((await state()).files[0].action, 'Copied');
  await skip(2);
  assert.equal((await state()).files[0].action, 'Copy link');
  await button('More').click(); await skip(0.5); await item('Clear finished').click(); await skip(1);
  assert.equal((await state()).title, 'No files yet');
  await button('Add files').click(); await skip(0.5);
  assert.equal((await state()).title, 'Uploading');

  p = await open({ reducedMotion: 'reduce' });
  await p.locator('#fold').click(); await p.waitForTimeout(80);
  assert.equal((await state()).tray, 35);
}
