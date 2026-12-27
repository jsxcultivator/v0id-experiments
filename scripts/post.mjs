// Usage: npm run post -- 001-tape-undo "Caption"                          saves a private draft in Buffer
//        npm run post -- 001-tape-undo "Caption" --at 2027-01-31T16:00:00Z  schedules it
//        npm run post -- 001-tape-undo "Caption" --random                   schedules it at a random free time
// Add --dry-run to see the plan without uploading or posting.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const [name, text, flag, time] = args.filter((a) => a !== '--dry-run');
let at = time;
if (!/^[\w-]+$/.test(name ?? '') || !text) throw new Error('Needs an experiment name and a caption');
if (flag && flag !== '--random' && !(flag === '--at' && new Date(at) > new Date())) throw new Error('Use --random, or --at with a future ISO time');
if (text.includes('#') || text.trim().split(/\s+/).length > 5) throw new Error('Captions are 5 words at most, no hashtags');
if (text !== text.toLowerCase()) throw new Error('Captions are all lowercase');
process.loadEnvFile(fileURLToPath(new URL('.env', root)));
const auth = { Authorization: `Bearer ${process.env.BUFFER_API_KEY}` };

async function gql(query, variables = {}) {
  const res = await fetch('https://api.buffer.com', {
    method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`Buffer ${res.status}: ${JSON.stringify(body.errors ?? body)}`);
  return body.data;
}

const { account } = await gql('{ account { organizations { id } } }');
const organizationId = account.organizations[0].id;
const { channels } = await gql('query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name service isDisconnected } }', { o: organizationId });
const x = channels.filter((c) => c.service === 'twitter' && !c.isDisconnected);
if (x.length !== 1) throw new Error(`Expected one connected X account, found ${x.length}`);

// Random times fall between 8:00 and 19:00 in Lagos (UTC+1, no daylight saving),
// at least 90 minutes from any other post and at most 4 a day.
const { posts } = await gql(`query($o: OrganizationId!, $c: [ChannelId!]) {
  posts(first: 100, input: { organizationId: $o, filter: { channelIds: $c, status: [scheduled, sent] } }) { edges { node { status dueAt } } } }`, { o: organizationId, c: [x[0].id] });
const queue = posts.edges.map((e) => e.node);
if (flag && queue.filter((q) => q.status === 'scheduled').length >= 10) throw new Error("Buffer's free queue is full (10 posts)");
if (flag === '--random') {
  const HOUR = 36e5, DAY = 24 * HOUR;
  const taken = queue.filter((q) => q.dueAt).map((q) => +new Date(q.dueAt));
  const dayOf = (t) => Math.floor((t + HOUR) / DAY);
  for (let day = dayOf(Date.now()); !at; day++) {
    if (taken.filter((t) => dayOf(t) === day).length >= 4) continue;
    const open = day * DAY - HOUR + 8 * HOUR, free = [];
    for (let t = open; t < open + 11 * HOUR; t += 6e4) {
      if (t > Date.now() + HOUR / 2 && taken.every((u) => Math.abs(u - t) >= 1.5 * HOUR)) free.push(t);
    }
    if (free.length) at = new Date(free[Math.floor(Math.random() * free.length)]).toISOString();
  }
}
if (dry) {
  console.log(`@${x[0].name}`, JSON.stringify({ text, at: at ?? 'draft', queued: queue.filter((q) => q.status === 'scheduled').length }));
  process.exit();
}

const file = await readFile(new URL(`experiments/${name}/video.mp4`, root));
const b64 = (s) => Buffer.from(s).toString('base64');
const up = await fetch('https://uploads.buffer.com/uploads', {
  method: 'POST',
  headers: {
    ...auth, 'Tus-Resumable': '1.0.0', 'Content-Type': 'application/offset+octet-stream', 'Upload-Length': String(file.length),
    'Upload-Metadata': `filename ${b64(`${name}.mp4`)},organizationId ${b64(organizationId)}`,
  },
  body: file,
});
if (up.status !== 201) throw new Error(`Upload ${up.status}: ${await up.text()}`);
const asset = await up.json();
console.log('uploaded', JSON.stringify({ status: asset.status, video: asset.video }));

const input = {
  text, channelId: x[0].id, schedulingType: 'automatic', assets: [{ video: { id: asset.id } }],
  ...(at ? { mode: 'customScheduled', dueAt: new Date(at).toISOString() } : { mode: 'addToQueue', saveToDraft: true }),
};
const { createPost } = await gql(`mutation($input: CreatePostInput!) { createPost(input: $input) {
  ... on PostActionSuccess { post { id status text dueAt assets { id mimeType } } }
  ... on MutationError { message } } }`, { input });
if (!createPost.post) throw new Error(createPost.message);
console.log(`@${x[0].name}`, JSON.stringify(createPost.post));
