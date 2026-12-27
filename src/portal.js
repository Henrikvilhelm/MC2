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

// Finder en 5x5 End-portalramme med afskårne hjørner (12 frames).
// Returnerer center, interior og antal fyldte frames; complete er true ved 12 eyes.
export function detectEndPortalFrame(world, cx, cy, cz) {
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -2; ox <= 2; ox++) {
      for (let oz = -2; oz <= 2; oz++) {
        const x = cx + ox, y = cy + oy, z = cz + oz;
        let filled = 0, ok = true;
        const frames = [], interior = [];
        for (let dx = -2; dx <= 2 && ok; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            const edge = Math.max(Math.abs(dx), Math.abs(dz));
            if (edge < 2) continue;
            if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue; // hjørnerne er tomme
            const id = world.getBlock(x + dx, y, z + dz);
            if (id !== B.END_PORTAL_FRAME && id !== B.END_PORTAL_FRAME_FILLED) { ok = false; break; }
            frames.push([x + dx, y, z + dz]);
            if (id === B.END_PORTAL_FRAME_FILLED) filled++;
          }
        }
        if (!ok || frames.length !== 12) continue;
        for (let dx = -1; dx <= 1 && ok; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const id = world.getBlock(x + dx, y, z + dz);
            if (id !== 0 && id !== B.END_PORTAL) { ok = false; break; }
            interior.push([x + dx, y, z + dz]);
          }
        }
        if (ok) return { x, y, z, frames, interior, filled, complete: filled === 12 };
      }
    }
  }
  return null;
}
