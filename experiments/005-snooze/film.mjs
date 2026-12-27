export default async function film({ wait, moveTo, center, down, up }) {
  const b = await center('#snooze'), at = { x: b.x - 145, y: b.y + 6 };
  await wait(0.4);
  await moveTo(at, 0.7); await wait(0.2);
  await down(); await wait(1.55); await up(); await wait(0.9); // deodorant
  await down(); await wait(2.45); await up(); await wait(0.9); // a banana
  await down(); await wait(2.3); await up(); await wait(1.3); // run
  const u = await center('#undo');
  await moveTo({ x: u.x, y: u.y + 6 }, 0.6); await wait(0.2);
  await down(); await wait(0.09); await up();
  await wait(0.8);
  await moveTo({ x: 430, y: 500 }, 0.5); await wait(0.4);
}
