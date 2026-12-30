export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const version = async (n, travel, of = 11) => { const c = await center('#track'); await moveTo({ x: c.x + ((n - 0.5) / of - 0.5) * 224 * 1.15 + 11, y: c.y + 34 }, travel); };
  await wait(0.5);
  await version(11, 0.9); await wait(0.25);
  await down(); await wait(0.12);
  await version(10, 0.35); await wait(1); // a sentence went missing here
  await version(4, 1.9); await wait(0.6);
  await version(9, 1.4); await wait(0.5);
  await up(); await wait(0.3);
  await over('.act', 0.7, 26, 7); await wait(0.3);
  await click(); await wait(1.5); // back as a new version
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await over('#play', 0.8, 5, 6); await wait(0.2);
  await click(); await wait(0.2);
  await moveTo({ x: 500, y: 470 }, 0.8); await wait(6.6);
  await over('#more', 0.7, 4, 6); await wait(0.15);
  await click(); await wait(0.35);
  await over('#menu button >> nth=1', 0.4, 30, 5); await wait(0.25);
  await click(); await wait(0.3);
  await moveTo({ x: 500, y: 470 }, 0.7); await wait(0.6);
}
