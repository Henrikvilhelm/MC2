import { B, BLOCKS } from './blocks.js';

const DIRECTIONS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function isIceBlock(id) {
  return id === B.ICE || id === B.PACKED_ICE || id === B.BLUE_ICE;
}

export function iceSlipperiness(id) {
  if (id === B.ICE || id === B.PACKED_ICE) return 0.98;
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
  if (world.getBlock(x, y, z) !== B.WATER || !isSnowyBiome(biome)) return null;
  if (world.getBlockLight(x, y, z) >= 10 || world.getLight(x, y + 1, z) !== 15) return null;
  const exposed = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .some(([dx, dz]) => world.getBlock(x + dx, y, z + dz) !== B.WATER);
  return exposed ? B.ICE : null;
}

export function freezeWaterBlock(world, x, y, z, biome) {
  const replacement = waterFreezeReplacement(world, x, y, z, biome);
  if (replacement === null) return false;
  return world.setBlock(x, y, z, replacement);
}
