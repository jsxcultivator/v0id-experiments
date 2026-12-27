export default async function film({ wait, moveTo, center, down, up }) {
  const press = async (n, travel, hold, pause) => {
    const c = await center(`.card button >> nth=${n}`);
    await moveTo({ x: c.x + 78, y: c.y + 12 }, travel); await wait(hold);
    await down(); await wait(0.09); await up(); await wait(pause);
  };
  await wait(0.3);
  await press(0, 0.6, 0.2, 2.8);
  await press(1, 0.5, 0.1, 2.8);
  await press(2, 0.5, 0.1, 2.9);
  await press(2, 0.4, 0.05, 0.4);
  await moveTo({ x: 430, y: 500 }, 0.6); await wait(0.6);
}
