window.FighterArt = (function () {
  const IDS = new Set(["f_achilles", "f_blackbeard", "f_bloody_mary", "f_chupacabra", "f_ciri", "f_dracula", "f_geralt", "f_invisible_man", "f_jekyll_hyde", "f_leshen", "f_loki", "f_oda_nobunaga", "f_pandora", "f_sherlock", "f_sun_wukong", "f_tomoe_gozen", "f_yennenga"]);
  // returns the fighter's picture, or the theme emblem when there is none
  function html(id, fallback) {
    return IDS.has(id)
      ? `<img class="fighter-art" src="./img/fighters/${id}.webp" alt="" draggable="false">`
      : fallback;
  }
  return { html };
})();
