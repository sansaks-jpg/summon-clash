// Renderer canvas untuk arena 450x800 (koordinat logis).
import { BG, CASTLE_FOE, CASTLE_ME, SHEETS, img } from "./assets";
import { CARDS } from "./data";
import { CASTLE_X, HOLD_X, LANE_Y, unitY, type Lane, type Match, type Unit } from "./engine";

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
  flash: { me: number; foe: number };
}

export const createFx = (): Fx => ({ parts: [], texts: [], rings: [], warns: [], meteors: [], shake: 0, flash: { me: 0, foe: 0 } });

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

  const dx = u.x - box / 2;
  const dy = y - box * 0.86 - lift - pop;
  const sx = frame * 128;
  const sy = attacking ? 128 : 0;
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
  const im = img(side === 1 ? CASTLE_ME : CASTLE_FOE);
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

  if (m.hold) {
    c.strokeStyle = "#2f86e0";
    c.lineWidth = 3;
    c.setLineDash([8, 7]);
    c.beginPath();
    c.moveTo(HOLD_X + 14, 318);
    c.lineTo(HOLD_X + 14, 482);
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
      for (let i = 4; i >= 0; i--) {
        c.fillStyle = ["#6b3a26", "#e8481f", "#ff7b25", "#ffae32", "#ffd75a"][i];
        ellipse(c, mx - sp.side * i * 7, my - i * 17, 17 - i * 2.4, 17 - i * 2.4);
        c.fill();
      }
    }
  }

  drawCastle(c, 1, m.me.hp / m.me.max, fx.flash.me);
  drawCastle(c, -1, m.foe.hp / m.foe.max, fx.flash.foe);
  for (const u of [...m.units].sort((a, b) => unitY(a) - unitY(b))) drawUnit(c, u, T);

  for (const s of m.shots) {
    const k = s.t / s.dur;
    const x = s.x0 + (s.x1 - s.x0) * k;
    const y = s.y0 + (s.y1 - s.y0) * k - Math.sin(k * Math.PI) * 20;
    if (s.kind === "arrow" || s.kind === "bolt") {
      const a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = "#3b2414";
      c.fillRect(-11, -1.5, 17, 3);
      c.fillStyle = s.side === 1 ? "#cfeaff" : "#ffb0a0";
      c.beginPath();
      c.moveTo(11, 0);
      c.lineTo(4, -4.5);
      c.lineTo(4, 4.5);
      c.fill();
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
