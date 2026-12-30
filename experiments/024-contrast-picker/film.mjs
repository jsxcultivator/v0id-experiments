export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const Z = 1.15;
  // Positions in the field, as saturation and brightness.
  const spot = async (s, v, travel) => { const c = await center('#field'); await moveTo({ x: c.x + (s - 0.5) * 262 * Z, y: c.y + (0.5 - v) * 150 * Z }, travel); };
  const hue = async (h, travel) => { const c = await center('#hue'); await moveTo({ x: c.x + (h / 359 - 0.5) * 262 * Z, y: c.y + 2 }, travel); };
  const fix = async () => { await over('.act', 0.7, 34, 7); await wait(0.25); await click(); await wait(0.9); };
  await wait(0.5);
  await over('#knob', 0.9, 2, 2); await wait(0.25);
  await down(); await wait(0.1);
  await spot(0.5, 0.95, 1); await wait(0.45); // too light
  await up(); await wait(0.3);
  await fix();
  await hue(221, 0.7); await wait(0.2);
  await down(); await wait(0.1);
  await hue(150, 1.3); await wait(0.3); // the line drops as the hue gets brighter
  await hue(262, 1.5); await wait(0.3);
  await up(); await wait(0.3);
  await over('#theme', 0.9, 4, 6); await wait(0.3);
  await click(); await wait(1); // the passing side flips
  await fix();
  await over('#theme', 0.7, 4, 6); await wait(0.25);
  await click(); await wait(1); // light keeps its own color
  await hue(262, 0.8); await wait(0.15);
  await down(); await wait(0.1);
  await hue(221, 0.7); await up(); await wait(0.2);
  await over('#knob', 0.6, 2, 2); await down(); await wait(0.08);
  await spot(0.84, 0.92, 0.7); await up(); await wait(0.2);
  await moveTo({ x: 500, y: 470 }, 0.7); await wait(0.8);
}
