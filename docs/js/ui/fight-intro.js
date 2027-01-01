window.FightIntro = (function () {
  const { esc, sound, haptic } = ArenaUtils;

  function play(sides, done) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ffa = sides.length > 2;
    const el = document.createElement('div');
    el.className = `fight-intro${ffa ? ' is-ffa' : ''}`;

    const panels = sides.map((s, i) => `
      <div class="fi-panel fi-${i}" style="--c:${s.theme.primary};--a:${s.theme.accent};">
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
      <div class="fi-vs">VS</div>
      <div class="fi-flash"></div>
      <div class="fi-go">${UnmatchedI18n.getLang() === 'en' ? 'FIGHT!' : 'نبرد!'}</div>`;
    document.body.appendChild(el);

    const timers = [];
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      el.remove();
      done();
    };
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));

    if (!reduced) {
      at(150, () => haptic('tap'));
      at(1500, () => { sound.play('warn'); haptic('ban'); });
      at(3000, () => { sound.play('timeup'); haptic('winner'); });
    }
    at(reduced ? 1200 : 4300, finish);
    el.addEventListener('click', finish);
  }

  return { play };
})();
