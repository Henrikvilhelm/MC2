// world.js — chunk-håndtering, streaming, blok-adgang, raycast, redigeringer (til save)

import { Chunk, CHUNK, WORLD_H, generateMeshData } from './chunk.js';
import { Generator, computeLight, computeLightColumn } from './generator.js';
import { BLOCKS, B } from './blocks.js';

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.gen = new Generator(this.seed);
    this.chunks = new Map();
    this.edits = new Map();       // chunkKey -> Map(blockIdx -> blockId)
    this.tileIndex = null;        // sættes fra main (atlas)
    this.unloadedQueue = [];      // chunks der skal have frigjort GL-ressourcer
    this._offsetCache = new Map();
  }

  static key(cx, cz) { return (cx + 32768) * 65536 + (cz + 32768); }

  getChunk(cx, cz) { return this.chunks.get(World.key(cx, cz)); }

  ensureChunk(cx, cz) {
    const key = World.key(cx, cz);
    let chunk = this.chunks.get(key);
    if (chunk) return chunk;
    chunk = new Chunk(cx, cz);
    this.gen.generateChunk(chunk);
    chunk.generated = true;
    // Anvend spiller-redigeringer
    const ed = this.edits.get(key);
    if (ed) {
      for (const [idx, id] of ed) chunk.blocks[idx] = id;
    }
    computeLight(chunk);
    this.chunks.set(key, chunk);
    // Naboer skal re-meshes, da deres kant-flader afhænger af denne chunk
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

  setBlock(wx, wy, wz, id, record = true) {
    if (wy < 0 || wy >= WORLD_H) return false;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const key = World.key(cx, cz);
    const chunk = this.chunks.get(key);
    if (!chunk || !chunk.generated) return false;
    const lx = wx - cx * CHUNK, lz = wz - cz * CHUNK;
    const idx = Chunk.idx(lx, wy, lz);
    if (chunk.blocks[idx] === id) return false;
    chunk.blocks[idx] = id;
    chunk.dirty = true;
    computeLightColumn(chunk, lx, lz);
    // Nabo-chunks på grænsen skal re-meshes (de sampler denne chunks blokke/lys)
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

  markDirty(cx, cz) {
    const c = this.getChunk(cx, cz);
    if (c) c.dirty = true;
  }

  // Højeste ikke-luft blok i kolonnen (til spawn)
  surfaceY(wx, wz) {
    const h = this.gen.heightAt(wx, wz);
    return h;
  }

  findSpawn() {
    for (let r = 0; r < 64; r++) {
      for (let a = 0; a < Math.max(1, r * 6); a++) {
        const ang = (a / Math.max(1, r * 6)) * Math.PI * 2;
        const wx = Math.round(Math.cos(ang) * r * 4), wz = Math.round(Math.sin(ang) * r * 4);
        const biome = this.gen.biomeAt(wx, wz);
        const h = this.gen.heightAt(wx, wz, biome);
        if (h > 28 + 2 && h < 50) {
          const top = this.gen.topBlock(biome, h);
          if (top === B.GRASS || top === B.SAND || top === B.SNOW_GRASS) {
            return [wx + 0.5, h + 1.05, wz + 0.5];
          }
        }
      }
    }
    return [0.5, 40, 0.5];
  }

  // DDA raycast gennem voxels. Returnerer {x,y,z,nx,ny,nz,id} eller null.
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
    // Tjek start-voxel først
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

  // Sorterede chunk-offsets for en radius (cachet)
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

  // Stream chunks omkring spilleren inden for tidsbudget (ms)
  update(px, pz, renderDist, budgetMs = 10) {
    const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
    const start = performance.now();
    let generated = 0, meshed = 0;

    // 1) Generér chunks (radius + 1 så kant-chunks kan meshes)
    for (const [ox, oz] of this.offsets(renderDist + 1)) {
      if (performance.now() - start > budgetMs * 0.6) break;
      const cx = pcx + ox, cz = pcz + oz;
      if (!this.getChunk(cx, cz)) { this.ensureChunk(cx, cz); generated++; }
    }
    // 2) Mesh dirty chunks inden for synsafstand
    for (const [ox, oz] of this.offsets(renderDist)) {
      if (performance.now() - start > budgetMs) break;
      const chunk = this.getChunk(pcx + ox, pcz + oz);
      if (chunk && chunk.dirty && chunk.generated && this.neighborsReady(chunk)) {
        chunk.meshData = generateMeshData(this, chunk, this.tileIndex);
        chunk.dirty = false;
        chunk.needsUpload = true;
        meshed++;
      }
    }
    // 3) Aflæs fjerne chunks
    const unloadDist = renderDist + 3;
    for (const [key, chunk] of this.chunks) {
      const dx = chunk.cx - pcx, dz = chunk.cz - pcz;
      if (Math.max(Math.abs(dx), Math.abs(dz)) > unloadDist) {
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

  loadEdits(obj) {
    this.edits = new Map();
    if (!obj) return;
    for (const [key, entries] of Object.entries(obj)) {
      this.edits.set(Number(key), new Map(entries));
    }
  }
}
