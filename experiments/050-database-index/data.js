// Read from a real SQLite database: 24,000 sample orders, 4 KB pages, with and without an index on email.
// Page numbers come from its dbstat table. Without the index the plan is SCAN orders, with it SEARCH orders USING INDEX.
export const TABLE = 710, LEAVES = 165, SPLIT = 127;
export const PEOPLE = [
 {
  "name": "ada",
  "rows": 5,
  "mid": [ 0 ],
  "leaf": [ 7 ],
  "inner": [ 0, 510, 511 ],
  "found": [ 184, 346, 558, 601, 702 ]
 },
 {
  "name": "linus",
  "rows": 1,
  "mid": [ 1 ],
  "leaf": [ 138 ],
  "inner": [ 0, 510 ],
  "found": [ 144 ]
 },
 {
  "name": "grace",
  "rows": 2,
  "mid": [ 0 ],
  "leaf": [ 90 ],
  "inner": [ 0, 511 ],
  "found": [ 362, 640 ]
 },
 {
  "name": "tim",
  "rows": 6,
  "mid": [ 1 ],
  "leaf": [ 164 ],
  "inner": [ 0, 510, 511 ],
  "found": [ 132, 156, 272, 358, 439, 629 ]
 }
];
