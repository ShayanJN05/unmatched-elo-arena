require('fake-indexeddb/auto');
const assert = require('assert');
const DB = require('../docs/js/db.js');

globalThis.SEED_DATA = {
  fighters: [
    { id: 'f_achilles', name: 'Achilles', setName: 'Vol 2', role: 'Melee' },
    { id: 'f_geralt', name: 'Geralt', setName: 'Witcher', role: 'Melee' }
  ],
  maps: [
    { id: 'm_soho', name: 'Soho', setName: 'Cobble & Fog', maxPlayers: 4 }
  ]
};

(async () => {
  console.log('Running Unmatched IndexedDB (db.js) unit tests...');

  // 1. Seed upsert adds missing fighters without wiping existing ones
  await DB.resetAll();
  const fBefore = await DB.getAll('fighters');
  assert.strictEqual(fBefore.length, 2);

  globalThis.SEED_DATA.fighters.push({ id: 'f_ciri', name: 'Ciri', setName: 'Witcher', role: 'Melee' });
  await DB.initSeedIfNeeded();
  const fAfter = await DB.getAll('fighters');
  assert.strictEqual(fAfter.length, 3);
  assert.ok(fAfter.some((f) => f.id === 'f_ciri'));

  // 2. Record, edit, and delete match with recalculation
  const p1 = await DB.addPlayer('Alice', 'av_ciri');
  const p2 = await DB.addPlayer('Bob', 'av_geralt');
  const rec = await DB.recordMatch({
    mode: '1v1',
    mapId: 'm_soho',
    winnerTeam: 1,
    season: 'S1',
    team1: [{ playerId: p1.id, fighterId: 'f_achilles' }],
    team2: [{ playerId: p2.id, fighterId: 'f_geralt' }],
    notes: 'First game'
  });

  let players = await DB.getAll('players');
  assert.ok(players.find((p) => p.id === p1.id).elo1v1 > 1200);

  // Edit match winner from Team 1 -> Team 2
  await DB.updateMatch(rec.match.id, {
    mode: '1v1',
    mapId: 'm_soho',
    winnerTeam: 2,
    season: 'S1',
    team1: [{ playerId: p1.id, fighterId: 'f_achilles' }],
    team2: [{ playerId: p2.id, fighterId: 'f_geralt' }],
    notes: 'Corrected winner'
  });
  players = await DB.getAll('players');
  assert.ok(players.find((p) => p.id === p2.id).elo1v1 > 1200);
  assert.ok(players.find((p) => p.id === p1.id).elo1v1 < 1200);

  // 3. Safe importAll: corrupted match (winnerTeam: 99) MUST reject and preserve existing DB!
  const backupBefore = await DB.exportAll();
  const corrupted = JSON.parse(JSON.stringify(backupBefore));
  corrupted.matches[0].winnerTeam = 99;

  let threw = false;
  try {
    await DB.importAll(corrupted);
  } catch (err) {
    threw = true;
  }
  assert.strictEqual(threw, true, 'importAll must reject corrupted winnerTeam');

  const afterFailedImport = await DB.exportAll();
  assert.strictEqual(afterFailedImport.matches.length, 1);
  assert.strictEqual(afterFailedImport.matches[0].winnerTeam, 2, 'Existing data must remain intact after failed import');

  // 4. Merge two backups without duplicating existing matches
  const incoming = JSON.parse(JSON.stringify(backupBefore));
  const extraMatchId = 'match_remote_999';
  incoming.matches.push({
    id: extraMatchId,
    mode: '1v1',
    mapId: 'm_soho',
    winnerTeam: 1,
    season: 'S2',
    timestamp: Date.now() + 5000,
    notes: 'From friend phone'
  });
  incoming.participants.push(
    { id: 'pt_r1', matchId: extraMatchId, playerId: p1.id, fighterId: 'f_ciri', team: 1, isWinner: true },
    { id: 'pt_r2', matchId: extraMatchId, playerId: p2.id, fighterId: 'f_geralt', team: 2, isWinner: false }
  );

  const mergeRes = await DB.mergeImport(incoming);
  assert.strictEqual(mergeRes.addedMatches, 1);
  const afterMerge = await DB.exportAll();
  assert.strictEqual(afterMerge.matches.length, 2);

  // 5. Season standings filter
  const s2Standings = await DB.computeSeasonStandings('S2');
  assert.strictEqual(s2Standings.players.find((p) => p.id === p1.id).games1v1, 1);

  // 6. Demo mode uses isolated DB and does not touch real DB
  await DB.enterDemoMode();
  assert.strictEqual(DB.isDemoMode(), true);
  const demoMatches = await DB.getAll('matches');
  assert.ok(demoMatches.length >= 7);

  DB.exitDemoMode();
  assert.strictEqual(DB.isDemoMode(), false);
  const realMatches = await DB.getAll('matches');
  assert.strictEqual(realMatches.length, 2, 'Real DB must be completely untouched by Demo Mode');

  // 7. Delete match restores base Elo
  for (const m of realMatches) {
    await DB.deleteMatch(m.id);
  }
  const resetPlayers = await DB.getAll('players');
  assert.strictEqual(resetPlayers.find((p) => p.id === p1.id).elo1v1, 1200);

  DB.closeConnection();
  console.log('✅ All IndexedDB (db.js) unit tests passed!');
})().catch((err) => {
  console.error('❌ db.test.js failed:', err);
  process.exit(1);
});
