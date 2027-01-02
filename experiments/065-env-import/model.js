// Reads a .env file one line at a time, and keeps the pieces that aren't the name or the value so they can be shown leaving.
// test.mjs compares parse() with Node's own util.parseEnv. Values that run over several lines aren't supported.
export const FILE = `# Payments
STRIPE_SECRET_KEY="sk_demo_4f9a2c"
export RESEND_API_KEY=re_demo_71c0

DATABASE_URL='postgres://app:8f2k@db/shop'
REDIS_URL=redis://cache:6379 # sessions
SENTRY_DSN=`;
export const CURRENT = [{ key: 'DATABASE_URL', value: 'postgres://app:41xc@old/shop' }, { key: 'NODE_ENV', value: 'production' }];

export function readLine(text) {
  const m = text.match(/^(\s*(?:export\s+)?)([\w.-]+)(\s*=\s*)(.*)$/);
  if (!m || /^\s*#/.test(text)) return { text };
  const [, before, key, equals, rest] = m, quoted = rest.match(/^(["'`])(.*?)\1(.*)$/);
  if (quoted) return { text, before, key, equals: equals + quoted[1], value: quoted[1] === '"' ? quoted[2].split(String.raw`\n`).join('\n') : quoted[2], after: quoted[1] + quoted[3] };
  const value = rest.split('#')[0].trim();
  return { text, before, key, equals, value, after: rest.slice(value.length) };
}
export const readFile = (text) => text.replace(/\r/g, '').split('\n').map(readLine);
export const parse = (text) => Object.fromEntries(readFile(text).filter((l) => l.key).map((l) => [l.key, l.value]));

// What the variables will be: a name that is already set keeps its value unless you choose the new one.
export const merge = (current, vars) => [
  ...current.map((c) => vars.find((v) => v.key === c.key && v.replace && v.value) ?? c),
  ...vars.filter((v) => v.value && !current.some((c) => c.key === v.key)),
].map(({ key, value }) => ({ key, value }));
