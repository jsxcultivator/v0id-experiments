export default async function film({ wait, moveTo, center, down, up, theme }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const press = async (sel, travel, hold, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel); await wait(hold);
    await click();
  };
  await wait(0.7);
  await press('.act >> nth=1', 0.9, 0.4, 14, 9);
  await wait(0.35);
  await press('#fold', 0.75, 0.15, 10, 6);
  await wait(1.1);
  await click();
  await wait(0.6);
  await press('#more', 0.6, 0.15, 4, 7);
  await wait(0.3);
  await press('#hold', 0.4, 0.2, 34, 7);
  await wait(0.8);
  await press('#more', 0.4, 0.1, 4, 7);
  await wait(0.25);
  await press('#hold', 0.4, 0.15, 34, 7);
  await wait(0.2);
  await moveTo({ x: 486, y: 330 }, 0.6);
  await theme(); await wait(2.1);
  await press('.act >> nth=0', 0.6, 0.2, 24, 9);
  await wait(0.6);
  await moveTo({ x: 486, y: 330 }, 0.6);
  await wait(0.9);
}
