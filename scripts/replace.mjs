// Usage: npm run replace -- <buffer post id> 012-file-upload "caption" [--at <ISO time>]
// Swaps the video and caption of a scheduled Buffer post. Keeps its time unless --at is given.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const [id, name, text, flag, time] = process.argv.slice(2);
if (!/^[a-f0-9]{24}$/.test(id ?? '') || !/^[\w-]+$/.test(name ?? '') || !text) throw new Error('Needs a post id, an experiment name and a caption');
if (text.includes('#') || text.trim().split(/\s+/).length > 5 || text !== text.toLowerCase()) throw new Error('Captions are lowercase, 5 words at most, no hashtags');
if (flag && !(flag === '--at' && new Date(time) > new Date())) throw new Error('Use --at with a future ISO time');
process.loadEnvFile(fileURLToPath(new URL('.env', root)));
const auth = { Authorization: `Bearer ${process.env.BUFFER_API_KEY}` };
async function gql(query, variables = {}) {
  const res = await fetch('https://api.buffer.com', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`Buffer ${res.status}: ${JSON.stringify(body.errors ?? body)}`);
  return body.data;
}
const { account } = await gql('{ account { organizations { id } } }');
const organizationId = account.organizations[0].id;
const { posts } = await gql('query($o: OrganizationId!) { posts(first: 100, input: { organizationId: $o, filter: { status: [scheduled] } }) { edges { node { id text dueAt } } } }', { o: organizationId });
const old = posts.edges.map((e) => e.node).find((p) => p.id === id);
if (!old) throw new Error('That post is not scheduled any more');

const file = await readFile(new URL(`experiments/${name}/video.mp4`, root));
const b64 = (s) => Buffer.from(s).toString('base64');
const up = await fetch('https://uploads.buffer.com/uploads', {
  method: 'POST',
  headers: { ...auth, 'Tus-Resumable': '1.0.0', 'Content-Type': 'application/offset+octet-stream', 'Upload-Length': String(file.length), 'Upload-Metadata': `filename ${b64(`${name}.mp4`)},organizationId ${b64(organizationId)}` },
  body: file,
});
if (up.status !== 201) throw new Error(`Upload ${up.status}: ${await up.text()}`);
const asset = await up.json();
console.log('uploaded', asset.id, JSON.stringify(asset.video));
const input = { id, text, assets: [{ video: { id: asset.id } }], schedulingType: 'automatic', mode: 'customScheduled', dueAt: time ? new Date(time).toISOString() : old.dueAt };
const { editPost } = await gql('mutation($input: EditPostInput!) { editPost(input: $input) { __typename ... on PostActionSuccess { post { id status text dueAt assets { id mimeType } } } ... on MutationError { message } } }', { input });
if (!editPost.post) throw new Error(editPost.message);
console.log(`was "${old.text}"`, JSON.stringify(editPost.post));
