// generator.js — procedurel terrængenerering for tre dimensioner:
// overworld (biomer, bjerge, huler, malm, træer), nether (netherrack, lava, glowstone)
// og end (flydende ø af end-sten i tomrummet).

import { Perlin, makeRNG, hash3 } from './noise.js';
import { B, BLOCKS } from './blocks.js';
import { CHUNK, WORLD_H, SEA_LEVEL } from './chunk.js';
import {
  decorateStructures, decorateEndCrystals, decorateNetherStructures, getVillageCenter, getStrongholdCenter,
} from './structures.js';

export class Generator {
  constructor(seed, dim = 'overworld') {
    this.seed = seed >>> 0;
    this.dim = dim;
    this.continent = new Perlin(this.seed + 11);
    this.hills = new Perlin(this.seed + 22);
    this.mountainMask = new Perlin(this.seed + 33);
    this.ridged = new Perlin(this.seed + 44);
    this.temp = new Perlin(this.seed + 55);
    this.humid = new Perlin(this.seed + 66);
    this.cave1 = new Perlin(this.seed + 77);
    this.cave2 = new Perlin(this.seed + 88);
    this.cave3 = new Perlin(this.seed + 99);
  }

  generateChunk(chunk) {
    if (this.dim === 'nether') return this.generateNether(chunk);
    if (this.dim === 'end') return this.generateEnd(chunk);
    return this.generateOverworld(chunk);
  }

  // ================= OVERWORLD =================
  biomeAt(wx, wz) {
    const t = this.temp.fbm2(wx * 0.004, wz * 0.004, 3);
    const h = this.humid.fbm2(wx * 0.004 + 100, wz * 0.004 + 100, 3);
    const c = this.continent.fbm2(wx * 0.006, wz * 0.006, 4);
    if (t < -0.18) return h > 0.08 ? 'snowy_taiga' : 'snow';
    if (t > 0.18) {
      if (h < -0.12) return 'badlands';
      if (h < 0) return 'desert';
      if (h > 0.16) return 'jungle';
      return 'savanna';
    }
    if (h > 0.20) return t < -0.04 ? 'taiga' : 'jungle';
    if (h > 0.04 && c < 0.02 && t > -0.04) return 'swamp';
    if (h > 0.06) return t < -0.04 ? 'taiga' : 'forest';
    return 'plains';
  }

  heightAt(wx, wz, biome) {
    biome = biome || this.biomeAt(wx, wz);
    const c = this.continent.fbm2(wx * 0.006, wz * 0.006, 4);
    const h = this.hills.fbm2(wx * 0.021, wz * 0.021, 4);
    const mMask = this.mountainMask.fbm2(wx * 0.008 + 50, wz * 0.008 + 50, 2);
    const r = this.ridged.ridged2(wx * 0.016, wz * 0.016, 4);
    let height;
    if (biome === 'desert') {
      height = 30 + c * 4 + h * 2 + r * Math.max(0, mMask) * 5;
    } else if (biome === 'badlands') {
      height = 32 + c * 5 + h * 3 + r * Math.max(0, mMask) * 10;
    } else if (biome === 'swamp') {
      height = 29 + c * 3 + h * 1.5;
    } else {
      height = 30 + c * 9 + h * 4;
      const m = Math.max(0, mMask);
      height += r * m * m * 36;
    }
    return Math.max(1, Math.min(WORLD_H - 10, Math.floor(height)));
  }

  isCave(wx, y, wz, surfaceH) {
    if (y <= 2 || y >= surfaceH) return false;
    const n1 = this.cave1.noise3(wx * 0.055, y * 0.085, wz * 0.055);
    const n2 = this.cave2.noise3(wx * 0.055 + 40, y * 0.085, wz * 0.055 + 40);
    if (n1 * n1 + n2 * n2 < 0.016) return true;
    if (y < 24) {
      const n3 = this.cave3.fbm3(wx * 0.035, y * 0.06, wz * 0.035, 2);
      if (n3 > 0.52) return true;
    }
    return false;
  }

  topBlock(biome, h) {
    if (biome === 'desert') return B.SAND;
    if (biome === 'snow' || biome === 'snowy_taiga') return B.SNOW_GRASS;
    if (h <= SEA_LEVEL + 1) return B.SAND;
    if (biome === 'badlands') return B.ORANGE_TERRACOTTA;
    if (h > 52) return B.SNOW;
    if (h > 46) return B.STONE;
    return B.GRASS;
  }

  subBlock(biome, top) {
    if (top === B.SAND) return B.SAND;
    if (biome === 'badlands') return B.RED_TERRACOTTA;
    if (top === B.SNOW || top === B.STONE) return B.STONE;
    return B.DIRT;
  }

  generateOverworld(chunk) {
    const { cx, cz } = chunk;
    const baseX = cx * CHUNK, baseZ = cz * CHUNK;
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = baseX + lx, wz = baseZ + lz;
        const biome = this.biomeAt(wx, wz);
        const h = this.heightAt(wx, wz, biome);
        const top = this.topBlock(biome, h);
        const sub = this.subBlock(biome, top);
        const frozen = biome === 'snow' || biome === 'snowy_taiga';
        const iceberg = frozen && this.cave2.fbm2(wx * 0.09 + 400, wz * 0.09 + 400, 2) > 0.52;
        for (let y = 0; y < WORLD_H; y++) {
          let id = 0;
          if (y === 0) id = B.BEDROCK;
          else if (y === 1) id = hash3(wx, y, wz, this.seed) < 0.75 ? B.BEDROCK : B.STONE;
          else if (y === 2) id = hash3(wx, y, wz, this.seed) < 0.3 ? B.BEDROCK : B.STONE;
          else if (y < h) {
            id = B.STONE;
            if (y > h - 4) id = sub;
            if (biome === 'badlands' && y > h - 8) {
              const bands = [B.YELLOW_TERRACOTTA, B.ORANGE_TERRACOTTA, B.RED_TERRACOTTA];
              id = bands[Math.abs(y + wx + wz) % bands.length];
            }
            if (this.isCave(wx, y, wz, h) && id === B.STONE) id = 0;
          } else if (y === h) {
            id = top;
            const shore = top === B.SAND || top === B.GRAVEL;
            if (shore && h < SEA_LEVEL && hash3(wx, y, wz, this.seed + 102) < 0.12) id = B.PRISMARINE;
            else if (shore && h <= SEA_LEVEL + 1 && hash3(wx, y, wz, this.seed + 101) < 0.18) id = B.CLAY;
          } else if (y <= SEA_LEVEL) {
            if (frozen && iceberg) id = y < SEA_LEVEL - 2 ? B.BLUE_ICE : B.PACKED_ICE;
            else if (frozen && y === SEA_LEVEL) id = B.ICE;
            else id = B.WATER;
          }
          if (id) chunk.set(lx, y, lz, id);
        }
      }
    }
    this.addOres(chunk);
    this.decorate(chunk);
    this.decoratePlants(chunk);
    decorateStructures(this, chunk);
  }

  addOres(chunk) {
    const rng = makeRNG((Math.imul(chunk.cx, 341873128) + Math.imul(chunk.cz, 132897987) + this.seed) >>> 0);
    const trySet = (lx, y, lz, id) => {
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y < 1 || y >= WORLD_H) return;
      if (id === B.EMERALD_ORE) {
        const wx = chunk.cx * CHUNK + lx, wz = chunk.cz * CHUNK + lz;
        if (this.heightAt(wx, wz) < 40) return;
      }
      const current = chunk.get(lx, y, lz);
      const copper = id === B.COPPER_ORE;
      const replaces = current === B.STONE || (copper &&
        [B.ANDESITE, B.DIORITE, B.GRANITE, B.TUFF, B.DEEPSLATE].includes(current));
      if (!replaces) return;
      chunk.set(lx, y, lz, copper && current === B.DEEPSLATE ? B.DEEPSLATE_COPPER_ORE : id);
    };
    const vein = (id, count, minY, maxY, size) => {
      for (let i = 0; i < count; i++) {
        let x = Math.floor(rng() * CHUNK), z = Math.floor(rng() * CHUNK);
        let y = minY + Math.floor(rng() * (maxY - minY));
        for (let s = 0; s < size; s++) {
          trySet(x, y, z, id);
          x += Math.floor(rng() * 3) - 1;
          y += Math.floor(rng() * 3) - 1;
          z += Math.floor(rng() * 3) - 1;
        }
      }
    };
    vein(B.COAL_ORE, 14, 4, 52, 7);
    vein(B.IRON_ORE, 9, 4, 40, 6);
    vein(B.GOLD_ORE, 3, 2, 20, 5);
    vein(B.DIAMOND_ORE, 2, 2, 13, 4);
    vein(B.EMERALD_ORE, 3, 4, 32, 3);
    vein(B.REDSTONE_ORE, 6, 2, 16, 5);
    vein(B.LAPIS_ORE, 4, 2, 30, 6);
    vein(B.OBSIDIAN, 2, 2, 14, 3);
    vein(B.GRAVEL, 4, 4, 40, 6);
    vein(B.ANDESITE, 10, 4, 52, 8);
    vein(B.DIORITE, 8, 4, 52, 8);
    vein(B.GRANITE, 8, 4, 52, 8);
    vein(B.DEEPSLATE, 12, 2, 20, 10);
    vein(B.TUFF, 8, 20, 52, 8);
    vein(B.CALCITE, 5, 28, 54, 6);
    vein(B.CLAY, 5, 20, 32, 5);
    vein(B.COPPER_ORE, 16, 1, 60, 12);
  }

  decorationForBiome(biome) {
    const decorations = {
      forest: [10, 0.75, 'oak'], plains: [4, 0.3, 'oak'],
      snow: [5, 0.4, 'spruce'], snowy_taiga: [9, 0.7, 'spruce'], taiga: [11, 0.78, 'spruce'],
      desert: [5, 0.5, 'cactus'], badlands: [3, 0.25, 'cactus'],
      jungle: [16, 0.9, 'jungle'], savanna: [5, 0.45, 'acacia'], swamp: [8, 0.65, 'swamp'],
    };
    const value = decorations[biome] || [0, 0, 'oak'];
    return { attempts: value[0], chance: value[1], type: value[2] };
  }

  decorate(chunk) {
    const { cx, cz } = chunk;
    for (let oz = -1; oz <= 1; oz++) {
      for (let ox = -1; ox <= 1; ox++) {
        const ncx = cx + ox, ncz = cz + oz;
        const rng = makeRNG((Math.imul(ncx, 374761393) + Math.imul(ncz, 668265263) + this.seed * 31) >>> 0);
        const centerBiome = this.biomeAt(ncx * CHUNK + 8, ncz * CHUNK + 8);
        const center = this.decorationForBiome(centerBiome);
        for (let i = 0; i < center.attempts; i++) {
          const lx = Math.floor(rng() * CHUNK), lz = Math.floor(rng() * CHUNK);
          if (rng() > center.chance) continue;
          const wx = ncx * CHUNK + lx, wz = ncz * CHUNK + lz;
          const biome = this.biomeAt(wx, wz);
          const type = this.decorationForBiome(biome).type;
          const h = this.heightAt(wx, wz, biome);
          if (h <= SEA_LEVEL) continue;
          const top = this.topBlock(biome, h);
          if (type === 'cactus') {
            if (top !== B.SAND) continue;
            this.placeCactus(chunk, wx, h + 1, wz, rng);
          } else {
            if (top !== B.GRASS && top !== B.SNOW_GRASS) continue;
            this.placeTree(chunk, wx, h + 1, wz, rng, type);
          }
        }
      }
    }
  }

  // Sukker rør ved vand og sjældne meloner på græs. Deterministisk pr. chunk/seed.
  decoratePlants(chunk) {
    const rng = makeRNG((Math.imul(chunk.cx, 591131) + Math.imul(chunk.cz, 971221) + this.seed * 47) >>> 0);
    for (let i = 0; i < 20; i++) {
      const lx = Math.floor(rng() * CHUNK), lz = Math.floor(rng() * CHUNK);
      const wx = chunk.cx * CHUNK + lx, wz = chunk.cz * CHUNK + lz;
      const biome = this.biomeAt(wx, wz);
      const h = this.heightAt(wx, wz, biome);
      // Brug den faktiske genererede top-blok: clay/prismarine kan have
      // erstattet den biombestemte top efter heightAt/topBlock-beregningen.
      const actualTop = chunk.get(lx, h, lz);
      const nearWater = h <= SEA_LEVEL && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
        const nBiome = this.biomeAt(wx + dx, wz + dz);
        return this.heightAt(wx + dx, wz + dz, nBiome) < h;
      });
      if (nearWater && (actualTop === B.GRASS || actualTop === B.DIRT || actualTop === B.SAND || actualTop === B.PODZOL || actualTop === B.COARSE_DIRT) &&
          h + 1 < WORLD_H && chunk.get(lx, h + 1, lz) === 0 && rng() < 0.65) {
        const height = 1 + Math.floor(rng() * 3);
        // Plant kun en sammenhængende stak. Stop ved vand/træ/andet i stedet
        // for at fortsætte højere op og efterlade svævende sukkerrør.
        for (let y = 1; y <= height && h + y < WORLD_H; y++) {
          if (chunk.get(lx, h + y, lz) !== 0) break;
          chunk.set(lx, h + y, lz, B.SUGAR_CANE);
        }
        continue;
      }
      if (h > SEA_LEVEL + 1 && actualTop === B.GRASS &&
          ['plains', 'forest', 'jungle', 'savanna'].includes(biome) && rng() < 0.025) {
        this.putInChunk(chunk, wx, h + 1, wz, B.MELON);
      }
      if (h > SEA_LEVEL + 1 && (actualTop === B.GRASS || actualTop === B.SNOW_GRASS) &&
          ['plains', 'forest', 'taiga', 'snowy_taiga'].includes(biome) && rng() < 0.015) {
        this.putInChunk(chunk, wx, h + 1, wz, B.PUMPKIN);
      }
      if ((biome === 'taiga' || biome === 'snowy_taiga') &&
          (actualTop === B.GRASS || actualTop === B.SNOW_GRASS) && rng() < 0.12) {
        chunk.set(lx, h, lz, rng() < 0.65 ? B.PODZOL : B.COARSE_DIRT);
      }
      if (biome === 'taiga' && actualTop === B.GRASS && rng() < 0.035) {
        this.putInChunk(chunk, wx, h + 1, wz, B.MOSSY_COBBLE);
      }
    }
  }

  putInChunk(chunk, wx, y, wz, id, overwrite = false) {
    const lx = wx - chunk.cx * CHUNK, lz = wz - chunk.cz * CHUNK;
    if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y < 0 || y >= WORLD_H) return;
    if (!overwrite && chunk.get(lx, y, lz) !== 0) return;
    chunk.set(lx, y, lz, id);
  }

  placeTree(chunk, wx, baseY, wz, rng, variant = 'oak') {
    const variants = {
      oak: { min: 4, extra: 3, log: B.LOG, leaves: B.LEAVES },
      jungle: { min: 7, extra: 4, log: B.JUNGLE_LOG, leaves: B.JUNGLE_LEAVES },
      spruce: { min: 6, extra: 4, log: B.SPRUCE_LOG, leaves: B.SPRUCE_LEAVES },
      acacia: { min: 4, extra: 3, log: B.ACACIA_LOG, leaves: B.ACACIA_LEAVES },
      swamp: { min: 5, extra: 3, log: B.SWAMP_LOG, leaves: B.SWAMP_LEAVES },
    };
    const tree = variants[variant] || variants.oak;
    const trunkH = tree.min + Math.floor(rng() * tree.extra);
    for (let i = 0; i < trunkH; i++) this.putInChunk(chunk, wx, baseY + i, wz, tree.log, true);
    const topY = baseY + trunkH;
    if (variant === 'spruce') {
      for (let dy = -4; dy <= 1; dy++) {
        const r = Math.max(0, 3 - Math.floor((dy + 5) / 2));
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.55) continue;
          if (dx === 0 && dz === 0 && dy < 1) continue;
          this.putInChunk(chunk, wx + dx, topY + dy, wz + dz, tree.leaves);
        }
      }
    } else if (variant === 'acacia') {
      for (let dy = -1; dy <= 1; dy++) {
        const r = dy === 0 ? 3 : 2;
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.45) continue;
          if (dx === 0 && dz === 0 && dy < 1) continue;
          this.putInChunk(chunk, wx + dx, topY + dy, wz + dz, tree.leaves);
        }
      }
    } else {
      const radius = variant === 'jungle' ? 3 : 2;
      for (let dy = -2; dy <= 1; dy++) {
        const r = dy <= -1 ? radius : 1;
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.6) continue;
          if (dx === 0 && dz === 0 && dy < 1) continue;
          this.putInChunk(chunk, wx + dx, topY + dy, wz + dz, tree.leaves);
        }
      }
    }
    if (variant === 'oak' && rng() < 0.16) {
      const side = Math.floor(rng() * 4);
      const dx = side === 0 ? 1 : side === 1 ? -1 : 0;
      const dz = side === 2 ? 1 : side === 3 ? -1 : 0;
      const nx = wx + dx, ny = baseY + trunkH - 2, nz = wz + dz;
      const lx = nx - chunk.cx * CHUNK, lz = nz - chunk.cz * CHUNK;
      if (lx >= 0 && lx < CHUNK && lz >= 0 && lz < CHUNK && ny >= 0 && ny < WORLD_H &&
          chunk.get(lx, ny, lz) === B.LEAVES) chunk.set(lx, ny, lz, B.BEE_NEST);
    }
  }

  placeCactus(chunk, wx, baseY, wz, rng) {
    const h = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < h; i++) this.putInChunk(chunk, wx, baseY + i, wz, B.CACTUS, true);
  }

  // ================= NETHER =================
  netherSurfaceY(wx, wz) {
    return 30 + Math.floor(this.hills.fbm2(wx * 0.03, wz * 0.03, 3) * 8);
  }

  generateNether(chunk) {
    const { cx, cz } = chunk;
    const baseX = cx * CHUNK, baseZ = cz * CHUNK;
    const LAVA_LEVEL = 31;
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = baseX + lx, wz = baseZ + lz;
        const h = this.netherSurfaceY(wx, wz);
        for (let y = 0; y < WORLD_H; y++) {
          let id = 0;
          if (y === 0) id = B.BEDROCK;
          else if (y === 1) id = hash3(wx, y, wz, this.seed) < 0.7 ? B.BEDROCK : B.NETHERRACK;
          else if (y >= WORLD_H - 1) id = B.BEDROCK;
          else if (y >= WORLD_H - 3) id = hash3(wx, y, wz, this.seed) < 0.6 ? B.BEDROCK : B.NETHERRACK;
          else if (y <= h) {
            id = B.NETHERRACK;
            if (y > 2 && y < h) {
              const n1 = this.cave1.noise3(wx * 0.07, y * 0.1, wz * 0.07);
              const n2 = this.cave2.noise3(wx * 0.07 + 40, y * 0.1, wz * 0.07 + 40);
              if (n1 * n1 + n2 * n2 < 0.03) id = 0;
              else if (y < h - 2 && this.cave3.fbm3(wx * 0.04, y * 0.07, wz * 0.04, 2) > 0.42) id = 0;
            }
            // Soul sand nær lava-niveau
            if (id === B.NETHERRACK && y >= LAVA_LEVEL - 1 && y <= LAVA_LEVEL + 2 &&
                this.humid.fbm2(wx * 0.08, wz * 0.08, 2) > 0.25) id = B.SOUL_SAND;
          } else if (y <= LAVA_LEVEL) {
            id = B.LAVA;
          }
          if (id) chunk.set(lx, y, lz, id);
        }
      }
    }
    // Glowstone: lysende klumper på hule-lofter + dybe årer
    const rng = makeRNG((Math.imul(chunk.cx, 374761393) + Math.imul(chunk.cz, 668265263) + this.seed * 17) >>> 0);
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(rng() * CHUNK), z = Math.floor(rng() * CHUNK);
      const y = 4 + Math.floor(rng() * 40);
      if (chunk.get(x, y, z) === B.NETHERRACK && chunk.get(x, y - 1, z) === 0) {
        const r = 1 + Math.floor(rng() * 2);
        for (let dx = -r; dx <= r; dx++)
          for (let dy = -r; dy <= r; dy++)
            for (let dz = -r; dz <= r; dz++) {
              if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > r + 1) continue;
              const nx = x + dx, ny = y + dy, nz = z + dz;
              if (nx < 0 || nx >= CHUNK || nz < 0 || nz >= CHUNK || ny < 1 || ny >= WORLD_H - 3) continue;
              if (chunk.get(nx, ny, nz) === B.NETHERRACK) chunk.set(nx, ny, nz, B.GLOWSTONE);
            }
      }
    }
    // Kvarts og magma findes som årer i Netherrack.
    const netherVein = (id, count, size) => {
      for (let i = 0; i < count; i++) {
        let x = Math.floor(rng() * CHUNK), z = Math.floor(rng() * CHUNK);
        let y = 4 + Math.floor(rng() * 40);
        for (let s = 0; s < size; s++) {
          if (x >= 0 && x < CHUNK && z >= 0 && z < CHUNK && y >= 1 && y < WORLD_H - 3 &&
              chunk.get(x, y, z) === B.NETHERRACK) chunk.set(x, y, z, id);
          x += Math.floor(rng() * 3) - 1;
          y += Math.floor(rng() * 3) - 1;
          z += Math.floor(rng() * 3) - 1;
        }
      }
    };
    netherVein(B.QUARTZ_ORE, 14, 5);
    netherVein(B.MAGMA_BLOCK, 8, 4);
    const debrisCluster = (minY, maxY, size) => {
      let x = Math.floor(rng() * CHUNK), z = Math.floor(rng() * CHUNK);
      let y = minY + Math.floor(rng() * (maxY - minY + 1));
      for (let i = 0; i < size; i++) {
        if (x >= 0 && x < CHUNK && z >= 0 && z < CHUNK && y >= 1 && y < WORLD_H - 3 &&
            chunk.get(x, y, z) === B.NETHERRACK) {
          let exposed = false;
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            const nx = x + dx, ny = y + dy, nz = z + dz;
            if (nx < 0 || nx >= CHUNK || ny < 0 || ny >= WORLD_H || nz < 0 || nz >= CHUNK) continue;
            if (chunk.get(nx, ny, nz) === 0) { exposed = true; break; }
          }
          if (!exposed) chunk.set(x, y, z, B.ANCIENT_DEBRIS);
        }
        x += Math.floor(rng() * 3) - 1;
        y = Math.max(minY, Math.min(maxY, y + Math.floor(rng() * 3) - 1));
        z += Math.floor(rng() * 3) - 1;
      }
    };
    if (rng() < 0.55) debrisCluster(8, 24, 1 + Math.floor(rng() * 3));
    if (rng() < 0.45) debrisCluster(8, 119, 1 + Math.floor(rng() * 2));
    // Nether wart vokser på eksponerede soul sand-blocks nær lava-niveau.
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(rng() * CHUNK), z = Math.floor(rng() * CHUNK);
      const y = LAVA_LEVEL - 1 + Math.floor(rng() * 5);
      if (y >= 1 && y < WORLD_H - 2 && chunk.get(x, y, z) === B.SOUL_SAND &&
          chunk.get(x, y + 1, z) === 0 && rng() < 0.55) {
        chunk.set(x, y + 1, z, B.NETHER_WART);
      }
    }
    decorateNetherStructures(this, chunk);
  }

  // ================= END =================
  villageCenter() { return getVillageCenter(this); }
  strongholdCenter() { return getStrongholdCenter(this); }

  endIslandHeight(wx, wz) {
    return 38 + Math.floor(this.hills.fbm2(wx * 0.09, wz * 0.09, 2) * 3);
  }

  endIslandRadius(wx, wz) {
    const ang = Math.atan2(wz, wx);
    return 30 + this.hills.noise2(Math.cos(ang) * 2 + 10, Math.sin(ang) * 2 + 10) * 6;
  }

  generateEnd(chunk) {
    const { cx, cz } = chunk;
    const baseX = cx * CHUNK, baseZ = cz * CHUNK;
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = baseX + lx, wz = baseZ + lz;
        const d = Math.hypot(wx, wz);
        if (d < this.endIslandRadius(wx, wz)) {
          const h = this.endIslandHeight(wx, wz);
          for (let y = Math.max(1, h - 3); y <= h; y++) chunk.set(lx, y, lz, B.END_STONE);
        }
      }
    }
    // Drage-æg på en piedestal ved (6, 6)
    const ex = 6, ez = 6;
    if (Math.floor(ex / CHUNK) === cx && Math.floor(ez / CHUNK) === cz) {
      const h = this.endIslandHeight(ex, ez);
      const lx = ex - cx * CHUNK, lz = ez - cz * CHUNK;
      chunk.set(lx, h + 1, lz, B.END_STONE);
      chunk.set(lx, h + 2, lz, B.END_STONE);
      chunk.set(lx, h + 3, lz, B.DRAGON_EGG);
    }
    decorateEndCrystals(this, chunk);
  }
}

// ---- Skylight: kolonne-algoritme (sollys oppefra) ----
export function computeLightColumn(chunk, lx, lz) {
  let l = 15;
  for (let y = WORLD_H - 1; y >= 0; y--) {
    const id = chunk.get(lx, y, lz);
    if (id !== 0) {
      const def = BLOCKS[id];
      if (def.opaque) l = 0;
      else if (def.lightAtten > 0) l = Math.max(0, l - def.lightAtten);
    }
    chunk.setLight(lx, y, lz, l);
  }
}

export function computeLight(chunk) {
  for (let lz = 0; lz < CHUNK; lz++)
    for (let lx = 0; lx < CHUNK; lx++)
      computeLightColumn(chunk, lx, lz);
}
