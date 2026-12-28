export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const day = async (n) => { const c = await center(`.day[aria-label$="December ${n}"]`); return { x: c.x + 2, y: c.y + 3 }; };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  await wait(0.5);
  await moveTo(await day(2), 0.8); await wait(0.25);
  await down(); await wait(0.12);
  await moveTo(await day(4), 0.45);
  await moveTo(await day(18), 0.8); await wait(0.2);
  await up(); await wait(0.6);
  await down(); await wait(0.12); // pick the end up again
  await moveTo(await day(10), 0.8); await wait(0.15);
  await up(); await wait(0.7);
  await over('.quick button >> nth=0', 0.7, 22, 6); await wait(0.25);
  await click(); await wait(0.9);
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.7);
  await over('.quick button >> nth=1', 0.8, 22, 6); await wait(0.2);
  await click(); await wait(0.3);
  await moveTo({ x: 490, y: 440 }, 0.6); await wait(1);
}
