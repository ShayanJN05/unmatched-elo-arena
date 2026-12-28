(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.EloEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const BASE_ELO = 1200;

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

  function calculate1v1(ratingA, ratingB, winnerTeam, gamesA = 10, gamesB = 10) {
    assertFiniteNumber(ratingA, 'ratingA');
    assertFiniteNumber(ratingB, 'ratingB');
    if (winnerTeam !== 1 && winnerTeam !== 2) {
      throw new RangeError('winnerTeam must be 1 or 2');
    }
    const kA = getKFactor(gamesA);
    const kB = getKFactor(gamesB);

    const expA = expectedScore(ratingA, ratingB);
    const expB = 1 - expA;
    const scoreA = winnerTeam === 1 ? 1 : 0;
    const scoreB = winnerTeam === 2 ? 1 : 0;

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

  function calculate2v2(team1Ratings, team2Ratings, winnerTeam, team1Games = [10, 10], team2Games = [10, 10]) {
    if (!Array.isArray(team1Ratings) || !Array.isArray(team2Ratings) || team1Ratings.length !== 2 || team2Ratings.length !== 2) {
      throw new RangeError('2v2 requires exactly 2 ratings per team');
    }
    if (!Array.isArray(team1Games) || !Array.isArray(team2Games) || team1Games.length !== 2 || team2Games.length !== 2) {
      throw new RangeError('2v2 requires exactly 2 gamesPlayed entries per team');
    }
    if (winnerTeam !== 1 && winnerTeam !== 2) {
      throw new RangeError('winnerTeam must be 1 or 2');
    }

    team1Ratings.forEach((r, idx) => assertFiniteNumber(r, `team1Ratings[${idx}]`));
    team2Ratings.forEach((r, idx) => assertFiniteNumber(r, `team2Ratings[${idx}]`));

    const avg1 = (team1Ratings[0] + team1Ratings[1]) / 2;
    const avg2 = (team2Ratings[0] + team2Ratings[1]) / 2;

    const exp1 = expectedScore(avg1, avg2);
    const exp2 = 1 - exp1;
    const score1 = winnerTeam === 1 ? 1 : 0;
    const score2 = winnerTeam === 2 ? 1 : 0;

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

  /**
   * Pairwise Multiplayer Elo for Free-for-All (3P, 4P, etc.).
   * @param {Array<{rating: number, games: number, placement: number}>} entries
   */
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

  return {
    BASE_ELO,
    getKFactor,
    expectedScore,
    calculate1v1,
    calculate2v2,
    calculateFFA
  };
}));
