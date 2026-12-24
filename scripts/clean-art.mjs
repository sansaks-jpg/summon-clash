// Membersihkan PNG: (1) buang serpihan yang bocor antar-frame, (2) luruskan pijakan frame
// supaya animasi tidak bergetar, (3) lubangi area putih yang gagal transparan.
// Jalankan: node scripts/clean-art.mjs   (aman diulang)
import sharp from "sharp";
import { readdirSync } from "node:fs";

const read = async (f) => {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
const write = (f, d, w, h) => sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(f);

function components(w, h, inside) {
  const seen = new Uint8Array(w * h);
  const out = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !inside(s)) continue;
    const px = [s];
    seen[s] = 1;
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let i = 0; i < px.length; i++) {
      const p = px[i], x = p % w, y = (p / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, n = ny * w + nx;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[n] || !inside(n)) continue;
          seen[n] = 1;
          px.push(n);
        }
    }
    out.push({ px, x0, x1, y0, y1 });
  }
  return out;
}

const CELL = 128;
const FLYING = /bee|bat|dragon/;
const dir = "src/assets/sheets/";
for (const name of readdirSync(dir)) {
  const { data, w, h } = await read(dir + name);
  const out = Buffer.alloc(data.length);
  const report = [];
  for (let row = 0; row < 2; row++) {
    const frames = [];
    for (let col = 0; col < 4; col++) {
      const cell = Buffer.alloc(CELL * CELL * 4);
      for (let y = 0; y < CELL; y++) data.copy(cell, y * CELL * 4, ((row * CELL + y) * w + col * CELL) * 4, ((row * CELL + y) * w + (col + 1) * CELL) * 4);
      const comps = components(CELL, CELL, (p) => cell[p * 4 + 3] > 20).sort((a, b) => b.px.length - a.px.length);
      const main = comps[0].px.length;
      let removed = 0;
      for (const c of comps.slice(1)) {
        const edge = c.x0 <= 1 || c.x1 >= CELL - 2;
        if ((edge && c.px.length < main * 0.12) || c.px.length < 14) {
          for (const p of c.px) cell.fill(0, p * 4, p * 4 + 4);
          removed++;
        }
      }
      // pijakan: piksel terbawah badan utama, dan tengah badan bagian bawah
      const body = comps[0];
      const band = body.px.filter((p) => ((p / CELL) | 0) > body.y1 - (body.y1 - body.y0) * 0.45);
      const cx = band.reduce((n, p) => n + (p % CELL), 0) / band.length;
      frames.push({ cell, bottom: body.y1, cx, removed });
    }
    const med = (a) => a.slice().sort((x, y) => x - y)[2];
    const bottom = med(frames.map((f) => f.bottom));
    const cx = med(frames.map((f) => f.cx));
    frames.forEach((f, col) => {
      let dx = Math.round(cx - f.cx);
      let dy = bottom - f.bottom;
      // Serangan boleh bergerak (melompat, menerjang); hanya koreksi getaran kecil
      const limit = row === 0 ? 8 : 4;
      if (Math.abs(dx) > limit) dx = 0;
      if (Math.abs(dy) > limit || FLYING.test(name)) dy = 0;
      report.push(`${f.bottom}/${f.cx.toFixed(0)}${f.removed ? "*" + f.removed : ""}`);
      for (let y = 0; y < CELL; y++)
        for (let x = 0; x < CELL; x++) {
          const sx = x - dx, sy = y - dy;
          if (sx < 0 || sy < 0 || sx >= CELL || sy >= CELL) continue;
          f.cell.copy(out, ((row * CELL + y) * w + col * CELL + x) * 4, (sy * CELL + sx) * 4, (sy * CELL + sx) * 4 + 4);
        }
    });
  }
  console.log(name.padEnd(26), report.join(" "));
  await write(dir + name, out, w, h);
}

/** Jadikan transparan area putih polos yang cukup luas (bagian dalam gembok, sela tali parasut). */
async function punch(file, minArea, maxY = 1) {
  const { data, w, h } = await read(file);
  const white = (p) => data[p * 4 + 3] > 200 && data[p * 4] > 246 && data[p * 4 + 1] > 246 && data[p * 4 + 2] > 246 && ((p / w) | 0) < h * maxY;
  let n = 0;
  for (const c of components(w, h, white)) {
    if (c.px.length < minArea) continue;
    for (const p of c.px) data[p * 4 + 3] = 0;
    n += c.px.length;
  }
  console.log(file, "dilubangi", n);
  await write(file, data, w, h);
}
await punch("src/assets/props/crate.png", 300, 0.55);
await punch("src/assets/icons/icon_lock.png", 80, 0.5);
await punch("src/assets/icons/icon_cup.png", 80, 0.6);
await punch("src/assets/props/crate.png", 40, 0.55);
await punch("src/assets/sheets/ally_frog_sheet.png", 30);
{
  // serpihan sihir yang tertinggal di frame serang ke-4 kodok
  const f = "src/assets/sheets/ally_frog_sheet.png";
  const { data, w, h } = await read(f);
  for (let y = CELL; y < h; y++) data.fill(0, (y * w + CELL * 3) * 4, (y * w + CELL * 3 + 28) * 4);
  await write(f, data, w, h);
}
