window.ArenaUtils = (function () {
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function t(key, vars) {
    return UnmatchedI18n.t(key, vars);
  }

  function icon(name, extraClass = '') {
    return window.ArenaIcons ? ArenaIcons.svg(name, extraClass) : '';
  }

  function isFFAMode(m) {
    return m === 'ffa3' || m === 'ffa4';
  }

  function getFFACount(m) {
    return m === 'ffa4' ? 4 : 3;
  }

  function toast(msg, isError = false) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.style.background = isError ? '#ef4444' : '#22c55e';
    el.style.color = isError ? '#fff' : '#052e16';
    el.style.display = 'block';
    clearTimeout(el._timer);
    el._timer = setTimeout(() => { el.style.display = 'none'; }, 3200);
  }

  function formatProvisionalBadge(gamesCount) {
    if (gamesCount < 10) {
      return `<span class="prov-badge">${esc(t('provisionalTag'))}</span>`;
    }
    return '';
  }

  function fillSelect(id, items, labelFn, emptyLabel = null) {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    if (items.length === 0) {
      sel.innerHTML = `<option value="">${esc(emptyLabel || t('addFirstOption'))}</option>`;
      return;
    }
    sel.innerHTML = items.map((x) => `<option value="${esc(x.id)}">${esc(labelFn(x))}</option>`).join('');
    if (items.some((x) => x.id === prev)) sel.value = prev;
  }

  function getRecentFighterIds(state, limit = 6) {
    const seen = [];
    const seenSet = new Set();
    for (const match of state.matches) {
      const pts = state.participants.filter((pt) => pt.matchId === match.id);
      for (const pt of pts) {
        if (pt.fighterId && !seenSet.has(pt.fighterId)) {
          seenSet.add(pt.fighterId);
          seen.push(pt.fighterId);
          if (seen.length >= limit) return seen;
        }
      }
    }
    return seen;
  }

  function renderEmptyState(message, { ctaLabel = null, ctaAction = null, ctaIcon = 'userPlus' } = {}) {
    const btn = ctaLabel
      ? `<button type="button" class="btn btn-primary btn-sm empty-cta-btn" data-empty-action="${esc(ctaAction || '')}">${icon(ctaIcon)}<span>${esc(ctaLabel)}</span></button>`
      : '';
    return `<div class="empty-state"><p>${esc(message)}</p>${btn}</div>`;
  }

  async function exportJsonFile(data, filename) {
    const jsonText = JSON.stringify(data, null, 2);
    const cap = window.Capacitor;

    if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
      const Plugins = cap.Plugins || {};
      const Filesystem = Plugins.Filesystem;
      const Share = Plugins.Share;
      if (Filesystem && Share) {
        const writeRes = await Filesystem.writeFile({
          path: filename,
          data: jsonText,
          directory: 'CACHE',
          encoding: 'utf8'
        });
        await Share.share({
          title: filename,
          url: writeRes.uri,
          dialogTitle: filename
        });
        return;
      }
    }

    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function haptic(type = 'tap') {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      const patterns = {
        tap: 12,
        pick: 14,
        winner: 20,
        ban: [30, 35, 30],
        warn: [40, 50, 40],
        timeup: [80, 60, 80, 60, 120],
        success: [15, 45, 25]
      };
      const pattern = patterns[type] ?? patterns.tap;

      const capHaptics = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
      if (capHaptics) {
        if (type === 'ban' && typeof capHaptics.notification === 'function') {
          capHaptics.notification({ type: 'WARNING' }).catch(() => {});
          return;
        }
        if (type === 'success' && typeof capHaptics.notification === 'function') {
          capHaptics.notification({ type: 'SUCCESS' }).catch(() => {});
          return;
        }
        if (typeof capHaptics.impact === 'function') {
          capHaptics.impact({ style: type === 'winner' ? 'MEDIUM' : 'LIGHT' }).catch(() => {});
          return;
        }
      }

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
  }


  const PREFS_KEY = 'unmatched_user_prefs';
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  return {};
    }
  }

  function savePrefs(patch) {
    try {
      const next = { ...loadPrefs(), ...patch };
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      return next;
    } catch (_) {
      return {};
    }
  }

  // --- Lightweight Web Audio API Synthesizer (100% Offline, Zero Assets) ---
  const SOUND_KEY = 'unmatched_sfx_muted';
  let audioCtx = null;

  function getAudioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  const sound = {
    isMuted() {
      try {
        return localStorage.getItem(SOUND_KEY) === '1';
      } catch (_) {
        return false;
      }
    },
    setMuted(muted) {
      try {
        localStorage.setItem(SOUND_KEY, muted ? '1' : '0');
      } catch (_) {}
      return this.isMuted();
    },
    toggleMute() {
      return this.setMuted(!this.isMuted());
    },
    play(type) {
      if (this.isMuted()) return;
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const now = ctx.currentTime;

        if (type === 'ban') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(210, now);
          osc.frequency.exponentialRampToValueAtTime(88, now + 0.13);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.15);
          return;
        }

        if (type === 'win') {
          const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + idx * 0.065;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.001, start);
            gain.gain.linearRampToValueAtTime(0.12, start + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.23);
          });
          return;
        }

        if (type === 'warn') {
          [660, 880].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + idx * 0.12;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.11, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.1);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.11);
          });
          return;
        }

        if (type === 'timeup') {
          [520, 440, 360].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + idx * 0.16;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.16, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.16);
          });
        }
      } catch (_) {}
    }
  };

  // --- Screen Wake Lock Manager (keeps screen awake during active Draft/Ban) ---
  let wakeSentinel = null;
  let wakeWanted = false;

  async function requestWake() {
    if (!wakeWanted) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      if (wakeSentinel && !wakeSentinel.released) return;
      wakeSentinel = await navigator.wakeLock.request('screen');
      wakeSentinel.addEventListener('release', () => {
        wakeSentinel = null;
      });
    } catch (_) {}
  }

  async function releaseWake() {
    try {
      if (wakeSentinel) {
        await wakeSentinel.release();
        wakeSentinel = null;
      }
    } catch (_) {}
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && wakeWanted) {
        requestWake();
      }
    });
  }

  const wakeLock = {
    setActive(active) {
      wakeWanted = Boolean(active);
      if (wakeWanted) requestWake();
      else releaseWake();
    }
  };

  function formatDuration(ms) {
    const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const pad = (n) => String(n).padStart(2, '0');
    const h = Math.floor(sec / 3600);
    const mmss = `${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
    return h ? `${h}:${mmss}` : mmss;
  }

  return {
    esc,
    t,
    icon,
    isFFAMode,
    getFFACount,
    toast,
    formatProvisionalBadge,
    fillSelect,
    getRecentFighterIds,
    renderEmptyState,
    haptic,
    loadPrefs,
    savePrefs,
    sound,
    wakeLock,
    formatDuration,
    exportJsonFile
  };
})();
