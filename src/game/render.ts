// Renderer canvas untuk arena 450x800 (koordinat logis).
import { BG, CASTLE_FOE, CASTLE_FOE_DAMAGED, CASTLE_ME, CASTLE_ME_DAMAGED, FX_FREEZE, FX_METEOR, PROJ_ARROW, PROJ_DARK, PROJ_FIRE, PROJ_ICE, PROP_ALTAR, PROP_CRATE, PROP_MINE, SHEETS, img } from "./assets";
import { CARDS, HEROES, chapterInfo } from "./data";
import { ALTAR, BACK_X, CASTLE_X, HOLD_X, LANE_Y, unitY, type Crate, type Lane, type Match, type Unit } from "./engine";

interface Particle { x: number; y: number; vx: number; vy: number; t: number; max: number; col: string; r: number }
interface Text { x: number; y: number; t: number; text: string; col: string; size: number }
interface Ring { x: number; y: number; t: number; r: number; col: string }
interface Warn { lane: Lane; card: keyof typeof CARDS; t: number }

export interface Fx {
  parts: Particle[];
  texts: Text[];
  rings: Ring[];
  warns: Warn[];
  meteors: { x: number; y: number; t: number }[];
  shake: number;
  roar: number;
  roarCol: string;
  flash: { me: number; foe: number };
}

export const createFx = (): Fx => ({ parts: [], texts: [], rings: [], warns: [], meteors: [], shake: 0, roar: 0, roarCol: "#ffcd3c", flash: { me: 0, foe: 0 } });

function burst(fx: Fx, x: number, y: number, col: string, n: number, speed: number) {
  for (let i = 0; i < n && fx.parts.length < 220; i++) {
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
        burst(fx, e.x, e.y - 24, e.side === 1 ? "#9fd2ff" : "#b695e8", 14, 100);
        break;
      case "castle":
        burst(fx, CASTLE_X[e.side] + e.side * 34, 405 + Math.random() * 40, "#a99a8a", 5, 90);
        if (e.side === 1) { fx.flash.me = 0.15; fx.shake = Math.max(fx.shake, 4); }
        else fx.flash.foe = 0.15;
        break;
      case "blast":
        if (e.kind === "meteor") {
          fx.shake = 11;
          burst(fx, e.x, e.y - 10, "#ff8a2b", 26, 190);
          burst(fx, e.x, e.y - 10, "#5b3b2a", 14, 120);
          fx.rings.push({ x: e.x, y: e.y, t: 0, r: e.radius, col: "#ffb03a" });
        } else {
          burst(fx, e.x, e.y - 20, "#c9f4ff", 24, 130);
          fx.rings.push({ x: e.x, y: e.y, t: 0, r: e.radius, col: "#9fe6ff" });
        }
        break;
      case "heal":
        fx.texts.push({ x: e.x + (Math.random() - 0.5) * 16, y: e.y - 6, t: 0, text: "+", col: "#8dfa8a", size: 24 });
        break;
      case "boom":
        fx.shake = Math.max(fx.shake, 7);
        burst(fx, e.x, e.y - 20, "#ff9a2b", 24, 170);
        burst(fx, e.x, e.y - 20, "#ffe27a", 10, 100);
        fx.rings.push({ x: e.x, y: e.y, t: 0, r: e.radius, col: "#ffb03a" });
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
        fx.texts.push({ x: e.x, y: e.y, t: -0.5, text: `${e.n}x COMBO! +◆`, col: "#7ff3ff", size: Math.min(30, 17 + e.n * 2.5) });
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
}

export function updateFx(fx: Fx, dt: number) {
  for (const p of fx.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  fx.parts = fx.parts.filter((p) => p.t < p.max);
  for (const t of fx.texts) { t.t += dt; t.y -= 30 * dt; }
  fx.texts = fx.texts.filter((t) => t.t < 0.7).slice(-30);
  for (const r of fx.rings) r.t += dt;
  fx.rings = fx.rings.filter((r) => r.t < 0.45);
  for (const w of fx.warns) w.t -= dt;
  fx.warns = fx.warns.filter((w) => w.t > 0);
  fx.shake = Math.max(0, fx.shake - 30 * dt);
  fx.roar = Math.max(0, fx.roar - dt);
  fx.flash.me = Math.max(0, fx.flash.me - dt);
  fx.flash.foe = Math.max(0, fx.flash.foe - dt);
}

function ellipse(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

const tinted = new Map<string, HTMLCanvasElement>();
function silhouette(src: string, color: string) {
  const key = src.length + src.slice(-48) + color;
  let cv = tinted.get(key);
  const im = img(src);
  if (!cv && im.complete && im.naturalWidth) {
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

function drawUnit(c: CanvasRenderingContext2D, u: Unit, T: number) {
  const src = SHEETS[u.s.sprite];
  const im = img(src);
  if (!im.complete) return;
  const y = unitY(u);
  const box = u.s.size * 1.18;
  const lift = u.s.flying ? 30 + Math.sin(T * 4 + u.id) * 4 : 0;
  const pop = u.spawn > 0 ? u.spawn * 80 : 0;
  const attacking = u.atk > 0;
  const frame = attacking ? Math.min(3, Math.floor((1 - u.atk / 0.5) * 4)) : u.moving || u.s.flying ? Math.floor(u.s.flying ? T * 7 : u.anim) % 4 : 0;

  // Cincin kaki berwarna agar pihak kawan/lawan langsung terbaca
  c.fillStyle = "rgba(40,24,12,.28)";
  ellipse(c, u.x, y, box * 0.24, box * 0.07);
  c.fill();
  c.strokeStyle = u.side === 1 ? "#2f86e0" : "#e0473a";
  c.lineWidth = 2.5;
  ellipse(c, u.x, y, box * 0.26, box * 0.085);
  c.stroke();

  if (u.elite) {
    c.fillStyle = `rgba(255,214,70,${0.34 + Math.sin(T * 6) * 0.1})`;
    ellipse(c, u.x, y, box * 0.36, box * 0.13);
    c.fill();
    c.font = '14px "Lilita One", sans-serif';
    c.textAlign = "center";
    c.lineWidth = 3.5;
    c.strokeStyle = "#2a1a10";
    const sy0 = y - u.s.size - 4 - lift + Math.sin(T * 4) * 2;
    c.strokeText("★ ELIT", u.x, sy0);
    c.fillStyle = "#ffdc55";
    c.fillText("★ ELIT", u.x, sy0);
  }

  if (u.buff > 0 || (u.s.charge && u.run > 1.2)) {
    c.fillStyle = u.buff > 0 ? "rgba(255,205,60,.45)" : "rgba(255,255,255,.4)";
    ellipse(c, u.x, y - 2, box * (0.34 + Math.sin(T * 14) * 0.03), box * 0.11);
    c.fill();
  }
  const dx = -box / 2;
  const dy = y - box * 0.86 - lift - pop;
  const sx = frame * 128;
  const sy = attacking ? 128 : 0;
  c.save();
  c.translate(u.x, 0);
  if (u.face !== u.side) c.scale(-1, 1);
  c.drawImage(im, sx, sy, 128, 128, dx, dy, box, box);
  const tint = u.frozen > 0 ? "#8fe3ff" : u.flash > 0 ? "#ffffff" : u.slow > 0 ? "#6fc4ff" : null;
  if (tint) {
    const t = silhouette(src, tint);
    if (t) {
      c.globalAlpha = u.frozen > 0 ? 0.6 : u.flash > 0 ? 0.55 : 0.32;
      c.drawImage(t, sx, sy, 128, 128, dx, dy, box, box);
      c.globalAlpha = 1;
    }
  }
  c.restore();

  if (u.hp < u.max) {
    const w = Math.max(22, u.s.size * 0.5);
    const by = y - u.s.size * 0.93 - lift - (u.id % 3) * 3;
    c.fillStyle = "#2a1a10";
    c.fillRect(u.x - w / 2 - 1.5, by - 1.5, w + 3, 7);
    c.fillStyle = u.side === 1 ? "#4bb4ff" : "#ff5d4c";
    c.fillRect(u.x - w / 2, by, (w * u.hp) / u.max, 4);
  }
}

function drawCastle(c: CanvasRenderingContext2D, side: 1 | -1, ratio: number, flash: number) {
  const hurt = side === 1 ? CASTLE_ME_DAMAGED : CASTLE_FOE_DAMAGED;
  const im = img(ratio < 0.5 && hurt ? hurt : side === 1 ? CASTLE_ME : CASTLE_FOE);
  if (!im.complete || !im.naturalWidth) return;
  const w = side === 1 ? 118 : 128;
  const h = (w * im.naturalHeight) / im.naturalWidth;
  const x = side === 1 ? -3 : 450 - w + 3;
  const y = 452 - h + (flash > 0 ? Math.sin(flash * 120) * 2 : 0);
  c.fillStyle = "rgba(40,24,12,.3)";
  ellipse(c, x + w / 2, 450, w * 0.52, 16);
  c.fill();
  c.drawImage(im, x, y, w, h);
  if (ratio < 0.55) {
    // asap pada benteng yang sekarat
    const t = performance.now() / 1000;
    for (let i = 0; i < (ratio < 0.25 ? 9 : 4); i++) {
      const k = (t * 0.5 + i * 0.23) % 1;
      c.fillStyle = `rgba(60,48,44,${0.55 * (1 - k)})`;
      ellipse(c, x + 28 + ((i * 29) % (w - 50)) + Math.sin(k * 6 + i) * 6, y + h * 0.5 - k * 70, 6 + k * 12, 6 + k * 12);
      c.fill();
    }
  }
}

function crystal(c: CanvasRenderingContext2D, x: number, y: number, h: number, col: string, light: string) {
  c.strokeStyle = "#241810";
  c.lineWidth = 2.5;
  c.lineJoin = "round";
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - h);
  c.lineTo(x + h * 0.3, y - h * 0.65);
  c.lineTo(x + h * 0.24, y);
  c.lineTo(x - h * 0.24, y);
  c.lineTo(x - h * 0.3, y - h * 0.65);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = light;
  c.beginPath();
  c.moveTo(x, y - h + 3);
  c.lineTo(x - h * 0.2, y - h * 0.64);
  c.lineTo(x - h * 0.13, y - 3);
  c.lineTo(x, y - 3);
  c.fill();
}

function prop(c: CanvasRenderingContext2D, src: string | undefined, x: number, bottom: number, w: number) {
  if (!src) return false;
  const im = img(src);
  if (!im.complete || !im.naturalWidth) return false;
  const h = (w * im.naturalHeight) / im.naturalWidth;
  c.drawImage(im, x - w / 2, bottom - h, w, h);
  return true;
}

/** Tambang kristal dan para penambang di bawah tiap benteng. */
function drawMine(c: CanvasRenderingContext2D, side: 1 | -1, miners: number, T: number) {
  const x = side === 1 ? 26 : 424;
  if (!prop(c, PROP_MINE, x, 490, 54)) {
    crystal(c, x - 14, 486, 22, "#22b8c9", "#a6f4f7");
    crystal(c, x + 13, 487, 18, "#22b8c9", "#a6f4f7");
    crystal(c, x, 490, 32, "#2fd0dc", "#c8fbfc");
  }
  const im = img(SHEETS.miner);
  if (!im.complete) return;
  for (let i = 0; i < miners; i++) {
    const k = (T * 0.22 + i * 0.37) % 1;
    const mining = k < 0.45;
    const walk = mining ? 0 : Math.sin(((k - 0.45) / 0.55) * Math.PI);
    const px = x + side * (24 + walk * 46 + i * 5);
    const py = 481 + i * 9;
    // penambang hasil gambar menghadap kanan; dicerminkan bila perlu
    const faceRight = mining ? side === -1 : (k < 0.725) === (side === 1);
    c.save();
    c.translate(px, py);
    if (!faceRight) c.scale(-1, 1);
    c.drawImage(im, (Math.floor(T * 7 + i) % 4) * 128, mining ? 128 : 0, 128, 128, -23, -40, 46, 46);
    c.restore();
  }
}

function drawAltar(c: CanvasRenderingContext2D, m: Match, T: number) {
  const { x, y } = ALTAR;
  const own = m.altarOwner;
  c.fillStyle = own === 1 ? "rgba(47,134,224,.35)" : own === -1 ? "rgba(224,71,58,.35)" : "rgba(40,24,12,.25)";
  ellipse(c, x, y + 4, ALTAR.reach, 17);
  c.fill();
  // lingkar kemajuan perebutan
  if (m.altar) {
    c.strokeStyle = m.altar > 0 ? "#2f86e0" : "#e0473a";
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(x, y + 4, ALTAR.reach, 17, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.abs(m.altar));
    c.stroke();
  }
  const float = Math.sin(T * 2.5) * 3;
  if (!prop(c, PROP_ALTAR, x, y + 12, 58)) {
    c.fillStyle = "#8d8577";
    c.strokeStyle = "#241810";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(x - 17, y - 7, 34, 15, 5);
    c.fill();
    c.stroke();
    const col = own === 1 ? ["#2f86e0", "#bfe0ff"] : own === -1 ? ["#d8453a", "#ffc3bb"] : ["#2fd0dc", "#c8fbfc"];
    crystal(c, x, y - 9 + float, 30, col[0], col[1]);
  }
  if (own) {
    c.font = '12px "Lilita One", sans-serif';
    c.textAlign = "center";
    c.lineWidth = 3.5;
    c.strokeStyle = "#241810";
    c.strokeText("+35%", x, y - 44 + float);
    c.fillStyle = own === 1 ? "#bfe0ff" : "#ffc3bb";
    c.fillText("+35%", x, y - 44 + float);
  }
}

const CRATE_ICON = { crystal: "◆", bomb: "✸", heal: "✚", rage: "★" } as const;
function drawCrate(c: CanvasRenderingContext2D, cr: Crate, T: number) {
  const fall = Math.max(0, 1 - cr.t / 0.5);
  const y = LANE_Y[cr.lane] - 4 - fall * 160;
  if (cr.life - cr.t < 2 && Math.floor(T * 8) % 2) return;
  c.strokeStyle = "#ffe27a";
  c.lineWidth = 3;
  ellipse(c, cr.x, LANE_Y[cr.lane], 24 + Math.sin(T * 7) * 3, 9);
  c.stroke();
  const bob = Math.sin(T * 5) * 3;
  if (!prop(c, PROP_CRATE, cr.x, y + bob, 40)) {
    c.fillStyle = "#c58a46";
    c.strokeStyle = "#241810";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(cr.x - 17, y - 34 + bob, 34, 32, 6);
    c.fill();
    c.stroke();
  }
  c.font = '22px "Lilita One", sans-serif';
  c.textAlign = "center";
  c.lineWidth = 4;
  c.strokeStyle = "#241810";
  c.strokeText(CRATE_ICON[cr.kind], cr.x, y - 10 + bob);
  c.fillStyle = "#fff6c8";
  c.fillText(CRATE_ICON[cr.kind], cr.x, y - 10 + bob);
}

export interface Aim {
  lane: Lane | null; // jalur yang sedang ditunjuk
  x: number;
  spellRadius: number | null;
  active: boolean;
  only: Lane | null; // tutorial: hanya satu jalur yang boleh
}

export function draw(c: CanvasRenderingContext2D, m: Match, fx: Fx, aim: Aim, T: number) {
  c.save();
  const bg = img(BG);
  if (fx.shake > 0) c.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  if (bg.complete) c.drawImage(bg, -6, -6, 462, 812);
  const tintCol = chapterInfo(m.opp.chapter).tint;
  if (tintCol) {
    c.fillStyle = tintCol;
    c.fillRect(-6, -6, 462, 812);
  }
  if (m.opp.modifier.id === "fury") {
    c.fillStyle = "rgba(130,20,30,.2)";
    c.fillRect(-6, -6, 462, 812);
  }

  // pembatas dua jalur
  c.strokeStyle = "rgba(120,82,42,.55)";
  c.lineWidth = 4;
  c.setLineDash([3, 14]);
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(108, 405);
  c.lineTo(172, 405);
  c.moveTo(278, 405);
  c.lineTo(342, 405);
  c.stroke();
  c.setLineDash([]);

  if (aim.active) {
    for (const lane of [0, 1] as Lane[]) {
      if (aim.only !== null && aim.only !== lane) continue;
      const on = aim.lane === lane;
      const y = LANE_Y[lane] - 52;
      c.fillStyle = on ? "rgba(255,240,170,.38)" : `rgba(255,255,255,${0.13 + Math.sin(T * 6) * 0.05})`;
      c.strokeStyle = on ? "#ffe27a" : "rgba(255,255,255,.75)";
      c.lineWidth = on ? 3.5 : 2;
      c.beginPath();
      c.roundRect(aim.spellRadius ? 68 : 92, y, aim.spellRadius ? 314 : 128, 76, 14);
      c.fill();
      c.stroke();
    }
    if (aim.spellRadius && aim.lane !== null) {
      c.fillStyle = "rgba(255,90,40,.25)";
      c.strokeStyle = "#fff2c0";
      c.lineWidth = 2.5;
      ellipse(c, aim.x, LANE_Y[aim.lane] - 8, aim.spellRadius, 30);
      c.fill();
      c.stroke();
    }
  }

  drawMine(c, 1, m.me.miners, T);
  drawMine(c, -1, m.foe.miners, T);

  if (m.stance !== "charge") {
    const line = m.stance === "hold" ? HOLD_X + 14 : BACK_X + 24;
    c.strokeStyle = "#2f86e0";
    c.lineWidth = 3;
    c.setLineDash([8, 7]);
    c.beginPath();
    c.moveTo(line, 318);
    c.lineTo(line, 482);
    c.stroke();
    c.setLineDash([]);
  }

  for (const sp of m.spells) {
    const s = CARDS[sp.card].spell!;
    const y = LANE_Y[sp.lane];
    const k = sp.t / sp.dur;
    c.strokeStyle = sp.side === 1 ? "#fff2c0" : "#ff3d2e";
    c.lineWidth = 3;
    ellipse(c, sp.x, y - 6, s.radius * (1.25 - k * 0.25), 28);
    c.stroke();
    if (s.kind === "meteor") {
      const mx = sp.x - sp.side * (1 - k) * 130;
      const my = y - 10 - (1 - k) * 330;
      const mim = FX_METEOR ? img(FX_METEOR) : null;
      if (mim && mim.complete && mim.naturalWidth) {
        c.save();
        c.translate(mx, my);
        if (sp.side === -1) c.scale(-1, 1);
        c.drawImage(mim, -36, -36, 72, 72);
        c.restore();
      } else {
        for (let i = 4; i >= 0; i--) {
          c.fillStyle = ["#6b3a26", "#e8481f", "#ff7b25", "#ffae32", "#ffd75a"][i];
          ellipse(c, mx - sp.side * i * 7, my - i * 17, 17 - i * 2.4, 17 - i * 2.4);
          c.fill();
        }
      }
    } else if (s.kind === "freeze" && FX_FREEZE) {
      const fim = img(FX_FREEZE);
      if (fim.complete && fim.naturalWidth) {
        c.save();
        c.globalAlpha = Math.max(0.25, 1 - k * 0.65);
        const sz = 52 + k * 42;
        c.drawImage(fim, sp.x - sz / 2, y - 18 - sz / 2, sz, sz);
        c.restore();
      }
    }
  }

  drawCastle(c, 1, m.me.hp / m.me.max, fx.flash.me);
  drawCastle(c, -1, m.foe.hp / m.foe.max, fx.flash.foe);
  const sorted = [...m.units].sort((a, b) => unitY(a) - unitY(b));
  for (const u of sorted) if (u.lane === 0) drawUnit(c, u, T);
  if (m.opp.feats.altar) drawAltar(c, m, T);
  for (const u of sorted) if (u.lane === 1) drawUnit(c, u, T);
  for (const cr of m.crates) drawCrate(c, cr, T);

  for (const s of m.shots) {
    const k = s.t / s.dur;
    const x = s.x0 + (s.x1 - s.x0) * k;
    const y = s.y0 + (s.y1 - s.y0) * k - Math.sin(k * Math.PI) * 20;
    const a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
    if (s.kind === "arrow" || s.kind === "bolt") {
      const aimImg = PROJ_ARROW ? img(PROJ_ARROW) : null;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      if (aimImg && aimImg.complete && aimImg.naturalWidth) {
        c.drawImage(aimImg, -16, -7, 32, 14);
      } else {
        c.fillStyle = "#3b2414";
        c.fillRect(-11, -1.5, 17, 3);
        c.fillStyle = s.side === 1 ? "#cfeaff" : "#ffb0a0";
        c.beginPath();
        c.moveTo(11, 0);
        c.lineTo(4, -4.5);
        c.lineTo(4, 4.5);
        c.fill();
      }
      c.restore();
    } else {
      const psrc = s.kind === "fire" ? PROJ_FIRE : s.kind === "ice" ? PROJ_ICE : PROJ_DARK;
      const pim = psrc ? img(psrc) : null;
      if (pim && pim.complete && pim.naturalWidth) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.drawImage(pim, -14, -14, 28, 28);
        c.restore();
      } else {
        const cols = s.kind === "fire" ? ["#e8481f", "#ffc53a"] : s.kind === "ice" ? ["#2f9fd8", "#d5f6ff"] : ["#6c35b8", "#d9b3ff"];
        c.fillStyle = cols[0];
        ellipse(c, x, y, 8, 8);
        c.fill();
        c.fillStyle = cols[1];
        ellipse(c, x, y, 4, 4);
        c.fill();
      }
    }
  }

  for (const r of fx.rings) {
    const k = r.t / 0.45;
    c.globalAlpha = 1 - k;
    c.strokeStyle = r.col;
    c.lineWidth = 5 * (1 - k) + 1;
    ellipse(c, r.x, r.y, r.r * (0.4 + k * 0.8), r.r * (0.18 + k * 0.32));
    c.stroke();
  }
  c.globalAlpha = 1;
  for (const p of fx.parts) {
    c.globalAlpha = 1 - p.t / p.max;
    c.fillStyle = p.col;
    ellipse(c, p.x, p.y, p.r, p.r);
    c.fill();
  }
  c.globalAlpha = 1;

  c.textAlign = "center";
  c.lineJoin = "round";
  for (const t of fx.texts) {
    c.globalAlpha = t.t > 0.45 ? (0.7 - t.t) * 4 : 1;
    c.font = `${t.size}px "Lilita One", sans-serif`;
    c.lineWidth = 4;
    c.strokeStyle = "#2a1a10";
    c.strokeText(t.text, t.x, t.y);
    c.fillStyle = t.col;
    c.fillText(t.text, t.x, t.y);
  }
  c.globalAlpha = 1;

  if (fx.roar > 0) {
    const k = 1 - fx.roar / 0.8;
    c.globalAlpha = 1 - k;
    c.strokeStyle = fx.roarCol;
    c.lineWidth = 14 * (1 - k) + 2;
    ellipse(c, CASTLE_X[1], 420, k * 440, k * 200);
    c.stroke();
    c.globalAlpha = (1 - k) * 0.2;
    c.fillStyle = fx.roarCol;
    c.fillRect(-6, -6, 462, 812);
    c.globalAlpha = 1;
  }

  // peringatan: lawan sedang memanggil pasukan
  for (const w of fx.warns) {
    const y = LANE_Y[w.lane] - 30;
    const pulse = 1 + Math.sin(T * 18) * 0.08;
    c.save();
    c.translate(352, y);
    c.scale(pulse, pulse);
    c.fillStyle = "#c92f24";
    c.strokeStyle = "#2a1a10";
    c.lineWidth = 3;
    ellipse(c, 0, 0, 27, 27);
    c.fill();
    c.stroke();
    ellipse(c, 0, 0, 23, 23);
    c.clip();
    const s = img(SHEETS[CARDS[w.card].unit!.sprite]);
    if (s.complete) c.drawImage(s, 20, 8, 90, 90, -25, -25, 50, 50);
    c.restore();
  }
  c.restore();
}
