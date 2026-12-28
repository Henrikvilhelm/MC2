// farming.js — crops, farmland-hydration og høst-regler.
// Blok-ID'et indeholder vækststadiet, så almindelige world edits også gemmer væksten.

import { B, BLOCKS, isWaterBlock } from './blocks.js';
import { I } from './items.js';
import { WORLD_H } from './chunk.js';

export const CROP_STAGES = 8;

export const CROP_TYPES = {
  wheat: {
    name: 'Hvede', seed: I.WHEAT_SEEDS, produce: I.WHEAT,
    stages: Array.from({ length: CROP_STAGES }, (_, i) => B[`WHEAT_CROP_${i}`]),
    minProduce: 1, maxProduce: 1, minSeeds: 1, maxSeeds: 4, growth: 0.18,
  },
  carrot: {
    name: 'Gulerod', seed: I.CARROT, produce: I.CARROT,
    stages: Array.from({ length: CROP_STAGES }, (_, i) => B[`CARROT_CROP_${i}`]),
    minProduce: 1, maxProduce: 4, minSeeds: 0, maxSeeds: 0, growth: 0.14,
  },
  potato: {
    name: 'Kartoffel', seed: I.POTATO, produce: I.POTATO,
    stages: Array.from({ length: CROP_STAGES }, (_, i) => B[`POTATO_CROP_${i}`]),
    minProduce: 1, maxProduce: 4, minSeeds: 0, maxSeeds: 0, growth: 0.14,
  },
  beetroot: {
    name: 'Rødbede', seed: I.BEETROOT_SEEDS, produce: I.BEETROOT,
    stages: Array.from({ length: 4 }, (_, i) => B[`BEETROOT_CROP_${i}`]),
    minProduce: 1, maxProduce: 2, minSeeds: 0, maxSeeds: 3, growth: 0.16,
  },
  nether_wart: {
    name: 'Nether vorte', seed: I.NETHER_WART, produce: I.NETHER_WART,
    stages: [B.NETHER_WART_CROP_0, B.NETHER_WART_CROP_1, B.NETHER_WART_CROP_2, B.NETHER_WART],
    minProduce: 1, maxProduce: 4, minSeeds: 0, maxSeeds: 0, growth: 0.08,
    soil: 'soul_sand', minLight: 0,
  },
  melon: {
    name: 'Melonstængel', seed: I.MELON_SEEDS, produce: I.MELON_SLICE, fruit: B.MELON, stem: true,
    stages: Array.from({ length: 8 }, (_, i) => B[`MELON_STEM_CROP_${i}`]),
    minProduce: 0, maxProduce: 0, minSeeds: 1, maxSeeds: 3, growth: 0.1,
  },
  pumpkin: {
    name: 'Græskarstængel', seed: I.PUMPKIN_SEEDS, produce: B.PUMPKIN, fruit: B.PUMPKIN, stem: true,
    stages: Array.from({ length: 8 }, (_, i) => B[`PUMPKIN_STEM_CROP_${i}`]),
    minProduce: 0, maxProduce: 0, minSeeds: 1, maxSeeds: 3, growth: 0.1,
  },
};

const CROP_BY_ID = new Map();
for (const [type, def] of Object.entries(CROP_TYPES)) {
  def.stages.forEach((id, stage) => {
    CROP_BY_ID.set(id, {
      id, type, stage, mature: stage === def.stages.length - 1,
      seed: def.seed, produce: def.produce,
      minProduce: def.minProduce, maxProduce: def.maxProduce,
      minSeeds: def.minSeeds, maxSeeds: def.maxSeeds,
      growth: def.growth, stem: !!def.stem, fruit: def.fruit || null,
      soil: def.soil || 'farmland', minLight: def.minLight ?? 9,
    });
  });
}

export function cropInfo(id) { return CROP_BY_ID.get(id) || null; }
export function isCropBlock(id) { return CROP_BY_ID.has(id); }
export function isFarmlandBlock(id) { return !!BLOCKS[id]?.farmland; }
export function farmlandMoisture(id) { return isFarmlandBlock(id) ? BLOCKS[id].moisture : -1; }
export function farmlandBlockForMoisture(level) {
  const moisture = Number.isFinite(level) ? Math.max(0, Math.min(7, Math.floor(level))) : 0;
  if (moisture === 0) return B.FARMLAND;
  if (moisture === 7) return B.FARMLAND_WET;
  return B[`FARMLAND_MOISTURE_${moisture}`];
}
export const FARMLAND_BLOCK_IDS = Array.from({ length: 8 }, (_, level) => farmlandBlockForMoisture(level));
export function isHydratedFarmland(id) { return farmlandMoisture(id) > 0; }
export function cropSoilMatches(info, id) {
  return info && (info.soil === 'soul_sand' ? id === B.SOUL_SAND : isFarmlandBlock(id));
}

export function sugarCaneBaseY(world, x, y, z) {
  let baseY = y;
  while (baseY > 0 && y - baseY < 3 && world.getBlock(x, baseY - 1, z) === B.SUGAR_CANE) baseY--;
  return baseY;
}

export function sugarCaneHeight(world, x, baseY, z) {
  let height = 0;
  while (height < 4 && world.getBlock(x, baseY + height, z) === B.SUGAR_CANE) height++;
  return height;
}

export function sugarCaneHasWater(world, x, baseY, z) {
  const soilY = baseY - 1;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (isWaterBlock(world.getBlock(x + dx, soilY, z + dz)) || isWaterBlock(world.getBlock(x + dx, baseY, z + dz))) return true;
  }
  return false;
}

export function cropStageId(type, stage) {
  const def = CROP_TYPES[type];
  if (!def || stage < 0 || stage >= def.stages.length) return null;
  return def.stages[stage];
}

function randomInt(min, max, rng) {
  if (max <= min) return min;
  return Math.min(max, min + Math.floor(rng() * (max - min + 1)));
}

// Umodne crops giver én plante/frø. Moden hvede giver 1 wheat + 1-4 seeds;
// modne carrots/potatoes giver 1-4 af afgrøden, som også kan genplantes.
export function cropDrops(id, rng = Math.random) {
  const info = cropInfo(id);
  if (!info) return [];
  if (!info.mature) return [{ id: info.seed, count: 1 }];
  if (info.stem) return [{ id: info.seed, count: randomInt(info.minSeeds, info.maxSeeds, rng) }];
  const drops = [{ id: info.produce, count: randomInt(info.minProduce, info.maxProduce, rng) }];
  if (info.seed !== info.produce) {
    drops.push({ id: info.seed, count: randomInt(info.minSeeds, info.maxSeeds, rng) });
  }
  if (info.type === 'potato' && rng() < 0.02) drops.push({ id: I.POISONOUS_POTATO, count: 1 });
  return drops;
}

// Zombies er den overlevelsesvenlige kilde til de første carrots/potatoes,
// indtil village-generering findes. 2,5 % samlet chance, fordelt på tre drops.
export function zombieCropDrop(rng = Math.random, looting = 0) {
  const level = Math.max(0, Math.floor(Number.isFinite(looting) ? looting : 0));
  if (rng() >= Math.min(1, 0.025 + level * 0.01)) return null;
  const drops = [I.CARROT, I.POTATO, I.BAKED_POTATO];
  return drops[Math.min(drops.length - 1, Math.floor(rng() * drops.length))];
}

// Vanilla hydrerer farmland fra vand op til fire blokke væk horisontalt,
// på samme niveau eller ét niveau over farmland.
export function hasWaterNearby(world, x, y, z) {
  for (let dy = 0; dy <= 1; dy++)
    for (let dx = -4; dx <= 4; dx++)
      for (let dz = -4; dz <= 4; dz++) {
        if (isWaterBlock(world.getBlock(x + dx, y + dy, z + dz))) return true;
      }
  return false;
}

// Regn skal have en faktisk åben vej opad. Lys alene er ikke nok: glas slipper
// lys igennem, men skal stadig blokere regn. Crops er ikke solide og blokerer ikke.
export function hasSkyAccess(world, x, y, z) {
  for (let yy = y + 1; yy < WORLD_H; yy++) {
    const id = world.getBlock(x, yy, z);
    const def = BLOCKS[id];
    if (def && (def.solid || def.liquid)) return false;
  }
  return true;
}

function hasFarmlandHydration(world, x, y, z, raining) {
  return (raining && hasSkyAccess(world, x, y, z)) || hasWaterNearby(world, x, y, z);
}

// Ny hydrering springer direkte til niveau 7. Udtørring håndteres separat,
// så et enkelt hydration-tjek ikke nulstiller fugtigheden uden vand.
export function updateFarmlandHydration(world, x, y, z, raining = false) {
  const id = world.getBlock(x, y, z);
  if (!isFarmlandBlock(id) || !hasFarmlandHydration(world, x, y, z, raining) || id === B.FARMLAND_WET) return false;
  return world.setBlock(x, y, z, B.FARMLAND_WET);
}

export function tickFarmlandMoisture(world, x, y, z, raining = false, rng = Math.random, step = 1) {
  const id = world.getBlock(x, y, z);
  if (!isFarmlandBlock(id)) return false;
  if (hasFarmlandHydration(world, x, y, z, raining)) return updateFarmlandHydration(world, x, y, z, raining);
  const moisture = farmlandMoisture(id);
  const chance = Math.min(1, Math.max(0, 0.08 * step));
  if (moisture <= 0 || chance <= 0 || rng() >= chance) return false;
  return world.setBlock(x, y, z, farmlandBlockForMoisture(moisture - 1));
}

export function farmlandTrampleChance(fallHeight) {
  if (!Number.isFinite(fallHeight) || fallHeight <= 0.5) return 0;
  return Math.min(1, fallHeight - 0.5);
}

// Hydreret agerjord vokser 2,5x hurtigere. Chancen er pr. sekund.
export function cropGrowthChance(info, hydrated) {
  return info.growth * (hydrated ? 2.5 : 1);
}
