export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const lift = async (key, dx) => {
    await over(`.col[data-key=${key}]`, 0.8, 12, 5); await wait(0.25);
    await down(); await wait(0.1);
    await over('#slot', 0.75, dx, 3); await wait(0.25);
    await up(); await wait(1.3);
  };
  await wait(0.5);
  await lift('status', -90);
  await over('.col[data-key=amount]', 0.8, 14, 5); await wait(0.2);
  await click(); await wait(1);
  await lift('owner', -90);
  await over('.group >> nth=3', 0.7, 30, 6); await wait(0.2);
  await click(); await wait(0.7);
  await click(); await wait(0.6);
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await over('#clear', 0.7, 3, 5); await wait(0.2);
  await click(); await wait(0.8);
  await over('.col[data-key=amount]', 0.5, 14, 5); await wait(0.15);
  await click(); await wait(0.7); await click(); await wait(0.3);
  await moveTo({ x: 506, y: 440 }, 0.6); await wait(0.9);
}
