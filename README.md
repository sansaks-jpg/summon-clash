# Summon Clash — Rebut Takhta

Game strategi kartu 2 jalur (React + Canvas). Build menghasilkan satu berkas `dist/index.html`.

## Alur permainan
- **Peta**: bab berisi 10 babak (biasa, Serbuan Kilat, Berburu Harta, Panglima Elit, Bos).
- **Hadiah tiap menang**: pilih 1 dari 3 kartu; kartu & hero baru terbuka di babak tertentu.
- **Upgrade**: butuh salinan kartu + emas. Ketuk sekali untuk melihat kenaikan, ketuk lagi untuk upgrade.
- **Arena hidup**: gelombang serbuan, panglima murka, Goblin Emas, hujan meteor, paceklik, ejekan lawan.
- **Alasan kembali**: tantangan per stage, 3 misi harian, kalender 7 hari, peti beruntung (dengan jaminan), Menara Abadi (roguelite).
- **Di arena**: mainkan kartu yang sama 2x, yang ke-3 jadi ELIT; combo kill memberi kristal; jurus hero.

## Tampilan
- HP (potret 450x800) dan PC (lanskap, mengikuti rasio layar) diatur di `src/ui/stage.ts`.
- Pintasan PC: 1-4 kartu, W/S jalur, Z/X/C komando, F penambang, Spasi jurus, Esc jeda, klik kanan batal; di detail kartu panah kiri/kanan.
- `node scripts/clean-art.mjs` membersihkan serpihan antar-frame dan area putih pada PNG (jalankan setelah menambah gambar).

## Berkas penting
- Aturan, kartu, hero, dan desain babak: `src/game/data.ts`
- Progresi & hadiah: `src/game/save.ts`
- Simulasi pertempuran & AI lawan: `src/game/engine.ts`
- Misi, tantangan, kalender: `src/game/meta.ts` · Menara: `src/game/tower.ts`, `src/game/relics.ts`
- Balancing kartu (bot vs bot, target 45-55%):
  `npx esbuild scripts/card-balance.ts --bundle --platform=node --loader:.png=dataurl --outfile=/tmp/cb.cjs && POOL=all node /tmp/cb.cjs`
- Uji keseimbangan dengan bot:
  `npx esbuild scripts/balance.ts --bundle --platform=node --loader:.png=dataurl --outfile=/tmp/bal.cjs && node /tmp/bal.cjs`

## Menambah gambar karakter
- Prompt untuk Flow AI: `PROMPT_FLOW_AI.txt`
- Taruh hasil mentah di `art-raw/`, lalu `node scripts/import-sheets.mjs && npm run build`
- Karakter yang belum punya PNG digambar oleh `src/game/art.ts`

## Kredit & lisensi aset
Aset gambar berasal dari repo sansaks-jpg/summon-clash. Rincian audio ada di `src/assets/audio/*CREDITS.txt`.
Perhatian: musik latar berasal dari The Battle for Wesnoth berlisensi **GPL-2.0+**. Periksa kewajibannya
(atau ganti musiknya) sebelum rilis komersial.
