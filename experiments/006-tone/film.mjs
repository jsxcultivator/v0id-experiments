export default async function film({ wait, moveTo, center, down, up, key }) {
  const type = async (keys, gap = 0.16) => { for (const k of keys) { await key(k); await wait(gap); } };
  const erase = (n) => type(Array(n).fill('Backspace'), 0.11);
  const box = await center('#mine');
  await wait(0.3);
  await moveTo({ x: box.x + 62, y: box.y + 6 }, 0.6);
  await down(); await wait(0.08); await up();
  await key('End');
  await moveTo({ x: 430, y: 500 }, 0.6); await wait(0.1);
  await type(['.']); await wait(1.2);
  await type(['.', '.']); await wait(1.2);
  await erase(3); await wait(0.15);
  await type(['!']); await wait(1.1);
  await type(['!', '!']); await wait(1.1);
  await erase(3); await wait(0.15);
  await type([' ', ':', ')']); await wait(1.4);
  await erase(3); await wait(0.7);
}
