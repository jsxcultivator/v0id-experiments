export default async function film({ wait, moveTo, center, down, up }) {
  await wait(0.5);
  const g = await center('.grip >> nth=0'), px = 220 / 126;
  const at = (cut) => ({ x: g.x + (cut - 42) * px, y: g.y + 4 });
  await moveTo(at(42), 0.7); await wait(0.2);
  await down();
  await moveTo(at(8), 0.9); await wait(0.25);
  await moveTo(at(76), 1.2); await wait(0.15);
  await moveTo(at(126), 0.9); await wait(0.7);
  await moveTo(at(0), 1.3); await wait(0.45);
  await up();
  const h = await center('.grip >> nth=1');
  await moveTo({ x: h.x, y: h.y + 4 }, 0.6); await wait(0.1);
  await down();
  await moveTo({ x: h.x + 42 * px, y: h.y + 4 }, 0.9); await wait(0.5);
  await up();
  await moveTo(await center('#even'), 0.7); await wait(0.15);
  await down(); await wait(0.09); await up();
  await wait(0.7);
  await moveTo({ x: 430, y: 500 }, 0.6); await wait(0.4);
}
