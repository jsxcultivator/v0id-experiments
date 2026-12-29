export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  const face = (name) => `.face[aria-label^="${name}"]`;
  const well = async (n, travel, dy = 24) => over(`.well >> nth=${n}`, travel, 14, dy);
  await wait(0.5);
  await over(face('Maya'), 0.9, 7, 8); await wait(0.25);
  await down(); await wait(0.12);
  await well(0, 0.8); await wait(0.6); // what she would lose
  await well(2, 0.9); await wait(0.55); // what she would gain
  await up(); await wait(0.9);
  await over('.act', 0.7, 22, 7); await wait(0.25);
  await click(); await wait(0.7);
  await over(face('Sam'), 0.7, 7, 8); await wait(0.2);
  await down(); await wait(0.1);
  await well(1, 0.6, 30); await wait(0.75); // the last admin can't leave
  await up(); await wait(0.6);
  await over('#theme', 0.7, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await over(face('Lena'), 0.8, 7, 8); await wait(0.2);
  await down(); await wait(0.1);
  await well(1, 0.7, 30); await wait(0.35);
  await up(); await wait(0.3);
  await moveTo({ x: 496, y: 420 }, 0.7); await wait(1.1);
}
