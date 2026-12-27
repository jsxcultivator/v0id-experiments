export default async function film({ wait, moveTo, center, down, up, key, theme }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const type = async (keys) => { for (const k of keys) { await key(k); await wait(0.17); } };
  await wait(0.5);
  await over('#field', 0.8, -60, 4); await wait(0.1);
  await click();
  await key('End');
  await moveTo({ x: 486, y: 440 }, 0.6);
  await type(['.']); await wait(1.35);
  await type(['.', '.']); await wait(1.35);
  await over('.act', 0.8, 34, 9); await wait(0.3);
  await click(); await wait(1.4);
  await theme(); await wait(0.9);
  await over('.act', 0.35, 10, 8); await wait(0.15);
  await click(); await wait(0.3);
  await moveTo({ x: 486, y: 440 }, 0.6);
  await wait(3.9);
}
