export default async function film({ wait, moveTo, center, down, up }) {
  await wait(0.5);
  const w = await center('#win'), y = w.y - 146;
  const at = (hour) => ({ x: w.x + (hour - 10) * (440 / 24), y });
  await moveTo(at(10), 0.7); await wait(0.2);
  await down();
  await moveTo(at(1), 1.2); await wait(0.35);
  await moveTo(at(14), 1.5); await wait(0.1);
  await moveTo(at(22.6), 1.0); await wait(0.35);
  await moveTo(at(17.8), 1.0); await wait(0.5);
  await up(); await wait(0.3);
  await moveTo(await center('#invite'), 0.8); await wait(0.2);
  await down(); await wait(0.09); await up();
  await wait(1.1);
  await moveTo(at(18), 0.7);
  await down(); await moveTo(at(10), 0.9); await up();
  await moveTo({ x: 430, y: 500 }, 0.6); await wait(0.4);
}
