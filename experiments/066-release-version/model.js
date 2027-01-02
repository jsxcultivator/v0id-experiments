// Semantic Versioning (semver.org): the biggest kind of change decides which number goes up, and the numbers after it go back to 0.
// test.mjs compares both functions with npm's own `semver` package.
export const KINDS = ['major', 'minor', 'patch'];
export const CURRENT = [4, 2, 1];
export const CHANGES = [
  { id: 'week', title: 'Add a week view', pr: 812, note: 'view="week"' },
  { id: 'keys', title: 'Move between days with arrows', pr: 806, note: 'onKeyDown' },
  { id: 'focus', title: 'Return focus after closing', pr: 815, note: 'popover.js' },
  { id: 'rename', title: 'Rename the select callback', pr: 809, note: 'onPick → onSelect' },
  { id: 'leap', title: 'Show 29 February', pr: 803, note: 'dates.js' },
];
export const START = { major: [], minor: ['week', 'keys'], patch: ['focus', 'rename', 'leap'] };

export const deciding = (plan) => KINDS.findIndex((k) => plan[k].length);
export function next(version, plan) {
  const at = deciding(plan);
  return at < 0 ? version : version.map((n, i) => (i < at ? n : i === at ? n + 1 : 0));
}
// Does a project that asks for ^version pick up the new one? Only while the major number stays the same.
export const reaches = (version, to) => to[0] === version[0];
