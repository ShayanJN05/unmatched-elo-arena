(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UnmatchedDraft = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const DRAFT_PRESETS = {
    '1v1': [
      { action: 'ban', team: 1 },
      { action: 'ban', team: 2 },
      { action: 'pick', team: 1 },
      { action: 'pick', team: 2 }
    ],
    '2v2': [
      { action: 'ban', team: 1 },
      { action: 'ban', team: 2 },
      { action: 'pick', team: 1 },
      { action: 'pick', team: 2 },
      { action: 'pick', team: 2 },
      { action: 'pick', team: 1 }
    ],
    'ffa3': [
      { action: 'ban', team: 1 },
      { action: 'ban', team: 2 },
      { action: 'ban', team: 3 },
      { action: 'pick', team: 1 },
      { action: 'pick', team: 2 },
      { action: 'pick', team: 3 }
    ],
    'ffa4': [
      { action: 'ban', team: 1 },
      { action: 'ban', team: 2 },
      { action: 'ban', team: 3 },
      { action: 'ban', team: 4 },
      { action: 'pick', team: 1 },
      { action: 'pick', team: 2 },
      { action: 'pick', team: 3 },
      { action: 'pick', team: 4 }
    ]
  };

  function isFFA(mode) {
    return mode === 'ffa3' || mode === 'ffa4';
  }

  function getPlayerCount(mode) {
    if (mode === 'ffa3') return 3;
    if (mode === 'ffa4' || mode === '2v2') return 4;
    return 2;
  }

  function shuffle(list, rng = Math.random) {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function filterPool(fighters, { allowedSets = null, excludedIds = [] } = {}) {
    const excludedSet = new Set(excludedIds);
    const allowed = allowedSets ? new Set(allowedSets) : null;
    return fighters.filter((f) => {
      if (allowed && !allowed.has(f.setName)) return false;
      if (excludedSet.has(f.id)) return false;
      return true;
    });
  }

  function pickSuitableMap(maps, mode, rng = Math.random) {
    if (!maps || maps.length === 0) return null;
    const needed = getPlayerCount(mode);
    const eligible = needed > 2
      ? maps.filter((m) => (m.maxPlayers || 4) >= needed)
      : maps;
    const pool = eligible.length > 0 ? eligible : maps;
    return shuffle(pool, rng)[0] || null;
  }

  function quickRandomize(fighters, maps, { mode = '1v1', balanced = true, maxEloDiff = 60, rng = Math.random } = {}) {
    const needed = getPlayerCount(mode);
    if (fighters.length < needed) {
      throw new Error(`NEED_${needed}_FIGHTERS`);
    }

    const pool = shuffle(fighters, rng);
    const chosenMap = pickSuitableMap(maps, mode, rng);

    if (isFFA(mode)) {
      const firstPlayerTeam = Math.floor(rng() * needed) + 1;
      let picked = pool.slice(0, needed);

      if (balanced && pool.length > needed) {
        // Pick anchor fighter randomly, then pick the (needed-1) closest in Elo
        const anchor = pool[0];
        const rest = pool.slice(1).sort((a, b) =>
          Math.abs((a.elo || 1200) - (anchor.elo || 1200)) - Math.abs((b.elo || 1200) - (anchor.elo || 1200))
        );
        picked = shuffle([anchor, ...rest.slice(0, needed - 1)], rng);
      }

      const elos = picked.map((f) => f.elo || 1200);
      const eloDiff = Math.max(...elos) - Math.min(...elos);

      return {
        mode,
        ffaFighters: picked,
        team1Fighters: [],
        team2Fighters: [],
        map: chosenMap,
        firstPlayerTeam,
        eloDiff
      };
    }

    const firstPlayerTeam = rng() < 0.5 ? 1 : 2;

    if (mode === '1v1') {
      const f1 = pool[0];
      const rest = pool.slice(1);
      let f2 = rest[0];

      if (balanced) {
        const withinRange = rest.filter((f) => Math.abs((f.elo || 1200) - (f1.elo || 1200)) <= maxEloDiff);
        if (withinRange.length > 0) {
          f2 = withinRange[0];
        } else {
          f2 = [...rest].sort((a, b) =>
            Math.abs((a.elo || 1200) - (f1.elo || 1200)) - Math.abs((b.elo || 1200) - (f1.elo || 1200))
          )[0];
        }
      }

      return {
        mode,
        team1Fighters: [f1],
        team2Fighters: [f2],
        ffaFighters: [],
        map: chosenMap,
        firstPlayerTeam,
        eloDiff: Math.abs((f1.elo || 1200) - (f2.elo || 1200))
      };
    }

    // 2v2 mode
    const four = pool.slice(0, 4);
    let team1 = [four[0], four[1]];
    let team2 = [four[2], four[3]];

    if (balanced) {
      const combos = [
        [[four[0], four[1]], [four[2], four[3]]],
        [[four[0], four[2]], [four[1], four[3]]],
        [[four[0], four[3]], [four[1], four[2]]]
      ];
      let bestDiff = Infinity;
      for (const [t1, t2] of combos) {
        const avg1 = ((t1[0].elo || 1200) + (t1[1].elo || 1200)) / 2;
        const avg2 = ((t2[0].elo || 1200) + (t2[1].elo || 1200)) / 2;
        const diff = Math.abs(avg1 - avg2);
        if (diff < bestDiff) {
          bestDiff = diff;
          team1 = t1;
          team2 = t2;
        }
      }
    }

    const avg1 = ((team1[0].elo || 1200) + (team1[1].elo || 1200)) / 2;
    const avg2 = ((team2[0].elo || 1200) + (team2[1].elo || 1200)) / 2;

    return {
      mode,
      team1Fighters: team1,
      team2Fighters: team2,
      ffaFighters: [],
      map: chosenMap,
      firstPlayerTeam,
      eloDiff: Math.round(Math.abs(avg1 - avg2))
    };
  }

  function dealPickOfThree(fighters, maps, { mode = '1v1', rng = Math.random } = {}) {
    const slotsCount = getPlayerCount(mode);
    let cardsPerSlot = 3;
    if (fighters.length < slotsCount * 3) {
      if (fighters.length >= slotsCount * 2) {
        cardsPerSlot = 2;
      } else {
        throw new Error(`NEED_${slotsCount * 2}_FIGHTERS`);
      }
    }

    const shuffled = shuffle(fighters, rng);
    const chosenMap = pickSuitableMap(maps, mode, rng);
    const slots = [];

    for (let i = 0; i < slotsCount; i++) {
      let team, slotIndex;
      if (isFFA(mode)) {
        team = i + 1;
        slotIndex = i;
      } else {
        team = mode === '1v1' ? (i === 0 ? 1 : 2) : (i < 2 ? 1 : 2);
        slotIndex = mode === '1v1' ? 0 : (i % 2);
      }
      slots.push({
        id: `t${team}_s${slotIndex}`,
        team,
        slotIndex,
        options: shuffled.slice(i * cardsPerSlot, (i + 1) * cardsPerSlot),
        selectedId: null
      });
    }

    const firstPlayerTeam = isFFA(mode)
      ? Math.floor(rng() * slotsCount) + 1
      : (rng() < 0.5 ? 1 : 2);

    return {
      mode,
      cardsPerSlot,
      slots,
      map: chosenMap,
      firstPlayerTeam
    };
  }

  function createBanPickSession(fighters, maps, { mode = '1v1', rng = Math.random } = {}) {
    const steps = DRAFT_PRESETS[mode] || DRAFT_PRESETS['1v1'];
    const minNeeded = steps.length;
    if (fighters.length < minNeeded) {
      throw new Error(`NEED_${minNeeded}_FIGHTERS`);
    }

    const chosenMap = pickSuitableMap(maps, mode, rng);
    const slotsCount = getPlayerCount(mode);
    const firstPlayerTeam = isFFA(mode)
      ? Math.floor(rng() * slotsCount) + 1
      : (rng() < 0.5 ? 1 : 2);

    return {
      mode,
      steps,
      stepIndex: 0,
      pool: [...fighters],
      bannedIds: [],
      team1Ids: [],
      team2Ids: [],
      picksBySlot: { 1: [], 2: [], 3: [], 4: [] },
      history: [],
      map: chosenMap,
      firstPlayerTeam
    };
  }

  function isSessionComplete(session) {
    return session.stepIndex >= session.steps.length;
  }

  function isFighterTaken(session, fighterId) {
    if (session.bannedIds.includes(fighterId)) return true;
    return Object.values(session.picksBySlot).some((arr) => arr.includes(fighterId));
  }

  function applyBanPickStep(session, fighterId) {
    if (isSessionComplete(session) || isFighterTaken(session, fighterId)) return session;

    const step = session.steps[session.stepIndex];
    const nextPicks = {
      1: [...session.picksBySlot[1]],
      2: [...session.picksBySlot[2]],
      3: [...session.picksBySlot[3]],
      4: [...session.picksBySlot[4]]
    };

    const next = {
      ...session,
      bannedIds: [...session.bannedIds],
      team1Ids: [...session.team1Ids],
      team2Ids: [...session.team2Ids],
      picksBySlot: nextPicks,
      history: [...session.history, { ...step, fighterId }],
      stepIndex: session.stepIndex + 1
    };

    if (step.action === 'ban') {
      next.bannedIds.push(fighterId);
    } else if (step.action === 'pick') {
      next.picksBySlot[step.team].push(fighterId);
      if (step.team === 1) next.team1Ids.push(fighterId);
      else if (step.team === 2) next.team2Ids.push(fighterId);
    }
    return next;
  }

  function undoBanPickStep(session) {
    if (session.stepIndex === 0 || session.history.length === 0) return session;
    const last = session.history[session.history.length - 1];
    const nextPicks = {
      1: [...session.picksBySlot[1]],
      2: [...session.picksBySlot[2]],
      3: [...session.picksBySlot[3]],
      4: [...session.picksBySlot[4]]
    };
    if (last.action === 'pick') {
      nextPicks[last.team] = nextPicks[last.team].filter((id) => id !== last.fighterId);
    }

    return {
      ...session,
      bannedIds: session.bannedIds.filter((id) => !(last.action === 'ban' && id === last.fighterId)),
      team1Ids: nextPicks[1],
      team2Ids: nextPicks[2],
      picksBySlot: nextPicks,
      history: session.history.slice(0, -1),
      stepIndex: session.stepIndex - 1
    };
  }

  return {
    DRAFT_PRESETS,
    isFFA,
    getPlayerCount,
    shuffle,
    filterPool,
    pickSuitableMap,
    quickRandomize,
    dealPickOfThree,
    createBanPickSession,
    isSessionComplete,
    applyBanPickStep,
    undoBanPickStep
  };
}));
