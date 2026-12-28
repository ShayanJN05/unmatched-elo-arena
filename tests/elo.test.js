const assert = require('assert');
const Elo = require('../docs/js/elo.js');

console.log('Running Unmatched Elo Engine unit tests...');

const t1 = Elo.calculate1v1(1200, 1200, 1, 15, 15);
assert.strictEqual(t1.expectedA, 50);
assert.strictEqual(t1.deltaA, 14);
assert.strictEqual(t1.deltaB, -14);
assert.strictEqual(t1.newRatingA, 1214);
assert.strictEqual(t1.newRatingB, 1186);

const t2 = Elo.calculate1v1(1000, 1400, 1, 15, 15);
assert.ok(t2.deltaA > 20, 'Underdog win should grant > 20 Elo');
assert.strictEqual(t2.deltaA, -t2.deltaB);

const t3 = Elo.calculate1v1(1200, 1200, 1, 2, 35);
assert.strictEqual(t3.deltaA, 20);
assert.strictEqual(t3.deltaB, -10);

const t4 = Elo.calculate2v2([1200, 1300], [1250, 1250], 1, [15, 15], [15, 15]);
assert.strictEqual(t4.expected1, 50);
assert.deepStrictEqual(t4.deltas1, [14, 14]);
assert.deepStrictEqual(t4.deltas2, [-14, -14]);

console.log('✅ All Elo tests passed!');
