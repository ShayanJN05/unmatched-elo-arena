(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.EloEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const BASE_ELO = 1200;

  function getKFactor(gamesPlayed) {
    if (gamesPlayed < 10) return 40;
    if (gamesPlayed < 30) return 28;
    return 20;
  }

  function expectedScore(ratingA, ratingB) {
    return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  }

  function calculate1v1(ratingA, ratingB, winnerTeam, gamesA = 10, gamesB = 10) {
    const expA = expectedScore(ratingA, ratingB);
    const expB = 1 - expA;
    const scoreA = winnerTeam === 1 ? 1 : 0;
    const scoreB = winnerTeam === 2 ? 1 : 0;

    const kA = getKFactor(gamesA);
    const kB = getKFactor(gamesB);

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
   * Supports both full elimination order (1, 2, 3, 4) and winner-only ties (1, 2, 2, 2).
   * @param {Array<{rating: number, games: number, placement: number}>} entries
   */
  function calculateFFA(entries) {
    const n = entries.length;
    if (n < 2) {
      return {
        newRatings: entries.map((e) => e.rating),
        deltas: entries.map(() => 0)
      };
    }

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
      const k = getKFactor(p.games || 0);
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
