import { commitHash } from './git.js';

// Five small commits on a branch. Each edit says what the file held before and after, so a replay knows when it can't apply.
const DAY = Date.UTC(2026, 11, 30, 9) / 1000, INPUT = 'export const input = { type: "search", placeholder: "Serach" };\n';
export const MAIN = { files: { 'index.html': '<!doctype html>\n<title>Docs</title>\n' }, message: 'Add docs page', authored: DAY - 86400, committed: DAY - 86400, parent: null };
export const mainHash = commitHash(MAIN);
const COMMITS = [
  ['Add search input', 'search.js', null, INPUT],
  ['Fetch results as you type', 'api.js', null, 'export const find = (q) => fetch(`/search?q=${encodeURIComponent(q)}`);\n'],
  ['Fix placeholder typo', 'search.js', INPUT, INPUT.replace('Serach', 'Search')],
  ['Log every response', 'debug.js', null, 'export const log = (res) => console.log(res.status, res.url);\n'],
  ['Show recent searches', 'recent.js', null, 'export const recent = () => JSON.parse(localStorage.recent ?? "[]");\n'],
];
export const REBASED = DAY + 86400; // when the first rebase runs

// Applies edits in order. Returns the files, or the first edit that doesn't fit.
export function apply(files, units) {
  const now = { ...files };
  for (const u of units) for (const [file, from, to] of u.edits) { if ((now[file] ?? null) !== from) return { conflict: { unit: u, file, missing: !(file in now) } }; now[file] = to; }
  return { files: now };
}
// A plan is a list of groups. The first commit in a group keeps its message and author, the rest fold into it, like `fixup`.
export function check(plan) { return apply(MAIN.files, plan.flat()).conflict ?? null; }
export function replay(plan, before, when) {
  let files = MAIN.files, parent = mainHash, same = true;
  return plan.map((group, i) => {
    files = apply(files, group).files; same = same && group.length === 1 && before[i] === group[0];
    const [first] = group, unit = same ? first : { ...first, edits: group.flatMap((u) => u.edits), hash: commitHash({ files, parent, message: first.message, authored: first.authored, committed: when }) };
    parent = unit.hash; return unit;
  });
}
export const START = (() => {
  let files = MAIN.files, parent = mainHash;
  return COMMITS.map(([message, file, from, to], i) => { const edits = [[file, from, to]], authored = DAY + i * 2400; files = apply(files, [{ edits }]).files; parent = commitHash({ files, parent, message, authored, committed: authored }); return { id: i + 1, message, edits, authored, hash: parent }; });
})();
