// textures.js — alle teksturer genereres procedurelt på canvas (16x16 px, Minecraft-stil).
// Ingen eksterne billedfiler. Bygger én atlas (512x512, 32x32 tiles) + separate tile-canvas
// til inventory-ikoner.

import { makeRNG } from './noise.js';

export const TILE = 16;
export const ATLAS_COLS = 32;
export const ATLAS_SIZE = 512;

// Lille male-DSL på et 16x16 pixelbuffer
class P {
  constructor(rng) {
    this.rng = rng;
    this.d = new Uint8ClampedArray(TILE * TILE * 4);
  }
  set(x, y, c) {
    if (x < 0 || y < 0 || x >= TILE || y >= TILE) return;
    const i = (y * TILE + x) * 4;
    this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = c.length > 3 ? c[3] : 255;
  }
  get(x, y) {
    const i = (y * TILE + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  fill(c) { for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) this.set(x, y, c); }
  rect(x0, y0, x1, y1, c) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c);
  }
  // Tilfældig lys/mørk variation pr. pixel
  vary(amount) {
    for (let i = 0; i < TILE * TILE; i++) {
      const f = 1 + (this.rng() * 2 - 1) * amount;
      this.d[i * 4] *= f; this.d[i * 4 + 1] *= f; this.d[i * 4 + 2] *= f;
    }
  }
  // Støj kun på pixels der matcher en farve (eller alle hvis null)
  speckle(c, count, colors) {
    for (let i = 0; i < count; i++) {
      const x = Math.floor(this.rng() * TILE), y = Math.floor(this.rng() * TILE);
      const cur = this.get(x, y);
      if (c && !(cur[0] === c[0] && cur[1] === c[1] && cur[2] === c[2])) continue;
      this.set(x, y, colors[Math.floor(this.rng() * colors.length)]);
    }
  }
  blob(cx, cy, r, c) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r * r + this.rng() * 1.5 - 0.5) this.set(x, y, c);
    }
  }
  toCanvas() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = TILE;
    const ctx = cv.getContext('2d');
    const img = new ImageData(this.d, TILE, TILE);
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}

const C = (r, g, b, a = 255) => [r, g, b, a];

// Genbrugelig støj-tekstur til de mange nye sten- og byggevarianter.
const noiseTile = (base, colors, amount = 0.08, count = 24) => (p) => {
  p.fill(C(...base));
  p.vary(amount);
  p.speckle(null, count, colors.map(c => C(...c)));
};

// ---- Definition af hver tile ----
const PAINTERS = {
  // ---- Mob-teksturer ----
  creeper: (p) => { p.fill(C(96, 168, 96)); p.vary(0.10); p.speckle(null, 70, [C(64, 128, 64), C(128, 196, 128), C(48, 104, 48)]); },
  creeper_face: (p) => {
    p.fill(C(96, 168, 96)); p.vary(0.10); p.speckle(null, 40, [C(64, 128, 64), C(128, 196, 128)]);
    p.rect(2, 4, 5, 6, C(16, 24, 16)); p.rect(10, 4, 13, 6, C(16, 24, 16));
    p.rect(6, 7, 9, 9, C(16, 24, 16)); p.rect(7, 9, 8, 12, C(16, 24, 16));
    p.rect(4, 10, 5, 12, C(16, 24, 16)); p.rect(10, 10, 11, 12, C(16, 24, 16));
  },
  spider: (p) => { p.fill(C(72, 56, 48)); p.vary(0.08); p.rect(0, 3, 15, 4, C(52, 40, 34)); p.rect(0, 9, 15, 10, C(52, 40, 34)); p.speckle(null, 20, [C(90, 70, 60)]); },
  spider_face: (p) => {
    p.fill(C(72, 56, 48)); p.vary(0.08);
    p.rect(3, 5, 4, 6, C(220, 40, 40)); p.rect(6, 5, 7, 6, C(220, 40, 40));
    p.rect(9, 5, 10, 6, C(220, 40, 40)); p.rect(12, 5, 13, 6, C(220, 40, 40));
    p.rect(6, 10, 9, 11, C(40, 30, 26));
  },
  wolf: (p) => { p.fill(C(140, 140, 148)); p.vary(0.08); p.speckle(null, 30, [C(110, 110, 118), C(170, 170, 178)]); p.rect(0, 0, 15, 2, C(100, 100, 108)); },
  wolf_face: (p) => {
    p.fill(C(140, 140, 148)); p.vary(0.08);
    p.rect(5, 6, 10, 11, C(190, 190, 198));
    p.rect(7, 9, 8, 10, C(40, 40, 44));
    p.rect(3, 4, 4, 5, C(240, 220, 90)); p.rect(11, 4, 12, 5, C(240, 220, 90));
    p.rect(2, 0, 4, 3, C(110, 110, 118)); p.rect(11, 0, 13, 3, C(110, 110, 118));
  },
  rabbit: (p) => { p.fill(C(168, 132, 96)); p.vary(0.08); p.speckle(null, 25, [C(140, 108, 76), C(196, 160, 120)]); },
  rabbit_face: (p) => {
    p.fill(C(168, 132, 96)); p.vary(0.08);
    p.rect(4, 5, 5, 6, C(30, 24, 20)); p.rect(10, 5, 11, 6, C(30, 24, 20));
    p.rect(7, 8, 8, 9, C(220, 150, 150));
    p.rect(6, 1, 7, 3, C(220, 150, 150)); p.rect(8, 1, 9, 3, C(220, 150, 150));
  },
  bat: (p) => { p.fill(C(72, 56, 88)); p.vary(0.08); p.speckle(null, 20, [C(52, 40, 64), C(96, 76, 112)]); },
  slime: (p) => {
    p.fill(C(110, 200, 110)); p.vary(0.08);
    p.blob(5, 5, 2.5, C(150, 230, 150)); p.blob(11, 10, 2, C(150, 230, 150));
    p.speckle(null, 15, [C(90, 170, 90)]);
  },
  slime_face: (p) => {
    p.fill(C(110, 200, 110)); p.vary(0.08);
    p.rect(3, 5, 5, 7, C(30, 60, 30)); p.rect(10, 5, 12, 7, C(30, 60, 30));
    p.rect(5, 10, 10, 11, C(30, 60, 30));
  },
  skeleton: (p) => {
    p.fill(C(190, 190, 190)); p.vary(0.05);
    for (let y = 3; y < 14; y += 3) p.rect(2, y, 13, y, C(140, 140, 140));
    p.rect(7, 0, 8, 15, C(160, 160, 160));
  },
  skeleton_face: (p) => {
    p.fill(C(200, 200, 200)); p.vary(0.05);
    p.rect(3, 4, 5, 7, C(40, 40, 40)); p.rect(10, 4, 12, 7, C(40, 40, 40));
    p.rect(7, 8, 8, 9, C(120, 120, 120));
    for (let x = 4; x < 12; x += 2) p.rect(x, 11, x, 13, C(120, 120, 120));
  },
  // ---- Nether-mobs ----
  blaze: (p) => {
    p.fill(C(230, 160, 40)); p.vary(0.1);
    p.speckle(null, 30, [C(255, 220, 90), C(200, 120, 30)]);
    for (let y = 2; y < 14; y += 4) p.rect(0, y, 15, y, C(255, 230, 120));
  },
  blaze_face: (p) => {
    p.fill(C(240, 180, 50)); p.vary(0.08);
    p.rect(3, 5, 5, 7, C(60, 30, 10)); p.rect(10, 5, 12, 7, C(60, 30, 10));
    p.rect(4, 6, 4, 6, C(255, 240, 150)); p.rect(11, 6, 11, 6, C(255, 240, 150));
    p.rect(6, 10, 9, 12, C(60, 30, 10));
  },
  ghast: (p) => {
    p.fill(C(235, 235, 235)); p.vary(0.05);
    p.speckle(null, 20, [C(210, 210, 210), C(250, 250, 250)]);
    p.blob(4, 4, 2, C(200, 200, 200)); p.blob(11, 11, 2, C(200, 200, 200));
  },
  ghast_face: (p) => {
    p.fill(C(235, 235, 235)); p.vary(0.05);
    p.rect(3, 4, 6, 7, C(40, 40, 40)); p.rect(9, 4, 12, 7, C(40, 40, 40));
    p.rect(4, 5, 5, 6, C(240, 120, 120)); p.rect(10, 5, 11, 6, C(240, 120, 120));
    p.rect(5, 10, 10, 13, C(60, 40, 40)); p.rect(6, 11, 9, 12, C(20, 20, 20));
  },
  zpiglin: (p) => {
    p.fill(C(220, 140, 140)); p.vary(0.07);
    p.speckle(null, 20, [C(190, 110, 110), C(240, 170, 170)]);
    p.rect(0, 12, 15, 15, C(90, 60, 110));
  },
  zpiglin_face: (p) => {
    p.fill(C(220, 140, 140)); p.vary(0.07);
    p.rect(3, 4, 5, 6, C(30, 20, 20)); p.rect(10, 4, 12, 6, C(30, 20, 20));
    p.rect(4, 5, 4, 5, C(240, 80, 80)); p.rect(11, 5, 11, 5, C(240, 80, 80));
  },
  zpiglin_snout: (p) => {
    p.fill(C(230, 150, 150)); p.vary(0.05);
    p.rect(5, 5, 6, 10, C(150, 80, 80)); p.rect(9, 5, 10, 10, C(150, 80, 80));
  },
  // ---- Ender-drage ----
  dragon_body: (p) => {
    p.fill(C(24, 20, 28)); p.vary(0.08);
    p.speckle(null, 25, [C(40, 32, 48), C(14, 12, 18)]);
    for (let y = 3; y < 14; y += 5) p.rect(0, y, 15, y, C(58, 40, 72));
  },
  dragon_head: (p) => {
    p.fill(C(28, 22, 32)); p.vary(0.06);
    p.rect(2, 4, 5, 7, C(180, 60, 200)); p.rect(10, 4, 13, 7, C(180, 60, 200));
    p.rect(3, 5, 4, 6, C(240, 160, 255)); p.rect(11, 5, 12, 6, C(240, 160, 255));
    p.rect(5, 11, 10, 13, C(10, 8, 12));
    for (let x = 6; x < 10; x += 2) p.rect(x, 11, x, 12, C(220, 220, 230));
  },
  dragon_wing: (p) => {
    p.fill(C(36, 30, 42)); p.vary(0.07);
    for (let x = 2; x < 14; x += 4) p.rect(x, 0, x, 15, C(20, 16, 26));
    p.speckle(null, 15, [C(50, 40, 60)]);
  },
  // ---- Nye blok-teksturer (crafting-udvidelse) ----
  repeater_off: (p) => {
    p.fill(C(150, 150, 150)); p.vary(0.06);
    p.rect(0, 0, 15, 1, C(110, 110, 110)); p.rect(0, 14, 15, 15, C(110, 110, 110));
    p.rect(3, 3, 4, 12, C(90, 90, 90)); p.rect(11, 3, 12, 12, C(90, 90, 90));
    p.rect(6, 6, 9, 9, C(60, 60, 60));
    p.rect(7, 2, 8, 4, C(120, 60, 50));
    p.rect(7, 11, 8, 13, C(120, 60, 50));
  },
  repeater_on: (p) => {
    p.fill(C(150, 150, 150)); p.vary(0.06);
    p.rect(0, 0, 15, 1, C(110, 110, 110)); p.rect(0, 14, 15, 15, C(110, 110, 110));
    p.rect(3, 3, 4, 12, C(90, 90, 90)); p.rect(11, 3, 12, 12, C(90, 90, 90));
    p.rect(6, 6, 9, 9, C(200, 40, 40));
    p.rect(7, 2, 8, 4, C(255, 80, 60));
    p.rect(7, 11, 8, 13, C(255, 80, 60));
  },
  // ---- Comparator, observer og pistons ----
  comparator: (p) => {
    p.fill(C(145, 145, 145)); p.vary(0.05);
    p.rect(0, 0, 15, 1, C(95, 95, 95)); p.rect(0, 14, 15, 15, C(95, 95, 95));
    p.rect(3, 3, 4, 12, C(80, 80, 80)); p.rect(11, 3, 12, 12, C(80, 80, 80));
    p.rect(6, 6, 9, 9, C(190, 45, 40)); p.rect(7, 2, 8, 4, C(240, 80, 55));
  },
  comparator_sub: (p) => {
    p.fill(C(145, 145, 145)); p.vary(0.05);
    p.rect(0, 0, 15, 1, C(95, 95, 95)); p.rect(0, 14, 15, 15, C(95, 95, 95));
    p.rect(3, 3, 4, 12, C(80, 80, 80)); p.rect(11, 3, 12, 12, C(80, 80, 80));
    p.rect(6, 6, 9, 9, C(90, 90, 90)); p.rect(7, 2, 8, 4, C(240, 80, 55));
    p.rect(2, 7, 5, 8, C(230, 230, 230)); p.rect(10, 7, 13, 8, C(230, 230, 230));
  },
  observer: (p) => {
    p.fill(C(125, 125, 130)); p.vary(0.06);
    p.rect(2, 2, 13, 13, C(70, 70, 76)); p.rect(4, 4, 11, 11, C(35, 35, 40));
    p.rect(6, 6, 9, 9, C(160, 45, 40)); p.rect(7, 7, 8, 8, C(230, 80, 55));
  },
  observer_on: (p) => {
    p.fill(C(125, 125, 130)); p.vary(0.06);
    p.rect(2, 2, 13, 13, C(70, 70, 76)); p.rect(4, 4, 11, 11, C(35, 35, 40));
    p.rect(6, 6, 9, 9, C(255, 70, 45)); p.rect(7, 7, 8, 8, C(255, 220, 130));
  },
  observer_side: (p) => {
    p.fill(C(115, 115, 122)); p.vary(0.05);
    p.rect(0, 0, 15, 2, C(75, 75, 82)); p.rect(0, 13, 15, 15, C(75, 75, 82));
    p.rect(3, 5, 12, 10, C(90, 90, 98)); p.rect(6, 7, 9, 8, C(180, 45, 40));
  },
  piston_top: (p) => {
    p.fill(C(145, 125, 85)); p.vary(0.06);
    p.rect(0, 0, 15, 2, C(95, 80, 55)); p.rect(0, 13, 15, 15, C(95, 80, 55));
    p.rect(3, 3, 12, 12, C(170, 150, 105)); p.rect(6, 6, 9, 9, C(110, 95, 65));
  },
  piston_sticky_top: (p) => {
    p.fill(C(145, 125, 85)); p.vary(0.06);
    p.rect(0, 0, 15, 2, C(95, 80, 55)); p.rect(0, 13, 15, 15, C(95, 80, 55));
    p.rect(3, 3, 12, 12, C(170, 150, 105)); p.rect(5, 5, 10, 10, C(90, 180, 70));
    p.rect(7, 7, 8, 8, C(180, 240, 130));
  },
  piston_side: (p) => {
    p.fill(C(130, 112, 78)); p.vary(0.06);
    p.rect(0, 0, 15, 2, C(85, 72, 50)); p.rect(0, 13, 15, 15, C(85, 72, 50));
    p.rect(2, 4, 13, 11, C(155, 135, 95)); p.rect(4, 6, 11, 9, C(105, 90, 62));
  },
  piston_bottom: (p) => {
    p.fill(C(105, 105, 110)); p.vary(0.05);
    p.rect(0, 0, 15, 1, C(65, 65, 70)); p.rect(0, 14, 15, 15, C(65, 65, 70));
    p.rect(3, 3, 12, 12, C(130, 130, 135));
  },
  piston_head: (p) => {
    p.fill(C(155, 135, 95)); p.vary(0.05);
    p.rect(0, 0, 15, 2, C(95, 80, 55)); p.rect(0, 13, 15, 15, C(95, 80, 55));
    p.rect(3, 3, 12, 12, C(185, 160, 110)); p.rect(6, 6, 9, 9, C(115, 95, 65));
  },
  // ---- Stronghold og End-krystaller ----
  end_frame: (p) => {
    p.fill(C(110, 125, 110)); p.vary(0.06);
    p.rect(0, 0, 15, 2, C(65, 80, 65)); p.rect(0, 13, 15, 15, C(65, 80, 65));
    p.rect(3, 3, 12, 12, C(135, 155, 125)); p.rect(6, 6, 9, 9, C(45, 60, 45));
  },
  end_frame_filled: (p) => {
    p.fill(C(110, 125, 110)); p.vary(0.06);
    p.rect(0, 0, 15, 2, C(65, 80, 65)); p.rect(0, 13, 15, 15, C(65, 80, 65));
    p.rect(3, 3, 12, 12, C(135, 155, 125)); p.rect(5, 5, 10, 10, C(70, 180, 125));
    p.rect(7, 7, 8, 8, C(190, 255, 190));
  },
  end_frame_side: (p) => {
    p.fill(C(95, 110, 95)); p.vary(0.05);
    p.rect(0, 0, 15, 2, C(55, 70, 55)); p.rect(0, 13, 15, 15, C(55, 70, 55));
    p.rect(2, 4, 13, 11, C(120, 145, 115));
  },
  end_crystal: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(7, 0, 8, 15, C(220, 160, 255, 220)); p.rect(5, 3, 10, 12, C(170, 90, 230, 220));
    p.rect(3, 6, 12, 9, C(210, 130, 255, 220)); p.rect(7, 4, 8, 11, C(255, 230, 255, 245));
  },
  crafter_top: (p) => {
    p.fill(C(120, 120, 128)); p.vary(0.05);
    p.rect(0, 0, 15, 1, C(80, 80, 88)); p.rect(0, 14, 15, 15, C(80, 80, 88));
    p.rect(0, 0, 1, 15, C(80, 80, 88)); p.rect(14, 0, 15, 15, C(80, 80, 88));
    for (let y = 3; y < 14; y += 4) for (let x = 3; x < 14; x += 4) p.rect(x, y, x + 2, y + 2, C(90, 90, 98));
    p.rect(6, 6, 9, 9, C(160, 90, 50));
  },
  crafter_side: (p) => {
    p.fill(C(130, 130, 138)); p.vary(0.05);
    p.rect(0, 0, 15, 2, C(90, 90, 98)); p.rect(0, 13, 15, 15, C(90, 90, 98));
    p.rect(2, 5, 13, 10, C(100, 100, 108));
    p.rect(6, 7, 9, 8, C(200, 40, 40));
  },
  hopper_top: (p) => {
    p.fill(C(70, 70, 74)); p.vary(0.05);
    p.rect(2, 2, 13, 13, C(40, 40, 44));
    p.rect(4, 4, 11, 11, C(20, 20, 24));
    p.rect(0, 0, 15, 1, C(100, 100, 104)); p.rect(0, 14, 15, 15, C(100, 100, 104));
  },
  hopper_side: (p) => {
    p.fill(C(90, 90, 94)); p.vary(0.05);
    p.rect(0, 0, 15, 3, C(110, 110, 114));
    for (let y = 4; y < 16; y++) { const inset = Math.floor((y - 4) / 3); p.rect(inset, y, 15 - inset, y, C(70, 70, 74)); }
    p.rect(6, 12, 9, 15, C(50, 50, 54));
  },
  chest_top: (p) => {
    p.fill(C(150, 112, 66)); p.vary(0.06);
    p.rect(0, 0, 15, 0, C(96, 70, 40)); p.rect(0, 15, 15, 15, C(96, 70, 40));
    p.rect(0, 0, 0, 15, C(96, 70, 40)); p.rect(15, 0, 15, 15, C(96, 70, 40));
    for (let y = 4; y < 16; y += 4) p.rect(1, y, 14, y, C(120, 88, 50));
  },
  chest_side: (p) => {
    p.fill(C(150, 112, 66)); p.vary(0.06);
    p.rect(0, 0, 15, 0, C(96, 70, 40)); p.rect(0, 15, 15, 15, C(96, 70, 40));
    p.rect(0, 0, 0, 15, C(96, 70, 40)); p.rect(15, 0, 15, 15, C(96, 70, 40));
    p.rect(0, 3, 15, 3, C(96, 70, 40));
    p.rect(6, 5, 9, 10, C(80, 80, 88)); p.rect(7, 6, 8, 9, C(120, 120, 128));
    p.rect(7, 7, 8, 8, C(60, 60, 68));
  },
  ladder: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(2, 0, 3, 15, C(150, 112, 66)); p.rect(12, 0, 13, 15, C(150, 112, 66));
    for (let y = 2; y < 16; y += 4) p.rect(3, y, 12, y + 1, C(164, 128, 84));
  },
  fence: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(6, 0, 9, 15, C(150, 112, 66));
    p.rect(0, 4, 15, 5, C(164, 128, 84));
    p.rect(0, 10, 15, 11, C(164, 128, 84));
  },
  trapdoor: (p) => {
    p.fill(C(164, 128, 84)); p.vary(0.06);
    p.rect(0, 0, 15, 1, C(110, 84, 52)); p.rect(0, 14, 15, 15, C(110, 84, 52));
    p.rect(0, 0, 1, 15, C(110, 84, 52)); p.rect(14, 0, 15, 15, C(110, 84, 52));
    for (let x = 3; x < 15; x += 4) p.rect(x, 2, x, 13, C(130, 100, 62));
    p.rect(11, 7, 12, 8, C(60, 60, 60));
  },
  stone_bricks: (p) => {
    p.fill(C(128, 128, 128)); p.vary(0.08);
    p.rect(0, 0, 15, 1, C(96, 96, 96)); p.rect(0, 7, 15, 8, C(96, 96, 96)); p.rect(0, 15, 15, 15, C(96, 96, 96));
    p.rect(7, 0, 8, 7, C(96, 96, 96)); p.rect(3, 8, 4, 15, C(96, 96, 96)); p.rect(11, 8, 12, 15, C(96, 96, 96));
    p.speckle(null, 20, [C(112, 112, 112), C(144, 144, 144)]);
  },
  bed_top: (p) => {
    p.fill(C(178, 42, 42)); p.vary(0.05);
    p.rect(0, 0, 15, 4, C(240, 240, 240));
    p.rect(0, 4, 15, 4, C(200, 60, 60));
    p.speckle(null, 12, [C(160, 36, 36), C(190, 50, 50)]);
  },
  bed_side: (p) => {
    p.fill(C(164, 128, 84)); p.vary(0.06);
    p.rect(0, 0, 15, 6, C(178, 42, 42));
    p.rect(0, 6, 15, 7, C(140, 34, 34));
    for (let y = 9; y < 16; y += 3) p.rect(0, y, 15, y, C(120, 92, 58));
  },
  grass_top: (p) => { p.fill(C(106, 170, 64)); p.vary(0.16); p.speckle(null, 40, [C(88, 148, 52), C(124, 190, 80), C(96, 160, 58)]); },
  grass_side: (p) => {
    p.fill(C(134, 96, 67)); p.vary(0.14);
    p.speckle(null, 30, [C(118, 84, 58), C(150, 110, 78)]);
    for (let x = 0; x < TILE; x++) {
      const h = 2 + Math.floor(p.rng() * 3);
      for (let y = 0; y < h; y++) p.set(x, y, [106 + Math.floor(p.rng() * 30), 170 + Math.floor(p.rng() * 25), 64, 255]);
    }
  },
  dirt: (p) => { p.fill(C(134, 96, 67)); p.vary(0.15); p.speckle(null, 35, [C(118, 84, 58), C(150, 110, 78), C(102, 72, 50)]); },
  stone: (p) => { p.fill(C(128, 128, 128)); p.vary(0.10); p.speckle(null, 25, [C(112, 112, 112), C(144, 144, 144)]); },
  cobblestone: (p) => {
    p.fill(C(110, 110, 110)); p.vary(0.08);
    const stones = [[3, 3, 3], [10, 2, 2.5], [2, 10, 2.5], [9, 9, 3], [13, 13, 2], [6, 6, 2]];
    for (const [x, y, r] of stones) p.blob(x, y, r, C(150 + Math.floor(p.rng() * 20), 150 + Math.floor(p.rng() * 20), 150 + Math.floor(p.rng() * 20)));
    p.vary(0.08);
  },
  sand: (p) => { p.fill(C(220, 208, 160)); p.vary(0.07); p.speckle(null, 20, [C(208, 196, 148), C(232, 220, 172)]); },
  log_side: (p) => {
    p.fill(C(102, 76, 48)); p.vary(0.08);
    for (let x = 0; x < TILE; x += 3 + Math.floor(p.rng() * 3)) {
      const w = 1 + Math.floor(p.rng() * 2);
      for (let y = 0; y < TILE; y++) if (p.rng() < 0.8) for (let k = 0; k < w; k++) p.set(x + k, y, C(84, 62, 38));
    }
    p.speckle(null, 15, [C(120, 92, 60)]);
  },
  log_top: (p) => {
    p.fill(C(156, 128, 88)); p.vary(0.06);
    for (let r = 6; r > 0; r -= 2) {
      for (let a = 0; a < 64; a++) {
        const ang = a / 64 * Math.PI * 2;
        p.set(Math.round(8 + Math.cos(ang) * r), Math.round(8 + Math.sin(ang) * r), C(110, 84, 52));
      }
    }
    p.rect(7, 7, 8, 8, C(102, 76, 48));
  },
  leaves: (p) => {
    p.fill(C(0, 0, 0, 0));
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      if (p.rng() < 0.82) {
        const g = 120 + Math.floor(p.rng() * 70);
        p.set(x, y, C(30 + Math.floor(p.rng() * 30), g, 30 + Math.floor(p.rng() * 20), 255));
      }
    }
  },
  water: (p) => {
    p.fill(C(42, 86, 200, 255)); p.vary(0.06);
    for (let y = 2; y < TILE; y += 5) for (let x = 0; x < TILE; x++) {
      if (p.rng() < 0.5) p.set(x, y + Math.floor(p.rng() * 2), C(70, 120, 225));
    }
  },
  planks: (p) => {
    p.fill(C(164, 128, 84)); p.vary(0.07);
    for (let y = 0; y < TILE; y += 4) { p.rect(0, y, 15, y, C(120, 92, 58)); }
    p.rect(4, 0, 4, 3, C(120, 92, 58)); p.rect(11, 4, 11, 7, C(120, 92, 58));
    p.rect(7, 8, 7, 11, C(120, 92, 58)); p.rect(2, 12, 2, 15, C(120, 92, 58));
    p.speckle(null, 12, [C(146, 112, 72)]);
  },
  coal_ore: (p) => { PAINTERS.stone(p); p.speckle(null, 0, []); oreBlobs(p, C(32, 32, 32), 5); },
  iron_ore: (p) => { PAINTERS.stone(p); oreBlobs(p, C(216, 175, 147), 5); },
  gold_ore: (p) => { PAINTERS.stone(p); oreBlobs(p, C(250, 210, 60), 4); },
  diamond_ore: (p) => { PAINTERS.stone(p); oreBlobs(p, C(90, 230, 220), 4); },
  bedrock: (p) => {
    p.fill(C(60, 60, 64)); p.vary(0.2);
    p.speckle(null, 60, [C(30, 30, 34), C(90, 90, 96), C(44, 44, 48), C(110, 110, 116)]);
  },
  snow: (p) => { p.fill(C(240, 246, 250)); p.vary(0.04); p.speckle(null, 15, [C(226, 236, 244)]); },
  snow_side: (p) => {
    p.fill(C(134, 96, 67)); p.vary(0.12);
    for (let x = 0; x < TILE; x++) {
      const h = 3 + Math.floor(p.rng() * 3);
      for (let y = 0; y < h; y++) p.set(x, y, [240 + Math.floor(p.rng() * 15), 246, 250, 255]);
    }
  },
  ice: (p) => {
    p.fill(C(160, 190, 255, 150)); p.vary(0.04);
    p.rect(1, 3, 11, 3, C(205, 225, 255, 170)); p.rect(5, 9, 14, 10, C(125, 160, 235, 160));
    p.rect(2, 12, 3, 14, C(225, 240, 255, 180)); p.speckle(null, 10, [C(190, 215, 255, 150)]);
  },
  frosted_ice: (p) => {
    p.fill(C(155, 185, 245, 165)); p.vary(0.05);
    p.rect(2, 2, 4, 5, C(215, 235, 255, 190)); p.rect(10, 7, 13, 11, C(195, 225, 255, 185));
    p.rect(5, 12, 7, 14, C(125, 165, 230, 175)); p.speckle(null, 22, [C(225, 240, 255, 180), C(135, 175, 235, 170)]);
  },
  packed_ice: (p) => {
    p.fill(C(145, 175, 235)); p.vary(0.06);
    p.rect(0, 2, 15, 3, C(175, 200, 245)); p.rect(3, 7, 12, 8, C(115, 150, 215));
    p.rect(7, 0, 8, 6, C(190, 215, 250)); p.speckle(null, 18, [C(160, 190, 240), C(125, 160, 220)]);
  },
  blue_ice: (p) => {
    p.fill(C(105, 155, 225)); p.vary(0.07);
    p.rect(1, 1, 13, 3, C(145, 190, 245)); p.rect(4, 6, 15, 7, C(75, 125, 205));
    p.rect(0, 11, 9, 12, C(130, 175, 235)); p.speckle(null, 20, [C(120, 170, 235), C(85, 135, 210)]);
  },
  cactus_side: (p) => {
    p.fill(C(46, 120, 46)); p.vary(0.08);
    p.rect(0, 0, 1, 15, C(30, 90, 30)); p.rect(14, 0, 15, 15, C(30, 90, 30));
    p.rect(6, 0, 7, 15, C(60, 140, 60));
    p.speckle(null, 10, [C(230, 230, 200)]);
  },
  cactus_top: (p) => { p.fill(C(60, 140, 60)); p.vary(0.08); p.blob(8, 8, 4, C(46, 120, 46)); },
  glass: (p) => {
    p.fill(C(200, 230, 240, 30));
    p.rect(0, 0, 15, 0, C(220, 240, 250, 200)); p.rect(0, 15, 15, 15, C(220, 240, 250, 200));
    p.rect(0, 0, 0, 15, C(220, 240, 250, 200)); p.rect(15, 0, 15, 15, C(220, 240, 250, 200));
    p.set(3, 3, C(255, 255, 255, 160)); p.set(4, 3, C(255, 255, 255, 160)); p.set(3, 4, C(255, 255, 255, 160));
  },
  bricks: (p) => {
    p.fill(C(150, 80, 66)); p.vary(0.08);
    const mortar = C(188, 178, 168);
    p.rect(0, 0, 15, 1, mortar); p.rect(0, 7, 15, 8, mortar); p.rect(0, 15, 15, 15, mortar);
    p.rect(7, 0, 8, 1, mortar); p.rect(3, 8, 4, 8, mortar); p.rect(11, 8, 12, 8, mortar);
    p.rect(7, 9, 8, 15, mortar); p.rect(0, 9, 1, 15, mortar); p.rect(15, 9, 15, 15, mortar);
    p.speckle(null, 15, [C(132, 68, 56), C(166, 92, 76)]);
  },
  sandstone_side: (p) => {
    p.fill(C(216, 202, 148)); p.vary(0.05);
    p.rect(0, 0, 15, 2, C(196, 182, 132)); p.rect(0, 13, 15, 15, C(196, 182, 132));
    p.rect(0, 6, 15, 7, C(202, 188, 138));
  },
  sandstone_top: (p) => { p.fill(C(220, 208, 160)); p.vary(0.06); p.speckle(null, 15, [C(208, 196, 148)]); },
  gravel: (p) => {
    p.fill(C(130, 122, 116)); p.vary(0.1);
    p.speckle(null, 45, [C(100, 94, 90), C(156, 148, 140), C(84, 80, 78), C(170, 162, 154)]);
  },
  glowstone: (p) => {
    p.fill(C(240, 200, 110)); p.vary(0.1);
    p.speckle(null, 40, [C(255, 230, 150), C(214, 160, 70), C(255, 240, 190)]);
    p.blob(4, 4, 2, C(255, 240, 180)); p.blob(11, 10, 2.5, C(255, 236, 160));
  },
  splash_potion: (p) => {
    p.fill(C(91, 48, 130)); p.vary(0.08);
    p.speckle(null, 28, [C(216, 90, 255), C(125, 240, 160), C(240, 180, 255)]);
    p.rect(2, 2, 13, 3, C(220, 210, 235)); p.rect(2, 12, 13, 13, C(160, 130, 190));
  },
  xp_orb: (p) => {
    p.fill(C(110, 220, 80)); p.vary(0.08);
    p.speckle(null, 30, [C(220, 255, 100), C(80, 180, 60), C(255, 240, 130)]);
    p.blob(7, 7, 3, C(230, 255, 140));
  },
  ancient_debris: (p) => {
    p.fill(C(74, 60, 52)); p.vary(0.12);
    p.speckle(null, 24, [C(45, 38, 35), C(110, 91, 76), C(85, 70, 62)]);
    p.rect(1, 3, 14, 3, C(125, 105, 88)); p.rect(4, 10, 11, 3, C(105, 85, 70));
  },
  netherite_block: (p) => {
    p.fill(C(65, 52, 62)); p.vary(0.08);
    p.speckle(null, 22, [C(42, 34, 43), C(95, 78, 90), C(120, 105, 115)]);
    p.rect(0, 0, 16, 2, C(115, 98, 110)); p.rect(0, 14, 16, 2, C(40, 32, 40));
  },
  smithing_table_top: (p) => {
    PAINTERS.planks(p); p.rect(2, 2, 12, 3, C(65, 52, 62));
    p.rect(4, 7, 8, 2, C(130, 120, 115)); p.rect(7, 6, 2, 7, C(75, 65, 70));
  },
  smithing_table_side: (p) => {
    PAINTERS.planks(p); p.rect(1, 2, 3, 12, C(65, 52, 62)); p.rect(12, 2, 3, 12, C(65, 52, 62));
    p.rect(5, 4, 2, 8, C(160, 155, 150)); p.rect(9, 3, 2, 9, C(120, 115, 110));
  },
  // Crack-stadier til at vise ødelæggelses-fremskridt (gennemsigtig baggrund)
  crack0: (p) => crackStage(p, 0.25),
  crack1: (p) => crackStage(p, 0.5),
  crack2: (p) => crackStage(p, 0.75),
  crack3: (p) => crackStage(p, 1.0),

  // ---- Mob-teksturer ----
  pig: (p) => { p.fill(C(238, 155, 155)); p.vary(0.07); p.speckle(null, 25, [C(222, 138, 138), C(248, 172, 172)]); },
  wool: (p) => {
    p.fill(C(232, 232, 226)); p.vary(0.05);
    for (let i = 0; i < 7; i++) p.blob(Math.floor(p.rng() * 16), Math.floor(p.rng() * 16), 2 + p.rng() * 2, C(212, 212, 205));
    p.vary(0.04);
  },
  cow: (p) => {
    p.fill(C(105, 72, 48)); p.vary(0.08);
    p.blob(4, 4, 3, C(235, 235, 235)); p.blob(11, 10, 3.5, C(235, 235, 235)); p.blob(6, 13, 2, C(228, 228, 228));
  },
  chicken: (p) => { p.fill(C(248, 248, 248)); p.vary(0.03); p.speckle(null, 10, [C(236, 236, 236)]); },
  beak: (p) => { p.fill(C(240, 162, 40)); p.vary(0.08); },
  zombie_skin: (p) => { p.fill(C(74, 140, 96)); p.vary(0.1); p.speckle(null, 25, [C(60, 120, 84), C(88, 155, 110), C(52, 105, 76)]); },
  zombie_shirt: (p) => {
    p.fill(C(46, 150, 150)); p.vary(0.1);
    p.speckle(null, 20, [C(30, 110, 110), C(60, 170, 170)]);
    p.rect(3, 12, 6, 14, C(74, 140, 96)); // revet hul
  },
  zombie_pants: (p) => { p.fill(C(60, 60, 110)); p.vary(0.08); p.speckle(null, 15, [C(48, 48, 92)]); },
  zombie_face: (p) => {
    PAINTERS.zombie_skin(p);
    p.rect(3, 5, 5, 7, C(20, 40, 30));   // øjne
    p.rect(10, 5, 12, 7, C(20, 40, 30));
    p.rect(4, 11, 11, 12, C(30, 60, 45)); // mund
  },

  // ---- Crafting & redstone & dimensioner ----
  crafting_table_top: (p) => {
    PAINTERS.planks(p);
    p.rect(0, 0, 15, 1, C(90, 66, 40)); p.rect(0, 14, 15, 15, C(90, 66, 40));
    p.rect(0, 0, 1, 15, C(90, 66, 40)); p.rect(14, 0, 15, 15, C(90, 66, 40));
    p.rect(5, 2, 6, 13, C(110, 82, 50)); p.rect(9, 2, 10, 13, C(110, 82, 50));
    p.rect(2, 5, 13, 6, C(110, 82, 50)); p.rect(2, 9, 13, 10, C(110, 82, 50));
    p.rect(3, 3, 4, 4, C(160, 160, 160)); p.rect(11, 11, 12, 12, C(200, 60, 60));
  },
  crafting_table_side: (p) => {
    PAINTERS.planks(p);
    p.rect(0, 0, 15, 2, C(90, 66, 40));
    p.rect(2, 5, 13, 6, C(120, 120, 120)); // sav
    p.rect(3, 7, 4, 12, C(140, 100, 60));
    p.rect(9, 4, 10, 11, C(140, 100, 60)); p.rect(8, 3, 11, 4, C(170, 170, 170));
  },
  furnace_top: (p) => {
    PAINTERS.stone(p);
    p.rect(0, 0, 15, 0, C(96, 96, 96)); p.rect(0, 15, 15, 15, C(96, 96, 96));
    p.rect(0, 0, 0, 15, C(96, 96, 96)); p.rect(15, 0, 15, 15, C(96, 96, 96));
    p.speckle(null, 10, [C(110, 110, 110), C(140, 140, 140)]);
  },
  furnace_side: (p) => {
    PAINTERS.stone(p);
    p.rect(2, 2, 13, 13, C(88, 88, 88));       // ramme
    p.rect(3, 3, 12, 12, C(60, 60, 60));
    p.rect(4, 8, 11, 12, C(30, 30, 30));       // åbning (mørk)
    p.rect(4, 4, 11, 6, C(120, 120, 120));     // "hylde" over åbningen
    p.speckle(null, 8, [C(100, 100, 100)]);
  },
  furnace_lit: (p) => {
    PAINTERS.stone(p);
    p.rect(2, 2, 13, 13, C(88, 88, 88));
    p.rect(3, 3, 12, 12, C(60, 60, 60));
    p.rect(4, 8, 11, 12, C(40, 20, 10));       // åbning
    // ild
    p.rect(5, 10, 10, 12, C(255, 120, 20));
    p.rect(6, 9, 9, 11, C(255, 180, 40));
    p.rect(7, 10, 8, 12, C(255, 230, 120));
    p.rect(4, 4, 11, 6, C(120, 120, 120));
    p.set(5, 9, C(255, 160, 40)); p.set(10, 9, C(255, 160, 40));
  },
  door_closed: (p) => {
    p.fill(C(150, 112, 70)); p.vary(0.06);      // dørplade (fuldt dækkende)
    p.rect(0, 0, 15, 0, C(90, 66, 40)); p.rect(0, 15, 15, 15, C(90, 66, 40));
    p.rect(0, 0, 0, 15, C(90, 66, 40)); p.rect(15, 0, 15, 15, C(90, 66, 40));
    p.rect(3, 2, 12, 6, C(120, 88, 54));       // øverste panel
    p.rect(3, 8, 12, 13, C(120, 88, 54));      // nederste panel
    p.rect(11, 7, 12, 8, C(60, 60, 60));       // håndtag
  },
  door_open: (p) => {
    p.fill(C(0, 0, 0, 0));                     // gennemsigtig åbning
    p.rect(0, 0, 2, 15, C(150, 112, 70));      // dørplade slået til siden
    p.rect(0, 0, 2, 0, C(90, 66, 40));
    p.rect(13, 0, 15, 15, C(110, 82, 50));     // karm
    p.rect(0, 0, 15, 0, C(110, 82, 50));
  },
  magma: (p) => {
    p.fill(C(58, 20, 16)); p.vary(0.12);
    // Orange sprækker
    for (let i = 0; i < 7; i++) {
      const x = Math.floor(p.rng() * 16), y = Math.floor(p.rng() * 16);
      const len = 2 + Math.floor(p.rng() * 4);
      for (let k = 0; k < len; k++) {
        p.set((x + k) % 16, (y + Math.floor(k / 2)) % 16, C(240, 120 + Math.floor(p.rng() * 60), 30));
      }
    }
    p.speckle(null, 10, [C(90, 30, 20), C(40, 14, 12)]);
  },
  magma_face: (p) => {
    PAINTERS.magma(p);
    p.rect(3, 5, 5, 7, C(255, 220, 80));       // øjne
    p.rect(10, 5, 12, 7, C(255, 220, 80));
    p.rect(4, 6, 4, 6, C(60, 20, 10));
    p.rect(11, 6, 11, 6, C(60, 20, 10));
    p.rect(5, 11, 10, 12, C(30, 10, 8));       // mund
  },
  tnt_top: (p) => {
    p.fill(C(170, 40, 30)); p.vary(0.08);
    p.rect(2, 2, 13, 13, C(190, 60, 45));
    p.rect(4, 4, 11, 11, C(150, 35, 26));
    p.speckle(null, 8, [C(150, 30, 24)]);
  },
  tnt_side: (p) => {
    p.fill(C(170, 40, 30)); p.vary(0.08);
    p.rect(0, 5, 15, 10, C(235, 235, 235));    // hvidt bånd
    p.rect(0, 5, 15, 5, C(180, 180, 180));
    p.rect(0, 10, 15, 10, C(180, 180, 180));
    // "TNT"-bogstaver (forenklet)
    p.rect(2, 6, 4, 9, C(40, 40, 40)); p.rect(3, 6, 3, 6, C(40, 40, 40));
    p.rect(6, 6, 9, 6, C(40, 40, 40)); p.rect(7, 7, 8, 9, C(40, 40, 40));
    p.rect(11, 6, 13, 6, C(40, 40, 40)); p.rect(12, 7, 12, 9, C(40, 40, 40));
    p.speckle(null, 6, [C(150, 30, 24)]);
  },
  tnt_lit: (p) => {
    PAINTERS.tnt_side(p);
    p.rect(7, 0, 8, 2, C(60, 60, 60));         // væge
    p.rect(6, 0, 9, 1, C(255, 220, 90));       // gnist
    p.set(7, 0, C(255, 255, 200)); p.set(9, 1, C(255, 160, 40));
  },
  // ---- Spiller-arm (first person) ----
  arm_sleeve: (p) => {
    p.fill(C(0, 148, 148)); p.vary(0.05);       // turkis trøje (Steve-stil)
    p.rect(0, 0, 15, 1, C(0, 115, 115));        // skulder-skygge
    p.rect(0, 14, 15, 15, C(0, 125, 125));      // ærme-kant
    p.speckle(null, 8, [C(0, 130, 130), C(25, 168, 168)]);
  },
  arm_skin: (p) => {
    p.fill(C(199, 143, 110)); p.vary(0.04);     // hudtone
    p.speckle(null, 6, [C(182, 127, 97), C(215, 159, 125)]);
    p.rect(0, 13, 15, 15, C(172, 120, 92));     // skygge ved håndled
  },
  torch: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(7, 6, 8, 15, C(120, 88, 52)); p.rect(7, 6, 7, 15, C(100, 72, 42));
    p.rect(6, 3, 9, 6, C(255, 200, 60)); p.rect(7, 1, 8, 3, C(255, 240, 160));
    p.rect(6, 4, 6, 5, C(255, 150, 40)); p.rect(9, 4, 9, 5, C(255, 150, 40));
  },
  // Opaake varianter til 3D-søjle-rendering (post)
  torch_post: (p) => {
    p.fill(C(130, 96, 58)); p.vary(0.08);
    p.rect(0, 0, 15, 5, C(255, 200, 60));
    p.rect(2, 0, 13, 2, C(255, 240, 160));
    p.rect(0, 5, 15, 6, C(255, 150, 40));
    p.rect(3, 8, 4, 12, C(110, 80, 48)); p.rect(10, 9, 11, 14, C(110, 80, 48));
  },
  redstone_torch_on_post: (p) => {
    p.fill(C(130, 96, 58)); p.vary(0.08);
    p.rect(0, 0, 15, 5, C(230, 40, 40));
    p.rect(2, 0, 13, 2, C(255, 120, 120));
    p.rect(3, 8, 4, 12, C(110, 80, 48));
  },
  redstone_torch_off_post: (p) => {
    p.fill(C(130, 96, 58)); p.vary(0.08);
    p.rect(0, 0, 15, 5, C(90, 60, 60));
    p.rect(2, 0, 13, 2, C(110, 80, 80));
    p.rect(3, 8, 4, 12, C(110, 80, 48));
  },
  redstone_ore: (p) => { PAINTERS.stone(p); oreBlobs(p, C(220, 40, 40), 6); },
  redstone_wire: (p) => { p.fill(C(190, 30, 30)); p.vary(0.15); p.speckle(null, 20, [C(230, 60, 60), C(150, 20, 20)]); },
  redstone_torch_on: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(7, 6, 8, 15, C(120, 88, 52));
    p.rect(6, 3, 9, 6, C(230, 40, 40)); p.rect(7, 1, 8, 3, C(255, 120, 120));
  },
  redstone_torch_off: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(7, 6, 8, 15, C(120, 88, 52));
    p.rect(6, 3, 9, 6, C(90, 60, 60)); p.rect(7, 2, 8, 3, C(110, 80, 80));
  },
  lever_on: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(5, 12, 10, 15, C(120, 120, 120)); p.rect(5, 12, 10, 12, C(90, 90, 90));
    p.rect(7, 5, 8, 12, C(140, 100, 60)); p.rect(6, 3, 9, 5, C(200, 60, 60));
  },
  lever_off: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(5, 12, 10, 15, C(120, 120, 120)); p.rect(5, 12, 10, 12, C(90, 90, 90));
    p.rect(7, 5, 8, 12, C(140, 100, 60)); p.rect(6, 3, 9, 5, C(160, 160, 160));
  },
  button: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(5, 9, 10, 13, C(140, 140, 140)); p.rect(5, 9, 10, 9, C(170, 170, 170));
    p.rect(6, 13, 9, 14, C(100, 100, 100));
  },
  button_pressed: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(5, 11, 10, 13, C(110, 110, 110)); p.rect(5, 11, 10, 11, C(140, 140, 140));
  },
  lamp_off: (p) => {
    p.fill(C(90, 66, 40)); p.vary(0.08);
    for (let i = 0; i < 4; i++) p.blob(3 + (i % 2) * 9, 3 + Math.floor(i / 2) * 9, 2.5, C(120, 90, 55));
    p.rect(0, 0, 15, 1, C(60, 44, 26)); p.rect(0, 14, 15, 15, C(60, 44, 26));
    p.rect(0, 0, 1, 15, C(60, 44, 26)); p.rect(14, 0, 15, 15, C(60, 44, 26));
  },
  lamp_lit: (p) => {
    p.fill(C(255, 220, 120)); p.vary(0.08);
    for (let i = 0; i < 4; i++) p.blob(3 + (i % 2) * 9, 3 + Math.floor(i / 2) * 9, 2.5, C(255, 240, 170));
    p.rect(0, 0, 15, 1, C(200, 160, 80)); p.rect(0, 14, 15, 15, C(200, 160, 80));
    p.rect(0, 0, 1, 15, C(200, 160, 80)); p.rect(14, 0, 15, 15, C(200, 160, 80));
  },
  redstone_block: (p) => {
    p.fill(C(160, 20, 20)); p.vary(0.1);
    p.speckle(null, 30, [C(200, 40, 40), C(120, 10, 10)]);
    p.rect(0, 0, 15, 1, C(100, 10, 10)); p.rect(0, 14, 15, 15, C(100, 10, 10));
  },
  obsidian: (p) => {
    p.fill(C(20, 14, 34)); p.vary(0.15);
    p.speckle(null, 30, [C(40, 28, 60), C(12, 8, 22), C(60, 40, 90)]);
  },
  portal: (p) => {
    p.fill(C(120, 60, 200, 220)); p.vary(0.12);
    for (let x = 0; x < 16; x += 3) p.rect(x, 0, x, 15, C(160, 100, 230, 230));
    p.speckle(null, 25, [C(200, 150, 255, 240), C(90, 40, 160, 220)]);
  },
  end_portal: (p) => {
    p.fill(C(10, 30, 30, 230)); p.vary(0.1);
    p.speckle(null, 22, [C(120, 255, 240, 255), C(60, 180, 170, 240), C(200, 255, 250, 255)]);
  },
  netherrack: (p) => {
    p.fill(C(96, 32, 32)); p.vary(0.12);
    p.speckle(null, 30, [C(70, 22, 22), C(120, 44, 44), C(50, 16, 16)]);
    p.rect(3, 5, 7, 6, C(60, 20, 20)); p.rect(10, 10, 13, 11, C(60, 20, 20));
  },
  soul_sand: (p) => {
    p.fill(C(84, 64, 48)); p.vary(0.1);
    p.speckle(null, 25, [C(70, 52, 40), C(100, 78, 58)]);
    p.speckle(null, 8, [C(120, 200, 220), C(90, 160, 190)]);
  },
  lava: (p) => {
    p.fill(C(224, 90, 20)); p.vary(0.1);
    p.speckle(null, 30, [C(255, 160, 40), C(200, 60, 10)]);
    p.blob(4, 4, 2.5, C(255, 220, 90)); p.blob(11, 10, 3, C(255, 200, 70)); p.blob(7, 13, 2, C(255, 230, 120));
  },
  end_stone: (p) => {
    p.fill(C(222, 222, 160)); p.vary(0.06);
    p.speckle(null, 20, [C(205, 205, 145), C(235, 235, 180)]);
  },
  dragon_egg: (p) => {
    p.fill(C(24, 20, 32)); p.vary(0.1);
    p.speckle(null, 18, [C(60, 200, 120), C(120, 60, 200), C(40, 160, 100)]);
    p.blob(5, 5, 2, C(60, 200, 120)); p.blob(11, 10, 2, C(120, 60, 200));
  },
  enderman_body: (p) => { p.fill(C(16, 12, 24)); p.vary(0.15); p.speckle(null, 20, [C(30, 22, 44), C(10, 8, 16)]); },
  enderman_eyes: (p) => {
    PAINTERS.enderman_body(p);
    p.rect(3, 6, 5, 8, C(255, 80, 255)); p.rect(10, 6, 12, 8, C(255, 80, 255));
    p.rect(4, 7, 4, 7, C(255, 200, 255)); p.rect(11, 7, 11, 7, C(255, 200, 255));
  },

  // ---- Udvidede natur- og byggeblokke ----
  smooth_stone: noiseTile([158, 158, 158], [[148, 148, 148], [168, 168, 168]], 0.035, 18),
  andesite: noiseTile([136, 136, 136], [[112, 112, 112], [160, 160, 160], [128, 128, 128]], 0.08, 34),
  diorite: noiseTile([188, 188, 188], [[228, 228, 228], [138, 138, 138], [208, 208, 208]], 0.07, 34),
  granite: noiseTile([154, 104, 74], [[112, 72, 52], [190, 136, 98], [132, 88, 64]], 0.09, 34),
  deepslate: noiseTile([72, 76, 82], [[52, 56, 62], [96, 100, 106]], 0.08, 28),
  tuff: noiseTile([108, 128, 112], [[82, 102, 88], [134, 152, 134]], 0.09, 30),
  calcite: noiseTile([224, 224, 216], [[206, 206, 198], [238, 238, 230]], 0.035, 18),
  clay: noiseTile([150, 164, 174], [[126, 142, 154], [174, 186, 194]], 0.07, 26),
  terracotta: (p) => {
    p.fill(C(166, 94, 66)); p.vary(0.06);
    for (let y = 2; y < 16; y += 4) p.rect(0, y, 15, y, C(142, 76, 54));
    p.speckle(null, 16, [C(184, 110, 78), C(128, 66, 48)]);
  },
  concrete: noiseTile([188, 188, 188], [[180, 180, 180], [196, 196, 196]], 0.025, 14),
  quartz_ore: (p) => { PAINTERS.netherrack(p); oreBlobs(p, C(238, 226, 205), 6); },
  quartz_block: (p) => {
    p.fill(C(232, 226, 214)); p.vary(0.025);
    p.rect(0, 4, 15, 4, C(214, 208, 196)); p.rect(0, 11, 15, 11, C(214, 208, 196));
    p.speckle(null, 10, [C(244, 238, 226)]);
  },
  nether_bricks: (p) => {
    p.fill(C(74, 32, 36)); p.vary(0.07);
    for (let y = 0; y < 16; y += 4) {
      p.rect(0, y, 15, y, C(42, 20, 24));
      const offset = (y / 4) % 2 ? 4 : 0;
      for (let x = offset; x < 16; x += 8) p.rect(x, y, x, y + 3, C(42, 20, 24));
    }
    p.speckle(null, 14, [C(102, 46, 50), C(58, 26, 30)]);
  },
  red_nether_bricks: (p) => {
    p.fill(C(112, 40, 42)); p.vary(0.07);
    for (let y = 0; y < 16; y += 4) {
      p.rect(0, y, 15, y, C(64, 22, 26));
      const offset = (y / 4) % 2 ? 4 : 0;
      for (let x = offset; x < 16; x += 8) p.rect(x, y, x, y + 3, C(64, 22, 26));
    }
    p.speckle(null, 14, [C(144, 58, 58), C(86, 30, 34)]);
  },
  purpur_block: (p) => {
    p.fill(C(166, 116, 164)); p.vary(0.06);
    p.rect(0, 3, 15, 3, C(134, 88, 136)); p.rect(0, 12, 15, 12, C(134, 88, 136));
    p.speckle(null, 18, [C(190, 140, 188), C(146, 98, 148)]);
  },
  prismarine: (p) => {
    p.fill(C(92, 174, 154)); p.vary(0.06);
    for (let y = 0; y < 16; y += 5) p.rect(0, y, 15, y, C(54, 126, 112));
    for (let x = 3; x < 16; x += 6) p.rect(x, 0, x, 15, C(66, 142, 126));
    p.speckle(null, 12, [C(130, 204, 180)]);
  },
  sea_lantern: (p) => {
    p.fill(C(40, 92, 88)); p.vary(0.05);
    p.rect(2, 2, 13, 13, C(176, 244, 224));
    p.rect(4, 4, 11, 11, C(224, 255, 240));
    p.rect(0, 0, 15, 1, C(28, 66, 64)); p.rect(0, 14, 15, 15, C(28, 66, 64));
    p.rect(0, 0, 1, 15, C(28, 66, 64)); p.rect(14, 0, 15, 15, C(28, 66, 64));
    p.blob(7, 7, 2, C(255, 255, 248));
  },
  bookshelf_top: (p) => { PAINTERS.planks(p); },
  bookshelf_side: (p) => {
    PAINTERS.planks(p);
    p.rect(0, 2, 15, 3, C(104, 66, 34)); p.rect(0, 12, 15, 13, C(104, 66, 34));
    const colors = [C(170, 62, 52), C(62, 112, 170), C(72, 142, 82), C(190, 154, 62), C(132, 82, 160)];
    for (let i = 0; i < 5; i++) {
      const x = 1 + i * 3;
      p.rect(x, 4, x + 1, 11, colors[i]);
      p.rect(x, 5, x + 1, 5, C(230, 220, 190));
    }
  },
  bone_block_top: (p) => {
    p.fill(C(226, 222, 204)); p.vary(0.04);
    p.speckle(null, 18, [C(198, 194, 176), C(242, 238, 220)]);
    p.blob(5, 5, 2, C(188, 184, 168)); p.blob(11, 11, 2, C(188, 184, 168));
  },
  bone_block_side: (p) => {
    p.fill(C(226, 222, 204)); p.vary(0.04);
    for (let x = 2; x < 16; x += 5) {
      p.rect(x, 0, x + 1, 15, C(198, 194, 176));
      p.rect(x - 1, 3, x + 2, 4, C(242, 238, 220));
      p.rect(x - 1, 11, x + 2, 12, C(242, 238, 220));
    }
  },
  hay_bale_top: (p) => {
    p.fill(C(190, 154, 54)); p.vary(0.06);
    p.rect(2, 2, 13, 13, C(214, 178, 72)); p.rect(5, 5, 10, 10, C(190, 154, 54));
    p.rect(7, 7, 8, 8, C(230, 196, 96));
  },
  hay_bale_side: (p) => {
    p.fill(C(190, 154, 54)); p.vary(0.06);
    for (let y = 1; y < 16; y += 3) p.rect(0, y, 15, y, C(224, 186, 78));
    for (let x = 2; x < 16; x += 5) p.rect(x, 0, x, 15, C(154, 118, 40));
  },
  slime_block: (p) => {
    p.fill(C(80, 180, 100, 190)); p.vary(0.08);
    p.blob(4, 4, 2.5, C(140, 230, 150, 210)); p.blob(11, 10, 2, C(140, 230, 150, 210));
    p.speckle(null, 16, [C(52, 140, 76, 200), C(180, 250, 180, 220)]);
  },
  honey_block: (p) => {
    p.fill(C(230, 164, 40, 195)); p.vary(0.06);
    p.blob(4, 5, 2, C(255, 214, 100, 220)); p.blob(11, 11, 2, C(255, 214, 100, 220));
    p.rect(2, 2, 13, 2, C(255, 230, 140, 220)); p.rect(2, 13, 13, 13, C(190, 120, 24, 220));
  },
  note_block_top: (p) => {
    p.fill(C(104, 66, 36)); p.vary(0.06);
    p.rect(2, 2, 13, 13, C(72, 44, 26)); p.rect(4, 4, 11, 11, C(130, 86, 46));
    p.rect(7, 5, 8, 10, C(240, 220, 160)); p.rect(9, 4, 10, 6, C(240, 220, 160));
  },
  note_block_side: (p) => {
    PAINTERS.planks(p);
    p.rect(2, 2, 13, 13, C(72, 44, 26)); p.rect(4, 4, 11, 11, C(130, 86, 46));
    p.rect(7, 5, 8, 10, C(240, 220, 160)); p.rect(9, 4, 10, 6, C(240, 220, 160));
  },
  magma_block: (p) => {
    p.fill(C(52, 28, 26)); p.vary(0.1);
    p.speckle(null, 24, [C(34, 18, 18), C(78, 38, 30)]);
    p.rect(2, 3, 5, 4, C(240, 100, 28)); p.rect(5, 4, 6, 9, C(255, 144, 40));
    p.rect(6, 9, 11, 10, C(240, 100, 28)); p.rect(10, 10, 12, 14, C(255, 180, 56));
    p.rect(12, 2, 14, 3, C(255, 144, 40));
  },
  bee_nest_top: (p) => {
    p.fill(C(142, 98, 48)); p.vary(0.08);
    p.blob(8, 8, 6, C(174, 126, 62)); p.blob(8, 8, 3, C(102, 66, 32));
  },
  bee_nest_side: (p) => {
    p.fill(C(142, 98, 48)); p.vary(0.08);
    p.blob(8, 8, 7, C(174, 126, 62));
    for (const [x, y] of [[4, 4], [10, 4], [7, 8], [12, 10], [3, 11]]) {
      p.blob(x, y, 1.4, C(70, 44, 24)); p.blob(x, y, 0.7, C(230, 174, 64));
    }
  },
  bee_nest_empty_top: (p) => {
    PAINTERS.bee_nest_top(p);
    p.blob(8, 8, 3, C(70, 46, 26));
  },
  bee_nest_empty_side: (p) => {
    PAINTERS.bee_nest_side(p);
    for (const [x, y] of [[4, 4], [10, 4], [7, 8], [12, 10], [3, 11]]) p.blob(x, y, 1.2, C(70, 44, 24));
  },
  farmland: (p) => {
    p.fill(C(112, 76, 48)); p.vary(0.12);
    for (let y = 1; y < 16; y += 4) {
      p.rect(0, y, 15, y + 1, C(82, 54, 34));
      p.rect(0, y + 2, 15, y + 2, C(142, 98, 60));
    }
    p.speckle(null, 20, [C(96, 64, 40), C(128, 86, 52)]);
  },
  farmland_wet: (p) => {
    p.fill(C(76, 54, 40)); p.vary(0.10);
    for (let y = 1; y < 16; y += 4) {
      p.rect(0, y, 15, y + 1, C(48, 36, 30));
      p.rect(0, y + 2, 15, y + 2, C(96, 70, 50));
    }
    p.speckle(null, 24, [C(58, 48, 40), C(88, 68, 52), C(50, 60, 64)]);
  },
  brewing_stand_top: (p) => {
    p.fill(C(72, 72, 78)); p.vary(0.05);
    p.rect(0, 0, 15, 1, C(42, 42, 48)); p.rect(0, 14, 15, 15, C(42, 42, 48));
    p.rect(0, 0, 1, 15, C(42, 42, 48)); p.rect(14, 0, 15, 15, C(42, 42, 48));
    p.blob(4, 5, 2, C(80, 120, 220)); p.blob(11, 5, 2, C(220, 80, 120)); p.blob(8, 11, 2, C(240, 180, 60));
  },
  brewing_stand_side: (p) => {
    p.fill(C(92, 92, 100)); p.vary(0.05);
    p.rect(1, 2, 2, 15, C(48, 48, 54)); p.rect(13, 2, 14, 15, C(48, 48, 54));
    p.rect(3, 11, 12, 15, C(58, 58, 64)); p.rect(5, 4, 10, 5, C(36, 36, 42));
    p.rect(6, 5, 9, 8, C(240, 160, 50)); p.rect(7, 4, 8, 5, C(255, 230, 130));
  },
  sugar_cane: (p) => {
    p.fill(C(0, 0, 0, 0));
    for (const x of [3, 8, 12]) {
      p.rect(x, 0, x + 1, 15, C(92, 168, 72));
      for (let y = 2; y < 16; y += 4) p.rect(x - 1, y, x + 2, y + 1, C(132, 196, 92));
    }
  },
  melon_top: (p) => {
    p.fill(C(86, 154, 62)); p.vary(0.06);
    for (let x = 1; x < 16; x += 4) p.rect(x, 0, x + 1, 15, C(42, 102, 44));
    p.speckle(null, 16, [C(112, 176, 76), C(64, 128, 52)]);
  },
  melon_side: (p) => {
    PAINTERS.melon_top(p);
    p.rect(0, 0, 15, 1, C(52, 112, 46)); p.rect(0, 14, 15, 15, C(52, 112, 46));
  },
  enchanting_table_top: (p) => {
    p.fill(C(38, 28, 48)); p.vary(0.08);
    p.rect(2, 2, 13, 13, C(70, 42, 72)); p.rect(4, 4, 11, 11, C(120, 32, 40));
    p.rect(6, 3, 9, 12, C(220, 54, 64)); p.rect(7, 5, 8, 10, C(255, 130, 140));
    p.rect(3, 6, 4, 9, C(230, 190, 70)); p.rect(11, 6, 12, 9, C(230, 190, 70));
  },
  enchanting_table_side: (p) => {
    p.fill(C(30, 24, 38)); p.vary(0.08);
    p.rect(0, 0, 15, 2, C(62, 40, 64)); p.rect(0, 13, 15, 15, C(18, 14, 24));
    p.rect(3, 4, 12, 11, C(74, 42, 70)); p.rect(6, 5, 9, 10, C(150, 36, 48));
    p.rect(7, 6, 8, 9, C(240, 80, 90));
  },
  anvil_top: (p) => {
    p.fill(C(68, 68, 74)); p.vary(0.06);
    p.rect(1, 2, 14, 8, C(100, 100, 108)); p.rect(3, 9, 12, 13, C(54, 54, 60));
    p.rect(2, 3, 13, 4, C(140, 140, 148)); p.rect(6, 10, 9, 15, C(42, 42, 48));
  },
  anvil_side: (p) => {
    p.fill(C(0, 0, 0, 0));
    p.rect(1, 2, 14, 6, C(92, 92, 100)); p.rect(3, 7, 12, 10, C(64, 64, 70));
    p.rect(6, 11, 9, 15, C(48, 48, 54)); p.rect(2, 2, 13, 3, C(138, 138, 146));
  },
  lapis_ore: (p) => { PAINTERS.stone(p); oreBlobs(p, C(38, 78, 190), 7); oreBlobs(p, C(70, 120, 240), 3); },
  lapis_block: noiseTile([38, 72, 170], [[50, 90, 205], [28, 54, 135], [75, 120, 230]], 0.08, 32),
  iron_block: noiseTile([190, 190, 190], [[215, 215, 215], [160, 160, 165], [235, 235, 235]], 0.05, 20),
  copper_ore: (p) => {
    PAINTERS.stone(p); oreBlobs(p, C(190, 105, 66), 6); oreBlobs(p, C(230, 145, 95), 3);
  },
  deepslate_copper_ore: (p) => {
    PAINTERS.deepslate(p); oreBlobs(p, C(190, 105, 66), 6); oreBlobs(p, C(230, 145, 95), 3);
  },
  copper_block: noiseTile([184, 104, 66], [[205, 125, 82], [155, 82, 52], [225, 145, 96]], 0.06, 34),
  exposed_copper: (p) => {
    PAINTERS.copper_block(p); p.speckle(null, 20, [C(77, 145, 125), C(96, 155, 132)]);
  },
  weathered_copper: (p) => {
    p.fill(C(91, 145, 120)); p.vary(0.07); p.speckle(null, 24, [C(145, 100, 68), C(70, 125, 105), C(120, 165, 140)]);
  },
  oxidized_copper: noiseTile([70, 145, 135], [[85, 165, 150], [55, 120, 115], [110, 180, 160]], 0.07, 36),
  emerald_ore: (p) => { PAINTERS.stone(p); oreBlobs(p, C(40, 190, 90), 6); oreBlobs(p, C(90, 240, 140), 3); },
  emerald_block: noiseTile([38, 168, 82], [[50, 195, 105], [28, 135, 62], [75, 215, 125]], 0.07, 30),
  nether_wart: (p) => {
    p.fill(C(0, 0, 0, 0));
    for (const [x, y] of [[4, 5], [9, 3], [7, 9], [12, 8]]) {
      p.rect(x, y, x + 2, y + 5, C(142, 44, 62));
      p.rect(x + 1, y - 2, x + 2, y, C(196, 64, 80));
      p.rect(x, y + 5, x + 1, 15, C(82, 38, 52));
    }
  },
};

Object.assign(PAINTERS, {
  villager_body: noiseTile([142, 92, 58], [[112, 70, 44], [168, 112, 70]], 0.07, 24),
  villager_head: noiseTile([190, 146, 108], [[172, 128, 92], [208, 164, 124]], 0.05, 18),
  villager_nose: noiseTile([168, 118, 82], [[142, 96, 66], [190, 138, 96]], 0.05, 14),
  villager_legs: noiseTile([74, 58, 48], [[56, 44, 38], [96, 74, 58]], 0.06, 18),
  villager_face: (p) => {
    PAINTERS.villager_head(p);
    p.rect(3, 5, 5, 7, C(240, 240, 230)); p.rect(10, 5, 12, 7, C(240, 240, 230));
    p.rect(4, 6, 5, 7, C(70, 50, 40)); p.rect(10, 6, 11, 7, C(70, 50, 40));
    p.rect(6, 10, 9, 11, C(130, 82, 58));
  },
  fox: noiseTile([206, 102, 42], [[176, 78, 32], [230, 132, 62]], 0.08, 26),
  fox_tail: (p) => {
    PAINTERS.fox(p); p.rect(0, 10, 15, 15, C(238, 226, 208)); p.speckle(null, 12, [C(206, 102, 42)]);
  },
  fox_face: (p) => {
    PAINTERS.fox(p);
    p.rect(0, 8, 5, 15, C(238, 226, 208)); p.rect(10, 8, 15, 15, C(238, 226, 208));
    p.rect(3, 4, 5, 6, C(35, 28, 24)); p.rect(10, 4, 12, 6, C(35, 28, 24)); p.rect(7, 10, 8, 12, C(40, 28, 24));
  },
  ocelot: (p) => {
    p.fill(C(214, 178, 74)); p.vary(0.07);
    for (const [x, y] of [[2, 3], [7, 2], [12, 4], [4, 9], [10, 10], [13, 13], [1, 13]]) p.blob(x, y, 1.2, C(48, 38, 28));
  },
  ocelot_face: (p) => {
    PAINTERS.ocelot(p);
    p.rect(3, 5, 5, 7, C(40, 32, 24)); p.rect(10, 5, 12, 7, C(40, 32, 24)); p.rect(7, 10, 8, 11, C(90, 54, 44));
  },
  panda_body: noiseTile([232, 232, 226], [[212, 212, 206], [248, 248, 242]], 0.04, 18),
  panda_head: (p) => {
    PAINTERS.panda_body(p);
    p.blob(3, 3, 2.2, C(32, 32, 30)); p.blob(12, 3, 2.2, C(32, 32, 30));
    p.blob(4, 7, 2, C(32, 32, 30)); p.blob(11, 7, 2, C(32, 32, 30));
    p.rect(7, 10, 8, 11, C(32, 32, 30));
  },
  panda_leg: noiseTile([38, 38, 36], [[24, 24, 24], [58, 58, 54]], 0.05, 16),
  turtle_shell: (p) => {
    p.fill(C(74, 112, 58)); p.vary(0.08);
    for (const [x, y] of [[4, 4], [11, 4], [7, 10], [13, 12], [1, 12]]) {
      p.blob(x, y, 2.4, C(112, 138, 68)); p.blob(x, y, 1.2, C(74, 92, 48));
    }
  },
  turtle_head: (p) => {
    p.fill(C(100, 138, 70)); p.vary(0.06);
    p.rect(3, 5, 5, 7, C(24, 32, 22)); p.rect(10, 5, 12, 7, C(24, 32, 22)); p.rect(6, 11, 9, 12, C(64, 92, 48));
  },
});

// Crops deler en procedurel painter pr. type/stadium. Geometrien skaleres også
// af cropHeight, mens modne planter får aks, rødder hhv. blomster her i teksturen.
function makeCropPainter(type, stage) {
  return (p) => {
    p.fill(C(0, 0, 0, 0));
    const mature = stage === 7;
    if (type === 'wheat') {
      const xs = stage < 2 ? [5, 10] : stage < 5 ? [3, 7, 11] : [2, 5, 8, 11, 14];
      xs.forEach((x, i) => {
        const top = 1 + (i % 3);
        p.rect(x, top + 3, x + 1, 15, mature ? C(142, 132, 48) : C(64, 142, 48));
        if (stage >= 3) {
          const head = mature ? C(222, 184, 72) : C(110, 174, 62);
          p.rect(x - 1, top, x + 2, top + 4, head);
          p.rect(x - 2, top + 2, x - 1, top + 3, head);
          p.rect(x + 2, top + 4, x + 3, top + 5, head);
          if (mature) p.rect(x, top - 1, x + 1, top, C(240, 208, 110));
        }
      });
    } else if (type === 'carrot') {
      const xs = stage < 2 ? [6, 10] : [3, 6, 9, 12];
      xs.forEach((x, i) => {
        const top = 2 + (i % 2) * 2;
        p.rect(x, top, x + 1, 15, C(48, 132, 44));
        p.rect(x - 2, top + 2, x - 1, top + 5, C(72, 166, 54));
        p.rect(x + 2, top + 4, x + 3, top + 7, C(58, 148, 46));
        if (stage >= 4) p.rect(x - 1, top + 7, x, top + 10, C(86, 180, 62));
      });
      if (stage >= 5) {
        p.rect(5, 13, 11, 15, mature ? C(230, 126, 36) : C(190, 112, 40));
        p.rect(7, 12, 9, 13, C(240, 148, 48));
      }
    } else {
      const xs = stage < 2 ? [5, 11] : [3, 7, 11, 14];
      xs.forEach((x, i) => {
        const top = 3 + (i % 3);
        p.rect(x, top, x + 1, 15, C(54, 126, 44));
        p.blob(x - 1, top + 3, 1 + stage * 0.12, C(66, 154, 52));
        p.blob(x + 2, top + 6, 1 + stage * 0.10, C(82, 170, 60));
        if (stage >= 5 && i % 2 === 0) {
          p.rect(x - 1, top, x + 2, top + 2, mature ? C(240, 226, 140) : C(236, 236, 220));
          p.set(x, top + 1, C(220, 184, 72));
        }
      });
    }
  };
}
for (const type of ['wheat', 'carrot', 'potato'])
  for (let stage = 0; stage < 8; stage++) PAINTERS[`${type}_crop_${stage}`] = makeCropPainter(type, stage);

for (let stage = 0; stage < 4; stage++) PAINTERS[`beetroot_crop_${stage}`] = (p) => {
  p.fill(C(0, 0, 0, 0));
  for (const x of [4, 8, 12]) {
    const top = 13 - stage * 3;
    p.rect(x, top, x + 1, 15, C(54, 132, 46));
    p.blob(x - 1, top + 2, 1 + stage * 0.25, C(72, 158, 54));
    p.blob(x + 2, top + 4, 1 + stage * 0.2, C(86, 172, 62));
    if (stage >= 2) p.rect(x - stage + 1, 13, x + stage - 1, 15, C(166, 48, 82));
  }
};
for (const type of ['melon_stem', 'pumpkin_stem']) for (let stage = 0; stage < 8; stage++) {
  PAINTERS[`${type}_crop_${stage}`] = (p) => {
    p.fill(C(0, 0, 0, 0));
    for (const x of [3, 8, 13]) {
      const top = Math.max(1, 13 - stage * 2);
      p.rect(x, top, x + 1, 15, C(62, 126, 46));
      p.blob(x - 1, top + 3, 1 + stage * 0.12, C(78, 148, 54));
      p.blob(x + 2, top + 5, 1 + stage * 0.1, C(92, 164, 60));
      if (stage === 7) p.rect(x - 1, top - 1, x + 2, top + 1, type === 'melon_stem' ? C(224, 214, 112) : C(230, 132, 42));
    }
  };
}
for (let stage = 0; stage < 3; stage++) PAINTERS[`nether_wart_crop_${stage}`] = (p) => {
  p.fill(C(0, 0, 0, 0));
  const spots = [[4, 5], [9, 3], [7, 9], [12, 8]];
  for (let i = 0; i <= stage; i++) {
    const [x, y] = spots[i];
    p.rect(x, y, x + 1, Math.min(15, y + 4 + stage * 2), C(112, 38, 56));
    p.rect(x - 1, y - 1, x + 2, y + 1, C(184, 58, 76));
  }
};
PAINTERS.pumpkin_top = (p) => {
  p.fill(C(222, 126, 42)); p.vary(0.06);
  for (let x = 1; x < 16; x += 4) p.rect(x, 0, x + 1, 15, C(174, 82, 30));
  p.rect(7, 6, 9, 10, C(104, 112, 44));
};
PAINTERS.pumpkin_side = (p) => {
  PAINTERS.pumpkin_top(p);
  p.rect(0, 0, 15, 1, C(156, 74, 28)); p.rect(0, 14, 15, 15, C(156, 74, 28));
  p.rect(7, 0, 9, 3, C(94, 104, 40));
};

function oreBlobs(p, color, count) {
  for (let i = 0; i < count; i++) {
    const cx = 2 + Math.floor(p.rng() * 12), cy = 2 + Math.floor(p.rng() * 12);
    p.blob(cx, cy, 1.2 + p.rng() * 1.3, color);
  }
}

function crackStage(p, level) {
  p.fill(C(0, 0, 0, 0));
  const n = Math.floor(4 + level * 14);
  for (let i = 0; i < n; i++) {
    let x = Math.floor(p.rng() * TILE), y = Math.floor(p.rng() * TILE);
    const len = 2 + Math.floor(p.rng() * 5);
    for (let k = 0; k < len; k++) {
      p.set(x, y, C(0, 0, 0, 150 + Math.floor(level * 80)));
      x += Math.floor(p.rng() * 3) - 1; y += Math.floor(p.rng() * 3) - 1;
    }
  }
}

const barkPainter = (base, dark, light) => (p) => {
  p.fill(C(...base)); p.vary(0.08);
  for (let x = 0; x < TILE; x += 2 + Math.floor(p.rng() * 3)) {
    const w = 1 + Math.floor(p.rng() * 2);
    p.rect(x, 0, Math.min(TILE - 1, x + w), TILE - 1, C(...dark));
  }
  p.speckle(null, 18, [C(...light)]);
};
const ringPainter = (base, ring, center) => (p) => {
  p.fill(C(...base)); p.vary(0.05);
  for (let r = 6; r > 0; r -= 2) {
    for (let a = 0; a < 64; a++) {
      const angle = a / 64 * Math.PI * 2;
      p.set(Math.round(8 + Math.cos(angle) * r), Math.round(8 + Math.sin(angle) * r), C(...ring));
    }
  }
  p.rect(7, 7, 8, 8, C(...center));
};
const leafPainter = (base, spread) => (p) => {
  p.fill(C(0, 0, 0, 0));
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    if (p.rng() >= 0.84) continue;
    const delta = Math.floor(p.rng() * spread) - Math.floor(spread / 2);
    p.set(x, y, C(
      Math.max(0, base[0] + delta), Math.max(0, base[1] + delta), Math.max(0, base[2] + delta), 255));
  }
};
const terracottaPainter = (base, dark, light) => (p) => {
  p.fill(C(...base)); p.vary(0.06);
  for (let y = 2; y < TILE; y += 4) p.rect(0, y, TILE - 1, y, C(...dark));
  p.speckle(null, 16, [C(...light)]);
};
Object.assign(PAINTERS, {
  podzol_top: noiseTile([102, 72, 40], [[82, 56, 32], [126, 88, 48], [70, 48, 28]], 0.1, 34),
  mycelium_top: noiseTile([112, 100, 126], [[88, 78, 104], [138, 124, 150]], 0.08, 30),
  coarse_dirt: noiseTile([128, 88, 60], [[102, 68, 44], [152, 108, 72], [86, 58, 38]], 0.14, 40),
  orange_terracotta: terracottaPainter([178, 104, 64], [150, 82, 50], [198, 126, 80]),
  red_terracotta: terracottaPainter([142, 62, 46], [116, 46, 36], [166, 82, 60]),
  yellow_terracotta: terracottaPainter([186, 138, 74], [156, 112, 58], [208, 162, 94]),
  mossy_cobble: (p) => {
    PAINTERS.cobblestone(p);
    p.speckle(null, 55, [C(70, 112, 54), C(86, 130, 64), C(54, 92, 44)]);
  },
  podzol_side: (p) => {
    PAINTERS.dirt(p);
    for (let x = 0; x < TILE; x++) {
      const h = 3 + Math.floor(p.rng() * 3);
      p.rect(x, 0, x, h - 1, C(102, 72, 40));
    }
  },
  mycelium_side: (p) => {
    PAINTERS.dirt(p);
    for (let x = 0; x < TILE; x++) {
      const h = 2 + Math.floor(p.rng() * 4);
      p.rect(x, 0, x, h - 1, C(112, 100, 126));
    }
  },
});
for (const [name, base, dark, light, ring, center, leaves, spread] of [
  ['jungle', [92, 64, 38], [64, 42, 26], [126, 88, 52], [154, 116, 74], [92, 64, 38], [34, 120, 44], 42],
  ['spruce', [74, 52, 34], [48, 34, 24], [104, 76, 48], [132, 100, 66], [74, 52, 34], [38, 82, 58], 32],
  ['acacia', [142, 96, 52], [104, 66, 36], [172, 122, 68], [184, 140, 86], [142, 96, 52], [70, 124, 42], 38],
  ['swamp', [86, 70, 48], [58, 48, 34], [116, 96, 64], [142, 116, 78], [86, 70, 48], [54, 90, 62], 30],
]) {
  PAINTERS[`${name}_log_side`] = barkPainter(base, dark, light);
  PAINTERS[`${name}_log_top`] = ringPainter(ring, dark, center);
  PAINTERS[`${name}_leaves`] = leafPainter(leaves, spread);
}

// ---- Byg atlas ----
let _atlas = null;

export function buildAtlas() {
  if (_atlas) return _atlas;
  const names = Object.keys(PAINTERS);
  const rng = makeRNG(1337);
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = ATLAS_SIZE;
  const actx = atlas.getContext('2d');
  actx.imageSmoothingEnabled = false;

  const tileIndex = {};
  const tileCanvases = {};
  names.forEach((name, i) => {
    const p = new P(rng);
    PAINTERS[name](p);
    const cv = p.toCanvas();
    tileCanvases[name] = cv;
    tileIndex[name] = i;
    const tx = (i % ATLAS_COLS) * TILE, ty = Math.floor(i / ATLAS_COLS) * TILE;
    actx.drawImage(cv, tx, ty);
  });

  _atlas = { canvas: atlas, tileIndex, tileCanvases, count: names.length };
  return _atlas;
}

// UV-rektangel for et tile (med lille inset mod bleeding)
export function tileUV(index) {
  const tx = index % ATLAS_COLS, ty = Math.floor(index / ATLAS_COLS);
  const s = 1 / ATLAS_COLS;
  const inset = 0.4 / ATLAS_SIZE;
  return {
    u0: tx * s + inset, v0: ty * s + inset,
    u1: (tx + 1) * s - inset, v1: (ty + 1) * s - inset,
  };
}

// Tegner et isometrisk blok-ikon (til hotbar/inventory) på et canvas
export function drawBlockIcon(canvas, block, atlas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  const t = block.tiles;
  const top = atlas.tileCanvases[t.top] || atlas.tileCanvases['stone'];
  const side = atlas.tileCanvases[t.side] || top;
  const s = W / 48; // designet til 48x48

  const face = (img, m, shade) => {
    ctx.save();
    ctx.transform(m[0] * s, m[1] * s, m[2] * s, m[3] * s, m[4] * s, m[5] * s);
    ctx.drawImage(img, 0, 0);
    if (shade > 0) {
      ctx.fillStyle = `rgba(0,0,0,${shade})`;
      ctx.fillRect(0, 0, TILE, TILE);
    }
    ctx.restore();
  };
  // Top (diamant), venstre, højre — matricer mapper 16x16 tile til parallelogram
  face(top, [22 / 16, 12 / 16, -22 / 16, 12 / 16, 24, 2], 0);
  face(side, [22 / 16, 12 / 16, 0, 20 / 16, 2, 14], 0.18);
  face(side, [22 / 16, -12 / 16, 0, 20 / 16, 24, 26], 0.36);
}
