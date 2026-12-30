export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => { const c = await center(sel); await moveTo({ x: c.x + dx, y: c.y + dy }, travel); };
  // Holds the point by its lower right edge, so the cursor never hides it.
  const spot = async (x, y, travel) => { const c = await center('#photo'); await moveTo({ x: c.x + (x - 0.5) * 276 * 1.15 + 8, y: c.y + (y - 0.5) * 145.3 * 1.15 + 8 }, travel); };
  await wait(0.5);
  await spot(0.57, 0.36, 0.9); await wait(0.2);
  await down(); await wait(0.1);
  await spot(0.2, 0.42, 1.3); await wait(0.8); // the cabin across the lake
  await spot(0.86, 0.5, 1.4); await wait(0.5); // the paddle
  await spot(0.57, 0.36, 1); await wait(0.3);
  await up(); await wait(0.4);
  await over('.view >> nth=0', 0.8, 40, 14); await wait(0.7);
  await over('.view >> nth=1', 0.5, 20, 12); await wait(0.6);
  await over('.view >> nth=3', 0.6, -14, 20); await wait(0.6);
  await down(); await wait(0.1);
  await over('.view >> nth=3', 0.8, 8, 24); await wait(0.4); // this crop only
  await up(); await wait(0.3);
  await over('#theme', 0.9, 4, 6); await wait(0.3);
  await click(); await wait(0.5);
  await spot(0.57, 0.36, 0.7); await down(); await wait(0.08);
  await spot(0.2, 0.42, 1.1); await wait(0.7); // the story stays where it was put
  await spot(0.57, 0.36, 1); await up(); await wait(0.3);
  await over('.undo >> nth=3', 0.9, 3, 4); await wait(0.3);
  await click(); await wait(0.7);
  await moveTo({ x: 500, y: 474 }, 0.7); await wait(0.7);
}
