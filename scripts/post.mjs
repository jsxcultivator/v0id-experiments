// Usage: npm run post -- 001-tape-undo "Caption"                          saves a private draft in Buffer
//        npm run post -- 001-tape-undo "Caption" --at 2026-01-31T16:00:00Z  schedules it
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const [name, text, flag, at] = process.argv.slice(2);
if (!/^[\w-]+$/.test(name ?? '') || !text) throw new Error('Needs an experiment name and a caption');
if (flag && (flag !== '--at' || !(new Date(at) > new Date()))) throw new Error('--at needs a future ISO time');
if (text.length > 280) throw new Error('Caption is over 280 characters');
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
