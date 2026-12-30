export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.012, `${m}: ${a} vs ${b}`);
  const photo = p.locator('#photo'), view = (n) => p.getByRole('button', { name: `${n} crop`, exact: true });
  const spot = async (l, x, y) => { const b = await l.boundingBox(); return [b.x + b.width * x, b.y + b.height * y]; };
  const crop = async (n) => (await state()).crops.find((c) => c.name === n);
  const inside = async () => { for (const c of (await state()).crops) { assert.ok(c.x - c.fw / 2 > -0.001 && c.x + c.fw / 2 < 1.001 && c.y - c.fh / 2 > -0.001 && c.y + c.fh / 2 < 1.001, `${c.name} leaves the photo`); } };
  // Pressing the photo moves the point there and every crop follows, without leaving the photo.
  await p.mouse.move(...await spot(photo, 0.3, 0.5)); await p.mouse.down(); await skip(1.5);
  near((await state()).point.x, 0.3, 'point'); near((await crop('Story')).x, 0.3, 'story');
  await p.mouse.move(...await spot(photo, 0.01, 0.02), { steps: 4 }); await skip(1.5); await inside();
  await p.keyboard.press('Escape'); await p.mouse.up(); await skip(1.5);
  near((await state()).point.x, 0.57, 'escape');
  // A click on a preview changes nothing. Dragging it moves that crop alone, with the picture under the pointer.
  await view('Story').click(); assert.deepEqual((await state()).custom, []);
  const was = await crop('Story'), square = await crop('Square');
  await p.mouse.move(...await spot(view('Story'), 0.3, 0.5)); await p.mouse.down(); await p.mouse.move(...await spot(view('Story'), 0.8, 0.5), { steps: 5 }); await skip(1);
  assert.equal((await state()).framed, 'Story');
  await p.mouse.up(); await skip(1);
  near((await crop('Story')).x, was.x - was.fw * 0.5, 'pan'); near((await crop('Square')).x, square.x, 'square stays');
  assert.deepEqual((await state()).custom, ['Story']);
  const kept = await crop('Story');
  await photo.focus(); for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowRight'); await skip(1.5);
  near((await crop('Story')).x, kept.x, 'custom crop holds'); near((await crop('Square')).x, 0.67, 'square follows');
  await p.getByRole('button', { name: 'Reset Story crop' }).click(); await skip(1.5);
  near((await crop('Story')).x, 0.67, 'reset'); assert.deepEqual((await state()).custom, []);
  // Keyboard pan, then the menu.
  await view('Banner').focus(); await p.keyboard.press('ArrowLeft'); await skip(1);
  assert.deepEqual((await state()).custom, ['Banner']);
  const menu = async (n) => { await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: n }).click(); await skip(1.5); };
  await menu('Reset all crops'); assert.deepEqual((await state()).custom, []);
  await menu('Center point'); near((await crop('Square')).x, 0.5, 'center'); await inside();
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.mouse.click(...await spot(p.locator('#photo'), 0.4, 0.5)); await p.waitForTimeout(120);
  near((await crop('Square')).x, 0.4, 'reduced motion');
}
