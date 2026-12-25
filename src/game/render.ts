// Renderer canvas. Simulasi memakai dunia 450 lebar; `View` memetakannya ke layar potret atau lanskap.
import {
  BG, BG_WIDE, CASTLE_FOE, CASTLE_FOE_DAMAGED, CASTLE_ME, CASTLE_ME_DAMAGED, FX_FREEZE, FX_METEOR,
  PROJ_ARROW, PROJ_BOMB, PROJ_BOOMERANG, PROJ_DARK, PROJ_VENOM, PROJ_WEB, PROP_EGG, PROP_LOG, PROJ_FIRE, PROJ_ICE, PROP_ALTAR, PROP_CRATE, PROP_MINE, SHEETS, img,
} from "./assets";
import { CARDS, HEROES, chapterInfo, type SpellKind, type Sprite } from "./data";
import { ALTAR, BACK_X, CASTLE_X, HOLD_X, LANE_Y, unitY, type Crate, type Lane, type Match, type Roller, type Shot, type Unit } from "./engine";

/** layar = (W/2 + (x-225)*kx, cy + (y-414)*ky). `s` = skala gambar (tidak gepeng). */
export interface View { W: number; H: number; kx: number; ky: number; s: number; cy: number; cx?: number; wide: boolean; demo?: boolean }

export function battleView(W: number, H: number, wide: boolean): View {
  if (!wide) return { W, H, kx: 1, ky: 1, s: 1, cy: 414 + (H - 800) / 2, wide };
  return { W, H, kx: Math.min(2.75, (W - 90) / 450), ky: 1.55, s: 1.55, cy: 360, wide };
}

export const toScreenX = (v: View, x: number) => v.W / 2 + (x - (v.cx ?? 225)) * v.kx;
export const toScreenY = (v: View, y: number) => v.cy + (y - 414) * v.ky;
export const toWorld = (v: View, sx: number, sy: number) => ({ x: (sx - v.W / 2) / v.kx + 225, y: (sy - v.cy) / v.ky + 414 });

interface Particle { x: number; y: number; vx: number; vy: number; t: number; max: number; col: string; r: number }
interface Text { x: number; y: number; t: number; text: string; col: string; size: number }
interface Ring { x: number; y: number; t: number; r: number; col: string }
interface Warn { lane: Lane; card: keyof typeof CARDS; t: number }
interface Boom { x: number; y: number; t: number; r: number; kind: "fire" | "frost" | "bless" | "zap" | "vortex" }
interface Flash { x: number; y: number; t: number; col: string }
interface Ghost { x: number; y: number; lane: Lane; t: number; sprite: Sprite; size: number; mirror: boolean; lift: number; side: number }

export interface Fx {
  parts: Particle[];
  texts: Text[];
  rings: Ring[];
  warns: Warn[];
  booms: Boom[];
  flashes: Flash[];
  ghosts: Ghost[];
  seen: Map<number, Ghost>;
  shots: Set<Shot>;
  shake: number;
  roar: number;
  roarCol: string;
  flash: { me: number; foe: number };
}

export const createFx = (): Fx => ({
  parts: [], texts: [], rings: [], warns: [], booms: [], flashes: [], ghosts: [], seen: new Map(), shots: new Set(),
  shake: 0, roar: 0, roarCol: "#ffcd3c", flash: { me: 0, foe: 0 },
});

const SHOT_GLOW: Record<Shot["kind"], string> = { arrow: "#fff1c4", bolt: "#fff1c4", fire: "#ff9a2b", ice: "#9fe6ff", dark: "#c98bff", bomb: "#ffb04a", boomerang: "#ffd98a", venom: "#b6f04a", web: "#f2f2ff" };
const liftOf = (u: Unit, T: number) => (u.s.flying && u.eggT <= 0 ? 30 + Math.sin(T * 4 + u.id) * 4 : 0);

function burst(fx: Fx, x: number, y: number, col: string, n: number, speed: number) {
  for (let i = 0; i < n && fx.parts.length < 260; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, t: 0, max: 0.35 + Math.random() * 0.3, col, r: 2 + Math.random() * 2.5 });
  }
}

export function consumeEvents(m: Match, fx: Fx) {
  for (const e of m.events) {
    switch (e.type) {
      case "spawn":
        fx.rings.push({ x: e.x, y: e.y, t: 0, r: 24, col: e.side === 1 ? "#7cc4ff" : "#ff7a66" });
        burst(fx, e.x, e.y, "#d8bd8a", 7, 60);
        break;
      case "hit":
        burst(fx, e.x, e.y, "#fff3cf", e.big ? 7 : 3, e.big ? 110 : 70);
        fx.texts.push({ x: e.x + (Math.random() - 0.5) * 14, y: e.y - 8, t: 0, text: String(Math.round(e.dmg)), col: e.side === 1 ? "#ff8a75" : "#fff", size: e.big ? 19 : 13 });
        break;
      case "death":
        burst(fx, e.x, e.y - 24, e.side === 1 ? "#9fd2ff" : "#b695e8", 12, 100);
        break;
      case "castle":
        burst(fx, CASTLE_X[e.side] + e.side * 34, 405 + Math.random() * 40, "#a99a8a", 6, 95);
        fx.texts.push({ x: CASTLE_X[e.side] + e.side * 28, y: 392, t: 0, text: String(Math.round(e.dmg)), col: e.side === -1 ? "#ffd968" : "#ff8a75", size: 17 });
        if (e.side === 1) { fx.flash.me = 0.25; fx.shake = Math.max(fx.shake, 4); }
        else fx.flash.foe = 0.25;
        break;
      case "blast": {
        const kind = ({ meteor: "fire", freeze: "frost", bless: "bless", zap: "zap", vortex: "vortex", log: "fire" } as const)[e.kind];
        fx.booms.push({ x: e.x, y: e.y, t: 0, r: e.radius, kind });
        if (e.kind === "meteor") {
          fx.shake = 12;
          burst(fx, e.x, e.y - 10, "#ff8a2b", 26, 200);
          burst(fx, e.x, e.y - 10, "#4a3428", 16, 150);
        } else if (e.kind === "zap") {
          fx.shake = Math.max(fx.shake, 5);
          burst(fx, e.x, e.y - 20, "#ffe23f", 8, 140);
        } else burst(fx, e.x, e.y - 20, e.kind === "bless" ? "#9dff8c" : "#c9f4ff", 22, 130);
        break;
      }
      case "puff":
        burst(fx, e.x, e.y, e.col, 14, 90);
        if (e.text) fx.texts.push({ x: e.x, y: e.y - 14, t: -0.2, text: e.text, col: e.col, size: 16 });
        break;
      case "boom":
        fx.shake = Math.max(fx.shake, 7);
        fx.booms.push({ x: e.x, y: e.y, t: 0, r: e.radius, kind: "fire" });
        burst(fx, e.x, e.y - 20, "#ff9a2b", 20, 170);
        burst(fx, e.x, e.y - 20, "#ffe27a", 10, 100);
        break;
      case "heal":
        fx.texts.push({ x: e.x + (Math.random() - 0.5) * 16, y: e.y - 6, t: 0, text: "+", col: "#8dfa8a", size: 24 });
        break;
      case "miner":
        burst(fx, e.side === 1 ? 40 : 410, 480, "#67e0e8", 10, 80);
        break;
      case "altar":
        burst(fx, ALTAR.x, ALTAR.y - 24, e.side === 1 ? "#7cc4ff" : "#ff7a66", 22, 130);
        fx.rings.push({ x: ALTAR.x, y: ALTAR.y, t: 0, r: 50, col: e.side === 1 ? "#7cc4ff" : "#ff7a66" });
        break;
      case "pickup":
        fx.texts.push({ x: e.x, y: e.y, t: -0.4, text: e.text, col: "#ffe27a", size: 22 });
        burst(fx, e.x, e.y + 26, "#ffe27a", 16, 110);
        break;
      case "combo":
        fx.texts = fx.texts.filter((t) => !t.text.endsWith("COMBO!")); // hanya combo terbaru
        fx.texts.push({ x: e.x, y: e.y, t: -0.5, text: `${e.n}x COMBO!`, col: "#7ff3ff", size: Math.min(30, 17 + e.n * 2.5) });
        break;
      case "elite":
        fx.shake = Math.max(fx.shake, 4);
        break;
      case "ulti":
        fx.roarCol = HEROES[e.hero].color;
        fx.roar = 0.8;
        fx.shake = 9;
        break;
      case "warn":
        fx.warns.push({ lane: e.lane, card: e.card, t: 0.9 });
        break;
    }
  }

  // pasukan yang hilang dari simulasi ditampilkan memudar, bukan lenyap seketika
  const alive = new Set<number>();
  for (const u of m.units) {
    alive.add(u.id);
    fx.seen.set(u.id, {
      x: u.x, y: unitY(u), lane: u.lane, t: 0, sprite: u.s.sprite, size: u.s.size,
      mirror: u.face !== u.side, lift: u.s.flying ? 30 : 0, side: u.side,
    });
  }
  for (const [id, g] of fx.seen) {
    if (alive.has(id)) continue;
    fx.ghosts.push(g);
    fx.seen.delete(id);
  }
  // kilatan saat proyektil mengenai sasaran
  const flying = new Set(m.shots);
  for (const s of fx.shots) if (!flying.has(s)) fx.flashes.push({ x: s.x1, y: s.y1, t: 0, col: SHOT_GLOW[s.kind] });
  fx.shots = flying;
}

export function updateFx(fx: Fx, dt: number) {
  for (const p of fx.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  fx.parts = fx.parts.filter((p) => p.t < p.max);
  for (const t of fx.texts) { t.t += dt; t.y -= 30 * dt; }
  fx.texts = fx.texts.filter((t) => t.t < 0.7).slice(-30);
  for (const r of fx.rings) r.t += dt;
  fx.rings = fx.rings.filter((r) => r.t < 0.45);
  for (const b of fx.booms) b.t += dt;
  fx.booms = fx.booms.filter((b) => b.t < (b.kind === "fire" ? 2.2 : 0.9));
  for (const f of fx.flashes) f.t += dt;
  fx.flashes = fx.flashes.filter((f) => f.t < 0.18);
  for (const g of fx.ghosts) g.t += dt;
  fx.ghosts = fx.ghosts.filter((g) => g.t < 0.5);
  for (const w of fx.warns) w.t -= dt;
  fx.warns = fx.warns.filter((w) => w.t > 0);
  fx.shake = Math.max(0, fx.shake - 30 * dt);
  fx.roar = Math.max(0, fx.roar - dt);
  fx.flash.me = Math.max(0, fx.flash.me - dt);
  fx.flash.foe = Math.max(0, fx.flash.foe - dt);
}

type C2D = CanvasRenderingContext2D;

function ellipse(c: C2D, x: number, y: number, rx: number, ry: number) {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
}

const ready = (src: string | undefined) => {
  if (!src) return null;
  const im = img(src);
  return im.complete && im.naturalWidth ? im : null;
};

/** Cahaya lembut aditif. */
function glow(c: C2D, x: number, y: number, r: number, col: string, alpha: number) {
  if (r <= 0 || alpha <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = Math.min(1, alpha);
  c.fillStyle = g;
  ellipse(c, x, y, r, r);
  c.fill();
  c.restore();
}

/** Gambar di sekitar titik dunia dengan skala seragam. */
function at(c: C2D, v: View, x: number, y: number, fn: () => void, scale = v.s) {
  c.save();
  c.translate(toScreenX(v, x), toScreenY(v, y));
  c.scale(scale, scale);
  fn();
  c.restore();
}

const tinted = new Map<string, HTMLCanvasElement>();
function silhouette(src: string, color: string) {
  const key = src.length + src.slice(-48) + color;
  let cv = tinted.get(key);
  const im = ready(src);
  if (!cv && im) {
    cv = document.createElement("canvas");
    cv.width = im.naturalWidth;
    cv.height = im.naturalHeight;
    const g = cv.getContext("2d")!;
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, cv.width, cv.height);
    tinted.set(key, cv);
  }
  return cv;
}

function outlined(c: C2D, text: string, x: number, y: number, size: number, col: string) {
  c.font = `${size}px "Lilita One", sans-serif`;
  c.textAlign = "center";
  c.lineJoin = "round";
  c.lineWidth = 4;
  c.strokeStyle = "#24150c";
  c.strokeText(text, x, y);
  c.fillStyle = col;
  c.fillText(text, x, y);
}

/** Digambar pada titik asal = telapak kaki. */
function drawUnit(c: C2D, u: Unit, T: number) {
  const src = SHEETS[u.s.sprite];
  const im = ready(src);
  if (!im) return;
  const box = u.s.size * 1.18;
  if (u.burrowed) return drawMound(c, box, T);
  if (u.eggT > 0) return drawEgg(c, u, box, T);
  const lift = liftOf(u, T);
  const attacking = u.atk > 0;
  const prog = attacking ? Math.min(1, Math.max(0, 1 - u.atk / 0.5)) : 0;
  const walking = u.moving && u.frozen <= 0;
  const frame = attacking ? Math.min(3, Math.floor(prog * 4)) : u.moving || u.s.flying ? Math.floor(u.s.flying ? T * 7 + u.id : u.anim) % 4 : 0;

  // bayangan + cincin warna pihak
  const air = 1 - lift / 140;
  c.fillStyle = "rgba(40,24,12,.28)";
  ellipse(c, 0, 0, box * 0.24 * air, box * 0.07 * air);
  c.fill();
  c.strokeStyle = u.side === 1 ? "#2f86e0" : "#e0473a";
  c.lineWidth = 2;
  ellipse(c, 0, 0, box * 0.26, box * 0.085);
  c.stroke();

  if (u.s.aura) {
    c.strokeStyle = u.side === 1 ? "rgba(255,214,90,.55)" : "rgba(255,110,90,.5)";
    c.lineWidth = 2;
    c.setLineDash([5, 7]);
    c.lineDashOffset = -T * 24;
    ellipse(c, 0, 0, u.s.aura.radius * 0.6, 17);
    c.stroke();
    c.setLineDash([]);
  }
  if (u.haste > 0) glow(c, 0, -6, box * 0.34, "#ffd23f", 0.3);
  if (u.s.berserk && u.hp < u.max * 0.5) glow(c, 0, -box * 0.3, box * 0.6, "#ff3b2b", 0.45 + Math.sin(T * 10) * 0.12);
  if (u.card === "loot") glow(c, 0, -box * 0.3, box * 0.75, "#ffd23f", 0.6 + Math.sin(T * 8) * 0.2);
  if (u.elite) glow(c, 0, -box * 0.3, box * 0.6, "#ffcc3a", 0.35 + Math.sin(T * 6) * 0.1);
  if (u.buff > 0 || (u.s.charge && u.run > 1.2)) glow(c, 0, -box * 0.2, box * 0.5, u.buff > 0 ? "#ffb62b" : "#ffffff", 0.4);

  // gerak tambahan agar 4 frame terasa mulus: mantul saat jalan, napas saat diam, terjang saat serang
  let ox = 0;
  let oy = 0;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  if (u.spawn > 0) {
    const k = 1 - Math.min(1, u.spawn / 0.45); // 0 → 1
    const fall = Math.min(1, k / 0.65);
    oy = -(1 - fall * fall) * 46;
    if (k > 0.65) {
      const sq = Math.sin(((k - 0.65) / 0.35) * Math.PI) * 0.16;
      sx = 1 + sq;
      sy = 1 - sq;
    }
  } else if (attacking) {
    const swing = Math.sin(prog * Math.PI);
    ox = u.face * (u.s.ranged ? -4 : 9) * swing;
    rot = u.face * (u.s.ranged ? -0.04 : 0.07) * swing;
  } else if (walking && !u.s.flying) {
    const step = Math.abs(Math.sin(u.anim * Math.PI * 0.5));
    oy = -step * 3;
    rot = u.face * 0.025;
  } else if (u.frozen <= 0) {
    sy = 1 + Math.sin(T * 3 + u.id) * 0.018;
  }

  c.save();
  if (u.hidden) c.globalAlpha = 0.28;
  c.translate(ox, oy - lift);
  c.rotate(rot);
  c.scale(u.face !== u.side ? -sx : sx, sy);
  const dy = -box * 0.86;
  const fx = frame * 128;
  const fy = attacking ? 128 : 0;
  c.drawImage(im, fx, fy, 128, 128, -box / 2, dy, box, box);
  const iced = u.frozen > 0 && !u.snare;
  const tint = iced ? "#8fe3ff" : u.flash > 0 ? "#ffffff" : u.poisonT > 0 ? "#8fe03a" : u.weakT > 0 ? "#8a4fc8" : u.slow > 0 ? "#6fc4ff" : null;
  if (tint) {
    const t = silhouette(src, tint);
    if (t) {
      c.globalAlpha = iced ? 0.6 : u.flash > 0 ? 0.55 : 0.36;
      c.drawImage(t, fx, fy, 128, 128, -box / 2, dy, box, box);
      c.globalAlpha = 1;
    }
  }
  c.restore();

  const mid = -u.s.size * 0.45 - lift;
  if (u.frozen > 0 && u.snare === "web") drawWeb(c, 0, mid, u.s.size * 0.34);
  if (u.frozen > 0 && u.snare === "daze") {
    for (let i = 0; i < 3; i++) outlined(c, "★", Math.cos(T * 6 + i * 2.1) * 16, -u.s.size * 0.85 - lift + Math.sin(T * 6 + i * 2.1) * 5, 12, "#ffe27a");
  }
  if (u.shield > 0) {
    c.strokeStyle = `rgba(190,225,255,${0.45 + 0.45 * (u.shield / u.maxShield)})`;
    c.lineWidth = 3;
    ellipse(c, u.face * box * 0.08, mid, box * 0.34, box * 0.4);
    c.stroke();
  }
  if (u.weakT > 0) outlined(c, "▼", -u.s.size * 0.3, mid - 14, 14, "#c98bff");
  const top = -u.s.size * 0.93 - lift - (u.id % 3) * 3;
  if (u.shield > 0) {
    const w = Math.max(24, u.s.size * 0.5);
    c.fillStyle = "#dfe9f5";
    c.fillRect(-w / 2, top - 4, (w * u.shield) / u.maxShield, 3);
  }
  if (u.card === "loot") outlined(c, "$ HARTA", 0, top - 8 + Math.sin(T * 6) * 3, 14, "#ffdc55");
  if (u.elite) outlined(c, "★ ELIT", 0, top - 8 + Math.sin(T * 4) * 2, 13, "#ffdc55");
  if (u.hp < u.max) {
    const w = Math.max(24, u.s.size * 0.5);
    c.fillStyle = "#24150c";
    c.fillRect(-w / 2 - 1.5, top - 1.5, w + 3, 7);
    c.fillStyle = u.side === 1 ? "#4bb4ff" : "#ff5d4c";
    c.fillRect(-w / 2, top, (w * u.hp) / u.max, 4);
    c.fillStyle = "rgba(255,255,255,.35)";
    c.fillRect(-w / 2, top, (w * u.hp) / u.max, 1.5);
  }
}

function drawWeb(c: C2D, x: number, y: number, r: number) {
  c.strokeStyle = "rgba(245,245,255,.95)";
  c.lineWidth = 1.6;
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  for (const k of [0.45, 0.8]) {
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (i) c.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
      else c.moveTo(x + r * k, y);
    }
  }
  c.stroke();
}

/** Gundukan tanah penggali yang sedang bergerak di bawah. */
function drawMound(c: C2D, box: number, T: number) {
  c.fillStyle = "#8a6238";
  c.strokeStyle = "#24150c";
  c.lineWidth = 2.5;
  c.beginPath();
  c.ellipse(0, 0, box * 0.32, box * 0.2 + Math.sin(T * 14) * 1.5, 0, Math.PI, Math.PI * 2);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#c79a62";
  for (let i = 0; i < 4; i++) {
    const k = (T * 2 + i * 0.27) % 1;
    ellipse(c, (i - 1.5) * 11, -box * 0.14 - Math.sin(k * Math.PI) * 12, 3, 3);
    c.fill();
  }
}

function drawEgg(c: C2D, u: Unit, box: number, T: number) {
  glow(c, 0, -20, box * 0.55, "#ffa62b", 0.6 + Math.sin(T * 9) * 0.2);
  const im = ready(PROP_EGG);
  c.save();
  c.rotate(Math.sin(T * (u.eggT < 1 ? 28 : 8)) * 0.1);
  if (im) c.drawImage(im, -22, -46, 44, (44 * im.naturalHeight) / im.naturalWidth);
  else {
    c.fillStyle = "#ffcf6b";
    c.strokeStyle = "#24150c";
    c.lineWidth = 3;
    ellipse(c, 0, -23, 18, 23);
    c.fill();
    c.stroke();
    c.strokeStyle = "#e0572b";
    c.beginPath();
    c.moveTo(-17, -22);
    for (let i = 1; i <= 6; i++) c.lineTo(-17 + i * 5.7, -22 + (i % 2 ? -8 : 0));
    c.stroke();
  }
  c.restore();
  c.fillStyle = "#24150c";
  c.fillRect(-19, -58, 38, 7);
  c.fillStyle = "#ffb62b";
  c.fillRect(-17.5, -56.5, (35 * u.hp) / (u.max * 0.35), 4);
}

/** Gelondong yang menggelinding. */
function drawRoller(c: C2D, v: View, r: Roller) {
  at(c, v, r.x, LANE_Y[r.lane], () => {
    c.fillStyle = "rgba(40,24,12,.3)";
    ellipse(c, 0, 0, 24, 8);
    c.fill();
    c.translate(0, -18);
    c.rotate((r.x / 15) % (Math.PI * 2));
    const im = ready(PROP_LOG);
    if (im) return c.drawImage(im, -22, -22, 44, 44);
    for (const [rad, col] of [[19, "#9a6238"], [13, "#e0b47a"], [6, "#b9844c"]] as const) {
      c.fillStyle = col;
      c.strokeStyle = "#24150c";
      c.lineWidth = 2.5;
      ellipse(c, 0, 0, rad, rad);
      c.fill();
      c.stroke();
    }
    c.fillStyle = "#c9d2dc";
    for (let i = 0; i < 5; i++) {
      c.rotate((Math.PI * 2) / 5);
      c.beginPath();
      c.moveTo(18, -5);
      c.lineTo(29, 0);
      c.lineTo(18, 5);
      c.fill();
      c.stroke();
    }
  });
}

function drawSpellCast(c: C2D, v: View, kind: SpellKind, x: number, y: number, radius: number, k: number, T: number) {
  const X = toScreenX(v, x);
  const Y = toScreenY(v, y - 10);
  if (kind === "zap") {
    for (let i = 0; i < 3; i++) glow(c, X + Math.sin(i * 2.6 + T * 9) * radius * v.kx * 0.5, Y - 90 * v.s, 20 * v.s * k, "#ffe23f", k);
  } else if (kind === "bless") {
    for (let i = 0; i < 8; i++) {
      const q = (T * 1.6 + i / 8) % 1;
      outlined(c, "+", X + Math.sin(i * 2.4) * radius * v.kx * 0.8, Y - (1 - q) * 80 * v.s, 16 * v.s, "#8dfa8a");
    }
  } else if (kind === "vortex") {
    c.strokeStyle = "#d7ecff";
    c.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.ellipse(X, Y - i * 13 * v.s, radius * v.kx * (0.25 + i * 0.16) * k, 6 * v.s + i * 2, 0, T * 14 + i, T * 14 + i + 4.4);
      c.stroke();
    }
  }
}

function drawGhost(c: C2D, g: Ghost) {
  const im = ready(SHEETS[g.sprite]);
  if (!im) return;
  const k = g.t / 0.5;
  const box = g.size * 1.18;
  const t = silhouette(SHEETS[g.sprite], g.side === 1 ? "#bfe3ff" : "#d9bcff");
  c.save();
  c.translate(0, -g.lift * (1 - k));
  c.rotate((g.mirror ? 1 : -1) * g.side * k * 0.45);
  c.scale((g.mirror ? -1 : 1) * (1 + k * 0.1), 1 - k * 0.45);
  c.globalAlpha = 1 - k;
  c.drawImage(im, 0, 0, 128, 128, -box / 2, -box * 0.86, box, box);
  if (t) {
    c.globalAlpha = (1 - k) * 0.6;
    c.drawImage(t, 0, 0, 128, 128, -box / 2, -box * 0.86, box, box);
  }
  c.restore();
  c.globalAlpha = 1;
}

function drawCastle(c: C2D, v: View, side: 1 | -1, ratio: number, flash: number, T: number) {
  const hurt = side === 1 ? CASTLE_ME_DAMAGED : CASTLE_FOE_DAMAGED;
  const im = ready(ratio < 0.5 && hurt ? hurt : side === 1 ? CASTLE_ME : CASTLE_FOE);
  if (!im) return;
  const w = side === 1 ? 118 : 128;
  const h = (w * im.naturalHeight) / im.naturalWidth;
  at(c, v, side === 1 ? 56 : 389, v.demo ? 390 : 450, () => {
    c.fillStyle = "rgba(40,24,12,.3)";
    ellipse(c, 0, 0, w * 0.52, 16);
    c.fill();
    const shake = flash > 0 ? Math.sin(flash * 90) * flash * 12 : 0;
    c.drawImage(im, -w / 2 + shake, 2 - h, w, h);
    if (flash > 0) glow(c, shake, -h * 0.4, w * 0.5, "#ffb37a", flash * 1.6);
    if (ratio < 0.55) {
      for (let i = 0; i < (ratio < 0.25 ? 9 : 4); i++) {
        const k = (T * 0.5 + i * 0.23) % 1;
        c.fillStyle = `rgba(60,48,44,${0.55 * (1 - k)})`;
        const px = -w / 2 + 28 + ((i * 29) % (w - 50)) + Math.sin(k * 6 + i) * 6;
        ellipse(c, px, -h * 0.5 - k * 70, 6 + k * 12, 6 + k * 12);
        c.fill();
        if (ratio < 0.25 && i < 3) glow(c, px, -h * 0.4, 14 + Math.sin(T * 20 + i) * 3, "#ff7a1f", 0.8);
      }
    }
  }, v.wide ? v.s * 1.2 : v.demo ? v.s * 0.92 : 1);
}

function sparkle(c: C2D, x: number, y: number, k: number) {
  const r = Math.sin(k * Math.PI) * 5;
  if (r <= 0.3) return;
  c.fillStyle = "#fff";
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
}

function prop(c: C2D, src: string | undefined, bottom: number, w: number) {
  const im = ready(src);
  if (!im) return;
  const h = (w * im.naturalHeight) / im.naturalWidth;
  c.drawImage(im, -w / 2, bottom - h, w, h);
}

/** Tambang kristal dan para penambang di bawah tiap benteng. */
function drawMine(c: C2D, v: View, side: 1 | -1, miners: number, T: number) {
  const x = side === 1 ? 26 : 424;
  at(c, v, x, 490, () => {
    prop(c, PROP_MINE, 0, 54);
    for (let i = 0; i < 2; i++) sparkle(c, -12 + i * 24, -34 + i * 9, (T * 0.6 + i * 0.5 + (side === 1 ? 0 : 0.3)) % 1.8);
  });
  const im = ready(SHEETS.miner);
  if (!im || miners <= 0) return;

  // 3 posisi tetap yang berjarak rapi di sekitar kristal agar tidak menumpuk saat 1–3 penambang aktif.
  // Offset X positif mengarah ke tengah arena (menjauh dari tepi layar).
  const SPOTS: readonly [dx: number, y: number, idx: number][] = [
    [32, 492, 0], // penambang 1: kanan bawah kristal (depan)
    [8, 454, 1],  // penambang 2: tepat di belakang-kanan puncak kristal
    [56, 470, 2], // penambang 3: sisi kanan agak ke tengah arena
  ];
  const active = SPOTS.slice(0, Math.min(miners, SPOTS.length)).sort((a, b) => a[1] - b[1]);
  const faceRight = side === -1;

  for (const [dx, y, idx] of active) {
    const mx = x + side * dx;
    const frame = Math.floor(T * 7 + idx * 1.7) % 4;
    at(c, v, mx, y, () => {
      if (!faceRight) c.scale(-1, 1);
      c.drawImage(im, frame * 128, 128, 128, 128, -22, -39, 44, 44);
    });

    // Percikan & serpihan kristal kecil setiap ayunan beliung.
    const k = (T * 1.75 + idx * 0.425) % 1;
    if (k < 0.5) {
      const p = k / 0.5;
      const hx = x + side * (idx === 1 ? 6 : 16);
      const hy = y - 16;
      at(c, v, hx, hy, () => {
        sparkle(c, 0, 0, p);
        c.globalAlpha = 1 - p;
        for (let j = 0; j < 2; j++) {
          const dir = j === 0 ? 1 : -0.6;
          const cx = side * (4 + p * 12 * dir);
          const cy = -p * (10 + j * 4) + p * p * 14;
          c.fillStyle = j === 0 ? "#7cf7ff" : "#d9fbff";
          c.beginPath();
          c.moveTo(cx, cy - 2.2);
          c.lineTo(cx + 2.2, cy);
          c.lineTo(cx, cy + 2.2);
          c.lineTo(cx - 2.2, cy);
          c.closePath();
          c.fill();
        }
        c.globalAlpha = 1;
      });
    }
  }
}

function drawAltar(c: C2D, v: View, m: Match, T: number) {
  const own = m.altarOwner;
  at(c, v, ALTAR.x, ALTAR.y, () => {
    c.fillStyle = own === 1 ? "rgba(47,134,224,.35)" : own === -1 ? "rgba(224,71,58,.35)" : "rgba(40,24,12,.25)";
    ellipse(c, 0, 4, ALTAR.reach, 17);
    c.fill();
    if (m.altar) {
      c.strokeStyle = m.altar > 0 ? "#2f86e0" : "#e0473a";
      c.lineWidth = 5;
      c.beginPath();
      c.ellipse(0, 4, ALTAR.reach, 17, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.abs(m.altar));
      c.stroke();
    }
    prop(c, PROP_ALTAR, 12, 58);
    const pulse = 0.5 + Math.sin(T * 2.5) * 0.2;
    glow(c, 0, -36, 30, own === 1 ? "#4aa0ff" : own === -1 ? "#ff5540" : "#5ff0ff", pulse);
    for (let i = 0; i < 3; i++) {
      const k = (T * 0.45 + i / 3) % 1;
      sparkle(c, Math.sin(i * 2.4 + T) * 15, -20 - k * 40, k);
    }
    if (own) outlined(c, "+35%", 0, -66 + Math.sin(T * 2.5) * 3, 12, own === 1 ? "#bfe0ff" : "#ffc3bb");
  });
}

const CRATE_ICON = { crystal: "◆", bomb: "✸", heal: "✚", rage: "★" } as const;
function drawCrate(c: C2D, v: View, cr: Crate, T: number) {
  if (cr.life - cr.t < 2 && Math.floor(T * 8) % 2) return;
  const fall = Math.max(0, 1 - cr.t / 0.5);
  const landed = Math.max(0, cr.t - 0.5);
  at(c, v, cr.x, LANE_Y[cr.lane], () => {
    c.strokeStyle = "#ffe27a";
    c.lineWidth = 2.5;
    ellipse(c, 0, 0, 24 + Math.sin(T * 5) * 2.5, 9);
    c.stroke();
    const im = ready(PROP_CRATE);
    if (!im) return;
    // gambar dibagi dua: parasut (atas) dan peti (bawah)
    const w = 50;
    const half = im.naturalHeight / 2;
    const h = (w * half) / im.naturalWidth;
    const y = -(fall * fall) * 170;
    const squash = landed < 0.22 ? Math.sin((landed / 0.22) * Math.PI) * 0.18 : 0;
    c.save();
    c.translate(0, y);
    c.rotate(fall > 0 ? Math.sin(T * 7) * 0.12 : 0);
    const fold = Math.min(1, landed / 0.45);
    if (fold < 1) {
      c.save();
      c.globalAlpha = 1 - fold;
      c.translate(fold * 16, -h + fold * h * 0.7);
      c.rotate(fold * 0.6);
      c.scale(1 + fold * 0.15, 1 - fold * 0.7);
      c.drawImage(im, 0, 0, im.naturalWidth, half, -w / 2, -h, w, h);
      c.restore();
    }
    c.scale(1 + squash, 1 - squash);
    c.drawImage(im, 0, half, im.naturalWidth, half, -w / 2, -h + 3, w, h);
    outlined(c, CRATE_ICON[cr.kind], 0, -h - 4 + Math.sin(T * 5) * 2, 18, "#fff6c8");
    c.restore();
  });
}

const PROJ: Record<Shot["kind"], { src?: string; w: number; head: number }> = {
  arrow: { src: PROJ_ARROW, w: 40, head: 0.8 },
  bolt: { src: PROJ_ARROW, w: 40, head: 0.8 },
  fire: { src: PROJ_FIRE, w: 46, head: 0.74 },
  ice: { src: PROJ_ICE, w: 40, head: 0.7 },
  dark: { src: PROJ_DARK, w: 44, head: 0.76 },
  bomb: { src: PROJ_BOMB, w: 26, head: 0.5 },
  boomerang: { src: PROJ_BOOMERANG, w: 28, head: 0.5 },
  venom: { src: PROJ_VENOM, w: 24, head: 0.7 },
  web: { src: PROJ_WEB, w: 28, head: 0.5 },
};

function drawShot(c: C2D, v: View, s: Shot, T: number) {
  const k = Math.min(1, s.t / s.dur);
  const arc = s.kind === "bomb" ? 60 : s.kind === "boomerang" ? 4 : s.kind === "arrow" || s.kind === "bolt" ? 30 : 16;
  const pos = (p: number) => ({
    x: toScreenX(v, s.x0 + (s.x1 - s.x0) * p),
    y: toScreenY(v, s.y0 + (s.y1 - s.y0) * p) - Math.sin(p * Math.PI) * arc * v.s,
  });
  const p = pos(k);
  const d = PROJ[s.kind];
  const im = ready(d.src);
  // bom & bumerang berputar; tanpa PNG digambar sebagai vektor
  if (s.kind === "bomb" || s.kind === "boomerang" || (!im && (s.kind === "venom" || s.kind === "web"))) {
    c.save();
    c.translate(p.x, p.y);
    c.scale(v.s, v.s);
    if (s.kind === "bomb" || s.kind === "boomerang") c.rotate(T * (s.kind === "bomb" ? 8 : 22) * s.side);
    c.strokeStyle = "#24150c";
    c.lineWidth = 2;
    if (im) c.drawImage(im, -d.w / 2, -(d.w * im.naturalHeight) / im.naturalWidth / 2, d.w, (d.w * im.naturalHeight) / im.naturalWidth);
    else if (s.kind === "bomb") {
      c.fillStyle = "#3b3f52";
      ellipse(c, 0, 0, 9, 9);
      c.fill();
      c.stroke();
      c.fillStyle = "#ffc53a";
      ellipse(c, 6, -9, 3.5, 3.5);
      c.fill();
    } else if (s.kind === "boomerang") {
      c.fillStyle = "#e8a13a";
      c.beginPath();
      c.moveTo(-13, -9);
      c.quadraticCurveTo(14, 0, -13, 9);
      c.quadraticCurveTo(1, 0, -13, -9);
      c.fill();
      c.stroke();
    } else if (s.kind === "venom") {
      c.fillStyle = "#a6e83c";
      for (const [dx, r] of [[0, 7], [-9 * s.side, 4.5], [-16 * s.side, 3]]) {
        ellipse(c, dx, 0, r, r);
        c.fill();
        c.stroke();
      }
    } else drawWeb(c, 0, 0, 11);
    c.restore();
    return;
  }
  if (!im) return;
  const w = d.w * v.s;
  const h = (w * im.naturalHeight) / im.naturalWidth; // rasio asli, tidak gepeng
  const orb = s.kind !== "arrow" && s.kind !== "bolt";
  if (orb) glow(c, p.x, p.y, 20 * v.s, SHOT_GLOW[s.kind], 0.7);
  for (let i = 3; i >= 0; i--) {
    const pk = k - i * 0.07;
    if (pk < 0) continue;
    const a = pos(pk);
    const b = pos(pk + 0.02);
    c.save();
    c.translate(a.x, a.y);
    // sudut mengikuti lengkung lintasan
    c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    c.globalAlpha = i ? 0.28 - i * 0.07 : 1;
    const flicker = orb && !i ? 1 + Math.sin(T * 45) * 0.06 : 1;
    c.drawImage(im, -w * d.head, (-h * flicker) / 2, w, h * flicker);
    c.restore();
  }
  c.globalAlpha = 1;
}

/** Meteor jatuh makin cepat, ekor selalu di belakang arah geraknya. */
function drawMeteor(c: C2D, v: View, x: number, y: number, side: number, k: number, T: number) {
  const im = ready(FX_METEOR);
  if (!im) return;
  const tx = toScreenX(v, x);
  const ty = toScreenY(v, y) - 10 * v.s;
  const dy = Math.min(400 * v.s, ty + 20); // di arena kecil, mulai tepat di tepi atas
  const dx = side * dy * 0.42;
  const left = 1 - Math.pow(k, 1.7);
  const px = tx - dx * left;
  const py = ty - dy * left;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  // asap & bara di belakang
  for (let i = 1; i <= 9; i++) {
    const back = i * 13 * v.s;
    const wob = Math.sin(T * 30 + i * 2.1) * i * 0.9 * v.s;
    glow(c, px - ux * back - uy * wob, py - uy * back + ux * wob, (22 - i * 1.8) * v.s, i < 4 ? "#ffb02e" : "#c8381a", 0.75 - i * 0.07);
  }
  glow(c, px, py, 52 * v.s, "#ff7a1f", 0.7);
  const d = 104 * v.s;
  c.save();
  c.translate(px, py);
  // pada gambar asli kepala meteor mengarah ke kiri-bawah (135°)
  c.rotate(Math.atan2(dy, dx) - Math.PI * 0.75);
  const f = 1 + Math.sin(T * 38) * 0.035;
  c.scale(f, f);
  c.drawImage(im, -d * 0.29, -d * 0.69, d, d);
  c.restore();
}

function drawFreezeCast(c: C2D, v: View, x: number, y: number, radius: number, k: number) {
  const im = ready(FX_FREEZE);
  if (!im) return;
  const px = toScreenX(v, x);
  const py = toScreenY(v, y) - 30 * v.s - (1 - k) * 60 * v.s;
  const sz = radius * v.s * (0.5 + k * 0.9);
  glow(c, px, py, sz * 0.7, "#8fe3ff", k * 0.8);
  c.save();
  c.translate(px, py);
  c.rotate(k * Math.PI);
  c.globalAlpha = Math.min(1, k * 2.5);
  c.drawImage(im, -sz / 2, -sz / 2, sz, sz);
  c.restore();
}

/** Bekas gosong / lapisan es di tanah. */
function drawBoomGround(c: C2D, v: View, b: Boom) {
  const x = toScreenX(v, b.x);
  const y = toScreenY(v, b.y);
  const rx = b.r * v.kx * 0.8;
  const ry = b.r * v.s * 0.3;
  if (b.kind === "fire") {
    c.globalAlpha = Math.max(0, 0.5 * Math.min(1, (2.2 - b.t) / 0.8));
    c.fillStyle = "#2b160c";
    ellipse(c, x, y, rx, ry);
    c.fill();
    c.globalAlpha = 1;
    glow(c, x, y, rx * 0.7, "#ff6a1f", 0.7 - b.t);
  } else {
    c.globalAlpha = Math.max(0, 0.6 * (1 - b.t / 0.9));
    c.fillStyle = "#cdf3ff";
    ellipse(c, x, y, rx * Math.min(1, b.t * 7), ry * Math.min(1, b.t * 7));
    c.fill();
    c.globalAlpha = 1;
  }
}

function drawBoomAir(c: C2D, v: View, b: Boom) {
  const x = toScreenX(v, b.x);
  const y = toScreenY(v, b.y) - 18 * v.s;
  const r = b.r * v.s;
  if (b.kind === "fire") {
    if (b.t > 0.9) return;
    const grow = 1 - Math.pow(1 - Math.min(1, b.t / 0.3), 3);
    glow(c, x, y, r * (0.5 + grow), "#fff3b0", 1 - b.t / 0.22);
    // gumpalan api lalu asap, pola tetap agar tidak berkedip
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const d = r * grow * (0.3 + (i % 3) * 0.25);
      const px = x + Math.cos(a) * d * 1.3;
      const py = y + Math.sin(a) * d * 0.6 - b.t * 34 * v.s;
      const sz = r * (0.28 + (i % 2) * 0.12) * (0.6 + grow * 0.6) * Math.max(0, 1 - b.t / 0.9);
      c.globalAlpha = Math.max(0, 0.55 - b.t * 0.6);
      c.fillStyle = "#4a3028";
      ellipse(c, px, py - 6 * v.s, sz, sz);
      c.fill();
      c.globalAlpha = 1;
      glow(c, px, py, sz * 1.5, i % 2 ? "#ff7a1f" : "#ffb83a", 1 - b.t / 0.45);
    }
  } else {
    const k = b.t / 0.9;
    glow(c, x, y, r * 1.2, "#bdefff", 0.8 - b.t * 3);
    const im = ready(FX_FREEZE);
    if (im && b.t < 0.45) {
      const sz = r * (1.4 + b.t * 1.8);
      c.save();
      c.translate(x, y);
      c.rotate(b.t);
      c.globalAlpha = 1 - b.t / 0.45;
      c.drawImage(im, -sz / 2, -sz / 2, sz, sz);
      c.restore();
    }
    c.globalAlpha = Math.max(0, 1 - k);
    c.fillStyle = "#e4fbff";
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const d = r * (0.35 + Math.min(1, b.t * 4) * 0.9);
      c.save();
      c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5);
      c.rotate(a);
      c.beginPath();
      c.moveTo(9 * v.s, 0);
      c.lineTo(0, 3 * v.s);
      c.lineTo(-5 * v.s, 0);
      c.lineTo(0, -3 * v.s);
      c.fill();
      c.restore();
    }
    c.globalAlpha = 1;
  }
}

export interface Aim {
  lane: Lane | null; // jalur yang sedang ditunjuk
  x: number;
  spellRadius: number | null;
  active: boolean;
  only: Lane | null; // tutorial: hanya satu jalur yang boleh
}

function drawBackground(c: C2D, v: View) {
  const bg = ready(v.wide || v.demo ? BG_WIDE : BG);
  if (!bg) return;
  if (v.demo) {
    // potong jalan di tengah gambar lanskap
    const sh = bg.naturalHeight * 0.6;
    const sw = Math.min(bg.naturalWidth, (sh * v.W) / v.H);
    const roadY = v.cy - 48 * v.ky - v.H * 0.06; // sedikit di atas telapak kaki
    c.drawImage(bg, (bg.naturalWidth - sw) / 2, bg.naturalHeight * 0.5 - (roadY / v.H) * sh, sw, sh, 0, 0, v.W, v.H);
  } else if (v.wide) {
    const k = Math.max((v.W + 16) / bg.naturalWidth, (v.H + 16) / bg.naturalHeight);
    const w = bg.naturalWidth * k;
    const h = bg.naturalHeight * k;
    c.drawImage(bg, (v.W - w) / 2, 357 - h * 0.5, w, h);
  } else {
    // potret: perbesar seperlunya agar menutup layar, jalan tetap sejajar dengan jalur
    const k = Math.max(1, (v.cy + 6) / 420, (v.H - v.cy + 6) / 392);
    c.drawImage(bg, (v.W - 462 * k) / 2, v.cy - 420 * k, 462 * k, 812 * k);
  }
}

function drawNewBoom(c: C2D, v: View, b: Boom) {
  const k = b.t / 0.9;
  const x = toScreenX(v, b.x);
  const y = toScreenY(v, b.y - 8);
  c.save();
  c.globalAlpha = Math.max(0, 1 - k);
  if (b.kind === "zap" && b.r <= 20) {
    if (b.t < 0.3) {
      c.lineJoin = "round";
      for (const [col, w] of [["#ffe23f", 8], ["#ffffff", 3]] as const) {
        c.strokeStyle = col;
        c.lineWidth = w * v.s;
        c.beginPath();
        c.moveTo(x, y - 190 * v.s);
        for (let i = 1; i <= 6; i++) c.lineTo(x + (i === 6 ? 0 : (i % 2 ? 11 : -11)) * v.s, y - (190 - i * 32) * v.s);
        c.stroke();
      }
      glow(c, x, y, 34 * v.s, "#ffe23f", 0.9);
    }
  } else {
    const col = b.kind === "bless" ? "#8dfa8a" : b.kind === "zap" ? "#ffe23f" : "#d7ecff";
    c.strokeStyle = col;
    c.lineWidth = 6 * (1 - k) + 1;
    const grow = b.kind === "vortex" ? 1 - k : 0.5 + k * 0.6;
    ellipse(c, x, y, b.r * v.kx * grow, 28 * v.s * grow);
    c.stroke();
  }
  c.restore();
}

export function draw(c: C2D, m: Match, fx: Fx, aim: Aim, T: number, v: View) {
  c.save();
  if (fx.shake > 0) c.translate(Math.sin(T * 71) * fx.shake * 0.5, Math.cos(T * 53) * fx.shake * 0.4);
  drawBackground(c, v);
  const tintCol = chapterInfo(m.opp.chapter).tint;
  if (tintCol && !v.demo) {
    c.fillStyle = tintCol;
    c.fillRect(-8, -8, v.W + 16, v.H + 16);
  }
  if (m.opp.modifier.id === "fury") {
    c.fillStyle = "rgba(130,20,30,.2)";
    c.fillRect(-8, -8, v.W + 16, v.H + 16);
  }
  const X = (x: number) => toScreenX(v, x);
  const Y = (y: number) => toScreenY(v, y);

  if (!v.demo) {
    // pembatas dua jalur
    c.strokeStyle = "rgba(120,82,42,.5)";
    c.lineWidth = 4;
    c.setLineDash([3, 14]);
    c.lineCap = "round";
    c.beginPath();
    for (const [a, b] of [[108, 188], [262, 342]]) {
      c.moveTo(X(a), Y(405));
      c.lineTo(X(b), Y(405));
    }
    c.stroke();
    c.setLineDash([]);
  }

  if (aim.active) {
    for (const lane of [0, 1] as Lane[]) {
      if (aim.only !== null && aim.only !== lane) continue;
      const on = aim.lane === lane;
      const y = Y(LANE_Y[lane] - 52);
      c.fillStyle = on ? "rgba(255,240,170,.34)" : `rgba(255,255,255,${0.11 + Math.sin(T * 4) * 0.04})`;
      c.strokeStyle = on ? "#ffe27a" : "rgba(255,255,255,.65)";
      c.lineWidth = on ? 3.5 : 2;
      c.setLineDash(on ? [] : [10, 8]);
      c.beginPath();
      const from = aim.spellRadius ? 68 : 92;
      const to = aim.spellRadius ? 382 : 220;
      c.roundRect(X(from), y, X(to) - X(from), 76 * v.ky * (v.wide ? 0.9 : 1), 14);
      c.fill();
      c.stroke();
      c.setLineDash([]);
    }
    if (aim.spellRadius && aim.lane !== null) {
      c.fillStyle = "rgba(255,90,40,.25)";
      c.strokeStyle = "#fff2c0";
      c.lineWidth = 2.5;
      ellipse(c, X(aim.x), Y(LANE_Y[aim.lane] - 8), aim.spellRadius * v.kx, 30 * v.s);
      c.fill();
      c.stroke();
    }
  }

  if (m.stance !== "charge") {
    const line = X(m.stance === "hold" ? HOLD_X + 14 : BACK_X + 24);
    c.strokeStyle = "#2f86e0";
    c.lineWidth = 3;
    c.setLineDash([8, 7]);
    c.beginPath();
    c.moveTo(line, Y(318));
    c.lineTo(line, Y(482));
    c.stroke();
    c.setLineDash([]);
  }

  for (const b of fx.booms) if (b.kind === "fire" || b.kind === "frost") drawBoomGround(c, v, b);
  for (const sp of m.spells) {
    const s = CARDS[sp.card].spell!;
    const k = Math.min(1, sp.t / sp.dur);
    const x = X(sp.x);
    const y = Y(LANE_Y[sp.lane] - 6);
    const col = sp.side === 1 ? "#fff2c0" : "#ff3d2e";
    c.strokeStyle = col;
    c.lineWidth = 3;
    c.setLineDash([12, 8]);
    c.lineDashOffset = -T * 40;
    ellipse(c, x, y, s.radius * v.kx * (1.2 - k * 0.2), 28 * v.s);
    c.stroke();
    c.setLineDash([]);
    if (s.kind === "meteor") {
      c.fillStyle = `rgba(40,16,8,${0.15 + k * 0.35})`;
      ellipse(c, x, y, s.radius * v.kx * 0.7 * k, 20 * v.s * k);
      c.fill();
    }
  }

  if (!v.demo) {
    drawCastle(c, v, 1, m.me.hp / m.me.max, fx.flash.me, T);
    drawCastle(c, v, -1, m.foe.hp / m.foe.max, fx.flash.foe, T);
    drawMine(c, v, 1, m.me.miners, T);
    drawMine(c, v, -1, m.foe.miners, T);
  } else {
    drawCastle(c, v, -1, m.foe.hp / m.foe.max, fx.flash.foe, T);
  }

  const sorted = [...m.units].sort((a, b) => unitY(a) - unitY(b));
  for (const lane of [0, 1] as Lane[]) {
    for (const g of fx.ghosts) if (g.lane === lane) at(c, v, g.x, g.y, () => drawGhost(c, g));
    for (const u of sorted) if (u.lane === lane) at(c, v, u.x, unitY(u), () => drawUnit(c, u, T));
    if (lane === 0 && m.opp.feats.altar) drawAltar(c, v, m, T);
  }
  for (const cr of m.crates) drawCrate(c, v, cr, T);
  for (const r of m.rollers) drawRoller(c, v, r);

  for (const s of m.shots) drawShot(c, v, s, T);
  for (const sp of m.spells) {
    const k = Math.min(1, sp.t / sp.dur);
    if (CARDS[sp.card].spell!.kind === "meteor") drawMeteor(c, v, sp.x, LANE_Y[sp.lane], sp.side, k, T);
    else if (CARDS[sp.card].spell!.kind === "freeze") drawFreezeCast(c, v, sp.x, LANE_Y[sp.lane], CARDS[sp.card].spell!.radius, k);
    else drawSpellCast(c, v, CARDS[sp.card].spell!.kind, sp.x, LANE_Y[sp.lane], CARDS[sp.card].spell!.radius, k, T);
  }
  for (const b of fx.booms) {
    if (b.kind === "fire" || b.kind === "frost") drawBoomAir(c, v, b);
    else drawNewBoom(c, v, b);
  }
  for (const f of fx.flashes) {
    const k = f.t / 0.18;
    glow(c, X(f.x), Y(f.y), (10 + k * 18) * v.s, f.col, 1 - k);
  }

  for (const r of fx.rings) {
    const k = r.t / 0.45;
    c.globalAlpha = 1 - k;
    c.strokeStyle = r.col;
    c.lineWidth = 5 * (1 - k) + 1;
    ellipse(c, X(r.x), Y(r.y), r.r * v.s * (0.4 + k * 0.8), r.r * v.s * (0.18 + k * 0.32));
    c.stroke();
  }
  for (const p of fx.parts) {
    c.globalAlpha = 1 - p.t / p.max;
    c.fillStyle = p.col;
    ellipse(c, X(p.x), Y(p.y), p.r * v.s, p.r * v.s);
    c.fill();
  }
  for (const t of fx.texts) {
    c.globalAlpha = t.t > 0.45 ? Math.max(0, (0.7 - t.t) * 4) : 1;
    const punch = t.t >= 0 && t.t < 0.12 ? 1 + (1 - t.t / 0.12) * 0.4 : 1;
    outlined(c, t.text, X(t.x), Y(t.y), t.size * v.s * 0.95 * punch, t.col);
  }
  c.globalAlpha = 1;

  if (fx.roar > 0) {
    const k = 1 - fx.roar / 0.8;
    c.globalAlpha = 1 - k;
    c.strokeStyle = fx.roarCol;
    c.lineWidth = 14 * (1 - k) + 2;
    ellipse(c, X(CASTLE_X[1]), Y(420), k * v.W, k * v.W * 0.4);
    c.stroke();
    c.globalAlpha = (1 - k) * 0.2;
    c.fillStyle = fx.roarCol;
    c.fillRect(-8, -8, v.W + 16, v.H + 16);
    c.globalAlpha = 1;
  }

  // peringatan: lawan sedang memanggil pasukan
  for (const w of fx.warns) {
    const s = ready(SHEETS[CARDS[w.card].unit!.sprite]);
    at(c, v, 352, LANE_Y[w.lane] - 30, () => {
      const pulse = 1 + Math.sin(T * 14) * 0.08;
      c.scale(pulse, pulse);
      c.fillStyle = "#b0281e";
      c.strokeStyle = "#24150c";
      c.lineWidth = 3;
      ellipse(c, 0, 0, 27, 27);
      c.fill();
      c.stroke();
      ellipse(c, 0, 0, 23, 23);
      c.clip();
      if (s) c.drawImage(s, 20, 8, 90, 90, -25, -25, 50, 50);
    });
  }
  c.restore();
}
