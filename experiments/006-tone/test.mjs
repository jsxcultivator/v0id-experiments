export default async function test({ open, assert }) {
  const p = await open();
  const state = () => p.evaluate(() => window.demo.state());
  const input = p.getByRole('textbox', { name: 'Your reply' });
  const says = async (text, want) => {
    await input.fill(text); await p.waitForTimeout(60);
    assert.equal((await state()).says, want, text);
  };
  await says('fine', 'Sounds okay');
  await says('fine.', 'Sounds cold');
  await says('fine...', 'Sounds like trouble');
  await says('fine!', 'Sounds happy');
  await says('fine!!!', 'Sounds too happy');
  await says('fine :)', 'Sounds suspicious');
  await says('FINE', 'Sounds loud');
  await says('ok', 'Sounds okay');
  await says('', '');
  // Typing quickly through several tones lands on the last one.
  await input.click(); await p.keyboard.type('sure...'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace');
  await p.waitForTimeout(900);
  const s = await state();
  assert.equal(s.tone, 'cold');
  assert.ok(Math.abs(s.radius - 3) < 0.1 && s.mood < -0.7);
  await input.fill('WWWWWWWWWWWW'); await p.waitForTimeout(500);
  assert.ok((await p.locator('#mine').boundingBox()).x >= 0, 'the longest reply stays on screen');

  const r = await open({ reducedMotion: 'reduce' });
  await r.getByRole('textbox').fill('fine!'); await r.waitForTimeout(80);
  assert.ok(Math.abs((await r.evaluate(() => window.demo.state())).radius - 52) < 0.1);
}
