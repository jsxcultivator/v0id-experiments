// A small part of .gitignore: folders (dist/), one file (/.env) and names with a star (*.log).
// test.mjs puts the same files and rules in a real Git repository and compares the lists.
export const FILES = ['dist/app.css', 'dist/app.js', 'logs/access.log', 'src/index.js', 'src/search.js', '.env', '.env.example', 'npm-debug.log', 'package.json', 'README.md'];
export const START = ['node_modules/'];

const glob = (p) => new RegExp(`^${p.split('*').map(RegExp.escape).join('[^/]*')}$`);
export function matches(rule, path) {
  const parts = path.split('/');
  if (rule.endsWith('/')) return parts.slice(0, -1).includes(rule.slice(0, -1));
  if (rule.startsWith('/')) return path === rule.slice(1);
  return parts.some((part) => glob(rule).test(part));
}
export const ruleFor = (rules, path) => rules.find((r) => matches(r, path));
export const left = (rules) => FILES.filter((f) => !ruleFor(rules, f));

// The ways to ignore something, from one file to many.
export function scopes(path) {
  if (path.endsWith('/')) return [{ rule: path, text: `The ${path.slice(0, -1)} folder` }];
  const parts = path.split('/'), name = parts.at(-1), dot = name.lastIndexOf('.');
  return [
    { rule: `/${path}`, text: 'Only this file' },
    dot ? { rule: `*${name.slice(dot)}`, text: `Every ${name.slice(dot)} file` } : { rule: `${name}*`, text: `Every ${name} file` },
    ...(parts.length > 1 ? [{ rule: `${parts.at(-2)}/`, text: `The ${parts.at(-2)} folder` }] : []),
  ];
}
