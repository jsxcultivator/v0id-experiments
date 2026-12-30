export default async function test({ open, assert }) {
  let p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const skip = (s) => p.evaluate((n) => { for (let i = 0; i < n * 60; i++) window.demo.tick(1 / 60); }, s);
  const mid = async (sel) => { const b = await p.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const spot = async (x, y) => { const b = await p.locator('#field').boundingBox(); return [b.x + b.width * x, b.y + b.height * y]; };
  const fix = p.getByRole('button', { name: 'Fix contrast' });
  // The contrast math agrees with known values: #767676 on white is 4.54.
  await skip(1);
  let s = await state();
  assert.ok(s.ratio > 4.5 && s.passes === 2, JSON.stringify(s));
  const first = s.hex;
  // Dragging to a light color fails, and Fix lands just inside the line.
  await p.mouse.move(...await mid('#knob')); await p.mouse.down(); await p.mouse.move(...await spot(0.4, 0.05), { steps: 5 }); await p.mouse.up(); await skip(1);
  s = await state();
  assert.ok(s.ratio < 4.5);
  await fix.click(); await skip(1.5);
  s = await state();
  assert.ok(s.ratio >= 4.5 && s.ratio < 4.75, String(s.ratio)); assert.equal(s.shown, s.hex);
  // Fix works for every hue in both modes.
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') { await p.locator('#theme').click(); await skip(1); }
    for (let i = 0; i < 12; i++) {
      const b = await p.locator('#hue').boundingBox();
      await p.mouse.click(b.x + 2 + (b.width - 4) * (i / 11), b.y + b.height / 2);
      await p.mouse.click(...await spot(0.9, mode === 'light' ? 0.03 : 0.8)); await skip(0.8);
      if ((await state()).ratio < 4.5) { await fix.click(); await skip(0.8); }
      s = await state();
      assert.ok(s.ratio >= 4.5, `${mode} ${s.hex} ${s.ratio}`);
    }
  }
  // Each mode keeps its own color.
  const dark = s.hex;
  await p.locator('#theme').click(); await skip(1);
  assert.notEqual((await state()).hex, dark);
  await p.locator('#theme').click(); await skip(1);
  assert.equal((await state()).hex, dark);
  await p.getByRole('button', { name: 'More' }).click(); await skip(0.5); await p.getByRole('menuitem', { name: 'Reset colors' }).click(); await skip(1);
  s = await state();
  assert.equal(s.hex, first); assert.equal(s.ownDark, false); assert.ok(s.ratio < 4.5, 'the light color fails on dark');
  // Escape cancels a drag, and the keyboard works on both controls.
  await p.mouse.move(...await mid('#knob')); await p.mouse.down(); await p.mouse.move(...await spot(0.2, 0.5), { steps: 3 }); await p.keyboard.press('Escape'); await p.mouse.up(); await skip(1);
  assert.equal((await state()).hex, first);
  await p.locator('#knob').focus(); await p.keyboard.press('ArrowLeft'); await skip(1);
  assert.notEqual((await state()).hex, first);
  const hue = p.getByRole('slider', { name: 'Hue' });
  await hue.focus(); await p.keyboard.press('Home'); await skip(1);
  assert.equal(await hue.getAttribute('aria-valuenow'), '0');
  await p.locator('#fold').click(); await skip(1.5);
  assert.equal((await state()).height, 35);
  p = await open({ reducedMotion: 'reduce' });
  await p.locator('#knob').focus(); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(80);
  s = await state();
  assert.equal(s.shown, s.hex);
}
