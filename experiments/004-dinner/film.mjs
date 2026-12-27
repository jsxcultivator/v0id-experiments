export default async function film({ wait, moveTo, center, down, up }) {
  const rice = await center('.lane >> nth=1'), head = await center('#head');
  await moveTo({ x: rice.x + 40, y: rice.y + 6 }, 0.6); await wait(0.1);
  await down();
  await moveTo({ x: rice.x + 80, y: rice.y + 8 }, 1.0); await wait(0.5);
  await up();
  await moveTo({ x: 430, y: 500 }, 0.8); await wait(3.6);
  await moveTo({ x: head.x + 90, y: head.y + 6 }, 0.7); await wait(0.1);
  await down(); await wait(0.09); await up();
  await wait(2.0);
  await down(); await wait(0.09); await up();
  await wait(4.6);
  await down(); await wait(0.09); await up();
  await wait(1.0);
  await down(); await wait(0.09); await up();
  await moveTo({ x: 430, y: 500 }, 0.6);
}
