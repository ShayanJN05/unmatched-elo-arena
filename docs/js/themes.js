window.UnmatchedThemes = (function () {
  const DEFAULT_THEME = {
    id: 'default',
    name: 'Unmatched Classic',
    subtitleFa: 'هویت اصلی آنمچد',
    subtitleEn: 'Core Unmatched Identity',
    primary: '#d92d4b',
    secondary: '#d4a853',
    accent: '#e8b954',
    bgTint: '#110f16',
    surfaceTint: '#1a1722',
    surface2Tint: '#242030',
    borderTint: '#363046',
    glow: 'rgba(217, 45, 75, 0.22)',
    patternType: 'diamonds',
    emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M9 6v12a7 7 0 0 0 14 0V6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M16 3l3 3-3 3-3-3 3-3z" fill="currentColor"/></svg>`
  };

  const FIGHTER_THEMES = {
    f_achilles: {
      id: 'f_achilles',
      name: 'Achilles',
      subtitleFa: 'اسطوره برنزی یونان',
      subtitleEn: 'Greek Bronze Legend',
      primary: '#c87d2e',
      secondary: '#e6b85c',
      accent: '#f0c975',
      bgTint: '#14110c',
      surfaceTint: '#1f1912',
      surface2Tint: '#2b2218',
      borderTint: '#4a3822',
      glow: 'rgba(200, 125, 46, 0.26)',
      patternType: 'meander',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 22c0-7 3.5-12 8-14 4.5 2 8 7 8 14l-3 3H11l-3-3z" stroke="currentColor" stroke-width="2"/><path d="M16 4v14M11 15h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 6c2-2 6-2 8 0" stroke="currentColor" stroke-width="2"/></svg>`
    },
    f_bloody_mary: {
      id: 'f_bloody_mary',
      name: 'Bloody Mary',
      subtitleFa: 'آینه شکسته گوتیک',
      subtitleEn: 'Gothic Shattered Mirror',
      primary: '#b91c3b',
      secondary: '#cbd5e1',
      accent: '#f43f5e',
      bgTint: '#120b0e',
      surfaceTint: '#1d1216',
      surface2Tint: '#2a181e',
      borderTint: '#4d222f',
      glow: 'rgba(185, 28, 59, 0.28)',
      patternType: 'shards',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><rect x="7" y="4" width="18" height="24" rx="9" stroke="currentColor" stroke-width="2"/><path d="M11 10l9 7-6 8M20 9l-7 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
    },
    f_sun_wukong: {
      id: 'f_sun_wukong',
      name: 'Sun Wukong',
      subtitleFa: 'پادشاه میمون‌ها',
      subtitleEn: 'The Monkey King',
      primary: '#dc2626',
      secondary: '#f59e0b',
      accent: '#fbbf24',
      bgTint: '#160d0b',
      surfaceTint: '#231411',
      surface2Tint: '#311c17',
      borderTint: '#592c1e',
      glow: 'rgba(220, 38, 38, 0.26)',
      patternType: 'clouds',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M7 18c2-5 5-7 9-7s7 2 9 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10 15c1.5-2.5 3.5-3.5 6-3.5s4.5 1 6 3.5" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="8" r="2.2" fill="currentColor"/><path d="M5 24h22" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`
    },
    f_yennenga: {
      id: 'f_yennenga',
      name: 'Yennenga',
      subtitleFa: 'تیرانداز طلایی',
      subtitleEn: 'Golden Archer',
      primary: '#d97706',
      secondary: '#e05a2b',
      accent: '#fbbf24',
      bgTint: '#16110b',
      surfaceTint: '#221910',
      surface2Tint: '#302315',
      borderTint: '#543b1e',
      glow: 'rgba(217, 119, 6, 0.25)',
      patternType: 'chevrons',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M9 24C9 14 14 8 23 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M8 23l15-15M18 8h5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    },
    f_blackbeard: {
      id: 'f_blackbeard',
      name: 'Blackbeard',
      subtitleFa: 'دزد دریایی کارائیب',
      subtitleEn: 'Scourge of the Seas',
      primary: '#0d9488',
      secondary: '#d4a853',
      accent: '#2dd4bf',
      bgTint: '#0b1416',
      surfaceTint: '#122024',
      surface2Tint: '#192d32',
      borderTint: '#28474f',
      glow: 'rgba(13, 148, 136, 0.25)',
      patternType: 'compass',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="10" stroke="currentColor" stroke-width="1.8"/><path d="M16 3v26M3 16h26M16 8l2.5 8-2.5 8-2.5-8L16 8z" stroke="currentColor" stroke-width="1.6"/></svg>`
    },
    f_chupacabra: {
      id: 'f_chupacabra',
      name: 'Chupacabra',
      subtitleFa: 'شکارچی شبانه جنگل',
      subtitleEn: 'Nocturnal Stalker',
      primary: '#16a34a',
      secondary: '#ea580c',
      accent: '#4ade80',
      bgTint: '#0b140e',
      surfaceTint: '#122117',
      surface2Tint: '#1a2f21',
      borderTint: '#284a33',
      glow: 'rgba(22, 163, 74, 0.24)',
      patternType: 'claws',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 7l5 18M15 5l3 21M22 8l2 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`
    },
    f_loki: {
      id: 'f_loki',
      name: 'Loki',
      subtitleFa: 'خدای نیرنگ اسکاندیناوی',
      subtitleEn: 'Norse Trickster God',
      primary: '#10b981',
      secondary: '#eab308',
      accent: '#34d399',
      bgTint: '#0b1412',
      surfaceTint: '#11211d',
      surface2Tint: '#192e28',
      borderTint: '#274d43',
      glow: 'rgba(16, 185, 129, 0.24)',
      patternType: 'runes',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M7 22c0-7 3-13 4-16 1 5 3 8 5 8s4-3 5-8c1 3 4 9 4 16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 24h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`
    },
    f_pandora: {
      id: 'f_pandora',
      name: 'Pandora',
      subtitleFa: 'جعبه اسرار و امید',
      subtitleEn: 'Vessel of Chaos & Hope',
      primary: '#8b5cf6',
      secondary: '#f59e0b',
      accent: '#a78bfa',
      bgTint: '#120e1a',
      surfaceTint: '#1c1529',
      surface2Tint: '#271e38',
      borderTint: '#433261',
      glow: 'rgba(139, 92, 246, 0.26)',
      patternType: 'diamonds',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><rect x="7" y="13" width="18" height="13" rx="2" stroke="currentColor" stroke-width="2"/><path d="M7 13l9-6 9 6M16 7v6M13 19h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
    },
    f_oda_nobunaga: {
      id: 'f_oda_nobunaga',
      name: 'Oda Nobunaga',
      subtitleFa: 'فرمانروای ژاپن فئودال',
      subtitleEn: 'Feudal Warlord of Japan',
      primary: '#b91c1c',
      secondary: '#eab308',
      accent: '#f59e0b',
      bgTint: '#150c0c',
      surfaceTint: '#211313',
      surface2Tint: '#2e1a1a',
      borderTint: '#522626',
      glow: 'rgba(185, 28, 28, 0.28)',
      patternType: 'seigaiha',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="10" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="4" stroke="currentColor" stroke-width="2"/><path d="M16 6v6M16 20v6M6 16h6M20 16h6" stroke="currentColor" stroke-width="2"/></svg>`
    },
    f_tomoe_gozen: {
      id: 'f_tomoe_gozen',
      name: 'Tomoe Gozen',
      subtitleFa: 'جنگجوی شکوفه و فولاد',
      subtitleEn: 'Blossom & Steel Warrior',
      primary: '#e11d48',
      secondary: '#6366f1',
      accent: '#fb7185',
      bgTint: '#140d15',
      surfaceTint: '#201422',
      surface2Tint: '#2c1c2f',
      borderTint: '#4f2c4a',
      glow: 'rgba(225, 29, 72, 0.25)',
      patternType: 'seigaiha',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 24L24 8M20 7l5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="13" cy="13" r="3" stroke="currentColor" stroke-width="1.8"/><circle cx="19" cy="19" r="3" stroke="currentColor" stroke-width="1.8"/></svg>`
    },
    f_dracula: {
      id: 'f_dracula',
      name: 'Dracula',
      subtitleFa: 'ارباب شب و مه',
      subtitleEn: 'Lord of the Night',
      primary: '#9f1239',
      secondary: '#e2e8f0',
      accent: '#f43f5e',
      bgTint: '#110a0d',
      surfaceTint: '#1c1015',
      surface2Tint: '#28161d',
      borderTint: '#4a202d',
      glow: 'rgba(159, 18, 57, 0.28)',
      patternType: 'gothic',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M4 15c4-4 7-3 12 2 5-5 8-6 12-2-3 1-5 4-6 7-2-2-4-2-6 0-2-2-4-2-6 0-1-3-3-6-6-7z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`
    },
    f_invisible_man: {
      id: 'f_invisible_man',
      name: 'Invisible Man',
      subtitleFa: 'شبح در مه لندن',
      subtitleEn: 'Phantom in London Fog',
      primary: '#38bdf8',
      secondary: '#94a3b8',
      accent: '#7dd3fc',
      bgTint: '#0c1218',
      surfaceTint: '#131d26',
      surface2Tint: '#1b2936',
      borderTint: '#2c4154',
      glow: 'rgba(56, 189, 248, 0.22)',
      patternType: 'fog',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><circle cx="11" cy="16" r="4.5" stroke="currentColor" stroke-width="2"/><circle cx="21" cy="16" r="4.5" stroke="currentColor" stroke-width="2"/><path d="M15.5 16h1M6 12l20-3M6 22l20-2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
    },
    f_jekyll_hyde: {
      id: 'f_jekyll_hyde',
      name: 'Jekyll & Hyde',
      subtitleFa: 'کیمیای دوگانه',
      subtitleEn: 'Dual Alchemy',
      primary: '#22c55e',
      secondary: '#a855f7',
      accent: '#4ade80',
      bgTint: '#0e1312',
      surfaceTint: '#161f1d',
      surface2Tint: '#202d2a',
      borderTint: '#324a42',
      glow: 'rgba(34, 197, 94, 0.24)',
      patternType: 'gothic',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M13 6h6M14 6v6l-5 11a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 23 23l-5-11V6" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 19h12" stroke="currentColor" stroke-width="1.8"/></svg>`
    },
    f_sherlock: {
      id: 'f_sherlock',
      name: 'Sherlock Holmes',
      subtitleFa: 'کارآگاه خیابان بیکر',
      subtitleEn: 'Baker Street Detective',
      primary: '#d4a853',
      secondary: '#3b82f6',
      accent: '#f0c975',
      bgTint: '#0e1118',
      surfaceTint: '#161b26',
      surface2Tint: '#1f2636',
      borderTint: '#364159',
      glow: 'rgba(212, 168, 83, 0.24)',
      patternType: 'gothic',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><circle cx="14" cy="14" r="7" stroke="currentColor" stroke-width="2.2"/><path d="M19.5 19.5L26 26" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`
    },
    f_geralt: {
      id: 'f_geralt',
      name: 'Geralt of Rivia',
      subtitleFa: 'فولاد و نقره • گرگ سفید',
      subtitleEn: 'Steel & Silver • White Wolf',
      primary: '#94a3b8',
      secondary: '#dc2626',
      accent: '#e2e8f0',
      bgTint: '#0f1114',
      surfaceTint: '#181b20',
      surface2Tint: '#22262e',
      borderTint: '#3a414f',
      glow: 'rgba(220, 38, 38, 0.24)',
      patternType: 'runes',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 7l16 18M24 7L8 25" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M16 4l4 5-4 4-4-4 4-5z" stroke="currentColor" stroke-width="1.8"/></svg>`
    },
    f_ciri: {
      id: 'f_ciri',
      name: 'Ciri',
      subtitleFa: 'بانوی زمان و مکان',
      subtitleEn: 'Lady of Space & Time',
      primary: '#06b6d4',
      secondary: '#a855f7',
      accent: '#22d3ee',
      bgTint: '#0b1216',
      surfaceTint: '#121d24',
      surface2Tint: '#1a2933',
      borderTint: '#2a4554',
      glow: 'rgba(6, 182, 212, 0.25)',
      patternType: 'shards',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 4l3 9 9 3-9 3-3 9-3-9-9-3 9-3 3-9z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`
    },
    f_leshen: {
      id: 'f_leshen',
      name: 'Ancient Leshen',
      subtitleFa: 'نگهبان کهن جنگل',
      subtitleEn: 'Ancient Forest Guardian',
      primary: '#65a30d',
      secondary: '#d6d3d1',
      accent: '#a3e635',
      bgTint: '#0d120b',
      surfaceTint: '#161e13',
      surface2Tint: '#202c1b',
      borderTint: '#35482c',
      glow: 'rgba(101, 163, 13, 0.24)',
      patternType: 'claws',
      emblem: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 26V14M16 14l-6-8M16 14l6-8M12 10l-4 1M20 10l4 1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 20h8l-4 6-4-6z" stroke="currentColor" stroke-width="1.8"/></svg>`
    }
  };

  function getSubtitle(theme) {
    const lang = window.UnmatchedI18n ? UnmatchedI18n.getLang() : 'fa';
    return lang === 'en' ? theme.subtitleEn : theme.subtitleFa;
  }

  function getPatternDataURI(type, strokeColor) {
    const c = encodeURIComponent(strokeColor);
    const patterns = {
      diamonds: `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><path d='M24 2L46 24L24 46L2 24Z' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1'/></svg>`,
      meander: `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><path d='M4 4h40v40H12V12h24v24H20V20h8' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1.2'/></svg>`,
      shards: `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M0 16L24 0L64 28L38 64Z M24 0L38 64' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1'/></svg>`,
      clouds: `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='36' viewBox='0 0 60 36'><path d='M0 24c8 0 8-12 18-12s10 12 18 12 8-12 18-12 6 6 6 12' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1.2'/></svg>`,
      chevrons: `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'><path d='M0 20L20 4L40 20M0 36L20 20L40 36' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1.2'/></svg>`,
      compass: `<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'><circle cx='28' cy='28' r='20' fill='none' stroke='${c}' stroke-opacity='0.06'/><path d='M28 4v48M4 28h48' stroke='${c}' stroke-opacity='0.06'/></svg>`,
      claws: `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><path d='M8 4l8 40M22 2l6 44M36 6l4 36' stroke='${c}' stroke-opacity='0.06' stroke-width='1.2'/></svg>`,
      runes: `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><path d='M24 4v40M24 12l12 12-12 12-12-12z' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1'/></svg>`,
      seigaiha: `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='24' viewBox='0 0 48 24'><path d='M0 24a24 24 0 0 1 48 0M8 24a16 16 0 0 1 32 0M16 24a8 8 0 0 1 16 0' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1'/></svg>`,
      gothic: `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='64' viewBox='0 0 48 64'><path d='M4 64V28C4 14 24 4 24 4s20 10 20 24v36' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1.2'/></svg>`,
      fog: `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='32' viewBox='0 0 64 32'><path d='M0 10h42M18 22h46' stroke='${c}' stroke-opacity='0.07' stroke-width='1.4' stroke-linecap='round'/></svg>`
    };
    const svg = patterns[type] || patterns.diamonds;
    return `url("data:image/svg+xml,${svg}")`;
  }

  function getTheme(fighterId) {
    if (!fighterId || fighterId === 'default') return DEFAULT_THEME;
    return FIGHTER_THEMES[fighterId] || DEFAULT_THEME;
  }

  function getAllThemes() {
    return [DEFAULT_THEME, ...Object.values(FIGHTER_THEMES)];
  }

  function applyGlobalTheme(fighterId) {
    const theme = getTheme(fighterId);
    const root = document.documentElement;
    root.style.setProperty('--primary', theme.primary);
    root.style.setProperty('--secondary', theme.secondary);
    root.style.setProperty('--accent', theme.accent);
    root.style.setProperty('--bg', theme.bgTint);
    root.style.setProperty('--surface', theme.surfaceTint);
    root.style.setProperty('--surface-2', theme.surface2Tint);
    root.style.setProperty('--border', theme.borderTint);
    root.style.setProperty('--glow', theme.glow);
    root.style.setProperty('--bg-pattern', getPatternDataURI(theme.patternType, theme.accent));

    try {
      localStorage.setItem('unmatched_active_theme', theme.id);
    } catch (_) {}

    const badge = document.getElementById('active-theme-pill');
    if (badge) {
      badge.innerHTML = `<span class="theme-dot" style="background:${theme.primary}"></span><span>${theme.name}</span>`;
    }
    const brandIcon = document.getElementById('brand-emblem');
    if (brandIcon) {
      brandIcon.innerHTML = theme.emblem;
    }
    return theme;
  }

  function loadSavedTheme() {
    let saved = 'default';
    try {
      saved = localStorage.getItem('unmatched_active_theme') || 'default';
    } catch (_) {}
    return applyGlobalTheme(saved);
  }

  return {
    DEFAULT_THEME,
    getTheme,
    getSubtitle,
    getAllThemes,
    applyGlobalTheme,
    loadSavedTheme,
    getPatternDataURI
  };
})();
