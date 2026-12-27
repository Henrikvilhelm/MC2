// redstone.js — redstone-power: signaler gennem wire, kilder (håndtag/knap/blok/fakkel),
// fakler som invertere og lamper der tænder. Forenklet model (ingen comparators/pistons endnu).

import { B, repeaterDir, isRepeaterOn, repeaterId } from './blocks.js';
import { matchRecipe } from './recipes.js';
import { toolMaxDur, getItemDef } from './items.js';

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
      let changed = false;
      const prevSignals = world.redstoneSignals || new Map();

      // 1.5) Repeaters: retningsbestemt input fra forrige iteration → tænd/sluk
      for (const [k, id] of comps) {
        const dir = repeaterDir(id);
        if (!dir) continue;
        const [x, y, z] = k.split(',').map(Number);
        const [dx, dz] = dir;
        const ix = x - dx, iz = z - dz;
        const inId = getId(ix, y, iz);
        let input = 0;
        if (inId === B.REDSTONE_WIRE) input = prevSignals.get(key(ix, y, iz)) || 0;
        else if (inId === B.LEVER_ON || inId === B.BUTTON_PRESSED || inId === B.REDSTONE_BLOCK) input = 15;
        else if (isRepeaterOn(inId)) { const d2 = repeaterDir(inId); if (d2 && d2[0] === dx && d2[1] === dz) input = 15; }
        const shouldBeOn = input > 0;
        if (shouldBeOn !== isRepeaterOn(id)) {
          world.setBlockRaw(x, y, z, repeaterId(dir, shouldBeOn));
          changed = true;
        }
      }

      // 1) Kilder → tilstødende wire
      for (const [k, id] of comps) {
        let src = 0;
        let onlyDir = null;
        if (id === B.LEVER_ON || id === B.BUTTON_PRESSED || id === B.REDSTONE_BLOCK || id === B.REDSTONE_TORCH_ON) src = 15;
        if (isRepeaterOn(id)) { src = 15; onlyDir = repeaterDir(id); }
        if (src === 0) continue;
        const [x, y, z] = k.split(',').map(Number);
        for (const [dx, dy, dz] of DIRS6) {
          if (onlyDir && (dy !== 0 || dx !== onlyDir[0] || dz !== onlyDir[1])) continue;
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
          if (isRepeaterOn(id)) { const d = repeaterDir(id); if (dy === 0 && d && d[0] === -dx && d[1] === -dz) return true; }
          if (includeTorch && id === B.REDSTONE_TORCH_ON) return true;
          if (id === B.REDSTONE_WIRE && (signals.get(key(nx, ny, nz)) || 0) > 0) return true;
        }
        return false;
      };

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

      // 5) Craftere: stigende flanke → craft én gang
      for (const [k, id] of comps) {
        if (id !== B.CRAFTER) continue;
        const c = world.containers.get(k);
        if (!c) continue;
        const [x, y, z] = k.split(',').map(Number);
        const now = blockPowered(x, y, z, true);
        if (now && !c.powered) tryCraftCrafter(c);
        c.powered = now;
      }

      if (!changed) break;
    }
  } finally {
    world._inRedstone = false;
  }
}

// Crafter: match 3x3 gitter (slot 0-8), forbrug 1 pr. slot, resultat til output-slot (idx 9)
function tryCraftCrafter(c) {
  const r = matchRecipe(c.slots.slice(0, 9), 3);
  if (!r) return false;
  const out = c.slots[9];
  const maxStack = getItemDef(r.result).stack || 64;
  if (out && (out.id !== r.result || out.count + r.count > maxStack)) return false;
  for (let i = 0; i < 9; i++) {
    const s = c.slots[i];
    if (!s) continue;
    s.count--;
    if (s.count <= 0) c.slots[i] = null;
  }
  if (out) out.count += r.count;
  else c.slots[9] = { id: r.result, count: r.count };
  const dur = toolMaxDur(r.result);
  if (dur > 0 && c.slots[9].dur == null) c.slots[9].dur = dur;
  return true;
}
