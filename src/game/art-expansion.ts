// Gambar sementara untuk kartu & musuh ekspansi. Semua digambar menghadap KANAN;
// musuh dicerminkan oleh paintSheet. Diganti otomatis begitu PNG asli ditaruh.
import { INK, eye, held, legs, limb, oval, poly, type Pose } from "./art";
import type { Sprite, SpellKind } from "./data";

type G = CanvasRenderingContext2D;

/** badan bulat + kepala dasar untuk hewan chibi */
function chibi(g: G, p: Pose, body: string, head: string, foot: string) {
  const x = 58 + p.lean;
  const y = p.bob;
  legs(g, p, foot, 94, 11, 12);
  oval(g, x, 82 + y, 19, 20, body);
  oval(g, x + 5, 54 + y, 23, 21, head);
  return { x, y };
}

function crown(g: G, x: number, y: number, s = 1) {
  poly(g, [x - 15 * s, y, x - 18 * s, y - 18 * s, x - 7 * s, y - 9 * s, x, y - 22 * s, x + 7 * s, y - 9 * s, x + 18 * s, y - 18 * s, x + 15 * s, y], "#f7ba2f", 3);
  oval(g, x, y - 6 * s, 3 * s, 3 * s, "#e0473a", 0, 2);
}

function slimeBody(g: G, p: Pose, col: string, light: string, r: number) {
  const x = 60 + p.lean * 1.2;
  const squash = p.atk ? [1.12, 0.92, 1.2, 1][p.f] : [1, 0.9, 1, 0.9][p.f];
  const h = r * 0.82 / squash;
  const w = r * squash;
  g.beginPath();
  g.moveTo(x - w, 106);
  g.bezierCurveTo(x - w - 4, 106 - h * 1.9, x + w + 4, 106 - h * 1.9, x + w, 106);
  g.quadraticCurveTo(x, 116, x - w, 106);
  g.fillStyle = col;
  g.fill();
  g.lineWidth = 3.5;
  g.strokeStyle = INK;
  g.stroke();
  oval(g, x - w * 0.45, 106 - h, w * 0.18, h * 0.2, light, 0.5, 0);
  eye(g, x + w * 0.08, 104 - h * 0.7, r * 0.14, true);
  eye(g, x + w * 0.55, 104 - h * 0.7, r * 0.14, true);
  oval(g, x + w * 0.32, 104 - h * 0.3, r * 0.14, p.atk ? r * 0.15 : r * 0.05, "#24401c", 0, 2);
  return { x, y: 106 - h * 1.45 };
}

function spiderBody(g: G, p: Pose, col: string, mark: string) {
  const x = 56 + p.lean;
  const y = p.bob;
  for (let i = 0; i < 4; i++) {
    const swing = (i % 2 ? 1 : -1) * p.step * 6;
    const kx = x - 36 + i * 24;
    limb(g, x - 4 + i * 4, 80 + y, kx + swing, 68 + y, 4, "#3a2a3f");
    limb(g, kx + swing, 68 + y, kx - 6 + i * 4 + swing, 108, 4, "#3a2a3f");
  }
  oval(g, x - 14, 74 + y, 24, 21, col);
  poly(g, [x - 14, 62 + y, x - 7, 74 + y, x - 14, 86 + y, x - 21, 74 + y], mark, 2);
  oval(g, x + 18, 80 + y, 17, 15, col);
  eye(g, x + 20, 75 + y, 4.5, true);
  eye(g, x + 30, 76 + y, 3.5, true);
  const bite = p.atk ? [0, 3, 8, 2][p.f] : 0;
  poly(g, [x + 22, 90 + y, x + 27, 101 + y + bite * 0.5, x + 29, 90 + y], "#f3e6c8", 2);
  poly(g, [x + 31, 89 + y, x + 37 + bite, 97 + y, x + 35, 87 + y], "#f3e6c8", 2);
}

type Extra = Extract<Sprite, "cannon" | "hedgehog" | "monkey" | "snake" | "panda" | "rooster" | "raccoon" | "bear" | "phoenix" | "shieldgob" | "bomber" | "slime" | "drummer" | "spider" | "mole" | "ghost" | "vampire" | "witch" | "yeti" | "slimeking" | "spiderqueen" | "bonedragon">;

export const EXTRA: Record<Extra, (g: G, p: Pose) => void> = {
  cannon(g, p) {
    const recoil = p.atk ? [0, -3, -11, -4][p.f] : 0;
    oval(g, 42, 94, 15, 15, "#8a5a33");
    oval(g, 42, 94, 5, 5, "#c9d2dc", 0, 2);
    held(g, 56 + recoil, 76, -0.12, () => {
      poly(g, [-26, -15, 40, -11, 40, 11, -26, 17], "#5d6679");
      poly(g, [34, -15, 48, -15, 48, 15, 34, 15], "#3b3f52");
      limb(g, -4, -13, -4, 14, 4, "#f7ba2f");
    });
    oval(g, 74, 96, 14, 14, "#8a5a33");
    oval(g, 74, 96, 5, 5, "#c9d2dc", 0, 2);
    if (p.atk && p.f === 2) poly(g, [98, 70, 112, 58, 108, 70, 122, 72, 108, 78, 112, 90, 100, 78], "#ffc53a", 2.5);
    // berang-berang operator
    oval(g, 24, 68, 15, 17, "#a8713f");
    oval(g, 27, 49, 14, 13, "#b9844c");
    oval(g, 18, 38, 5, 5, "#a8713f");
    eye(g, 31, 47, 3.5);
    poly(g, [33, 55, 41, 55, 40, 63, 34, 63], "#fff", 2);
    poly(g, [12, 43, 20, 30, 38, 31, 42, 43], "#f7ba2f", 3);
  },
  hedgehog(g, p) {
    const x = 56 + p.lean;
    const y = p.bob;
    legs(g, p, "#d9b48a", 94, 12, 11);
    const puff = p.atk ? [1, 1.08, 1.18, 1.05][p.f] : 1;
    const pts: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI * 0.55 + (i / 20) * Math.PI * 1.3;
      const r = (i % 2 ? 44 : 30) * puff;
      pts.push(x - 4 + Math.cos(a) * r, 72 + y + Math.sin(a) * r * 0.95);
    }
    poly(g, pts, "#6b4a35");
    oval(g, x + 2, 76 + y, 24, 24, "#e8c9a0");
    oval(g, x + 27, 76 + y, 10, 8, "#e8c9a0");
    oval(g, x + 37, 73 + y, 4, 4, INK, 0, 0);
    eye(g, x + 15, 67 + y, 4.5, true);
    limb(g, x - 14, 56 + y, x + 24, 57 + y, 5, "#d8453a");
  },
  monkey(g, p) {
    const { x, y } = chibi(g, p, "#9a6238", "#9a6238", "#7a4a2a");
    oval(g, x - 17, 52 + y, 9, 10, "#f0c79a");
    oval(g, x + 10, 58 + y, 15, 14, "#f0c79a");
    eye(g, x + 8, 52 + y, 4);
    eye(g, x + 19, 52 + y, 4);
    limb(g, x + 7, 66 + y, x + 19, 65 + y, 1.5, INK);
    poly(g, [x - 16, 39 + y, x + 24, 37 + y, x + 24, 43 + y, x - 17, 46 + y], "#3fa35a", 2.5);
    const a = p.atk ? [-2.2, -1.2, 0.7, 0.1][p.f] : -0.4 + p.swing;
    const gone = p.atk && p.f === 2;
    held(g, x + 14, 80 + y, a, () => {
      limb(g, 0, 0, 16, -4, 7, "#9a6238");
      if (!gone) poly(g, [10, -26, 22, -30, 38, -6, 24, 4, 16, -4, 24, -10], "#e8a13a", 3);
    });
  },
  snake(g, p) {
    const x = 56 + p.lean;
    const y = p.bob * 0.5;
    oval(g, x - 8, 98, 32 + p.step * 3, 12, "#5fae45");
    oval(g, x - 4, 88, 24 - p.step * 2, 10, "#6fc24f");
    limb(g, x + 2, 88, x - 6 + p.step * 4, 70 + y, 17, "#6fc24f");
    limb(g, x - 6 + p.step * 4, 70 + y, x + 10, 54 + y, 17, "#6fc24f");
    poly(g, [x - 18, 56 + y, x - 8, 28 + y, x + 20, 24 + y, x + 32, 40 + y, x + 14, 62 + y], "#7a3fa8");
    oval(g, x + 14, 46 + y, 17, 13, "#8fd96a");
    eye(g, x + 18, 41 + y, 4, true);
    const open = p.atk ? [0, 5, 10, 3][p.f] : 1;
    poly(g, [x + 24, 50 + y, x + 40, 50 + y + open, x + 22, 56 + y], "#b0374a", 2);
    if (p.atk && p.f === 2) oval(g, x + 52, 54 + y, 7, 5, "#b6f04a");
  },
  panda(g, p) {
    const { x, y } = chibi(g, p, "#f4f0e6", "#f4f0e6", "#2e2a33");
    poly(g, [x - 19, 76 + y, x + 19, 76 + y, x + 21, 96 + y, x - 21, 96 + y], "#e8902a");
    oval(g, x - 12, 34 + y, 9, 9, "#2e2a33");
    oval(g, x + 21, 34 + y, 9, 9, "#2e2a33");
    oval(g, x + 3, 53 + y, 7, 9, "#2e2a33", 0.4, 0);
    oval(g, x + 19, 53 + y, 7, 9, "#2e2a33", -0.4, 0);
    oval(g, x + 4, 52 + y, 2.5, 3, "#fff", 0, 0);
    oval(g, x + 19, 52 + y, 2.5, 3, "#fff", 0, 0);
    oval(g, x + 13, 63 + y, 4, 3, INK, 0, 0);
    const push = p.atk ? [-10, 4, 24, 8][p.f] : p.swing * 4;
    limb(g, x + 2, 78 + y, x + 20 + push, 80 + y, 11, "#2e2a33");
    oval(g, x + 24 + push, 80 + y, 9, 11, "#2e2a33");
    if (p.atk && p.f === 2) oval(g, x + 38 + push, 80 + y, 6, 18, "rgba(255,226,122,.8)", 0, 2);
  },
  rooster(g, p) {
    const x = 56 + p.lean * 0.6;
    const y = p.bob;
    legs(g, p, "#f2a11f", 94, 9, 7);
    poly(g, [x - 14, 80 + y, x - 42, 46 + y, x - 24, 58 + y, x - 34, 34 + y, x - 8, 66 + y], "#2f7d6b");
    oval(g, x, 78 + y, 21, 22, "#f4efe0");
    oval(g, x + 8, 48 + y, 17, 17, "#f4efe0");
    poly(g, [x - 2, 34 + y, x, 20 + y, x + 7, 28 + y, x + 12, 16 + y, x + 17, 28 + y, x + 24, 24 + y, x + 20, 36 + y], "#d8453a");
    poly(g, [x + 23, 46 + y, x + 39, 51 + y, x + 23, 56 + y], "#f2a11f", 2.5);
    oval(g, x + 23, 62 + y, 4, 7, "#d8453a", 0, 2);
    eye(g, x + 15, 45 + y, 4, true);
    oval(g, x + 22, 86 + y, 17, 15, "#c5332b");
    oval(g, x + 22, 76 + y, 17, 6, "#f6e3b8");
    const a = p.atk ? [-1.5, -0.6, 0.5, -0.1][p.f] : p.swing - 0.5;
    held(g, x + 2, 72 + y, a, () => {
      limb(g, 0, 0, 24, -6, 3.5, "#8a5a33");
      oval(g, 27, -7, 5.5, 5.5, "#f7ba2f");
    });
  },
  raccoon(g, p) {
    const x = 58 + p.lean * 1.2;
    const y = p.bob;
    poly(g, [x - 14, 86 + y, x - 46, 62 + y + p.step * 4, x - 46, 80 + y, x - 20, 98 + y], "#8b8794");
    limb(g, x - 38, 66 + y, x - 34, 88 + y, 6, "#3a3645");
    const c = chibi(g, p, "#3d3a55", "#a19daa", "#3a3645");
    poly(g, [c.x - 13, 44 + y, c.x - 14, 24 + y, c.x + 2, 36 + y], "#8b8794");
    poly(g, [c.x + 12, 36 + y, c.x + 28, 24 + y, c.x + 26, 45 + y], "#8b8794");
    poly(g, [c.x - 15, 48 + y, c.x + 28, 46 + y, c.x + 28, 59 + y, c.x - 14, 60 + y], "#2e2a39", 2.5);
    oval(g, c.x + 6, 53 + y, 3.5, 4, "#fff", 0, 0);
    oval(g, c.x + 20, 53 + y, 3.5, 4, "#fff", 0, 0);
    oval(g, c.x + 27, 64 + y, 4, 3, INK, 0, 0);
    const a = p.atk ? [-2, -0.6, 0.9, 0.2][p.f] : 0.5 + p.swing;
    held(g, c.x + 15, 82 + y, a, () => {
      limb(g, 0, 0, 8, 0, 6, "#5a4030");
      poly(g, [8, -5, 38, -2, 44, 3, 8, 5], "#dfe7ee", 2.5);
    });
  },
  bear(g, p) {
    const x = 56 + p.lean;
    const y = p.bob * 0.7;
    legs(g, p, "#7a4c2b", 90, 16, 17);
    oval(g, x - 2, 70 + y, 30, 30, "#96603a");
    oval(g, x + 4, 76 + y, 17, 19, "#d9a66f", 0, 2.5);
    oval(g, x - 6, 24 + y, 9, 9, "#96603a");
    oval(g, x + 28, 24 + y, 9, 9, "#96603a");
    oval(g, x + 11, 40 + y, 23, 21, "#a86d42");
    oval(g, x + 24, 47 + y, 13, 10, "#d9a66f");
    oval(g, x + 33, 43 + y, 4.5, 3.5, INK, 0, 0);
    eye(g, x + 9, 36 + y, 4, true);
    eye(g, x + 23, 35 + y, 4, true);
    if (p.atk) poly(g, [x + 18, 51 + y, x + 34, 50 + y, x + 27, 57 + y], "#7a2a22", 2);
    held(g, x + 14, 66 + y, p.atk ? p.swing : 0.3 + p.swing, () => {
      limb(g, 0, 0, 22, 8, 15, "#96603a");
      for (let i = 0; i < 3; i++) poly(g, [28, 1 + i * 7, 38, 5 + i * 7, 27, 8 + i * 7], "#f3e6c8", 2);
    });
  },
  phoenix(g, p) {
    const x = 58 + p.lean;
    const y = 66 + (p.atk ? p.bob : [-4, 1, 5, 1][p.f]);
    const up = p.atk ? p.swing * -14 : [-20, -2, 16, -2][p.f];
    poly(g, [x - 14, y + 6, x - 50, y + 14, x - 38, y + 20, x - 52, y + 34, x - 12, y + 20], "#e0473a");
    poly(g, [x - 4, y - 2, x - 46, y - 18 + up, x - 34, y - 2 + up * 0.7, x - 44, y + 4 + up * 0.5, x - 6, y + 14], "#ff7a2b");
    oval(g, x, y + 6, 19, 17, "#ff9a2b");
    oval(g, x + 16, y - 14, 15, 15, "#ffb62b");
    poly(g, [x + 6, y - 24, x + 2, y - 46, x + 15, y - 31, x + 20, y - 48, x + 24, y - 28], "#ff5a2b", 3);
    poly(g, [x + 29, y - 17, x + 46, y - 10, x + 28, y - 6], "#ffe27a", 2.5);
    eye(g, x + 21, y - 16, 4, true);
    poly(g, [x - 2, y + 4, x - 30, y - 6 + up, x - 22, y + 14 + up * 0.4, x + 4, y + 14], "#ffd23f", 3);
    if (p.atk && p.f === 2) oval(g, x + 54, y - 8, 10, 8, "#ffd23f");
  },

  shieldgob(g, p) {
    const x = 52 + p.lean;
    const y = p.bob;
    legs(g, p, "#6a9e3f", 94, 10, 11);
    oval(g, x, 83 + y, 16, 18, "#8a5a33");
    poly(g, [x - 16, 54 + y, x - 40, 40 + y, x - 16, 66 + y], "#86bd52");
    oval(g, x + 2, 56 + y, 21, 19, "#86bd52");
    poly(g, [x - 20, 50 + y, x - 12, 34 + y, x + 14, 34 + y, x + 24, 48 + y], "#9aa6b5");
    eye(g, x + 13, 55 + y, 4, true);
    const push = p.atk ? [-6, 2, 16, 4][p.f] : 0;
    oval(g, x + 30 + push, 76 + y, 17, 30, "#8d95aa");
    oval(g, x + 30 + push, 76 + y, 9, 18, "#b7c0d0", 0, 2.5);
    oval(g, x + 30 + push, 76 + y, 4, 6, "#f7ba2f", 0, 2);
  },
  bomber(g, p) {
    const x = 56 + p.lean * 0.6;
    const y = p.bob;
    legs(g, p, "#6a9e3f", 94, 10, 11);
    oval(g, x, 83 + y, 16, 18, "#b0543a");
    poly(g, [x - 14, 52 + y, x - 40, 36 + y, x - 16, 64 + y], "#86bd52");
    oval(g, x + 4, 55 + y, 21, 19, "#86bd52");
    limb(g, x - 16, 46 + y, x + 24, 44 + y, 8, "#d8453a");
    eye(g, x + 15, 55 + y, 4.5, true);
    limb(g, x + 10, 66 + y, x + 21, 65 + y, 2, INK);
    const pos = p.atk ? [[-30, -14], [-10, -38], [28, -34], [8, 8]][p.f] : [-22, 4];
    limb(g, x + 2, 76 + y, x + pos[0] * 0.8, 72 + y + pos[1] * 0.8, 7, "#86bd52");
    if (!(p.atk && p.f === 2)) {
      oval(g, x + pos[0], 70 + y + pos[1], 13, 13, "#3b3f52");
      poly(g, [x + pos[0] + 6, 52 + y + pos[1], x + pos[0] + 9, 57 + y + pos[1], x + pos[0] + 15, 55 + y + pos[1], x + pos[0] + 10, 62 + y + pos[1]], "#ffc53a", 2);
    }
  },
  slime(g, p) {
    slimeBody(g, p, "#6fce5a", "#d8ffc8", 34);
  },
  drummer(g, p) {
    const x = 52 + p.lean * 0.5;
    const y = p.bob;
    legs(g, p, "#587a3d", 92, 13, 14);
    oval(g, x, 76 + y, 23, 25, "#76a352");
    oval(g, x + 6, 45 + y, 18, 17, "#8abb62");
    limb(g, x - 8, 30 + y, x - 12, 18 + y, 6, "#d8453a");
    eye(g, x + 12, 42 + y, 3.5, true);
    poly(g, [x + 10, 55 + y, x + 14, 46 + y, x + 17, 56 + y], "#f3e6c8", 2);
    oval(g, x + 28, 84 + y, 19, 19, "#8a5a33");
    oval(g, x + 32, 84 + y, 12, 17, "#f6e3b8", 0, 2.5);
    const a = p.atk ? [-1.7, -0.7, 0.6, -0.4][p.f] : -0.8 + p.swing * 2;
    held(g, x + 2, 66 + y, a, () => {
      limb(g, 0, 0, 30, 2, 5, "#8a5a33");
      oval(g, 33, 2, 8, 8, "#e9e2cf");
    });
  },
  spider(g, p) {
    spiderBody(g, p, "#6a4a7e", "#f7ba2f");
  },
  mole(g, p) {
    const { x, y } = chibi(g, p, "#6e5648", "#7d6354", "#4d3a30");
    oval(g, x + 28, 60 + y, 11, 8, "#f0a3a8");
    eye(g, x + 12, 50 + y, 3, true);
    poly(g, [x + 24, 67 + y, x + 30, 67 + y, x + 29, 74 + y, x + 25, 74 + y], "#fff", 2);
    poly(g, [x - 18, 46 + y, x - 10, 30 + y, x + 16, 30 + y, x + 26, 45 + y], "#f7ba2f");
    oval(g, x + 8, 34 + y, 6, 6, "#fff6c8");
    held(g, x + 12, 80 + y, p.atk ? p.swing : 0.2 + p.swing, () => {
      oval(g, 12, 0, 12, 10, "#f0a3a8");
      for (let i = -1; i <= 1; i++) poly(g, [20, i * 7 - 3, 36, i * 9, 20, i * 7 + 3], "#f3e6c8", 2);
    });
  },
  ghost(g, p) {
    const x = 56 + p.lean * 1.2;
    const y = 56 + (p.atk ? p.bob : [-4, 0, 4, 0][p.f]);
    const w = p.step * 5;
    poly(g, [x - 24, y, x - 20, y - 22, x, y - 30, x + 22, y - 20, x + 26, y + 4, x + 18, y + 40, x + 8, y + 30, x - 2 - w, y + 46, x - 12, y + 32, x - 36 - w, y + 40, x - 24, y + 22], "#d4f5ea");
    oval(g, x + 3, y - 6, 4.5, 7, INK, 0, 0);
    oval(g, x + 18, y - 6, 4, 6, INK, 0, 0);
    oval(g, x + 12, y + 10, 5, p.atk ? 8 : 3, "#2f5a50", 0, 2);
    const s = p.atk ? [-6, 4, 14, 3][p.f] : 0;
    limb(g, x + 10, y + 18, x + 30 + s, y + 14, 8, "#d4f5ea");
    limb(g, x + 34 + s, y + 14, x + 34 + s, y + 24, 2, INK);
    poly(g, [x + 26 + s, y + 24, x + 42 + s, y + 24, x + 40 + s, y + 42, x + 28 + s, y + 42], "#5a4030");
    oval(g, x + 34 + s, y + 33, 4.5, 6, "#7ef5c0", 0, 0);
  },
  vampire(g, p) {
    const x = 56 + p.lean;
    const y = p.bob * 0.7;
    poly(g, [x - 8, 56 + y, x - 36 - p.step * 3, 104, x - 20, 98, x - 8, 106, x + 6, 70 + y], "#8f1f35");
    legs(g, p, "#2e2a39", 90, 9, 10);
    poly(g, [x - 14, 58 + y, x + 16, 58 + y, x + 20, 94 + y, x - 17, 94 + y], "#3b3350");
    poly(g, [x - 2, 60 + y, x + 12, 60 + y, x + 6, 80 + y], "#f4efe0", 2.5);
    poly(g, [x - 16, 58 + y, x - 24, 30 + y, x - 2, 48 + y], "#c5332b");
    oval(g, x + 6, 40 + y, 17, 18, "#e6e0f0");
    poly(g, [x - 13, 40 + y, x - 10, 19 + y, x + 16, 17 + y, x + 25, 32 + y, x + 12, 28 + y, x + 6, 34 + y, x - 2, 26 + y], "#2e2a39");
    oval(g, x + 10, 40 + y, 3, 3.5, "#e0473a", 0, 0);
    oval(g, x + 19, 40 + y, 3, 3.5, "#e0473a", 0, 0);
    limb(g, x + 8, 50 + y, x + 19, 49 + y, 1, INK);
    poly(g, [x + 10, 50 + y, x + 12, 56 + y, x + 14, 50 + y], "#fff", 1.5);
    const a = p.atk ? [-1.2, -0.3, 0.3, 0][p.f] : 0.4 + p.swing;
    held(g, x + 10, 68 + y, a, () => {
      limb(g, 0, 0, 24, 2, 8, "#3b3350");
      for (let i = -1; i <= 1; i++) limb(g, 26, 2, 38, 2 + i * 7, 2, "#e6e0f0");
    });
  },
  witch(g, p) {
    const x = 56 + p.lean * 0.5;
    const y = p.bob * 0.6;
    poly(g, [x - 14, 58 + y, x + 14, 58 + y, x + 26, 108, x - 28 - p.step * 3, 108], "#3f6b52");
    oval(g, x + 7, 48 + y, 16, 16, "#b9cf8a");
    poly(g, [x + 18, 46 + y, x + 36, 56 + y, x + 18, 56 + y], "#a5bd76", 2.5);
    eye(g, x + 13, 45 + y, 3.5, true);
    limb(g, x - 8, 48 + y, x - 16, 70 + y, 6, "#d9d6e4");
    poly(g, [x - 24, 36 + y, x + 34, 34 + y, x + 14, 27 + y, x + 4, 4 + y, x - 14, 10 + y, x - 8, 29 + y], "#4f3578");
    limb(g, x - 10, 31 + y, x + 14, 30 + y, 4, "#f7ba2f");
    held(g, x + 28, 76 + y, p.atk ? [-0.6, -0.2, 0.7, 0.2][p.f] : p.swing * 0.4, () => {
      limb(g, 0, 28, 2, -26, 5, "#6e4a2e");
      oval(g, 3, -32, 9, 9, "#c98bff");
      if (p.atk && p.f >= 1) oval(g, 3, -32, 17, 17, "rgba(201,139,255,.35)", 0, 0);
    });
    oval(g, x + 28, 78 + y, 5.5, 5.5, "#b9cf8a");
  },
  yeti(g, p) {
    const x = 56 + p.lean;
    const y = p.bob * 0.6;
    legs(g, p, "#cfe0ec", 90, 17, 18);
    const pts: number[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 ? 37 : 31;
      pts.push(x - 2 + Math.cos(a) * r, 66 + y + Math.sin(a) * r);
    }
    poly(g, pts, "#eef6fb");
    poly(g, [x + 2, 24 + y, x - 8, 10 + y, x + 12, 22 + y], "#7a8ea8", 2.5);
    poly(g, [x + 26, 22 + y, x + 40, 10 + y, x + 34, 28 + y], "#7a8ea8", 2.5);
    oval(g, x + 16, 40 + y, 18, 16, "#8fb4d8");
    eye(g, x + 12, 36 + y, 4, true);
    eye(g, x + 25, 36 + y, 4, true);
    oval(g, x + 20, 48 + y, 7, p.atk ? 6 : 2.5, "#35506e", 0, 2);
    held(g, x + 10, 66 + y, p.atk ? p.swing : 0.4 + p.swing, () => {
      limb(g, 0, 0, 24, 8, 17, "#eef6fb");
      oval(g, 30, 11, 12, 12, "#8fb4d8");
    });
    if (p.atk && p.f === 2) for (const [a, b] of [[104, 92], [114, 76], [98, 104]]) poly(g, [a, b - 8, a + 5, b, a, b + 8, a - 5, b], "#bdeeff", 2);
  },

  slimeking(g, p) {
    const t = slimeBody(g, p, "#3fb6a0", "#c8fff0", 46);
    crown(g, t.x + 4, t.y + 7, 1);
  },
  spiderqueen(g, p) {
    g.save();
    g.translate(60, 108);
    g.scale(1.14, 1.14);
    g.translate(-60, -108);
    spiderBody(g, p, "#8a2f55", "#f3e6c8");
    crown(g, 76 + p.lean, 64 + p.bob, 0.7);
    g.restore();
  },
  bonedragon(g, p) {
    const x = 56 + p.lean;
    const y = 66 + (p.atk ? p.bob : [-3, 1, 4, 1][p.f]);
    const up = p.atk ? p.swing * -14 : [-18, -2, 14, -2][p.f];
    limb(g, x - 14, y + 14, x - 38, y + 28, 7, "#e9e2cf");
    limb(g, x - 38, y + 28, x - 50, y + 14 + p.step * 4, 5, "#e9e2cf");
    poly(g, [x - 6, y - 2, x - 24, y - 48 + up, x - 52, y - 30 + up, x - 38, y - 18 + up * 0.6, x - 48, y - 2 + up * 0.4, x - 30, y - 2, x - 28, y + 14], "#4f6b6e");
    limb(g, x - 6, y, x - 24, y - 46 + up, 4, "#e9e2cf");
    limb(g, x - 14, y + 10, x + 14, y + 8, 14, "#e9e2cf");
    for (let i = 0; i < 4; i++) limb(g, x - 12 + i * 8, y + 8, x - 16 + i * 8, y + 28, 3, "#e9e2cf");
    limb(g, x + 14, y + 8, x + 26, y - 16, 9, "#e9e2cf");
    oval(g, x + 34, y - 22, 17, 14, "#f4efdd");
    poly(g, [x + 42, y - 27, x + 64, y - 18, x + 42, y - 14], "#f4efdd", 3);
    const open = p.atk ? [0, 5, 11, 4][p.f] : 2;
    poly(g, [x + 36, y - 10, x + 60, y - 12 + open, x + 36, y - 2 + open * 0.5], "#e9e2cf", 3);
    poly(g, [x + 24, y - 32, x + 10, y - 52, x + 34, y - 36], "#9a8f78", 3);
    oval(g, x + 37, y - 24, 5, 5.5, INK, 0, 0);
    oval(g, x + 38, y - 24, 2, 2, "#7ef5c0", 0, 0);
    if (p.atk && p.f === 2) oval(g, x + 62, y - 6, 8, 8, "#c98bff");
  },
};

/** Ikon mantra 128x128 (dipakai di kartu bila fx/spell_*.png belum ada). */
export function paintSpell(kind: Exclude<SpellKind, "meteor" | "freeze">): string {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  g.lineJoin = "round";
  if (kind === "log") {
    limb(g, 30, 88, 92, 44, 42, "#9a6238");
    oval(g, 92, 44, 17, 23, "#e0b47a", 0.95);
    oval(g, 92, 44, 8, 12, "#b9844c", 0.95, 2.5);
    for (const [x, y] of [[44, 66], [62, 54], [56, 86]]) poly(g, [x, y, x - 4, y - 16, x + 10, y - 6], "#c9d2dc", 2.5);
    for (let i = 0; i < 3; i++) limb(g, 10 + i * 8, 100 + i * 7, 26 + i * 10, 90 + i * 7, 3, "#fff1c4");
  } else if (kind === "bless") {
    oval(g, 64, 42, 42, 24, "#dfffe0");
    oval(g, 46, 36, 22, 19, "#dfffe0", 0, 0);
    oval(g, 80, 32, 24, 20, "#dfffe0", 0, 0);
    for (const [x, y] of [[40, 86], [66, 100], [92, 82]]) poly(g, [x - 5, y - 15, x + 5, y - 15, x + 5, y - 5, x + 15, y - 5, x + 15, y + 5, x + 5, y + 5, x + 5, y + 15, x - 5, y + 15, x - 5, y + 5, x - 15, y + 5, x - 15, y - 5, x - 5, y - 5], "#58c94a");
  } else if (kind === "zap") {
    poly(g, [70, 6, 30, 68, 56, 68, 44, 122, 100, 48, 72, 48, 94, 6], "#ffe23f", 5);
    poly(g, [30, 32, 12, 56, 24, 56, 16, 80, 40, 48, 28, 48], "#fff6a8", 3);
    poly(g, [104, 62, 90, 84, 100, 84, 94, 106, 118, 76, 108, 76], "#fff6a8", 3);
  } else {
    for (let i = 0; i < 6; i++) {
      oval(g, 64 + Math.sin(i * 1.8) * 7, 24 + i * 17, 46 - i * 7, 11 - i * 0.7, i % 2 ? "#a9c8e8" : "#d7ecff");
    }
    oval(g, 108, 40, 5, 5, "#8a5a33", 0, 2);
    oval(g, 18, 70, 6, 6, "#7a8a6a", 0, 2);
  }
  return cv.toDataURL("image/png");
}
