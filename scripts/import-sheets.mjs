// Ubah gambar mentah Flow AI (latar putih) menjadi aset game.
// 1) Simpan hasil generate di folder art-raw/ dengan nama sesuai PROMPT_FLOW_AI.txt
// 2) Jalankan: node scripts/import-sheets.mjs && npm run build
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const RAW = "art-raw";
const CELL = 128;

/** Hapus putih yang tersambung ke tepi; putih di dalam karakter tetap utuh. */
async function cutout(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (i) => {
    if (seen[i]) return;
    const o = i * 4;
    if (data[o + 3] > 10 && Math.min(data[o], data[o + 1], data[o + 2]) < 232) return;
    seen[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop();
    data[i * 4 + 3] = 0;
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
  return { data, w, h };
}

function bounds({ data, w }, x0, y0, x1, y1) {
  let l = x1, t = y1, r = x0, b = y0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (data[(y * w + x) * 4 + 3] < 40) continue;
      if (x < l) l = x;
      if (x > r) r = x;
      if (y < t) t = y;
      if (y > b) b = y;
    }
  }
  return r < l ? null : { left: l, top: t, width: r - l + 1, height: b - t + 1 };
}

/** Titik tengah horizontal bagian kaki, supaya animasi tidak bergeser saat senjata terayun. */
function feetCenter({ data, w }, box) {
  let sum = 0, n = 0;
  for (let y = box.top + Math.floor(box.height * 0.75); y < box.top + box.height; y++) {
    for (let x = box.left; x < box.left + box.width; x++) {
      if (data[(y * w + x) * 4 + 3] >= 40) { sum += x; n++; }
    }
  }
  return n ? sum / n : box.left + box.width / 2;
}

const crop = (img, box) =>
  sharp(img.data, { raw: { width: img.w, height: img.h, channels: 4 } }).extract(box);

async function sheet(file, out) {
  const img = await cutout(file);
  const cw = Math.floor(img.w / 4);
  const ch = Math.floor(img.h / 2);
  const frames = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const box = bounds(img, col * cw, row * ch, (col + 1) * cw, (row + 1) * ch);
      if (!box) throw new Error(`frame kosong di baris ${row + 1} kolom ${col + 1}`);
      frames.push({ box, col, row, cx: feetCenter(img, box) - box.left });
    }
  }
  // satu skala untuk semua frame; kaki berada di y=110
  const scale = Math.min(
    100 / Math.max(...frames.map((f) => f.box.height)),
    124 / Math.max(...frames.map((f) => f.box.width)),
  );
  const layers = [];
  for (const f of frames) {
    const width = Math.max(1, Math.round(f.box.width * scale));
    const height = Math.max(1, Math.round(f.box.height * scale));
    const input = await crop(img, f.box).resize(width, height, { fit: "fill" }).png().toBuffer();
    const left = Math.max(0, Math.min(CELL - width, Math.round(CELL / 2 - f.cx * scale)));
    layers.push({ input, left: f.col * CELL + left, top: f.row * CELL + 110 - height });
  }
  await sharp({ create: { width: CELL * 4, height: CELL * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(layers)
    .png({ palette: true, quality: 90 })
    .toFile(out);
}

async function single(file, out, width) {
  const img = await cutout(file);
  const box = bounds(img, 0, 0, img.w, img.h);
  if (!box) throw new Error("gambar kosong");
  await crop(img, box).resize({ width }).png({ palette: true, quality: 90 }).toFile(out);
}

async function squareIcon(file, out, size) {
  const img = await cutout(file);
  const box = bounds(img, 0, 0, img.w, img.h);
  if (!box) throw new Error("gambar kosong");
  const pad = Math.round(size * 0.04);
  const inner = size - pad * 2;
  await crop(img, box)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ palette: true, quality: 92 })
    .toFile(out);
}

if (!existsSync(RAW)) {
  mkdirSync(RAW);
  console.log(`Folder ${RAW}/ dibuat. Masukkan gambar lalu jalankan lagi.`);
}

for (const f of readdirSync(RAW)) {
  if (!/\.(png|jpe?g|webp)$/i.test(f)) continue;
  const name = path.parse(f).name.toLowerCase();
  const file = path.join(RAW, f);
  let dir, job;
  if (/^(ally|enemy)_[a-z]+_sheet$/.test(name)) [dir, job] = ["src/assets/sheets", (o) => sheet(file, o)];
  else if (/^castle_(player|enemy)(_damaged)?$/.test(name)) [dir, job] = ["src/assets", (o) => single(file, o, 320)];
  else if (/^(crystal_altar|crystal_mine|crate|phoenix_egg|log_roll)$/.test(name)) [dir, job] = ["src/assets/props", (o) => single(file, o, 160)];
  else if (/^(spell|proj)_[a-z]+$/.test(name)) [dir, job] = ["src/assets/fx", (o) => single(file, o, 128)];
  else if (/^icon_[a-z]+$/.test(name)) [dir, job] = ["src/assets/icons", (o) => squareIcon(file, o, 96)];
  else if (/^chest_(wood|gold|magic)_(closed|open)$/.test(name)) [dir, job] = ["src/assets/icons", (o) => squareIcon(file, o, 220)];
  else if (/^frame_(common|rare|epic|legend|elite)$/.test(name)) [dir, job] = ["src/assets/icons", (o) => single(file, o, 240)];
  else {
    console.warn(`lewati ${f}: nama tidak dikenal`);
    continue;
  }
  mkdirSync(dir, { recursive: true });
  try {
    await job(path.join(dir, `${name}.png`));
    console.log(`ok  ${f} -> ${dir}/${name}.png`);
  } catch (e) {
    console.error(`GAGAL ${f}: ${e.message}`);
  }
}
