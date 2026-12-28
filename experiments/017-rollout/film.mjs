export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const f = await center('#field'), at = (n) => ({ x: f.x + (n / 100 - 0.5) * 262 * 1.15, y: f.y + 6 });
  await wait(0.6);
  await over('.act', 0.9, 26, 9); await wait(0.3);
  await click(); await wait(1.3);
  await moveTo(at(25), 0.8); await wait(0.2);
  await down(); await wait(0.1);
  await moveTo(at(62), 1); await wait(0.1);
  await up(); await wait(1.2);
  await over('.act', 0.6, 26, 9); await wait(0.3);
  await click(); await wait(1.5);
  await click(); await wait(0.8);
  await over('#grip', 0.6, 0, 6); await wait(0.15);
  await down(); await wait(0.1);
  await moveTo(at(101), 1.3); await wait(0.1);
  await up(); await wait(1.1);
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.7);
  await moveTo({ x: 492, y: 330 }, 0.6); await wait(1);
}
