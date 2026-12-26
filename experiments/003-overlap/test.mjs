export default async function test({ open, assert }) {
  const p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const invite = p.locator('#invite');
  assert.equal((await state()).label, 'Maya is asleep');
  await invite.click({ force: true }); await p.waitForTimeout(100);
  assert.equal((await state()).label, 'Maya is asleep'); // disabled until everyone is awake
  const b = await p.locator('#win').boundingBox(), cell = (await p.locator('#days').boundingBox()).width / 24;
  await p.mouse.move(b.x + b.width / 2, b.y + 10); await p.mouse.down();
  await p.mouse.move(b.x + b.width / 2 + cell * 8, b.y + 10, { steps: 8 }); await p.waitForTimeout(300); await p.mouse.up(); await p.waitForTimeout(500);
  assert.deepEqual(await state(), { hour: 18, label: 'Invite for 6 PM', times: ['9 AM', '6 PM', '9 PM'] });
  await invite.click(); await p.waitForTimeout(100);
  assert.equal((await state()).label, 'Invite sent');
  await p.locator('#win').focus(); await p.keyboard.press('Home'); await p.waitForTimeout(900);
  assert.deepEqual(await state(), { hour: 0, label: 'Tobi and Omar are asleep', times: ['3 PM', '12 AM', '3 AM'] });
}
