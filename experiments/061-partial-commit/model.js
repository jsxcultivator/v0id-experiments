import { commitHash } from './git.js';

// One file with four separate changes in it. ' ' was already there, '-' and '+' belong to the change named after them.
export const LINES = [
  [' ', "import { get } from './io.js'"], ['+', "import { wait } from './wait.js'", 'import'], [' ', ''],
  ['-', 'const TRIES = 3', 'tries'], ['+', 'const TRIES = 5', 'tries'], [' ', ''],
  [' ', 'export async function load(url) {'], [' ', '  for (let i = 0; i < TRIES; i++) {'], [' ', '    const res = await get(url)'],
  ['+', '    console.log(url, res.status)', 'log'], [' ', '    if (res.ok) return res'], ['+', '    await wait(500 * 2 ** i)', 'wait'], [' ', '  }'], [' ', '}'],
];
export const CHANGES = ['import', 'tries', 'log', 'wait'];
export const MESSAGE = 'Retry with backoff';
const OTHER = { 'io.js': 'export const get = (url) => fetch(url)\n', 'wait.js': 'export const wait = (ms) => new Promise((done) => setTimeout(done, ms))\n' };
// The file as it would be committed with only these changes in it.
export const build = (picked) => LINES.filter(([kind, , id]) => kind === ' ' || (kind === '+') === picked.includes(id)).map((l) => `${l[1]}\n`).join('');
export const files = (picked) => ({ ...OTHER, 'load.js': build(picked) });
// Using a function without importing it is the one way these four changes can break each other.
export const check = (picked) => (picked.includes('wait') && !picked.includes('import') ? 'wait is not defined' : null);
const DAY = Date.UTC(2026, 11, 30, 9) / 1000;
export const BASE = { files: files([]), message: 'Load with retries', authored: DAY, committed: DAY, parent: null }, baseHash = commitHash(BASE);
export const COMMITTED = DAY + 5400;
export const hashOf = (picked) => commitHash({ files: files(picked), parent: baseHash, message: MESSAGE, authored: COMMITTED, committed: COMMITTED });
export const size = (picked) => LINES.reduce((n, [kind, , id]) => { if (kind !== ' ' && picked.includes(id)) n[+(kind === '-')]++; return n; }, [0, 0]);
