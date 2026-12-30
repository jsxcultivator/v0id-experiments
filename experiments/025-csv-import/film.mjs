export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const col = (n, travel) => over(`.col >> nth=${n}`, travel, 48, 5);
  const field = (n, travel) => over(`.field >> nth=${n}`, travel, 34, 6);
  await wait(0.5);
  await col(2, 0.8); await wait(0.2);
  await down(); await wait(0.1);
  await field(0, 0.8); await wait(0.3);
  await up(); await wait(0.4);
  await col(0, 0.7); await wait(0.15);
  await down(); await wait(0.1);
  await field(3, 0.9); await wait(0.7); // a date can't be revenue
  await field(2, 0.4); await wait(0.3);
  await up(); await wait(0.4);
  await over('#theme', 0.7, 4, 6); await wait(0.3);
  await click(); await wait(0.5);
  await col(3, 0.7); await wait(0.1);
  await down(); await wait(0.1);
  await field(3, 0.6); await wait(0.15);
  await up(); await wait(0.3);
  await col(4, 0.6); await wait(0.1);
  await down(); await wait(0.1);
  await field(4, 0.6); await wait(0.4); // makes a field of its own
  await up(); await wait(0.3);
  await over('.act', 0.6, 20, 7); await wait(0.25);
  await click(); await wait(0.3);
  await moveTo({ x: 500, y: 462 }, 0.6); await wait(3);
  await over('#more', 0.8, 4, 6); await wait(0.15);
  await click(); await wait(0.35);
  await over('#menu button >> nth=1', 0.35, 30, 5); await wait(0.25);
  await click(); await wait(0.4);
  await moveTo({ x: 500, y: 462 }, 0.6); await wait(0.6);
}
