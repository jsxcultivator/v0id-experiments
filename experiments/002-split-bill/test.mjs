export default async function test({ open, assert }) {
  const p = await open();
  const amounts = () => p.evaluate(() => window.demo.state().amounts);
  const drag = async (n, dx) => {
    const b = await p.locator('.grip').nth(n).boundingBox(), x = b.x + b.width / 2, y = b.y + 60;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y, { steps: 8 }); await p.waitForTimeout(300);
  };
  assert.deepEqual(await amounts(), ['$42', '$42', '$42']);
  await drag(0, 400); // pushes the second grip along
  assert.deepEqual(await amounts(), ['$126', '$0', '$0']);
  const b = await p.locator('.grip').nth(0).boundingBox();
  await p.mouse.move(b.x + b.width / 2 - 220, b.y + 60, { steps: 8 }); await p.waitForTimeout(300); await p.mouse.up();
  await p.waitForTimeout(400);
  const back = (await amounts()).map((s) => +s.slice(1));
  assert.equal(back.reduce((a, c) => a + c), 126);
  assert.equal(back[2], 42); // the pushed grip came back
  await p.getByRole('button', { name: 'Split evenly' }).click(); await p.waitForTimeout(900);
  assert.deepEqual(await amounts(), ['$42', '$42', '$42']);
  await p.locator('.grip').nth(1).focus(); await p.keyboard.press('Shift+ArrowRight'); await p.waitForTimeout(900);
  assert.deepEqual(await amounts(), ['$42', '$52', '$32']);
}
