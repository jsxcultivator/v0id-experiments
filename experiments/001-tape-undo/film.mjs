// The camera script. Every action is real mouse input on the live component.
export default async function film({ wait, moveTo, center, down, up }) {
  await wait(0.5);
  for (const [name, pause] of [['Bassline on the bus', 0.6], ['Second verse maybe', 0.45], ['Kitchen chorus', 0.8]]) {
    await moveTo(await center(`[aria-label="Delete ${name}"]`), 0.55);
    await wait(0.3); // let the red register
    await down(); await wait(0.09); await up();
    await wait(pause);
  }
  const h = await center('#head');
  const at = (n) => ({ x: h.x + (n - 3) * 68, y: h.y });
  await moveTo(h, 0.6);
  await wait(0.15);
  await down();
  await moveTo(at(2.45), 0.9);
  await wait(0.25);
  await moveTo(at(2.8), 0.45);
  await moveTo(at(1.5), 1.2);
  await moveTo(at(0), 1.1);
  await wait(0.35);
  await moveTo(at(3), 0.75);
  await wait(0.35);
  await moveTo(at(0), 1.0);
  await up();
  await wait(0.2);
  await moveTo({ x: 430, y: 500 }, 0.7);
  await wait(0.5);
}
