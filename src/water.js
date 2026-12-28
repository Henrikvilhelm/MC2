import {
  BLOCKS, isWaterBlock, isWaterSource, isFallingWater, waterLevel, waterBlockId,
} from './blocks.js';
import { CHUNK, WORLD_H } from './chunk.js';

export const WATER_TICK_INTERVAL = 0.25;
export const WATER_MAX_LEVEL = 7;
export const WATER_TICK_RADIUS = 64;
export const WATER_MAX_CELLS_PER_TICK = 512;
export const WATER_SWIM_UP_SPEED = 4.2;
export const WATER_SWIM_DOWN_SPEED = 3.5;
export const WATER_SINK_SPEED = 0.8;
export const WATER_SURFACE_BUOYANCY_SPEED = 0.6;

const WATER_ACTIVE_RESPONSE = 12;
const WATER_IDLE_RESPONSE = 4;

export function waterVerticalVelocity(current, dt, input = {}) {
  const step = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const active = !!(input.jump || input.sneak);
  const target = input.jump ? WATER_SWIM_UP_SPEED :
    input.sneak ? -WATER_SWIM_DOWN_SPEED :
      input.headInWater ? -WATER_SINK_SPEED : WATER_SURFACE_BUOYANCY_SPEED;
  const response = active ? WATER_ACTIVE_RESPONSE : WATER_IDLE_RESPONSE;
  return current + (target - current) * Math.min(1, step * response);
}

const HORIZONTAL = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIRECTIONS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

function posKey(x, y, z) {
  return x + ',' + y + ',' + z;
}

function readBlock(world, x, y, z) {
  if (y < 0 || y >= WORLD_H) return null;
  const chunk = world.getChunk(Math.floor(x / CHUNK), Math.floor(z / CHUNK));
  if (!chunk || !chunk.generated) return null;
  return world.getBlock(x, y, z);
}

function canDisplace(id) {
  if (id === 0) return true;
  const def = BLOCKS[id];
  return !!def && !def.solid && !def.liquid && def.targetable && def.hardness !== Infinity;
}

export function queueWaterUpdate(world, x, y, z) {
  if (!world.waterUpdates) world.waterUpdates = new Set();
  world.waterUpdates.add(posKey(x, y, z));
}

export function queueWaterUpdates(world, x, y, z, oldId, newId) {
  if (isWaterBlock(oldId) || isWaterBlock(newId)) queueWaterUpdate(world, x, y, z);
  for (const [dx, dy, dz] of DIRECTIONS) {
    if (isWaterBlock(readBlock(world, x + dx, y + dy, z + dz))) {
      queueWaterUpdate(world, x + dx, y + dy, z + dz);
    }
  }
}

function desiredWaterId(world, x, y, z, id) {
  if (isWaterSource(id)) return id;
  const above = readBlock(world, x, y + 1, z);
  if (isWaterBlock(above)) return waterBlockId(waterLevel(above), true);
  let best = WATER_MAX_LEVEL + 1;
  for (const [dx, dz] of HORIZONTAL) {
    const neighbor = readBlock(world, x + dx, y, z + dz);
    if (isWaterBlock(neighbor)) best = Math.min(best, waterLevel(neighbor) + 1);
  }
  return best <= WATER_MAX_LEVEL ? waterBlockId(best) : 0;
}

function setWater(world, x, y, z, id) {
  if (!world.setBlock(x, y, z, id)) return false;
  queueWaterUpdate(world, x, y, z);
  return true;
}

export function tickWaterCell(world, x, y, z) {
  const current = readBlock(world, x, y, z);
  if (!isWaterBlock(current)) return 0;
  let changed = 0;
  const desired = desiredWaterId(world, x, y, z, current);
  if (desired !== current) {
    if (!setWater(world, x, y, z, desired)) return 0;
    changed++;
  }
  const id = readBlock(world, x, y, z);
  if (!isWaterBlock(id)) return changed;
  const below = readBlock(world, x, y - 1, z);
  if (below === null) return changed;
  if (canDisplace(below)) {
    if (setWater(world, x, y - 1, z, waterBlockId(waterLevel(id), true))) changed++;
    return changed;
  }
  const nextLevel = waterLevel(id) + 1;
  if (nextLevel > WATER_MAX_LEVEL) return changed;
  for (const [dx, dz] of HORIZONTAL) {
    const nx = x + dx, nz = z + dz;
    const target = readBlock(world, nx, y, nz);
    if (target === null) continue;
    if (canDisplace(target)) {
      if (setWater(world, nx, y, nz, waterBlockId(nextLevel))) changed++;
    } else if (isWaterBlock(target) && !isWaterSource(target) && !isFallingWater(target) &&
      waterLevel(target) > nextLevel) {
      if (setWater(world, nx, y, nz, waterBlockId(nextLevel))) changed++;
    }
  }
  return changed;
}

export function tickWaterFlow(world, center = [0, 0], maxCells = WATER_MAX_CELLS_PER_TICK) {
  if (!world || !world.waterUpdates) return 0;
  const pending = [...world.waterUpdates].reverse();
  let processed = 0, changed = 0;
  for (const key of pending) {
    const parts = key.split(',').map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) {
      world.waterUpdates.delete(key);
      continue;
    }
    const [x, y, z] = parts;
    if (Math.abs(x - center[0]) > WATER_TICK_RADIUS || Math.abs(z - center[1]) > WATER_TICK_RADIUS) continue;
    if (processed >= maxCells) break;
    world.waterUpdates.delete(key);
    if (readBlock(world, x, y, z) === null) continue;
    processed++;
    changed += tickWaterCell(world, x, y, z);
  }
  return changed;
}
