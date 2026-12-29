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
  { id: 'f8', name: 'Ciri', setName: 'Witcher', elo: 1230 },
  { id: 'f9', name: 'Oda Nobunaga', setName: 'Suns', elo: 1240 },
  { id: 'f10', name: 'Tomoe Gozen', setName: 'Suns', elo: 1170 }
];
const mockMaps = [
  { id: 'm1', name: 'Azuchi Castle', setName: 'Suns', maxPlayers: 2 },
  { id: 'm2', name: 'Soho', setName: 'Cobble', maxPlayers: 4 },
  { id: 'm3', name: 'Kaer Morhen', setName: 'Witcher', maxPlayers: 4 },
  { id: 'm4', name: 'Hanging Gardens', setName: 'Vol 2', maxPlayers: 4 }
];

// Test 1: Set filter & anti-repeat
const filtered = Draft.filterPool(mockFighters, { allowedSets: ['Vol 2', 'Witcher'], excludedIds: ['f1'] });
assert.strictEqual(filtered.length, 5);
assert.ok(!filtered.some((f) => f.id === 'f1'));
assert.ok(!filtered.some((f) => f.setName === 'Cobble'));

// Test 2: Quick Randomizer 1v1 & 2v2 distinct fighters
const q1 = Draft.quickRandomize(mockFighters, mockMaps, { mode: '1v1', balanced: true });
assert.strictEqual(q1.team1Fighters.length, 1);
assert.strictEqual(q1.team2Fighters.length, 1);
assert.notStrictEqual(q1.team1Fighters[0].id, q1.team2Fighters[0].id);

const q2 = Draft.quickRandomize(mockFighters, mockMaps, { mode: '2v2', balanced: true });
const q2Ids = [...q2.team1Fighters, ...q2.team2Fighters].map((f) => f.id);
assert.strictEqual(new Set(q2Ids).size, 4);

// Test 3: Pick 1 of 3 non-overlapping deals
const deal = Draft.dealPickOfThree(mockFighters, mockMaps, { mode: '1v1' });
assert.strictEqual(deal.slots.length, 2);
const dealtIds = deal.slots.flatMap((s) => s.options.map((o) => o.id));
assert.strictEqual(new Set(dealtIds).size, 6);

// Test 4: Limited Pool Tournament 1v1 (6 fighters + 3 maps -> 2 fighter bans, 2 picks, 2 map bans)
let t1v1 = Draft.createBanPickSession(mockFighters, mockMaps, { mode: '1v1', poolSize: 6, includeMapDraft: true });
assert.strictEqual(t1v1.pool.length, 6);
assert.strictEqual(t1v1.mapPool.length, 3);
assert.strictEqual(t1v1.steps.length, 6);
assert.strictEqual(t1v1.map, null);

t1v1 = Draft.applyBanPickStep(t1v1, t1v1.pool[0].id); // T1 ban
t1v1 = Draft.applyBanPickStep(t1v1, t1v1.pool[1].id); // T2 ban
t1v1 = Draft.applyBanPickStep(t1v1, t1v1.pool[2].id); // T1 pick
t1v1 = Draft.applyBanPickStep(t1v1, t1v1.pool[3].id); // T2 pick
t1v1 = Draft.applyBanPickStep(t1v1, t1v1.mapPool[0].id); // T1 map ban
assert.strictEqual(t1v1.map, null);
t1v1 = Draft.applyBanPickStep(t1v1, t1v1.mapPool[1].id); // T2 map ban -> last map auto-selected
assert.strictEqual(Draft.isSessionComplete(t1v1), true);
assert.strictEqual(t1v1.map.id, t1v1.mapPool[2].id);

// Undo map ban restores map to null and re-opens session
t1v1 = Draft.undoBanPickStep(t1v1);
assert.strictEqual(Draft.isSessionComplete(t1v1), false);
assert.strictEqual(t1v1.map, null);
assert.strictEqual(t1v1.bannedMapIds.length, 1);

// Test 5: Limited Pool 2v2 Snake Draft (8 fighters + 3 4-player maps, excludes 2P-only Azuchi Castle)
let sess = Draft.createBanPickSession(mockFighters, mockMaps, { mode: '2v2', poolSize: 8, includeMapDraft: true });
assert.strictEqual(sess.pool.length, 8);
assert.strictEqual(sess.mapPool.length, 3);
assert.ok(!sess.mapPool.some((m) => m.id === 'm1'), '2v2 map pool must exclude 2P-only maps');
assert.strictEqual(sess.steps.length, 8);

sess = Draft.applyBanPickStep(sess, sess.pool[0].id); // T1 ban
sess = Draft.applyBanPickStep(sess, sess.pool[1].id); // T2 ban
sess = Draft.applyBanPickStep(sess, sess.pool[2].id); // T1 pick
sess = Draft.applyBanPickStep(sess, sess.pool[3].id); // T2 pick
sess = Draft.applyBanPickStep(sess, sess.pool[4].id); // T2 pick (snake)
sess = Draft.applyBanPickStep(sess, sess.pool[5].id); // T1 pick
sess = Draft.applyBanPickStep(sess, sess.mapPool[0].id); // T1 map ban
sess = Draft.applyBanPickStep(sess, sess.mapPool[1].id); // T2 map ban
assert.strictEqual(Draft.isSessionComplete(sess), true);
assert.deepStrictEqual(sess.team1Ids, [sess.pool[2].id, sess.pool[5].id]);
assert.deepStrictEqual(sess.team2Ids, [sess.pool[3].id, sess.pool[4].id]);
assert.strictEqual(sess.map.id, sess.mapPool[2].id);

// Test 6: 3P FFA Quick Randomizer picks 3 distinct fighters & 4-player map
const qFFA3 = Draft.quickRandomize(mockFighters, mockMaps, { mode: 'ffa3', balanced: true });
assert.strictEqual(qFFA3.ffaFighters.length, 3);
assert.strictEqual(new Set(qFFA3.ffaFighters.map((f) => f.id)).size, 3);
assert.notStrictEqual(qFFA3.map.id, 'm1');

// Test 7: 3P FFA Limited Pool Ban & Pick without map draft
let ffaSess = Draft.createBanPickSession(mockFighters, mockMaps, { mode: 'ffa3', poolSize: 6, includeMapDraft: false });
assert.strictEqual(ffaSess.pool.length, 6);
assert.strictEqual(ffaSess.steps.length, 6);
assert.ok(ffaSess.map !== null);

console.log('✅ All Draft & Randomizer (Quick, Pick3, Tournament Limited Pool + Map Draft) tests passed!');
