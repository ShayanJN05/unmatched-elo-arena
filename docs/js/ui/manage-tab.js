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

    function showMergeMappingModal(parsed, inspection) {
      const modal = document.getElementById('detail-modal');
      document.getElementById('modal-title').textContent = t('mergeMapTitle');

      const buildRows = (items, localItems, kind) => items.map((item) => {
        const opts = `<option value="">${esc(t('mergeCreateNew'))}</option>` +
          localItems.map((loc) => `<option value="${esc(loc.id)}" ${loc.id === item.suggestedTargetId ? 'selected' : ''}>${esc(t('mergeLinkTo', { name: loc.name }))}</option>`).join('');
        const matchBadge = item.suggestedTargetId
          ? `<span class="prov-badge" style="color:var(--green);border-color:rgba(34,197,94,0.45);background:rgba(34,197,94,0.12);">${esc(t('mergeSameNameBadge'))}</span>`
          : '';
        return `
          <div class="merge-map-row">
            <div class="merge-map-src">
              <strong>${esc(item.name)}</strong>
              ${matchBadge}
            </div>
            <select data-merge-kind="${kind}" data-merge-src="${esc(item.id)}" style="margin:0;">
              ${opts}
            </select>
          </div>
        `;
      }).join('');

      let html = `<p style="font-size:0.82rem;color:var(--muted);margin:0 0 12px;line-height:1.6;">${esc(t('mergeMapDesc'))}</p>`;

      if (inspection.unmatchedPlayers.length > 0) {
        html += `<div class="picker-section-lbl">${esc(t('mergePlayersSection'))}</div>`;
        html += `<div class="merge-map-list">${buildRows(inspection.unmatchedPlayers, inspection.localPlayers, 'players')}</div>`;
      }
      if (inspection.unmatchedFighters.length > 0) {
        html += `<div class="picker-section-lbl">${esc(t('mergeFightersSection'))}</div>`;
        html += `<div class="merge-map-list">${buildRows(inspection.unmatchedFighters, inspection.localFighters, 'fighters')}</div>`;
      }

      html += `
        <div class="grid-2" style="margin-top:16px;">
          <button type="button" class="btn btn-secondary" id="btn-cancel-merge-map">${esc(t('closeBtn'))}</button>
          <button type="button" class="btn btn-primary" id="btn-confirm-merge-map">${icon('merge')}<span>${esc(t('mergeConfirmBtn'))}</span></button>
        </div>
      `;

      document.getElementById('modal-body').innerHTML = html;
      modal.classList.add('open');

      document.getElementById('btn-cancel-merge-map').addEventListener('click', () => {
        modal.classList.remove('open');
      });

      document.getElementById('btn-confirm-merge-map').addEventListener('click', async () => {
        const mapping = { players: {}, fighters: {} };
        document.querySelectorAll('#modal-body [data-merge-kind]').forEach((sel) => {
          if (sel.value) {
            mapping[sel.dataset.mergeKind][sel.dataset.mergeSrc] = sel.value;
          }
        });
        try {
          const res = await UnmatchedDB.mergeImport(parsed, mapping);
          modal.classList.remove('open');
          await refreshState();
          toast(t('toastMergedDetailed', {
            a: res.addedMatches,
            u: res.updatedMatches,
            d: res.deletedMatches
          }));
        } catch (err) {
          toast(err.message || t('errReadFile'), true);
        }
      });
    }

    document.getElementById('merge-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const inspection = await UnmatchedDB.inspectMerge(parsed);
        if (inspection.unmatchedPlayers.length > 0 || inspection.unmatchedFighters.length > 0) {
          showMergeMappingModal(parsed, inspection);
        } else {
          const res = await UnmatchedDB.mergeImport(parsed);
          await refreshState();
          toast(t('toastMergedDetailed', {
            a: res.addedMatches,
            u: res.updatedMatches,
            d: res.deletedMatches
          }));
        }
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
