// structures.js — deterministiske village/stronghold/end-structures.
// Generator kalder decorateStructures/decorateEndCrystals efter terræn; alle
// skrivninger clipses til den aktuelle chunk via Generator.putInChunk.

import { B } from './blocks.js';
import { I } from './items.js';
import { CHUNK, WORLD_H, SEA_LEVEL } from './chunk.js';
import { makeRNG } from './noise.js';

const key = (x, y, z) => x + ',' + y + ',' + z;
const inChunk = (chunk, x, z) => {
  const lx = x - chunk.cx * CHUNK, lz = z - chunk.cz * CHUNK;
  return lx >= 0 && lx < CHUNK && lz >= 0 && lz < CHUNK;
};
const nearChunk = (chunk, x, z, r) => {
  const minX = chunk.cx * CHUNK, minZ = chunk.cz * CHUNK;
  return x + r >= minX && x - r <= minX + CHUNK - 1 && z + r >= minZ && z - r <= minZ + CHUNK - 1;
};
const put = (gen, chunk, x, y, z, id) => gen.putInChunk(chunk, x, y, z, id, true);

export function getVillageCenter(gen) {
  if (gen._villageCenter) return gen._villageCenter;
  const seed = gen.seed >>> 0;
  const bx = 32 + (seed % 32), bz = 32 + ((seed >>> 5) % 32);
  const offsets = [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8], [12, 12], [-12, 12], [12, -12], [-12, -12], [20, 0], [-20, 0], [0, 20], [0, -20]];
  for (const [dx, dz] of offsets) {
    const x = bx + dx, z = bz + dz;
    const biome = gen.biomeAt(x, z), y = gen.heightAt(x, z, biome);
    const top = gen.topBlock(biome, y);
    if (y > SEA_LEVEL + 1 && y < WORLD_H - 10 && (top === B.GRASS || top === B.SAND || top === B.SNOW_GRASS || top === B.ORANGE_TERRACOTTA || top === B.PODZOL || top === B.COARSE_DIRT)) {
      gen._villageCenter = { x, y, z, biome };
      return gen._villageCenter;
    }
  }
  const y = gen.heightAt(bx, bz);
  gen._villageCenter = { x: bx, y, z: bz, biome: gen.biomeAt(bx, bz) };
  return gen._villageCenter;
}

export function getStrongholdCenter(gen) {
  if (gen._strongholdCenter) return gen._strongholdCenter;
  const seed = gen.seed >>> 0;
  gen._strongholdCenter = { x: 96 + (seed % 64), y: 12, z: -96 - ((seed >>> 6) % 64) };
  return gen._strongholdCenter;
}

function lootForVillage(seed, house) {
  const rng = makeRNG((seed ^ Math.imul(house + 1, 0x9e3779b1)) >>> 0);
  const slots = new Array(27).fill(null);
  const table = [
    { id: I.BREAD, count: 2 }, { id: I.COAL, count: 3 }, { id: I.IRON_INGOT, count: 1 },
    { id: I.WHEAT_SEEDS, count: 4 }, { id: I.APPLE, count: 2 }, { id: I.LEATHER, count: 1 },
    { id: I.REDSTONE_DUST, count: 2 }, { id: I.GOLD_NUGGET, count: 2 },
    { id: I.BEETROOT_SEEDS, count: 2 }, { id: I.MELON_SEEDS, count: 1 }, { id: I.PUMPKIN_SEEDS, count: 1 },
  ];
  const count = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < count; i++) {
    const item = table[Math.floor(rng() * table.length)];
    const slot = Math.floor(rng() * slots.length);
    slots[slot] = { id: item.id, count: Math.max(1, item.count - Math.floor(rng() * 2)) };
  }
  if (rng() < 0.18) {
    const chainmail = [I.CHAINMAIL_HELMET, I.CHAINMAIL_CHESTPLATE, I.CHAINMAIL_LEGGINGS, I.CHAINMAIL_BOOTS];
    const id = chainmail[Math.floor(rng() * chainmail.length)];
    let slot = Math.floor(rng() * slots.length);
    if (slots[slot]) slot = slots.findIndex(stack => !stack);
    if (slot >= 0) slots[slot] = { id, count: 1 };
  }
  return slots;
}

function putLoot(gen, chunk, x, y, z, slots) {
  put(gen, chunk, x, y, z, B.CHEST);
  if (!inChunk(chunk, x, z)) return;
  if (!chunk.lootContainers) chunk.lootContainers = new Map();
  chunk.lootContainers.set(key(x, y, z), slots);
}

function house(gen, chunk, v, cx, cz, index) {
  const y = v.y;
  // Gulv, vægge og tag. Døren sættes til sidst så den ikke overskrives.
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      put(gen, chunk, cx + dx, y, cz + dz, B.PLANKS);
      for (let yy = 1; yy <= 3; yy++) put(gen, chunk, cx + dx, y + yy, cz + dz, 0);
      put(gen, chunk, cx + dx, y + 4, cz + dz, index % 2 ? B.COBBLE : B.PLANKS);
      const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
      if (edge) {
        for (let yy = 1; yy <= 3; yy++) {
          const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
          put(gen, chunk, cx + dx, y + yy, cz + dz, corner ? B.LOG : B.PLANKS);
        }
      }
    }
  }
  // Vinduer og en reel døråbning mod syd.
  put(gen, chunk, cx - 2, y + 2, cz, B.GLASS);
  put(gen, chunk, cx + 2, y + 2, cz, B.GLASS);
  put(gen, chunk, cx, y + 1, cz + 2, B.DOOR_CLOSED);
  put(gen, chunk, cx, y + 2, cz + 2, 0);
  putLoot(gen, chunk, cx + 1, y + 1, cz, lootForVillage(gen.seed, index));
}

function placeVillage(gen, chunk, v) {
  const ground = v.biome === 'desert' ? B.SAND
    : v.biome === 'snow' || v.biome === 'snowy_taiga' ? B.SNOW_GRASS
    : v.biome === 'badlands' ? B.ORANGE_TERRACOTTA : B.GRASS;
  // Flad landsbyplatte og krydsende stier.
  for (let dx = -10; dx <= 10; dx++) {
    for (let dz = -10; dz <= 10; dz++) {
      const x = v.x + dx, z = v.z + dz;
      put(gen, chunk, x, v.y, z, dx === 0 || dz === 0 ? B.GRAVEL : ground);
      for (let yy = 1; yy <= 6; yy++) put(gen, chunk, x, v.y + yy, z, 0);
    }
  }
  // Brønd med vand og cobble-kant.
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      const edge = Math.max(Math.abs(dx), Math.abs(dz)) === 2;
      put(gen, chunk, v.x + dx, v.y + 1, v.z + dz, edge ? B.COBBLE : B.WATER);
    }
  }
  put(gen, chunk, v.x, v.y + 2, v.z, B.WATER);
  const houses = [[-6, -5], [5, -5], [-6, 5], [5, 5]];
  houses.forEach(([dx, dz], i) => house(gen, chunk, v, v.x + dx, v.z + dz, i));
  // Lidt belysning langs stien.
  for (const [dx, dz] of [[0, -8], [0, 8], [-8, 0], [8, 0]]) {
    put(gen, chunk, v.x + dx, v.y + 1, v.z + dz, B.TORCH);
  }
}

function placeStronghold(gen, chunk, s) {
  const y = s.y;
  // Portalrum: 11x11 med stenmure og loft.
  for (let dx = -5; dx <= 5; dx++) {
    for (let dz = -5; dz <= 5; dz++) {
      for (let yy = 0; yy <= 6; yy++) put(gen, chunk, s.x + dx, y + yy, s.z + dz, 0);
      put(gen, chunk, s.x + dx, y, s.z + dz, B.STONE_BRICKS);
      put(gen, chunk, s.x + dx, y + 6, s.z + dz, B.STONE_BRICKS);
      const wall = Math.abs(dx) === 5 || Math.abs(dz) === 5;
      if (wall) for (let yy = 1; yy <= 5; yy++) put(gen, chunk, s.x + dx, y + yy, s.z + dz, B.STONE_BRICKS);
    }
  }
  // 5x5 frame med afskårne hjørner; to eyes er allerede i rammen.
  const rng = makeRNG((gen.seed ^ 0x51f15e) >>> 0);
  let index = 0;
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      const edge = Math.max(Math.abs(dx), Math.abs(dz));
      if (edge < 2) { put(gen, chunk, s.x + dx, y + 1, s.z + dz, 0); continue; }
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) { put(gen, chunk, s.x + dx, y + 1, s.z + dz, 0); continue; }
      const filled = index < 2 || rng() < 0.08;
      put(gen, chunk, s.x + dx, y + 1, s.z + dz, filled ? B.END_PORTAL_FRAME_FILLED : B.END_PORTAL_FRAME);
      index++;
    }
  }
  // Fakler i rummet og en corridor/shaft, så strongholdet kan findes og forlades.
  for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) put(gen, chunk, s.x + dx, y + 2, s.z + dz, B.TORCH);
  const shaftX = s.x + 8, shaftZ = s.z;
  const surface = Math.max(y + 4, gen.heightAt(shaftX, shaftZ));
  for (let yy = y + 1; yy <= Math.min(WORLD_H - 2, surface + 1); yy++) {
    put(gen, chunk, shaftX, yy, shaftZ, 0);
    put(gen, chunk, shaftX + 1, yy, shaftZ, B.LADDER);
  }
  for (let dx = -1; dx <= 2; dx++) {
    for (let dz = -1; dz <= 1; dz++) put(gen, chunk, shaftX + dx, surface, shaftZ + dz, B.STONE_BRICKS);
  }
  for (let x = s.x + 5; x <= shaftX; x++) {
    put(gen, chunk, x, y, shaftZ, B.STONE_BRICKS);
    for (let yy = 1; yy <= 3; yy++) put(gen, chunk, x, y + yy, shaftZ, 0);
  }
}

export function getBastionCenter(gen) {
  if (gen._bastionCenter) return gen._bastionCenter;
  const seed = gen.seed >>> 0;
  gen._bastionCenter = { x: 64 + (seed % 64), y: 32, z: -64 - ((seed >>> 6) % 64) };
  return gen._bastionCenter;
}

function placeBastion(gen, chunk, center) {
  const { x, y, z } = center;
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
    put(gen, chunk, x + dx, y, z + dz, B.NETHER_BRICKS);
    for (let yy = 1; yy <= 4; yy++) put(gen, chunk, x + dx, y + yy, z + dz, 0);
    const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
    if (edge) for (let yy = 1; yy <= 3; yy++) {
      if (dx === 0 && dz === 3 && yy <= 2) continue;
      put(gen, chunk, x + dx, y + yy, z + dz, B.NETHER_BRICKS);
    }
    put(gen, chunk, x + dx, y + 4, z + dz, B.NETHER_BRICKS);
  }
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
    put(gen, chunk, x + dx, y + 3, z + dz, B.GLOWSTONE);
  }
  const slots = new Array(27).fill(null);
  slots[0] = { id: I.NETHERITE_UPGRADE, count: 1 };
  slots[1] = { id: I.NETHERITE_INGOT, count: 1 };
  slots[2] = { id: I.GOLD_INGOT, count: 4 };
  slots[3] = { id: B.ANCIENT_DEBRIS, count: 2 };
  slots[4] = { id: I.ENCHANTED_BOOK, count: 1, ench: { soulSpeed: 1 + ((gen.seed >>> 8) % 3) } };
  putLoot(gen, chunk, x, y + 1, z, slots);
}

export function decorateNetherStructures(gen, chunk) {
  const center = getBastionCenter(gen);
  if (nearChunk(chunk, center.x, center.z, 4)) placeBastion(gen, chunk, center);
}

export function decorateStructures(gen, chunk) {
  const village = getVillageCenter(gen);
  if (nearChunk(chunk, village.x, village.z, 12)) placeVillage(gen, chunk, village);
  const stronghold = getStrongholdCenter(gen);
  if (nearChunk(chunk, stronghold.x, stronghold.z, 12)) placeStronghold(gen, chunk, stronghold);
}

export function decorateEndCrystals(gen, chunk) {
  const pillars = [[10, 0], [-10, 0], [0, 10], [0, -10]];
  for (const [x, z] of pillars) {
    if (!nearChunk(chunk, x, z, 2)) continue;
    const h = gen.endIslandHeight(x, z);
    put(gen, chunk, x, h, z, B.END_STONE);
    for (let yy = 1; yy <= 4; yy++) put(gen, chunk, x, h + yy, z, B.OBSIDIAN);
    put(gen, chunk, x, h + 5, z, B.END_CRYSTAL);
  }
}
