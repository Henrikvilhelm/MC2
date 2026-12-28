import { B } from './blocks.js';

export const COPPER_STAGES = [B.COPPER_BLOCK, B.EXPOSED_COPPER, B.WEATHERED_COPPER, B.OXIDIZED_COPPER];
export const WAXED_COPPER_STAGES = [
  B.WAXED_COPPER_BLOCK, B.WAXED_EXPOSED_COPPER, B.WAXED_WEATHERED_COPPER, B.WAXED_OXIDIZED_COPPER,
];
export const COPPER_OXIDATION_CHANCE = 0.0008;

const COPPER_BY_ID = new Map();
for (let stage = 0; stage < COPPER_STAGES.length; stage++) {
  const id = COPPER_STAGES[stage];
  const waxedId = WAXED_COPPER_STAGES[stage];
  COPPER_BY_ID.set(id, {
    id, stage, waxed: false, unwaxedId: id, waxedId,
    nextId: stage + 1 < COPPER_STAGES.length ? COPPER_STAGES[stage + 1] : null,
  });
  COPPER_BY_ID.set(waxedId, {
    id: waxedId, stage, waxed: true, unwaxedId: id, waxedId, nextId: null,
  });
}

export function copperInfo(id) { return COPPER_BY_ID.get(id) || null; }
export function isCopperBlock(id) { return COPPER_BY_ID.has(id); }

export function waxCopperBlock(id) {
  const info = copperInfo(id);
  return info && !info.waxed ? info.waxedId : null;
}

export function scrapeCopperBlock(id) {
  const info = copperInfo(id);
  if (!info) return null;
  if (info.waxed) return info.unwaxedId;
  return info.stage > 0 ? COPPER_STAGES[info.stage - 1] : null;
}

export function tickCopperOxidation(world, x, y, z, rng = Math.random, step = 1) {
  const info = copperInfo(world.getBlock(x, y, z));
  if (!info || info.waxed || !info.nextId) return false;
  const chance = Math.min(1, Math.max(0, COPPER_OXIDATION_CHANCE * step));
  if (chance <= 0 || rng() >= chance) return false;
  return world.setBlock(x, y, z, info.nextId);
}
