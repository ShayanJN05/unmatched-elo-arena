window.HistoryTab = (function () {
  const { esc, t, icon, isFFAMode, toast, formatDuration, renderEmptyState } = ArenaUtils;

  function populateFilters(state) {
    const setOpts = (id, allLbl, items, labelFn) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = `<option value="">${esc(allLbl)}</option>` +
        items.map((x) => `<option value="${esc(x.id)}">${esc(labelFn(x))}</option>`).join('');
      if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    };

    const seasons = [...new Set(state.matches.map((m) => m.season || 'S1'))].sort().map((s) => ({ id: s, name: s }));
    setOpts('hist-filter-season', t('seasonAll'), seasons, (s) => `${t('seasonLabel')}: ${s.name}`);
    setOpts('hist-filter-player', t('filterAllPlayers'), [...state.players].sort((a, b) => a.name.localeCompare(b.name)), (p) => p.name);
    setOpts('hist-filter-fighter', t('filterAllFighters'), [...state.fighters].sort((a, b) => a.name.localeCompare(b.name)), (f) => f.name);
    setOpts('hist-filter-map', t('filterAllMaps'), state.maps, (m) => m.name);
  }

  function render(state, { refreshState, switchTab, goToAddPlayer }) {
    populateFilters(state);
    const el = document.getElementById('history-list');
    if (!el) return;

    const fMode = document.getElementById('hist-filter-mode')?.value || '';
    const fSeason = document.getElementById('hist-filter-season')?.value || '';
    const fPlayer = document.getElementById('hist-filter-player')?.value || '';
    const fFighter = document.getElementById('hist-filter-fighter')?.value || '';
    const fMap = document.getElementById('hist-filter-map')?.value || '';
    const fQuery = (document.getElementById('hist-filter-search')?.value || '').trim().toLowerCase();

    const filtered = state.matches.filter((match) => {
      if (fMode && match.mode !== fMode) return false;
      if (fSeason && (match.season || 'S1') !== fSeason) return false;
      if (fMap && match.mapId !== fMap) return false;
      if (fQuery && !(match.notes || '').toLowerCase().includes(fQuery)) return false;

      if (fPlayer || fFighter) {
        const pts = state.participants.filter((pt) => pt.matchId === match.id);
        if (fPlayer && !pts.some((pt) => pt.playerId === fPlayer)) return false;
        if (fFighter && !pts.some((pt) => pt.fighterId === fFighter)) return false;
      }
      return true;
    });

    document.getElementById('history-count').textContent = t('historyCount', { n: filtered.length });
    if (filtered.length === 0) {
      el.innerHTML = renderEmptyState(t('noHistory'), {
        ctaLabel: state.players.length >= 2 ? t('logFirstMatchCta') : t('addFirstPlayerCta'),
        ctaAction: state.players.length >= 2 ? 'log-match' : 'add-player',
        ctaIcon: state.players.length >= 2 ? 'swords' : 'userPlus'
      });
      el.querySelector('[data-empty-action="log-match"]')?.addEventListener('click', () => switchTab('tab-log'));
      el.querySelector('[data-empty-action="add-player"]')?.addEventListener('click', goToAddPlayer);
      return;
    }

    const pMap = new Map(state.players.map((p) => [p.id, p]));
    const fMapObj = new Map(state.fighters.map((f) => [f.id, f]));
    const mMap = new Map(state.maps.map((m) => [m.id, m]));
    const dateLocale = UnmatchedI18n.getLang() === 'fa' ? 'fa-IR' : 'en-US';

    el.innerHTML = filtered.map((match) => {
      const pts = state.participants.filter((pt) => pt.matchId === match.id);
      const t1 = pts.filter((pt) => pt.team === 1);
      const t2 = pts.filter((pt) => pt.team === 2);
      const dateStr = new Date(match.timestamp).toLocaleDateString(dateLocale);
      const mapName = mMap.get(match.mapId)?.name || t('unknownMap');

      const renderTeamRow = (teamPts, isWin) => {
        const members = teamPts.map((pt) => {
          const p = pMap.get(pt.playerId);
          const f = fMapObj.get(pt.fighterId);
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
            <div class="match-participants">${isWin ? icon('crown', 'icon-xs win-icon') : ''} ${members}</div>
            <span dir="ltr">${deltas}</span>
          </div>
        `;
      };

      let rowsHTML = '';
      if (isFFAMode(match.mode)) {
        const sortedPts = [...pts].sort((a, b) => (a.placement || 9) - (b.placement || 9));
        rowsHTML = sortedPts.map((pt) => {
          const p = pMap.get(pt.playerId);
          const f = fMapObj.get(pt.fighterId);
          const pl = pt.placement || (pt.isWinner ? 1 : 2);
          const d = pt.eloAfter - pt.eloBefore;
          return `
            <div class="match-row ${pl === 1 ? 'winner' : ''}">
              <div class="match-participants">
                <span class="ffa-place-pill">#${pl}</span>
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
      const seasonTag = match.season ? `<span class="role-chip">${esc(match.season)}</span>` : '';
      const drawTag = (!isFFAMode(match.mode) && match.winnerTeam === 0)
        ? `<span class="draw-badge">${esc(t('drawBadge'))}</span>`
        : '';
      return `
        <div class="match-card">
          <div class="match-meta">
            <span class="inline-meta">${esc(modeBadge)} ${seasonTag} ${drawTag} • ${icon('map', 'icon-xs')} ${esc(mapName)}</span>
            <span>${esc(dateStr)}</span>
          </div>
          ${rowsHTML}
          ${match.timing ? `
            <div class="match-timing-row">
              <span class="inline-meta">${icon('timer', 'icon-xs')} <strong>${esc(t('timerHistoryTotal', { t: formatDuration(match.timing.totalMs) }))}</strong></span>
              ${match.timing.timedOut ? `<span class="prov-badge" style="color:#fca5a5;border-color:rgba(239,68,68,0.4);background:rgba(239,68,68,0.12);">${esc(t('timerHistoryTimeUp'))}</span>` : ''}
              <span class="match-timing-sides">${(match.timing.sides || []).map((sd) => `${esc(sd.label)}: ${formatDuration(sd.totalMs)}`).join(' • ')}</span>
            </div>
          ` : ''}
          ${match.notes ? `<div class="match-note-row">${icon('note', 'icon-xs')} <span>${esc(match.notes)}</span></div>` : ''}
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
            <button type="button" class="btn btn-secondary btn-sm btn-edit-match" data-id="${esc(match.id)}">${icon('edit', 'icon-xs')}<span>${esc(t('editBtn'))}</span></button>
            <button type="button" class="btn btn-danger btn-sm btn-del-match" data-id="${esc(match.id)}">${icon('trash', 'icon-xs')}<span>${esc(t('deleteBtn'))}</span></button>
          </div>
        </div>
      `;
    }).join('');

    el.querySelectorAll('.btn-edit-match').forEach((btn) => {
      btn.addEventListener('click', () => {
        LogTab.loadMatchForEdit(state, btn.dataset.id, { switchTab, goToAddPlayer });
      });
    });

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

  function bindEvents(state, deps) {
    ['hist-filter-mode', 'hist-filter-season', 'hist-filter-player', 'hist-filter-fighter', 'hist-filter-map'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', () => render(state, deps));
    });
    document.getElementById('hist-filter-search')?.addEventListener('input', () => render(state, deps));
  }

  return { render, bindEvents };
})();
