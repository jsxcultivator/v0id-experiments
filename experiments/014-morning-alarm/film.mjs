export default async function film({ wait, moveTo, center, down, up, theme }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  await wait(0.8);
  await over('.act', 0.9, 20, 9); await wait(0.25);
  await click(); await wait(1.15);
  await click(); await wait(1.15);
  await click(); await wait(0.9);
  await over('#fold', 0.65, 30, 6); await wait(0.1);
  await click(); await wait(0.9);
  await click(); await wait(0.5);
  await theme(); await wait(0.35);
  await over('.act', 0.65, 20, 9); await wait(0.15);
  await click(); await wait(1.15);
  await click(); await wait(1.4);
  await click(); await wait(0.25);
  await over('.plan', 0.7, 205, 10);
  await wait(1.3);
}
