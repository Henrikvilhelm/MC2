// farming.js — crops, farmland-hydration og høst-regler.
// Blok-ID'et indeholder vækststadiet, så almindelige world edits også gemmer væksten.

import { B, BLOCKS } from './blocks.js';
import { I } from './items.js';
import { WORLD_H } from './chunk.js';

export const CROP_STAGES = 8;

export const CROP_TYPES = {
  wheat: {
    name: 'Hvede', seed: I.WHEAT_SEEDS, produce: I.WHEAT,
    stages: Array.from({ length: CROP_STAGES }, (_, i) => B[`WHEAT_CROP_${i}`]),
    minProduce: 1, maxProduce: 1, minSeeds: 1, maxSeeds: 4,
    growth: 0.18, // basis-sandsynlighed pr. sekund; MC2 er bevidst hurtigere end vanilla
  },
  carrot: {
    name: 'Gulerod', seed: I.CARROT, produce: I.CARROT,
    stages: Array.from({ length: CROP_STAGES }, (_, i) => B[`CARROT_CROP_${i}`]),
    minProduce: 1, maxProduce: 4, minSeeds: 0, maxSeeds: 0,
    growth: 0.14,
  },
  potato: {
    name: 'Kartoffel', seed: I.POTATO, produce: I.POTATO,
    stages: Array.from({ length: CROP_STAGES }, (_, i) => B[`POTATO_CROP_${i}`]),
    minProduce: 1, maxProduce: 4, minSeeds: 0, maxSeeds: 0,
    growth: 0.14,
  },
};

const CROP_BY_ID = new Map();
for (const [type, def] of Object.entries(CROP_TYPES)) {
  def.stages.forEach((id, stage) => {
    CROP_BY_ID.set(id, {
      id, type, stage, mature: stage === CROP_STAGES - 1,
      seed: def.seed, produce: def.produce,
      minProduce: def.minProduce, maxProduce: def.maxProduce,
      minSeeds: def.minSeeds, maxSeeds: def.maxSeeds,
      growth: def.growth,
    });
  });
}

export function cropInfo(id) { return CROP_BY_ID.get(id) || null; }
export function isCropBlock(id) { return CROP_BY_ID.has(id); }
export function isFarmlandBlock(id) { return id === B.FARMLAND || id === B.FARMLAND_WET; }
export function isHydratedFarmland(id) { return id === B.FARMLAND_WET; }

export function cropStageId(type, stage) {
  const def = CROP_TYPES[type];
  if (!def || stage < 0 || stage >= CROP_STAGES) return null;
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
  const drops = [{ id: info.produce, count: randomInt(info.minProduce, info.maxProduce, rng) }];
  if (info.seed !== info.produce) {
    drops.push({ id: info.seed, count: randomInt(info.minSeeds, info.maxSeeds, rng) });
  }
  return drops;
}

// Zombies er den overlevelsesvenlige kilde til de første carrots/potatoes,
// indtil village-generering findes. 2,5 % samlet chance, fordelt på tre drops.
export function zombieCropDrop(rng = Math.random) {
  if (rng() >= 0.025) return null;
  const drops = [I.CARROT, I.POTATO, I.BAKED_POTATO];
  return drops[Math.min(drops.length - 1, Math.floor(rng() * drops.length))];
}

// Vanilla hydrerer farmland fra vand op til fire blokke væk horisontalt,
// på samme niveau eller ét niveau over farmland.
export function hasWaterNearby(world, x, y, z) {
  for (let dy = 0; dy <= 1; dy++)
    for (let dx = -4; dx <= 4; dx++)
      for (let dz = -4; dz <= 4; dz++) {
        if (world.getBlock(x + dx, y + dy, z + dz) === B.WATER) return true;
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

// Returnerer true kun når blokken faktisk skiftede tilstand.
export function updateFarmlandHydration(world, x, y, z, raining = false) {
  const id = world.getBlock(x, y, z);
  if (!isFarmlandBlock(id)) return false;
  const exposedRain = raining && hasSkyAccess(world, x, y, z);
  const wet = exposedRain || hasWaterNearby(world, x, y, z);
  const target = wet ? B.FARMLAND_WET : B.FARMLAND;
  if (id === target) return false;
  world.setBlock(x, y, z, target);
  return true;
}

// Hydreret agerjord vokser 2,5x hurtigere. Chancen er pr. sekund.
export function cropGrowthChance(info, hydrated) {
  return info.growth * (hydrated ? 2.5 : 1);
}
