window.StatsTab = (function () {
  const { esc, t, icon, isFFAMode, renderEmptyState } = ArenaUtils;

  function renderH2H(state) {
    const p1Id = document.getElementById('h2h-p1').value;
    const p2Id = document.getElementById('h2h-p2').value;
    const resEl = document.getElementById('h2h-result');
    if (!p1Id || !p2Id || p1Id === p2Id) {
      resEl.innerHTML = `<div class="empty-state">${esc(t('h2hPickTwo'))}</div>`;
      return;
    }

    const p1 = state.players.find((p) => p.id === p1Id);
    const p2 = state.players.find((p) => p.id === p2Id);
    let p1Wins = 0;
    let p2Wins = 0;

    state.matches.forEach((m) => {
      const pts = state.participants.filter((pt) => pt.matchId === m.id);
      const pt1 = pts.find((pt) => pt.playerId === p1Id);
      const pt2 = pts.find((pt) => pt.playerId === p2Id);
      if (pt1 && pt2 && pt1.team !== pt2.team) {
        if (isFFAMode(m.mode)) {
          const pl1 = pt1.placement || (pt1.isWinner ? 1 : 2);
          const pl2 = pt2.placement || (pt2.isWinner ? 1 : 2);
          if (pl1 < pl2) p1Wins += 1;
          else if (pl2 < pl1) p2Wins += 1;
        } else {
          if (pt1.isWinner) p1Wins += 1;
          else if (pt2.isWinner) p2Wins += 1;
        }
      }
    });

    const total = p1Wins + p2Wins;
    if (total === 0) {
      resEl.innerHTML = `<div class="empty-state">${esc(t('h2hNoMatches', { p1: p1.name, p2: p2.name }))}</div>`;
      return;
    }

    const wr1 = Math.round((p1Wins / total) * 100);
    const wr2 = 100 - wr1;
    resEl.innerHTML = `
      <div class="h2h-banner">
        <div class="h2h-side">
          ${UnmatchedAvatars.renderHTML(p1.avatarId, 'av-md')}
          <strong>${esc(p1.name)}</strong>
          <span class="h2h-score">${p1Wins}</span>
          <span style="font-size:0.74rem;color:var(--muted)">${wr1}%</span>
        </div>
        <div style="text-align:center;">
          <div style="font-weight:900;color:var(--muted);font-size:0.9rem;">VS</div>
          <div style="font-size:0.74rem;color:var(--muted);margin-top:4px;">${total} ${esc(t('h2hMatchesWord'))}</div>
        </div>
        <div class="h2h-side">
          ${UnmatchedAvatars.renderHTML(p2.avatarId, 'av-md')}
          <strong>${esc(p2.name)}</strong>
          <span class="h2h-score">${p2Wins}</span>
          <span style="font-size:0.74rem;color:var(--muted)">${wr2}%</span>
        </div>
      </div>
    `;
  }

  function renderMatchupMatrix(state) {
    const el = document.getElementById('matchup-matrix-list');
    if (!el) return;
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));
    const pairs = {};

    state.matches.forEach((m) => {
      const pts = state.participants.filter((pt) => pt.matchId === m.id);
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const a = pts[i];
          const b = pts[j];
          if (a.team === b.team || a.fighterId === b.fighterId) continue;

          const [first, second] = a.fighterId < b.fighterId ? [a, b] : [b, a];
          const key = `${first.fighterId}|${second.fighterId}`;
          if (!pairs[key]) {
            pairs[key] = { f1: first.fighterId, f2: second.fighterId, games: 0, f1Wins: 0 };
          }
          if (isFFAMode(m.mode)) {
            const p1 = first.placement || (first.isWinner ? 1 : 2);
            const p2 = second.placement || (second.isWinner ? 1 : 2);
            if (p1 !== p2) {
              pairs[key].games += 1;
              if (p1 < p2) pairs[key].f1Wins += 1;
            }
          } else {
            pairs[key].games += 1;
            if (first.isWinner) pairs[key].f1Wins += 1;
          }
        }
      }
    });

    const rows = Object.values(pairs).sort((a, b) => b.games - a.games || (b.f1Wins / b.games) - (a.f1Wins / a.games));
    if (rows.length === 0) {
      el.innerHTML = `<div class="empty-state">${esc(t('matchupEmpty'))}</div>`;
      return;
    }

    el.innerHTML = `
      <div class="table-scroll">
        <table class="arena-table">
          <thead>
            <tr>
              <th>${esc(t('matchupColPair'))}</th>
              <th>${esc(t('matchupColGames'))}</th>
              <th>${esc(t('matchupColWr'))}</th>
            </tr>
          </thead>
          <tbody>
            ${rows.slice(0, 15).map((r) => {
              const n1 = fMap.get(r.f1)?.name || '?';
              const n2 = fMap.get(r.f2)?.name || '?';
              const wr = Math.round((r.f1Wins / r.games) * 100);
              const cls = wr >= 60 ? 'delta-pos' : (wr <= 40 ? 'delta-neg' : '');
              return `
                <tr>
                  <td><strong>${esc(n1)}</strong> <span style="color:var(--muted)">vs</span> ${esc(n2)}</td>
                  <td>${r.games} (${r.f1Wins}-${r.games - r.f1Wins})</td>
                  <td class="${cls}">${wr}%</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function render(state) {
    const totalMatches = state.matches.length;
    const withFirst = state.matches.filter((m) => Boolean(m.firstPlayerTeam));
    const firstWins = withFirst.filter((m) => {
      if (isFFAMode(m.mode)) {
        const winnerPt = state.participants.find((pt) => pt.matchId === m.id && pt.isWinner);
        return winnerPt && winnerPt.team === m.firstPlayerTeam;
      }
      return m.firstPlayerTeam === m.winnerTeam;
    }).length;
    const firstWr = withFirst.length ? Math.round((firstWins / withFirst.length) * 100) + '%' : '-';

    document.getElementById('global-stats').innerHTML = `
      <div class="stat-box"><div class="stat-val">${totalMatches}</div><div class="stat-lbl">${esc(t('totalMatchesLbl'))}</div></div>
      <div class="stat-box"><div class="stat-val">${state.players.length}</div><div class="stat-lbl">${esc(t('totalPlayersLbl'))}</div></div>
      <div class="stat-box"><div class="stat-val">${firstWr}</div><div class="stat-lbl">${esc(t('firstPlayerWrLbl'))}</div></div>
    `;

    renderH2H(state);
    renderMatchupMatrix(state);

    const fighterMap = new Map(state.fighters.map((f) => [f.id, f]));
    const duos = {};
    state.matches.filter((m) => m.mode === '2v2').forEach((m) => {
      const pts = state.participants.filter((pt) => pt.matchId === m.id);
      [1, 2].forEach((teamNum) => {
        const teamPts = pts.filter((pt) => pt.team === teamNum);
        if (teamPts.length === 2) {
          const ids = teamPts.map((x) => x.fighterId).sort();
          const key = ids.join('|');
          if (!duos[key]) duos[key] = { ids, games: 0, wins: 0 };
          duos[key].games += 1;
          if (m.winnerTeam === teamNum) duos[key].wins += 1;
        }
      });
    });

    const duoArr = Object.values(duos).sort((a, b) => (b.wins / b.games) - (a.wins / a.games) || b.games - a.games);
    const synEl = document.getElementById('synergy-list');
    if (duoArr.length === 0) {
      synEl.innerHTML = `<div class="empty-state">${esc(t('no2v2Matches'))}</div>`;
    } else {
      synEl.innerHTML = `<div class="rank-table-list">` + duoArr.slice(0, 6).map((d) => {
        const n1 = fighterMap.get(d.ids[0])?.name || '?';
        const n2 = fighterMap.get(d.ids[1])?.name || '?';
        const wr = Math.round((d.wins / d.games) * 100);
        return `
          <div class="rank-row static">
            <div>
              <div class="rank-name">${esc(n1)} + ${esc(n2)}</div>
              <div class="rank-sub">${d.games} ${esc(t('gamesWord'))} • ${d.wins} ${esc(t('winsWord'))}</div>
            </div>
            <div class="elo-pill">${wr}%</div>
          </div>
        `;
      }).join('') + `</div>`;
    }

    const mapEl = document.getElementById('map-stats-list');
    const playedMaps = state.maps.filter((m) => m.games > 0).sort((a, b) => b.games - a.games);
    if (playedMaps.length === 0) {
      mapEl.innerHTML = `<div class="empty-state">${esc(t('noMapMatches'))}</div>`;
    } else {
      mapEl.innerHTML = `<div class="rank-table-list">` + playedMaps.map((m) => {
        const mMatches = state.matches.filter((x) => x.mapId === m.id);
        const mFirst = mMatches.filter((x) => Boolean(x.firstPlayerTeam));
        const mFirstWins = mFirst.filter((x) => {
          if (isFFAMode(x.mode)) {
            const wPt = state.participants.find((pt) => pt.matchId === x.id && pt.isWinner);
            return wPt && wPt.team === x.firstPlayerTeam;
          }
          return x.firstPlayerTeam === x.winnerTeam;
        }).length;
        const fWr = mFirst.length ? t('mapFirstWr', { wr: Math.round((mFirstWins / mFirst.length) * 100) }) : t('mapNoTurnStat');
        return `
          <div class="rank-row static">
            <div>
              <div class="rank-name">${icon('map', 'icon-xs')} <span>${esc(m.name)}</span></div>
              <div class="rank-sub">${esc(m.setName)} • ${esc(fWr)}</div>
            </div>
            <div class="elo-pill" style="font-size:0.9rem;">${m.games} ${esc(t('gamesWord'))}</div>
          </div>
        `;
      }).join('') + `</div>`;
    }
  }

  function bindEvents(state) {
    document.getElementById('h2h-p1').addEventListener('change', () => renderH2H(state));
    document.getElementById('h2h-p2').addEventListener('change', () => renderH2H(state));

    document.querySelectorAll('#stats-sub-selector button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#stats-sub-selector button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const sub = btn.dataset.sub;
        document.getElementById('stats-view-analytics').classList.toggle('hidden', sub !== 'analytics');
        document.getElementById('stats-view-history').classList.toggle('hidden', sub !== 'history');
      });
    });
  }

  return { render, renderH2H, bindEvents };
})();
