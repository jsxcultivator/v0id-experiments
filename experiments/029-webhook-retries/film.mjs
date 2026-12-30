export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => { const c = await center(sel); await moveTo({ x: c.x + dx, y: c.y + dy }, travel); };
  const bar = async (i, travel, dy = 6) => { const c = await center('#chart'); await moveTo({ x: c.x + ((i + 0.5) / 48 - 0.5) * 262 * 1.15, y: c.y + dy }, travel); };
  await wait(0.5);
  await bar(8, 0.9); await wait(0.3);
  await bar(14, 0.6); await wait(0.3);
  await click(); await wait(0.3);
  await over('#single', 0.7, 22, 8); await wait(0.25);
  await click(); await wait(1.5); // one delivery on its own
  await bar(25, 0.8); await wait(0.2);
  await down(); await wait(0.1);
  await bar(37, 1.2); await wait(0.4); // the whole outage
  await up(); await wait(0.2);
  await over('#all', 0.7, 34, 8); await wait(0.3);
  await click();
  await moveTo({ x: 474, y: 300 }, 0.7); await wait(3.4); // one comes back with a different error
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await bar(29, 0.8); await wait(0.4);
  await bar(31, 0.4); await wait(0.9);
  await over('#more', 0.8, 4, 6); await wait(0.15);
  await click(); await wait(0.35);
  await over('#menu button >> nth=1', 0.5, 44, 6); await wait(0.25);
  await click(); await wait(0.6);
  await moveTo({ x: 500, y: 474 }, 0.7); await wait(0.7);
}
