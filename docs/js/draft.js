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
    ]
  };

  /**
   * Unbiased Fisher-Yates shuffle (returns a new array).
   */
  function shuffle(list, rng = Math.random) {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /**
   * Filter fighters by selected box/set names and optional anti-repeat excluded IDs.
   */
  function filterPool(fighters, { allowedSets = null, excludedIds = [] } = {}) {
    const excludedSet = new Set(excludedIds);
    const allowed = allowedSets ? new Set(allowedSets) : null;
    return fighters.filter((f) => {
      if (allowed && !allowed.has(f.setName)) return false;
      if (excludedSet.has(f.id)) return false;
      return true;
    });
  }

  /**
   * Quick Randomizer with optional Elo-balanced matchup selection.
   */
  function quickRandomize(fighters, maps, { mode = '1v1', balanced = true, maxEloDiff = 60, rng = Math.random } = {}) {
    const needed = mode === '2v2' ? 4 : 2;
    if (fighters.length < needed) {
      throw new Error(`NEED_${needed}_FIGHTERS`);
    }

    const pool = shuffle(fighters, rng);
    const mapPool = maps && maps.length > 0 ? shuffle(maps, rng) : [];
    const chosenMap = mapPool[0] || null;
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
      map: chosenMap,
      firstPlayerTeam,
      eloDiff: Math.round(Math.abs(avg1 - avg2))
    };
  }

  /**
   * Pick 1 of 3 (or 2 if pool is smaller) non-overlapping card deals per player slot.
   */
  function dealPickOfThree(fighters, maps, { mode = '1v1', rng = Math.random } = {}) {
    const slotsCount = mode === '2v2' ? 4 : 2;
    let cardsPerSlot = 3;
    if (fighters.length < slotsCount * 3) {
      if (fighters.length >= slotsCount * 2) {
        cardsPerSlot = 2;
      } else {
        throw new Error(`NEED_${slotsCount * 2}_FIGHTERS`);
      }
    }

    const shuffled = shuffle(fighters, rng);
    const mapPool = maps && maps.length > 0 ? shuffle(maps, rng) : [];
    const slots = [];

    for (let i = 0; i < slotsCount; i++) {
      const team = mode === '1v1' ? (i === 0 ? 1 : 2) : (i < 2 ? 1 : 2);
      const slotIndex = mode === '1v1' ? 0 : (i % 2);
      slots.push({
        id: `t${team}_s${slotIndex}`,
        team,
        slotIndex,
        options: shuffled.slice(i * cardsPerSlot, (i + 1) * cardsPerSlot),
        selectedId: null
      });
    }

    return {
      mode,
      cardsPerSlot,
      slots,
      map: mapPool[0] || null,
      firstPlayerTeam: rng() < 0.5 ? 1 : 2
    };
  }

  /**
   * Step-Driven Ban & Pick State Machine (supports 1v1 and Snake 2v2 + Undo).
   */
  function createBanPickSession(fighters, maps, { mode = '1v1', rng = Math.random } = {}) {
    const steps = DRAFT_PRESETS[mode] || DRAFT_PRESETS['1v1'];
    const minNeeded = steps.length;
    if (fighters.length < minNeeded) {
      throw new Error(`NEED_${minNeeded}_FIGHTERS`);
    }

    const mapPool = maps && maps.length > 0 ? shuffle(maps, rng) : [];
    return {
      mode,
      steps,
      stepIndex: 0,
      pool: [...fighters],
      bannedIds: [],
      team1Ids: [],
      team2Ids: [],
      history: [],
      map: mapPool[0] || null,
      firstPlayerTeam: rng() < 0.5 ? 1 : 2
    };
  }

  function isSessionComplete(session) {
    return session.stepIndex >= session.steps.length;
  }

  function applyBanPickStep(session, fighterId) {
    if (isSessionComplete(session)) return session;
    if (session.bannedIds.includes(fighterId) || session.team1Ids.includes(fighterId) || session.team2Ids.includes(fighterId)) {
      return session;
    }

    const step = session.steps[session.stepIndex];
    const next = {
      ...session,
      bannedIds: [...session.bannedIds],
      team1Ids: [...session.team1Ids],
      team2Ids: [...session.team2Ids],
      history: [...session.history, { ...step, fighterId }],
      stepIndex: session.stepIndex + 1
    };

    if (step.action === 'ban') {
      next.bannedIds.push(fighterId);
    } else if (step.action === 'pick') {
      if (step.team === 1) next.team1Ids.push(fighterId);
      else next.team2Ids.push(fighterId);
    }
    return next;
  }

  function undoBanPickStep(session) {
    if (session.stepIndex === 0 || session.history.length === 0) return session;
    const last = session.history[session.history.length - 1];
    const next = {
      ...session,
      bannedIds: session.bannedIds.filter((id) => !(last.action === 'ban' && id === last.fighterId)),
      team1Ids: session.team1Ids.filter((id) => !(last.action === 'pick' && last.team === 1 && id === last.fighterId)),
      team2Ids: session.team2Ids.filter((id) => !(last.action === 'pick' && last.team === 2 && id === last.fighterId)),
      history: session.history.slice(0, -1),
      stepIndex: session.stepIndex - 1
    };
    return next;
  }

  return {
    DRAFT_PRESETS,
    shuffle,
    filterPool,
    quickRandomize,
    dealPickOfThree,
    createBanPickSession,
    isSessionComplete,
    applyBanPickStep,
    undoBanPickStep
  };
}));
