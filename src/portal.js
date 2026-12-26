// portal.js — detektion af obsidian-portalrammer og aktivering

import { B } from './blocks.js';

// Finder en gyldig portalramme nær den klikkede obsidian-blok.
// Ramme: rektangel af obsidian (indre bredde 2-3, højde 3-4) med luft indeni.
// Returnerer { interior: [[x,y,z],...] } eller null.
export function detectPortalFrame(world, cx, cy, cz) {
  const isObs = (x, y, z) => world.getBlock(x, y, z) === B.OBSIDIAN;
  const isInner = (x, y, z) => {
    const id = world.getBlock(x, y, z);
    return id === 0 || id === B.PORTAL || id === B.END_PORTAL;
  };

  for (const axis of ['x', 'z']) {
    for (let w = 2; w <= 3; w++) {
      for (let h = 3; h <= 4; h++) {
        for (let ox = -3; ox <= 2; ox++) {
          for (let oy = -3; oy <= 1; oy++) {
            for (let oz = -3; oz <= 2; oz++) {
              // Indre min-hjørne
              const ax = cx + ox, ay = cy + oy, az = cz + oz;
              const interior = [];
              let ok = true;
              // Tjek indre celler
              for (let i = 0; i < w && ok; i++) {
                for (let j = 0; j < h && ok; j++) {
                  let x, y, z;
                  if (axis === 'x') { x = ax + i; y = ay + j; z = az; }
                  else { x = ax; y = ay + j; z = az + i; }
                  if (!isInner(x, y, z)) { ok = false; break; }
                  interior.push([x, y, z]);
                }
              }
              if (!ok) continue;
              // Tjek ramme (bund, top, sider — inkl. hjørner)
              const frameOk = (x, y, z) => isObs(x, y, z);
              for (let i = -1; i <= w && ok; i++) {
                // bund og top
                for (const yy of [ay - 1, ay + h]) {
                  let x, z;
                  if (axis === 'x') { x = ax + i; z = az; } else { x = ax; z = az + i; }
                  if (!frameOk(x, yy, z)) { ok = false; break; }
                }
              }
              for (let j = -1; j <= h && ok; j++) {
                // sider
                for (const ii of [-1, w]) {
                  let x, y, z;
                  if (axis === 'x') { x = ax + ii; y = ay + j; z = az; }
                  else { x = ax; y = ay + j; z = az + ii; }
                  if (!frameOk(x, y, z)) { ok = false; break; }
                }
              }
              if (ok) return { axis, interior };
            }
          }
        }
      }
    }
  }
  return null;
}
