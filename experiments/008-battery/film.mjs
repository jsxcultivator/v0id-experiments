export default async function film({ wait, moveTo, center, down, up }) {
  const under = async (n) => { const c = await center(`#apps button >> nth=${n}`); return { x: c.x + 26, y: c.y + 13 }; };
  const press = async (n, travel, hold, pause) => {
    await moveTo(await under(n), travel); await wait(hold);
    await down(); await wait(0.09); await up(); await wait(pause);
  };
  await wait(0.35);
  await press(3, 0.55, 0.35, 1.3);
  await press(2, 0.4, 0.3, 1.6);
  await press(0, 0.6, 0.15, 1.7);
  await press(0, 0, 0.1, 0.9);
  await press(2, 0.45, 0.05, 0.35);
  await press(3, 0.35, 0.05, 0.5);
  await moveTo({ x: 430, y: 500 }, 0.5); await wait(0.7);
}
