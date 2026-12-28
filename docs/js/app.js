(async function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  const t = (key, vars) => UnmatchedI18n.t(key, vars);
  const esc = (str) => String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  let state = {
    mode: '1v1',
    winnerTeam: 1,
    rankTab: 'p1v1',
    selectedNewAvatar: 'av_geralt',
    activeThemeId: 'default',
    players: [],
    fighters: [],
    maps: [],
    matches: [],
    participants: [],
    draft: {
      mode: '1v1',
      format: 'quick',
      allowedSets: null,
      quickResult: null,
      pick3Deal: null,
      banPickSession: null
    }
  };

  function toast(msg, isError = false) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.style.background = isError ? '#ef4444' : '#22c55e';
    el.style.color = isError ? '#fff' : '#052e16';
    el.style.display = 'block';
    clearTimeout(el._timer);
    el._timer = setTimeout(() => { el.style.display = 'none'; }, 3000);
  }

  function switchTab(tabId) {
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-section').forEach((s) => {
      s.classList.toggle('active', s.id === tabId);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const isFFAMode = (m) => m === 'ffa3' || m === 'ffa4';
  const getFFACount = (m) => (m === 'ffa4' ? 4 : 3);

  function updateFirstPlayerOptions() {
    const sel = document.getElementById('match-first');
    const prev = sel.value;
    if (isFFAMode(state.mode)) {
      const count = getFFACount(state.mode);
      let opts = `<option value="">${t('firstUnknown')}</option>`;
      for (let i = 1; i <= count; i++) {
        opts += `<option value="${i}">${t('ffaPlayerSlot', { n: i })}</option>`;
      }
      sel.innerHTML = opts;
    } else {
      sel.innerHTML = `
        <option value="">${t('firstUnknown')}</option>
        <option value="1">${t('firstTeam1')}</option>
        <option value="2">${t('firstTeam2')}</option>
      `;
    }
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }

  function renderFFAArenaSlots(presetFighters = null) {
    const grid = document.getElementById('ffa-arena-grid');
    if (!grid || !isFFAMode(state.mode)) return;
    const count = getFFACount(state.mode);
    const locale = UnmatchedI18n.getLang() === 'fa' ? 'fa' : 'en';
    const sortedFighters = [...state.fighters].sort((a, b) => a.name.localeCompare(b.name));
    const sortedPlayers = [...state.players].sort((a, b) => a.name.localeCompare(b.name, locale));

    // Preserve previous selections if rebuilding
    const prevSelections = [];
    for (let i = 1; i <= count; i++) {
      prevSelections.push({
        p: document.getElementById(`ffa-p${i}`)?.value || (sortedPlayers[i - 1]?.id || ''),
        f: (presetFighters && presetFighters[i - 1]) || document.getElementById(`ffa-f${i}`)?.value || (sortedFighters[i - 1]?.id || ''),
        place: document.getElementById(`ffa-place${i}`)?.value || String(i)
      });
    }

    const placeOpts = (selected) => {
      const labels = [t('place1'), t('place2'), t('place3'), t('place4')].slice(0, count);
      return labels.map((lbl, idx) => `<option value="${idx + 1}" ${String(idx + 1) === String(selected) ? 'selected' : ''}>${lbl}</option>`).join('');
    };

    const pOpts = (selected) => sortedPlayers.length === 0
      ? `<option value="">${t('addFirstOption')}</option>`
      : sortedPlayers.map((p) => `<option value="${esc(p.id)}" ${p.id === selected ? 'selected' : ''}>${esc(p.name)}</option>`).join('');

    const fOpts = (selected) => sortedFighters.map((f) => `<option value="${esc(f.id)}" ${f.id === selected ? 'selected' : ''}>${esc(f.name)} [${f.role === 'Melee' ? '⚔️ Melee' : '🏹 Ranged'}]</option>`).join('');

    grid.innerHTML = Array.from({ length: count }, (_, idx) => {
      const n = idx + 1;
      const cur = prevSelections[idx];
      return `
        <div class="team-box" id="ffa-box-${n}">
          <div class="team-watermark" id="ffa-wm-${n}"></div>
          <div class="team-header">
            <span>${t('ffaPlayerSlot', { n })}</span>
            <span class="fighter-mini-badge" id="ffa-badge-${n}"></span>
          </div>
          <div class="player-preview-strip" id="ffa-preview-${n}"></div>
          <div class="grid-2">
            <div>
              <label for="ffa-p${n}">${t('playerLabel')}</label>
              <select id="ffa-p${n}">${pOpts(cur.p)}</select>
            </div>
            <div>
              <label for="ffa-f${n}">${t('characterLabel')}</label>
              <select id="ffa-f${n}">${fOpts(cur.f)}</select>
            </div>
          </div>
          <div>
            <label for="ffa-place${n}">${t('ffaPlacementLbl')}</label>
            <select id="ffa-place${n}">${placeOpts(cur.place)}</select>
          </div>
        </div>
      `;
    }).join('');

    for (let i = 1; i <= count; i++) {
      document.getElementById(`ffa-p${i}`).addEventListener('change', updateFFACardsSkin);
      document.getElementById(`ffa-f${i}`).addEventListener('change', updateFFACardsSkin);
    }
    updateFFACardsSkin();
  }

  function updateFFACardsSkin() {
    if (!isFFAMode(state.mode)) return;
    const count = getFFACount(state.mode);
    const pMap = new Map(state.players.map((p) => [p.id, p]));
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));

    for (let i = 1; i <= count; i++) {
      const pId = document.getElementById(`ffa-p${i}`)?.value;
      const fId = document.getElementById(`ffa-f${i}`)?.value;
      const theme = UnmatchedThemes.getTheme(fId);
      const fighter = fMap.get(fId);
      const player = pMap.get(pId);

      const box = document.getElementById(`ffa-box-${i}`);
      if (box) box.style.setProperty('--team-color', theme.primary);
      const wm = document.getElementById(`ffa-wm-${i}`);
      if (wm) wm.innerHTML = theme.emblem;
      const badge = document.getElementById(`ffa-badge-${i}`);
      if (badge) badge.innerHTML = fighter ? `${theme.emblem}<span>${esc(fighter.name)}</span>` : `<span>${t('selectFighterBadge')}</span>`;
      const prev = document.getElementById(`ffa-preview-${i}`);
      if (prev) {
        if (player) {
          prev.innerHTML = `
            ${UnmatchedAvatars.renderHTML(player.avatarId, 'av-sm')}
            <strong style="color:var(--text)">${esc(player.name)}</strong>
            <span style="margin-inline-start:auto;color:var(--accent);font-weight:800;">FFA Elo ${player.eloFFA ?? 1200}</span>
          `;
        } else {
          prev.innerHTML = `<span>${t('noPlayersPreview')}</span>`;
        }
      }
    }
  }

  function updateModeLabels() {
    const isFFA = isFFAMode(state.mode);
    const is2v2 = state.mode === '2v2';
    document.getElementById('team-arena-wrap').classList.toggle('hidden', isFFA);
    document.getElementById('ffa-arena-wrap').classList.toggle('hidden', !isFFA);
    document.getElementById('t1-slot2').classList.toggle('hidden', !is2v2);
    document.getElementById('t2-slot2').classList.toggle('hidden', !is2v2);
    document.getElementById('t1-label').textContent = is2v2 ? t('team1Label') : t('fighter1Label');
    document.getElementById('t2-label').textContent = is2v2 ? t('team2Label') : t('fighter2Label');
    updateFirstPlayerOptions();
    if (isFFA) renderFFAArenaSlots();
  }

  function renderAllDynamicViews() {
    updateModeLabels();
    renderDropdowns();
    updateArenaTeamCards();
    renderLeaderboard();
    renderAnalytics();
    renderHistory();
    renderNewPlayerAvatarPicker();
    renderManagePlayers();
    renderDraftSetup();
    renderDraftStage();
    if (document.getElementById('theme-modal').classList.contains('open')) {
      renderThemeGallery();
    }
  }

  async function refreshState() {
    const [players, fighters, maps, matches, participants] = await Promise.all([
      UnmatchedDB.getAll('players'),
      UnmatchedDB.getAll('fighters'),
      UnmatchedDB.getAll('maps'),
      UnmatchedDB.getAll('matches'),
      UnmatchedDB.getAll('participants')
    ]);
    state.players = players;
    state.fighters = fighters;
    state.maps = maps;
    state.matches = matches.sort((a, b) => b.timestamp - a.timestamp);
    state.participants = participants;

    renderAllDynamicViews();
  }

  function fillSelect(id, items, labelFn) {
    const sel = document.getElementById(id);
    const prev = sel.value;
    if (items.length === 0) {
      sel.innerHTML = `<option value="">${t('addFirstOption')}</option>`;
      return;
    }
    sel.innerHTML = items.map((x) => `<option value="${esc(x.id)}">${esc(labelFn(x))}</option>`).join('');
    if (items.some((x) => x.id === prev)) sel.value = prev;
  }

  function renderDropdowns() {
    const locale = UnmatchedI18n.getLang() === 'fa' ? 'fa' : 'en';
    const sortedFighters = [...state.fighters].sort((a, b) => a.name.localeCompare(b.name));
    const sortedPlayers = [...state.players].sort((a, b) => a.name.localeCompare(b.name, locale));

    fillSelect('match-map', state.maps, (m) => `${m.name} (${m.setName})${(m.maxPlayers || 4) === 2 ? ' [2P]' : ' [2-4P]'}`);
    ['t1-p1', 't1-p2', 't2-p1', 't2-p2', 'h2h-p1', 'h2h-p2'].forEach((id) => {
      fillSelect(id, sortedPlayers, (p) => p.name);
    });
    ['t1-f1', 't1-f2', 't2-f1', 't2-f2'].forEach((id) => {
      fillSelect(id, sortedFighters, (f) => `${f.name} [${f.role === 'Melee' ? '⚔️ Melee' : '🏹 Ranged'}]`);
    });

    if (sortedPlayers.length >= 2) {
      const p1Sel = document.getElementById('t1-p1');
      const p2Sel = document.getElementById('t2-p1');
      if (p1Sel.value === p2Sel.value) p2Sel.value = sortedPlayers[1].id;

      const h1 = document.getElementById('h2h-p1');
      const h2 = document.getElementById('h2h-p2');
      if (h1.value === h2.value) h2.value = sortedPlayers[1].id;
    }

    if (sortedFighters.length >= 2) {
      const f1Sel = document.getElementById('t1-f1');
      const f2Sel = document.getElementById('t2-f1');
      if (f1Sel.value === f2Sel.value) f2Sel.value = sortedFighters[1].id;
    }
  }

  function updateArenaTeamCards() {
    const pMap = new Map(state.players.map((p) => [p.id, p]));
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));

    [1, 2].forEach((teamNum) => {
      const fId = document.getElementById(`t${teamNum}-f1`).value;
      const pId = document.getElementById(`t${teamNum}-p1`).value;
      const theme = UnmatchedThemes.getTheme(fId);
      const fighter = fMap.get(fId);
      const player = pMap.get(pId);

      const box = document.getElementById(`team-box-${teamNum}`);
      box.style.setProperty('--team-color', theme.primary);

      document.getElementById(`t${teamNum}-watermark`).innerHTML = theme.emblem;

      const badge = document.getElementById(`t${teamNum}-badge`);
      badge.innerHTML = fighter
        ? `${theme.emblem}<span>${esc(fighter.name)}</span>`
        : `<span>${t('selectFighterBadge')}</span>`;

      const preview = document.getElementById(`t${teamNum}-player-preview`);
      if (player) {
        const elo = state.mode === '1v1' ? player.elo1v1 : player.elo2v2;
        preview.innerHTML = `
          ${UnmatchedAvatars.renderHTML(player.avatarId, 'av-sm')}
          <strong style="color:var(--text)">${esc(player.name)}</strong>
          <span style="margin-inline-start:auto;color:var(--accent);font-weight:800;">Elo ${elo}</span>
        `;
      } else {
        preview.innerHTML = `<span>${t('noPlayersPreview')}</span>`;
      }
    });
  }

  function renderLeaderboard() {
    const list = document.getElementById('rank-list');
    if (state.rankTab === 'fighters') {
      const sorted = [...state.fighters].sort((a, b) => b.elo - a.elo);
      list.innerHTML = sorted.map((f, idx) => {
        const theme = UnmatchedThemes.getTheme(f.id);
        const wr = f.games ? Math.round((f.wins / f.games) * 100) : 0;
        const topClass = idx < 3 ? `top-${idx + 1}` : '';
        return `
          <div class="rank-item" style="--item-accent:${theme.primary}" data-type="fighter" data-id="${esc(f.id)}">
            <div class="rank-left">
              <div class="rank-num ${topClass}">${idx + 1}</div>
              <div class="fighter-crest-badge">${theme.emblem}</div>
              <div>
                <div class="rank-name">
                  <span>${esc(f.name)}</span>
                  <span class="role-chip">${f.role === 'Melee' ? '⚔️ Melee' : '🏹 Ranged'}</span>
                </div>
                <div class="rank-sub">${esc(f.setName)} • ${f.games} ${esc(t('gamesWord'))} (${wr}% ${esc(t('winRateShort'))})</div>
              </div>
            </div>
            <div>
              <div class="elo-pill" style="color:${theme.accent}">${f.elo}</div>
              <div class="elo-sub">${t('detailsThemeHint')}</div>
            </div>
          </div>
        `;
      }).join('');
    } else {
      const modeKey = state.rankTab === 'p1v1' ? '1v1' : (state.rankTab === 'p2v2' ? '2v2' : 'ffa');
      if (state.players.length === 0) {
        list.innerHTML = `<div class="empty-state">${t('noPlayersRank')}</div>`;
        return;
      }
      const getElo = (p) => modeKey === '1v1' ? p.elo1v1 : (modeKey === '2v2' ? p.elo2v2 : (p.eloFFA ?? 1200));
      const getGames = (p) => modeKey === '1v1' ? p.games1v1 : (modeKey === '2v2' ? p.games2v2 : (p.gamesFFA || 0));
      const getWins = (p) => modeKey === '1v1' ? p.wins1v1 : (modeKey === '2v2' ? p.wins2v2 : (p.winsFFA || 0));

      const sorted = [...state.players].sort((a, b) => getElo(b) - getElo(a));
      list.innerHTML = sorted.map((p, idx) => {
        const games = getGames(p);
        const wins = getWins(p);
        const elo = getElo(p);
        const wr = games ? Math.round((wins / games) * 100) : 0;
        const topClass = idx < 3 ? `top-${idx + 1}` : '';
        const av = UnmatchedAvatars.getById(p.avatarId);
        return `
          <div class="rank-item" style="--item-accent:${av.ring}" data-type="player" data-mode="${esc(modeKey)}" data-id="${esc(p.id)}">
            <div class="rank-left">
              <div class="rank-num ${topClass}">${idx + 1}</div>
              ${UnmatchedAvatars.renderHTML(p.avatarId, 'av-md')}
              <div>
                <div class="rank-name">${esc(p.name)}</div>
                <div class="rank-sub">${games} ${t('gamesWord')} • ${wins} ${t('winsWord')} (${wr}%)</div>
              </div>
            </div>
            <div>
              <div class="elo-pill">${elo}</div>
              <div class="elo-sub">${t('profileChartHint')}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    list.querySelectorAll('.rank-item').forEach((el) => {
      el.addEventListener('click', () => {
        if (el.dataset.type === 'player') {
          openPlayerModal(el.dataset.id, el.dataset.mode);
        } else {
          openFighterModal(el.dataset.id);
        }
      });
    });
  }

  function openPlayerModal(playerId, mode) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return;

    const matchMap = new Map(state.matches.map((m) => [m.id, m]));
    const fighterMap = new Map(state.fighters.map((f) => [f.id, f]));

    const myParts = state.participants
      .filter((pt) => {
        if (pt.playerId !== playerId) return false;
        const mMode = matchMap.get(pt.matchId)?.mode;
        return mode === 'ffa' ? isFFAMode(mMode) : mMode === mode;
      })
      .sort((a, b) => (matchMap.get(a.matchId)?.timestamp || 0) - (matchMap.get(b.matchId)?.timestamp || 0));

    const fCounts = {};
    myParts.forEach((pt) => { fCounts[pt.fighterId] = (fCounts[pt.fighterId] || 0) + 1; });
    const favEntry = Object.entries(fCounts).sort((a, b) => b[1] - a[1])[0];
    const favName = favEntry ? (fighterMap.get(favEntry[0])?.name || '-') : '-';

    const elo = mode === '1v1' ? player.elo1v1 : (mode === '2v2' ? player.elo2v2 : (player.eloFFA ?? 1200));
    const games = mode === '1v1' ? player.games1v1 : (mode === '2v2' ? player.games2v2 : (player.gamesFFA || 0));
    const wins = mode === '1v1' ? player.wins1v1 : (mode === '2v2' ? player.wins2v2 : (player.winsFFA || 0));
    const wr = games ? Math.round((wins / games) * 100) : 0;

    document.getElementById('modal-title').textContent = t('profileTitle', { name: player.name, mode });
    document.getElementById('modal-body').innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
        ${UnmatchedAvatars.renderHTML(player.avatarId, 'av-lg')}
        <div>
          <div style="font-size:1.1rem;font-weight:900;">${esc(player.name)}</div>
          <div style="font-size:0.78rem;color:var(--muted);">${t('favFighterLabel')} <strong style="color:var(--text)">${esc(favName)}</strong></div>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val">${elo}</div><div class="stat-lbl">${t('currentEloLbl')}</div></div>
        <div class="stat-box"><div class="stat-val">${wr}%</div><div class="stat-lbl">${t('winRateLbl', { w: wins, g: games })}</div></div>
        <div class="stat-box"><div class="stat-val">${games}</div><div class="stat-lbl">${t('totalGamesLbl')}</div></div>
      </div>
      <div style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">${t('eloTrendLbl')}</div>
      <div id="modal-chart"></div>
      <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px;">
        <label>${t('changePlayerAvatarLbl')}</label>
        <div class="avatar-picker-grid" id="modal-avatar-picker"></div>
      </div>
    `;

    const points = myParts.map((pt, i) => ({ label: t('chartMatch', { n: i + 1 }), value: pt.eloAfter }));
    EloChart.renderSVG(document.getElementById('modal-chart'), points, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e8b954');

    const picker = document.getElementById('modal-avatar-picker');
    picker.innerHTML = UnmatchedAvatars.getAll().map((av) => `
      <button type="button" class="avatar-option ${av.id === player.avatarId ? 'selected' : ''}" data-av="${av.id}" title="${UnmatchedAvatars.getName(av)}">
        ${UnmatchedAvatars.renderHTML(av.id, 'av-md')}
      </button>
    `).join('');

    picker.querySelectorAll('.avatar-option').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await UnmatchedDB.updatePlayerAvatar(player.id, btn.dataset.av);
        await refreshState();
        openPlayerModal(player.id, mode);
        toast(t('toastAvatarUpdated'));
      });
    });

    document.getElementById('detail-modal').classList.add('open');
  }

  function openFighterModal(fighterId) {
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
          <div class="fighter-crest-badge" style="--item-accent:${theme.accent};width:48px;height:48px;">${theme.emblem}</div>
          <div>
            <div style="font-weight:900;font-size:1.05rem;">${esc(fighter.name)}</div>
            <div style="font-size:0.76rem;color:var(--muted);">${esc(fighter.setName)} • ${esc(UnmatchedThemes.getSubtitle(theme))}</div>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-apply-fighter-theme" style="background:${theme.primary}">${t('applyThemeBtn')}</button>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val" style="color:${theme.accent}">${fighter.elo}</div><div class="stat-lbl">Fighter Elo</div></div>
        <div class="stat-box"><div class="stat-val">${wr}%</div><div class="stat-lbl">${t('winRateLbl', { w: fighter.wins, g: fighter.games })}</div></div>
        <div class="stat-box"><div class="stat-val" style="font-size:0.9rem">${esc(fighter.role)}</div><div class="stat-lbl">${t('combatStyleLbl')}</div></div>
      </div>
      <div style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">${t('fighterEloTrendLbl')}</div>
      <div id="modal-chart"></div>
    `;

    document.getElementById('btn-apply-fighter-theme').addEventListener('click', () => {
      const applied = UnmatchedThemes.applyGlobalTheme(fighter.id);
      state.activeThemeId = applied.id;
      toast(t('toastThemeApplied', { name: applied.name }));
    });

    const points = myParts.map((pt, i) => ({ label: t('chartMatch', { n: i + 1 }), value: pt.fighterEloAfter }));
    EloChart.renderSVG(document.getElementById('modal-chart'), points, theme.accent);
    document.getElementById('detail-modal').classList.add('open');
  }

  function renderAnalytics() {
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
      <div class="stat-box"><div class="stat-val">${totalMatches}</div><div class="stat-lbl">${t('totalMatchesLbl')}</div></div>
      <div class="stat-box"><div class="stat-val">${state.players.length}</div><div class="stat-lbl">${t('totalPlayersLbl')}</div></div>
      <div class="stat-box"><div class="stat-val">${firstWr}</div><div class="stat-lbl">${t('firstPlayerWrLbl')}</div></div>
    `;

    renderH2H();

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
      synEl.innerHTML = `<div class="empty-state">${t('no2v2Matches')}</div>`;
    } else {
      synEl.innerHTML = duoArr.slice(0, 6).map((d) => {
        const n1 = fighterMap.get(d.ids[0])?.name || '?';
        const n2 = fighterMap.get(d.ids[1])?.name || '?';
        const t1 = UnmatchedThemes.getTheme(d.ids[0]);
        const wr = Math.round((d.wins / d.games) * 100);
        return `
          <div class="rank-item" style="cursor:default;--item-accent:${t1.primary};">
            <div>
              <div class="rank-name">${esc(n1)} + ${esc(n2)}</div>
              <div class="rank-sub">${d.games} ${t('gamesWord')} • ${d.wins} ${t('winsWord')}</div>
            </div>
            <div class="elo-pill">${wr}%</div>
          </div>
        `;
      }).join('');
    }

    const mapEl = document.getElementById('map-stats-list');
    const playedMaps = state.maps.filter((m) => m.games > 0).sort((a, b) => b.games - a.games);
    if (playedMaps.length === 0) {
      mapEl.innerHTML = `<div class="empty-state">${t('noMapMatches')}</div>`;
    } else {
      mapEl.innerHTML = playedMaps.map((m) => {
        const mMatches = state.matches.filter((x) => x.mapId === m.id);
        const mFirst = mMatches.filter((x) => x.firstPlayerTeam);
        const mFirstWins = mFirst.filter((x) => x.firstPlayerTeam === x.winnerTeam).length;
        const fWr = mFirst.length ? t('mapFirstWr', { wr: Math.round((mFirstWins / mFirst.length) * 100) }) : t('mapNoTurnStat');
        return `
          <div class="rank-item" style="cursor:default;">
            <div>
              <div class="rank-name">🗺️ ${esc(m.name)}</div>
              <div class="rank-sub">${esc(m.setName)} • ${esc(fWr)}</div>
            </div>
            <div class="elo-pill" style="font-size:0.9rem;">${m.games} ${t('gamesWord')}</div>
          </div>
        `;
      }).join('');
    }
  }

  function renderH2H() {
    const p1Id = document.getElementById('h2h-p1').value;
    const p2Id = document.getElementById('h2h-p2').value;
    const resEl = document.getElementById('h2h-result');
    if (!p1Id || !p2Id || p1Id === p2Id) {
      resEl.innerHTML = `<div class="empty-state">${t('h2hPickTwo')}</div>`;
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
          <div style="font-size:0.74rem;color:var(--muted);margin-top:4px;">${total} ${t('h2hMatchesWord')}</div>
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

  function renderHistory() {
    const el = document.getElementById('history-list');
    document.getElementById('history-count').textContent = t('historyCount', { n: state.matches.length });
    if (state.matches.length === 0) {
      el.innerHTML = `<div class="empty-state">${t('noHistory')}</div>`;
      return;
    }

    const pMap = new Map(state.players.map((p) => [p.id, p]));
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));
    const mMap = new Map(state.maps.map((m) => [m.id, m]));
    const dateLocale = UnmatchedI18n.getLang() === 'fa' ? 'fa-IR' : 'en-US';

    el.innerHTML = state.matches.map((match) => {
      const pts = state.participants.filter((pt) => pt.matchId === match.id);
      const t1 = pts.filter((pt) => pt.team === 1);
      const t2 = pts.filter((pt) => pt.team === 2);
      const dateStr = new Date(match.timestamp).toLocaleDateString(dateLocale);
      const mapName = mMap.get(match.mapId)?.name || t('unknownMap');

      const renderTeamRow = (teamPts, isWin) => {
        const members = teamPts.map((pt) => {
          const p = pMap.get(pt.playerId);
          const f = fMap.get(pt.fighterId);
          return `
            <span style="display:inline-flex;align-items:center;gap:6px;">
              ${UnmatchedAvatars.renderHTML(p?.avatarId, 'av-sm')}
              <span><strong>${esc(p?.name || '?')}</strong> <span style="color:var(--muted)">(${esc(f?.name || '?')})</span></span>
            </span>
          `;
        }).join(' <span style="color:var(--muted)">+</span> ');

        const deltas = teamPts.map((pt) => {
          const d = pt.eloAfter - pt.eloBefore;
          return `<span class="${d >= 0 ? 'delta-pos' : 'delta-neg'}">${d >= 0 ? '+' : ''}${d}</span>`;
        }).join(' / ');

        return `
          <div class="match-row ${isWin ? 'winner' : ''}">
            <div class="match-participants">${isWin ? '🏆' : ''} ${members}</div>
            <span dir="ltr">${deltas}</span>
          </div>
        `;
      };

      let rowsHTML = '';
      if (isFFAMode(match.mode)) {
        const medals = ['🥇', '🥈', '🥉', '4️⃣'];
        const sortedPts = [...pts].sort((a, b) => (a.placement || 9) - (b.placement || 9));
        rowsHTML = sortedPts.map((pt) => {
          const p = pMap.get(pt.playerId);
          const f = fMap.get(pt.fighterId);
          const pl = pt.placement || (pt.isWinner ? 1 : 2);
          const d = pt.eloAfter - pt.eloBefore;
          return `
            <div class="match-row ${pl === 1 ? 'winner' : ''}">
              <div class="match-participants">
                <span class="ffa-place-pill">${medals[pl - 1] || `#${pl}`}</span>
                ${UnmatchedAvatars.renderHTML(p?.avatarId, 'av-sm')}
                <span><strong>${esc(p?.name || '?')}</strong> <span style="color:var(--muted)">(${esc(f?.name || '?')})</span></span>
              </div>
              <span dir="ltr" class="${d >= 0 ? 'delta-pos' : 'delta-neg'}">${d >= 0 ? '+' : ''}${d}</span>
            </div>
          `;
        }).join('');
      } else {
        rowsHTML = renderTeamRow(t1, match.winnerTeam === 1) + renderTeamRow(t2, match.winnerTeam === 2);
      }

      const modeBadge = match.mode === 'ffa3' ? '3P FFA' : (match.mode === 'ffa4' ? '4P FFA' : match.mode);
      return `
        <div class="match-card">
          <div class="match-meta">
            <span>${esc(modeBadge)} • 🗺️ ${esc(mapName)}</span>
            <span>${dateStr}</span>
          </div>
          ${rowsHTML}
          ${match.notes ? `<div style="font-size:0.78rem;color:var(--muted);margin-top:8px;">📝 ${esc(match.notes)}</div>` : ''}
          <div style="text-align:end;margin-top:8px;">
            <button type="button" class="btn btn-danger btn-sm btn-del-match" data-id="${esc(match.id)}">${t('deleteBtn')}</button>
          </div>
        </div>
      `;
    }).join('');

    el.querySelectorAll('.btn-del-match').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (confirm(t('confirmDeleteMatch'))) {
          await UnmatchedDB.deleteMatch(btn.dataset.id);
          await refreshState();
          toast(t('toastMatchDeleted'));
        }
      });
    });
  }

  function renderNewPlayerAvatarPicker() {
    const el = document.getElementById('new-player-avatar-picker');
    el.innerHTML = UnmatchedAvatars.getAll().map((av) => `
      <button type="button" class="avatar-option ${av.id === state.selectedNewAvatar ? 'selected' : ''}" data-av="${av.id}" title="${UnmatchedAvatars.getName(av)}">
        ${UnmatchedAvatars.renderHTML(av.id, 'av-md')}
      </button>
    `).join('');

    el.querySelectorAll('.avatar-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedNewAvatar = btn.dataset.av;
        renderNewPlayerAvatarPicker();
      });
    });
  }

  function renderManagePlayers() {
    const el = document.getElementById('manage-players-list');
    if (state.players.length === 0) {
      el.innerHTML = `<div class="empty-state">${t('noPlayersYet')}</div>`;
      return;
    }
    el.innerHTML = state.players.map((p) => `
      <div class="rank-item" data-edit-player="${esc(p.id)}">
        <div class="rank-left">
          ${UnmatchedAvatars.renderHTML(p.avatarId, 'av-md')}
          <div>
            <div class="rank-name">${esc(p.name)}</div>
            <div class="rank-sub">1v1: ${p.elo1v1} • 2v2: ${p.elo2v2} • FFA: ${p.eloFFA ?? 1200}</div>
          </div>
        </div>
        <span class="btn btn-secondary btn-sm">${t('changeAvatarBtn')}</span>
      </div>
    `).join('');

    el.querySelectorAll('[data-edit-player]').forEach((item) => {
      item.addEventListener('click', () => openPlayerModal(item.dataset.editPlayer, '1v1'));
    });
  }

  function renderThemeGallery() {
    const grid = document.getElementById('theme-gallery-grid');
    const themes = UnmatchedThemes.getAllThemes();
    grid.innerHTML = themes.map((th) => `
      <button type="button" class="theme-card ${th.id === state.activeThemeId ? 'active' : ''}"
        data-theme-id="${th.id}"
        style="--t-primary:${th.primary};--t-accent:${th.accent};--t-bg:${th.bgTint};--t-surface:${th.surface2Tint};--t-border:${th.borderTint};--t-glow:${th.glow};">
        <div class="theme-card-icon">${th.emblem}</div>
        <div class="theme-card-name">${th.name}</div>
        <div class="theme-card-sub">${UnmatchedThemes.getSubtitle(th)}</div>
        <div class="theme-swatches">
          <span style="background:${th.primary}"></span>
          <span style="background:${th.secondary}"></span>
          <span style="background:${th.accent}"></span>
        </div>
      </button>
    `).join('');

    grid.querySelectorAll('.theme-card').forEach((card) => {
      card.addEventListener('click', () => {
        const applied = UnmatchedThemes.applyGlobalTheme(card.dataset.themeId);
        state.activeThemeId = applied.id;
        renderThemeGallery();
        toast(t('toastThemeApplied', { name: applied.name }));
      });
    });
  }


  // --- Draft & Randomizer Controller ---

  function getUniqueSets() {
    return [...new Set(state.fighters.map((f) => f.setName))];
  }

  function getRecentFighterIds(lastNMatches = 2) {
    const recentMatchIds = new Set(state.matches.slice(0, lastNMatches).map((m) => m.id));
    return [...new Set(state.participants.filter((pt) => recentMatchIds.has(pt.matchId)).map((pt) => pt.fighterId))];
  }

  function getFilteredDraftPool() {
    const allSets = getUniqueSets();
    if (!state.draft.allowedSets) {
      state.draft.allowedSets = new Set(allSets);
    }
    const antiRepeat = document.getElementById('draft-antirepeat')?.checked;
    const excludedIds = antiRepeat ? getRecentFighterIds(2) : [];
    return UnmatchedDraft.filterPool(state.fighters, {
      allowedSets: [...state.draft.allowedSets],
      excludedIds
    });
  }

  function renderDraftSetup() {
    const chipsEl = document.getElementById('draft-set-chips');
    if (!chipsEl) return;
    const allSets = getUniqueSets();
    if (!state.draft.allowedSets) {
      state.draft.allowedSets = new Set(allSets);
      state.draft._knownSets = new Set(allSets);
    } else {
      if (!state.draft._knownSets) state.draft._knownSets = new Set(allSets);
      allSets.forEach((s) => {
        if (!state.draft._knownSets.has(s)) {
          state.draft._knownSets.add(s);
          state.draft.allowedSets.add(s);
        }
      });
    }

    chipsEl.innerHTML = allSets.map((setName) => `
      <button type="button" class="set-chip ${state.draft.allowedSets.has(setName) ? 'active' : ''}" data-set="${esc(setName)}">
        ${esc(setName)}
      </button>
    `).join('');

    chipsEl.querySelectorAll('.set-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = btn.dataset.set;
        if (state.draft.allowedSets.has(s)) state.draft.allowedSets.delete(s);
        else state.draft.allowedSets.add(s);
        renderDraftSetup();
      });
    });

    const pool = getFilteredDraftPool();
    document.getElementById('draft-pool-count').textContent = t('draftPoolCount', { n: pool.length });
    document.getElementById('wrap-draft-balanced').classList.toggle('hidden', state.draft.format !== 'quick');
  }

  function renderFighterCardHTML(fighter, { extraClass = '', tagHTML = '', disabled = false, dataAttrs = '' } = {}) {
    const th = UnmatchedThemes.getTheme(fighter.id);
    return `
      <button type="button" class="draft-fcard ${extraClass}" ${disabled ? 'disabled' : ''} ${dataAttrs}
        style="--f-accent:${th.accent};--f-bg:${th.bgTint};--f-surface:${th.surface2Tint};--f-border:${th.borderTint};--f-glow:${th.glow};">
        ${tagHTML}
        <div class="draft-fcard-icon">${th.emblem}</div>
        <div class="draft-fcard-name">${esc(fighter.name)}</div>
        <div class="draft-fcard-sub">Elo ${esc(fighter.elo)} • ${esc(fighter.role)}</div>
      </button>
    `;
  }

  function startDraft() {
    const pool = getFilteredDraftPool();
    const mode = state.draft.mode;
    const fmt = state.draft.format;

    state.draft.quickResult = null;
    state.draft.pick3Deal = null;
    state.draft.banPickSession = null;

    try {
      if (fmt === 'quick') {
        const balanced = document.getElementById('draft-balanced').checked;
        state.draft.quickResult = UnmatchedDraft.quickRandomize(pool, state.maps, { mode, balanced });
      } else if (fmt === 'pick3') {
        state.draft.pick3Deal = UnmatchedDraft.dealPickOfThree(pool, state.maps, { mode });
      } else if (fmt === 'banpick') {
        state.draft.banPickSession = UnmatchedDraft.createBanPickSession(pool, state.maps, { mode });
      }
      renderDraftStage();
      document.getElementById('draft-stage-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      const m = /NEED_(\d+)_FIGHTERS/.exec(err.message || '');
      const needed = m ? m[1] : 2;
      toast(t('draftErrPool', { n: needed }), true);
    }
  }

  function handoffDraftToLog({ mode, team1Ids = [], team2Ids = [], ffaIds = [], mapId, firstPlayerTeam }) {
    state.mode = mode;
    document.querySelectorAll('#mode-selector button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    updateModeLabels();

    if (isFFAMode(mode)) {
      renderFFAArenaSlots(ffaIds);
    } else {
      const is2v2 = mode === '2v2';
      if (team1Ids[0]) document.getElementById('t1-f1').value = team1Ids[0];
      if (team2Ids[0]) document.getElementById('t2-f1').value = team2Ids[0];
      if (is2v2) {
        if (team1Ids[1]) document.getElementById('t1-f2').value = team1Ids[1];
        if (team2Ids[1]) document.getElementById('t2-f2').value = team2Ids[1];
      }
      updateArenaTeamCards();
    }

    if (mapId) document.getElementById('match-map').value = mapId;
    if (firstPlayerTeam) document.getElementById('match-first').value = String(firstPlayerTeam);

    switchTab('tab-log');
    toast(t('draftHandoffToast'));
  }

  function renderDraftStage() {
    const card = document.getElementById('draft-stage-card');
    const body = document.getElementById('draft-stage-body');
    if (!card || !body) return;

    const { quickResult, pick3Deal, banPickSession } = state.draft;
    if (!quickResult && !pick3Deal && !banPickSession) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');

    if (quickResult) {
      const r = quickResult;
      const ffa = isFFAMode(r.mode);
      const firstLbl = ffa
        ? t('ffaPlayerSlot', { n: r.firstPlayerTeam })
        : (r.firstPlayerTeam === 1 ? t('firstTeam1') : t('firstTeam2'));

      const cardsHTML = ffa
        ? `<div class="draft-fighter-grid">
            ${r.ffaFighters.map((f, idx) => renderFighterCardHTML(f, {
              extraClass: `picked-${idx + 1}`,
              tagHTML: `<span class="draft-tag t${idx + 1}">${t('draftPickedPlayerTag', { team: idx + 1 })}</span>`,
              disabled: true
            })).join('')}
          </div>`
        : `<div class="draft-vs-grid">
            <div class="draft-team-panel">
              <div style="font-weight:800;margin-bottom:10px;color:var(--primary)">${r.mode === '2v2' ? t('team1Label') : t('fighter1Label')}</div>
              <div class="draft-fighter-grid" style="margin:0;">
                ${r.team1Fighters.map((f) => renderFighterCardHTML(f, { extraClass: 'picked-1', disabled: true })).join('')}
              </div>
            </div>
            <div class="draft-team-panel team-2">
              <div style="font-weight:800;margin-bottom:10px;color:var(--accent)">${r.mode === '2v2' ? t('team2Label') : t('fighter2Label')}</div>
              <div class="draft-fighter-grid" style="margin:0;">
                ${r.team2Fighters.map((f) => renderFighterCardHTML(f, { extraClass: 'picked-2', disabled: true })).join('')}
              </div>
            </div>
          </div>`;

      body.innerHTML = `
        <div class="draft-meta-bar">
          <span>🗺️ <strong>${esc(r.map ? r.map.name : t('unknownMap'))}</strong></span>
          <span>🪙 ${t('draftCoinFlip')} <strong>${firstLbl}</strong></span>
          <span>⚖️ ${ffa ? t('draftEloSpread') : t('draftEloDiff')} <strong>${r.eloDiff}</strong></span>
        </div>
        ${cardsHTML}
        <div class="grid-2">
          <button type="button" class="btn btn-secondary" id="btn-draft-reroll">${t('draftRerollBtn')}</button>
          <button type="button" class="btn btn-primary" id="btn-draft-handoff">${t('draftSendBtn')}</button>
        </div>
      `;

      document.getElementById('btn-draft-reroll').addEventListener('click', startDraft);
      document.getElementById('btn-draft-handoff').addEventListener('click', () => {
        handoffDraftToLog({
          mode: r.mode,
          team1Ids: r.team1Fighters.map((f) => f.id),
          team2Ids: r.team2Fighters.map((f) => f.id),
          ffaIds: (r.ffaFighters || []).map((f) => f.id),
          mapId: r.map?.id,
          firstPlayerTeam: r.firstPlayerTeam
        });
      });
      return;
    }

    if (pick3Deal) {
      const d = pick3Deal;
      const ffa = isFFAMode(d.mode);
      const firstLbl = ffa
        ? t('ffaPlayerSlot', { n: d.firstPlayerTeam })
        : (d.firstPlayerTeam === 1 ? t('firstTeam1') : t('firstTeam2'));
      const allSelected = d.slots.every((s) => Boolean(s.selectedId));

      body.innerHTML = `
        <div class="draft-meta-bar">
          <span>🗺️ <strong>${esc(d.map ? d.map.name : t('unknownMap'))}</strong></span>
          <span>🪙 ${t('draftCoinFlip')} <strong>${firstLbl}</strong></span>
        </div>
        ${d.slots.map((slot) => {
          const title = ffa
            ? t('ffaPlayerSlot', { n: slot.team })
            : (slot.team === 1 ? t('draftTeam1Slot', { n: slot.slotIndex + 1 }) : t('draftTeam2Slot', { n: slot.slotIndex + 1 }));
          return `
            <div class="pick3-slot-box">
              <div class="pick3-slot-title">${title}</div>
              <div class="draft-fighter-grid" style="margin:0;">
                ${slot.options.map((f) => {
                  const isPicked = slot.selectedId === f.id;
                  const cls = isPicked ? `picked-${slot.team}` : '';
                  const tagText = ffa ? t('draftPickedPlayerTag', { team: slot.team }) : t('draftPickedTag', { team: slot.team });
                  const tag = isPicked ? `<span class="draft-tag t${slot.team}">${tagText}</span>` : '';
                  return renderFighterCardHTML(f, {
                    extraClass: cls,
                    tagHTML: tag,
                    dataAttrs: `data-pick3-slot="${esc(slot.id)}" data-fid="${esc(f.id)}"`
                  });
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
        <div class="grid-2">
          <button type="button" class="btn btn-secondary" id="btn-draft-reroll">${t('draftRerollBtn')}</button>
          <button type="button" class="btn btn-primary" id="btn-draft-handoff" ${allSelected ? '' : 'style="opacity:0.6"'}>${t('draftSendBtn')}</button>
        </div>
      `;

      body.querySelectorAll('[data-pick3-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slot = d.slots.find((s) => s.id === btn.dataset.pick3Slot);
          if (slot) slot.selectedId = btn.dataset.fid;
          renderDraftStage();
        });
      });

      document.getElementById('btn-draft-reroll').addEventListener('click', startDraft);
      document.getElementById('btn-draft-handoff').addEventListener('click', () => {
        if (!d.slots.every((s) => Boolean(s.selectedId))) {
          return toast(t('draftErrSelectAll'), true);
        }
        if (ffa) {
          handoffDraftToLog({
            mode: d.mode,
            ffaIds: d.slots.map((s) => s.selectedId),
            mapId: d.map?.id,
            firstPlayerTeam: d.firstPlayerTeam
          });
        } else {
          const t1Ids = d.slots.filter((s) => s.team === 1).map((s) => s.selectedId);
          const t2Ids = d.slots.filter((s) => s.team === 2).map((s) => s.selectedId);
          handoffDraftToLog({
            mode: d.mode,
            team1Ids: t1Ids,
            team2Ids: t2Ids,
            mapId: d.map?.id,
            firstPlayerTeam: d.firstPlayerTeam
          });
        }
      });
      return;
    }

    if (banPickSession) {
      const s = banPickSession;
      const ffa = isFFAMode(s.mode);
      const done = UnmatchedDraft.isSessionComplete(s);
      const firstLbl = ffa
        ? t('ffaPlayerSlot', { n: s.firstPlayerTeam })
        : (s.firstPlayerTeam === 1 ? t('firstTeam1') : t('firstTeam2'));
      let bannerText = t('draftComplete');
      if (!done) {
        const cur = s.steps[s.stepIndex];
        if (ffa) {
          bannerText = cur.action === 'ban'
            ? t('draftStepBanPlayer', { team: cur.team })
            : t('draftStepPickPlayer', { team: cur.team });
        } else {
          bannerText = cur.action === 'ban'
            ? t('draftStepBan', { team: cur.team })
            : t('draftStepPick', { team: cur.team });
        }
      }

      body.innerHTML = `
        <div class="draft-banner">
          <span>${bannerText} (${Math.min(s.stepIndex + (done ? 0 : 1), s.steps.length)}/${s.steps.length})</span>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-draft-undo" ${s.stepIndex === 0 ? 'disabled' : ''}>${t('draftUndoBtn')}</button>
        </div>
        <div class="draft-meta-bar">
          <span>🗺️ <strong>${esc(s.map ? s.map.name : t('unknownMap'))}</strong></span>
          <span>🪙 ${t('draftCoinFlip')} <strong>${firstLbl}</strong></span>
        </div>
        <div class="draft-fighter-grid">
          ${s.pool.map((f) => {
            const isBan = s.bannedIds.includes(f.id);
            let pickedBy = 0;
            for (let slot = 1; slot <= 4; slot++) {
              if ((s.picksBySlot[slot] || []).includes(f.id)) {
                pickedBy = slot;
                break;
              }
            }
            let cls = '';
            let tag = '';
            if (isBan) {
              cls = 'banned';
              tag = `<span class="draft-tag ban">${t('draftBannedTag')}</span>`;
            } else if (pickedBy > 0) {
              cls = `picked-${pickedBy}`;
              const lbl = ffa ? t('draftPickedPlayerTag', { team: pickedBy }) : t('draftPickedTag', { team: pickedBy });
              tag = `<span class="draft-tag t${pickedBy}">${lbl}</span>`;
            }
            return renderFighterCardHTML(f, {
              extraClass: cls,
              tagHTML: tag,
              disabled: done || isBan || pickedBy > 0,
              dataAttrs: `data-bp-fid="${esc(f.id)}"`
            });
          }).join('')}
        </div>
        ${done ? `
          <div class="grid-2">
            <button type="button" class="btn btn-secondary" id="btn-draft-reroll">${t('draftRerollBtn')}</button>
            <button type="button" class="btn btn-primary" id="btn-draft-handoff">${t('draftSendBtn')}</button>
          </div>
        ` : ''}
      `;

      document.getElementById('btn-draft-undo').addEventListener('click', () => {
        state.draft.banPickSession = UnmatchedDraft.undoBanPickStep(state.draft.banPickSession);
        renderDraftStage();
      });

      body.querySelectorAll('[data-bp-fid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.draft.banPickSession = UnmatchedDraft.applyBanPickStep(state.draft.banPickSession, btn.dataset.bpFid);
          renderDraftStage();
        });
      });

      if (done) {
        document.getElementById('btn-draft-reroll').addEventListener('click', startDraft);
        document.getElementById('btn-draft-handoff').addEventListener('click', () => {
          if (ffa) {
            const count = getFFACount(s.mode);
            const ffaIds = Array.from({ length: count }, (_, idx) => (s.picksBySlot[idx + 1] || [])[0]);
            handoffDraftToLog({
              mode: s.mode,
              ffaIds,
              mapId: s.map?.id,
              firstPlayerTeam: s.firstPlayerTeam
            });
          } else {
            handoffDraftToLog({
              mode: s.mode,
              team1Ids: s.team1Ids,
              team2Ids: s.team2Ids,
              mapId: s.map?.id,
              firstPlayerTeam: s.firstPlayerTeam
            });
          }
        });
      }
    }
  }

  // --- Event Listeners ---

  document.getElementById('btn-toggle-lang').addEventListener('click', () => {
    UnmatchedI18n.toggleLang();
    renderAllDynamicViews();
  });

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('btn-open-themes').addEventListener('click', () => {
    renderThemeGallery();
    document.getElementById('theme-modal').classList.add('open');
  });

  document.getElementById('btn-close-theme-modal').addEventListener('click', () => {
    document.getElementById('theme-modal').classList.remove('open');
  });

  document.getElementById('theme-modal').addEventListener('click', (e) => {
    if (e.target.id === 'theme-modal') e.target.classList.remove('open');
  });

  document.querySelectorAll('#mode-selector button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#mode-selector button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.mode = btn.dataset.mode;
      updateModeLabels();
      updateArenaTeamCards();
    });
  });

  ['t1-p1', 't1-f1', 't2-p1', 't2-f1'].forEach((id) => {
    document.getElementById(id).addEventListener('change', updateArenaTeamCards);
  });

  [1, 2].forEach((teamNum) => {
    document.getElementById(`win-btn-${teamNum}`).addEventListener('click', () => {
      state.winnerTeam = teamNum;
      document.getElementById('win-btn-1').className = `winner-btn ${teamNum === 1 ? 'selected-1' : ''}`;
      document.getElementById('win-btn-2').className = `winner-btn ${teamNum === 2 ? 'selected-2' : ''}`;
    });
  });

  document.getElementById('btn-save-match').addEventListener('click', async () => {
    const needed = UnmatchedDraft.getPlayerCount(state.mode);
    if (state.players.length < needed) {
      return toast(t('errMinPlayers', { mode: state.mode.toUpperCase(), n: needed }), true);
    }

    const firstVal = document.getElementById('match-first').value;
    let res;

    if (isFFAMode(state.mode)) {
      const count = getFFACount(state.mode);
      const ffaEntries = [];
      for (let i = 1; i <= count; i++) {
        ffaEntries.push({
          playerId: document.getElementById(`ffa-p${i}`).value,
          fighterId: document.getElementById(`ffa-f${i}`).value,
          placement: Number(document.getElementById(`ffa-place${i}`).value)
        });
      }
      const allPIds = ffaEntries.map((x) => x.playerId);
      if (new Set(allPIds).size !== allPIds.length) {
        return toast(t('errDupPlayer'), true);
      }
      if (!ffaEntries.some((x) => x.placement === 1)) {
        return toast(t('errNeedWinner'), true);
      }
      res = await UnmatchedDB.recordMatch({
        mode: state.mode,
        mapId: document.getElementById('match-map').value,
        firstPlayerTeam: firstVal ? Number(firstVal) : null,
        ffaEntries,
        notes: document.getElementById('match-notes').value
      });
    } else {
      const team1 = [{ playerId: document.getElementById('t1-p1').value, fighterId: document.getElementById('t1-f1').value }];
      const team2 = [{ playerId: document.getElementById('t2-p1').value, fighterId: document.getElementById('t2-f1').value }];
      if (state.mode === '2v2') {
        team1.push({ playerId: document.getElementById('t1-p2').value, fighterId: document.getElementById('t1-f2').value });
        team2.push({ playerId: document.getElementById('t2-p2').value, fighterId: document.getElementById('t2-f2').value });
      }
      const allPIds = [...team1, ...team2].map((x) => x.playerId);
      if (new Set(allPIds).size !== allPIds.length) {
        return toast(t('errDupPlayer'), true);
      }
      res = await UnmatchedDB.recordMatch({
        mode: state.mode,
        mapId: document.getElementById('match-map').value,
        firstPlayerTeam: firstVal ? Number(firstVal) : null,
        winnerTeam: state.winnerTeam,
        team1,
        team2,
        notes: document.getElementById('match-notes').value
      });
    }

    document.getElementById('match-notes').value = '';
    await refreshState();

    const pMap = new Map(state.players.map((p) => [p.id, p.name]));
    const summary = res.participants.map((pt) => {
      const d = pt.eloAfter - pt.eloBefore;
      return `${pMap.get(pt.playerId)} ${d >= 0 ? '+' : ''}${d}`;
    }).join(' | ');
    toast(t('toastSaved', { summary }));
  });

  document.querySelectorAll('#rank-selector button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#rank-selector button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.rankTab = btn.dataset.rank;
      renderLeaderboard();
    });
  });

  document.getElementById('h2h-p1').addEventListener('change', renderH2H);
  document.getElementById('h2h-p2').addEventListener('change', renderH2H);

  document.getElementById('btn-close-modal').addEventListener('click', () => {
    document.getElementById('detail-modal').classList.remove('open');
  });
  document.getElementById('detail-modal').addEventListener('click', (e) => {
    if (e.target.id === 'detail-modal') e.target.classList.remove('open');
  });

  document.getElementById('btn-add-player').addEventListener('click', async () => {
    const inp = document.getElementById('new-player-name');
    try {
      await UnmatchedDB.addPlayer(inp.value, state.selectedNewAvatar);
      inp.value = '';
      await refreshState();
      toast(t('toastPlayerAdded'));
    } catch (e) {
      toast(e.message, true);
    }
  });

  document.getElementById('btn-add-fighter').addEventListener('click', async () => {
    const name = document.getElementById('new-fighter-name');
    const set = document.getElementById('new-fighter-set');
    const role = document.getElementById('new-fighter-role');
    try {
      await UnmatchedDB.addFighter(name.value, set.value, role.value);
      name.value = '';
      set.value = '';
      await refreshState();
      toast(t('toastFighterAdded'));
    } catch (e) {
      toast(e.message, true);
    }
  });

  document.getElementById('btn-add-map').addEventListener('click', async () => {
    const name = document.getElementById('new-map-name');
    const set = document.getElementById('new-map-set');
    try {
      await UnmatchedDB.addMap(name.value, set.value);
      name.value = '';
      set.value = '';
      await refreshState();
      toast(t('toastMapAdded'));
    } catch (e) {
      toast(e.message, true);
    }
  });

  document.getElementById('btn-export').addEventListener('click', async () => {
    const data = await UnmatchedDB.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unmatched-elo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast(t('toastExported'));
  });

  document.getElementById('btn-import-trigger').addEventListener('click', () => {
    document.getElementById('import-file').click();
  });

  document.getElementById('import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      await UnmatchedDB.importAll(JSON.parse(text));
      await refreshState();
      toast(t('toastImported'));
    } catch (err) {
      toast(err.message || t('errReadFile'), true);
    }
    e.target.value = '';
  });

  document.getElementById('btn-demo').addEventListener('click', async () => {
    if (confirm(t('confirmDemo'))) {
      await UnmatchedDB.loadDemoData();
      await refreshState();
      toast(t('toastDemoLoaded'));
    }
  });

  document.getElementById('btn-reset').addEventListener('click', async () => {
    if (confirm(t('confirmReset'))) {
      await UnmatchedDB.resetAll();
      await refreshState();
      toast(t('toastReset'));
    }
  });

  // Draft & Randomizer listeners
  document.querySelectorAll('#draft-mode-selector button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#draft-mode-selector button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.draft.mode = btn.dataset.dmode;
      state.draft.quickResult = null;
      state.draft.pick3Deal = null;
      state.draft.banPickSession = null;
      renderDraftStage();
    });
  });

  document.querySelectorAll('#draft-format-selector button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#draft-format-selector button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.draft.format = btn.dataset.fmt;
      state.draft.quickResult = null;
      state.draft.pick3Deal = null;
      state.draft.banPickSession = null;
      renderDraftSetup();
      renderDraftStage();
    });
  });

  document.getElementById('draft-antirepeat').addEventListener('change', renderDraftSetup);
  document.getElementById('btn-start-draft').addEventListener('click', startDraft);

  // Boot
  UnmatchedI18n.init();
  const loadedTheme = UnmatchedThemes.loadSavedTheme();
  state.activeThemeId = loadedTheme.id;
  await UnmatchedDB.initSeedIfNeeded();
  await refreshState();
})();
