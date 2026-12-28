window.UnmatchedI18n = (function () {
  const STORAGE_KEY = 'unmatched_lang';
  let currentLang = 'fa';

  const DICT = {
    fa: {
      brandSub: 'رتبه‌بندی Elo و آمار نبردها',
      offlineBadge: 'آفلاین',
      themeBtnTitle: 'انتخاب تم شخصیت',
      langSwitchTitle: 'تغییر زبان به انگلیسی',
      navLog: 'ثبت نبرد جدید',
      navLogShort: 'ثبت بازی',
      navRank: 'جدول رنکینگ و Tier',
      navRankShort: 'رنکینگ',
      navStats: 'تحلیل‌ها و آمار',
      navStatsShort: 'آمار',
      navHistory: 'تاریخچه نبردها',
      navHistoryShort: 'تاریخچه',
      navManage: 'بازیکنان و مدیریت',
      navManageShort: 'مدیریت',
      sidebarDbTitle: 'دیتابیس داخلی IndexedDB',
      sidebarDbDesc: 'تمامی نتایج، آواتارها و رنکینگ‌ها بدون نیاز به اینترنت روی دستگاه ذخیره می‌شوند.',

      logTitle: 'ثبت نبرد جدید در آرنا',
      logSubtitle: 'محاسبه خودکار Elo',
      mode1v1: '⚔️ دوئل تک‌به‌تک (1v1)',
      mode2v2: '🛡️ نبرد تیمی (2v2)',
      mapLabel: 'نقشه نبرد (Battlefield)',
      firstPlayerLabel: 'شروع‌کننده بازی (First Player)',
      firstUnknown: 'نامشخص',
      firstTeam1: 'تیم ۱ / بازیکن ۱',
      firstTeam2: 'تیم ۲ / بازیکن ۲',
      fighter1Label: 'مبارز اول',
      fighter2Label: 'مبارز دوم',
      team1Label: 'تیم اول',
      team2Label: 'تیم دوم',
      selectFighterBadge: 'انتخاب مبارز',
      playerLabel: 'بازیکن',
      characterLabel: 'شخصیت',
      teammateLabel: 'هم‌تیمی',
      teammateCharLabel: 'شخصیت هم‌تیمی',
      noPlayersPreview: 'بازیکنی ثبت نشده — از تب مدیریت بازیکن بسازید',
      addFirstOption: 'ابتدا از بخش مدیریت اضافه کنید',
      winnerLabel: 'پیروز میدان',
      winTeam1: '🏆 پیروزی تیم ۱',
      winTeam2: '🏆 پیروزی تیم ۲',
      notesLabel: 'یادداشت نبرد (اختیاری)',
      notesPlaceholder: 'مثلاً: پیروزی نفس‌گیر با ۱ جون باقی‌مانده!',
      saveMatchBtn: '⚔️ ثبت نتیجه و محاسبه Elo',

      rankTitle: 'جدول رتبه‌بندی آرنا',
      rankSubtitle: 'برای نمودار و تم کلیک کنید',
      rank1v1: 'بازیکنان 1v1',
      rank2v2: 'بازیکنان 2v2',
      rankFighters: 'مبارزان (Tier List)',
      noPlayersRank: 'هنوز بازیکنی ثبت نشده. از تب مدیریت بازیکن اضافه کنید یا دیتای نمونه را بزنید.',
      gamesWord: 'بازی',
      winsWord: 'برد',
      winRateShort: 'برد',
      detailsThemeHint: 'جزئیات و تم ◀',
      profileChartHint: 'پروفایل و نمودار ◀',

      statsOverviewTitle: 'نمای کلی آرنا',
      totalMatchesLbl: 'کل نبردها',
      totalPlayersLbl: 'بازیکنان',
      firstPlayerWrLbl: 'برد شروع‌کننده',
      h2hTitle: 'آمار رودررو (Head-to-Head)',
      h2hPickTwo: 'دو بازیکن مختلف انتخاب کنید.',
      h2hNoMatches: 'هنوز تقابلی بین {p1} و {p2} ثبت نشده است.',
      h2hMatchesWord: 'نبرد',
      synergyTitle: 'بهترین سینرژی‌های ۲ به ۲',
      no2v2Matches: 'هنوز بازی ۲ به ۲ ثبت نشده است.',
      mapStatsTitle: 'آمار نقشه‌ها (Battlefields)',
      noMapMatches: 'هنوز مسابقه‌ای روی نقشه‌ها ثبت نشده است.',
      mapFirstWr: '{wr}% برد شروع‌کننده',
      mapNoTurnStat: 'بدون آمار نوبت',

      historyTitle: 'تاریخچه نبردها',
      historyCount: '{n} نبرد',
      noHistory: 'تاریخچه‌ای وجود ندارد.',
      unknownMap: 'نامشخص',
      deleteBtn: 'حذف',
      confirmDeleteMatch: 'این مسابقه حذف شود؟ امتیازات Elo به‌صورت خودکار مجدد محاسبه می‌شوند.',
      toastMatchDeleted: 'مسابقه حذف و Elo بازمحاسبه شد.',

      addPlayerTitle: 'افزودن بازیکن و آواتار',
      playerNameLabel: 'نام بازیکن',
      playerNamePlaceholder: 'مثلاً: شایان...',
      avatarPickLabel: 'انتخاب آواتار اختصاصی',
      addPlayerBtn: 'افزودن بازیکن',
      managePlayersTitle: 'مدیریت آواتار بازیکنان',
      noPlayersYet: 'هنوز بازیکنی ثبت نشده است.',
      changeAvatarBtn: 'تغییر آواتار',
      addFighterTitle: 'افزودن شخصیت جدید',
      fighterNamePlaceholder: 'نام شخصیت (مثلاً: Daredevil)',
      setPlaceholder: 'نام جعبه / ست',
      roleMelee: 'Melee (نزدیک‌زن)',
      roleRanged: 'Ranged (دورزن)',
      addFighterBtn: 'افزودن شخصیت',
      addMapTitle: 'افزودن نقشه جدید',
      mapNamePlaceholder: 'نام نقشه',
      addMapBtn: 'افزودن نقشه',
      backupTitle: 'پشتیبان‌گیری و دیتابیس',
      exportBtn: '📤 خروجی JSON',
      importBtn: '📥 بازیابی JSON',
      demoBtn: '🎲 بارگذاری دیتای نمونه',
      resetBtn: '🗑️ ریست کل دیتابیس',

      closeBtn: 'بستن',
      themeModalTitle: '🎨 انتخاب تم اختصاصی مبارز',
      themeModalDesc: 'تم هر مبارز پالت رنگی، بافت پس‌زمینه و نشان بالای صفحه را متناسب با دنیای آن شخصیت تغییر می‌دهد.',
      profileTitle: 'پروفایل {name} ({mode})',
      favFighterLabel: 'محبوب‌ترین مبارز:',
      currentEloLbl: 'Elo فعلی',
      winRateLbl: 'نرخ برد ({w}/{g})',
      totalGamesLbl: 'کل بازی‌ها',
      eloTrendLbl: 'نمودار روند Elo:',
      fighterEloTrendLbl: 'نمودار روند Fighter Elo:',
      changePlayerAvatarLbl: 'تغییر آواتار بازیکن:',
      applyThemeBtn: '🎨 اعمال تم',
      combatStyleLbl: 'سبک مبارزه',
      chartStart: 'شروع',
      chartMatch: 'بازی {n}',
      chartEmpty: 'هنوز بازی‌ای در این حالت ثبت نشده است.',

      errEmptyPlayer: 'نام بازیکن نمی‌تواند خالی باشد.',
      errPlayerNotFound: 'بازیکن مورد نظر یافت نشد.',
      errEmptyFighter: 'نام کاراکتر نمی‌تواند خالی باشد.',
      errEmptyMap: 'نام نقشه نمی‌تواند خالی باشد.',
      errMinPlayers: 'برای حالت {mode} حداقل {n} بازیکن در تب مدیریت بسازید.',
      errDupPlayer: 'یک بازیکن نمی‌تواند دو بار در یک مسابقه باشد!',
      errInvalidBackup: 'فایل پشتیبان نامعتبر است.',
      errReadFile: 'خطا در خواندن فایل.',
      toastSaved: 'ثبت شد! {summary}',
      toastPlayerAdded: 'بازیکن جدید با آواتار اضافه شد.',
      toastFighterAdded: 'شخصیت جدید اضافه شد.',
      toastMapAdded: 'نقشه جدید اضافه شد.',
      toastAvatarUpdated: 'آواتار بازیکن به‌روزرسانی شد.',
      toastThemeApplied: 'تم {name} فعال شد.',
      toastExported: 'فایل پشتیبان JSON دانلود شد.',
      toastImported: 'دیتابیس با موفقیت بازیابی شد.',
      confirmDemo: 'دیتای فعلی پاک شده و چند بازیکن با آواتار و مسابقه نمونه اضافه می‌شود. ادامه می‌دهید؟',
      toastDemoLoaded: 'دیتای نمونه بارگذاری شد!',
      confirmReset: 'همه بازیکنان و مسابقات پاک شوند؟ (شخصیت‌ها و نقشه‌های پیش‌فرض باقی می‌مانند)',
      toastReset: 'دیتابیس ریست شد.',

      navDraft: 'درفت و رندومایزر',
      navDraftShort: 'درفت',
      draftTitle: 'درفت و انتخاب تصادفی نبرد',
      draftSubtitle: 'رندومایزر، ۱ از ۳ و بن و پیک',
      draftFmtQuick: '🎲 تصادفی سریع',
      draftFmtPick3: '🃏 انتخاب ۱ از ۳',
      draftFmtBanPick: '🚫 بن و پیک',
      draftBalancedLbl: '⚖️ تعادل هوشمند بر اساس Fighter Elo',
      draftAntiRepeatLbl: '🔄 حذف مبارزان ۲ بازی اخیر (Anti-Repeat)',
      draftSetsLbl: 'فیلتر جعبه‌ها (Sets) در استخر درفت:',
      draftStartBtn: '🎲 شروع درفت / قرعه‌کشی',
      draftRerollBtn: '🔄 قرعه‌کشی مجدد',
      draftSendBtn: '⚔️ ارسال به ثبت نتیجه',
      draftUndoBtn: '↩️ برگشت مرحله',
      draftCoinFlip: 'شروع‌کننده (قرعه‌کشی):',
      draftEloDiff: 'اختلاف میانگین Elo:',
      draftTeam1Slot: 'تیم ۱ — مبارز {n}',
      draftTeam2Slot: 'تیم ۲ — مبارز {n}',
      draftStepBan: 'نوبت تیم {team}: یک مبارز را حذف (Ban) کنید',
      draftStepPick: 'نوبت تیم {team}: مبارز خود را انتخاب (Pick) کنید',
      draftComplete: '✅ درفت کامل شد! آماده ورود به آرنا',
      draftBannedTag: 'حذف شد',
      draftPickedTag: 'تیم {team}',
      draftPoolCount: '{n} مبارز در استخر انتخاب',
      draftErrPool: 'تعداد مبارزان انتخاب‌شده در فیلتر جعبه‌ها کافی نیست (حداقل {n} مبارز لازم است).',
      draftErrSelectAll: 'لطفاً برای همه جایگاه‌ها یک مبارز انتخاب کنید.',
      draftHandoffToast: 'ترکیب درفت به صفحه ثبت نبرد منتقل شد!',

      modeFFA3: '🔥 ۳ نفره (FFA)',
      modeFFA4: '💥 ۴ نفره (FFA)',
      rankFFA: 'بازیکنان FFA',
      ffaPlayerSlot: 'بازیکن {n}',
      ffaPlacementLbl: 'رتبه پایان بازی',
      place1: '🥇 نفر اول (برنده)',
      place2: '🥈 نفر دوم',
      place3: '🥉 نفر سوم',
      place4: '4️⃣ نفر چهارم',
      ffaHint: 'رتبه هر بازیکن را بر اساس ترتیب حذف مشخص کنید (اگر فقط برنده مهم است، بقیه را روی نفر دوم بگذارید).',
      errNeedWinner: 'در حالت FFA حداقل یک بازیکن باید رتبه اول (برنده) داشته باشد!',
      draftStepBanPlayer: 'نوبت بازیکن {team}: یک مبارز را حذف (Ban) کنید',
      draftStepPickPlayer: 'نوبت بازیکن {team}: مبارز خود را انتخاب (Pick) کنید',
      draftPickedPlayerTag: 'بازیکن {team}',
      draftEloSpread: 'بازه اختلاف Elo:',
      mapMaxPlayersLabel: 'حداکثر بازیکن'
    },
    en: {
      brandSub: 'Elo Rankings & Battle Analytics',
      offlineBadge: 'Offline',
      themeBtnTitle: 'Choose Fighter Theme',
      langSwitchTitle: 'Switch language to Persian',
      navLog: 'Log New Match',
      navLogShort: 'Log',
      navRank: 'Rankings & Tier List',
      navRankShort: 'Ranks',
      navStats: 'Analytics & Stats',
      navStatsShort: 'Stats',
      navHistory: 'Match History',
      navHistoryShort: 'History',
      navManage: 'Players & Manage',
      navManageShort: 'Manage',
      sidebarDbTitle: 'Local IndexedDB Storage',
      sidebarDbDesc: 'All match results, avatars, and Elo ratings are stored locally on your device with zero internet required.',

      logTitle: 'Log New Arena Match',
      logSubtitle: 'Automatic Elo Calculation',
      mode1v1: '⚔️ 1v1 Duel',
      mode2v2: '🛡️ 2v2 Team Battle',
      mapLabel: 'Battlefield (Map)',
      firstPlayerLabel: 'First Player',
      firstUnknown: 'Unknown',
      firstTeam1: 'Team 1 / Player 1',
      firstTeam2: 'Team 2 / Player 2',
      fighter1Label: 'Fighter 1',
      fighter2Label: 'Fighter 2',
      team1Label: 'Team 1',
      team2Label: 'Team 2',
      selectFighterBadge: 'Select Fighter',
      playerLabel: 'Player',
      characterLabel: 'Fighter',
      teammateLabel: 'Teammate',
      teammateCharLabel: 'Teammate Fighter',
      noPlayersPreview: 'No players yet — add players in the Manage tab',
      addFirstOption: 'Add in Manage tab first',
      winnerLabel: 'Match Winner',
      winTeam1: '🏆 Team 1 Wins',
      winTeam2: '🏆 Team 2 Wins',
      notesLabel: 'Battle Notes (Optional)',
      notesPlaceholder: 'e.g., Clutch victory with 1 HP left!',
      saveMatchBtn: '⚔️ Record Match & Calculate Elo',

      rankTitle: 'Arena Leaderboard',
      rankSubtitle: 'Tap any row for chart & theme',
      rank1v1: '1v1 Players',
      rank2v2: '2v2 Players',
      rankFighters: 'Fighters (Tier List)',
      noPlayersRank: 'No players yet. Add players in the Manage tab or load demo data.',
      gamesWord: 'games',
      winsWord: 'wins',
      winRateShort: 'WR',
      detailsThemeHint: 'Details & Theme ▶',
      profileChartHint: 'Profile & Chart ▶',

      statsOverviewTitle: 'Arena Overview',
      totalMatchesLbl: 'Total Matches',
      totalPlayersLbl: 'Players',
      firstPlayerWrLbl: '1st Player WR',
      h2hTitle: 'Head-to-Head',
      h2hPickTwo: 'Select two different players.',
      h2hNoMatches: 'No head-to-head matches recorded between {p1} and {p2} yet.',
      h2hMatchesWord: 'matches',
      synergyTitle: 'Top 2v2 Synergies',
      no2v2Matches: 'No 2v2 matches recorded yet.',
      mapStatsTitle: 'Battlefield Stats',
      noMapMatches: 'No matches recorded on battlefields yet.',
      mapFirstWr: '{wr}% 1st-player win rate',
      mapNoTurnStat: 'No turn order data',

      historyTitle: 'Match History',
      historyCount: '{n} matches',
      noHistory: 'No matches recorded yet.',
      unknownMap: 'Unknown',
      deleteBtn: 'Delete',
      confirmDeleteMatch: 'Delete this match? All Elo ratings will be automatically recalculated.',
      toastMatchDeleted: 'Match deleted & Elo recalculated.',

      addPlayerTitle: 'Add Player & Avatar',
      playerNameLabel: 'Player Name',
      playerNamePlaceholder: 'e.g., Shayan...',
      avatarPickLabel: 'Choose Custom Avatar',
      addPlayerBtn: 'Add Player',
      managePlayersTitle: 'Manage Player Avatars',
      noPlayersYet: 'No players created yet.',
      changeAvatarBtn: 'Change Avatar',
      addFighterTitle: 'Add Custom Fighter',
      fighterNamePlaceholder: 'Fighter Name (e.g., Daredevil)',
      setPlaceholder: 'Box / Set Name',
      roleMelee: 'Melee',
      roleRanged: 'Ranged',
      addFighterBtn: 'Add Fighter',
      addMapTitle: 'Add Custom Battlefield',
      mapNamePlaceholder: 'Map Name',
      addMapBtn: 'Add Battlefield',
      backupTitle: 'Backup & Database',
      exportBtn: '📤 Export JSON',
      importBtn: '📥 Import JSON',
      demoBtn: '🎲 Load Demo Data',
      resetBtn: '🗑️ Reset Database',

      closeBtn: 'Close',
      themeModalTitle: '🎨 Fighter Theme Gallery',
      themeModalDesc: 'Each fighter theme transforms the color palette, background pattern, and emblem to match their world.',
      profileTitle: '{name} Profile ({mode})',
      favFighterLabel: 'Signature Fighter:',
      currentEloLbl: 'Current Elo',
      winRateLbl: 'Win Rate ({w}/{g})',
      totalGamesLbl: 'Total Games',
      eloTrendLbl: 'Elo Progression Chart:',
      fighterEloTrendLbl: 'Fighter Elo Progression:',
      changePlayerAvatarLbl: 'Change Player Avatar:',
      applyThemeBtn: '🎨 Apply Theme',
      combatStyleLbl: 'Combat Style',
      chartStart: 'Start',
      chartMatch: 'Match {n}',
      chartEmpty: 'No matches recorded in this mode yet.',

      errEmptyPlayer: 'Player name cannot be empty.',
      errPlayerNotFound: 'Player not found.',
      errEmptyFighter: 'Fighter name cannot be empty.',
      errEmptyMap: 'Map name cannot be empty.',
      errMinPlayers: 'Create at least {n} players in the Manage tab for {mode}.',
      errDupPlayer: 'A player cannot appear twice in the same match!',
      errInvalidBackup: 'Invalid backup JSON file.',
      errReadFile: 'Failed to read file.',
      toastSaved: 'Saved! {summary}',
      toastPlayerAdded: 'Player added with avatar.',
      toastFighterAdded: 'Custom fighter added.',
      toastMapAdded: 'Custom battlefield added.',
      toastAvatarUpdated: 'Player avatar updated.',
      toastThemeApplied: '{name} theme activated.',
      toastExported: 'Backup JSON downloaded.',
      toastImported: 'Database restored successfully.',
      confirmDemo: 'Current data will be replaced with sample players, avatars, and matches. Continue?',
      toastDemoLoaded: 'Demo data loaded!',
      confirmReset: 'Clear all players and matches? (Default fighters and maps will remain)',
      toastReset: 'Database reset.',

      navDraft: 'Draft & Randomizer',
      navDraftShort: 'Draft',
      draftTitle: 'Match Draft & Randomizer',
      draftSubtitle: 'Quick Random, Pick 1 of 3 & Ban/Pick',
      draftFmtQuick: '🎲 Quick Random',
      draftFmtPick3: '🃏 Pick 1 of 3',
      draftFmtBanPick: '🚫 Ban & Pick',
      draftBalancedLbl: '⚖️ Elo-Balanced Matchmaking',
      draftAntiRepeatLbl: '🔄 Exclude Last 2 Matches (Anti-Repeat)',
      draftSetsLbl: 'Filter Boxes / Sets in Draft Pool:',
      draftStartBtn: '🎲 Start Draft / Roll Match',
      draftRerollBtn: '🔄 Reroll',
      draftSendBtn: '⚔️ Send to Log Match',
      draftUndoBtn: '↩️ Undo Step',
      draftCoinFlip: 'First Player (Coin Flip):',
      draftEloDiff: 'Avg Elo Gap:',
      draftTeam1Slot: 'Team 1 — Fighter {n}',
      draftTeam2Slot: 'Team 2 — Fighter {n}',
      draftStepBan: 'Team {team} Turn: BAN a Fighter',
      draftStepPick: 'Team {team} Turn: PICK a Fighter',
      draftComplete: '✅ Draft Complete! Ready for Battle',
      draftBannedTag: 'BANNED',
      draftPickedTag: 'Team {team}',
      draftPoolCount: '{n} fighters in pool',
      draftErrPool: 'Not enough fighters in selected sets (need at least {n}).',
      draftErrSelectAll: 'Please pick a fighter for every slot first.',
      draftHandoffToast: 'Draft loaded into Log Match arena!',

      modeFFA3: '🔥 3P FFA',
      modeFFA4: '💥 4P FFA',
      rankFFA: 'FFA Players',
      ffaPlayerSlot: 'Player {n}',
      ffaPlacementLbl: 'Final Placement',
      place1: '🥇 1st (Winner)',
      place2: '🥈 2nd Place',
      place3: '🥉 3rd Place',
      place4: '4️⃣ 4th Place',
      ffaHint: 'Set each player placement by elimination order (or set the winner to 1st and leave others tied at 2nd).',
      errNeedWinner: 'At least one player must be ranked 1st (Winner) in FFA!',
      draftStepBanPlayer: 'Player {team} Turn: BAN a Fighter',
      draftStepPickPlayer: 'Player {team} Turn: PICK a Fighter',
      draftPickedPlayerTag: 'P{team}',
      draftEloSpread: 'Elo Spread:',
      mapMaxPlayersLabel: 'Max Players'
    }
  };

  function getLang() {
    return currentLang;
  }

  function t(key, vars = {}) {
    const table = DICT[currentLang] || DICT.fa;
    let str = table[key] !== undefined ? table[key] : (DICT.fa[key] || key);
    Object.keys(vars).forEach((k) => {
      str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), vars[k]);
    });
    return str;
  }

  function applyDOM() {
    const isFa = currentLang === 'fa';
    document.documentElement.lang = currentLang;
    document.documentElement.dir = isFa ? 'rtl' : 'ltr';

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.dataset.i18nTitle);
    });

    const langBtn = document.getElementById('btn-toggle-lang');
    if (langBtn) {
      langBtn.textContent = isFa ? 'EN' : 'فا';
      langBtn.title = t('langSwitchTitle');
    }
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'fa';
    try {
      localStorage.setItem(STORAGE_KEY, currentLang);
    } catch (_) {}
    applyDOM();
    return currentLang;
  }

  function toggleLang() {
    return setLang(currentLang === 'fa' ? 'en' : 'fa');
  }

  function init() {
    let saved = 'fa';
    try {
      saved = localStorage.getItem(STORAGE_KEY) || 'fa';
    } catch (_) {}
    return setLang(saved);
  }

  return {
    init,
    getLang,
    setLang,
    toggleLang,
    t,
    applyDOM
  };
})();
