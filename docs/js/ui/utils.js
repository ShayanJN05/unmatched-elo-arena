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

  // --- Arena-Themed Web Audio API Synthesizer (Dark Brass, Steel & War Drums, 100% Offline) ---
  const SOUND_KEY = 'unmatched_sfx_muted';
  let audioCtx = null;
  let noiseBuf = null;

  function getAudioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function getNoiseBuffer(ctx) {
    if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  }

  function playNoiseBurst(ctx, start, dur, filterType, freq, q, peak) {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, start);
    filter.Q.setValueAtTime(q, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  function playDrumHit(ctx, start, fStart, fEnd, dur, peak) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fStart, start);
    osc.frequency.exponentialRampToValueAtTime(fEnd, start + dur);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function playBrassVoice(ctx, start, freq, dur, peak, cutoff = 950) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 0.5, start);
    filter.frequency.exponentialRampToValueAtTime(cutoff, start + 0.05);
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.4, start + dur);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function playBronzeBell(ctx, start, baseFreq, dur, peak) {
    [1, 2.756].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, start);
      const p = idx === 0 ? peak : peak * 0.35;
      const d = idx === 0 ? dur : dur * 0.55;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(p, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + d + 0.02);
    });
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

        if (type === 'turn') {
          // Crisp wooden chess-clock / tabletop token click
          playDrumHit(ctx, now, 220, 95, 0.055, 0.14);
          playNoiseBurst(ctx, now, 0.03, 'bandpass', 1400, 2.5, 0.07);
          return;
        }

        if (type === 'ban') {
          // Heavy card-slam thud + muted blade slash
          playDrumHit(ctx, now, 125, 42, 0.18, 0.24);
          playNoiseBurst(ctx, now, 0.11, 'bandpass', 850, 1.8, 0.11);
          return;
        }

        if (type === 'clash') {
          // Steel-on-steel VS impact (Fight Intro)
          playDrumHit(ctx, now, 150, 38, 0.24, 0.3);
          playNoiseBurst(ctx, now, 0.18, 'highpass', 2400, 1.2, 0.16);
          playBronzeBell(ctx, now, 980, 0.36, 0.09);
          return;
        }

        if (type === 'fight') {
          // Deep war-drum + cinematic dark brass braam (Fight Intro)
          playDrumHit(ctx, now, 96, 34, 0.42, 0.34);
          playNoiseBurst(ctx, now, 0.14, 'bandpass', 520, 1.0, 0.12);
          playBrassVoice(ctx, now + 0.02, 110, 0.52, 0.12, 760);
          playBrassVoice(ctx, now + 0.02, 164.81, 0.52, 0.09, 880);
          return;
        }

        if (type === 'win') {
          // Dark heroic arena brass fanfare (D3 -> A3 -> D4)
          const notes = [146.83, 220.0, 293.66];
          notes.forEach((freq, idx) => {
            const start = now + idx * 0.095;
            const dur = idx === 2 ? 0.48 : 0.22;
            playBrassVoice(ctx, start, freq, dur, 0.11, 1150);
          });
          playDrumHit(ctx, now, 105, 46, 0.2, 0.18);
          return;
        }

        if (type === 'warn') {
          // Moody bronze arena bell (double toll)
          playBronzeBell(ctx, now, 440, 0.38, 0.11);
          playBronzeBell(ctx, now + 0.18, 523.25, 0.42, 0.1);
          return;
        }

        if (type === 'timeup') {
          // Deep arena gong / war horn
          playDrumHit(ctx, now, 88, 36, 0.65, 0.28);
          playBronzeBell(ctx, now, 196, 0.75, 0.14);
          playBrassVoice(ctx, now + 0.04, 98, 0.68, 0.12, 620);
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
