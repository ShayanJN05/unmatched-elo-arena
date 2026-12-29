window.ManageTab = (function () {
  const { esc, t, icon, toast, exportJsonFile } = ArenaUtils;

  function renderAvatarPicker(state) {
    const el = document.getElementById('new-player-avatar-picker');
    if (!el) return;
    el.innerHTML = UnmatchedAvatars.getAll().map((av) => `
      <button type="button" class="avatar-option ${av.id === state.selectedNewAvatar ? 'selected' : ''}" data-av="${av.id}" title="${esc(UnmatchedAvatars.getName(av))}">
        ${UnmatchedAvatars.renderHTML(av.id, 'av-md')}
      </button>
    `).join('');

    el.querySelectorAll('.avatar-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedNewAvatar = btn.dataset.av;
        renderAvatarPicker(state);
      });
    });
  }

  function renderPlayers(state, { refreshState }) {
    const el = document.getElementById('manage-players-list');
    if (!el) return;
    if (state.players.length === 0) {
      el.innerHTML = `<div class="empty-state">${esc(t('noPlayersYet'))}</div>`;
      return;
    }
    el.innerHTML = `<div class="rank-table-list">` + state.players.map((p) => `
      <div class="rank-row" data-edit-player="${esc(p.id)}" tabindex="0" role="button">
        <div class="rank-left">
          ${UnmatchedAvatars.renderHTML(p.avatarId, 'av-md')}
          <div class="rank-info">
            <div class="rank-name">${esc(p.name)}</div>
            <div class="rank-sub">1v1: ${p.elo1v1} • 2v2: ${p.elo2v2} • FFA: ${p.eloFFA ?? 1200}</div>
          </div>
        </div>
        <span class="btn btn-secondary btn-sm">${icon('edit', 'icon-xs')}<span>${esc(t('editBtn'))}</span></span>
      </div>
    `).join('') + `</div>`;

    el.querySelectorAll('[data-edit-player]').forEach((item) => {
      item.addEventListener('click', () => RankTab.openPlayerModal(state, item.dataset.editPlayer, '1v1', { refreshState }));
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          RankTab.openPlayerModal(state, item.dataset.editPlayer, '1v1', { refreshState });
        }
      });
    });
  }

  function bindEvents(state, { refreshState, updateDemoBanner }) {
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
      const maxP = document.getElementById('new-map-maxp');
      try {
        await UnmatchedDB.addMap(name.value, set.value, maxP ? maxP.value : 4);
        name.value = '';
        set.value = '';
        await refreshState();
        toast(t('toastMapAdded'));
      } catch (e) {
        toast(e.message, true);
      }
    });

    document.getElementById('btn-export').addEventListener('click', async () => {
      try {
        const data = await UnmatchedDB.exportAll();
        const filename = `unmatched-elo-backup-${new Date().toISOString().slice(0, 10)}.json`;
        await exportJsonFile(data, filename);
        toast(t('toastExported'));
      } catch (err) {
        toast(err.message || t('errReadFile'), true);
      }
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

    document.getElementById('btn-merge-trigger').addEventListener('click', () => {
      document.getElementById('merge-file').click();
    });

    document.getElementById('merge-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = await UnmatchedDB.mergeImport(JSON.parse(text));
        await refreshState();
        toast(t('toastMerged', { n: res.addedMatches }));
      } catch (err) {
        toast(err.message || t('errReadFile'), true);
      }
      e.target.value = '';
    });

    document.getElementById('btn-demo').addEventListener('click', async () => {
      await UnmatchedDB.enterDemoMode();
      updateDemoBanner();
      await refreshState();
      toast(t('toastDemoLoaded'));
    });

    document.getElementById('btn-reset').addEventListener('click', async () => {
      if (confirm(t('confirmReset'))) {
        await UnmatchedDB.resetAll();
        await refreshState();
        toast(t('toastReset'));
      }
    });
  }

  return { renderAvatarPicker, renderPlayers, bindEvents };
})();
