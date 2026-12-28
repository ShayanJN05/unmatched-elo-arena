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


// Test 5: 3-player FFA ranked elimination order (equal ratings)
const ffa3 = Elo.calculateFFA([
  { rating: 1200, games: 15, placement: 1 },
  { rating: 1200, games: 15, placement: 2 },
  { rating: 1200, games: 15, placement: 3 }
]);
assert.strictEqual(ffa3.deltas[0], 14);
assert.strictEqual(ffa3.deltas[1], 0);
assert.strictEqual(ffa3.deltas[2], -14);

// Test 6: 4-player FFA winner-only ties (1st beats all, 3 others tie for 2nd)
const ffa4Tie = Elo.calculateFFA([
  { rating: 1200, games: 15, placement: 1 },
  { rating: 1200, games: 15, placement: 2 },
  { rating: 1200, games: 15, placement: 2 },
  { rating: 1200, games: 15, placement: 2 }
]);
assert.strictEqual(ffa4Tie.deltas[0], 14);
assert.ok(ffa4Tie.deltas[1] < 0 && ffa4Tie.deltas[1] === ffa4Tie.deltas[2] && ffa4Tie.deltas[2] === ffa4Tie.deltas[3]);

console.log('✅ All Elo (1v1, 2v2, FFA) tests passed!');

