# Summon Clash — Rebut Takhta

Game strategi kartu 2 jalur (React + Canvas). Build menghasilkan satu berkas `dist/index.html`.

- Aturan & angka kartu/lawan: `src/game/data.ts`
- Simulasi pertempuran & AI lawan: `src/game/engine.ts`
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
