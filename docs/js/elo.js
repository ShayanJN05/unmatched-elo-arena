(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.EloEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const BASE_ELO = 1200;
  const FIGHTER_WEIGHT = 0.5;

  function assertFiniteNumber(val, name) {
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new TypeError(`Invalid numeric value for ${name}: ${val}`);
    }
  }

  function getKFactor(gamesPlayed) {
    assertFiniteNumber(gamesPlayed, 'gamesPlayed');
    if (gamesPlayed < 0) {
      throw new RangeError('gamesPlayed cannot be negative');
    }
    if (gamesPlayed < 10) return 40;
    if (gamesPlayed < 30) return 28;
    return 20;
  }

  function expectedScore(ratingA, ratingB) {
    assertFiniteNumber(ratingA, 'ratingA');
    assertFiniteNumber(ratingB, 'ratingB');
    return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  }

  function effectiveRating(playerRating, fighterRating) {
    assertFiniteNumber(playerRating, 'playerRating');
    assertFiniteNumber(fighterRating, 'fighterRating');
    return playerRating + FIGHTER_WEIGHT * (fighterRating - BASE_ELO);
  }

  function calculate1v1(ratingA, ratingB, winnerTeam, gamesA = 10, gamesB = 10) {
    assertFiniteNumber(ratingA, 'ratingA');
    assertFiniteNumber(ratingB, 'ratingB');
    if (winnerTeam !== 0 && winnerTeam !== 1 && winnerTeam !== 2) {
      throw new RangeError('winnerTeam must be 0 (draw), 1, or 2');
    }
    const kA = getKFactor(gamesA);
    const kB = getKFactor(gamesB);

    const expA = expectedScore(ratingA, ratingB);
    const expB = 1 - expA;
    const scoreA = winnerTeam === 0 ? 0.5 : (winnerTeam === 1 ? 1 : 0);
    const scoreB = 1 - scoreA;

    const deltaA = Math.round(kA * (scoreA - expA));
    const deltaB = Math.round(kB * (scoreB - expB));

    return {
      newRatingA: ratingA + deltaA,
      newRatingB: ratingB + deltaB,
      deltaA,
      deltaB,
      expectedA: Number((expA * 100).toFixed(1)),
      expectedB: Number((expB * 100).toFixed(1))
    };
  }

  /**
   * Fighter-adjusted Player Elo for 1v1:
   * Uses effective rating (player + 0.5 * (fighter - 1200)) so winning with a weaker fighter
   * rewards more Elo than winning with a dominant fighter.
   */
  function calculatePlayerAdjusted1v1(playerA, playerB, fighterA, fighterB, winnerTeam, gamesA = 10, gamesB = 10) {
    assertFiniteNumber(playerA, 'playerA');
    assertFiniteNumber(playerB, 'playerB');
    assertFiniteNumber(fighterA, 'fighterA');
    assertFiniteNumber(fighterB, 'fighterB');
    if (winnerTeam !== 0 && winnerTeam !== 1 && winnerTeam !== 2) {
      throw new RangeError('winnerTeam must be 0 (draw), 1, or 2');
    }

    const effA = effectiveRating(playerA, fighterA);
    const effB = effectiveRating(playerB, fighterB);
    const expA = expectedScore(effA, effB);
    const expB = 1 - expA;

    const scoreA = winnerTeam === 0 ? 0.5 : (winnerTeam === 1 ? 1 : 0);
    const scoreB = 1 - scoreA;

    const deltaA = Math.round(getKFactor(gamesA) * (scoreA - expA));
    const deltaB = Math.round(getKFactor(gamesB) * (scoreB - expB));

    return {
      newRatingA: playerA + deltaA,
      newRatingB: playerB + deltaB,
      deltaA,
      deltaB,
      expectedA: Number((expA * 100).toFixed(1)),
      expectedB: Number((expB * 100).toFixed(1))
    };
  }

  /**
   * Skill-adjusted Fighter Elo for 1v1:
   * Expected score combines player skill + fighter offset (0.5 * (fighterElo - 1200)).
   */
  function calculateFighterAdjusted1v1(playerA, playerB, fighterA, fighterB, winnerTeam, gamesFA = 10, gamesFB = 10) {
    assertFiniteNumber(playerA, 'playerA');
    assertFiniteNumber(playerB, 'playerB');
    assertFiniteNumber(fighterA, 'fighterA');
    assertFiniteNumber(fighterB, 'fighterB');
    if (winnerTeam !== 0 && winnerTeam !== 1 && winnerTeam !== 2) {
      throw new RangeError('winnerTeam must be 0 (draw), 1, or 2');
    }

    const effA = effectiveRating(playerA, fighterA);
    const effB = effectiveRating(playerB, fighterB);
    const expA = expectedScore(effA, effB);
    const expB = 1 - expA;

    const scoreA = winnerTeam === 0 ? 0.5 : (winnerTeam === 1 ? 1 : 0);
    const scoreB = 1 - scoreA;

    const deltaA = Math.round(getKFactor(gamesFA) * (scoreA - expA));
    const deltaB = Math.round(getKFactor(gamesFB) * (scoreB - expB));

    return {
      newRatingA: fighterA + deltaA,
      newRatingB: fighterB + deltaB,
      deltaA,
      deltaB
    };
  }

  function calculate2v2(team1Ratings, team2Ratings, winnerTeam, team1Games = [10, 10], team2Games = [10, 10]) {
    if (!Array.isArray(team1Ratings) || !Array.isArray(team2Ratings) || team1Ratings.length !== 2 || team2Ratings.length !== 2) {
      throw new RangeError('2v2 requires exactly 2 ratings per team');
    }
    if (!Array.isArray(team1Games) || !Array.isArray(team2Games) || team1Games.length !== 2 || team2Games.length !== 2) {
      throw new RangeError('2v2 requires exactly 2 gamesPlayed entries per team');
    }
    if (winnerTeam !== 0 && winnerTeam !== 1 && winnerTeam !== 2) {
      throw new RangeError('winnerTeam must be 0 (draw), 1, or 2');
    }

    team1Ratings.forEach((r, idx) => assertFiniteNumber(r, `team1Ratings[${idx}]`));
    team2Ratings.forEach((r, idx) => assertFiniteNumber(r, `team2Ratings[${idx}]`));

    const avg1 = (team1Ratings[0] + team1Ratings[1]) / 2;
    const avg2 = (team2Ratings[0] + team2Ratings[1]) / 2;

    const exp1 = expectedScore(avg1, avg2);
    const exp2 = 1 - exp1;
    const score1 = winnerTeam === 0 ? 0.5 : (winnerTeam === 1 ? 1 : 0);
    const score2 = 1 - score1;

    const deltas1 = team1Games.map((g) => Math.round(getKFactor(g) * (score1 - exp1)));
    const deltas2 = team2Games.map((g) => Math.round(getKFactor(g) * (score2 - exp2)));

    return {
      team1New: [team1Ratings[0] + deltas1[0], team1Ratings[1] + deltas1[1]],
      team2New: [team2Ratings[0] + deltas2[0], team2Ratings[1] + deltas2[1]],
      deltas1,
      deltas2,
      expected1: Number((exp1 * 100).toFixed(1)),
      expected2: Number((exp2 * 100).toFixed(1))
    };
  }

  function calculatePlayerAdjusted2v2(t1Players, t2Players, t1Fighters, t2Fighters, winnerTeam, t1Games = [10, 10], t2Games = [10, 10]) {
    if (!Array.isArray(t1Players) || !Array.isArray(t2Players) || !Array.isArray(t1Fighters) || !Array.isArray(t2Fighters) ||
        t1Players.length !== 2 || t2Players.length !== 2 || t1Fighters.length !== 2 || t2Fighters.length !== 2) {
      throw new RangeError('2v2 requires exactly 2 entries per team');
    }
    if (!Array.isArray(t1Games) || !Array.isArray(t2Games) || t1Games.length !== 2 || t2Games.length !== 2) {
      throw new RangeError('2v2 requires exactly 2 gamesPlayed entries per team');
    }
    if (winnerTeam !== 0 && winnerTeam !== 1 && winnerTeam !== 2) {
      throw new RangeError('winnerTeam must be 0 (draw), 1, or 2');
    }

    t1Players.forEach((r, idx) => assertFiniteNumber(r, `t1Players[${idx}]`));
    t2Players.forEach((r, idx) => assertFiniteNumber(r, `t2Players[${idx}]`));
    t1Fighters.forEach((r, idx) => assertFiniteNumber(r, `t1Fighters[${idx}]`));
    t2Fighters.forEach((r, idx) => assertFiniteNumber(r, `t2Fighters[${idx}]`));

    const eff1 = effectiveRating((t1Players[0] + t1Players[1]) / 2, (t1Fighters[0] + t1Fighters[1]) / 2);
    const eff2 = effectiveRating((t2Players[0] + t2Players[1]) / 2, (t2Fighters[0] + t2Fighters[1]) / 2);

    const exp1 = expectedScore(eff1, eff2);
    const exp2 = 1 - exp1;
    const score1 = winnerTeam === 0 ? 0.5 : (winnerTeam === 1 ? 1 : 0);
    const score2 = 1 - score1;

    const deltas1 = t1Games.map((g) => Math.round(getKFactor(g) * (score1 - exp1)));
    const deltas2 = t2Games.map((g) => Math.round(getKFactor(g) * (score2 - exp2)));

    return {
      team1New: [t1Players[0] + deltas1[0], t1Players[1] + deltas1[1]],
      team2New: [t2Players[0] + deltas2[0], t2Players[1] + deltas2[1]],
      deltas1,
      deltas2,
      expected1: Number((exp1 * 100).toFixed(1)),
      expected2: Number((exp2 * 100).toFixed(1))
    };
  }

  function calculateFighterAdjusted2v2(t1Players, t2Players, t1Fighters, t2Fighters, winnerTeam, t1FGames = [10, 10], t2FGames = [10, 10]) {
    if (!Array.isArray(t1Players) || !Array.isArray(t2Players) || !Array.isArray(t1Fighters) || !Array.isArray(t2Fighters) ||
        t1Players.length !== 2 || t2Players.length !== 2 || t1Fighters.length !== 2 || t2Fighters.length !== 2) {
      throw new RangeError('2v2 requires exactly 2 entries per team');
    }
    if (!Array.isArray(t1FGames) || !Array.isArray(t2FGames) || t1FGames.length !== 2 || t2FGames.length !== 2) {
      throw new RangeError('2v2 requires exactly 2 gamesPlayed entries per team');
    }
    if (winnerTeam !== 0 && winnerTeam !== 1 && winnerTeam !== 2) {
      throw new RangeError('winnerTeam must be 0 (draw), 1, or 2');
    }

    t1Players.forEach((r, idx) => assertFiniteNumber(r, `t1Players[${idx}]`));
    t2Players.forEach((r, idx) => assertFiniteNumber(r, `t2Players[${idx}]`));
    t1Fighters.forEach((r, idx) => assertFiniteNumber(r, `t1Fighters[${idx}]`));
    t2Fighters.forEach((r, idx) => assertFiniteNumber(r, `t2Fighters[${idx}]`));

    const eff1 = effectiveRating((t1Players[0] + t1Players[1]) / 2, (t1Fighters[0] + t1Fighters[1]) / 2);
    const eff2 = effectiveRating((t2Players[0] + t2Players[1]) / 2, (t2Fighters[0] + t2Fighters[1]) / 2);

    const exp1 = expectedScore(eff1, eff2);
    const exp2 = 1 - exp1;
    const score1 = winnerTeam === 0 ? 0.5 : (winnerTeam === 1 ? 1 : 0);
    const score2 = 1 - score1;

    const deltas1 = t1FGames.map((g) => Math.round(getKFactor(g) * (score1 - exp1)));
    const deltas2 = t2FGames.map((g) => Math.round(getKFactor(g) * (score2 - exp2)));

    return {
      team1New: [t1Fighters[0] + deltas1[0], t1Fighters[1] + deltas1[1]],
      team2New: [t2Fighters[0] + deltas2[0], t2Fighters[1] + deltas2[1]],
      deltas1,
      deltas2
    };
  }

  function calculateFFA(entries) {
    if (!Array.isArray(entries)) {
      throw new TypeError('entries must be an array');
    }
    const n = entries.length;
    if (n < 2) {
      throw new RangeError('FFA requires at least 2 entries');
    }

    entries.forEach((e, idx) => {
      if (!e || typeof e !== 'object') {
        throw new TypeError(`Invalid entry at index ${idx}`);
      }
      assertFiniteNumber(e.rating, `entries[${idx}].rating`);
      assertFiniteNumber(e.placement, `entries[${idx}].placement`);
      if (e.placement < 1) {
        throw new RangeError(`placement must be >= 1 at index ${idx}`);
      }
      getKFactor(e.games ?? 0);
    });

    const deltas = entries.map((p, i) => {
      let scoreSum = 0;
      let expectedSum = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const opp = entries[j];
        expectedSum += expectedScore(p.rating, opp.rating);
        if (p.placement < opp.placement) scoreSum += 1;
        else if (p.placement === opp.placement) scoreSum += 0.5;
      }
      const k = getKFactor(p.games ?? 0);
      return Math.round((k / (n - 1)) * (scoreSum - expectedSum));
    });

    const newRatings = entries.map((p, i) => p.rating + deltas[i]);
    return { newRatings, deltas };
  }

  function calculatePlayerAdjustedFFA(entries) {
    if (!Array.isArray(entries) || entries.length < 2) {
      throw new RangeError('FFA requires at least 2 entries');
    }
    const n = entries.length;
    const effRatings = entries.map((e, idx) => {
      if (!e || typeof e !== 'object') {
        throw new TypeError(`Invalid entry at index ${idx}`);
      }
      assertFiniteNumber(e.playerRating, `entries[${idx}].playerRating`);
      assertFiniteNumber(e.fighterRating, `entries[${idx}].fighterRating`);
      assertFiniteNumber(e.placement, `entries[${idx}].placement`);
      if (e.placement < 1) {
        throw new RangeError(`placement must be >= 1 at index ${idx}`);
      }
      getKFactor(e.playerGames ?? 0);
      return effectiveRating(e.playerRating, e.fighterRating);
    });

    const deltas = entries.map((p, i) => {
      let scoreSum = 0;
      let expectedSum = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        expectedSum += expectedScore(effRatings[i], effRatings[j]);
        if (p.placement < entries[j].placement) scoreSum += 1;
        else if (p.placement === entries[j].placement) scoreSum += 0.5;
      }
      const k = getKFactor(p.playerGames ?? 0);
      return Math.round((k / (n - 1)) * (scoreSum - expectedSum));
    });

    const newRatings = entries.map((p, i) => p.playerRating + deltas[i]);
    return { newRatings, deltas };
  }

  function calculateFighterAdjustedFFA(entries) {
    if (!Array.isArray(entries) || entries.length < 2) {
      throw new RangeError('FFA requires at least 2 entries');
    }
    const n = entries.length;
    const effRatings = entries.map((e, idx) => {
      if (!e || typeof e !== 'object') {
        throw new TypeError(`Invalid entry at index ${idx}`);
      }
      assertFiniteNumber(e.playerRating, `entries[${idx}].playerRating`);
      assertFiniteNumber(e.fighterRating, `entries[${idx}].fighterRating`);
      assertFiniteNumber(e.placement, `entries[${idx}].placement`);
      if (e.placement < 1) {
        throw new RangeError(`placement must be >= 1 at index ${idx}`);
      }
      getKFactor(e.fighterGames ?? 0);
      return effectiveRating(e.playerRating, e.fighterRating);
    });

    const deltas = entries.map((p, i) => {
      let scoreSum = 0;
      let expectedSum = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        expectedSum += expectedScore(effRatings[i], effRatings[j]);
        if (p.placement < entries[j].placement) scoreSum += 1;
        else if (p.placement === entries[j].placement) scoreSum += 0.5;
      }
      const k = getKFactor(p.fighterGames ?? 0);
      return Math.round((k / (n - 1)) * (scoreSum - expectedSum));
    });

    const newRatings = entries.map((p, i) => p.fighterRating + deltas[i]);
    return { newRatings, deltas };
  }

  function calculateOverallElo({ elo1v1 = BASE_ELO, games1v1 = 0, elo2v2 = BASE_ELO, games2v2 = 0, eloFFA = BASE_ELO, gamesFFA = 0 } = {}) {
    const g1 = Math.max(0, Number(games1v1) || 0);
    const g2 = Math.max(0, Number(games2v2) || 0);
    const g3 = Math.max(0, Number(gamesFFA) || 0);
    const total = g1 + g2 + g3;
    if (total === 0) return BASE_ELO;
    const sum = (Number(elo1v1) || BASE_ELO) * g1 +
      (Number(elo2v2) || BASE_ELO) * g2 +
      (Number(eloFFA) || BASE_ELO) * g3;
    return Math.round(sum / total);
  }

  return {
    BASE_ELO,
    FIGHTER_WEIGHT,
    getKFactor,
    expectedScore,
    effectiveRating,
    calculate1v1,
    calculatePlayerAdjusted1v1,
    calculateFighterAdjusted1v1,
    calculate2v2,
    calculatePlayerAdjusted2v2,
    calculateFighterAdjusted2v2,
    calculateFFA,
    calculatePlayerAdjustedFFA,
    calculateFighterAdjustedFFA,
    calculateOverallElo
  };
}));
