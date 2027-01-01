window.LogTab = (function () {
  const { esc, t, icon, isFFAMode, getFFACount, toast, haptic, sound, savePrefs, formatDuration, getRecentFighterIds, renderEmptyState } = ArenaUtils;
  let isSaving = false;

  function ensureSelections(state) {
    const sortedPlayers = [...state.players].sort((a, b) => a.name.localeCompare(b.name));
    const sortedFighters = [...state.fighters].sort((a, b) => a.name.localeCompare(b.name));
    const pIds = new Set(sortedPlayers.map((p) => p.id));
    const fIds = new Set(sortedFighters.map((f) => f.id));

    const l = state.log;
    if (!pIds.has(l.t1p1)) l.t1p1 = sortedPlayers[0]?.id || '';
    if (!pIds.has(l.t2p1) || l.t2p1 === l.t1p1) l.t2p1 = sortedPlayers.find((p) => p.id !== l.t1p1)?.id || sortedPlayers[0]?.id || '';
    if (!pIds.has(l.t1p2)) l.t1p2 = sortedPlayers.find((p) => p.id !== l.t1p1 && p.id !== l.t2p1)?.id || sortedPlayers[2]?.id || '';
    if (!pIds.has(l.t2p2)) l.t2p2 = sortedPlayers.find((p) => p.id !== l.t1p1 && p.id !== l.t2p1 && p.id !== l.t1p2)?.id || sortedPlayers[3]?.id || '';

    if (!fIds.has(l.t1f1)) l.t1f1 = sortedFighters[0]?.id || '';
    if (!fIds.has(l.t2f1) || l.t2f1 === l.t1f1) l.t2f1 = sortedFighters.find((f) => f.id !== l.t1f1)?.id || sortedFighters[0]?.id || '';
    if (!fIds.has(l.t1f2)) l.t1f2 = sortedFighters[2]?.id || sortedFighters[0]?.id || '';
    if (!fIds.has(l.t2f2)) l.t2f2 = sortedFighters[3]?.id || sortedFighters[1]?.id || '';

    // FFA slots (4 max)
    for (let i = 0; i < 4; i++) {
      if (!l.ffa[i]) l.ffa[i] = { playerId: '', fighterId: '', placement: null };
      if (!pIds.has(l.ffa[i].playerId)) l.ffa[i].playerId = sortedPlayers[i]?.id || '';
      if (!fIds.has(l.ffa[i].fighterId)) l.ffa[i].fighterId = sortedFighters[i]?.id || '';
    }
  }

  function pickRandomFighterId(state, currentId) {
    const allowMirror = document.getElementById('allow-mirror-match')?.checked;
    const used = new Set();
    if (!allowMirror) {
      if (isFFAMode(state.mode)) {
        const count = getFFACount(state.mode);
        state.log.ffa.slice(0, count).forEach((s) => { if (s.fighterId) used.add(s.fighterId); });
      } else {
        ['t1f1', 't2f1'].forEach((k) => { if (state.log[k]) used.add(state.log[k]); });
        if (state.mode === '2v2') {
          ['t1f2', 't2f2'].forEach((k) => { if (state.log[k]) used.add(state.log[k]); });
        }
      }
    }
    let candidates = state.fighters.filter((f) => f.id !== currentId && !used.has(f.id));
    if (candidates.length === 0) {
      candidates = state.fighters.filter((f) => f.id !== currentId);
    }
    if (candidates.length === 0) return currentId;
    return candidates[Math.floor(Math.random() * candidates.length)].id;
  }

  function triggerCelebration(state, payload, deps) {
    let ffaWinnerIdx = -1;
    if (isFFAMode(payload.mode) && Array.isArray(payload.ffaEntries)) {
      ffaWinnerIdx = payload.ffaEntries.findIndex((e) => e.placement === 1);
    }
    state.celebrating = {
      mode: payload.mode,
      winnerTeam: payload.winnerTeam || null,
      ffaWinnerIdx
    };
    clearTimeout(state._celebrateTimer);
    renderShowdown(state, deps);
    state._celebrateTimer = setTimeout(() => {
      state.celebrating = null;
      renderShowdown(state, deps);
    }, 1500);
  }

  function updateFirstPlayerOptions(state) {
    const sel = document.getElementById('match-first');
    if (!sel) return;
    const prev = sel.value;
    if (isFFAMode(state.mode)) {
      const count = getFFACount(state.mode);
      let opts = `<option value="">${esc(t('firstUnknown'))}</option>`;
      for (let i = 1; i <= count; i++) {
        opts += `<option value="${i}">${esc(t('ffaPlayerSlot', { n: i }))}</option>`;
      }
      sel.innerHTML = opts;
    } else {
      sel.innerHTML = `
        <option value="">${esc(t('firstUnknown'))}</option>
        <option value="1">${esc(t('firstTeam1'))}</option>
        <option value="2">${esc(t('firstTeam2'))}</option>
      `;
    }
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }

  function computeTeamPreview(state) {
    const pMap = new Map(state.players.map((p) => [p.id, p]));
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));
    const l = state.log;
    if (state.mode === '1v1') {
      const p1 = pMap.get(l.t1p1);
      const p2 = pMap.get(l.t2p1);
      if (!p1 || !p2 || p1.id === p2.id) return null;
      const f1Elo = fMap.get(l.t1f1)?.elo ?? EloEngine.BASE_ELO;
      const f2Elo = fMap.get(l.t2f1)?.elo ?? EloEngine.BASE_ELO;
      const win1 = EloEngine.calculatePlayerAdjusted1v1(p1.elo1v1, p2.elo1v1, f1Elo, f2Elo, 1, p1.games1v1, p2.games1v1);
      const win2 = EloEngine.calculatePlayerAdjusted1v1(p1.elo1v1, p2.elo1v1, f1Elo, f2Elo, 2, p1.games1v1, p2.games1v1);
      return {
        t1WinDelta: win1.deltaA,
        t2WinDelta: win2.deltaB,
        t1Exp: Math.round(win1.expectedA),
        t2Exp: Math.round(win1.expectedB)
      };
    }
    if (state.mode === '2v2') {
      const p1a = pMap.get(l.t1p1), p1b = pMap.get(l.t1p2);
      const p2a = pMap.get(l.t2p1), p2b = pMap.get(l.t2p2);
      if (!p1a || !p1b || !p2a || !p2b) return null;
      const f1 = [fMap.get(l.t1f1)?.elo ?? EloEngine.BASE_ELO, fMap.get(l.t1f2)?.elo ?? EloEngine.BASE_ELO];
      const f2 = [fMap.get(l.t2f1)?.elo ?? EloEngine.BASE_ELO, fMap.get(l.t2f2)?.elo ?? EloEngine.BASE_ELO];
      const win1 = EloEngine.calculatePlayerAdjusted2v2([p1a.elo2v2, p1b.elo2v2], [p2a.elo2v2, p2b.elo2v2], f1, f2, 1, [p1a.games2v2, p1b.games2v2], [p2a.games2v2, p2b.games2v2]);
      const win2 = EloEngine.calculatePlayerAdjusted2v2([p1a.elo2v2, p1b.elo2v2], [p2a.elo2v2, p2b.elo2v2], f1, f2, 2, [p1a.games2v2, p1b.games2v2], [p2a.games2v2, p2b.games2v2]);
      return {
        t1WinDelta: Math.round((win1.deltas1[0] + win1.deltas1[1]) / 2),
        t2WinDelta: Math.round((win2.deltas2[0] + win2.deltas2[1]) / 2),
        t1Exp: Math.round(win1.expected1),
        t2Exp: Math.round(win1.expected2)
      };
    }
    return null;
  }

  function computeFFAPreview(state) {
    const count = getFFACount(state.mode);
    const pMap = new Map(state.players.map((p) => [p.id, p]));
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));
    const active = state.log.ffa.slice(0, count);
    const hasWinner = active.some((x) => x.placement === 1);
    const allPlayersValid = active.every((x) => pMap.has(x.playerId));
    if (!allPlayersValid) return null;

    if (hasWinner) {
      const entries = active.map((x) => {
        const p = pMap.get(x.playerId);
        const fElo = fMap.get(x.fighterId)?.elo ?? EloEngine.BASE_ELO;
        return { playerRating: p.eloFFA ?? 1200, fighterRating: fElo, playerGames: p.gamesFFA || 0, placement: x.placement || 2 };
      });
      const res = EloEngine.calculatePlayerAdjustedFFA(entries);
      return { mode: 'actual', deltas: res.deltas };
    }
    const winDeltas = active.map((_, idx) => {
      const entries = active.map((x, j) => {
        const p = pMap.get(x.playerId);
        const fElo = fMap.get(x.fighterId)?.elo ?? EloEngine.BASE_ELO;
        return { playerRating: p.eloFFA ?? 1200, fighterRating: fElo, playerGames: p.gamesFFA || 0, placement: j === idx ? 1 : 2 };
      });
      return EloEngine.calculatePlayerAdjustedFFA(entries).deltas[idx];
    });
    return { mode: 'ifWin', deltas: winDeltas };
  }

  function openFighterPicker(state, currentFighterId, onSelect) {
    const modal = document.getElementById('picker-modal');
    const titleEl = document.getElementById('picker-modal-title');
    const searchInp = document.getElementById('picker-search-inp');
    const bodyEl = document.getElementById('picker-modal-body');

    titleEl.textContent = t('pickerFighterTitle');
    searchInp.placeholder = t('pickerSearchPlaceholder');
    searchInp.value = '';
    searchInp.classList.remove('hidden');

    const recentIds = getRecentFighterIds(state, 6);
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));
    const recentFighters = recentIds.map((id) => fMap.get(id)).filter(Boolean);
    const allSorted = [...state.fighters].sort((a, b) => a.name.localeCompare(b.name));

    const renderCard = (f) => {
      const th = UnmatchedThemes.getTheme(f.id);
      const selected = f.id === currentFighterId ? 'selected' : '';
      return `
        <button type="button" class="picker-fcard ${selected}" data-pick-id="${esc(f.id)}"
          style="--f-primary:${th.primary};--f-accent:${th.accent};--f-bg:${th.bgTint};--f-surface:${th.surface2Tint};--f-border:${th.borderTint};">
          <span class="picker-fcard-icon">${FighterArt.html(f.id, th.emblem)}</span>
          <span class="picker-fcard-name">${esc(f.name)}</span>
          <span class="picker-fcard-meta">${esc(f.setName)}</span>
        </button>
      `;
    };

    const renderList = (query = '') => {
      const q = query.trim().toLowerCase();
      const filtered = q
        ? allSorted.filter((f) => f.name.toLowerCase().includes(q) || f.setName.toLowerCase().includes(q))
        : allSorted;

      let html = '';
      if (!q && recentFighters.length > 0) {
        html += `<div class="picker-section-lbl">${esc(t('pickerRecentLbl'))}</div>`;
        html += `<div class="picker-grid">${recentFighters.map(renderCard).join('')}</div>`;
      }
      html += `<div class="picker-section-lbl">${esc(t('pickerAllLbl'))} (${filtered.length})</div>`;
      html += `<div class="picker-grid">${filtered.map(renderCard).join('')}</div>`;
      bodyEl.innerHTML = html;

      bodyEl.querySelectorAll('[data-pick-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onSelect(btn.dataset.pickId);
          modal.classList.remove('open');
        });
      });
    };

    searchInp.oninput = (e) => renderList(e.target.value);
    renderList('');
    modal.classList.add('open');
    setTimeout(() => searchInp.focus(), 50);
  }

  function openPlayerPicker(state, currentPlayerId, onSelect, onGoToManage) {
    const modal = document.getElementById('picker-modal');
    const titleEl = document.getElementById('picker-modal-title');
    const searchInp = document.getElementById('picker-search-inp');
    const bodyEl = document.getElementById('picker-modal-body');

    titleEl.textContent = t('pickerPlayerTitle');
    searchInp.classList.add('hidden');

    const locale = UnmatchedI18n.getLang() === 'fa' ? 'fa' : 'en';
    const sorted = [...state.players].sort((a, b) => a.name.localeCompare(b.name, locale));

    if (sorted.length === 0) {
      bodyEl.innerHTML = renderEmptyState(t('noPlayersYet'), {
        ctaLabel: t('addFirstPlayerCta'),
        ctaAction: 'add-player'
      });
      bodyEl.querySelector('[data-empty-action="add-player"]')?.addEventListener('click', () => {
        modal.classList.remove('open');
        onGoToManage();
      });
    } else {
      bodyEl.innerHTML = `
        <div class="picker-player-list">
          ${sorted.map((p) => {
            const elo = state.mode === '1v1' ? p.elo1v1 : (state.mode === '2v2' ? p.elo2v2 : (p.eloFFA ?? 1200));
            return `
              <button type="button" class="picker-player-row ${p.id === currentPlayerId ? 'selected' : ''}" data-pick-pid="${esc(p.id)}">
                <span class="picker-player-left">
                  ${UnmatchedAvatars.renderHTML(p.avatarId, 'av-md')}
                  <strong>${esc(p.name)}</strong>
                </span>
                <span class="elo-pill" style="font-size:0.9rem;">Elo ${elo}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
      bodyEl.querySelectorAll('[data-pick-pid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onSelect(btn.dataset.pickPid);
          modal.classList.remove('open');
        });
      });
    }
    modal.classList.add('open');
  }

  function renderShowdown(state, { goToAddPlayer }) {
    ensureSelections(state);
    updateFirstPlayerOptions(state);

    const stage = document.getElementById('showdown-stage');
    const saveBtn = document.getElementById('btn-save-match');
    const editBanner = document.getElementById('edit-match-banner');
    const postBar = document.getElementById('post-match-bar');

    if (state.editingMatchId) {
      editBanner.classList.remove('hidden');
      saveBtn.innerHTML = `${icon('check')}<span>${esc(t('updateMatchBtn'))}</span>`;
    } else {
      editBanner.classList.add('hidden');
      saveBtn.innerHTML = `${icon('swords')}<span>${esc(t('saveMatchBtn'))}</span>`;
    }

    // Post-match Undo / Rematch bar
    if (state.lastSavedMatch && !state.editingMatchId) {
      postBar.classList.remove('hidden');
      document.getElementById('post-match-summary').textContent = state.lastSavedMatch.summary;
    } else {
      postBar.classList.add('hidden');
    }

    // Attached Timer summary bar
    const timerBar = document.getElementById('timer-attached-bar');
    const timerBtn = document.getElementById('btn-start-timer');
    if (timerBar) {
      if (state.pendingTiming) {
        const tm = state.pendingTiming;
        const sideChips = (tm.sides || []).map((sd) =>
          `<span class="timer-chip-item">${esc(sd.label)}: <strong dir="ltr">${formatDuration(sd.totalMs)}</strong></span>`
        ).join('');
        timerBar.classList.remove('hidden');
        timerBar.innerHTML = `
          <div class="timer-attached-info">
            <span class="inline-meta" style="color:var(--accent);font-weight:800;">
              ${icon('timer', 'icon-xs')}
              <span>${esc(t('timerAttachedTitle'))} — <strong dir="ltr">${formatDuration(tm.totalMs)}</strong></span>
              ${tm.timedOut ? `<span class="prov-badge" style="color:#fca5a5;border-color:rgba(239,68,68,0.45);background:rgba(239,68,68,0.14);">${esc(t('timerHistoryTimeUp'))}</span>` : ''}
            </span>
            <div class="timer-attached-sides">${sideChips}</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-clear-timing">${icon('close', 'icon-xs')}<span>${esc(t('timerClearAttached'))}</span></button>
        `;
        timerBar.querySelector('#btn-clear-timing')?.addEventListener('click', () => {
          state.pendingTiming = null;
          renderShowdown(state, { goToAddPlayer });
        });
      } else {
        timerBar.classList.add('hidden');
        timerBar.innerHTML = '';
      }
    }
    if (timerBtn) {
      timerBtn.disabled = state.players.length < UnmatchedDraft.getPlayerCount(state.mode) || Boolean(state.editingMatchId);
    }

    const neededPlayers = UnmatchedDraft.getPlayerCount(state.mode);
    if (state.players.length < neededPlayers) {
      stage.innerHTML = renderEmptyState(t('errMinPlayers', { mode: state.mode.toUpperCase(), n: neededPlayers }), {
        ctaLabel: t('addFirstPlayerCta'),
        ctaAction: 'add-player'
      });
      stage.querySelector('[data-empty-action="add-player"]')?.addEventListener('click', goToAddPlayer);
      saveBtn.disabled = true;
      return;
    }

    const pMap = new Map(state.players.map((p) => [p.id, p]));
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));

    if (isFFAMode(state.mode)) {
      const count = getFFACount(state.mode);
      const preview = computeFFAPreview(state);
      const active = state.log.ffa.slice(0, count);
      const hasWinner = active.some((x) => x.placement === 1);
      saveBtn.disabled = !hasWinner;

      stage.innerHTML = `
        <div class="showdown-hint">${icon('crown', 'icon-sm')}<span>${esc(t('ffaHint'))}</span></div>
        <div class="ffa-showdown-grid">
          ${active.map((slot, idx) => {
            const p = pMap.get(slot.playerId);
            const f = fMap.get(slot.fighterId);
            const th = UnmatchedThemes.getTheme(slot.fighterId);
            const pat = UnmatchedThemes.getPatternDataURI(th.patternType, th.accent);
            const isWin = slot.placement === 1;
            const isCeleb = Boolean(state.celebrating && state.celebrating.mode === state.mode && state.celebrating.ffaWinnerIdx === idx);
            const deltaVal = preview ? preview.deltas[idx] : null;
            const deltaText = deltaVal !== null
              ? (preview.mode === 'actual'
                ? `<span class="${deltaVal >= 0 ? 'delta-pos' : 'delta-neg'}" dir="ltr">${deltaVal >= 0 ? '+' : ''}${deltaVal} Elo</span>`
                : `<span class="elo-preview-val" dir="ltr">+${deltaVal}</span> <span class="elo-preview-sub">${esc(t('eloOnWin'))}</span>`)
              : '';

            return `
              <div class="showdown-half ffa-card ${isWin ? 'is-winner' : ''} ${isCeleb ? 'is-celebrating' : ''}"
                style="--half-primary:${th.primary};--half-accent:${th.accent};--half-bg:${th.bgTint};--half-surface:${th.surface2Tint};--half-border:${th.borderTint};--half-pattern:${esc(pat)};">
                <div class="showdown-half-top">
                  <button type="button" class="player-chip-btn" data-pick-player="ffa:${idx}">
                    ${p ? UnmatchedAvatars.renderHTML(p.avatarId, 'av-sm') : ''}
                    <span>${esc(p ? p.name : t('tapPlayerHint'))}</span>
                    ${icon('chevronDown', 'icon-xs')}
                  </button>
                  <div class="half-top-actions">
                    ${isWin ? `<span class="winner-crown-pill">${icon('crown', 'icon-xs')} ${esc(t('winnerBadge'))}</span>` : ''}
                    <button type="button" class="card-dice-btn" data-random-fighter="ffa:${idx}" title="${esc(t('randomFighterTitle'))}" aria-label="${esc(t('randomFighterTitle'))}">
                      ${icon('dice', 'icon-sm')}
                    </button>
                  </div>
                </div>

                <button type="button" class="fighter-hero-btn" data-pick-fighter="ffa:${idx}">
                  <span class="fighter-hero-emblem">${FighterArt.html(slot.fighterId, th.emblem)}</span>
                  <span class="fighter-hero-name">${esc(f ? f.name : t('selectFighterBadge'))}</span>
                  <span class="fighter-hero-sub">${esc(t('tapFighterHint'))}</span>
                </button>

                <div class="ffa-rank-pills" role="group" aria-label="${esc(t('ffaPlacementLbl'))}">
                  ${Array.from({ length: count }, (_, rIdx) => {
                    const pl = rIdx + 1;
                    return `<button type="button" class="rank-pill-btn ${slot.placement === pl ? 'active' : ''}" data-ffa-place="${idx}:${pl}">#${pl}</button>`;
                  }).join('')}
                </div>

                <div class="elo-preview-bar">${deltaText}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      stage.querySelectorAll('[data-pick-player]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(btn.dataset.pickPlayer.split(':')[1]);
          openPlayerPicker(state, state.log.ffa[idx].playerId, (pid) => {
            state.log.ffa[idx].playerId = pid;
            renderShowdown(state, { goToAddPlayer });
          }, goToAddPlayer);
        });
      });

      stage.querySelectorAll('[data-pick-fighter]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(btn.dataset.pickFighter.split(':')[1]);
          openFighterPicker(state, state.log.ffa[idx].fighterId, (fid) => {
            state.log.ffa[idx].fighterId = fid;
            renderShowdown(state, { goToAddPlayer });
          });
        });
      });

      stage.querySelectorAll('[data-random-fighter]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(btn.dataset.randomFighter.split(':')[1]);
          state.log.ffa[idx].fighterId = pickRandomFighterId(state, state.log.ffa[idx].fighterId);
          haptic('tap');
          renderShowdown(state, { goToAddPlayer });
        });
      });

      stage.querySelectorAll('[data-ffa-place]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const [idxStr, plStr] = btn.dataset.ffaPlace.split(':');
          const idx = Number(idxStr);
          const pl = Number(plStr);
          const nextPlace = state.log.ffa[idx].placement === pl ? null : pl;
          state.log.ffa[idx].placement = nextPlace;
          if (nextPlace === 1) haptic('winner');
          renderShowdown(state, { goToAddPlayer });
        });
      });
      return;
    }

    // 1v1 or 2v2 Split-Arena Face-Off!
    const is2v2 = state.mode === '2v2';
    const preview = computeTeamPreview(state);
    saveBtn.disabled = state.winnerTeam !== 0 && state.winnerTeam !== 1 && state.winnerTeam !== 2;

    const renderHalf = (teamNum) => {
      const p1Key = `t${teamNum}p1`, f1Key = `t${teamNum}f1`;
      const p2Key = `t${teamNum}p2`, f2Key = `t${teamNum}f2`;
      const p1 = pMap.get(state.log[p1Key]);
      const f1 = fMap.get(state.log[f1Key]);
      const p2 = is2v2 ? pMap.get(state.log[p2Key]) : null;
      const f2 = is2v2 ? fMap.get(state.log[f2Key]) : null;

      const th = UnmatchedThemes.getTheme(state.log[f1Key]);
      const pat = UnmatchedThemes.getPatternDataURI(th.patternType, th.accent);
      const isWin = state.winnerTeam === teamNum;
      const isCeleb = Boolean(state.celebrating && state.celebrating.mode === state.mode && state.celebrating.winnerTeam === teamNum);
      const winDelta = preview ? (teamNum === 1 ? preview.t1WinDelta : preview.t2WinDelta) : null;
      const winExp = preview ? (teamNum === 1 ? preview.t1Exp : preview.t2Exp) : null;

      return `
        <div class="showdown-half ${isWin ? 'is-winner' : ''} ${isCeleb ? 'is-celebrating' : ''}" data-select-winner="${teamNum}" tabindex="0" role="button" aria-pressed="${isWin}"
          style="--half-primary:${th.primary};--half-accent:${th.accent};--half-bg:${th.bgTint};--half-surface:${th.surface2Tint};--half-border:${th.borderTint};--half-pattern:${esc(pat)};">

          <div class="showdown-half-top">
            <button type="button" class="player-chip-btn" data-pick-player="${p1Key}">
              ${p1 ? UnmatchedAvatars.renderHTML(p1.avatarId, 'av-sm') : ''}
              <span>${esc(p1 ? p1.name : t('tapPlayerHint'))}</span>
              ${icon('chevronDown', 'icon-xs')}
            </button>
            <div class="half-top-actions">
              ${isWin ? `<span class="winner-crown-pill">${icon('crown', 'icon-xs')} ${esc(t('winnerBadge'))}</span>` : ''}
              <button type="button" class="card-dice-btn" data-random-fighter="${f1Key}" title="${esc(t('randomFighterTitle'))}" aria-label="${esc(t('randomFighterTitle'))}">
                ${icon('dice', 'icon-sm')}
              </button>
            </div>
          </div>

          <button type="button" class="fighter-hero-btn" data-pick-fighter="${f1Key}">
            <span class="fighter-hero-emblem">${FighterArt.html(state.log[f1Key], th.emblem)}</span>
            <span class="fighter-hero-name">${esc(f1 ? f1.name : t('selectFighterBadge'))}</span>
            <span class="fighter-hero-sub">${esc(t('tapFighterHint'))}</span>
          </button>

          ${is2v2 ? `
            <div class="teammate-mini-row">
              <button type="button" class="player-chip-btn compact" data-pick-player="${p2Key}">
                ${p2 ? UnmatchedAvatars.renderHTML(p2.avatarId, 'av-sm') : ''}
                <span>${esc(p2 ? p2.name : t('teammateLabel'))}</span>
              </button>
              <div style="display:inline-flex;align-items:center;gap:4px;">
                <button type="button" class="fighter-mini-pick" data-pick-fighter="${f2Key}">
                  <span>${esc(f2 ? f2.name : t('selectFighterBadge'))}</span>
                  ${icon('chevronDown', 'icon-xs')}
                </button>
                <button type="button" class="card-dice-btn mini" data-random-fighter="${f2Key}" title="${esc(t('randomFighterTitle'))}" aria-label="${esc(t('randomFighterTitle'))}">
                  ${icon('dice', 'icon-xs')}
                </button>
              </div>
            </div>
          ` : ''}

          <div class="elo-preview-bar">
            ${winDelta !== null ? `
              <span class="elo-preview-val" dir="ltr">+${winDelta}</span>
              <span class="elo-preview-sub">${esc(t('eloOnWin'))} • ${winExp}%</span>
            ` : `<span class="elo-preview-sub">—</span>`}
          </div>
        </div>
      `;
    };

    const hintText = state.winnerTeam === 0
      ? t('drawSelected')
      : (state.winnerTeam === 1 ? t('winTeam1') : (state.winnerTeam === 2 ? t('winTeam2') : t('tapToPickWinner')));

    stage.innerHTML = `
      <div class="showdown-hint">
        ${icon(state.winnerTeam === 0 ? 'scale' : 'crown', 'icon-sm')}
        <span>${esc(hintText)}</span>
      </div>
      <div class="showdown-split">
        ${renderHalf(1)}
        <button type="button" class="vs-medallion" id="btn-swap-sides" title="${esc(t('swapSidesTitle'))}" aria-label="${esc(t('swapSidesTitle'))}">VS</button>
        ${renderHalf(2)}
      </div>
      <div class="showdown-draw-row">
        <button type="button" class="btn btn-secondary btn-sm draw-toggle-btn ${state.winnerTeam === 0 ? 'active' : ''}" id="btn-select-draw" aria-pressed="${state.winnerTeam === 0}">
          ${icon('scale', 'icon-xs')}<span>${esc(t('drawBtn'))}</span>
        </button>
      </div>
    `;

    // Clicking the card selects the winner
    stage.querySelectorAll('[data-select-winner]').forEach((card) => {
      const pickWinner = () => {
        const team = Number(card.dataset.selectWinner);
        const nextWinner = state.winnerTeam === team ? null : team;
        state.winnerTeam = nextWinner;
        if (nextWinner) haptic('winner');
        renderShowdown(state, { goToAddPlayer });
      };
      card.addEventListener('click', pickWinner);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pickWinner();
        }
      });
    });

    // Clicking player chip opens Player Picker without toggling winner
    stage.querySelectorAll('[data-pick-player]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = btn.dataset.pickPlayer;
        openPlayerPicker(state, state.log[key], (pid) => {
          state.log[key] = pid;
          renderShowdown(state, { goToAddPlayer });
        }, goToAddPlayer);
      });
    });

    // Clicking fighter card opens Fighter Picker without toggling winner
    stage.querySelectorAll('[data-pick-fighter]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = btn.dataset.pickFighter;
        openFighterPicker(state, state.log[key], (fid) => {
          state.log[key] = fid;
          renderShowdown(state, { goToAddPlayer });
        });
      });
    });

    // Random fighter dice button on each card
    stage.querySelectorAll('[data-random-fighter]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = btn.dataset.randomFighter;
        state.log[key] = pickRandomFighterId(state, state.log[key]);
        haptic('tap');
        renderShowdown(state, { goToAddPlayer });
      });
    });

    // Clicking Draw button toggles draw result (winnerTeam = 0)
    document.getElementById('btn-select-draw')?.addEventListener('click', () => {
      state.winnerTeam = state.winnerTeam === 0 ? null : 0;
      haptic('tap');
      renderShowdown(state, { goToAddPlayer });
    });

    // Clicking VS medallion swaps both sides (players + fighters + winner)
    document.getElementById('btn-swap-sides')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const l = state.log;
      [l.t1p1, l.t2p1] = [l.t2p1, l.t1p1];
      [l.t1f1, l.t2f1] = [l.t2f1, l.t1f1];
      if (state.mode === '2v2') {
        [l.t1p2, l.t2p2] = [l.t2p2, l.t1p2];
        [l.t1f2, l.t2f2] = [l.t2f2, l.t1f2];
      }
      if (state.winnerTeam === 1) state.winnerTeam = 2;
      else if (state.winnerTeam === 2) state.winnerTeam = 1;
      haptic('tap');
      renderShowdown(state, { goToAddPlayer });
      toast(t('toastSwapped'));
    });
  }

  function loadMatchForEdit(state, matchId, { switchTab, goToAddPlayer }) {
    const match = state.matches.find((m) => m.id === matchId);
    if (!match) return;
    const pts = state.participants.filter((pt) => pt.matchId === matchId);

    state.editingMatchId = matchId;
    state.lastSavedMatch = null;
    state.mode = match.mode;
    document.querySelectorAll('#mode-selector button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === match.mode);
    });

    document.getElementById('match-map').value = match.mapId || '';
    document.getElementById('match-season').value = match.season || 'S1';
    document.getElementById('match-notes').value = match.notes || '';

    if (isFFAMode(match.mode)) {
      const sorted = [...pts].sort((a, b) => a.team - b.team);
      sorted.forEach((pt, idx) => {
        state.log.ffa[idx] = { playerId: pt.playerId, fighterId: pt.fighterId, placement: pt.placement || (pt.isWinner ? 1 : 2) };
      });
      state.winnerTeam = null;
    } else {
      const t1 = pts.filter((x) => x.team === 1);
      const t2 = pts.filter((x) => x.team === 2);
      if (t1[0]) { state.log.t1p1 = t1[0].playerId; state.log.t1f1 = t1[0].fighterId; }
      if (t2[0]) { state.log.t2p1 = t2[0].playerId; state.log.t2f1 = t2[0].fighterId; }
      if (match.mode === '2v2') {
        if (t1[1]) { state.log.t1p2 = t1[1].playerId; state.log.t1f2 = t1[1].fighterId; }
        if (t2[1]) { state.log.t2p2 = t2[1].playerId; state.log.t2f2 = t2[1].fighterId; }
      }
      state.winnerTeam = match.winnerTeam ?? null;
    }

    renderShowdown(state, { goToAddPlayer });
    document.getElementById('match-first').value = match.firstPlayerTeam ? String(match.firstPlayerTeam) : '';
    switchTab('tab-log');
  }

  function applyDraftHandoff(state, { mode, team1Ids = [], team2Ids = [], ffaIds = [], mapId, firstPlayerTeam }, { switchTab, goToAddPlayer }) {
    state.editingMatchId = null;
    state.lastSavedMatch = null;
    state.winnerTeam = null;
    state.mode = mode;
    document.querySelectorAll('#mode-selector button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });

    if (isFFAMode(mode)) {
      ffaIds.forEach((fid, idx) => {
        if (!state.log.ffa[idx]) state.log.ffa[idx] = { playerId: '', fighterId: fid, placement: null };
        state.log.ffa[idx].fighterId = fid;
        state.log.ffa[idx].placement = null;
      });
    } else {
      if (team1Ids[0]) state.log.t1f1 = team1Ids[0];
      if (team2Ids[0]) state.log.t2f1 = team2Ids[0];
      if (mode === '2v2') {
        if (team1Ids[1]) state.log.t1f2 = team1Ids[1];
        if (team2Ids[1]) state.log.t2f2 = team2Ids[1];
      }
    }

    if (mapId) {
      document.getElementById('match-map').value = mapId;
      savePrefs({ lastMode: mode, lastMapId: mapId });
    } else {
      savePrefs({ lastMode: mode });
    }
    renderShowdown(state, { goToAddPlayer });
    if (firstPlayerTeam) document.getElementById('match-first').value = String(firstPlayerTeam);
    switchTab('tab-log');
    toast(t('draftHandoffToast'));
  }

  function bindEvents(state, { refreshState, goToAddPlayer }) {
    document.querySelectorAll('#mode-selector button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#mode-selector button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.mode = btn.dataset.mode;
        state.winnerTeam = null;
        state.pendingTiming = null;
        savePrefs({ lastMode: state.mode });
        renderShowdown(state, { goToAddPlayer });
      });
    });

    document.getElementById('btn-start-timer')?.addEventListener('click', () => {
      MatchTimer.openSetup(state, {
        onFinish: (timingData) => {
          state.pendingTiming = timingData;
          renderShowdown(state, { goToAddPlayer });
          toast(t('timerReturnedToast'));
        }
      });
    });

    document.getElementById('btn-cancel-edit').addEventListener('click', () => {
      state.editingMatchId = null;
      state.winnerTeam = null;
      state.pendingTiming = null;
      document.getElementById('match-notes').value = '';
      renderShowdown(state, { goToAddPlayer });
    });

    document.getElementById('btn-undo-last').addEventListener('click', async () => {
      if (!state.lastSavedMatch) return;
      try {
        await UnmatchedDB.deleteMatch(state.lastSavedMatch.matchId);
        state.lastSavedMatch = null;
        await refreshState();
        toast(t('toastMatchUndone'));
      } catch (err) {
        toast(err.message || t('errSaveFailed'), true);
      }
    });

    document.getElementById('btn-rematch').addEventListener('click', () => {
      state.lastSavedMatch = null;
      state.winnerTeam = null;
      if (isFFAMode(state.mode)) {
        state.log.ffa.forEach((s) => { s.placement = null; });
      } else {
        const firstSel = document.getElementById('match-first');
        if (firstSel.value === '1') firstSel.value = '2';
        else if (firstSel.value === '2') firstSel.value = '1';
      }
      renderShowdown(state, { goToAddPlayer });
      toast(t('toastRematchReady'));
    });

    document.getElementById('btn-save-match').addEventListener('click', async () => {
      if (isSaving) return;
      const saveBtn = document.getElementById('btn-save-match');
      const needed = UnmatchedDraft.getPlayerCount(state.mode);
      if (state.players.length < needed) {
        return toast(t('errMinPlayers', { mode: state.mode.toUpperCase(), n: needed }), true);
      }

      const allowMirror = document.getElementById('allow-mirror-match').checked;
      const firstVal = document.getElementById('match-first').value;
      const seasonVal = document.getElementById('match-season').value.trim() || 'S1';
      const notesVal = document.getElementById('match-notes').value;
      const mapId = document.getElementById('match-map').value;

      let payload;
      if (isFFAMode(state.mode)) {
        const count = getFFACount(state.mode);
        const ffaEntries = state.log.ffa.slice(0, count).map((s) => ({
          playerId: s.playerId,
          fighterId: s.fighterId,
          placement: s.placement || 2
        }));
        if (new Set(ffaEntries.map((x) => x.playerId)).size !== ffaEntries.length) return toast(t('errDupPlayer'), true);
        if (!allowMirror && new Set(ffaEntries.map((x) => x.fighterId)).size !== ffaEntries.length) return toast(t('errDupFighter'), true);
        if (!state.log.ffa.slice(0, count).some((x) => x.placement === 1)) return toast(t('errNeedWinner'), true);

        payload = {
          mode: state.mode,
          mapId,
          firstPlayerTeam: firstVal ? Number(firstVal) : null,
          ffaEntries,
          season: seasonVal,
          timing: state.pendingTiming || null,
          notes: notesVal
        };
      } else {
        if (state.winnerTeam !== 0 && state.winnerTeam !== 1 && state.winnerTeam !== 2) {
          return toast(t('pickWinnerFirst'), true);
        }
        const team1 = [{ playerId: state.log.t1p1, fighterId: state.log.t1f1 }];
        const team2 = [{ playerId: state.log.t2p1, fighterId: state.log.t2f1 }];
        if (state.mode === '2v2') {
          team1.push({ playerId: state.log.t1p2, fighterId: state.log.t1f2 });
          team2.push({ playerId: state.log.t2p2, fighterId: state.log.t2f2 });
        }
        const allPIds = [...team1, ...team2].map((x) => x.playerId);
        if (new Set(allPIds).size !== allPIds.length) return toast(t('errDupPlayer'), true);
        const allFIds = [...team1, ...team2].map((x) => x.fighterId);
        if (!allowMirror && new Set(allFIds).size !== allFIds.length) return toast(t('errDupFighter'), true);

        payload = {
          mode: state.mode,
          mapId,
          firstPlayerTeam: firstVal ? Number(firstVal) : null,
          winnerTeam: state.winnerTeam,
          team1,
          team2,
          season: seasonVal,
          timing: state.pendingTiming || null,
          notes: notesVal
        };
      }

      isSaving = true;
      saveBtn.disabled = true;
      try {
        let res;
        const wasEditing = Boolean(state.editingMatchId);
        if (wasEditing) {
          res = await UnmatchedDB.updateMatch(state.editingMatchId, payload);
          state.editingMatchId = null;
          state.lastSavedMatch = null;
        } else {
          res = await UnmatchedDB.recordMatch(payload);
        }

        document.getElementById('match-notes').value = '';
        state.winnerTeam = null;
        state.pendingTiming = null;
        if (isFFAMode(state.mode)) state.log.ffa.forEach((s) => { s.placement = null; });

        await refreshState();

        if (wasEditing) {
          toast(t('toastMatchUpdated'));
        } else {
          const pMap = new Map(state.players.map((p) => [p.id, p.name]));
          const summary = res.participants.map((pt) => {
            const d = pt.eloAfter - pt.eloBefore;
            return `${pMap.get(pt.playerId)} ${d >= 0 ? '+' : ''}${d}`;
          }).join(' | ');
          state.lastSavedMatch = { matchId: res.match.id, summary };
          haptic('success');
          sound.play('win');
          triggerCelebration(state, payload, { goToAddPlayer });
          toast(t('toastSaved', { summary }));
        }
      } catch (err) {
        toast(err.message || t('errSaveFailed'), true);
      } finally {
        isSaving = false;
        renderShowdown(state, { goToAddPlayer });
      }
    });
  }

  return {
    renderShowdown,
    loadMatchForEdit,
    applyDraftHandoff,
    bindEvents
  };
})();
