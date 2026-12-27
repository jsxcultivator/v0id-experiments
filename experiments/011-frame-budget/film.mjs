export default async function film({ wait, moveTo, center, down, up, theme }) {
  const c = await center('#chart');
  await wait(0.8);
  await moveTo({ x: c.x - 60, y: c.y + 24 }, 0.7); await wait(0.35);
  await moveTo({ x: c.x + 34, y: c.y + 30 }, 1.1); await wait(0.5);
  const b = await center('#mode button >> nth=1');
  await moveTo({ x: b.x + 14, y: b.y + 5 }, 0.7); await wait(0.2);
  await down(); await wait(0.09); await up();
  await wait(0.25);
  await moveTo({ x: 480, y: 480 }, 0.6);
  await wait(1.7);
  await theme(); await wait(0.9);
  await moveTo({ x: c.x + 60, y: c.y + 50 }, 0.6); await wait(0.9);
  await moveTo({ x: 480, y: 480 }, 0.6); await wait(1.1);
}
