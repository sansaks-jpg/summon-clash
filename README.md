# Summon Clash — TikTok Mini Game

Game strategi perang 1 jalur (*1-Lane Army Clash*) dengan mekanik **Gacha Summon (Common → Rare → Epic → Mythic)**, **Altar Luck Level Up**, dan **Roguelike 3-Card Wave Draft**. Dibangun menggunakan pure Canvas 2D sesuai panduan resmi [TikTok Mini Games](https://developers.tiktok.com/docs/en/develop-your-mini-game) (tanpa ketergantungan DOM/CSS di runtime).

## Struktur Project

```
summon-clash/
├── src/
│   ├── platform.js          # Adapter dual runtime (TTMinis.game Native Runtime + Browser)
│   ├── data.js              # Data 6 pasukan, 4 musuh, altar hoki, 9 kartu roguelike, 5 babak
│   └── engine.js            # Core game loop, animasi, combat, UI Canvas 2D
├── assets/                  # 13 aset sprite PNG transparan & latar medan perang (~653 KB)
├── scripts/
│   └── build-tiktok.mjs     # Bundler paket resmi TikTok Mini Game -> ./game/
├── game/                    # Output paket siap buka di TikTok DevTool (game.js, game.json, project.config.json)
├── index.html               # Preview lokal di browser
└── package.json
```

## Cara Menjalankan & Build

```bash
# Preview di browser lokal
npm run dev

# Build paket resmi TikTok Mini Game ke folder ./game/
npm run build
```

## Integrasi TikTok Mini Games

Sebelum upload lewat TikTok DevTool:
1. Isi `appid` di `game/project.config.json` (atau edit di `scripts/build-tiktok.mjs`) dengan Client Key dari TikTok Developer Portal.
2. Ganti `REPLACE_WITH_REWARDED_AD_UNIT_ID` di `src/platform.js` dengan Placement ID Rewarded Ad aktif.
3. Jalankan `npm run build` lalu import folder `game/` ke TikTok DevTool.

### Fitur Wajib TikTok yang Sudah Terintegrasi
- **Rewarded Video Ads** (`TTMinis.game.createRewardedVideoAd` + `canIUse` + hadiah hanya jika `res.isEnded === true`)
- **Revisit Rewards** (`TTMinis.game.getRevisitMissionReward` + `reportMissionRewardGranted` dengan deduplikasi per `rewardScene`)
- **Startup TTI Reporting** (`TTMinis.game.reportScene({ sceneId: 9999 })`)
- **Lifecycle & Audio** (auto-mute & save saat `onHide`)
