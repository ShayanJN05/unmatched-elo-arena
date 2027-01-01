window.FightIntro = (function () {
  const { esc, sound, haptic } = ArenaUtils;

  function play(sides, done) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.createElement('div');
    el.className = `fight-intro${sides.length > 2 ? ' is-ffa' : ''}`;
    el.innerHTML = sides.map((s, i) => `
      <div class="fi-card fi-${i}" style="--c:${s.theme.primary};">
        <div class="fi-arts">${s.fighterIds.map((id) => FighterArt.html(id, UnmatchedThemes.getTheme(id).emblem)).join('')}</div>
        <div class="fi-fighter">${esc(s.subLabel)}</div>
        <div class="fi-player">${esc(s.label)}</div>
      </div>`).join('') + '<div class="fi-vs">VS</div>';
    document.body.appendChild(el);

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(hit);
      clearTimeout(end);
      el.remove();
      done();
    };
    const hit = setTimeout(() => { sound.play('warn'); haptic('winner'); }, reduced ? 0 : 500);
    const end = setTimeout(finish, reduced ? 900 : 1800);
    el.addEventListener('click', finish);
  }

  return { play };
})();
