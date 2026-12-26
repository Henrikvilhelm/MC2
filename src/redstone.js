// redstone.js — redstone-power: signaler gennem wire, kilder (håndtag/knap/blok/fakkel),
// fakler som invertere og lamper der tænder. Forenklet model (ingen repeaters/pistons endnu).

import { B } from './blocks.js';

const DIRS6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const key = (x, y, z) => x + ',' + y + ',' + z;

export function recomputeRedstone(world) {
  if (world._inRedstone) return;
  world._inRedstone = true;
  try {
    for (let iter = 0; iter < 3; iter++) {
      const signals = new Map();
      const queue = [];
      const getId = (x, y, z) => world.getBlock(x, y, z);
      const comps = world.redstoneComponents;

      // 1) Kilder → tilstødende wire
      for (const [k, id] of comps) {
        let src = 0;
        if (id === B.LEVER_ON || id === B.BUTTON_PRESSED || id === B.REDSTONE_BLOCK || id === B.REDSTONE_TORCH_ON) src = 15;
        if (src === 0) continue;
        const [x, y, z] = k.split(',').map(Number);
        for (const [dx, dy, dz] of DIRS6) {
          const nx = x + dx, ny = y + dy, nz = z + dz;
          if (getId(nx, ny, nz) !== B.REDSTONE_WIRE) continue;
          const nk = key(nx, ny, nz);
          if ((signals.get(nk) || 0) < src) { signals.set(nk, src); queue.push([nx, ny, nz, src]); }
        }
      }

      // 2) BFS gennem wire (signal -1 pr. blok)
      let guard = 0;
      while (queue.length && guard++ < 20000) {
        const [x, y, z, l] = queue.pop();
        if (l <= 1) continue;
        for (const [dx, dy, dz] of DIRS6) {
          const nx = x + dx, ny = y + dy, nz = z + dz;
          if (getId(nx, ny, nz) !== B.REDSTONE_WIRE) continue;
          const nk = key(nx, ny, nz);
          const nl = l - 1;
          if ((signals.get(nk) || 0) < nl) { signals.set(nk, nl); queue.push([nx, ny, nz, nl]); }
        }
      }
      world.redstoneSignals = signals;

      // Er blokken powered? (wire med signal, håndtag tændt, knap trykket, redstone-blok
      // — og valgfrit fakkel; fakler udelades ved fakkel-tjek for at undgå oscillation)
      const blockPowered = (x, y, z, includeTorch) => {
        for (const [dx, dy, dz] of DIRS6) {
          const nx = x + dx, ny = y + dy, nz = z + dz;
          const id = getId(nx, ny, nz);
          if (id === B.LEVER_ON || id === B.BUTTON_PRESSED || id === B.REDSTONE_BLOCK) return true;
          if (includeTorch && id === B.REDSTONE_TORCH_ON) return true;
          if (id === B.REDSTONE_WIRE && (signals.get(key(nx, ny, nz)) || 0) > 0) return true;
        }
        return false;
      };

      let changed = false;

      // 3) Fakler: slukker hvis blokken UNDER er powered (inverter)
      for (const [k, id] of comps) {
        if (id !== B.REDSTONE_TORCH_ON && id !== B.REDSTONE_TORCH_OFF) continue;
        const [x, y, z] = k.split(',').map(Number);
        const shouldBeOn = !blockPowered(x, y - 1, z, false);
        const isOn = id === B.REDSTONE_TORCH_ON;
        if (shouldBeOn !== isOn) {
          world.setBlockRaw(x, y, z, shouldBeOn ? B.REDSTONE_TORCH_ON : B.REDSTONE_TORCH_OFF);
          changed = true;
        }
      }

      // 4) Lamper: tænder hvis powered (fakler tæller med her)
      for (const [k, id] of comps) {
        if (id !== B.REDSTONE_LAMP && id !== B.REDSTONE_LAMP_LIT) continue;
        const [x, y, z] = k.split(',').map(Number);
        const shouldBeLit = blockPowered(x, y, z, true);
        const isLit = id === B.REDSTONE_LAMP_LIT;
        if (shouldBeLit !== isLit) {
          world.setBlockRaw(x, y, z, shouldBeLit ? B.REDSTONE_LAMP_LIT : B.REDSTONE_LAMP);
          changed = true;
        }
      }

      if (!changed) break;
    }
  } finally {
    world._inRedstone = false;
  }
}
