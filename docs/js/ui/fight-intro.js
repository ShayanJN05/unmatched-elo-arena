window.FightIntro = (function () {
  const { esc, t, sound, haptic } = ArenaUtils;

  function play(sides, done) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ffa = sides.length > 2;
    const el = document.createElement('div');
    el.className = `fight-intro${ffa ? ' is-ffa' : ''}`;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', t('fightIntroAria'));

    const panels = sides.map((s, i) => `
      <div class="fi-panel fi-${i}" style="--c:${esc(s.theme.primary)};--a:${esc(s.theme.accent)};">
        <div class="fi-arts">${s.fighterIds.map((id) =>
          `<div class="fi-art">${FighterArt.html(id, UnmatchedThemes.getTheme(id).emblem)}</div>`).join('')}</div>
        <div class="fi-name"><strong>${esc(s.subLabel)}</strong><span>${esc(s.label)}</span></div>
      </div>`).join('');

    const sparks = Array.from({ length: 28 }, (_, i) => {
      const angle = (i / 28) * 2 * Math.PI;
      const dist = 130 + (i % 4) * 55;
      return `<i style="--x:${Math.round(Math.cos(angle) * dist)}px;--y:${Math.round(Math.sin(angle) * dist)}px;"></i>`;
    }).join('');

    el.innerHTML = `
      <div class="fi-stage">${panels}</div>
      <div class="fi-slash"></div>
      <div class="fi-ring"></div>
      <div class="fi-sparks">${sparks}</div>
      <div class="fi-vs" dir="auto">${esc(t('fightIntroVs'))}</div>
      <div class="fi-flash"></div>
      <div class="fi-go" dir="auto">${esc(t('fightIntroGo'))}</div>`;
    document.body.appendChild(el);

    const timers = [];
    let finished = false;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      document.removeEventListener('keydown', onKeyDown, true);
      el.remove();
      if (typeof done === 'function') done();
    };
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));

    document.addEventListener('keydown', onKeyDown, true);

    if (!reduced) {
      at(150, () => haptic('tap'));
      at(1500, () => { sound.play('clash'); haptic('ban'); });
      at(3000, () => { sound.play('fight'); haptic('winner'); });
    }
    at(reduced ? 1200 : 4300, finish);
    el.addEventListener('click', finish);
  }

  return { play };
})();
