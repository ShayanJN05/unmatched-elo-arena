(async function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  const { esc, t, icon, toast, fillSelect, loadPrefs, savePrefs, sound } = ArenaUtils;

  const state = {
    mode: '1v1',
    winnerTeam: null, // No default winner!
    rankTab: 'p1v1',
    rankSeason: 'all',
    editingMatchId: null,
    lastSavedMatch: null,
    celebrating: null,
    pendingTiming: null,
    selectedNewAvatar: 'av_geralt',
    activeThemeId: 'default',
    log: {
      t1p1: '', t1f1: '', t1p2: '', t1f2: '',
      t2p1: '', t2f1: '', t2p2: '', t2f2: '',
      ffa: [
        { playerId: '', fighterId: '', placement: null },
        { playerId: '', fighterId: '', placement: null },
        { playerId: '', fighterId: '', placement: null },
        { playerId: '', fighterId: '', placement: null }
      ]
    },
    players: [],
    fighters: [],
    maps: [],
    matches: [],
    participants: [],
    draft: {
      mode: '1v1',
      format: 'quick',
      passPhone: true,
      pick3Turn: 0,
      handoffLocked: false,
      allowedSets: null,
      quickResult: null,
      pick3Deal: null,
      banPickSession: null
    }
  };

  function switchTab(tabId) {
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-section').forEach((s) => {
      s.classList.toggle('active', s.id === tabId);
    });
    const manageBtn = document.getElementById('btn-open-manage');
    if (manageBtn) manageBtn.classList.toggle('active', tabId === 'tab-manage');
    DraftTab.syncWakeLock(state);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goToAddPlayer() {
    switchTab('tab-manage');
    setTimeout(() => document.getElementById('new-player-name')?.focus(), 100);
  }

  function updateDemoBanner() {
    const banner = document.getElementById('demo-mode-banner');
    if (banner) banner.classList.toggle('hidden', !UnmatchedDB.isDemoMode());
  }

  function renderDropdowns() {
    const locale = UnmatchedI18n.getLang() === 'fa' ? 'fa' : 'en';
    const sortedPlayers = [...state.players].sort((a, b) => a.name.localeCompare(b.name, locale));

    fillSelect('match-map', state.maps, (m) => `${m.name} (${m.setName})${(m.maxPlayers || 4) === 2 ? ' [2P]' : ' [2-4P]'}`);
    ['h2h-p1', 'h2h-p2'].forEach((id) => fillSelect(id, sortedPlayers, (p) => p.name));

    if (sortedPlayers.length >= 2) {
      const h1 = document.getElementById('h2h-p1');
      const h2 = document.getElementById('h2h-p2');
      if (h1.value === h2.value) h2.value = sortedPlayers[1].id;
    }
  }

  function renderThemeGallery() {
    const grid = document.getElementById('theme-gallery-grid');
    const themes = UnmatchedThemes.getAllThemes();
    grid.innerHTML = themes.map((th) => `
      <button type="button" class="theme-card ${th.id === state.activeThemeId ? 'active' : ''}"
        data-theme-id="${th.id}"
        style="--t-primary:${th.primary};--t-accent:${th.accent};--t-bg:${th.bgTint};--t-surface:${th.surface2Tint};--t-border:${th.borderTint};--t-glow:${th.glow};">
        <div class="theme-card-icon">${th.emblem}</div>
        <div class="theme-card-name">${esc(th.name)}</div>
        <div class="theme-card-sub">${esc(UnmatchedThemes.getSubtitle(th))}</div>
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

  function updateSoundButton() {
    const btn = document.getElementById('btn-toggle-sound');
    if (!btn) return;
    const muted = sound.isMuted();
    btn.innerHTML = icon(muted ? 'volumeX' : 'volume2');
    btn.title = t(muted ? 'soundOffTitle' : 'soundOnTitle');
    btn.classList.toggle('muted-btn', muted);
  }

  async function renderAllDynamicViews() {
    updateDemoBanner();
    updateSoundButton();
    renderDropdowns();
    LogTab.renderShowdown(state, { goToAddPlayer });
    await RankTab.render(state, { refreshState, goToAddPlayer });
    StatsTab.render(state);
    HistoryTab.render(state, { refreshState, switchTab, goToAddPlayer });
    ManageTab.renderAvatarPicker(state);
    ManageTab.renderPlayers(state, { refreshState });
    DraftTab.renderSetup(state);
    DraftTab.renderStage(state, { switchTab, goToAddPlayer });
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
    const activeMatches = matches.filter((m) => !m.deletedAt);
    const activeMatchIds = new Set(activeMatches.map((m) => m.id));
    state.matches = activeMatches.sort((a, b) => b.timestamp - a.timestamp);
    state.participants = participants.filter((pt) => activeMatchIds.has(pt.matchId));

    await renderAllDynamicViews();
  }

  document.getElementById('btn-toggle-lang').addEventListener('click', () => {
    UnmatchedI18n.toggleLang();
    renderAllDynamicViews();
  });

  document.getElementById('btn-toggle-sound').addEventListener('click', () => {
    const muted = sound.toggleMute();
    updateSoundButton();
    if (!muted) sound.play('win');
    toast(t(muted ? 'toastSoundOff' : 'toastSoundOn'));
  });

  document.getElementById('match-map').addEventListener('change', (e) => {
    if (e.target.value) savePrefs({ lastMapId: e.target.value });
  });

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('btn-open-manage').addEventListener('click', () => switchTab('tab-manage'));

  document.getElementById('btn-open-themes').addEventListener('click', () => {
    renderThemeGallery();
    document.getElementById('theme-modal').classList.add('open');
  });

  const closeModals = () => {
    document.getElementById('detail-modal').classList.remove('open');
    document.getElementById('theme-modal').classList.remove('open');
    document.getElementById('picker-modal').classList.remove('open');
  };

  document.getElementById('btn-close-modal').addEventListener('click', closeModals);
  document.getElementById('btn-close-theme-modal').addEventListener('click', closeModals);
  document.getElementById('btn-close-picker-modal').addEventListener('click', closeModals);
  ['detail-modal', 'theme-modal', 'picker-modal'].forEach((id) => {
    document.getElementById(id).addEventListener('click', (e) => {
      if (e.target.id === id) closeModals();
    });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModals(); });

  document.getElementById('btn-exit-demo').addEventListener('click', async () => {
    UnmatchedDB.exitDemoMode();
    state.editingMatchId = null;
    state.lastSavedMatch = null;
    state.winnerTeam = null;
    await UnmatchedDB.initSeedIfNeeded();
    await refreshState();
    toast(t('demoExitedToast'));
  });

  LogTab.bindEvents(state, { refreshState, goToAddPlayer });
  DraftTab.bindEvents(state, { switchTab, goToAddPlayer });
  RankTab.bindEvents(state, { refreshState, goToAddPlayer });
  StatsTab.bindEvents(state);
  HistoryTab.bindEvents(state, { refreshState, switchTab, goToAddPlayer });
  ManageTab.bindEvents(state, { refreshState, updateDemoBanner });

  // Boot
  ArenaIcons.hydrateDOM();
  UnmatchedI18n.init();
  const loadedTheme = UnmatchedThemes.loadSavedTheme();
  state.activeThemeId = loadedTheme.id;

  const savedPrefs = loadPrefs();
  if (savedPrefs.lastMode && ['1v1', '2v2', 'ffa3', 'ffa4'].includes(savedPrefs.lastMode)) {
    state.mode = savedPrefs.lastMode;
    document.querySelectorAll('#mode-selector button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === state.mode);
    });
  }

  await UnmatchedDB.initSeedIfNeeded();
  await refreshState();

  if (savedPrefs.lastMapId) {
    const mapSel = document.getElementById('match-map');
    if (mapSel && [...mapSel.options].some((o) => o.value === savedPrefs.lastMapId)) {
      mapSel.value = savedPrefs.lastMapId;
    }
  }
})();
