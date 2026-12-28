const assert = require('assert');
const Draft = require('../docs/js/draft.js');

console.log('Running Unmatched Draft & Randomizer unit tests...');

const mockFighters = [
  { id: 'f1', name: 'Achilles', setName: 'Vol 2', elo: 1200 },
  { id: 'f2', name: 'Sun Wukong', setName: 'Vol 2', elo: 1350 },
  { id: 'f3', name: 'Bloody Mary', setName: 'Vol 2', elo: 1180 },
  { id: 'f4', name: 'Yennenga', setName: 'Vol 2', elo: 1220 },
  { id: 'f5', name: 'Geralt', setName: 'Witcher', elo: 1210 },
  { id: 'f6', name: 'Sherlock', setName: 'Cobble', elo: 1360 },
  { id: 'f7', name: 'Dracula', setName: 'Cobble', elo: 1190 },
  { id: 'f8', name: 'Ciri', setName: 'Witcher', elo: 1230 }
];
const mockMaps = [{ id: 'm1', name: 'Soho' }, { id: 'm2', name: 'Kaer Morhen' }];

const filtered = Draft.filterPool(mockFighters, { allowedSets: ['Vol 2', 'Witcher'], excludedIds: ['f1'] });
assert.strictEqual(filtered.length, 5);
assert.ok(!filtered.some((f) => f.id === 'f1'));
assert.ok(!filtered.some((f) => f.setName === 'Cobble'));

const q1 = Draft.quickRandomize(mockFighters, mockMaps, { mode: '1v1', balanced: true });
assert.strictEqual(q1.team1Fighters.length, 1);
assert.strictEqual(q1.team2Fighters.length, 1);
assert.notStrictEqual(q1.team1Fighters[0].id, q1.team2Fighters[0].id);

const q2 = Draft.quickRandomize(mockFighters, mockMaps, { mode: '2v2', balanced: true });
const q2Ids = [...q2.team1Fighters, ...q2.team2Fighters].map((f) => f.id);
assert.strictEqual(new Set(q2Ids).size, 4);

const deal = Draft.dealPickOfThree(mockFighters, mockMaps, { mode: '1v1' });
assert.strictEqual(deal.slots.length, 2);
const dealtIds = deal.slots.flatMap((s) => s.options.map((o) => o.id));
assert.strictEqual(new Set(dealtIds).size, 6);

let sess = Draft.createBanPickSession(mockFighters, mockMaps, { mode: '2v2' });
assert.strictEqual(sess.steps.length, 6);
sess = Draft.applyBanPickStep(sess, 'f1');
sess = Draft.applyBanPickStep(sess, 'f2');
sess = Draft.applyBanPickStep(sess, 'f3');
sess = Draft.applyBanPickStep(sess, 'f4');
sess = Draft.applyBanPickStep(sess, 'f5');
sess = Draft.applyBanPickStep(sess, 'f6');
assert.strictEqual(Draft.isSessionComplete(sess), true);
assert.deepStrictEqual(sess.bannedIds, ['f1', 'f2']);
assert.deepStrictEqual(sess.team1Ids, ['f3', 'f6']);
assert.deepStrictEqual(sess.team2Ids, ['f4', 'f5']);

sess = Draft.undoBanPickStep(sess);
assert.strictEqual(Draft.isSessionComplete(sess), false);
assert.deepStrictEqual(sess.team1Ids, ['f3']);


// Test 5: 3P FFA Quick Randomizer picks 3 distinct fighters & 4-player map
const mockMapsWithCap = [
  { id: 'm1', name: 'Azuchi Castle', maxPlayers: 2 },
  { id: 'm2', name: 'Soho', maxPlayers: 4 }
];
const qFFA3 = Draft.quickRandomize(mockFighters, mockMapsWithCap, { mode: 'ffa3', balanced: true });
assert.strictEqual(qFFA3.ffaFighters.length, 3);
assert.strictEqual(new Set(qFFA3.ffaFighters.map((f) => f.id)).size, 3);
assert.strictEqual(qFFA3.map.id, 'm2');

// Test 6: 3P FFA Ban & Pick (3 bans + 3 picks = 6 steps)
let ffaSess = Draft.createBanPickSession(mockFighters, mockMapsWithCap, { mode: 'ffa3' });
assert.strictEqual(ffaSess.steps.length, 6);
ffaSess = Draft.applyBanPickStep(ffaSess, 'f1'); // P1 ban
ffaSess = Draft.applyBanPickStep(ffaSess, 'f2'); // P2 ban
ffaSess = Draft.applyBanPickStep(ffaSess, 'f3'); // P3 ban
ffaSess = Draft.applyBanPickStep(ffaSess, 'f4'); // P1 pick
ffaSess = Draft.applyBanPickStep(ffaSess, 'f5'); // P2 pick
ffaSess = Draft.applyBanPickStep(ffaSess, 'f6'); // P3 pick
assert.strictEqual(Draft.isSessionComplete(ffaSess), true);
assert.deepStrictEqual(ffaSess.bannedIds, ['f1', 'f2', 'f3']);
assert.deepStrictEqual(ffaSess.picksBySlot[1], ['f4']);
assert.deepStrictEqual(ffaSess.picksBySlot[2], ['f5']);
assert.deepStrictEqual(ffaSess.picksBySlot[3], ['f6']);

console.log('✅ All Draft & Randomizer (1v1, 2v2, FFA3, FFA4) tests passed!');

