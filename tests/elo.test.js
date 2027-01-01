const assert = require('assert');
const Elo = require('../docs/js/elo.js');

console.log('Running Unmatched Elo Engine unit tests...');

// 1. getKFactor boundary tests
assert.strictEqual(Elo.getKFactor(0), 40);
assert.strictEqual(Elo.getKFactor(9), 40);
assert.strictEqual(Elo.getKFactor(10), 28);
assert.strictEqual(Elo.getKFactor(29), 28);
assert.strictEqual(Elo.getKFactor(30), 20);
assert.strictEqual(Elo.getKFactor(100), 20);

// 2. 1v1 equal ratings
const t1 = Elo.calculate1v1(1200, 1200, 1, 15, 15);
assert.strictEqual(t1.expectedA, 50);
assert.strictEqual(t1.deltaA, 14);
assert.strictEqual(t1.deltaB, -14);
assert.strictEqual(t1.newRatingA, 1214);
assert.strictEqual(t1.newRatingB, 1186);

// 3. 1v1 upset win
const t2 = Elo.calculate1v1(1000, 1400, 1, 15, 15);
assert.ok(t2.deltaA > 20, 'Underdog win should grant > 20 Elo');
assert.strictEqual(t2.deltaA, -t2.deltaB);

// 4. Provisional vs veteran K-factor
const t3 = Elo.calculate1v1(1200, 1200, 1, 2, 35);
assert.strictEqual(t3.deltaA, 20);
assert.strictEqual(t3.deltaB, -10);

// 5. 2v2 Team Average Elo
const t4 = Elo.calculate2v2([1200, 1300], [1250, 1250], 1, [15, 15], [15, 15]);
assert.strictEqual(t4.expected1, 50);
assert.deepStrictEqual(t4.deltas1, [14, 14]);
assert.deepStrictEqual(t4.deltas2, [-14, -14]);

// 6. 3-player FFA ranked elimination order
const ffa3 = Elo.calculateFFA([
  { rating: 1200, games: 15, placement: 1 },
  { rating: 1200, games: 15, placement: 2 },
  { rating: 1200, games: 15, placement: 3 }
]);
assert.strictEqual(ffa3.deltas[0], 14);
assert.strictEqual(ffa3.deltas[1], 0);
assert.strictEqual(ffa3.deltas[2], -14);

// 7. 4-player FFA winner-only ties
const ffa4Tie = Elo.calculateFFA([
  { rating: 1200, games: 15, placement: 1 },
  { rating: 1200, games: 15, placement: 2 },
  { rating: 1200, games: 15, placement: 2 },
  { rating: 1200, games: 15, placement: 2 }
]);
assert.strictEqual(ffa4Tie.deltas[0], 14);
assert.ok(ffa4Tie.deltas[1] < 0 && ffa4Tie.deltas[1] === ffa4Tie.deltas[2] && ffa4Tie.deltas[2] === ffa4Tie.deltas[3]);

// 8. Invalid input validation tests
assert.throws(() => Elo.getKFactor(-1), RangeError);
assert.throws(() => Elo.getKFactor(NaN), TypeError);
assert.throws(() => Elo.expectedScore(NaN, 1200), TypeError);
assert.throws(() => Elo.calculate1v1(1200, 1200, 3), RangeError);
assert.throws(() => Elo.calculate2v2([1200], [1200, 1200], 1), RangeError);
assert.throws(() => Elo.calculate2v2([1200, NaN], [1200, 1200], 1), TypeError);
assert.throws(() => Elo.calculateFFA([{ rating: 1200, games: 5, placement: 1 }]), RangeError);
assert.throws(() => Elo.calculateFFA([{ rating: 1200, games: 5 }, { rating: 1200, games: 5, placement: 2 }]), TypeError);


// 9. Skill-Adjusted Fighter Elo: strong player beating weak player grants less fighter Elo
const strongPlayerWin = Elo.calculateFighterAdjusted1v1(1500, 1100, 1200, 1200, 1, 15, 15);
const equalPlayerWin = Elo.calculateFighterAdjusted1v1(1200, 1200, 1200, 1200, 1, 15, 15);
assert.ok(strongPlayerWin.deltaA < equalPlayerWin.deltaA, 'Strong player beating weak player should inflate fighter Elo less');
assert.ok(strongPlayerWin.deltaA > 0);


// 10. Fighter-Adjusted Player Elo: winning with a weaker fighter grants MORE player Elo than with a stronger fighter
const winWithWeakFighter = Elo.calculatePlayerAdjusted1v1(1200, 1200, 1000, 1400, 1, 15, 15);
const winWithStrongFighter = Elo.calculatePlayerAdjusted1v1(1200, 1200, 1400, 1000, 1, 15, 15);
assert.ok(winWithWeakFighter.deltaA > winWithStrongFighter.deltaA, 'Winning with weaker fighter should grant more player Elo');
assert.ok(winWithWeakFighter.expectedA < 50 && winWithStrongFighter.expectedA > 50);

const ffaAdj = Elo.calculatePlayerAdjustedFFA([
  { playerRating: 1200, fighterRating: 1000, playerGames: 15, placement: 1 },
  { playerRating: 1200, fighterRating: 1400, playerGames: 15, placement: 2 },
  { playerRating: 1200, fighterRating: 1200, playerGames: 15, placement: 3 }
]);
assert.ok(ffaAdj.deltas[0] > 14, 'Underdog fighter winning FFA should earn bonus player Elo');

// 11. Validation parity for calculateFighterAdjusted2v2 & calculateFighterAdjustedFFA
assert.throws(() => Elo.calculateFighterAdjusted2v2('bad', [1200, 1200], [1200, 1200], [1200, 1200], 1), RangeError);
assert.throws(() => Elo.calculateFighterAdjusted2v2([1200, 1200], [1200, 1200], [1200, 1200], [1200, 1200], 1, [10], [10, 10]), RangeError);
assert.throws(() => Elo.calculateFighterAdjusted2v2([1200, NaN], [1200, 1200], [1200, 1200], [1200, 1200], 1), TypeError);
assert.throws(() => Elo.calculateFighterAdjustedFFA([null, { playerRating: 1200, fighterRating: 1200, placement: 2 }]), TypeError);
assert.throws(() => Elo.calculateFighterAdjustedFFA([
  { playerRating: 1200, fighterRating: 1200, placement: 0 },
  { playerRating: 1200, fighterRating: 1200, placement: 2 }
]), RangeError);

console.log('✅ All Elo (1v1, 2v2, FFA, Fighter-Adjusted Player & Fighter, boundaries & validation) tests passed!');

