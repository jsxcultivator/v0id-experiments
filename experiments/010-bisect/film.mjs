export default async function film({ wait, moveTo, center, down, up, theme }) {
  const press = async (sel, travel, hold) => {
    const c = await center(sel);
    await moveTo({ x: c.x + 6, y: c.y + 7 }, travel); await wait(hold);
    await down(); await wait(0.09); await up();
  };
  await wait(0.4);
  await press('#find', 0.7, 0.15);
  await wait(0.15);
  await moveTo({ x: 470, y: 440 }, 0.7);
  await wait(4.9);
  const c = await center('#steps li >> nth=0');
  await moveTo({ x: c.x - 120, y: c.y + 4 }, 0.6); await wait(0.35);
  await theme();
  await moveTo({ x: c.x - 110, y: c.y + 58 }, 0.6); await wait(0.2);
  await moveTo({ x: c.x - 95, y: c.y + 112 }, 0.6); await wait(0.45);
  await press('#revert', 0.6, 0.25);
  await wait(0.2);
  await moveTo({ x: 470, y: 440 }, 0.6); await wait(1);
}
