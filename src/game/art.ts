// Gambar karakter "buatan tangan" (vektor di canvas), format sama dengan sheet Flow AI:
// 4 kolom x 2 baris, 128px per frame. Baris atas jalan, baris bawah serang.
// Begitu ada berkas PNG asli di src/assets/sheets, gambar di sini tidak dipakai lagi.
import { EXTRA } from "./art-expansion";

type G = CanvasRenderingContext2D;
export const INK = "#241810";

type Base = "mouse" | "turtle" | "rabbit" | "frog" | "bee" | "rhino" | "miner" | "bat" | "wolf" | "shroom" | "troll" | "necro";
export type Painted = Base | keyof typeof EXTRA;

export interface Pose {
  bob: number; // naik turun badan
  step: number; // -1..1 ayunan kaki
  lean: number; // geser badan ke depan
  swing: number; // sudut senjata / anggota serang (rad)
  atk: boolean;
  f: number;
}

const WALK: Omit<Pose, "atk" | "f">[] = [
  { bob: 0, step: 1, lean: 0, swing: -0.15 },
  { bob: -4, step: 0, lean: 1, swing: 0 },
  { bob: 0, step: -1, lean: 0, swing: 0.15 },
  { bob: -4, step: 0, lean: 1, swing: 0 },
];
const ATTACK: Omit<Pose, "atk" | "f">[] = [
  { bob: 0, step: 0.4, lean: -7, swing: -1.5 },
  { bob: -3, step: 0.9, lean: 5, swing: -0.5 },
  { bob: 2, step: 1, lean: 10, swing: 1.05 },
  { bob: 0, step: 0.5, lean: 2, swing: 0.3 },
];

// ---------- alat gambar ----------
function fin(g: G, fill: string, w = 3.5) {
  g.fillStyle = fill;
  g.fill();
  if (w) {
    g.lineWidth = w;
    g.strokeStyle = INK;
    g.stroke();
  }
}
export function oval(g: G, x: number, y: number, rx: number, ry: number, fill: string, rot = 0, w = 3.5) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  fin(g, fill, w);
}
export function poly(g: G, pts: number[], fill: string, w = 3.5) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  fin(g, fill, w);
}
/** anggota badan berbentuk kapsul dengan garis tepi */
export function limb(g: G, x0: number, y0: number, x1: number, y1: number, width: number, fill: string) {
  g.lineCap = "round";
  for (const [c, w] of [[INK, width + 6], [fill, width]] as const) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
}
export function eye(g: G, x: number, y: number, r = 4, angry = false) {
  oval(g, x, y, r * 0.8, r, INK, 0, 0);
  oval(g, x + r * 0.25, y - r * 0.4, r * 0.3, r * 0.3, "#fff", 0, 0);
  if (angry) limb(g, x - r - 1, y - r - 4, x + r + 1, y - r - 1, 0.5, INK);
}
export function held(g: G, x: number, y: number, angle: number, draw: () => void) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  draw();
  g.restore();
}
export function legs(g: G, p: Pose, col: string, hip = 92, spread = 11, width = 11) {
  const s = p.step * 9;
  limb(g, 60 - spread + p.lean * 0.4, hip + p.bob, 60 - spread - s, 108 - Math.max(0, -p.step) * 4, width, col);
  limb(g, 60 + spread + p.lean * 0.4, hip + p.bob, 60 + spread + s, 108 - Math.max(0, p.step) * 4, width, col);
}

// ---------- tiap karakter (menghadap KANAN) ----------
const PAINT: Record<Base, (g: G, p: Pose) => void> = {
  mouse(g, p) {
    const x = 60 + p.lean;
    const y = p.bob;
    g.beginPath();
    g.moveTo(x - 18, 92 + y);
    g.bezierCurveTo(x - 50, 100, x - 36, 68 + p.step * 6, x - 52, 60);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.stroke();
    g.lineWidth = 2.5;
    g.strokeStyle = "#f0a3a8";
    g.stroke();
    legs(g, p, "#8d8a99", 96, 9, 9);
    oval(g, x, 86 + y, 19, 18, "#a9a6b8");
    // bom di punggung
    oval(g, x - 18, 66 + y, 19, 19, "#3b3f52");
    oval(g, x - 24, 59 + y, 5, 4, "#8f96b5", 0, 0);
    limb(g, x - 18, 46 + y, x - 12, 36 + y, 3, "#d8b060");
    const spark = p.atk ? 8 + p.f * 3 : 6 + (p.f % 2) * 2;
    poly(g, [x - 12, 36 + y - spark, x - 9, 33 + y, x - 12 + spark, 36 + y, x - 9, 39 + y, x - 12, 36 + y + spark, x - 15, 39 + y, x - 12 - spark, 36 + y, x - 15, 33 + y], "#ffc53a", 2);
    oval(g, x - 2, 38 + y, 13, 13, "#a9a6b8", -0.3);
    oval(g, x - 2, 38 + y, 7, 7, "#f0a3a8", 0, 0);
    oval(g, x + 9, 62 + y, 22, 20, "#bcb9ca");
    oval(g, x + 28, 68 + y, 11, 8, "#d9d6e4");
    oval(g, x + 38, 66 + y, 4, 3.5, "#e86f7c", 0, 2);
    eye(g, x + 17, 59 + y, 4.5, true);
    poly(g, [x - 10, 50 + y, x + 27, 49 + y, x + 28, 54 + y, x - 11, 56 + y], "#d8453a", 2.5);
    limb(g, x + 6, 82 + y, x + 20, 90 + y + p.swing * 5, 7, "#bcb9ca");
  },

  turtle(g, p) {
    const x = 56 + p.lean;
    const y = p.bob * 0.5;
    legs(g, p, "#6fae4c", 92, 18, 14);
    oval(g, x - 6, 72 + y, 33, 31, "#8a5a33");
    oval(g, x - 6, 72 + y, 24, 23, "#b57c43", 0, 2.5);
    poly(g, [x - 16, 60 + y, x + 4, 60 + y, x + 12, 74 + y, x + 2, 87 + y, x - 16, 87 + y, x - 24, 73 + y], "#d39a55", 2.5);
    oval(g, x + 30, 58 + y, 19, 18, "#86c65c");
    poly(g, [x + 13, 52 + y, x + 16, 39 + y, x + 34, 36 + y, x + 48, 48 + y, x + 49, 55 + y], "#9aa6b5");
    eye(g, x + 36, 60 + y, 4, true);
    limb(g, x + 38, 70 + y, x + 46, 69 + y, 1, INK);
    const push = p.atk ? p.swing * 8 : 0;
    poly(g, [x + 16 + push, 68 + y, x + 30 + push, 64 + y, x + 45 + push, 70 + y, x + 43 + push, 94 + y, x + 31 + push, 106 + y, x + 19 + push, 94 + y], "#4f8fd8");
    poly(g, [x + 31 + push, 72 + y, x + 37 + push, 82 + y, x + 31 + push, 95 + y, x + 25 + push, 82 + y], "#f7ba2f", 2.5);
  },

  rabbit(g, p) {
    const x = 56 + p.lean;
    const y = p.bob;
    legs(g, p, "#efe3d2", 92, 10, 11);
    oval(g, x - 17, 88 + y, 8, 8, "#fff");
    oval(g, x, 84 + y, 18, 19, "#efe3d2");
    poly(g, [x - 14, 76 + y, x + 14, 76 + y, x + 18, 96 + y, x - 17, 96 + y], "#4f9a4a");
    oval(g, x - 7, 27 + y, 7, 22, "#efe3d2", -0.35 - p.step * 0.1);
    oval(g, x - 7, 27 + y, 3, 14, "#f0a3a8", -0.35 - p.step * 0.1, 0);
    oval(g, x + 10, 25 + y, 7, 22, "#fff6e8", 0.05);
    oval(g, x + 10, 25 + y, 3, 14, "#f0a3a8", 0.05, 0);
    oval(g, x + 5, 58 + y, 21, 19, "#fff6e8");
    eye(g, x + 14, 55 + y, 4.5);
    oval(g, x + 26, 62 + y, 3.5, 3, "#e86f7c", 0, 2);
    poly(g, [x - 16, 47 + y, x + 25, 45 + y, x + 25, 50 + y, x - 16, 53 + y], "#d8453a", 2.5);
    const thrust = p.atk ? p.lean * 1.6 : 0;
    const a = p.atk ? [-0.35, -0.08, 0.06, 0][p.f] : -0.2 + p.swing * 0.3;
    held(g, x + 10 + thrust, 84 + y, a, () => {
      limb(g, -34, 0, 38, 0, 4, "#a8713f");
      poly(g, [36, -7, 56, 0, 36, 7], "#dfe7ee");
      poly(g, [30, -4, 38, 0, 30, 9], "#d8453a", 2);
    });
    oval(g, x + 12 + thrust, 84 + y, 6, 6, "#fff6e8");
  },

  frog(g, p) {
    const x = 58 + p.lean * 0.6;
    const y = p.bob;
    legs(g, p, "#5aa845", 94, 15, 12);
    poly(g, [x - 20, 66 + y, x + 18, 66 + y, x + 27, 102 + y, x - 28, 102 + y], "#f4efe0");
    poly(g, [x - 5, 74 + y, x + 3, 74 + y, x + 3, 80 + y, x + 9, 80 + y, x + 9, 88 + y, x + 3, 88 + y, x + 3, 94 + y, x - 5, 94 + y, x - 5, 88 + y, x - 11, 88 + y, x - 11, 80 + y, x - 5, 80 + y], "#58ad3c", 2.5);
    oval(g, x, 54 + y, 28, 19, "#77c653");
    oval(g, x - 8, 35 + y, 10, 10, "#77c653");
    oval(g, x + 14, 35 + y, 10, 10, "#77c653");
    eye(g, x - 6, 35 + y, 5);
    eye(g, x + 17, 35 + y, 5);
    limb(g, x - 2, 60 + y, x + 24, 57 + y, 1, INK);
    oval(g, x + 17, 53 + y, 5, 3, "#ef8d7d", 0, 0);
    held(g, x + 24, 78 + y, p.swing * 0.45, () => {
      limb(g, 0, 22, 8, -32, 4.5, "#8a5a33");
      oval(g, 9, -40, 11, 11, "#7ee6a0");
      oval(g, 6, -43, 3.5, 3.5, "#eafff0", 0, 0);
    });
    oval(g, x + 25, 80 + y, 6.5, 6.5, "#77c653");
  },

  bee(g, p) {
    const x = 60 + p.lean * 1.4;
    const y = 66 + (p.atk ? p.bob : [-3, 2, 5, 2][p.f]);
    const flap = p.f % 2 ? 0.55 : -0.15;
    g.globalAlpha = 0.9;
    oval(g, x - 12, y - 28, 11, 22, "#dff5ff", -0.5 - flap);
    g.globalAlpha = 1;
    poly(g, [x - 29, y + 2, x - 46, y + 8 - p.swing * 6, x - 29, y + 12], "#e8edf2", 3);
    oval(g, x - 6, y + 4, 27, 22, "#ffcb2e");
    limb(g, x - 16, y - 13, x - 18, y + 20, 5, "#4a3420");
    limb(g, x - 2, y - 15, x - 4, y + 23, 5, "#4a3420");
    oval(g, x + 19, y - 5, 19, 18, "#ffd95a");
    eye(g, x + 25, y - 7, 5, true);
    limb(g, x + 20, y - 22, x + 26, y - 34, 2, INK);
    oval(g, x + 27, y - 35, 3.5, 3.5, INK, 0, 0);
    limb(g, x + 8, y + 15, x + 22 + p.swing * 8, y + 24, 4, "#4a3420");
    oval(g, x + 1, y - 26, 9, 20, "#f4fcff", 0.35 + flap);
  },

  rhino(g, p) {
    const x = 54 + p.lean;
    const y = p.bob * 0.6;
    const s = p.step * 8;
    limb(g, x - 16, 86, x - 16 + s, 108, 13, "#6f7689");
    limb(g, x + 16, 86, x + 16 - s, 108, 13, "#6f7689");
    oval(g, x - 4, 74 + y, 34, 27, "#8d95aa");
    limb(g, x - 24, 90, x - 24 - s, 108, 14, "#8d95aa");
    limb(g, x + 8, 92, x + 8 + s, 108, 14, "#8d95aa");
    poly(g, [x - 22, 50 + y, x + 10, 48 + y, x + 12, 78 + y, x - 24, 78 + y], "#d8453a");
    limb(g, x - 22, 72 + y, x + 11, 72 + y, 4, "#f7ba2f");
    const dip = p.atk ? [8, 12, -8, 0][p.f] : 0;
    oval(g, x + 17, 44 + y + dip, 6, 11, "#8d95aa", -0.4);
    oval(g, x + 32, 66 + y + dip, 23, 21, "#9ea6ba");
    poly(g, [x + 42, 56 + y + dip, x + 62, 36 + y + dip, x + 55, 66 + y + dip], "#f3e6c8");
    poly(g, [x + 32, 48 + y + dip, x + 38, 36 + y + dip, x + 43, 52 + y + dip], "#f3e6c8", 3);
    eye(g, x + 33, 62 + y + dip, 4, true);
    poly(g, [x + 12, 50 + y + dip, x + 24, 42 + y + dip, x + 36, 46 + y + dip, x + 30, 54 + y + dip], "#c9d2dc", 3);
  },

  miner(g, p) {
    const x = 56 + p.lean * 0.6;
    const y = p.bob;
    legs(g, p, "#7a5232", 94, 10, 11);
    oval(g, x - 20, 76 + y, 15, 17, "#a8713f");
    poly(g, [x - 24, 62 + y, x - 18, 52 + y, x - 12, 63 + y], "#67e0e8", 2.5);
    oval(g, x, 82 + y, 17, 19, "#e8954a");
    oval(g, x + 4, 56 + y, 22, 20, "#f6b96b");
    poly(g, [x - 20, 50 + y, x - 10, 34 + y, x + 16, 32 + y, x + 28, 48 + y, x + 34, 52 + y, x - 22, 54 + y], "#f7ba2f");
    oval(g, x + 22, 42 + y, 6, 6, "#fff6c8");
    eye(g, x + 14, 60 + y, 4);
    oval(g, x + 26, 65 + y, 4, 3, "#7a3d2c", 0, 2);
    held(g, x + 14, 82 + y, p.atk ? p.swing : -0.6 + p.swing, () => {
      limb(g, -4, 8, 16, -28, 4.5, "#8a5a33");
      poly(g, [-4, -30, 14, -38, 38, -20, 16, -28], "#c9d2dc", 3);
    });
    oval(g, x + 15, 82 + y, 6, 6, "#f6b96b");
  },

  bat(g, p) {
    const x = 60 + p.lean * 1.3;
    const y = 62 + (p.atk ? p.bob : [-4, 1, 6, 1][p.f]);
    const up = p.atk ? p.swing * -14 : [-20, -4, 16, -4][p.f];
    poly(g, [x - 8, y - 2, x - 52, y - 8 + up, x - 42, y + 6 + up * 0.6, x - 34, y + 2 + up * 0.5, x - 26, y + 15, x - 8, y + 12], "#5c3f86");
    oval(g, x + 2, y + 6, 20, 21, "#7a55ad");
    poly(g, [x - 10, y - 12, x - 12, y - 36, x + 4, y - 19], "#7a55ad");
    poly(g, [x + 10, y - 18, x + 24, y - 36, x + 24, y - 10], "#7a55ad");
    eye(g, x + 6, y - 1, 5, true);
    eye(g, x + 19, y - 1, 4, true);
    poly(g, [x + 5, y + 11, x + 21, y + 11, x + 18, y + 18, x + 15, y + 13, x + 11, y + 13, x + 8, y + 18], "#fff", 2);
    poly(g, [x - 10, y + 2, x - 38, y - 2 + up, x - 30, y + 12 + up * 0.5, x - 22, y + 10, x - 12, y + 16], "#8d67c4", 3);
  },

  wolf(g, p) {
    const x = 56 + p.lean;
    const y = p.bob;
    const s = p.step * 10;
    poly(g, [x - 26, 72 + y, x - 50, 52 + y + p.step * 4, x - 44, 70 + y, x - 30, 84 + y], "#5d5a68");
    limb(g, x - 18, 84 + y, x - 18 + s, 108, 9, "#55525f");
    limb(g, x + 14, 84 + y, x + 14 - s, 108, 9, "#55525f");
    oval(g, x - 4, 78 + y, 29, 19, "#75727f");
    limb(g, x - 24, 86 + y, x - 24 - s, 108, 10, "#75727f");
    limb(g, x + 6, 88 + y, x + 6 + s, 108, 10, "#75727f");
    const bite = p.atk ? [-5, 0, 9, 3][p.f] : 2;
    poly(g, [x + 10, 46 + y, x + 14, 26 + y, x + 27, 42 + y], "#75727f");
    oval(g, x + 24, 57 + y, 20, 18, "#86838f");
    poly(g, [x + 34, 52 + y, x + 58, 58 + y, x + 54, 66 + y, x + 34, 66 + y], "#a9a6b2");
    poly(g, [x + 34, 68 + y, x + 52, 68 + y + bite, x + 36, 76 + y + bite * 0.5], "#86838f", 3);
    oval(g, x + 56, 59 + y, 4, 4, INK, 0, 0);
    poly(g, [x + 42, 66 + y, x + 45, 71 + y, x + 48, 66 + y], "#fff", 2);
    eye(g, x + 30, 52 + y, 4, true);
    poly(g, [x + 5, 68 + y, x + 30, 76 + y, x + 14, 88 + y], "#c5332b", 2.5);
  },

  shroom(g, p) {
    const x = 60 + p.lean;
    const y = p.bob;
    legs(g, p, "#e9d8b4", 94, 11, 12);
    const puff = p.atk ? 1 + p.f * 0.07 : 1;
    oval(g, x, 80 + y, 19, 22, "#f3e2b8");
    g.beginPath();
    g.ellipse(x, 58 + y, 37 * puff, 32 * puff, 0, Math.PI, Math.PI * 2);
    g.closePath();
    fin(g, p.atk && p.f % 2 ? "#ff7a3d" : "#c53b4e");
    oval(g, x - 16, 45 + y, 8, 6, "#fbe9d0", -0.4, 2);
    oval(g, x + 8, 36 + y, 7, 5, "#fbe9d0", 0.2, 2);
    oval(g, x + 23, 49 + y, 6, 5, "#fbe9d0", 0.5, 2);
    eye(g, x + 2, 72 + y, 4.5, true);
    eye(g, x + 16, 72 + y, 4.5, true);
    oval(g, x + 10, 86 + y, 6, p.atk ? 6 : 3, "#5a2a20", 0, 2);
  },

  troll(g, p) {
    const x = 56 + p.lean;
    const y = p.bob;
    legs(g, p, "#4f7a58", 90, 15, 16);
    held(g, x - 16, 68 + y, -0.5 - p.swing * 0.2, () => limb(g, 0, 0, -10, 26, 12, "#56865f"));
    oval(g, x - 2, 68 + y, 29, 31, "#6b9e6f");
    poly(g, [x - 26, 82 + y, x + 24, 82 + y, x + 18, 98 + y, x + 6, 90 + y, x - 6, 100 + y, x - 16, 90 + y, x - 24, 98 + y], "#7a5232");
    oval(g, x - 12, 30 + y, 12, 5, "#6b9e6f", 0.5);
    oval(g, x + 10, 36 + y, 21, 18, "#7fb183");
    oval(g, x + 29, 40 + y, 8, 9, "#6b9e6f");
    eye(g, x + 15, 32 + y, 3.5, true);
    poly(g, [x + 10, 46 + y, x + 14, 37 + y, x + 18, 47 + y], "#f3e6c8", 2);
    limb(g, x - 2, 20 + y, x - 6, 11 + y, 3, "#3f5a2c");
    held(g, x + 14, 66 + y, p.atk ? p.swing : 0.25 + p.swing, () => {
      limb(g, 0, 0, 14, 10, 13, "#7fb183");
      poly(g, [12, 14, 8, 2, 26, -38, 46, -32, 38, -10, 22, 16], "#8a5a33");
      poly(g, [24, -28, 16, -38, 30, -34], "#c9d2dc", 2);
      poly(g, [42, -22, 52, -20, 42, -12], "#c9d2dc", 2);
    });
  },

  necro(g, p) {
    const x = 58 + p.lean * 0.6;
    const y = p.bob * 0.7;
    poly(g, [x - 18, 56 + y, x + 16, 56 + y, x + 28 + p.step * 3, 110, x + 14, 104, x + 2, 111, x - 12, 104, x - 30 - p.step * 3, 109], "#3d2a5c");
    poly(g, [x - 4, 62 + y, x + 6, 62 + y, x + 9, 102, x - 6, 102], "#6c35b8", 2.5);
    poly(g, [x - 26, 62 + y, x - 18, 30 + y, x + 4, 18 + y, x + 24, 32 + y, x + 27, 56 + y, x + 6, 68 + y], "#4f3578");
    oval(g, x + 9, 45 + y, 15, 16, "#e9e2cf");
    oval(g, x + 8, 43 + y, 4, 5, INK, 0, 0);
    oval(g, x + 18, 43 + y, 3.5, 5, INK, 0, 0);
    oval(g, x + 9, 43 + y, 1.7, 1.7, "#7ef5c0", 0, 0);
    oval(g, x + 18, 43 + y, 1.6, 1.6, "#7ef5c0", 0, 0);
    limb(g, x + 9, 55 + y, x + 18, 55 + y, 1, INK);
    held(g, x + 30, 78 + y, p.swing * 0.5, () => {
      limb(g, 0, 26, 2, -38, 4.5, "#5a4030");
      oval(g, 2, -46, 10, 11, "#e9e2cf");
      oval(g, -1, -47, 2.5, 3, "#6c35b8", 0, 0);
      oval(g, 6, -47, 2.5, 3, "#6c35b8", 0, 0);
      if (p.atk && p.f >= 1) oval(g, 2, -46, 17, 17, "rgba(180,120,255,.35)", 0, 0);
    });
    oval(g, x + 30, 80 + y, 5.5, 5.5, "#e9e2cf");
  },
};

const LEFT: Painted[] = [
  "bat", "wolf", "shroom", "troll", "necro", "shieldgob", "bomber", "slime", "drummer", "spider", "mole", "ghost", "vampire",
  "witch", "yeti", "slimeking", "spiderqueen", "bonedragon",
];

export function paintSheet(name: Painted): string {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext("2d")!;
  g.lineJoin = "round";
  for (let row = 0; row < 2; row++) {
    for (let f = 0; f < 4; f++) {
      g.save();
      g.translate(f * 128, row * 128);
      g.beginPath();
      g.rect(0, 0, 128, 128);
      g.clip();
      // musuh menghadap KIRI
      if (LEFT.includes(name)) {
        g.translate(128, 0);
        g.scale(-1, 1);
      }
      (name in EXTRA ? EXTRA[name as keyof typeof EXTRA] : PAINT[name as Base])(g, { ...(row ? ATTACK : WALK)[f], atk: row === 1, f });
      g.restore();
    }
  }
  return cv.toDataURL("image/png");
}
