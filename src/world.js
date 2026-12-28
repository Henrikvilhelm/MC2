// world.js — chunk-håndtering, streaming, blok-adgang, raycast, blok-lys (BFS),
// redstone-registry og dimensioner (overworld/nether/end).

import { Chunk, CHUNK, WORLD_H, generateMeshData } from './chunk.js';
import { Generator, computeLight, computeLightColumn } from './generator.js';
import { BLOCKS, B, isRedstoneComponent, isWaterBlock, isWaterSource } from './blocks.js';
import { recomputeRedstone, tickRedstone, cleanupPistonBlock } from './redstone.js';
import { createFurnaceState, serializeFurnace, deserializeFurnace } from './furnace.js';
import { isCropBlock, isFarmlandBlock } from './farming.js';
import { isCopperBlock } from './copper.js';
import { createBrewingState, brewingRecipeKey } from './brewing.js';
import { stackToSave, stackFromSave } from './save.js';
import { queueWaterUpdate, queueWaterUpdates } from './water.js';

// Container-blokke: blok-id -> antal slots
export const CONTAINER_SIZES = {
  [B.CHEST]: 27, [B.CRAFTER]: 10, [B.HOPPER]: 5, [B.BREWING_STAND]: 5,
  [B.ENCHANTING_TABLE]: 2, [B.ANVIL]: 3, [B.SMITHING_TABLE]: 4,
};
export function createContainer(blockId) {
  if (blockId === B.BREWING_STAND) return createBrewingState();
  const kind = blockId === B.CRAFTER ? 'crafter' : blockId === B.HOPPER ? 'hopper'
    : blockId === B.ENCHANTING_TABLE ? 'enchanting' : blockId === B.ANVIL ? 'anvil'
      : blockId === B.SMITHING_TABLE ? 'smithing' : 'chest';
  return { kind, blockId, slots: new Array(CONTAINER_SIZES[blockId] || 27).fill(null), powered: false };
}

const DIRS6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export class World {
  constructor(seed, dim = 'overworld') {
    this.seed = seed >>> 0;
    this.dim = dim;
    this.gen = new Generator(this.seed, dim);
    this.chunks = new Map();
    this.edits = new Map();       // chunkKey -> Map(blockIdx -> blockId)
    this.tileIndex = null;
    this.unloadedQueue = [];
    this._offsetCache = new Map();
    this.lightQueue = new Set();          // chunk-keys med brug for lys-genberegning
    this.redstoneComponents = new Map();  // "x,y,z" -> blok-id
    this.redstoneSignals = new Map();     // "x,y,z" -> signalniveau (wire)
    this.redstoneStates = new Map();      // retning/analog/puls/piston pr. position
    this.blockUpdates = [];               // observer-events fra setBlock/setBlockRaw
    this.pistonEvents = [];               // entity-flyt der afvikles af Game
    this.redstoneEvents = [];
    this._inRedstone = false;
    this.redstoneTimer = 0;
    this.deferLight = false;   // batch-tilstand: udsæt lys-genberegning (bruges ved portal-byg m.m.)
    this.furnaces = new Map();         // "x,y,z" -> ovn-tilstand (input/fuel/output/burn/cook)
    this.containers = new Map();       // "x,y,z" -> { kind, blockId, slots: [...] } (kiste m.m.)
    this.crops = new Map();            // "x,y,z" -> crop-blok-id (vækststadie)
    this.sugarCane = new Map();
    this.farmland = new Map();         // "x,y,z" -> farmland med fugtighed 0–7
    this.copper = new Map();
    this.ice = new Map();
    this.water = new Map();
    this.waterUpdates = new Set();
    this.frostedIce = new Map();
    this.frostedIceAges = new Map();
    this.endCrystals = new Map();      // "x,y,z" -> END_CRYSTAL (genopbygges fra chunks)
  }

  static key(cx, cz) { return (cx + 32768) * 65536 + (cz + 32768); }
  static posKey(x, y, z) { return x + ',' + y + ',' + z; }

  getChunk(cx, cz) { return this.chunks.get(World.key(cx, cz)); }

  ensureChunk(cx, cz) {
    const key = World.key(cx, cz);
    let chunk = this.chunks.get(key);
    if (chunk) return chunk;
    chunk = new Chunk(cx, cz);
    chunk.emissives = new Map();
    this.gen.generateChunk(chunk);
    chunk.generated = true;
    const ed = this.edits.get(key);
    if (ed) for (const [idx, id] of ed) chunk.blocks[idx] = id;
    // Registrér lyskilder og redstone-komponenter
    const loadedWater = [];
    for (let y = 0; y < WORLD_H; y++)
      for (let z = 0; z < CHUNK; z++)
        for (let x = 0; x < CHUNK; x++) {
          const id = chunk.blocks[Chunk.idx(x, y, z)];
          if (!id) continue;
          const def = BLOCKS[id];
          if (def.lightEmit > 0) chunk.emissives.set(Chunk.idx(x, y, z), def.lightEmit);
          if (isRedstoneComponent(id)) {
            this.redstoneComponents.set(World.posKey(cx * CHUNK + x, y, cz * CHUNK + z), id);
          }
          const farmingKey = World.posKey(cx * CHUNK + x, y, cz * CHUNK + z);
          if (isCropBlock(id)) this.crops.set(farmingKey, id);
          if (id === B.SUGAR_CANE) this.sugarCane.set(farmingKey, id);
          if (isFarmlandBlock(id)) this.farmland.set(farmingKey, id);
          if (isCopperBlock(id)) this.copper.set(farmingKey, id);
          if (id === B.ICE) this.ice.set(farmingKey, id);
          if (isWaterBlock(id)) {
            this.water.set(farmingKey, id);
            loadedWater.push([cx * CHUNK + x, y, cz * CHUNK + z, id]);
          }
          if (id === B.FROSTED_ICE) {
            if (!this.frostedIceAges.has(farmingKey)) this.frostedIceAges.set(farmingKey, 0);
            this.frostedIce.set(farmingKey, this.frostedIceAges.get(farmingKey));
          }
          if (id === B.FURNACE || id === B.FURNACE_LIT) {
            const fk = World.posKey(cx * CHUNK + x, y, cz * CHUNK + z);
            if (!this.furnaces.has(fk)) this.furnaces.set(fk, createFurnaceState());
          }
          if (id === B.END_CRYSTAL) this.endCrystals.set(farmingKey, id);
          if (CONTAINER_SIZES[id]) {
            const ck = World.posKey(cx * CHUNK + x, y, cz * CHUNK + z);
            if (!this.containers.has(ck)) {
              const container = createContainer(id);
              const loot = chunk.lootContainers && chunk.lootContainers.get(ck);
              if (loot) for (let i = 0; i < Math.min(loot.length, container.slots.length); i++) {
                if (loot[i]) container.slots[i] = { ...loot[i] };
              }
              this.containers.set(ck, container);
            }
          }
        }
    computeLight(chunk);
    this.computeChunkBlockLight(chunk);
    this.chunks.set(key, chunk);
    for (const [x, y, z, id] of loadedWater) {
      if (!isWaterSource(id) || DIRS6.some(([dx, dy, dz]) =>
        !isWaterBlock(this.getBlock(x + dx, y + dy, z + dz)))) queueWaterUpdate(this, x, y, z);
    }
    for (let y = 0; y < WORLD_H; y++) for (let i = 0; i < CHUNK; i++) {
      const edges = [
        [cx * CHUNK - 1, y, cz * CHUNK + i], [cx * CHUNK + CHUNK, y, cz * CHUNK + i],
        [cx * CHUNK + i, y, cz * CHUNK - 1], [cx * CHUNK + i, y, cz * CHUNK + CHUNK],
      ];
      for (const [x, yy, z] of edges) {
        if (isWaterBlock(this.getBlock(x, yy, z))) queueWaterUpdate(this, x, yy, z);
      }
    }
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        if (dx !== 0 || dz !== 0) this.markDirty(cx + dx, cz + dz);
    return chunk;
  }

  getBlock(wx, wy, wz) {
    if (wy < 0 || wy >= WORLD_H) return 0;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const chunk = this.chunks.get(World.key(cx, cz));
    if (!chunk || !chunk.generated) return 0;
    return chunk.get(wx - cx * CHUNK, wy, wz - cz * CHUNK);
  }

  getLight(wx, wy, wz) {
    if (wy < 0) return 0;
    if (wy >= WORLD_H) return 15;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const chunk = this.chunks.get(World.key(cx, cz));
    if (!chunk || !chunk.generated) return 15;
    return chunk.getLight(wx - cx * CHUNK, wy, wz - cz * CHUNK);
  }

  getBlockLight(wx, wy, wz) {
    if (wy < 0 || wy >= WORLD_H) return 0;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const chunk = this.chunks.get(World.key(cx, cz));
    if (!chunk || !chunk.generated) return 0;
    return chunk.getBlockLight(wx - cx * CHUNK, wy, wz - cz * CHUNK);
  }

  // ---- Blok-lys motor (BFS fra lyskilder, spredes med -1 pr. blok) ----
  computeChunkBlockLight(chunk) {
    chunk.blockLight.fill(0);
    const queue = [];
    // Seeds: egne lyskilder
    for (const [idx, emit] of chunk.emissives) {
      chunk.blockLight[idx] = emit;
      const y = Math.floor(idx / (CHUNK * CHUNK));
      const rem = idx % (CHUNK * CHUNK);
      const z = Math.floor(rem / CHUNK), x = rem % CHUNK;
      queue.push([x, y, z, emit]);
    }
    // Seeds: lys der kommer ind fra nabo-chunks gennem siderne
    const cx = chunk.cx, cz = chunk.cz;
    for (let y = 0; y < WORLD_H; y++) {
      for (let i = 0; i < CHUNK; i++) {
        // fire sider: (x=0,z=i), (x=15,z=i), (x=i,z=0), (x=i,z=15)
        const borders = [[0, i, -1, 0], [CHUNK - 1, i, 1, 0], [i, 0, 0, -1], [i, CHUNK - 1, 0, 1]];
        for (const [x, z, dx, dz] of borders) {
          const ncx = cx + dx, ncz = cz + dz;
          const n = this.getChunk(ncx, ncz);
          if (!n || !n.generated) continue;
          const nlx = dx !== 0 ? (dx > 0 ? 0 : CHUNK - 1) : x;
          const nlz = dz !== 0 ? (dz > 0 ? 0 : CHUNK - 1) : z;
          const nv = n.getBlockLight(nlx, y, nlz);
          if (nv > 1) {
            const idx = Chunk.idx(x, y, z);
            const id = chunk.blocks[idx];
            if (id && BLOCKS[id].opaque) continue;
            const seed = nv - 1;
            if (seed > chunk.blockLight[idx]) {
              chunk.blockLight[idx] = seed;
              queue.push([x, y, z, seed]);
            }
          }
        }
      }
    }
    // BFS inden for chunken
    let guard = 0;
    while (queue.length && guard++ < 30000) {
      const [x, y, z, l] = queue.pop();
      if (l <= 1) continue;
      for (const [dx, dy, dz] of DIRS6) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        if (nx < 0 || nx >= CHUNK || nz < 0 || nz >= CHUNK || ny < 0 || ny >= WORLD_H) continue;
        const idx = Chunk.idx(nx, ny, nz);
        const id = chunk.blocks[idx];
        if (id && BLOCKS[id].opaque) continue;
        const atten = id ? (BLOCKS[id].lightAtten || 1) : 1;
        const nl = l - atten;
        if (nl <= 0) continue;
        if (nl > chunk.blockLight[idx]) {
          chunk.blockLight[idx] = nl;
          queue.push([nx, ny, nz, nl]);
        }
      }
    }
    chunk.dirty = true;
  }

  // Genberegn blok-lys omkring en position (3x3 chunks, 2 pas) + kø resten
  updateBlockLightAround(wx, wy, wz) {
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    for (let pass = 0; pass < 2; pass++) {
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const c = this.getChunk(cx + dx, cz + dz);
          if (c && c.generated) this.computeChunkBlockLight(c);
        }
    }
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++)
        if (Math.abs(dx) === 2 || Math.abs(dz) === 2) this.lightQueue.add(World.key(cx + dx, cz + dz));
  }

  // Ved batch-ændringer: udsæt lys-arbejde til lightQueue (processeres over frames)
  queueLightAround(wx, wz) {
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        this.lightQueue.add(World.key(cx + dx, cz + dz));
  }

  // ---- setBlock: fuld opdatering (redigering, lys, redstone, support) ----
  setBlock(wx, wy, wz, id, record = true) {
    if (wy < 0 || wy >= WORLD_H) return false;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const key = World.key(cx, cz);
    const chunk = this.chunks.get(key);
    if (!chunk || !chunk.generated) return false;
    const lx = wx - cx * CHUNK, lz = wz - cz * CHUNK;
    const idx = Chunk.idx(lx, wy, lz);
    const oldId = chunk.blocks[idx];
    if (oldId === id) return false;
    if (oldId !== id && !cleanupPistonBlock(this, wx, wy, wz, oldId)) return false;

    chunk.blocks[idx] = id;
    chunk.dirty = true;
    this.queueBlockUpdate(wx, wy, wz, oldId, id);
    this.updateEmissiveReg(chunk, idx, lx, wy, lz, oldId, id);
    this.updateRedstoneReg(wx, wy, wz, oldId, id);
    this.updateFarmingReg(wx, wy, wz, oldId, id);
    queueWaterUpdates(this, wx, wy, wz, oldId, id);
    this.updateEndCrystalReg(wx, wy, wz, oldId, id);
    computeLightColumn(chunk, lx, lz);
    if (this.deferLight) this.queueLightAround(wx, wz);
    else this.updateBlockLightAround(wx, wy, wz);

    // Support-tjek: blok ovenpå der kræver støtte (fakkel, wire m.m.)
    const aboveId = this.getBlock(wx, wy + 1, wz);
    if (aboveId && BLOCKS[aboveId].needsSupport && !BLOCKS[id].solid) {
      this.setBlock(wx, wy + 1, wz, 0, record);
    }

    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK - 1) this.markDirty(cx, cz + 1);

    if (record) {
      let ed = this.edits.get(key);
      if (!ed) { ed = new Map(); this.edits.set(key, ed); }
      ed.set(idx, id);
    }
    // Redstone-genberegning hvis komponenter er involveret
    if (isRedstoneComponent(oldId) || isRedstoneComponent(id) || this.nearRedstone(wx, wy, wz)) {
      recomputeRedstone(this);
    }
    return true;
  }

  // setBlockRaw: ingen redstone-trigger. record=true bruges ved piston-flyt,
  // så både kilde og destination overlever save/reload.
  setBlockRaw(wx, wy, wz, id, record = false) {
    if (wy < 0 || wy >= WORLD_H) return false;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const key = World.key(cx, cz);
    const chunk = this.chunks.get(key);
    if (!chunk || !chunk.generated) return false;
    const lx = wx - cx * CHUNK, lz = wz - cz * CHUNK;
    const idx = Chunk.idx(lx, wy, lz);
    const oldId = chunk.blocks[idx];
    if (oldId === id) return false;
    chunk.blocks[idx] = id;
    chunk.dirty = true;
    this.queueBlockUpdate(wx, wy, wz, oldId, id);
    this.updateEmissiveReg(chunk, idx, lx, wy, lz, oldId, id);
    this.updateRedstoneReg(wx, wy, wz, oldId, id);
    this.updateFarmingReg(wx, wy, wz, oldId, id);
    queueWaterUpdates(this, wx, wy, wz, oldId, id);
    this.updateEndCrystalReg(wx, wy, wz, oldId, id);
    computeLightColumn(chunk, lx, lz);
    if (this.deferLight) this.queueLightAround(wx, wz);
    else this.updateBlockLightAround(wx, wy, wz);
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK - 1) this.markDirty(cx, cz + 1);
    if (record) {
      let ed = this.edits.get(key);
      if (!ed) { ed = new Map(); this.edits.set(key, ed); }
      ed.set(idx, id);
    }
    return true;
  }

  queueBlockUpdate(wx, wy, wz, oldId, newId) {
    this.blockUpdates.push({ x: wx, y: wy, z: wz, oldId, newId });
    // En defekt/meget stor kæde må ikke give ubegrænset hukommelsesvækst.
    if (this.blockUpdates.length > 4096) this.blockUpdates.splice(0, this.blockUpdates.length - 4096);
  }

  updateEmissiveReg(chunk, idx, lx, y, lz, oldId, newId) {
    if (!chunk.emissives) chunk.emissives = new Map();
    if (oldId && BLOCKS[oldId].lightEmit > 0) chunk.emissives.delete(idx);
    if (newId && BLOCKS[newId].lightEmit > 0) chunk.emissives.set(idx, BLOCKS[newId].lightEmit);
  }

  updateRedstoneReg(wx, wy, wz, oldId, newId) {
    const k = World.posKey(wx, wy, wz);
    if (isRedstoneComponent(oldId)) this.redstoneComponents.delete(k);
    if (isRedstoneComponent(newId)) this.redstoneComponents.set(k, newId);
    if (oldId !== newId && isRedstoneComponent(oldId) && !isRedstoneComponent(newId)) this.redstoneStates.delete(k);
  }

  updateEndCrystalReg(wx, wy, wz, oldId, newId) {
    if (oldId !== B.END_CRYSTAL && newId !== B.END_CRYSTAL) return;
    const k = World.posKey(wx, wy, wz);
    if (newId === B.END_CRYSTAL) this.endCrystals.set(k, newId);
    else this.endCrystals.delete(k);
  }

  updateFarmingReg(wx, wy, wz, oldId, newId) {
    const k = World.posKey(wx, wy, wz);
    if (isCropBlock(oldId) || isCropBlock(newId)) {
      if (isCropBlock(newId)) this.crops.set(k, newId);
      else this.crops.delete(k);
    }
    if (oldId === B.SUGAR_CANE || newId === B.SUGAR_CANE) {
      if (newId === B.SUGAR_CANE) this.sugarCane.set(k, newId);
      else this.sugarCane.delete(k);
    }
    if (isFarmlandBlock(oldId) || isFarmlandBlock(newId)) {
      if (isFarmlandBlock(newId)) this.farmland.set(k, newId);
      else this.farmland.delete(k);
    }
    if (isCopperBlock(oldId) || isCopperBlock(newId)) {
      if (isCopperBlock(newId)) this.copper.set(k, newId);
      else this.copper.delete(k);
    }
    if (oldId === B.ICE || newId === B.ICE) {
      if (newId === B.ICE) this.ice.set(k, newId);
      else this.ice.delete(k);
    }
    if (oldId === B.FROSTED_ICE || newId === B.FROSTED_ICE) {
      if (newId === B.FROSTED_ICE) {
        if (!this.frostedIceAges.has(k)) this.frostedIceAges.set(k, 0);
        this.frostedIce.set(k, this.frostedIceAges.get(k));
      } else {
        this.frostedIce.delete(k);
        this.frostedIceAges.delete(k);
      }
    }
    if (isWaterBlock(oldId) || isWaterBlock(newId)) {
      if (isWaterBlock(newId)) this.water.set(k, newId);
      else this.water.delete(k);
    }
  }

  nearRedstone(wx, wy, wz) {
    for (const [dx, dy, dz] of DIRS6) {
      if (this.redstoneComponents.has(World.posKey(wx + dx, wy + dy, wz + dz))) return true;
    }
    return false;
  }

  markDirty(cx, cz) {
    const c = this.getChunk(cx, cz);
    if (c) c.dirty = true;
  }

  findSpawn() {
    if (this.dim === 'end') {
      const h = this.gen.endIslandHeight(0, 0);
      return [0.5, h + 1.05, 0.5];
    }
    if (this.dim === 'nether') {
      for (let r = 0; r < 48; r++) {
        for (let a = 0; a < Math.max(1, r * 6); a++) {
          const ang = (a / Math.max(1, r * 6)) * Math.PI * 2;
          const wx = Math.round(Math.cos(ang) * r * 4), wz = Math.round(Math.sin(ang) * r * 4);
          const h = this.gen.netherSurfaceY(wx, wz);
          if (h > 33 && h < 52) return [wx + 0.5, h + 1.05, wz + 0.5];
        }
      }
      return [0.5, 40, 0.5];
    }
    // Overworld
    for (let r = 0; r < 64; r++) {
      for (let a = 0; a < Math.max(1, r * 6); a++) {
        const ang = (a / Math.max(1, r * 6)) * Math.PI * 2;
        const wx = Math.round(Math.cos(ang) * r * 4), wz = Math.round(Math.sin(ang) * r * 4);
        const biome = this.gen.biomeAt(wx, wz);
        const h = this.gen.heightAt(wx, wz, biome);
        if (h > 30 && h < 50) {
          const top = this.gen.topBlock(biome, h);
          if (top === B.GRASS || top === B.SAND || top === B.SNOW_GRASS) {
            return [wx + 0.5, h + 1.05, wz + 0.5];
          }
        }
      }
    }
    return [0.5, 40, 0.5];
  }

  raycast(origin, dir, maxDist = 5.5) {
    let x = Math.floor(origin[0]), y = Math.floor(origin[1]), z = Math.floor(origin[2]);
    const stepX = dir[0] > 0 ? 1 : dir[0] < 0 ? -1 : 0;
    const stepY = dir[1] > 0 ? 1 : dir[1] < 0 ? -1 : 0;
    const stepZ = dir[2] > 0 ? 1 : dir[2] < 0 ? -1 : 0;
    const tDeltaX = stepX !== 0 ? Math.abs(1 / dir[0]) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dir[1]) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir[2]) : Infinity;
    let tMaxX = stepX !== 0 ? ((stepX > 0 ? x + 1 - origin[0] : origin[0] - x) / Math.abs(dir[0])) : Infinity;
    let tMaxY = stepY !== 0 ? ((stepY > 0 ? y + 1 - origin[1] : origin[1] - y) / Math.abs(dir[1])) : Infinity;
    let tMaxZ = stepZ !== 0 ? ((stepZ > 0 ? z + 1 - origin[2] : origin[2] - z) / Math.abs(dir[2])) : Infinity;
    let nx = 0, ny = 0, nz = 0;
    let t = 0;
    for (let i = 0; i < 256; i++) {
      const id = this.getBlock(x, y, z);
      if (id !== 0 && BLOCKS[id].targetable) return { x, y, z, nx, ny, nz, id, t };
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
      if (t > maxDist) return null;
      if (y < 0 || y >= WORLD_H) return null;
    }
    return null;
  }

  offsets(radius) {
    if (this._offsetCache.has(radius)) return this._offsetCache.get(radius);
    const list = [];
    for (let dz = -radius; dz <= radius; dz++)
      for (let dx = -radius; dx <= radius; dx++)
        list.push([dx, dz, dx * dx + dz * dz]);
    list.sort((a, b) => a[2] - b[2]);
    this._offsetCache.set(radius, list);
    return list;
  }

  neighborsReady(chunk) {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const c = this.getChunk(chunk.cx + dx, chunk.cz + dz);
        if (!c || !c.generated) return false;
      }
    return true;
  }

  update(px, pz, renderDist, budgetMs = 10, dt = 0.016) {
    const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
    const start = performance.now();
    let generated = 0, meshed = 0;

    for (const [ox, oz] of this.offsets(renderDist + 1)) {
      if (performance.now() - start > budgetMs * 0.55) break;
      const cx = pcx + ox, cz = pcz + oz;
      if (!this.getChunk(cx, cz)) { this.ensureChunk(cx, cz); generated++; }
    }
    for (const [ox, oz] of this.offsets(renderDist)) {
      if (performance.now() - start > budgetMs * 0.8) break;
      const chunk = this.getChunk(pcx + ox, pcz + oz);
      if (chunk && chunk.dirty && chunk.generated && this.neighborsReady(chunk)) {
        chunk.meshData = generateMeshData(this, chunk, this.tileIndex);
        chunk.dirty = false;
        chunk.needsUpload = true;
        meshed++;
      }
    }
    // Lys-kø (begrænset pr. frame)
    let lightDone = 0;
    for (const key of this.lightQueue) {
      if (performance.now() - start > budgetMs || lightDone >= 4) break;
      this.lightQueue.delete(key);
      const cx = Math.floor(key / 65536) - 32768;
      const cz = (key % 65536) - 32768;
      const c = this.getChunk(cx, cz);
      if (c && c.generated) { this.computeChunkBlockLight(c); lightDone++; }
    }
    // Observer-pulser, comparator-containeropdateringer og piston-tilstande.
    tickRedstone(this, dt);
    // Behold det gamle langsomme fallback-tick for eksisterende kredsløb.
    this.redstoneTimer -= dt;
    if (this.redstoneTimer <= 0) {
      this.redstoneTimer = 0.5;
      if (this.redstoneComponents.size) recomputeRedstone(this);
    }
    // Aflæs fjerne chunks
    const unloadDist = renderDist + 3;
    for (const [key, chunk] of this.chunks) {
      const dx = chunk.cx - pcx, dz = chunk.cz - pcz;
      if (Math.max(Math.abs(dx), Math.abs(dz)) > unloadDist) {
        // Blok-registre genopbygges fra blocks + edits ved næste ensureChunk.
        for (const registry of [this.crops, this.sugarCane, this.farmland, this.copper, this.ice, this.water, this.frostedIce, this.endCrystals]) {
          for (const pos of registry.keys()) {
            const parts = pos.split(',');
            if (Math.floor(Number(parts[0]) / CHUNK) === chunk.cx &&
                Math.floor(Number(parts[2]) / CHUNK) === chunk.cz) registry.delete(pos);
          }
        }
        for (const pos of this.waterUpdates) {
          const parts = pos.split(',');
          if (Math.floor(Number(parts[0]) / CHUNK) === chunk.cx &&
              Math.floor(Number(parts[2]) / CHUNK) === chunk.cz) this.waterUpdates.delete(pos);
        }
        this.chunks.delete(key);
        this.unloadedQueue.push(chunk);
      }
    }
    return { generated, meshed };
  }

  serializeEdits() {
    const out = {};
    for (const [key, ed] of this.edits) {
      if (ed.size) out[key] = [...ed.entries()];
    }
    return out;
  }

  serializeRedstoneStates() {
    const out = {};
    for (const [k, st] of this.redstoneStates) {
      if (!st || !st.kind) continue;
      if (st.kind === 'door') {
        out[k] = { kind: st.kind, powered: !!st.powered };
        continue;
      }
      if (!Array.isArray(st.dir)) continue;
      // Kun JSON-enkle felter; ingen Map/event-objekter i save-filen.
      out[k] = { ...st, dir: [...st.dir] };
    }
    return out;
  }

  loadRedstoneStates(obj) {
    this.redstoneStates = new Map();
    if (!obj) return;
    for (const [k, o] of Object.entries(obj)) {
      if (o && o.kind === 'door') {
        this.redstoneStates.set(k, { kind: 'door', powered: !!o.powered });
        continue;
      }
      if (!o || !['comparator', 'observer', 'piston'].includes(o.kind) || !Array.isArray(o.dir) || o.dir.length < 3) continue;
      const dir = o.dir.slice(0, 3).map(Number);
      if (dir.some(n => !Number.isFinite(n))) continue;
      this.redstoneStates.set(k, { ...o, dir });
    }
  }

  serializeFurnaces() {
    const out = {};
    for (const [key, st] of this.furnaces) out[key] = serializeFurnace(st);
    return out;
  }

  loadFurnaces(obj) {
    if (!obj) return;
    for (const [key, o] of Object.entries(obj)) {
      this.furnaces.set(key, deserializeFurnace(o));
    }
  }

  serializeContainers() {
    const out = {};
    for (const [key, c] of this.containers) {
      out[key] = {
        kind: c.kind, blockId: c.blockId,
        slots: c.slots.map(stackToSave),
        ...(c.kind === 'brewing' ? { fuel: c.fuel || 0, brewTime: c.brewTime || 0, brewKey: c.brewKey || '' } : {}),
      };
    }
    return out;
  }

  loadContainers(obj) {
    if (!obj) return;
    for (const [key, o] of Object.entries(obj)) {
      const slots = (o.slots || []).map(stackFromSave);
      this.containers.set(key, {
        kind: o.kind || 'chest', blockId: o.blockId || B.CHEST, slots,
        ...(o.kind === 'brewing' ? {
          fuel: o.fuel || 0, brewTime: o.brewTime || 0,
          // Ældre saves uden nøgle bevarer deres igangværende operation.
          brewKey: o.brewKey != null ? o.brewKey : brewingRecipeKey({ slots }),
        } : {}),
      });
    }
  }

  serializeFrostedIce() {
    const out = {};
    for (const [key, age] of this.frostedIceAges) {
      if (Number.isFinite(age)) out[key] = Math.max(0, Math.min(3, Math.floor(age)));
    }
    return out;
  }

  loadFrostedIce(obj) {
    this.frostedIce = new Map();
    this.frostedIceAges = new Map();
    if (!obj) return;
    for (const [key, rawAge] of Object.entries(obj)) {
      const parts = key.split(',').map(Number);
      const age = Number(rawAge);
      if (parts.length !== 3 || parts.some(n => !Number.isFinite(n)) || !Number.isFinite(age)) continue;
      this.frostedIceAges.set(key, Math.max(0, Math.min(3, Math.floor(age))));
    }
    for (const [key, age] of this.frostedIceAges) {
      const [x, y, z] = key.split(',').map(Number);
      if (this.getBlock(x, y, z) === B.FROSTED_ICE) this.frostedIce.set(key, age);
    }
  }

  loadEdits(obj) {
    this.edits = new Map();
    if (!obj) return;
    for (const [key, entries] of Object.entries(obj)) {
      this.edits.set(Number(key), new Map(entries));
    }
  }
}
