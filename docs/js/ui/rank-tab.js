window.RankTab = (function () {
  const { esc, t, icon, isFFAMode, toast, formatProvisionalBadge, renderEmptyState } = ArenaUtils;

  function populateSeasonFilter(state) {
    const sel = document.getElementById('rank-season-filter');
    if (!sel) return;
    const seasons = [...new Set(state.matches.map((m) => m.season || 'S1'))].sort();
    const prev = state.rankSeason || 'all';
    sel.innerHTML = `<option value="all">${esc(t('seasonAll'))}</option>` +
      seasons.map((s) => `<option value="${esc(s)}">${esc(t('seasonLabel'))}: ${esc(s)}</option>`).join('');
    sel.value = (prev === 'all' || seasons.includes(prev)) ? prev : 'all';
    state.rankSeason = sel.value;
  }

  function computeRankDeltas(currentSorted, prevSorted) {
    const prevIdx = new Map();
    prevSorted.forEach((item, idx) => prevIdx.set(item.id, idx));
    const moves = new Map();
    currentSorted.forEach((item, idx) => {
      if (!prevIdx.has(item.id)) moves.set(item.id, 0);
      else moves.set(item.id, prevIdx.get(item.id) - idx); // positive = moved up
    });
    return moves;
  }

  function renderMoveBadge(diff) {
    if (diff > 0) return `<span class="rank-move up">${icon('arrowUp', 'icon-xs')}${diff}</span>`;
    if (diff < 0) return `<span class="rank-move down">${icon('arrowDown', 'icon-xs')}${Math.abs(diff)}</span>`;
    return `<span class="rank-move flat">—</span>`;
  }

  function buildSparklineMap(state, mode, isFighter = false) {
    const matchMap = new Map(state.matches.map((m) => [m.id, m]));
    const series = new Map();
    const overallTrack = new Map();
    const sortedParts = [...state.participants].sort(
      (a, b) => (matchMap.get(a.matchId)?.timestamp || 0) - (matchMap.get(b.matchId)?.timestamp || 0)
    );

    sortedParts.forEach((pt) => {
      const m = matchMap.get(pt.matchId);
      if (!m) return;
      if (state.rankSeason && state.rankSeason !== 'all' && (m.season || 'S1') !== state.rankSeason) return;

      if (isFighter) {
        if (!series.has(pt.fighterId)) series.set(pt.fighterId, [EloEngine.BASE_ELO]);
        series.get(pt.fighterId).push(pt.fighterEloAfter);
      } else if (mode === 'overall') {
        if (!overallTrack.has(pt.playerId)) {
          overallTrack.set(pt.playerId, {
            elo1v1: EloEngine.BASE_ELO, games1v1: 0,
            elo2v2: EloEngine.BASE_ELO, games2v2: 0,
            eloFFA: EloEngine.BASE_ELO, gamesFFA: 0
          });
          series.set(pt.playerId, [EloEngine.BASE_ELO]);
        }
        const tr = overallTrack.get(pt.playerId);
        if (m.mode === '1v1') { tr.elo1v1 = pt.eloAfter; tr.games1v1 += 1; }
        else if (m.mode === '2v2') { tr.elo2v2 = pt.eloAfter; tr.games2v2 += 1; }
        else if (isFFAMode(m.mode)) { tr.eloFFA = pt.eloAfter; tr.gamesFFA += 1; }
        series.get(pt.playerId).push(EloEngine.calculateOverallElo(tr));
      } else {
        const matchOk = mode === 'ffa' ? isFFAMode(m.mode) : m.mode === mode;
        if (!matchOk) return;
        if (!series.has(pt.playerId)) series.set(pt.playerId, [EloEngine.BASE_ELO]);
        series.get(pt.playerId).push(pt.eloAfter);
      }
    });
    return series;
  }

  async function render(state, { refreshState, goToAddPlayer }) {
    populateSeasonFilter(state);
    const list = document.getElementById('rank-list');
    if (!list) return;

    const season = state.rankSeason || 'all';
    const data = season === 'all'
      ? { players: state.players, fighters: state.fighters, participants: state.participants }
      : await UnmatchedDB.computeSeasonStandings(season);

    // Compute previous standings (excluding most recent match in scope) for ↑/↓ rank arrows
    const scopedMatches = season === 'all'
      ? state.matches
      : state.matches.filter((m) => (m.season || 'S1') === season);
    const prevMatches = scopedMatches.length > 0 ? scopedMatches.slice(1) : [];
    const prevData = scopedMatches.length > 0
      ? UnmatchedDB.computeReplay({
          players: state.players,
          fighters: state.fighters,
          maps: state.maps,
          matches: prevMatches,
          participants: state.participants
        }, { strict: false, seasonFilter: season })
      : data;

    if (state.rankTab === 'fighters') {
      const sorted = [...data.fighters].sort((a, b) => b.elo - a.elo);
      const prevSorted = [...prevData.fighters].sort((a, b) => b.elo - a.elo);
      const moves = computeRankDeltas(sorted, prevSorted);
      const sparkMap = buildSparklineMap(state, null, true);

      list.innerHTML = `<div class="rank-table-list">` + sorted.map((f, idx) => {
        const theme = UnmatchedThemes.getTheme(f.id);
        const wr = f.games ? Math.round((f.wins / f.games) * 100) : 0;
        const topClass = idx < 3 ? `top-${idx + 1}` : '';
        const spark = EloChart.renderSparklineHTML(sparkMap.get(f.id), theme.accent);
        return `
          <div class="rank-row" data-type="fighter" data-id="${esc(f.id)}" tabindex="0" role="button">
            <div class="rank-left">
              <div class="rank-pos-col">
                <span class="rank-num ${topClass}">${idx + 1}</span>
                ${renderMoveBadge(moves.get(f.id) || 0)}
              </div>
              <div class="fighter-crest-badge" style="--item-accent:${theme.primary}">${FighterArt.html(f.id, theme.emblem)}</div>
              <div class="rank-info">
                <div class="rank-name">
                  <span>${esc(f.name)}</span>
                  <span class="role-chip">${esc(f.role)}</span>
                  ${formatProvisionalBadge(f.games)}
                </div>
                <div class="rank-sub">${esc(f.setName)} • ${f.games} ${esc(t('gamesWord'))} (${wr}%)</div>
              </div>
            </div>
            <div class="rank-right">
              ${spark}
              <div class="elo-pill" style="color:${theme.accent}">${f.elo}</div>
            </div>
          </div>
        `;
      }).join('') + `</div>`;
    } else {
      const modeKey = state.rankTab === 'poverall'
        ? 'overall'
        : (state.rankTab === 'p1v1' ? '1v1' : (state.rankTab === 'p2v2' ? '2v2' : 'ffa'));
      if (data.players.length === 0) {
        list.innerHTML = renderEmptyState(t('noPlayersRank'), {
          ctaLabel: t('addFirstPlayerCta'),
          ctaAction: 'add-player'
        });
        list.querySelector('[data-empty-action="add-player"]')?.addEventListener('click', goToAddPlayer);
        return;
      }
      const getElo = (p) => modeKey === 'overall'
        ? EloEngine.calculateOverallElo(p)
        : (modeKey === '1v1' ? p.elo1v1 : (modeKey === '2v2' ? p.elo2v2 : (p.eloFFA ?? 1200)));
      const getGames = (p) => modeKey === 'overall'
        ? (p.games1v1 || 0) + (p.games2v2 || 0) + (p.gamesFFA || 0)
        : (modeKey === '1v1' ? p.games1v1 : (modeKey === '2v2' ? p.games2v2 : (p.gamesFFA || 0)));
      const getWins = (p) => modeKey === 'overall'
        ? (p.wins1v1 || 0) + (p.wins2v2 || 0) + (p.winsFFA || 0)
        : (modeKey === '1v1' ? p.wins1v1 : (modeKey === '2v2' ? p.wins2v2 : (p.winsFFA || 0)));

      const sorted = [...data.players].sort((a, b) => getElo(b) - getElo(a));
      const prevSorted = [...prevData.players].sort((a, b) => getElo(b) - getElo(a));
      const moves = computeRankDeltas(sorted, prevSorted);
      const sparkMap = buildSparklineMap(state, modeKey, false);

      list.innerHTML = `<div class="rank-table-list">` + sorted.map((p, idx) => {
        const games = getGames(p);
        const wins = getWins(p);
        const elo = getElo(p);
        const wr = games ? Math.round((wins / games) * 100) : 0;
        const topClass = idx < 3 ? `top-${idx + 1}` : '';
        const spark = EloChart.renderSparklineHTML(sparkMap.get(p.id), '#e8b954');
        return `
          <div class="rank-row" data-type="player" data-mode="${esc(modeKey)}" data-id="${esc(p.id)}" tabindex="0" role="button">
            <div class="rank-left">
              <div class="rank-pos-col">
                <span class="rank-num ${topClass}">${idx + 1}</span>
                ${renderMoveBadge(moves.get(p.id) || 0)}
              </div>
              ${UnmatchedAvatars.renderHTML(p.avatarId, 'av-md')}
              <div class="rank-info">
                <div class="rank-name">
                  <span>${esc(p.name)}</span>
                  ${formatProvisionalBadge(games)}
                </div>
                <div class="rank-sub">${games} ${esc(t('gamesWord'))} • ${wins} ${esc(t('winsWord'))} (${wr}%)</div>
              </div>
            </div>
            <div class="rank-right">
              ${spark}
              <div class="elo-pill">${elo}</div>
            </div>
          </div>
        `;
      }).join('') + `</div>`;
    }

    const openHandler = (el) => {
      if (el.dataset.type === 'player') {
        openPlayerModal(state, el.dataset.id, el.dataset.mode, { refreshState });
      } else {
        openFighterModal(state, el.dataset.id, { refreshState });
      }
    };

    list.querySelectorAll('.rank-row').forEach((el) => {
      el.addEventListener('click', () => openHandler(el));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openHandler(el);
        }
      });
    });
  }

  function openPlayerModal(state, playerId, mode, { refreshState }) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return;

    const matchMap = new Map(state.matches.map((m) => [m.id, m]));
    const fighterMap = new Map(state.fighters.map((f) => [f.id, f]));

    const myParts = state.participants
      .filter((pt) => {
        if (pt.playerId !== playerId) return false;
        const mMode = matchMap.get(pt.matchId)?.mode;
        if (mode === 'overall') return Boolean(mMode);
        return mode === 'ffa' ? isFFAMode(mMode) : mMode === mode;
      })
      .sort((a, b) => (matchMap.get(a.matchId)?.timestamp || 0) - (matchMap.get(b.matchId)?.timestamp || 0));

    const fCounts = {};
    myParts.forEach((pt) => { fCounts[pt.fighterId] = (fCounts[pt.fighterId] || 0) + 1; });
    const favEntry = Object.entries(fCounts).sort((a, b) => b[1] - a[1])[0];
    const favName = favEntry ? (fighterMap.get(favEntry[0])?.name || '-') : '-';

    const elo = mode === 'overall'
      ? EloEngine.calculateOverallElo(player)
      : (mode === '1v1' ? player.elo1v1 : (mode === '2v2' ? player.elo2v2 : (player.eloFFA ?? 1200)));
    const games = mode === 'overall'
      ? (player.games1v1 || 0) + (player.games2v2 || 0) + (player.gamesFFA || 0)
      : (mode === '1v1' ? player.games1v1 : (mode === '2v2' ? player.games2v2 : (player.gamesFFA || 0)));
    const wins = mode === 'overall'
      ? (player.wins1v1 || 0) + (player.wins2v2 || 0) + (player.winsFFA || 0)
      : (mode === '1v1' ? player.wins1v1 : (mode === '2v2' ? player.wins2v2 : (player.winsFFA || 0)));
    const wr = games ? Math.round((wins / games) * 100) : 0;
    const modeLabel = mode === 'overall' ? t('rankOverall') : mode;
    const breakdownHTML = mode === 'overall'
      ? `<div style="font-size:0.74rem;color:var(--muted);margin-top:3px;">${esc(t('overallBreakdownLbl'))} 1v1: ${player.games1v1 ? `${player.elo1v1} (${player.games1v1})` : '—'} • 2v2: ${player.games2v2 ? `${player.elo2v2} (${player.games2v2})` : '—'} • FFA: ${player.gamesFFA ? `${player.eloFFA ?? 1200} (${player.gamesFFA})` : '—'}</div>`
      : '';

    document.getElementById('modal-title').textContent = t('profileTitle', { name: player.name, mode: modeLabel });
    document.getElementById('modal-body').innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
        ${UnmatchedAvatars.renderHTML(player.avatarId, 'av-lg')}
        <div>
          <div style="font-size:1.1rem;font-weight:900;display:flex;align-items:center;gap:6px;">
            <span>${esc(player.name)}</span>
            ${formatProvisionalBadge(games)}
          </div>
          <div style="font-size:0.78rem;color:var(--muted);">${esc(t('favFighterLabel'))} <strong style="color:var(--text)">${esc(favName)}</strong></div>
          ${breakdownHTML}
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val">${elo}</div><div class="stat-lbl">${esc(t('currentEloLbl'))}</div></div>
        <div class="stat-box"><div class="stat-val">${wr}%</div><div class="stat-lbl">${esc(t('winRateLbl', { w: wins, g: games }))}</div></div>
        <div class="stat-box"><div class="stat-val">${games}</div><div class="stat-lbl">${esc(t('totalGamesLbl'))}</div></div>
      </div>
      <div style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">${esc(t('eloTrendLbl'))}</div>
      <div id="modal-chart"></div>
      <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px;">
        <label for="edit-player-name-inp">${esc(t('editPlayerNameLbl'))}</label>
        <div style="display:flex;gap:8px;margin-bottom:12px;">
          <input type="text" id="edit-player-name-inp" value="${esc(player.name)}" style="margin:0;" />
          <button type="button" class="btn btn-primary btn-sm" id="btn-save-player-name">${esc(t('saveChangesBtn'))}</button>
        </div>
        <label>${esc(t('changePlayerAvatarLbl'))}</label>
        <div class="avatar-picker-grid" id="modal-avatar-picker"></div>
      </div>
    `;

    let points;
    if (mode === 'overall') {
      const tr = {
        elo1v1: EloEngine.BASE_ELO, games1v1: 0,
        elo2v2: EloEngine.BASE_ELO, games2v2: 0,
        eloFFA: EloEngine.BASE_ELO, gamesFFA: 0
      };
      points = myParts.map((pt, i) => {
        const mMode = matchMap.get(pt.matchId)?.mode;
        if (mMode === '1v1') { tr.elo1v1 = pt.eloAfter; tr.games1v1 += 1; }
        else if (mMode === '2v2') { tr.elo2v2 = pt.eloAfter; tr.games2v2 += 1; }
        else if (isFFAMode(mMode)) { tr.eloFFA = pt.eloAfter; tr.gamesFFA += 1; }
        return { label: t('chartMatch', { n: i + 1 }), value: EloEngine.calculateOverallElo(tr) };
      });
    } else {
      points = myParts.map((pt, i) => ({ label: t('chartMatch', { n: i + 1 }), value: pt.eloAfter }));
    }
    EloChart.renderSVG(document.getElementById('modal-chart'), points, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e8b954');

    document.getElementById('btn-save-player-name').addEventListener('click', async () => {
      try {
        const newName = document.getElementById('edit-player-name-inp').value;
        await UnmatchedDB.updatePlayer(player.id, { name: newName });
        await refreshState();
        openPlayerModal(state, player.id, mode, { refreshState });
        toast(t('toastPlayerUpdated'));
      } catch (e) {
        toast(e.message, true);
      }
    });

    const picker = document.getElementById('modal-avatar-picker');
    picker.innerHTML = UnmatchedAvatars.getAll().map((av) => `
      <button type="button" class="avatar-option ${av.id === player.avatarId ? 'selected' : ''}" data-av="${av.id}" title="${esc(UnmatchedAvatars.getName(av))}">
        ${UnmatchedAvatars.renderHTML(av.id, 'av-md')}
      </button>
    `).join('');

    picker.querySelectorAll('.avatar-option').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await UnmatchedDB.updatePlayerAvatar(player.id, btn.dataset.av);
        await refreshState();
        openPlayerModal(state, player.id, mode, { refreshState });
        toast(t('toastAvatarUpdated'));
      });
    });

    document.getElementById('detail-modal').classList.add('open');
  }

  function openFighterModal(state, fighterId, { refreshState }) {
    const fighter = state.fighters.find((f) => f.id === fighterId);
    if (!fighter) return;
    const theme = UnmatchedThemes.getTheme(fighter.id);
    const matchMap = new Map(state.matches.map((m) => [m.id, m]));
    const myParts = state.participants
      .filter((pt) => pt.fighterId === fighterId)
      .sort((a, b) => (matchMap.get(a.matchId)?.timestamp || 0) - (matchMap.get(b.matchId)?.timestamp || 0));

    const wr = fighter.games ? Math.round((fighter.wins / fighter.games) * 100) : 0;
    document.getElementById('modal-title').textContent = fighter.name;
    document.getElementById('modal-body').innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;padding:12px;border-radius:12px;background:linear-gradient(135deg, ${theme.surface2Tint}, ${theme.bgTint});border:1px solid ${theme.primary};">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="fighter-crest-badge" style="--item-accent:${theme.accent};width:48px;height:48px;">${FighterArt.html(fighter.id, theme.emblem)}</div>
          <div>
            <div style="font-weight:900;font-size:1.05rem;">${esc(fighter.name)} ${formatProvisionalBadge(fighter.games)}</div>
            <div style="font-size:0.76rem;color:var(--muted);">${esc(fighter.setName)} • ${esc(UnmatchedThemes.getSubtitle(theme))}</div>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-apply-fighter-theme" style="background:${theme.primary}">${icon('palette', 'icon-xs')}<span>${esc(t('applyThemeBtn'))}</span></button>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val" style="color:${theme.accent}">${fighter.elo}</div><div class="stat-lbl">Fighter Elo</div></div>
        <div class="stat-box"><div class="stat-val">${wr}%</div><div class="stat-lbl">${esc(t('winRateLbl', { w: fighter.wins, g: fighter.games }))}</div></div>
        <div class="stat-box"><div class="stat-val" style="font-size:0.9rem">${esc(fighter.role)}</div><div class="stat-lbl">${esc(t('combatStyleLbl'))}</div></div>
      </div>
      <div style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">${esc(t('fighterEloTrendLbl'))}</div>
      <div id="modal-chart"></div>
      <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px;">
        <label>${esc(t('editFighterLbl'))}</label>
        <input type="text" id="edit-fighter-name-inp" value="${esc(fighter.name)}" />
        <div class="grid-2">
          <input type="text" id="edit-fighter-set-inp" value="${esc(fighter.setName)}" />
          <select id="edit-fighter-role-inp">
            <option value="Melee" ${fighter.role === 'Melee' ? 'selected' : ''}>Melee</option>
            <option value="Ranged" ${fighter.role === 'Ranged' ? 'selected' : ''}>Ranged</option>
          </select>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-save-fighter-edit">${esc(t('saveChangesBtn'))}</button>
      </div>
    `;

    document.getElementById('btn-apply-fighter-theme').addEventListener('click', () => {
      const applied = UnmatchedThemes.applyGlobalTheme(fighter.id);
      state.activeThemeId = applied.id;
      toast(t('toastThemeApplied', { name: applied.name }));
    });

    document.getElementById('btn-save-fighter-edit').addEventListener('click', async () => {
      try {
        await UnmatchedDB.updateFighter(fighter.id, {
          name: document.getElementById('edit-fighter-name-inp').value,
          setName: document.getElementById('edit-fighter-set-inp').value,
          role: document.getElementById('edit-fighter-role-inp').value
        });
        await refreshState();
        openFighterModal(state, fighter.id, { refreshState });
        toast(t('toastFighterUpdated'));
      } catch (e) {
        toast(e.message, true);
      }
    });

    const points = myParts.map((pt, i) => ({ label: t('chartMatch', { n: i + 1 }), value: pt.fighterEloAfter }));
    EloChart.renderSVG(document.getElementById('modal-chart'), points, theme.accent);
    document.getElementById('detail-modal').classList.add('open');
  }

  function bindEvents(state, deps) {
    document.querySelectorAll('#rank-selector button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#rank-selector button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.rankTab = btn.dataset.rank;
        render(state, deps);
      });
    });

    document.getElementById('rank-season-filter').addEventListener('change', (e) => {
      state.rankSeason = e.target.value;
      render(state, deps);
    });
  }

  return { render, openPlayerModal, openFighterModal, bindEvents };
})();
