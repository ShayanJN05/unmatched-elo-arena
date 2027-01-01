window.MatchTimer = (function () {
  const { esc, t, icon, isFFAMode, getFFACount, toast, haptic, sound, wakeLock, loadPrefs, savePrefs, formatDuration } = ArenaUtils;

  let session = null;
  let tickTimer = null;
  let onFinishCb = null;

  function buildSidesFromState(state) {
    const pMap = new Map(state.players.map((p) => [p.id, p]));
    const fMap = new Map(state.fighters.map((f) => [f.id, f]));
    const l = state.log;

    if (isFFAMode(state.mode)) {
      const count = getFFACount(state.mode);
      return state.log.ffa.slice(0, count).map((slot, idx) => {
        const p = pMap.get(slot.playerId);
        const f = fMap.get(slot.fighterId);
        const th = UnmatchedThemes.getTheme(slot.fighterId);
        return {
          team: idx + 1,
          label: p ? p.name : t('ffaPlayerSlot', { n: idx + 1 }),
          subLabel: f ? f.name : '',
          playerIds: slot.playerId ? [slot.playerId] : [],
          avatarIds: p ? [p.avatarId] : [],
          theme: th,
          fighterId: slot.fighterId,
          fighterIds: [slot.fighterId],
          totalMs: 0,
          eliminated: false
        };
      });
    }

    const is2v2 = state.mode === '2v2';
    return [1, 2].map((teamNum) => {
      const p1 = pMap.get(l[`t${teamNum}p1`]);
      const f1 = fMap.get(l[`t${teamNum}f1`]);
      const p2 = is2v2 ? pMap.get(l[`t${teamNum}p2`]) : null;
      const f2 = is2v2 ? fMap.get(l[`t${teamNum}f2`]) : null;
      const th = UnmatchedThemes.getTheme(l[`t${teamNum}f1`]);

      const label = is2v2
        ? `${p1 ? p1.name : '?'} + ${p2 ? p2.name : '?'}`
        : (p1 ? p1.name : (teamNum === 1 ? t('fighter1Label') : t('fighter2Label')));
      const subLabel = is2v2
        ? `${f1 ? f1.name : '?'} + ${f2 ? f2.name : '?'}`
        : (f1 ? f1.name : '');

      return {
        team: teamNum,
        label,
        subLabel,
        playerIds: is2v2
          ? [l[`t${teamNum}p1`], l[`t${teamNum}p2`]].filter(Boolean)
          : [l[`t${teamNum}p1`]].filter(Boolean),
        avatarIds: is2v2
          ? [p1?.avatarId, p2?.avatarId].filter(Boolean)
          : [p1?.avatarId].filter(Boolean),
        theme: th,
        fighterId: l[`t${teamNum}f1`],
        fighterIds: is2v2 ? [l[`t${teamNum}f1`], l[`t${teamNum}f2`]] : [l[`t${teamNum}f1`]],
        totalMs: 0,
        eliminated: false
      };
    });
  }

  function getNextActiveIndex(sides, fromIdx) {
    const n = sides.length;
    for (let step = 1; step <= n; step++) {
      const idx = (fromIdx + step) % n;
      if (!sides[idx].eliminated) return idx;
    }
    return fromIdx;
  }

  function getOverlay() {
    return document.getElementById('timer-overlay');
  }

  function stopInterval() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function close() {
    stopInterval();
    wakeLock.setActive(false);
    session = null;
    onFinishCb = null;
    const ov = getOverlay();
    if (ov) {
      ov.classList.add('hidden');
      ov.innerHTML = '';
    }
    document.body.classList.remove('timer-open');
  }

  function isOpen() {
    return Boolean(session);
  }

  function openSetup(state, { onFinish }) {
    const needed = UnmatchedDraft.getPlayerCount(state.mode);
    if (state.players.length < needed) {
      return toast(t('errMinPlayers', { mode: state.mode.toUpperCase(), n: needed }), true);
    }

    const sides = buildSidesFromState(state);
    const firstVal = Number(document.getElementById('match-first')?.value || 0);
    const startIndex = firstVal >= 1 && firstVal <= sides.length ? firstVal - 1 : 0;
    const mapSel = document.getElementById('match-map');
    const mapName = mapSel && mapSel.selectedOptions[0] ? mapSel.selectedOptions[0].textContent : '';

    const prefs = loadPrefs();
    const savedPreset = ['unlimited', '25', '30', 'custom'].includes(prefs.timerPreset) ? prefs.timerPreset : 'unlimited';
    const savedCustomMin = Number(prefs.timerCustomMin) >= 1 ? Number(prefs.timerCustomMin) : 25;

    onFinishCb = onFinish;
    session = {
      phase: 'setup',
      mode: state.mode,
      mapName,
      sides,
      preset: savedPreset,
      customMin: savedCustomMin,
      timeLimitMs: 0,
      activeIndex: startIndex,
      turnNumber: 1,
      totalElapsedMs: 0,
      currentTurnMs: 0,
      paused: false,
      lastTickAt: 0,
      warn5Fired: false,
      warn1Fired: false,
      timeUpFired: false,
      undoStack: []
    };

    const ov = getOverlay();
    if (!ov) return;
    ov.classList.remove('hidden');
    document.body.classList.add('timer-open');
    renderSetupScreen();
  }

  function renderSetupScreen() {
    if (!session) return;
    const ov = getOverlay();
    const s = session;
    const activeSide = s.sides[s.activeIndex];

    ov.innerHTML = `
      <div class="timer-setup-card">
        <div class="panel-header">
          <span class="panel-title inline-meta">${icon('timer')}<span>${esc(t('timerSetupTitle'))}</span></span>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-timer-cancel">${esc(t('closeBtn'))}</button>
        </div>
        <p class="timer-setup-sub">${esc(t('timerSetupSub'))}</p>

        <div class="timer-setup-roster">
          ${s.sides.map((side, idx) => `
            <div class="timer-roster-pill ${idx === s.activeIndex ? 'is-first' : ''}" style="--side-c:${side.theme.primary};">
              <span class="timer-roster-name">${esc(side.label)}</span>
              <span class="timer-roster-sub">${esc(side.subLabel)}</span>
            </div>
          `).join('')}
        </div>

        <div class="timer-first-info">
          <span>${esc(t('timerFirstTurnLbl'))}</span>
          <strong>${esc(activeSide ? activeSide.label : '')}</strong>
        </div>

        <label>${esc(t('timerLimitLabel'))}</label>
        <div class="segmented segmented-4" id="timer-preset-selector">
          <button type="button" class="${s.preset === 'unlimited' ? 'active' : ''}" data-tpreset="unlimited">${esc(t('timerUnlimited'))}</button>
          <button type="button" class="${s.preset === '25' ? 'active' : ''}" data-tpreset="25">${esc(t('timer25m'))}</button>
          <button type="button" class="${s.preset === '30' ? 'active' : ''}" data-tpreset="30">${esc(t('timer30m'))}</button>
          <button type="button" class="${s.preset === 'custom' ? 'active' : ''}" data-tpreset="custom">${esc(t('timerCustom'))}</button>
        </div>

        <div id="timer-custom-wrap" class="${s.preset === 'custom' ? '' : 'hidden'}">
          <label for="timer-custom-min">${esc(t('timerCustomMinutesLbl'))}</label>
          <input type="number" id="timer-custom-min" min="1" max="180" value="${esc(s.customMin)}" inputmode="numeric" />
        </div>

        <button type="button" class="btn btn-primary" id="btn-timer-begin" style="margin-top:8px;">
          ${icon('play')}<span>${esc(t('timerStartNowBtn'))}</span>
        </button>
      </div>
    `;

    ov.querySelector('#btn-timer-cancel').addEventListener('click', close);

    ov.querySelectorAll('#timer-preset-selector button').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.preset = btn.dataset.tpreset;
        renderSetupScreen();
      });
    });

    const customInp = ov.querySelector('#timer-custom-min');
    if (customInp) {
      customInp.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        if (Number.isFinite(val) && val >= 1) s.customMin = Math.min(180, val);
      });
    }

    ov.querySelector('#btn-timer-begin').addEventListener('click', () => {
      if (s.preset === 'custom' && customInp) {
        const val = parseInt(customInp.value, 10);
        s.customMin = Number.isFinite(val) && val >= 1 ? Math.min(180, val) : 25;
      }

      savePrefs({ timerPreset: s.preset, timerCustomMin: s.customMin });

      let limitMin = 0;
      if (s.preset === '25') limitMin = 25;
      else if (s.preset === '30') limitMin = 30;
      else if (s.preset === 'custom') limitMin = s.customMin;

      s.timeLimitMs = limitMin > 0 ? limitMin * 60 * 1000 : 0;
      // Only fire 5m / 1m warnings if the initial time limit is strictly greater than those thresholds
      s.warn5Fired = s.timeLimitMs <= 5 * 60 * 1000;
      s.warn1Fired = s.timeLimitMs <= 60 * 1000;
      s.timeUpFired = false;
      haptic('tap');
      // the clock starts only after the intro
      FightIntro.play(s.sides, () => {
        if (session !== s) return;
        s.phase = 'running';
        s.paused = false;
        s.lastTickAt = performance.now();
        wakeLock.setActive(true);
        renderRunningScreen();
        startInterval();
      });
    });
  }

  function startInterval() {
    stopInterval();
    tickTimer = setInterval(tick, 100);
  }

  function tick() {
    if (!session || session.phase !== 'running') return;
    const now = performance.now();
    const delta = Math.max(0, now - session.lastTickAt);
    session.lastTickAt = now;

    if (session.paused) return;

    session.totalElapsedMs += delta;
    session.currentTurnMs += delta;
    session.sides[session.activeIndex].totalMs += delta;

    if (session.timeLimitMs > 0) {
      const rem = session.timeLimitMs - session.totalElapsedMs;
      if (!session.warn5Fired && rem <= 5 * 60 * 1000 && rem > 60 * 1000) {
        session.warn5Fired = true;
        haptic('warn');
        sound.play('warn');
        toast(t('timerWarn5mToast'));
      }
      if (!session.warn1Fired && rem <= 60 * 1000 && rem > 0) {
        session.warn1Fired = true;
        haptic('warn');
        sound.play('warn');
        toast(t('timerWarn1mToast'), true);
      }
      if (!session.timeUpFired && rem <= 0) {
        session.timeUpFired = true;
        haptic('timeup');
        sound.play('timeup');
        renderRunningScreen();
        return;
      }
    }

    updateClockDisplays();
  }

  function getClockStateClass() {
    if (!session || session.timeLimitMs <= 0) return '';
    const rem = session.timeLimitMs - session.totalElapsedMs;
    if (rem <= 0) return 'state-timeup';
    if (rem <= 60 * 1000) return 'state-warn-1m';
    if (rem <= 5 * 60 * 1000) return 'state-warn-5m';
    return '';
  }

  function updateClockDisplays() {
    if (!session) return;
    const ov = getOverlay();
    if (!ov) return;

    const mainEl = ov.querySelector('#timer-main-clock');
    const turnEl = ov.querySelector('#timer-turn-clock');
    const tapZone = ov.querySelector('#timer-tap-zone');

    if (mainEl) {
      const displayMs = session.timeLimitMs > 0
        ? Math.max(0, session.timeLimitMs - session.totalElapsedMs)
        : session.totalElapsedMs;
      mainEl.textContent = formatDuration(displayMs);
    }

    if (turnEl) {
      turnEl.textContent = formatDuration(session.currentTurnMs);
    }

    if (tapZone) {
      const cls = getClockStateClass();
      tapZone.classList.remove('state-warn-5m', 'state-warn-1m', 'state-timeup');
      if (cls) tapZone.classList.add(cls);
    }

    session.sides.forEach((side, idx) => {
      const el = ov.querySelector(`[data-side-clock="${idx}"]`);
      if (el) el.textContent = formatDuration(side.totalMs);
    });
  }

  function switchTurn() {
    if (!session || session.phase !== 'running' || session.paused) return;
    const nextIdx = getNextActiveIndex(session.sides, session.activeIndex);
    if (nextIdx === session.activeIndex) return;

    // Flush exact delta up to this moment
    tick();

    session.undoStack.push({
      type: 'turn',
      prevActive: session.activeIndex,
      prevTurnMs: session.currentTurnMs,
      prevTurnNumber: session.turnNumber
    });

    session.activeIndex = nextIdx;
    session.currentTurnMs = 0;
    session.turnNumber += 1;
    haptic('tap');
    sound.play('turn');
    renderRunningScreen();
  }

  function undoTurn() {
    if (!session || session.undoStack.length === 0) return;
    tick();

    const last = session.undoStack.pop();
    if (last.type === 'turn') {
      // Return time accrued since the accidental tap back to the previous side
      const accidentalMs = session.currentTurnMs;
      session.sides[session.activeIndex].totalMs = Math.max(0, session.sides[session.activeIndex].totalMs - accidentalMs);
      session.sides[last.prevActive].totalMs += accidentalMs;
      session.activeIndex = last.prevActive;
      session.currentTurnMs = last.prevTurnMs + accidentalMs;
      session.turnNumber = last.prevTurnNumber;
      haptic('tap');
      renderRunningScreen();
    } else if (last.type === 'elim') {
      session.sides[last.targetIdx].eliminated = last.prevEliminated;
      session.activeIndex = last.prevActive;
      haptic('tap');
      renderRunningScreen();
    }
  }

  function togglePause() {
    if (!session || session.phase !== 'running') return;
    if (!session.paused) {
      tick();
      session.paused = true;
    } else {
      session.paused = false;
      session.lastTickAt = performance.now();
    }
    haptic('tap');
    renderRunningScreen();
  }

  function toggleEliminate(idx) {
    if (!session || !isFFAMode(session.mode)) return;
    const target = session.sides[idx];
    if (!target) return;

    const aliveCount = session.sides.filter((s) => !s.eliminated).length;
    if (!target.eliminated && aliveCount <= 1) return; // Keep at least 1 active player

    tick();
    session.undoStack.push({
      type: 'elim',
      targetIdx: idx,
      prevEliminated: target.eliminated,
      prevActive: session.activeIndex
    });

    target.eliminated = !target.eliminated;
    if (target.eliminated && idx === session.activeIndex) {
      session.activeIndex = getNextActiveIndex(session.sides, idx);
      session.currentTurnMs = 0;
    }
    haptic('ban');
    renderRunningScreen();
  }

  function finishMatch() {
    if (!session) return;
    if (!session.paused) tick();

    const result = {
      totalMs: Math.round(session.totalElapsedMs),
      timeLimitSec: session.timeLimitMs > 0 ? Math.round(session.timeLimitMs / 1000) : null,
      timedOut: Boolean(session.timeLimitMs > 0 && session.totalElapsedMs >= session.timeLimitMs),
      turns: session.turnNumber,
      sides: session.sides.map((s) => ({
        team: s.team,
        label: s.label,
        playerIds: s.playerIds,
        totalMs: Math.round(s.totalMs),
        eliminated: Boolean(s.eliminated)
      }))
    };

    const cb = onFinishCb;
    close();
    haptic('success');
    if (typeof cb === 'function') cb(result);
  }

  function renderRunningScreen() {
    if (!session) return;
    const ov = getOverlay();
    const s = session;
    const activeSide = s.sides[s.activeIndex];
    const ffa = isFFAMode(s.mode);
    const hasLimit = s.timeLimitMs > 0;
    const mainDisplayMs = hasLimit
      ? Math.max(0, s.timeLimitMs - s.totalElapsedMs)
      : s.totalElapsedMs;
    const stateCls = getClockStateClass();
    const aliveCount = s.sides.filter((x) => !x.eliminated).length;

    ov.innerHTML = `
      <div class="timer-fullscreen" style="--timer-primary:${activeSide.theme.primary};--timer-accent:${activeSide.theme.accent};--timer-bg:${activeSide.theme.bgTint};">
        <div class="timer-topbar">
          <div class="timer-topbar-meta">
            <span class="role-chip">${esc(s.mode.toUpperCase())}</span>
            <span class="timer-turn-pill">${esc(t('timerTurnNum', { n: s.turnNumber }))}</span>
          </div>
          <div class="timer-topbar-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-timer-undo" ${s.undoStack.length === 0 ? 'disabled' : ''}>
              ${icon('undo', 'icon-xs')}<span>${esc(t('timerUndoTurnBtn'))}</span>
            </button>
            <button type="button" class="btn ${s.paused ? 'btn-primary' : 'btn-secondary'} btn-sm" id="btn-timer-pause">
              ${icon(s.paused ? 'play' : 'pause', 'icon-xs')}<span>${esc(s.paused ? t('timerResumeBtn') : t('timerPauseBtn'))}</span>
            </button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-timer-end">
              ${icon('check', 'icon-xs')}<span>${esc(t('timerEndMatchBtn'))}</span>
            </button>
          </div>
        </div>

        ${s.timeUpFired ? `
          <div class="timer-timeup-alert" role="alert">
            ${icon('alertTriangle')}<span>${esc(t('timerTimeUpBanner'))}</span>
          </div>
        ` : ''}

        <button type="button" class="timer-tap-zone ${stateCls} ${s.paused ? 'is-paused' : ''}" id="timer-tap-zone" ${s.paused ? 'aria-disabled="true"' : ''}>
          <div class="timer-active-banner">
            <span class="timer-active-emblem">${FighterArt.html(activeSide.fighterId, activeSide.theme.emblem)}</span>
            <div>
              <div class="timer-active-lbl">${esc(t('timerActiveTurnLbl'))}</div>
              <div class="timer-active-name">${esc(activeSide.label)}</div>
            </div>
          </div>

          <div class="timer-main-label">${esc(hasLimit ? t('timerRemainingLbl') : t('timerElapsedLbl'))}</div>
          <div class="timer-main-clock" id="timer-main-clock" dir="ltr">${formatDuration(mainDisplayMs)}</div>

          <div class="timer-turn-subbox">
            <span>${esc(t('timerTurnClockLbl'))}:</span>
            <strong id="timer-turn-clock" dir="ltr">${formatDuration(s.currentTurnMs)}</strong>
          </div>

          <div class="timer-tap-hint">
            ${s.paused
              ? `<span class="timer-paused-pill">${icon('pause', 'icon-xs')} ${esc(t('timerPausedBadge'))}</span>`
              : `<span>${esc(t('timerTapToSwitch'))}</span>`}
          </div>
        </button>

        <div class="timer-sides-grid ${ffa ? 'is-ffa' : ''}">
          ${s.sides.map((side, idx) => {
            const isActive = idx === s.activeIndex && !side.eliminated;
            return `
              <div class="timer-side-card ${isActive ? 'is-active' : ''} ${side.eliminated ? 'is-eliminated' : ''}"
                style="--side-primary:${side.theme.primary};--side-accent:${side.theme.accent};">
                <div class="timer-side-head">
                  <div class="timer-side-avatars">
                    ${side.avatarIds.map((av) => UnmatchedAvatars.renderHTML(av, 'av-sm')).join('')}
                  </div>
                  <div class="timer-side-names">
                    <div class="timer-side-name">${esc(side.label)}</div>
                    <div class="timer-side-sub">${esc(side.eliminated ? t('timerEliminatedTag') : side.subLabel)}</div>
                  </div>
                </div>
                <div class="timer-side-foot">
                  <span class="timer-side-clock" data-side-clock="${idx}" dir="ltr">${formatDuration(side.totalMs)}</span>
                  ${ffa ? `
                    <button type="button" class="btn btn-secondary btn-sm timer-elim-btn" data-toggle-elim="${idx}"
                      ${(!side.eliminated && aliveCount <= 1) ? 'disabled' : ''}>
                      ${icon(side.eliminated ? 'undo' : 'userX', 'icon-xs')}
                      <span>${esc(side.eliminated ? t('timerRestoreBtn') : t('timerEliminateBtn'))}</span>
                    </button>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    ov.querySelector('#btn-timer-pause').addEventListener('click', togglePause);
    ov.querySelector('#btn-timer-undo').addEventListener('click', undoTurn);
    ov.querySelector('#btn-timer-end').addEventListener('click', finishMatch);
    ov.querySelector('#timer-tap-zone').addEventListener('click', () => {
      if (s.paused) return;
      switchTurn();
    });

    ov.querySelectorAll('[data-toggle-elim]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleEliminate(Number(btn.dataset.toggleElim));
      });
    });
  }

  return {
    openSetup,
    close,
    isOpen
  };
})();
