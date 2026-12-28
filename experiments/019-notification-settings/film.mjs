export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const cell = (e, w) => `.cell >> nth=${e * 3 + w}`;
  await wait(0.5);
  await over(cell(0, 1), 0.9, 6, 7); await wait(0.25);
  await down(); await wait(0.15);
  await over(cell(3, 1), 0.9, 6, 7); await wait(0.15); // email off, top to bottom
  await up(); await wait(0.8);
  await over(cell(2, 0), 0.6, 6, 7); await wait(0.2);
  await down(); await wait(0.12);
  await over(cell(2, 2), 0.6, 6, 7); await wait(0.12); // deploys off, left to right
  await up(); await wait(0.8);
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await over('.who >> nth=3', 0.8, 22, 7); await wait(0.25);
  await click(); await wait(0.8);
  await over('#more', 0.8, 4, 7); await wait(0.1);
  await click(); await wait(0.35);
  await over('#menu button >> nth=2', 0.4, 34, 6); await wait(0.25);
  await click(); await wait(0.3);
  await moveTo({ x: 490, y: 340 }, 0.6); await wait(1.2);
}
