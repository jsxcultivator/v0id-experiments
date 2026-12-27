export default async function film({ wait, moveTo, center, down, up, key }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  await wait(0.5);
  await over('#field', 0.8, -20, 4); await wait(0.1);
  await click();
  await key('End');
  await moveTo({ x: 486, y: 440 }, 0.6);
  for (const k of ', 3 plans') { await key(k); await wait(0.11); }
  await wait(1);
  await over('.act', 0.7, 28, 9); await wait(0.3);
  await click(); await wait(1.4);
  await over('.act', 0.3, 12, 8); await wait(0.1);
  await click(); await wait(0.25);
  await moveTo({ x: 486, y: 440 }, 0.6);
  await wait(2.2);
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.9);
  await moveTo({ x: 486, y: 330 }, 0.6); await wait(0.9);
}
