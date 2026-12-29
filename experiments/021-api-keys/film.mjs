export default async function film({ wait, moveTo, center, down, up }) {
  const click = async () => { await down(); await wait(0.09); await up(); };
  const over = async (sel, travel, dx = 0, dy = 0) => {
    const c = await center(sel);
    await moveTo({ x: c.x + dx, y: c.y + dy }, travel);
  };
  await wait(0.5);
  await over('.see >> nth=0', 0.9, 3, 5); await wait(0.2);
  await click(); await wait(0.8);
  await over('.copy >> nth=0', 0.35, 3, 5); await wait(0.15);
  await click(); await wait(0.7);
  await over('.head >> nth=2', 0.8, 30, 5); await wait(0.2);
  await click(); await wait(0.8);
  await over('.revoke >> nth=2', 0.7, 34, 10); await wait(0.3);
  await down(); await wait(0.7); await up(); await wait(0.6); // let go early and nothing happens
  await down(); await wait(1.45); await up(); await wait(0.9);
  await over('#theme', 0.8, 4, 6); await wait(0.3);
  await click(); await wait(0.6);
  await over('.foot', 0.8, -40, 6); await wait(0.2);
  await click(); await wait(0.5);
  await moveTo({ x: 492, y: 450 }, 0.7); await wait(1.2);
}
