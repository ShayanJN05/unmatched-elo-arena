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
    exportJsonFile
  };
})();
