// One SQL join. test.mjs runs sql() against the same two tables in SQLite and compares the rows with join().
export const AUTHORS = [[1, 'Mira'], [2, 'Tom'], [3, 'Ines'], [4, 'Raj']];
export const POSTS = [['Faster builds', 1], ['Typed env files', 3], ['Edge caching', 1], ['Release notes', null], ['Reading a flame graph', 2]];

// Every pair that matches, then the rows without a match.
export const matches = AUTHORS.flatMap(([id], a) => POSTS.flatMap(([, author], p) => (author === id ? [{ a, p }] : [])));
export const loneAuthors = AUTHORS.map((_, a) => a).filter((a) => !matches.some((m) => m.a === a));
export const lonePosts = POSTS.map((_, p) => p).filter((p) => !matches.some((m) => m.p === p));

export const kind = (left, right) => (left && right ? 'FULL' : left ? 'LEFT' : right ? 'RIGHT' : 'INNER');
export const sql = (left, right) => `SELECT * FROM authors ${kind(left, right)} JOIN posts ON posts.author_id = authors.id`;
export const join = (left, right) => [
  ...matches.map((m) => [...AUTHORS[m.a], ...POSTS[m.p]]),
  ...(left ? loneAuthors.map((a) => [...AUTHORS[a], null, null]) : []),
  ...(right ? lonePosts.map((p) => [null, null, ...POSTS[p]]) : []),
];
