(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const EloEngine = require('./elo.js');
    module.exports = factory(EloEngine, root.SEED_DATA || null, root.UnmatchedI18n || null);
  } else {
    root.UnmatchedDB = factory(root.EloEngine, root.SEED_DATA, root.UnmatchedI18n);
  }
}(typeof self !== 'undefined' ? self : globalThis, function (EloEngine, SeedData, I18n) {
  const REAL_DB_NAME = 'UnmatchedEloDB';
  const DEMO_DB_NAME = 'UnmatchedEloDB_Demo';
  const DB_VERSION = 1;
  const STORES = ['players', 'fighters', 'maps', 'matches', 'participants'];
  const VALID_MODES = new Set(['1v1', '2v2', 'ffa3', 'ffa4']);

  let activeDbName = REAL_DB_NAME;
  let db = null;

  function msg(key, fallback) {
    const i18n = I18n || (typeof globalThis !== 'undefined' && globalThis.UnmatchedI18n);
    return i18n && typeof i18n.t === 'function' ? i18n.t(key) : fallback;
  }

  function getSeed() {
    return SeedData || (typeof globalThis !== 'undefined' && globalThis.SEED_DATA) || { fighters: [], maps: [] };
  }

  function isDemoMode() {
    return activeDbName === DEMO_DB_NAME;
  }

  function closeConnection() {
    if (db) {
      db.close();
      db = null;
    }
  }

  function setDemoMode(enabled) {
    const target = enabled ? DEMO_DB_NAME : REAL_DB_NAME;
    if (activeDbName !== target) {
      closeConnection();
      activeDbName = target;
    }
    return isDemoMode();
  }

  function open() {
    return new Promise((resolve, reject) => {
      if (db) return resolve(db);
      const req = indexedDB.open(activeDbName, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const database = e.target.result;
        if (!database.objectStoreNames.contains('players')) {
          database.createObjectStore('players', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('fighters')) {
          database.createObjectStore('fighters', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('maps')) {
          database.createObjectStore('maps', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('matches')) {
          const store = database.createObjectStore('matches', { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }
        if (!database.objectStoreNames.contains('participants')) {
          const store = database.createObjectStore('participants', { keyPath: 'id' });
          store.createIndex('matchId', 'matchId', { unique: false });
          store.createIndex('playerId', 'playerId', { unique: false });
          store.createIndex('fighterId', 'fighterId', { unique: false });
        }
      };
      req.onsuccess = (e) => {
        db = e.target.result;
        resolve(db);
      };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  function uid(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  async function getAll(storeName) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function put(storeName, item) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve(item);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function remove(storeName, id) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Smart Seed Upsert: adds any missing default fighters/maps by ID
   * so existing users receive new fighters/maps without losing stats.
   */
  async function initSeedIfNeeded() {
    const seed = getSeed();
    const [existingFighters, existingMaps] = await Promise.all([
      getAll('fighters'),
      getAll('maps')
    ]);
    const fighterIds = new Set(existingFighters.map((f) => f.id));
    const mapIds = new Set(existingMaps.map((m) => m.id));

    const missingFighters = (seed.fighters || []).filter((f) => !fighterIds.has(f.id));
    const missingMaps = (seed.maps || []).filter((m) => !mapIds.has(m.id));

    if (missingFighters.length === 0 && missingMaps.length === 0) return;

    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(['fighters', 'maps'], 'readwrite');
      missingFighters.forEach((f) => {
        tx.objectStore('fighters').put({
          ...f,
          elo: EloEngine.BASE_ELO,
          games: 0,
          wins: 0
        });
      });
      missingMaps.forEach((m) => {
        tx.objectStore('maps').put({ ...m, games: 0 });
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function addPlayer(name, avatarId = 'av_crown') {
    const clean = String(name || '').trim();
    if (!clean) throw new Error(msg('errEmptyPlayer', 'Player name cannot be empty.'));
    const player = {
      id: uid('p'),
      name: clean,
      avatarId: avatarId || 'av_crown',
      elo1v1: EloEngine.BASE_ELO,
      elo2v2: EloEngine.BASE_ELO,
      games1v1: 0,
      wins1v1: 0,
      games2v2: 0,
      wins2v2: 0,
      eloFFA: EloEngine.BASE_ELO,
      gamesFFA: 0,
      winsFFA: 0,
      createdAt: Date.now()
    };
    return put('players', player);
  }

  async function updatePlayer(playerId, { name, avatarId } = {}) {
    const players = await getAll('players');
    const target = players.find((p) => p.id === playerId);
    if (!target) throw new Error(msg('errPlayerNotFound', 'Player not found.'));
    if (name !== undefined) {
      const clean = String(name).trim();
      if (!clean) throw new Error(msg('errEmptyPlayer', 'Player name cannot be empty.'));
      target.name = clean;
    }
    if (avatarId !== undefined) {
      target.avatarId = avatarId;
    }
    return put('players', target);
  }

  async function updatePlayerAvatar(playerId, avatarId) {
    return updatePlayer(playerId, { avatarId });
  }

  async function addFighter(name, setName, role = 'Melee') {
    const clean = String(name || '').trim();
    if (!clean) throw new Error(msg('errEmptyFighter', 'Fighter name cannot be empty.'));
    const fighter = {
      id: uid('f'),
      name: clean,
      setName: String(setName || '').trim() || 'Custom',
      role: role === 'Ranged' ? 'Ranged' : 'Melee',
      elo: EloEngine.BASE_ELO,
      games: 0,
      wins: 0
    };
    return put('fighters', fighter);
  }

  async function updateFighter(fighterId, { name, setName, role } = {}) {
    const fighters = await getAll('fighters');
    const target = fighters.find((f) => f.id === fighterId);
    if (!target) throw new Error(msg('errFighterNotFound', 'Fighter not found.'));
    if (name !== undefined) {
      const clean = String(name).trim();
      if (!clean) throw new Error(msg('errEmptyFighter', 'Fighter name cannot be empty.'));
      target.name = clean;
    }
    if (setName !== undefined) {
      target.setName = String(setName).trim() || 'Custom';
    }
    if (role === 'Melee' || role === 'Ranged') {
      target.role = role;
    }
    return put('fighters', target);
  }

  async function addMap(name, setName, maxPlayers = 4) {
    const clean = String(name || '').trim();
    if (!clean) throw new Error(msg('errEmptyMap', 'Map name cannot be empty.'));
    const map = {
      id: uid('m'),
      name: clean,
      setName: String(setName || '').trim() || 'Custom',
      maxPlayers: Number(maxPlayers) || 4,
      games: 0
    };
    return put('maps', map);
  }

  /**
   * Pure in-memory replay & validation of all matches.
   * Used both by recalculateAll(), computeSeasonStandings(), and dry-run validation before importAll()/mergeImport().
   */
  function computeReplay({ players, fighters, maps, matches, participants }, { strict = false, seasonFilter = 'all' } = {}) {
    const pMap = new Map();
    players.forEach((p) => {
      pMap.set(p.id, {
        ...p,
        avatarId: p.avatarId || 'av_crown',
        elo1v1: EloEngine.BASE_ELO,
        elo2v2: EloEngine.BASE_ELO,
        games1v1: 0,
        wins1v1: 0,
        games2v2: 0,
        wins2v2: 0,
        eloFFA: EloEngine.BASE_ELO,
        gamesFFA: 0,
        winsFFA: 0
      });
    });

    const fMap = new Map();
    fighters.forEach((f) => {
      fMap.set(f.id, {
        ...f,
        elo: EloEngine.BASE_ELO,
        games: 0,
        wins: 0
      });
    });

    const mMap = new Map();
    maps.forEach((m) => {
      mMap.set(m.id, { ...m, games: 0 });
    });

    const filteredMatches = seasonFilter && seasonFilter !== 'all'
      ? matches.filter((m) => (m.season || 'S1') === seasonFilter)
      : matches;

    const sortedMatches = [...filteredMatches].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    const partsByMatch = new Map();
    participants.forEach((pt) => {
      if (!partsByMatch.has(pt.matchId)) partsByMatch.set(pt.matchId, []);
      partsByMatch.get(pt.matchId).push({ ...pt });
    });

    const updatedParticipants = [];

    for (const match of sortedMatches) {
      if (!VALID_MODES.has(match.mode)) {
        if (strict) throw new Error(`Invalid match mode: ${match.mode}`);
        continue;
      }
      if (strict && (typeof match.timestamp !== 'number' || !Number.isFinite(match.timestamp))) {
        throw new Error(`Invalid match timestamp on ${match.id}`);
      }

      const mObj = mMap.get(match.mapId);
      if (mObj) mObj.games += 1;

      const pts = partsByMatch.get(match.id) || [];
      const t1 = pts.filter((x) => x.team === 1);
      const t2 = pts.filter((x) => x.team === 2);

      if (match.mode === '1v1') {
        if (t1.length !== 1 || t2.length !== 1) {
          if (strict) throw new Error(`Invalid 1v1 participants for match ${match.id}`);
          continue;
        }
        if (match.winnerTeam !== 1 && match.winnerTeam !== 2) {
          if (strict) throw new Error(`Invalid winnerTeam for 1v1 match ${match.id}`);
          continue;
        }
        const pt1 = t1[0];
        const pt2 = t2[0];
        const p1 = pMap.get(pt1.playerId);
        const p2 = pMap.get(pt2.playerId);
        const f1 = fMap.get(pt1.fighterId);
        const f2 = fMap.get(pt2.fighterId);
        if (!p1 || !p2 || !f1 || !f2) {
          if (strict) throw new Error(`Missing player/fighter reference in match ${match.id}`);
          continue;
        }

        const pRes = EloEngine.calculate1v1(p1.elo1v1, p2.elo1v1, match.winnerTeam, p1.games1v1, p2.games1v1);
        const fRes = EloEngine.calculateFighterAdjusted1v1(
          p1.elo1v1, p2.elo1v1, f1.elo, f2.elo, match.winnerTeam, f1.games, f2.games
        );

        pt1.eloBefore = p1.elo1v1;
        pt1.eloAfter = pRes.newRatingA;
        pt1.fighterEloBefore = f1.elo;
        pt1.fighterEloAfter = fRes.newRatingA;
        pt1.isWinner = match.winnerTeam === 1;

        pt2.eloBefore = p2.elo1v1;
        pt2.eloAfter = pRes.newRatingB;
        pt2.fighterEloBefore = f2.elo;
        pt2.fighterEloAfter = fRes.newRatingB;
        pt2.isWinner = match.winnerTeam === 2;

        p1.elo1v1 = pRes.newRatingA;
        p1.games1v1 += 1;
        if (pt1.isWinner) p1.wins1v1 += 1;

        p2.elo1v1 = pRes.newRatingB;
        p2.games1v1 += 1;
        if (pt2.isWinner) p2.wins1v1 += 1;

        f1.elo = fRes.newRatingA;
        f1.games += 1;
        if (pt1.isWinner) f1.wins += 1;

        f2.elo = fRes.newRatingB;
        f2.games += 1;
        if (pt2.isWinner) f2.wins += 1;

        updatedParticipants.push(pt1, pt2);
      } else if (match.mode === '2v2') {
        if (t1.length !== 2 || t2.length !== 2) {
          if (strict) throw new Error(`Invalid 2v2 participants for match ${match.id}`);
          continue;
        }
        if (match.winnerTeam !== 1 && match.winnerTeam !== 2) {
          if (strict) throw new Error(`Invalid winnerTeam for 2v2 match ${match.id}`);
          continue;
        }
        const t1Players = t1.map((x) => pMap.get(x.playerId));
        const t2Players = t2.map((x) => pMap.get(x.playerId));
        const t1Fighters = t1.map((x) => fMap.get(x.fighterId));
        const t2Fighters = t2.map((x) => fMap.get(x.fighterId));
        if (t1Players.includes(undefined) || t2Players.includes(undefined) || t1Fighters.includes(undefined) || t2Fighters.includes(undefined)) {
          if (strict) throw new Error(`Missing player/fighter reference in 2v2 match ${match.id}`);
          continue;
        }

        const pRes = EloEngine.calculate2v2(
          t1Players.map((p) => p.elo2v2),
          t2Players.map((p) => p.elo2v2),
          match.winnerTeam,
          t1Players.map((p) => p.games2v2),
          t2Players.map((p) => p.games2v2)
        );

        const fRes = EloEngine.calculateFighterAdjusted2v2(
          t1Players.map((p) => p.elo2v2),
          t2Players.map((p) => p.elo2v2),
          t1Fighters.map((f) => f.elo),
          t2Fighters.map((f) => f.elo),
          match.winnerTeam,
          t1Fighters.map((f) => f.games),
          t2Fighters.map((f) => f.games)
        );

        t1.forEach((pt, idx) => {
          const p = t1Players[idx];
          const f = t1Fighters[idx];
          pt.eloBefore = p.elo2v2;
          pt.eloAfter = pRes.team1New[idx];
          pt.fighterEloBefore = f.elo;
          pt.fighterEloAfter = fRes.team1New[idx];
          pt.isWinner = match.winnerTeam === 1;

          p.elo2v2 = pRes.team1New[idx];
          p.games2v2 += 1;
          if (pt.isWinner) p.wins2v2 += 1;

          f.elo = fRes.team1New[idx];
          f.games += 1;
          if (pt.isWinner) f.wins += 1;

          updatedParticipants.push(pt);
        });

        t2.forEach((pt, idx) => {
          const p = t2Players[idx];
          const f = t2Fighters[idx];
          pt.eloBefore = p.elo2v2;
          pt.eloAfter = pRes.team2New[idx];
          pt.fighterEloBefore = f.elo;
          pt.fighterEloAfter = fRes.team2New[idx];
          pt.isWinner = match.winnerTeam === 2;

          p.elo2v2 = pRes.team2New[idx];
          p.games2v2 += 1;
          if (pt.isWinner) p.wins2v2 += 1;

          f.elo = fRes.team2New[idx];
          f.games += 1;
          if (pt.isWinner) f.wins += 1;

          updatedParticipants.push(pt);
        });
      } else if (match.mode === 'ffa3' || match.mode === 'ffa4') {
        const expectedN = match.mode === 'ffa4' ? 4 : 3;
        const validPts = pts.filter((pt) => pMap.has(pt.playerId) && fMap.has(pt.fighterId));
        if (validPts.length < 3 || (strict && validPts.length !== expectedN)) {
          if (strict) throw new Error(`Invalid FFA participants for match ${match.id}`);
          continue;
        }

        const pEntries = validPts.map((pt) => {
          const p = pMap.get(pt.playerId);
          const place = pt.placement !== undefined ? Number(pt.placement) : (pt.isWinner ? 1 : 2);
          return { rating: p.eloFFA, games: p.gamesFFA, placement: place };
        });
        const fEntries = validPts.map((pt) => {
          const p = pMap.get(pt.playerId);
          const f = fMap.get(pt.fighterId);
          const place = pt.placement !== undefined ? Number(pt.placement) : (pt.isWinner ? 1 : 2);
          return { playerRating: p.eloFFA, fighterRating: f.elo, fighterGames: f.games, placement: place };
        });

        const pRes = EloEngine.calculateFFA(pEntries);
        const fRes = EloEngine.calculateFighterAdjustedFFA(fEntries);

        validPts.forEach((pt, idx) => {
          const p = pMap.get(pt.playerId);
          const f = fMap.get(pt.fighterId);
          const place = pEntries[idx].placement;
          pt.placement = place;
          pt.isWinner = place === 1;
          pt.eloBefore = p.eloFFA;
          pt.eloAfter = pRes.newRatings[idx];
          pt.fighterEloBefore = f.elo;
          pt.fighterEloAfter = fRes.newRatings[idx];

          p.eloFFA = pRes.newRatings[idx];
          p.gamesFFA += 1;
          if (pt.isWinner) p.winsFFA += 1;

          f.elo = fRes.newRatings[idx];
          f.games += 1;
          if (pt.isWinner) f.wins += 1;

          updatedParticipants.push(pt);
        });
      }
    }

    return {
      players: [...pMap.values()],
      fighters: [...fMap.values()],
      maps: [...mMap.values()],
      participants: updatedParticipants
    };
  }

  async function recalculateAll() {
    const [players, fighters, maps, matches, participants] = await Promise.all([
      getAll('players'),
      getAll('fighters'),
      getAll('maps'),
      getAll('matches'),
      getAll('participants')
    ]);

    const computed = computeReplay({ players, fighters, maps, matches, participants }, { strict: false });

    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(['players', 'fighters', 'maps', 'participants'], 'readwrite');
      computed.players.forEach((p) => tx.objectStore('players').put(p));
      computed.fighters.forEach((f) => tx.objectStore('fighters').put(f));
      computed.maps.forEach((m) => tx.objectStore('maps').put(m));
      computed.participants.forEach((pt) => tx.objectStore('participants').put(pt));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function computeSeasonStandings(season = 'all') {
    const [players, fighters, maps, matches, participants] = await Promise.all([
      getAll('players'),
      getAll('fighters'),
      getAll('maps'),
      getAll('matches'),
      getAll('participants')
    ]);
    return computeReplay({ players, fighters, maps, matches, participants }, { strict: false, seasonFilter: season });
  }

  function buildParticipants(matchId, { mode, winnerTeam, team1 = [], team2 = [], ffaEntries = [] }) {
    const parts = [];
    if (mode === 'ffa3' || mode === 'ffa4') {
      ffaEntries.forEach((entry, idx) => {
        const place = Number(entry.placement) || 2;
        parts.push({
          id: uid('pt'),
          matchId,
          playerId: entry.playerId,
          fighterId: entry.fighterId,
          team: idx + 1,
          placement: place,
          isWinner: place === 1,
          eloBefore: EloEngine.BASE_ELO,
          eloAfter: EloEngine.BASE_ELO,
          fighterEloBefore: EloEngine.BASE_ELO,
          fighterEloAfter: EloEngine.BASE_ELO
        });
      });
    } else {
      team1.forEach((entry) => {
        parts.push({
          id: uid('pt'),
          matchId,
          playerId: entry.playerId,
          fighterId: entry.fighterId,
          team: 1,
          isWinner: winnerTeam === 1,
          eloBefore: EloEngine.BASE_ELO,
          eloAfter: EloEngine.BASE_ELO,
          fighterEloBefore: EloEngine.BASE_ELO,
          fighterEloAfter: EloEngine.BASE_ELO
        });
      });
      team2.forEach((entry) => {
        parts.push({
          id: uid('pt'),
          matchId,
          playerId: entry.playerId,
          fighterId: entry.fighterId,
          team: 2,
          isWinner: winnerTeam === 2,
          eloBefore: EloEngine.BASE_ELO,
          eloAfter: EloEngine.BASE_ELO,
          fighterEloBefore: EloEngine.BASE_ELO,
          fighterEloAfter: EloEngine.BASE_ELO
        });
      });
    }
    return parts;
  }

  async function recordMatch({ mode, mapId, firstPlayerTeam, winnerTeam = null, team1 = [], team2 = [], ffaEntries = [], notes = '', season = 'S1', timestamp = null, skipRecalc = false }) {
    const matchId = uid('match');
    const match = {
      id: matchId,
      mode,
      mapId,
      firstPlayerTeam: firstPlayerTeam || null,
      winnerTeam,
      season: String(season || 'S1').trim() || 'S1',
      timestamp: timestamp || Date.now(),
      notes: String(notes || '').trim()
    };

    const parts = buildParticipants(matchId, { mode, winnerTeam, team1, team2, ffaEntries });

    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(['matches', 'participants'], 'readwrite');
      tx.objectStore('matches').put(match);
      parts.forEach((pt) => tx.objectStore('participants').put(pt));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });

    if (!skipRecalc) {
      await recalculateAll();
    }

    const updatedParts = (await getAll('participants')).filter((p) => p.matchId === matchId);
    return { match, participants: updatedParts };
  }

  async function updateMatch(matchId, { mode, mapId, firstPlayerTeam, winnerTeam = null, team1 = [], team2 = [], ffaEntries = [], notes = '', season = 'S1' }) {
    const [matches, allParts] = await Promise.all([getAll('matches'), getAll('participants')]);
    const existing = matches.find((m) => m.id === matchId);
    if (!existing) throw new Error(msg('errMatchNotFound', 'Match not found.'));

    const oldParts = allParts.filter((p) => p.matchId === matchId);
    const updatedMatch = {
      ...existing,
      mode,
      mapId,
      firstPlayerTeam: firstPlayerTeam || null,
      winnerTeam,
      season: String(season || 'S1').trim() || 'S1',
      notes: String(notes || '').trim()
    };
    const newParts = buildParticipants(matchId, { mode, winnerTeam, team1, team2, ffaEntries });

    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(['matches', 'participants'], 'readwrite');
      tx.objectStore('matches').put(updatedMatch);
      oldParts.forEach((pt) => tx.objectStore('participants').delete(pt.id));
      newParts.forEach((pt) => tx.objectStore('participants').put(pt));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });

    await recalculateAll();
    const freshParts = (await getAll('participants')).filter((p) => p.matchId === matchId);
    return { match: updatedMatch, participants: freshParts };
  }

  async function deleteMatch(matchId) {
    const parts = (await getAll('participants')).filter((p) => p.matchId === matchId);
    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(['matches', 'participants'], 'readwrite');
      tx.objectStore('matches').delete(matchId);
      parts.forEach((pt) => tx.objectStore('participants').delete(pt.id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
    await recalculateAll();
  }

  async function exportAll() {
    const [players, fighters, maps, matches, participants] = await Promise.all([
      getAll('players'),
      getAll('fighters'),
      getAll('maps'),
      getAll('matches'),
      getAll('participants')
    ]);
    return {
      version: 3,
      exportedAt: new Date().toISOString(),
      players,
      fighters,
      maps,
      matches,
      participants
    };
  }

  function validateStructure(data) {
    if (!data || typeof data !== 'object') {
      throw new Error(msg('errInvalidBackup', 'Invalid backup JSON file.'));
    }
    for (const key of ['players', 'fighters', 'matches']) {
      if (!Array.isArray(data[key])) {
        throw new Error(msg('errInvalidBackup', 'Invalid backup JSON file.'));
      }
    }
    for (const key of ['maps', 'participants']) {
      if (data[key] !== undefined && !Array.isArray(data[key])) {
        throw new Error(msg('errInvalidBackup', 'Invalid backup JSON file.'));
      }
    }
    const lists = [data.players, data.fighters, data.maps || [], data.matches, data.participants || []];
    for (const list of lists) {
      for (const item of list) {
        if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) {
          throw new Error(msg('errInvalidBackup', 'Invalid backup JSON file.'));
        }
      }
    }
  }

  /**
   * Safe Import: validates structure AND dry-runs full Elo replay in memory BEFORE clearing any store.
   * Only writes if validation + replay succeed completely.
   */
  async function importAll(data) {
    validateStructure(data);
    const payload = {
      players: data.players,
      fighters: data.fighters,
      maps: data.maps || [],
      matches: data.matches,
      participants: data.participants || []
    };

    // Dry-run strict validation & Elo computation BEFORE touching IndexedDB
    const computed = computeReplay(payload, { strict: true });

    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(STORES, 'readwrite');
      STORES.forEach((s) => tx.objectStore(s).clear());
      computed.players.forEach((x) => tx.objectStore('players').put(x));
      computed.fighters.forEach((x) => tx.objectStore('fighters').put(x));
      computed.maps.forEach((x) => tx.objectStore('maps').put(x));
      payload.matches.forEach((x) => tx.objectStore('matches').put(x));
      computed.participants.forEach((x) => tx.objectStore('participants').put(x));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error(msg('errInvalidBackup', 'Import aborted.')));
    });
  }

  /**
   * Merge an incoming backup JSON with the existing database (deduplicated by ID).
   * Ideal for combining match histories from multiple friends' phones.
   */
  async function mergeImport(incomingData) {
    validateStructure(incomingData);
    const current = await exportAll();

    const mergeById = (baseList, extraList) => {
      const map = new Map();
      baseList.forEach((item) => map.set(item.id, item));
      extraList.forEach((item) => {
        if (!map.has(item.id)) map.set(item.id, item);
      });
      return [...map.values()];
    };

    const existingMatchIds = new Set(current.matches.map((m) => m.id));
    const newMatches = incomingData.matches.filter((m) => !existingMatchIds.has(m.id));
    const newMatchIdSet = new Set(newMatches.map((m) => m.id));
    const newParticipants = (incomingData.participants || []).filter((pt) => newMatchIdSet.has(pt.matchId));

    const mergedPayload = {
      players: mergeById(current.players, incomingData.players),
      fighters: mergeById(current.fighters, incomingData.fighters),
      maps: mergeById(current.maps, incomingData.maps || []),
      matches: [...current.matches, ...newMatches],
      participants: [...current.participants, ...newParticipants]
    };

    const computed = computeReplay(mergedPayload, { strict: true });

    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(STORES, 'readwrite');
      STORES.forEach((s) => tx.objectStore(s).clear());
      computed.players.forEach((x) => tx.objectStore('players').put(x));
      computed.fighters.forEach((x) => tx.objectStore('fighters').put(x));
      computed.maps.forEach((x) => tx.objectStore('maps').put(x));
      mergedPayload.matches.forEach((x) => tx.objectStore('matches').put(x));
      computed.participants.forEach((x) => tx.objectStore('participants').put(x));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Merge aborted'));
    });

    return { addedMatches: newMatches.length };
  }

  async function resetAll() {
    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(STORES, 'readwrite');
      STORES.forEach((s) => tx.objectStore(s).clear());
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    await initSeedIfNeeded();
  }

  /**
   * Runs demo data in an isolated IndexedDB (UnmatchedEloDB_Demo) so real user data is NEVER touched.
   */
  async function enterDemoMode() {
    setDemoMode(true);
    await resetAll();
    const isEn = typeof globalThis !== 'undefined' && globalThis.UnmatchedI18n && globalThis.UnmatchedI18n.getLang() === 'en';
    const p1 = await addPlayer(isEn ? 'Shayan' : 'شایان', 'av_geralt');
    const p2 = await addPlayer(isEn ? 'Amir' : 'امیر', 'av_sherlock');
    const p3 = await addPlayer(isEn ? 'Reza' : 'رضا', 'av_achilles');
    const p4 = await addPlayer(isEn ? 'Sara' : 'سارا', 'av_ciri');

    const demoMatches = [
      { mode: '1v1', season: 'S1', mapId: 'm_soho', firstPlayerTeam: 1, winnerTeam: 1, team1: [{ playerId: p1.id, fighterId: 'f_geralt' }], team2: [{ playerId: p2.id, fighterId: 'f_sherlock' }] },
      { mode: '1v1', season: 'S1', mapId: 'm_hanging_gardens', firstPlayerTeam: 2, winnerTeam: 2, team1: [{ playerId: p3.id, fighterId: 'f_achilles' }], team2: [{ playerId: p1.id, fighterId: 'f_sun_wukong' }] },
      { mode: '1v1', season: 'S1', mapId: 'm_kaer_morhen', firstPlayerTeam: 1, winnerTeam: 2, team1: [{ playerId: p2.id, fighterId: 'f_dracula' }], team2: [{ playerId: p4.id, fighterId: 'f_ciri' }] },
      { mode: '1v1', season: 'S1', mapId: 'm_azuchi_castle', firstPlayerTeam: 1, winnerTeam: 1, team1: [{ playerId: p1.id, fighterId: 'f_oda_nobunaga' }], team2: [{ playerId: p4.id, fighterId: 'f_tomoe_gozen' }] },
      { mode: '1v1', season: 'S2', mapId: 'm_baskerville', firstPlayerTeam: 2, winnerTeam: 1, team1: [{ playerId: p2.id, fighterId: 'f_yennenga' }], team2: [{ playerId: p3.id, fighterId: 'f_loki' }] },
      { mode: '2v2', season: 'S2', mapId: 'm_hanging_gardens', firstPlayerTeam: 1, winnerTeam: 1,
        team1: [{ playerId: p1.id, fighterId: 'f_geralt' }, { playerId: p3.id, fighterId: 'f_oda_nobunaga' }],
        team2: [{ playerId: p2.id, fighterId: 'f_sherlock' }, { playerId: p4.id, fighterId: 'f_yennenga' }]
      },
      { mode: '2v2', season: 'S2', mapId: 'm_fayrlund', firstPlayerTeam: 2, winnerTeam: 2,
        team1: [{ playerId: p1.id, fighterId: 'f_leshen' }, { playerId: p4.id, fighterId: 'f_bloody_mary' }],
        team2: [{ playerId: p2.id, fighterId: 'f_sun_wukong' }, { playerId: p3.id, fighterId: 'f_achilles' }]
      },
      { mode: 'ffa3', season: 'S2', mapId: 'm_soho', firstPlayerTeam: 1,
        ffaEntries: [
          { playerId: p1.id, fighterId: 'f_geralt', placement: 1 },
          { playerId: p2.id, fighterId: 'f_sherlock', placement: 2 },
          { playerId: p3.id, fighterId: 'f_achilles', placement: 3 }
        ]
      },
      { mode: 'ffa4', season: 'S2', mapId: 'm_hanging_gardens', firstPlayerTeam: 3,
        ffaEntries: [
          { playerId: p4.id, fighterId: 'f_ciri', placement: 1 },
          { playerId: p1.id, fighterId: 'f_sun_wukong', placement: 2 },
          { playerId: p3.id, fighterId: 'f_oda_nobunaga', placement: 3 },
          { playerId: p2.id, fighterId: 'f_dracula', placement: 4 }
        ]
      }
    ];

    const baseTime = Date.now() - demoMatches.length * 60000;
    for (let i = 0; i < demoMatches.length; i++) {
      await recordMatch({
        ...demoMatches[i],
        timestamp: baseTime + i * 60000,
        skipRecalc: true
      });
    }
    await recalculateAll();
  }

  function exitDemoMode() {
    setDemoMode(false);
  }

  return {
    open,
    closeConnection,
    isDemoMode,
    setDemoMode,
    enterDemoMode,
    exitDemoMode,
    getAll,
    put,
    remove,
    initSeedIfNeeded,
    addPlayer,
    updatePlayer,
    updatePlayerAvatar,
    addFighter,
    updateFighter,
    addMap,
    computeReplay,
    computeSeasonStandings,
    recordMatch,
    updateMatch,
    deleteMatch,
    recalculateAll,
    exportAll,
    importAll,
    mergeImport,
    resetAll
  };
}));
