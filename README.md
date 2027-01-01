# Unmatched Elo Arena (آنمچد) — v4.9

[![CI Tests](https://github.com/ShayanJN05/unmatched-elo-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/ShayanJN05/unmatched-elo-arena/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-d92d4b?style=flat)](https://shayanjn05.github.io/unmatched-elo-arena/)
[![License: MIT](https://img.shields.io/badge/License-MIT-e8b954.svg)](./LICENSE)

An **offline-first, bilingual (EN/FA)** Progressive Web App (PWA) & Capacitor Android companion for the **Unmatched (آنمچد)** tabletop board game.

> **Live Demo:** https://shayanjn05.github.io/unmatched-elo-arena/

## Highlights (v4.9)
- **Split-Arena Face-Off Showdown (`docs/js/ui/log-tab.js`):**
  - Side-by-side fighter cards with custom fighter artwork (`docs/img/fighters/*.webp`) and per-half dynamic themes.
  - Supports **1v1**, **2v2**, **3P FFA**, **4P FFA**, and **1v1/2v2 Draws (Ties)**.
  - Searchable **Fighter Picker** with Recently Used fighters, per-card random dice, VS side-swap, live **Win Probability & Elo Delta Preview**, and instant **Undo / Rematch**.
- **Cinematic Fight Intro & Full-Screen Match Timer (`docs/js/ui/fight-intro.js`, `docs/js/ui/timer-overlay.js`):**
  - Full-screen tap-to-pass turn clock with pause (rules discussion), undo turn, 2v2 team turns, and FFA player elimination.
  - Optional match time limits (No Limit, 25 min, 30 min, Custom) with 5-minute / 1-minute haptic & audio alerts and a non-intrusive "Time's Up" banner.
  - Match durations and per-player times are saved with the match and shown in History.
- **Arena-Themed Web Audio SFX (`docs/js/ui/utils.js`):**
  - Offline-synthesized war drums, steel clash, dark brass fanfare, bronze bell, and tabletop turn-clock click.
- **Tournament Draft & Randomizer (`docs/js/ui/draft-tab.js`):**
  - **Quick Random** (Elo-balanced), **Pick 1 of 3** (with Pass-the-Phone privacy screen), and **Tournament Limited-Pool Ban & Pick** with **3-Map Draft**.
- **Fighter-Adjusted Elo, Overall Tab & Analytics (`docs/js/elo.js`, `docs/js/ui/rank-tab.js`, `docs/js/ui/stats-tab.js`):**
  - Separate **1v1**, **2v2**, and **FFA** player ratings plus a weighted **Overall** tab, combined Fighter Tier List, Season filtering, rank movement arrows (↑/↓), sparklines, Head-to-Head, 2v2 Synergies, Fighter Matchup Matrix, and Battlefield stats.
- **Offline IndexedDB + Smart Merge (`docs/js/db.js`):**
  - JSON export/import, cross-device **Smart Merge** with player/fighter mapping and soft-delete tombstones, plus an isolated **Demo Mode** database.

## Screenshots & Preview
> Add screenshots or a short gameplay GIF in `docs/img/preview/` (for example `showdown.png`, `timer.png`, `intro.gif`) and link them here:
>
> ```md
> ![Showdown Arena](./docs/img/preview/showdown.png)
> ![Match Timer & Fight Intro](./docs/img/preview/intro.gif)
> ```

## Quick Start & Testing
```bash
npm install
npm run fetch:font   # Downloads Vazirmatn-VF.woff2 into docs/fonts/
npm test             # Runs Elo, Draft & IndexedDB unit tests
npm start            # Local dev server on port 3000
```

## License & Disclaimer
Released under the [MIT License](./LICENSE).
*Unofficial fan-made companion project for Unmatched. Not affiliated with Restoration Games or Mondo Games.*
