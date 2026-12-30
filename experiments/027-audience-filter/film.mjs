export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const edge = async (id, bin, travel) => { const c = await center(`#${id} > button`); await moveTo({ x: c.x + (bin / 30 - 0.5) * 262 * 1.15, y: c.y + 4 }, travel); };
  await wait(0.5);
  await edge('seen', 14, 0.9); await wait(0.25);
  await down(); await wait(0.1);
  await edge('seen', 4, 1.1); await wait(0.4);
  await edge('seen', 24, 1.4); await wait(0.3);
  await up(); await wait(0.3);
  await over('.opt >> nth=0', 0.7, 12, 7); await wait(0.2);
  await click(); await wait(0.9);
  await edge('spent', 8, 0.7); await wait(0.15);
  await down(); await wait(0.1);
  await edge('spent', 18, 1.1); await wait(0.4);
  await up(); await wait(0.3);
  await over('#modes button >> nth=1', 0.9, 24, 8); await wait(0.25);
  await click(); await wait(1.3); // any rule is enough
  await over('#theme', 0.6, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await over('.opt >> nth=0', 0.8, 12, 7); await wait(0.15);
  await click(); await wait(0.9);
  await over('#modes button >> nth=0', 0.8, 24, 8); await wait(0.2);
  await click(); await wait(0.9);
  await edge('spent', 18, 0.7); await down(); await wait(0.08);
  await edge('spent', 8, 0.7); await up(); await wait(0.15);
  await edge('seen', 24, 0.5); await down(); await wait(0.08);
  await edge('seen', 14, 0.7); await up(); await wait(0.2);
  await moveTo({ x: 500, y: 474 }, 0.7); await wait(0.8);
}
