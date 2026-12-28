# ⚔️ Unmatched Elo Arena (آنمچد)

[![CI Tests](https://github.com/ShayanJN05/unmatched-elo-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/ShayanJN05/unmatched-elo-arena/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-d92d4b?style=flat)](https://shayanjn05.github.io/unmatched-elo-arena/)
[![PWA Offline](https://img.shields.io/badge/PWA-100%25%20Offline-22c55e?style=flat)](#install-as-pwa-android--ios)

An **offline-first, bilingual (EN/FA)** Progressive Web App (PWA) & Capacitor Android companion for the **Unmatched (آنمچد)** tabletop board game. Track **1v1, 2v2, and 3P/4P Free-for-All** matches, compute dynamic **Player & Fighter Elo ratings**, run smart **Match Drafts & Randomizers**, and explore custom visual themes inspired by Unmatched's Mondo poster art.

> **Live Demo:** https://shayanjn05.github.io/unmatched-elo-arena/

---

## ✨ Key Features

- **Multi-Format Elo Engine (`docs/js/elo.js`):**
  - Dynamic K-Factor (`40` provisional `<10` games, `28` mid `<30`, `20` veteran).
  - **1v1 Duels**, **2v2 Team Average Elo**, and **3P/4P Free-for-All Pairwise Multiplayer Elo** (supports both full elimination order and winner-only ties).
  - Dual rating tracks: **Player Elo** (separate 1v1, 2v2, FFA ladders) + **Fighter Elo** (live group meta Tier List).
- **Match Draft & Randomizer (`docs/js/draft.js`):**
  - **Quick Randomizer** with Elo-balanced matchup/team pairing & coin flip.
  - **Pick 1 of 3** non-overlapping card deals per slot.
  - **Competitive Ban & Pick** with Snake Draft (`2v2`), multi-player FFA turns, Undo, Set Filtering, Anti-Repeat (excludes last 2 matches), and **One-Click Handoff** directly into the Log Match form.
- **Unmatched Visual Identity & Character Themes (`docs/js/themes.js` & `avatars.js`):**
  - **17 bespoke fighter themes** (Achilles, Sun Wukong, Oda Nobunaga, Bloody Mary, Geralt, Ciri, Sherlock, Dracula, etc.) with custom color palettes, SVG background patterns, and emblems.
  - **16 custom vector player avatars** inspired by Unmatched fighters.
  - Zero-dependency inline SVG Elo progression charts (`docs/js/chart.js`).
- **Offline Relational Storage (`docs/js/db.js`):**
  - Client-side **IndexedDB** with 5 stores (`players`, `fighters`, `maps`, `matches`, `participants`).
  - Atomic match recording/deletion, validated single-transaction JSON backup/restore, and full chronological Elo replay on delete.
- **Bilingual RTL/LTR (`docs/js/i18n.js`):** Instant **Persian (FA)** ↔ **English (EN)** toggle using CSS Logical Properties.

---

## 🏗️ Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────┐
│                    UI Layer (docs/index.html)                   │
│   Responsive Sidebar (Desktop) / Bottom Nav (Mobile) • RTL/LTR  │
└───────────────────────────────┬─────────────────────────────────┘
                                │
┌───────────────────────────────▼─────────────────────────────────┐
│             Application Controller (docs/js/app.js)             │
│    XSS-safe Rendering (esc) • Dynamic Arena • Modal Analytics   │
├──────────────┬────────────────┬────────────────┬────────────────┤
│   elo.js     │    draft.js    │   themes.js    │    chart.js    │
│ (1v1/2v2/FFA │ (Fisher-Yates, │ (17 Fighter    │ (Zero-dep SVG  │
│  UMD Engine) │  Ban/Pick FSM) │  Palettes/SVG) │  Elo Graphs)   │
└──────┬───────┴────────┬───────┴────────────────┴────────────────┘
       │                │
┌──────▼────────────────▼─────────────────────────────────────────┐
│         Persistence & Offline Layer (db.js + sw.js)             │
│   IndexedDB (5 Relational Stores) • Atomic Transactions • PWA   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Quick Start & Testing

```bash
# Serve locally with Python (no Node.js required):
python -m http.server 3000 --directory docs

# Or with Node.js:
npm start

# Run automated unit tests (Elo + Draft + FFA + Validation):
npm test
```

Open `http://localhost:3000` and click **🎲 Load Demo Data** in the **Manage** tab to explore populated leaderboards, avatars, and charts immediately.

---

## 📱 Install as PWA (Android / iOS)

1. Open the [Live Demo](https://shayanjn05.github.io/unmatched-elo-arena/) in **Google Chrome** (Android) or **Safari** (iOS).
2. Tap **Install app** / **Add to Home Screen**.
3. Once installed, the Service Worker (`sw.js`) caches all assets for **100% offline** play at the game table.

## 🤖 Build Native Android APK (Capacitor)

Prerequisites: **Node.js (LTS)** and **Android Studio**.

```bash
npm install
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, go to **Build > Build Bundle(s) / APK(s) > Build APK(s)** to generate the `.apk` file.

---

## 🇮🇷 معرفی کوتاه (فارسی)

**Unmatched Elo Arena** یک وب‌اپلیکیشن کاملاً **آفلاین (PWA)** و دوزبانه برای بازی رومیزی **آنمچد (Unmatched)** است که بدون نیاز به سرور، روی گوشی اندروید نصب می‌شود. این برنامه از ثبت مسابقات **1v1، 2v2 و ۳ یا ۴ نفره (Free-for-All)**، محاسبه رنکینگ Elo بازیکنان و کاراکترها، سیستم **درفت و رندومایزر هوشمند**، تم اختصاصی ۱۷ مبارز، آواتار بازیکنان و پشتیبان‌گیری ایمن JSON پشتیبانی می‌کند.
