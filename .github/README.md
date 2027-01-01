# Unmatched Elo Arena (آنمچد) — v4.0

[![CI Tests](https://github.com/ShayanJN05/unmatched-elo-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/ShayanJN05/unmatched-elo-arena/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-d92d4b?style=flat)](https://shayanjn05.github.io/unmatched-elo-arena/)
[![License: MIT](https://img.shields.io/badge/License-MIT-e8b954.svg)](./LICENSE)

An **offline-first, bilingual (EN/FA)** Progressive Web App (PWA) & Capacitor Android companion for the **Unmatched (آنمچد)** tabletop board game.

> **Live Demo:** https://shayanjn05.github.io/unmatched-elo-arena/

## What's New in v4.0
- **Split-Arena Face-Off Showdown (`docs/js/ui/log-tab.js`):**
  - Replaced cluttered dropdown forms with a visual side-by-side face-off stage where **each fighter's theme paints only its own half**.
  - Tap any fighter card to open a searchable **Fighter Picker Grid** with **Recently Used** fighters.
  - Tap the winning card directly (no accidental default winner) with live **Win Probability & Elo Delta Preview** before saving.
  - Instant **Undo** & **Rematch** bar right after logging a match.
- **Streamlined 4-Tab Mobile Navigation:** Log, Draft, Ranks, and Stats (with History integrated inside Stats, and Manage moved to the top header).
- **Cohesive SVG Icon System (`docs/js/icons.js`):** Replaced raw UI emojis with uniform 2px-stroke SVG icons.
- **Pass-the-Phone Draft Mode (`docs/js/ui/draft-tab.js`):** Large turn-handoff interstitial screen between players for Pick 1 of 3 and Ban & Pick.
- **Enhanced Leaderboard (`docs/js/ui/rank-tab.js`):** Calmer table-like rows with **rank movement arrows (↑/↓)**, **mini SVG sparklines**, Provisional badges, and direct **Add Player** empty-state buttons.
- **Local Vazirmatn Font & Accessibility:** `@font-face` configured for `docs/fonts/Vazirmatn-VF.woff2` (run `npm run fetch:font` to bundle locally), full `:focus-visible`, `prefers-reduced-motion`, and `Esc` modal closing.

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
