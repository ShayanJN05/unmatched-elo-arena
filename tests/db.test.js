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

  // 2. Strict validation on recordMatch rejects duplicate player & invalid winnerTeam
  const p1 = await DB.addPlayer('Alice', 'av_ciri');
  const p2 = await DB.addPlayer('Bob', 'av_geralt');

  let dupRejected = false;
  try {
    await DB.recordMatch({
      mode: '1v1',
      mapId: 'm_soho',
      winnerTeam: 1,
      team1: [{ playerId: p1.id, fighterId: 'f_achilles' }],
      team2: [{ playerId: p1.id, fighterId: 'f_geralt' }]
    });
  } catch (_) {
    dupRejected = true;
  }
  assert.strictEqual(dupRejected, true, 'recordMatch must reject duplicate player');

  let badWinnerRejected = false;
  try {
    await DB.recordMatch({
      mode: '1v1',
      mapId: 'm_soho',
      winnerTeam: 99,
      team1: [{ playerId: p1.id, fighterId: 'f_achilles' }],
      team2: [{ playerId: p2.id, fighterId: 'f_geralt' }]
    });
  } catch (_) {
    badWinnerRejected = true;
  }
  assert.strictEqual(badWinnerRejected, true, 'recordMatch must reject invalid winnerTeam');

  // 3. Record & edit match with updatedAt
  const sampleTiming = {
    totalMs: 1200000,
    timeLimitSec: 1500,
    timedOut: false,
    turns: 14,
    sides: [
      { team: 1, label: 'Alice', playerIds: [p1.id], totalMs: 650000, eliminated: false },
      { team: 2, label: 'Bob', playerIds: [p2.id], totalMs: 550000, eliminated: false }
    ]
  };
  const rec = await DB.recordMatch({
    mode: '1v1',
    mapId: 'm_soho',
    winnerTeam: 1,
    season: 'S1',
    timing: sampleTiming,
    team1: [{ playerId: p1.id, fighterId: 'f_achilles' }],
    team2: [{ playerId: p2.id, fighterId: 'f_geralt' }],
    notes: 'First game'
  });
  assert.strictEqual(rec.match.timing.totalMs, 1200000);

  let players = await DB.getAll('players');
  assert.ok(players.find((p) => p.id === p1.id).elo1v1 > 1200);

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

  // 4. Safe importAll rejects corrupted winnerTeam without touching DB
  const backupBefore = await DB.exportAll();
  const corrupted = JSON.parse(JSON.stringify(backupBefore));
  corrupted.matches[0].winnerTeam = 99;

  let threw = false;
  try {
    await DB.importAll(corrupted);
  } catch (_) {
    threw = true;
  }
  assert.strictEqual(threw, true, 'importAll must reject corrupted winnerTeam');

  const afterFailedImport = await DB.exportAll();
  assert.strictEqual(afterFailedImport.matches.length, 1);
  assert.strictEqual(afterFailedImport.matches[0].winnerTeam, 2);

  // 5. Merge with entity mapping (same player name created on another phone with different ID)
  //    AND newer edit + soft-delete tombstone propagation!
  const incoming = JSON.parse(JSON.stringify(backupBefore));
  const remoteAliceId = 'p_remote_alice_999';
  incoming.players.push({ ...p1, id: remoteAliceId, name: 'Alice' });
  const extraMatchId = 'match_remote_999';
  const now = Date.now() + 10000;
  incoming.matches.push({
    id: extraMatchId,
    mode: '1v1',
    mapId: 'm_soho',
    winnerTeam: 1,
    season: 'S2',
    timestamp: now,
    updatedAt: now,
    deletedAt: null,
    notes: 'From friend phone'
  });
  incoming.participants.push(
    { id: 'pt_r1', matchId: extraMatchId, playerId: remoteAliceId, fighterId: 'f_ciri', team: 1, isWinner: true },
    { id: 'pt_r2', matchId: extraMatchId, playerId: p2.id, fighterId: 'f_geralt', team: 2, isWinner: false }
  );

  // Inspect merge should detect remoteAliceId and suggest linking to local p1.id
  const inspection = await DB.inspectMerge(incoming);
  assert.strictEqual(inspection.unmatchedPlayers.length, 1);
  assert.strictEqual(inspection.unmatchedPlayers[0].suggestedTargetId, p1.id);

  // Apply merge with mapping: remoteAliceId -> p1.id
  const mergeRes = await DB.mergeImport(incoming, { players: { [remoteAliceId]: p1.id } });
  assert.strictEqual(mergeRes.addedMatches, 1);
  const afterMerge = await DB.exportAll();
  assert.strictEqual(afterMerge.players.length, 2, 'Mapped player must NOT create duplicate');
  assert.strictEqual(afterMerge.matches.filter((m) => !m.deletedAt).length, 2);

  // 6. Edit sync via updatedAt in merge
  const editIncoming = JSON.parse(JSON.stringify(afterMerge));
  const targetM = editIncoming.matches.find((m) => m.id === extraMatchId);
  targetM.winnerTeam = 2;
  targetM.updatedAt = targetM.updatedAt + 5000;
  const editMergeRes = await DB.mergeImport(editIncoming);
  assert.strictEqual(editMergeRes.updatedMatches, 1);

  // 7. Soft-delete tombstone propagates via merge and does not resurrect
  const delIncoming = JSON.parse(JSON.stringify(await DB.exportAll()));
  const delTarget = delIncoming.matches.find((m) => m.id === extraMatchId);
  delTarget.deletedAt = delTarget.updatedAt + 5000;
  delTarget.updatedAt = delTarget.deletedAt;
  const delMergeRes = await DB.mergeImport(delIncoming);
  assert.strictEqual(delMergeRes.deletedMatches, 1);

  const afterDelMerge = await DB.exportAll();
  assert.strictEqual(afterDelMerge.matches.filter((m) => !m.deletedAt).length, 1);

  // Re-merging older backup (where extraMatchId was not deleted) must NOT resurrect it!
  const resurrectRes = await DB.mergeImport(editIncoming);
  assert.strictEqual(resurrectRes.addedMatches, 0);
  assert.strictEqual(resurrectRes.updatedMatches, 0);
  assert.strictEqual((await DB.exportAll()).matches.filter((m) => !m.deletedAt).length, 1);

  // 7b. Record & delete a 1v1 draw (winnerTeam = 0)
  const drawRec = await DB.recordMatch({
    mode: '1v1',
    mapId: 'm_soho',
    winnerTeam: 0,
    season: 'S1',
    team1: [{ playerId: p1.id, fighterId: 'f_achilles' }],
    team2: [{ playerId: p2.id, fighterId: 'f_geralt' }],
    notes: 'Draw game'
  });
  assert.strictEqual(drawRec.match.winnerTeam, 0);
  assert.strictEqual(drawRec.participants.every((pt) => pt.isWinner === false), true);
  await DB.deleteMatch(drawRec.match.id);

  // 8. Delete remaining match restores base Elo
  await DB.deleteMatch(rec.match.id);
  const resetPlayers = await DB.getAll('players');
  assert.strictEqual(resetPlayers.find((p) => p.id === p1.id).elo1v1, 1200);

  DB.closeConnection();
  console.log('✅ All IndexedDB (db.js) unit tests passed!');
})().catch((err) => {
  console.error('❌ db.test.js failed:', err);
  process.exit(1);
});
