export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const PX = (118 / 700) * 1.15; // one dollar on screen
  const pull = async (dollars, travel, dx = 0) => { const c = await center('#limit'); await moveTo({ x: c.x - 40 + dx, y: c.y - dollars * PX }, travel); };
  await wait(0.5);
  await over('#limit', 0.9, -40, 0); await wait(0.25);
  await down(); await wait(0.12);
  await pull(-100, 0.9); await wait(0.25);
  await pull(250, 1.2); await wait(0.5); // high enough to stay under it
  await pull(-200, 1); await wait(0.15);
  await up(); await wait(0.5);
  await over('#modes button >> nth=1', 0.8, 30, 8); await wait(0.2);
  await click(); await wait(0.9);
  await over('#modes button >> nth=2', 0.45, 24, 8); await wait(0.2);
  await click(); await wait(0.9);
  await over('#theme', 0.9, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await over('#limit', 0.7, -40, 0); await wait(0.15);
  await down(); await wait(0.1);
  await pull(50, 0.6); await wait(0.1);
  await up(); await wait(0.4);
  await over('#modes button >> nth=0', 0.8, 28, 8); await wait(0.15);
  await click(); await wait(0.3);
  await moveTo({ x: 492, y: 455 }, 0.7); await wait(1);
}
