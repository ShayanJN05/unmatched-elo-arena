window.DraftTab = (function () {
  const { esc, t, icon, isFFAMode, getFFACount, toast, haptic, sound, wakeLock } = ArenaUtils;

  const POOL_SIZE_OPTIONS = {
    '1v1': [4, 6],
    '2v2': [6, 8],
    'ffa3': [6, 8],
    'ffa4': [8, 10]
  };

  function getUniqueSets(state) {
    return [...new Set(state.fighters.map((f) => f.setName))];
  }

  function getRecentFighterIds(state, lastNMatches = 2) {
    const recentMatchIds = new Set(state.matches.slice(0, lastNMatches).map((m) => m.id));
    return [...new Set(state.participants.filter((pt) => recentMatchIds.has(pt.matchId)).map((pt) => pt.fighterId))];
  }

  function getFilteredDraftPool(state) {
    const allSets = getUniqueSets(state);
    if (!state.draft.allowedSets) state.draft.allowedSets = new Set(allSets);
    const antiRepeat = document.getElementById('draft-antirepeat')?.checked;
    const excludedIds = antiRepeat ? getRecentFighterIds(state, 2) : [];
    return UnmatchedDraft.filterPool(state.fighters, {
      allowedSets: [...state.draft.allowedSets],
      excludedIds
    });
  }

  function renderFighterCardHTML(fighter, { extraClass = '', tagHTML = '', disabled = false, dataAttrs = '' } = {}) {
    const th = UnmatchedThemes.getTheme(fighter.id);
    return `
      <button type="button" class="draft-fcard ${extraClass}" ${disabled ? 'disabled' : ''} ${dataAttrs}
        style="--f-accent:${th.accent};--f-bg:${th.bgTint};--f-surface:${th.surface2Tint};--f-border:${th.borderTint};--f-glow:${th.glow};">
        ${tagHTML}
        <div class="draft-fcard-icon">${FighterArt.html(fighter.id, th.emblem)}</div>
        <div class="draft-fcard-name">${esc(fighter.name)}</div>
        <div class="draft-fcard-sub">Elo ${esc(fighter.elo)} • ${esc(fighter.role)}</div>
      </button>
    `;
  }

  function renderPoolSizePills(state) {
    const wrap = document.getElementById('draft-poolsize-pills');
    if (!wrap) return;
    const opts = POOL_SIZE_OPTIONS[state.draft.mode] || [4, 6];
    if (!opts.includes(state.draft.poolSize)) {
      state.draft.poolSize = opts[opts.length - 1];
    }
    wrap.innerHTML = opts.map((n) => `
      <button type="button" class="set-chip ${state.draft.poolSize === n ? 'active' : ''}" data-psize="${n}">
        ${esc(t('draftPoolOption', { n }))}
      </button>
    `).join('');

    wrap.querySelectorAll('[data-psize]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.draft.poolSize = Number(btn.dataset.psize);
        renderPoolSizePills(state);
      });
    });
  }

  function renderSetup(state) {
    const chipsEl = document.getElementById('draft-set-chips');
    if (!chipsEl) return;
    const allSets = getUniqueSets(state);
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
        renderSetup(state);
      });
    });

    const pool = getFilteredDraftPool(state);
    document.getElementById('draft-pool-count').textContent = t('draftPoolCount', { n: pool.length });
    document.getElementById('wrap-draft-balanced').classList.toggle('hidden', state.draft.format !== 'quick');
    document.getElementById('wrap-draft-passphone').classList.toggle('hidden', state.draft.format !== 'pick3');
    document.getElementById('wrap-draft-tournament-opts').classList.toggle('hidden', state.draft.format !== 'banpick');
    renderPoolSizePills(state);
  }

  function startDraft(state, deps) {
    const pool = getFilteredDraftPool(state);
    const mode = state.draft.mode;
    const fmt = state.draft.format;
    const passPhone = document.getElementById('draft-passphone')?.checked ?? true;
    const includeMapDraft = document.getElementById('draft-mapdraft')?.checked ?? true;

    state.draft.quickResult = null;
    state.draft.pick3Deal = null;
    state.draft.banPickSession = null;
    state.draft.passPhone = passPhone;
    state.draft.pick3Turn = 0;
    state.draft.handoffLocked = passPhone && fmt === 'pick3';

    try {
      if (fmt === 'quick') {
        const balanced = document.getElementById('draft-balanced').checked;
        state.draft.quickResult = UnmatchedDraft.quickRandomize(pool, state.maps, { mode, balanced });
      } else if (fmt === 'pick3') {
        state.draft.pick3Deal = UnmatchedDraft.dealPickOfThree(pool, state.maps, { mode });
      } else if (fmt === 'banpick') {
        state.draft.banPickSession = UnmatchedDraft.createBanPickSession(pool, state.maps, {
          mode,
          poolSize: state.draft.poolSize,
          includeMapDraft
        });
      }
      renderStage(state, deps);
      document.getElementById('draft-stage-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      const m = /NEED_(\d+)_FIGHTERS/.exec(err.message || '');
      const needed = m ? m[1] : 2;
      toast(t('draftErrPool', { n: needed }), true);
    }
  }

  function renderPassPhoneInterstitial(body, targetLabel, onReveal) {
    body.innerHTML = `
      <div class="pass-phone-screen">
        <div class="pass-phone-icon">${icon('phone', 'icon-xl')}</div>
        <h3 class="pass-phone-title">${esc(t('passPhonePrompt', { target: targetLabel }))}</h3>
        <p class="pass-phone-sub">${esc(t('passPhoneSub'))}</p>
        <button type="button" class="btn btn-primary" id="btn-pass-ready">${icon('check')}<span>${esc(t('passPhoneReadyBtn'))}</span></button>
      </div>
    `;
    document.getElementById('btn-pass-ready').addEventListener('click', onReveal);
  }

  function isDraftActive(state) {
    const { pick3Deal, banPickSession } = state.draft;
    if (banPickSession && !UnmatchedDraft.isSessionComplete(banPickSession)) return true;
    if (pick3Deal && !pick3Deal.slots.every((s) => Boolean(s.selectedId))) return true;
    return false;
  }

  function syncWakeLock(state) {
    const draftTabActive = document.getElementById('tab-draft')?.classList.contains('active');
    wakeLock.setActive(Boolean(draftTabActive && isDraftActive(state)));
  }

  function renderStage(state, deps) {
    const card = document.getElementById('draft-stage-card');
    const body = document.getElementById('draft-stage-body');
    if (!card || !body) return;

    const { quickResult, pick3Deal, banPickSession } = state.draft;
    syncWakeLock(state);
    if (!quickResult && !pick3Deal && !banPickSession) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');

    // 1. QUICK RANDOM
    if (quickResult) {
      const r = quickResult;
      const ffa = isFFAMode(r.mode);
      const firstLbl = ffa ? t('ffaPlayerSlot', { n: r.firstPlayerTeam }) : (r.firstPlayerTeam === 1 ? t('firstTeam1') : t('firstTeam2'));

      const cardsHTML = ffa
        ? `<div class="draft-fighter-grid">
            ${r.ffaFighters.map((f, idx) => renderFighterCardHTML(f, {
              extraClass: `picked-${idx + 1}`,
              tagHTML: `<span class="draft-tag t${idx + 1}">${esc(t('draftPickedPlayerTag', { team: idx + 1 }))}</span>`,
              disabled: true
            })).join('')}
          </div>`
        : `<div class="draft-vs-grid">
            <div class="draft-team-panel">
              <div style="font-weight:800;margin-bottom:10px;color:var(--primary)">${esc(r.mode === '2v2' ? t('team1Label') : t('fighter1Label'))}</div>
              <div class="draft-fighter-grid" style="margin:0;">
                ${r.team1Fighters.map((f) => renderFighterCardHTML(f, { extraClass: 'picked-1', disabled: true })).join('')}
              </div>
            </div>
            <div class="draft-team-panel team-2">
              <div style="font-weight:800;margin-bottom:10px;color:var(--accent)">${esc(r.mode === '2v2' ? t('team2Label') : t('fighter2Label'))}</div>
              <div class="draft-fighter-grid" style="margin:0;">
                ${r.team2Fighters.map((f) => renderFighterCardHTML(f, { extraClass: 'picked-2', disabled: true })).join('')}
              </div>
            </div>
          </div>`;

      body.innerHTML = `
        <div class="draft-meta-bar">
          <span>${icon('map', 'icon-xs')} <strong>${esc(r.map ? r.map.name : t('unknownMap'))}</strong></span>
          <span>${icon('coin', 'icon-xs')} ${esc(t('draftCoinFlip'))} <strong>${esc(firstLbl)}</strong></span>
          <span>${icon('scale', 'icon-xs')} ${esc(ffa ? t('draftEloSpread') : t('draftEloDiff'))} <strong>${r.eloDiff}</strong></span>
        </div>
        ${cardsHTML}
        <div class="grid-2">
          <button type="button" class="btn btn-secondary" id="btn-draft-reroll">${icon('rematch')}<span>${esc(t('draftRerollBtn'))}</span></button>
          <button type="button" class="btn btn-primary" id="btn-draft-handoff">${icon('swords')}<span>${esc(t('draftSendBtn'))}</span></button>
        </div>
      `;

      document.getElementById('btn-draft-reroll').addEventListener('click', () => startDraft(state, deps));
      document.getElementById('btn-draft-handoff').addEventListener('click', () => {
        LogTab.applyDraftHandoff(state, {
          mode: r.mode,
          team1Ids: r.team1Fighters.map((f) => f.id),
          team2Ids: r.team2Fighters.map((f) => f.id),
          ffaIds: (r.ffaFighters || []).map((f) => f.id),
          mapId: r.map?.id,
          firstPlayerTeam: r.firstPlayerTeam
        }, deps);
      });
      return;
    }

    // 2. PICK 1 OF 3 (with Pass-the-Phone privacy mode)
    if (pick3Deal) {
      const d = pick3Deal;
      const ffa = isFFAMode(d.mode);
      const firstLbl = ffa ? t('ffaPlayerSlot', { n: d.firstPlayerTeam }) : (d.firstPlayerTeam === 1 ? t('firstTeam1') : t('firstTeam2'));
      const allSelected = d.slots.every((s) => Boolean(s.selectedId));

      const slotTitle = (slot) => ffa
        ? t('ffaPlayerSlot', { n: slot.team })
        : (slot.team === 1 ? t('draftTeam1Slot', { n: slot.slotIndex + 1 }) : t('draftTeam2Slot', { n: slot.slotIndex + 1 }));

      if (state.draft.passPhone && !allSelected) {
        const curSlot = d.slots[state.draft.pick3Turn] || d.slots.find((s) => !s.selectedId);
        if (state.draft.handoffLocked) {
          renderPassPhoneInterstitial(body, slotTitle(curSlot), () => {
            state.draft.handoffLocked = false;
            renderStage(state, deps);
          });
          return;
        }

        body.innerHTML = `
          <div class="draft-banner">
            <span>${esc(slotTitle(curSlot))} (${state.draft.pick3Turn + 1}/${d.slots.length})</span>
          </div>
          <div class="draft-fighter-grid">
            ${curSlot.options.map((f) => renderFighterCardHTML(f, {
              dataAttrs: `data-pick3-step="${esc(curSlot.id)}" data-fid="${esc(f.id)}"`
            })).join('')}
          </div>
        `;
        body.querySelectorAll('[data-pick3-step]').forEach((btn) => {
          btn.addEventListener('click', () => {
            curSlot.selectedId = btn.dataset.fid;
            state.draft.pick3Turn += 1;
            state.draft.handoffLocked = state.draft.pick3Turn < d.slots.length;
            renderStage(state, deps);
          });
        });
        return;
      }

      body.innerHTML = `
        <div class="draft-meta-bar">
          <span>${icon('map', 'icon-xs')} <strong>${esc(d.map ? d.map.name : t('unknownMap'))}</strong></span>
          <span>${icon('coin', 'icon-xs')} ${esc(t('draftCoinFlip'))} <strong>${esc(firstLbl)}</strong></span>
        </div>
        ${d.slots.map((slot) => `
          <div class="pick3-slot-box">
            <div class="pick3-slot-title">${esc(slotTitle(slot))}</div>
            <div class="draft-fighter-grid" style="margin:0;">
              ${slot.options.map((f) => {
                const isPicked = slot.selectedId === f.id;
                const cls = isPicked ? `picked-${slot.team}` : '';
                const tagText = ffa ? t('draftPickedPlayerTag', { team: slot.team }) : t('draftPickedTag', { team: slot.team });
                const tag = isPicked ? `<span class="draft-tag t${slot.team}">${esc(tagText)}</span>` : '';
                return renderFighterCardHTML(f, {
                  extraClass: cls,
                  tagHTML: tag,
                  dataAttrs: `data-pick3-slot="${esc(slot.id)}" data-fid="${esc(f.id)}"`
                });
              }).join('')}
            </div>
          </div>
        `).join('')}
        <div class="grid-2">
          <button type="button" class="btn btn-secondary" id="btn-draft-reroll">${icon('rematch')}<span>${esc(t('draftRerollBtn'))}</span></button>
          <button type="button" class="btn btn-primary" id="btn-draft-handoff" ${allSelected ? '' : 'disabled'}>${icon('swords')}<span>${esc(t('draftSendBtn'))}</span></button>
        </div>
      `;

      body.querySelectorAll('[data-pick3-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slot = d.slots.find((s) => s.id === btn.dataset.pick3Slot);
          if (slot) slot.selectedId = btn.dataset.fid;
          renderStage(state, deps);
        });
      });

      document.getElementById('btn-draft-reroll').addEventListener('click', () => startDraft(state, deps));
      document.getElementById('btn-draft-handoff').addEventListener('click', () => {
        if (!d.slots.every((s) => Boolean(s.selectedId))) return toast(t('draftErrSelectAll'), true);
        if (ffa) {
          LogTab.applyDraftHandoff(state, { mode: d.mode, ffaIds: d.slots.map((s) => s.selectedId), mapId: d.map?.id, firstPlayerTeam: d.firstPlayerTeam }, deps);
        } else {
          LogTab.applyDraftHandoff(state, {
            mode: d.mode,
            team1Ids: d.slots.filter((s) => s.team === 1).map((s) => s.selectedId),
            team2Ids: d.slots.filter((s) => s.team === 2).map((s) => s.selectedId),
            mapId: d.map?.id,
            firstPlayerTeam: d.firstPlayerTeam
          }, deps);
        }
      });
      return;
    }

    // 3. TOURNAMENT LIMITED POOL BAN & PICK (UMLeague Style — Open Board + 3-Map Draft)
    if (banPickSession) {
      const s = banPickSession;
      const ffa = isFFAMode(s.mode);
      const done = UnmatchedDraft.isSessionComplete(s);
      const curStep = !done ? s.steps[s.stepIndex] : null;
      const isMapPhase = curStep && curStep.action === 'map_ban';
      const firstLbl = ffa ? t('ffaPlayerSlot', { n: s.firstPlayerTeam }) : (s.firstPlayerTeam === 1 ? t('firstTeam1') : t('firstTeam2'));

      let bannerText = t('draftComplete');
      let phaseKind = 'done';
      if (curStep) {
        phaseKind = curStep.action;
        if (curStep.action === 'map_ban') {
          bannerText = ffa
            ? t('draftStepMapBanPlayer', { team: curStep.team })
            : t('draftStepMapBan', { team: curStep.team });
        } else if (curStep.action === 'ban') {
          bannerText = ffa
            ? t('draftStepBanPlayer', { team: curStep.team })
            : t('draftStepBan', { team: curStep.team });
        } else {
          bannerText = ffa
            ? t('draftStepPickPlayer', { team: curStep.team })
            : t('draftStepPick', { team: curStep.team });
        }
      }

      const fById = new Map(s.pool.map((f) => [f.id, f.name]));
      const slotCount = ffa ? getFFACount(s.mode) : 2;
      const summaryItems = Array.from({ length: slotCount }, (_, idx) => {
        const slotNum = idx + 1;
        const lbl = ffa ? t('draftPickedPlayerTag', { team: slotNum }) : (slotNum === 1 ? t('team1Label') : t('team2Label'));
        const names = (s.picksBySlot[slotNum] || []).map((id) => fById.get(id) || '?').join(' + ') || '—';
        return `<div class="tourn-slot-pill t${slotNum}"><span class="tourn-slot-lbl">${esc(lbl)}</span><strong>${esc(names)}</strong></div>`;
      }).join('');

      body.innerHTML = `
        <div class="draft-banner phase-${esc(phaseKind)}">
          <span class="inline-meta">
            ${icon(done ? 'check' : (phaseKind === 'pick' ? 'swords' : 'ban'), 'icon-sm')}
            <span>${esc(bannerText)} (${Math.min(s.stepIndex + (done ? 0 : 1), s.steps.length)}/${s.steps.length})</span>
          </span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-draft-undo" ${s.stepIndex === 0 ? 'disabled' : ''}>${icon('undo', 'icon-xs')}<span>${esc(t('draftUndoBtn'))}</span></button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-draft-reroll-top">${icon('rematch', 'icon-xs')}<span>${esc(t('draftRerollPoolBtn'))}</span></button>
          </div>
        </div>

        <div class="tourn-summary-strip">${summaryItems}</div>

        <div class="draft-meta-bar">
          <span>${icon('map', 'icon-xs')} <strong>${esc(s.map ? s.map.name : '—')}</strong></span>
          <span>${icon('coin', 'icon-xs')} ${esc(t('draftCoinFlip'))} <strong>${esc(firstLbl)}</strong></span>
        </div>

        <div class="tourn-section-head ${!done && !isMapPhase ? 'active-phase' : ''}">
          ${icon('swords', 'icon-xs')}
          <span>${esc(t('draftFighterPoolTitle', { n: s.pool.length }))}</span>
        </div>

        <div class="draft-fighter-grid ${isMapPhase ? 'phase-muted' : ''}">
          ${s.pool.map((f) => {
            const isBan = s.bannedIds.includes(f.id);
            let pickedBy = 0;
            for (let slot = 1; slot <= 4; slot++) {
              if ((s.picksBySlot[slot] || []).includes(f.id)) { pickedBy = slot; break; }
            }
            let cls = '';
            let tag = '';
            if (isBan) {
              cls = 'banned';
              tag = `<span class="draft-tag ban">${esc(t('draftBannedTag'))}</span>`;
            } else if (pickedBy > 0) {
              cls = `picked-${pickedBy}`;
              const lbl = ffa ? t('draftPickedPlayerTag', { team: pickedBy }) : t('draftPickedTag', { team: pickedBy });
              tag = `<span class="draft-tag t${pickedBy}">${esc(lbl)}</span>`;
            }
            return renderFighterCardHTML(f, {
              extraClass: cls,
              tagHTML: tag,
              disabled: done || isMapPhase || isBan || pickedBy > 0,
              dataAttrs: `data-bp-fid="${esc(f.id)}"`
            });
          }).join('')}
        </div>

        ${s.mapPool && s.mapPool.length > 0 ? `
          <div class="tourn-section-head ${isMapPhase ? 'active-phase' : ''}">
            ${icon('map', 'icon-xs')}
            <span>${esc(t('draftMapPoolTitle'))}</span>
          </div>
          <div class="tourn-map-grid ${!done && !isMapPhase ? 'phase-muted' : ''}">
            ${s.mapPool.map((m) => {
              const isMapBan = s.bannedMapIds.includes(m.id);
              const isSelected = s.map && s.map.id === m.id;
              let cls = '';
              let tag = '';
              if (isMapBan) {
                cls = 'banned';
                tag = `<span class="draft-tag ban">${esc(t('draftBannedTag'))}</span>`;
              } else if (isSelected) {
                cls = 'selected-map';
                tag = `<span class="draft-tag map-win">${esc(t('draftMapSelectedTag'))}</span>`;
              }
              return `
                <button type="button" class="tourn-map-card ${cls}" ${(!isMapPhase || isMapBan) ? 'disabled' : ''} data-bp-mid="${esc(m.id)}">
                  ${tag}
                  <span class="tourn-map-icon">${icon('map')}</span>
                  <span class="tourn-map-name">${esc(m.name)}</span>
                  <span class="tourn-map-set">${esc(m.setName)}</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}

        ${done ? `
          <div class="grid-2" style="margin-top:14px;">
            <button type="button" class="btn btn-secondary" id="btn-draft-reroll">${icon('rematch')}<span>${esc(t('draftRerollBtn'))}</span></button>
            <button type="button" class="btn btn-primary" id="btn-draft-handoff">${icon('swords')}<span>${esc(t('draftSendBtn'))}</span></button>
          </div>
        ` : ''}
      `;

      document.getElementById('btn-draft-undo').addEventListener('click', () => {
        state.draft.banPickSession = UnmatchedDraft.undoBanPickStep(state.draft.banPickSession);
        renderStage(state, deps);
      });
      document.getElementById('btn-draft-reroll-top').addEventListener('click', () => startDraft(state, deps));

      body.querySelectorAll('[data-bp-fid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const step = state.draft.banPickSession.steps[state.draft.banPickSession.stepIndex];
          if (step) {
            haptic(step.action === 'ban' ? 'ban' : 'pick');
            if (step.action === 'ban') sound.play('ban');
          }
          state.draft.banPickSession = UnmatchedDraft.applyBanPickStep(state.draft.banPickSession, btn.dataset.bpFid);
          renderStage(state, deps);
        });
      });

      body.querySelectorAll('[data-bp-mid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          haptic('ban');
          sound.play('ban');
          state.draft.banPickSession = UnmatchedDraft.applyBanPickStep(state.draft.banPickSession, btn.dataset.bpMid);
          renderStage(state, deps);
        });
      });

      if (done) {
        document.getElementById('btn-draft-reroll').addEventListener('click', () => startDraft(state, deps));
        document.getElementById('btn-draft-handoff').addEventListener('click', () => {
          if (ffa) {
            const count = getFFACount(s.mode);
            const ffaIds = Array.from({ length: count }, (_, idx) => (s.picksBySlot[idx + 1] || [])[0]);
            LogTab.applyDraftHandoff(state, { mode: s.mode, ffaIds, mapId: s.map?.id, firstPlayerTeam: s.firstPlayerTeam }, deps);
          } else {
            LogTab.applyDraftHandoff(state, { mode: s.mode, team1Ids: s.team1Ids, team2Ids: s.team2Ids, mapId: s.map?.id, firstPlayerTeam: s.firstPlayerTeam }, deps);
          }
        });
      }
    }
  }

  function bindEvents(state, deps) {
    document.querySelectorAll('#draft-mode-selector button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#draft-mode-selector button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.draft.mode = btn.dataset.dmode;
        state.draft.quickResult = null;
        state.draft.pick3Deal = null;
        state.draft.banPickSession = null;
        renderSetup(state);
        renderStage(state, deps);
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
        renderSetup(state);
        renderStage(state, deps);
      });
    });

    document.getElementById('draft-antirepeat').addEventListener('change', () => renderSetup(state));
    document.getElementById('btn-start-draft').addEventListener('click', () => startDraft(state, deps));
  }

  return { renderSetup, renderStage, syncWakeLock, bindEvents };
})();
