export default async function film({ wait, moveTo, center, down, up, key }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const type = async (text) => { for (const k of text) { await key(k); await wait(0.13); } };
  await moveTo({ x: 490, y: 470 }, 0.6); await wait(0.3);
  await type('ass'); await wait(0.45);
  await key('Enter'); await wait(0.9);
  await type('che'); await wait(0.45);
  await key('Enter'); await wait(0.8);
  await key('ArrowDown'); await wait(0.22);
  await key('ArrowDown'); await wait(0.5);
  await key('Enter'); await wait(1.4);
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await over('.foot', 0.7, -10, 5); await wait(0.25);
  await click(); await wait(0.6);
  await over('.item >> nth=1', 0.6, 30, 5); await wait(0.25);
  await click(); await wait(0.7);
  await over('.layer:last-child .item >> nth=1', 0.4, 30, 6); await wait(0.2);
  await click(); await wait(0.7);
  await over('.layer:last-child .item >> nth=3', 0.5, 30, 6); await wait(0.25);
  await click(); await wait(0.3);
  await moveTo({ x: 490, y: 430 }, 0.6); await wait(1.2);
}
