export default async function film({ wait, moveTo, center, down, up }) {
  const top = (await center('#stack')).y - 145;
  // Layers are numbered as they start: 0 bread, 1 lettuce, 2 ham, 3 cheese, 4 bread.
  const drag = async (n, dx, y, s = 1) => {
    const c = await center(`.layer >> nth=${n}`), x = c.x + dx;
    await moveTo({ x, y: c.y + 2 }, 0.6); await wait(0.08);
    await down();
    await moveTo({ x: x + 14, y: top + y }, s); await wait(0.15);
    await up(); await wait(1);
  };
  await wait(0.5);
  await drag(3, 70, 92, 1.2); // cheese on top: open sandwich
  await drag(4, -80, 182, 1.1); // both slices in the middle: bread sandwich
  await drag(3, 70, 274, 1.3); // cheese at the bottom: salad with a hat
  await drag(4, -80, 262, 1.2); // back to a sandwich
  await moveTo({ x: 430, y: 500 }, 0.6); await wait(0.4);
}
