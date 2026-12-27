window.UnmatchedAvatars = (function () {
  const AVATARS = [
    { id: 'av_achilles', nameFa: 'آشیل (کلاه‌خود اسپارتی)', nameEn: 'Achilles (Spartan Helm)', bg: '#3b2410', ring: '#e6b85c',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#2c1b0e"/><path d="M12 34c0-11 5-19 12-21 7 2 12 10 12 21l-5 4H17l-5-4z" fill="#c87d2e" stroke="#f0c975" stroke-width="2"/><path d="M18 11c3-5 9-5 12 0" stroke="#dc2626" stroke-width="4" stroke-linecap="round"/><path d="M24 20v12M17 24h14" stroke="#1a1108" stroke-width="3" stroke-linecap="round"/></svg>` },
    { id: 'av_wukong', nameFa: 'سون ووکونگ (تاج طلایی)', nameEn: 'Sun Wukong (Golden Circlet)', bg: '#3f120d', ring: '#fbbf24',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#32100c"/><circle cx="24" cy="25" r="11" fill="#dc2626" stroke="#fbbf24" stroke-width="2"/><path d="M12 22c3-7 7-10 12-10s9 3 12 10" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="11" r="3" fill="#fbbf24"/><path d="M18 27h12" stroke="#fef3c7" stroke-width="2.5" stroke-linecap="round"/></svg>` },
    { id: 'av_oda', nameFa: 'اودا نوبوناگا (سامورایی)', nameEn: 'Oda Nobunaga (Samurai)', bg: '#350f12', ring: '#f59e0b',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#260c0e"/><path d="M11 33l4-13h18l4 13H11z" fill="#991b1b" stroke="#f59e0b" stroke-width="2"/><path d="M12 14l12 7 12-7" stroke="#fbbf24" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="18" r="3" fill="#fbbf24"/></svg>` },
    { id: 'av_mary', nameFa: 'بلادی مری (آینه سرخ)', nameEn: 'Bloody Mary (Crimson Mirror)', bg: '#2c0b14', ring: '#f43f5e',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#1f080e"/><rect x="13" y="8" width="22" height="32" rx="11" fill="#3f111f" stroke="#e2e8f0" stroke-width="2"/><path d="M17 17l13 9-8 10M30 14l-10 9" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/></svg>` },
    { id: 'av_geralt', nameFa: 'گرالت (مدالیون گرگ)', nameEn: 'Geralt (Wolf Medallion)', bg: '#1c2026', ring: '#cbd5e1',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#171a20"/><path d="M12 12l6 6h12l6-6-2 17-10 9-10-9-2-17z" fill="#334155" stroke="#e2e8f0" stroke-width="2" stroke-linejoin="round"/><circle cx="19" cy="24" r="2.2" fill="#ef4444"/><circle cx="29" cy="24" r="2.2" fill="#ef4444"/></svg>` },
    { id: 'av_ciri', nameFa: 'سیری (ستاره خون کهن)', nameEn: 'Ciri (Elder Blood Star)', bg: '#0e242c', ring: '#22d3ee',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#0c1c24"/><path d="M24 7l4.5 12.5L41 24l-12.5 4.5L24 41l-4.5-12.5L7 24l12.5-4.5L24 7z" fill="#0891b2" stroke="#a5f3fc" stroke-width="2" stroke-linejoin="round"/></svg>` },
    { id: 'av_sherlock', nameFa: 'شرلوک هولمز (ذره‌بین)', nameEn: 'Sherlock Holmes (Magnifier)', bg: '#161e2e', ring: '#d4a853',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#131926"/><circle cx="21" cy="21" r="10" fill="#1e293b" stroke="#d4a853" stroke-width="2.6"/><path d="M28.5 28.5L38 38" stroke="#d4a853" stroke-width="4" stroke-linecap="round"/><path d="M17 18a5 5 0 0 1 6-2" stroke="#93c5fd" stroke-width="2" stroke-linecap="round"/></svg>` },
    { id: 'av_dracula', nameFa: 'دراکولا (خفاش خونین)', nameEn: 'Dracula (Crimson Bat)', bg: '#2a0a14', ring: '#e11d48',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#1d070e"/><path d="M6 22c6-6 11-4 18 3 7-7 12-9 18-3-4 2-7 6-9 11-3-3-6-3-9 0-3-3-6-3-9 0-2-5-5-9-9-11z" fill="#9f1239" stroke="#fda4af" stroke-width="1.8" stroke-linejoin="round"/></svg>` },
    { id: 'av_invisible', nameFa: 'مرد نامرئی (عینک و مه)', nameEn: 'Invisible Man (Goggles)', bg: '#0f2230', ring: '#38bdf8',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#0c1a26"/><circle cx="17" cy="24" r="6" fill="#0ea5e9" fill-opacity="0.3" stroke="#7dd3fc" stroke-width="2.2"/><circle cx="31" cy="24" r="6" fill="#0ea5e9" fill-opacity="0.3" stroke="#7dd3fc" stroke-width="2.2"/><path d="M23 24h2M10 15l28-3M10 34l28-2" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/></svg>` },
    { id: 'av_jekyll', nameFa: 'جکیل و هاید (معجون)', nameEn: 'Jekyll & Hyde (Elixir)', bg: '#10261c', ring: '#4ade80',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#0d1e17"/><path d="M19 10h10M21 10v8l-8 15a3 3 0 0 0 2.6 4.5h16.8A3 3 0 0 0 35 33l-8-15v-8" fill="#166534" stroke="#86efac" stroke-width="2" stroke-linejoin="round"/><path d="M15 28h18" stroke="#a855f7" stroke-width="2.5"/></svg>` },
    { id: 'av_yennenga', nameFa: 'یننگا (کمان و تیر)', nameEn: 'Yennenga (Bow & Arrow)', bg: '#331d0b', ring: '#f59e0b',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#261508"/><path d="M13 36C13 21 20 12 35 12" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/><path d="M12 35L35 12M27 12h8v8" stroke="#fde68a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>` },
    { id: 'av_blackbeard', nameFa: 'بلک‌بیرد (قطب‌نما)', nameEn: 'Blackbeard (Compass)', bg: '#0d2629', ring: '#2dd4bf',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#0a1e21"/><circle cx="24" cy="24" r="13" stroke="#d4a853" stroke-width="2"/><path d="M24 9l4 15-4 15-4-15L24 9z" fill="#0d9488" stroke="#99f6e4" stroke-width="1.5"/></svg>` },
    { id: 'av_loki', nameFa: 'لوکی (شاخ‌های نیرنگ)', nameEn: 'Loki (Horns of Mischief)', bg: '#0c261f', ring: '#34d399',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#091d17"/><path d="M11 33c0-10 4-18 6-22 2 7 4 11 7 11s5-4 7-11c2 4 6 12 6 22" stroke="#eab308" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 35h20" stroke="#34d399" stroke-width="3" stroke-linecap="round"/></svg>` },
    { id: 'av_pandora', nameFa: 'پاندورا (جعبه اسرار)', nameEn: 'Pandora (Mystery Box)', bg: '#1f1333', ring: '#a78bfa',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#180f29"/><rect x="11" y="20" width="26" height="17" rx="3" fill="#6d28d9" stroke="#ddd6fe" stroke-width="2"/><path d="M11 20l13-9 13 9" stroke="#fbbf24" stroke-width="2.4" stroke-linejoin="round"/><circle cx="24" cy="28" r="3" fill="#fbbf24"/></svg>` },
    { id: 'av_leshen', nameFa: 'لشن کهن (شاخ جنگل)', nameEn: 'Ancient Leshen (Antlers)', bg: '#16240e', ring: '#a3e635',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#111c0b"/><path d="M24 38V22M24 22l-9-11M24 22l9-11M18 15l-6 2M30 15l6 2" stroke="#d6d3d1" stroke-width="2.4" stroke-linecap="round"/><path d="M18 28h12l-6 9-6-9z" fill="#4d7c0f" stroke="#bef264" stroke-width="1.8"/></svg>` },
    { id: 'av_crown', nameFa: 'قهرمان آنمچد (تاج)', nameEn: 'Arena Champion (Crown)', bg: '#2b1620', ring: '#e8b954',
      svg: `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="14" fill="#201118"/><path d="M10 33l3-15 11 7 11-7 3 15H10z" fill="#d92d4b" stroke="#f0c975" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="13" r="3" fill="#f0c975"/></svg>` }
  ];

  function getAll() {
    return AVATARS;
  }

  function getById(id) {
    return AVATARS.find((a) => a.id === id) || AVATARS[AVATARS.length - 1];
  }

  function getName(av) {
    const lang = window.UnmatchedI18n ? UnmatchedI18n.getLang() : 'fa';
    return lang === 'en' ? av.nameEn : av.nameFa;
  }

  function renderHTML(avatarId, sizeClass = 'av-md') {
    const av = getById(avatarId);
    return `<span class="player-avatar ${sizeClass}" style="--av-ring:${av.ring}" title="${getName(av)}">${av.svg}</span>`;
  }

  return {
    getAll,
    getById,
    getName,
    renderHTML
  };
})();
