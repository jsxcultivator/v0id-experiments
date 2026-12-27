export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const press = async (sel, travel, hold, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel); await wait(hold);
    await click();
  };
  const c = await center('.chart >> nth=0');
  await wait(0.6);
  await moveTo({ x: c.x - 50, y: c.y + 6 }, 0.8); await wait(0.3);
  await moveTo({ x: c.x + 45, y: c.y + 8 }, 0.9); await wait(0.35);
  await press('.act >> nth=0', 0.5, 0.25, 26, 9);
  await wait(1.6);
  await press('#fold', 0.8, 0.1, 10, 6);
  await wait(0.9);
  await click();
  await wait(0.6);
  await press('#theme', 0.6, 0.3, 4, 6);
  await wait(0.7);
  await press('.act >> nth=1', 0.8, 0.25, 26, 9);
  await wait(0.2);
  await moveTo({ x: 488, y: 330 }, 0.6);
  await wait(3);
}
