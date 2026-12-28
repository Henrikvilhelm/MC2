import { B, BLOCKS, isWaterBlock, isWaterSource } from './blocks.js';

const DIRECTIONS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function isIceBlock(id) {
  return id === B.ICE || id === B.PACKED_ICE || id === B.BLUE_ICE || id === B.FROSTED_ICE;
}

export function iceSlipperiness(id) {
  if (id === B.ICE || id === B.PACKED_ICE || id === B.FROSTED_ICE) return 0.98;
  if (id === B.BLUE_ICE) return 0.989;
  return null;
}

export function slideMomentum(previous, desired, dt, slipperiness, response = 0) {
  const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const base = previous * Math.pow(slipperiness, step * 20);
  const blend = Math.min(1, Math.max(0, response) * step);
  return base + (desired - base) * blend;
}

export function iceBreakReplacement(world, x, y, z, dim = 'overworld') {
  if (dim === 'nether') return 0;
  const below = world.getBlock(x, y - 1, z);
  const def = BLOCKS[below];
  return def && (def.solid || def.liquid) ? B.WATER : 0;
}

export function iceMeltReplacement(world, x, y, z, dim = 'overworld') {
  if (world.getBlock(x, y, z) !== B.ICE) return null;
  const exposed = DIRECTIONS.some(([dx, dy, dz]) => world.getBlockLight(x + dx, y + dy, z + dz) > 11);
  if (!exposed) return null;
  return dim === 'nether' ? 0 : B.WATER;
}

export function meltIceBlock(world, x, y, z, dim = 'overworld') {
  const replacement = iceMeltReplacement(world, x, y, z, dim);
  if (replacement === null) return false;
  return world.setBlock(x, y, z, replacement);
}

export const WATER_FREEZE_CHANCE = 0.05;

export function isSnowyBiome(biome) {
  return biome === 'snow' || biome === 'snowy_taiga';
}

export function waterFreezeReplacement(world, x, y, z, biome) {
  if (!isWaterSource(world.getBlock(x, y, z)) || !isSnowyBiome(biome)) return null;
  if (world.getBlockLight(x, y, z) >= 10 || world.getLight(x, y + 1, z) !== 15) return null;
  const exposed = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .some(([dx, dz]) => !isWaterBlock(world.getBlock(x + dx, y, z + dz)));
  return exposed ? B.ICE : null;
}

export function freezeWaterBlock(world, x, y, z, biome) {
  const replacement = waterFreezeReplacement(world, x, y, z, biome);
  if (replacement === null) return false;
  return world.setBlock(x, y, z, replacement);
}

export function frostWalkerRadius(level) {
  const value = Math.floor(Number.isFinite(level) ? level : 0);
  return value > 0 ? Math.min(16, 2 + value) : 0;
}

export function freezeWaterAround(world, cx, y, cz, level, allowed = null) {
  const radius = frostWalkerRadius(level);
  if (!radius) return 0;
  let changed = 0;
  for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++) {
    if (dx * dx + dz * dz > radius * radius) continue;
    const x = cx + dx, z = cz + dz;
    if (!isWaterBlock(world.getBlock(x, y, z)) || world.getBlock(x, y + 1, z) !== 0) continue;
    if (allowed && !allowed(x, y, z)) continue;
    if (world.setBlock(x, y, z, B.FROSTED_ICE)) changed++;
  }
  return changed;
}

export function frostedIceAge(world, x, y, z) {
  if (world.getBlock(x, y, z) !== B.FROSTED_ICE || !world.frostedIceAges) return 0;
  return world.frostedIceAges.get(posKey(x, y, z)) || 0;
}

function posKey(x, y, z) {
  return x + ',' + y + ',' + z;
}

export function setFrostedIceAge(world, x, y, z, age) {
  if (world.getBlock(x, y, z) !== B.FROSTED_ICE) return false;
  const value = Math.max(0, Math.min(3, Math.floor(Number.isFinite(age) ? age : 0)));
  const key = posKey(x, y, z);
  if (!world.frostedIce) world.frostedIce = new Map();
  if (!world.frostedIceAges) world.frostedIceAges = new Map();
  world.frostedIce.set(key, value);
  world.frostedIceAges.set(key, value);
  return true;
}

export function frostedIceNeighborCount(world, x, y, z) {
  let count = 0;
  for (const [dx, dy, dz] of DIRECTIONS) {
    if (world.getBlock(x + dx, y + dy, z + dz) === B.FROSTED_ICE) count++;
  }
  return count;
}

export function ageAdjacentFrostedIce(world, x, y, z, dim = 'overworld') {
  let melted = 0;
  for (const [dx, dy, dz] of DIRECTIONS) {
    const nx = x + dx, ny = y + dy, nz = z + dz;
    if (world.getBlock(nx, ny, nz) !== B.FROSTED_ICE) continue;
    const age = frostedIceAge(world, nx, ny, nz) + 1;
    if (age >= 4 || frostedIceNeighborCount(world, nx, ny, nz) < 2) {
      if (world.setBlock(nx, ny, nz, dim === 'nether' ? 0 : B.WATER)) melted++;
    } else setFrostedIceAge(world, nx, ny, nz, age);
  }
  return melted;
}

export function meltFrostedIceBlock(world, x, y, z, dim = 'overworld') {
  if (world.getBlock(x, y, z) !== B.FROSTED_ICE) return false;
  if (!world.setBlock(x, y, z, dim === 'nether' ? 0 : B.WATER)) return false;
  ageAdjacentFrostedIce(world, x, y, z, dim);
  return true;
}

export function tickFrostedIceBlock(world, x, y, z, dim = 'overworld', rng = Math.random, step = 1) {
  if (world.getBlock(x, y, z) !== B.FROSTED_ICE) return false;
  const age = frostedIceAge(world, x, y, z);
  if (world.getLight(x, y, z) <= 11 - age) return false;
  const randomAge = rng() < Math.min(1, Math.max(0, step) / 3);
  if (!randomAge && frostedIceNeighborCount(world, x, y, z) >= 4) return false;
  if (age >= 3) return meltFrostedIceBlock(world, x, y, z, dim);
  return setFrostedIceAge(world, x, y, z, age + 1);
}
