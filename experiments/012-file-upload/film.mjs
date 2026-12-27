export default async function film({ wait, moveTo, center, down, up, theme }) {
  const press = async (sel, travel, hold, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel); await wait(hold);
    await down(); await wait(0.09); await up();
  };
  await wait(0.6);
  await press('#add', 0.8, 0.25, -60, 4);
  await wait(0.7);
  await press('.retry >> nth=1', 0.8, 0.45, 22, 12);
  await wait(0.25);
  await moveTo({ x: 490, y: 400 }, 0.7);
  await wait(0.7);
  await theme(); await wait(0.9);
  await press('#pause', 0.7, 0.25, 5, 8);
  await wait(0.7);
  await down(); await wait(0.09); await up();
  await wait(0.2);
  await moveTo({ x: 490, y: 400 }, 0.7);
  await wait(2.5);
}
