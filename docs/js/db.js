window.UnmatchedDB = (function () {
  const DB_NAME = 'UnmatchedEloDB';
  const DB_VERSION = 1;
  let db = null;

  function open() {
    return new Promise((resolve, reject) => {
      if (db) return resolve(db);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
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

  async function clearStore(storeName) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function initSeedIfNeeded() {
    const fighters = await getAll('fighters');
    if (fighters.length === 0) {
      for (const f of window.SEED_DATA.fighters) {
        await put('fighters', {
          ...f,
          elo: EloEngine.BASE_ELO,
          games: 0,
          wins: 0
        });
      }
    }
    const maps = await getAll('maps');
    if (maps.length === 0) {
      for (const m of window.SEED_DATA.maps) {
        await put('maps', { ...m, games: 0 });
      }
    }
  }

  async function addPlayer(name, avatarId = 'av_crown') {
    const clean = name.trim();
    if (!clean) throw new Error(UnmatchedI18n.t('errEmptyPlayer'));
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

  async function updatePlayerAvatar(playerId, avatarId) {
    const players = await getAll('players');
    const target = players.find((p) => p.id === playerId);
    if (!target) throw new Error(UnmatchedI18n.t('errPlayerNotFound'));
    target.avatarId = avatarId;
    return put('players', target);
  }

  async function addFighter(name, setName, role = 'Melee') {
    const clean = name.trim();
    if (!clean) throw new Error(UnmatchedI18n.t('errEmptyFighter'));
    const fighter = {
      id: uid('f'),
      name: clean,
      setName: setName.trim() || 'Custom',
      role,
      elo: EloEngine.BASE_ELO,
      games: 0,
      wins: 0
    };
    return put('fighters', fighter);
  }

  async function addMap(name, setName, maxPlayers = 4) {
    const clean = name.trim();
    if (!clean) throw new Error(UnmatchedI18n.t('errEmptyMap'));
    const map = {
      id: uid('m'),
      name: clean,
      setName: setName.trim() || 'Custom',
      maxPlayers: Number(maxPlayers) || 4,
      games: 0
    };
    return put('maps', map);
  }

  async function recalculateAll() {
    const [players, fighters, maps, matches, participants] = await Promise.all([
      getAll('players'),
      getAll('fighters'),
      getAll('maps'),
      getAll('matches'),
      getAll('participants')
    ]);

    const pMap = new Map();
    players.forEach((p) => {
      p.elo1v1 = EloEngine.BASE_ELO;
      p.elo2v2 = EloEngine.BASE_ELO;
      p.games1v1 = 0;
      p.wins1v1 = 0;
      p.games2v2 = 0;
      p.wins2v2 = 0;
      p.eloFFA = EloEngine.BASE_ELO;
      p.gamesFFA = 0;
      p.winsFFA = 0;
      if (!p.avatarId) p.avatarId = 'av_crown';
      pMap.set(p.id, p);
    });

    const fMap = new Map();
    fighters.forEach((f) => {
      f.elo = EloEngine.BASE_ELO;
      f.games = 0;
      f.wins = 0;
      fMap.set(f.id, f);
    });

    const mMap = new Map();
    maps.forEach((m) => {
      m.games = 0;
      mMap.set(m.id, m);
    });

    const sortedMatches = [...matches].sort((a, b) => a.timestamp - b.timestamp);
    const partsByMatch = new Map();
    participants.forEach((pt) => {
      if (!partsByMatch.has(pt.matchId)) partsByMatch.set(pt.matchId, []);
      partsByMatch.get(pt.matchId).push(pt);
    });

    const updatedParticipants = [];

    for (const match of sortedMatches) {
      const mObj = mMap.get(match.mapId);
      if (mObj) mObj.games += 1;

      const pts = partsByMatch.get(match.id) || [];
      const t1 = pts.filter((x) => x.team === 1);
      const t2 = pts.filter((x) => x.team === 2);

      if (match.mode === '1v1' && t1.length === 1 && t2.length === 1) {
        const pt1 = t1[0];
        const pt2 = t2[0];
        const p1 = pMap.get(pt1.playerId);
        const p2 = pMap.get(pt2.playerId);
        const f1 = fMap.get(pt1.fighterId);
        const f2 = fMap.get(pt2.fighterId);
        if (!p1 || !p2 || !f1 || !f2) continue;

        const pRes = EloEngine.calculate1v1(p1.elo1v1, p2.elo1v1, match.winnerTeam, p1.games1v1, p2.games1v1);
        const fRes = EloEngine.calculate1v1(f1.elo, f2.elo, match.winnerTeam, f1.games, f2.games);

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
      } else if (match.mode === '2v2' && t1.length === 2 && t2.length === 2) {
        const t1Players = t1.map((x) => pMap.get(x.playerId));
        const t2Players = t2.map((x) => pMap.get(x.playerId));
        const t1Fighters = t1.map((x) => fMap.get(x.fighterId));
        const t2Fighters = t2.map((x) => fMap.get(x.fighterId));
        if (t1Players.includes(undefined) || t2Players.includes(undefined) || t1Fighters.includes(undefined) || t2Fighters.includes(undefined)) {
          continue;
        }

        const pRes = EloEngine.calculate2v2(
          t1Players.map((p) => p.elo2v2),
          t2Players.map((p) => p.elo2v2),
          match.winnerTeam,
          t1Players.map((p) => p.games2v2),
          t2Players.map((p) => p.games2v2)
        );

        const fRes = EloEngine.calculate2v2(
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
      } else if ((match.mode === 'ffa3' || match.mode === 'ffa4') && pts.length >= 3) {
        const validPts = pts.filter((pt) => pMap.has(pt.playerId) && fMap.has(pt.fighterId));
        if (validPts.length < 3) continue;

        const pEntries = validPts.map((pt) => {
          const p = pMap.get(pt.playerId);
          return { rating: p.eloFFA, games: p.gamesFFA, placement: pt.placement || (pt.isWinner ? 1 : 2) };
        });
        const fEntries = validPts.map((pt) => {
          const f = fMap.get(pt.fighterId);
          return { rating: f.elo, games: f.games, placement: pt.placement || (pt.isWinner ? 1 : 2) };
        });

        const pRes = EloEngine.calculateFFA(pEntries);
        const fRes = EloEngine.calculateFFA(fEntries);

        validPts.forEach((pt, idx) => {
          const p = pMap.get(pt.playerId);
          const f = fMap.get(pt.fighterId);
          const place = pt.placement || (pt.isWinner ? 1 : 2);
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

    const database = await open();
    await new Promise((resolve, reject) => {
      const tx = database.transaction(['players', 'fighters', 'maps', 'participants'], 'readwrite');
      pMap.forEach((p) => tx.objectStore('players').put(p));
      fMap.forEach((f) => tx.objectStore('fighters').put(f));
      mMap.forEach((m) => tx.objectStore('maps').put(m));
      updatedParticipants.forEach((pt) => tx.objectStore('participants').put(pt));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function recordMatch({ mode, mapId, firstPlayerTeam, winnerTeam = null, team1 = [], team2 = [], ffaEntries = [], notes = '', timestamp = null, skipRecalc = false }) {
    const matchId = uid('match');
    const match = {
      id: matchId,
      mode,
      mapId,
      firstPlayerTeam: firstPlayerTeam || null,
      winnerTeam,
      timestamp: timestamp || Date.now(),
      notes: notes.trim()
    };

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
      version: 2,
      exportedAt: new Date().toISOString(),
      players,
      fighters,
      maps,
      matches,
      participants
    };
  }

  function validateImportPayload(data) {
    if (!data || typeof data !== 'object') return false;
    const requiredArrays = ['players', 'fighters', 'matches'];
    for (const key of requiredArrays) {
      if (!Array.isArray(data[key])) return false;
    }
    const optionalArrays = ['maps', 'participants'];
    for (const key of optionalArrays) {
      if (data[key] !== undefined && !Array.isArray(data[key])) return false;
    }
    const allStores = [
      data.players,
      data.fighters,
      data.maps || [],
      data.matches,
      data.participants || []
    ];
    for (const list of allStores) {
      for (const item of list) {
        if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) {
          return false;
        }
      }
    }
    return true;
  }

  async function importAll(data) {
    if (!validateImportPayload(data)) {
      throw new Error(UnmatchedI18n.t('errInvalidBackup'));
    }
    const stores = ['players', 'fighters', 'maps', 'matches', 'participants'];
    const database = await open();

    // Atomic clear + insert in a single readwrite transaction; any error rolls back cleanly.
    await new Promise((resolve, reject) => {
      const tx = database.transaction(stores, 'readwrite');
      stores.forEach((s) => tx.objectStore(s).clear());
      data.players.forEach((x) => tx.objectStore('players').put(x));
      data.fighters.forEach((x) => tx.objectStore('fighters').put(x));
      (data.maps || []).forEach((x) => tx.objectStore('maps').put(x));
      data.matches.forEach((x) => tx.objectStore('matches').put(x));
      (data.participants || []).forEach((x) => tx.objectStore('participants').put(x));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error(UnmatchedI18n.t('errInvalidBackup')));
    });

    await recalculateAll();
  }

  async function resetAll() {
    for (const s of ['players', 'fighters', 'maps', 'matches', 'participants']) {
      await clearStore(s);
    }
    await initSeedIfNeeded();
  }

  async function loadDemoData() {
    await resetAll();
    const isEn = window.UnmatchedI18n && UnmatchedI18n.getLang() === 'en';
    const p1 = await addPlayer(isEn ? 'Shayan' : 'شایان', 'av_geralt');
    const p2 = await addPlayer(isEn ? 'Amir' : 'امیر', 'av_sherlock');
    const p3 = await addPlayer(isEn ? 'Reza' : 'رضا', 'av_achilles');
    const p4 = await addPlayer(isEn ? 'Sara' : 'سارا', 'av_ciri');

    const demoMatches = [
      { mode: '1v1', mapId: 'm_soho', firstPlayerTeam: 1, winnerTeam: 1, team1: [{ playerId: p1.id, fighterId: 'f_geralt' }], team2: [{ playerId: p2.id, fighterId: 'f_sherlock' }] },
      { mode: '1v1', mapId: 'm_hanging_gardens', firstPlayerTeam: 2, winnerTeam: 2, team1: [{ playerId: p3.id, fighterId: 'f_achilles' }], team2: [{ playerId: p1.id, fighterId: 'f_sun_wukong' }] },
      { mode: '1v1', mapId: 'm_kaer_morhen', firstPlayerTeam: 1, winnerTeam: 2, team1: [{ playerId: p2.id, fighterId: 'f_dracula' }], team2: [{ playerId: p4.id, fighterId: 'f_ciri' }] },
      { mode: '1v1', mapId: 'm_azuchi_castle', firstPlayerTeam: 1, winnerTeam: 1, team1: [{ playerId: p1.id, fighterId: 'f_oda_nobunaga' }], team2: [{ playerId: p4.id, fighterId: 'f_tomoe_gozen' }] },
      { mode: '1v1', mapId: 'm_baskerville', firstPlayerTeam: 2, winnerTeam: 1, team1: [{ playerId: p2.id, fighterId: 'f_yennenga' }], team2: [{ playerId: p3.id, fighterId: 'f_loki' }] },
      { mode: '2v2', mapId: 'm_hanging_gardens', firstPlayerTeam: 1, winnerTeam: 1,
        team1: [{ playerId: p1.id, fighterId: 'f_geralt' }, { playerId: p3.id, fighterId: 'f_oda_nobunaga' }],
        team2: [{ playerId: p2.id, fighterId: 'f_sherlock' }, { playerId: p4.id, fighterId: 'f_yennenga' }]
      },
      { mode: '2v2', mapId: 'm_fayrlund', firstPlayerTeam: 2, winnerTeam: 2,
        team1: [{ playerId: p1.id, fighterId: 'f_leshen' }, { playerId: p4.id, fighterId: 'f_bloody_mary' }],
        team2: [{ playerId: p2.id, fighterId: 'f_sun_wukong' }, { playerId: p3.id, fighterId: 'f_achilles' }]
      },
      { mode: 'ffa3', mapId: 'm_soho', firstPlayerTeam: 1,
        ffaEntries: [
          { playerId: p1.id, fighterId: 'f_geralt', placement: 1 },
          { playerId: p2.id, fighterId: 'f_sherlock', placement: 2 },
          { playerId: p3.id, fighterId: 'f_achilles', placement: 3 }
        ]
      },
      { mode: 'ffa4', mapId: 'm_hanging_gardens', firstPlayerTeam: 3,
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

  return {
    open,
    getAll,
    put,
    remove,
    initSeedIfNeeded,
    addPlayer,
    updatePlayerAvatar,
    addFighter,
    addMap,
    recordMatch,
    deleteMatch,
    recalculateAll,
    exportAll,
    importAll,
    resetAll,
    loadDemoData
  };
})();
