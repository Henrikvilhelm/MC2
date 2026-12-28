import { isWaterBlock } from './blocks.js';
import { I } from './items.js';
import { ENCHANTMENTS } from './enchanting.js';

export const FISHING_LOOT = {
  fish: [
    { id: I.RAW_COD, weight: 60 },
    { id: I.RAW_SALMON, weight: 25 },
    { id: I.TROPICAL_FISH, weight: 2 },
    { id: I.PUFFERFISH, weight: 13 },
  ],
  junk: [
    { id: I.BOWL, weight: 10 },
    { id: I.LEATHER, weight: 10 },
    { id: I.LEATHER_BOOTS, weight: 10 },
    { id: I.BONE, weight: 10 },
    { id: I.WATER_BOTTLE, weight: 10 },
    { id: I.STRING, weight: 5 },
    { id: I.STICK, weight: 5 },
    { id: I.INK_SAC, weight: 1 },
    { id: I.FISHING_ROD, weight: 2 },
  ],
  treasure: [
    { id: I.NAME_TAG, weight: 1 },
    { id: I.SADDLE, weight: 1 },
    { id: I.BOW, weight: 1 },
    { id: I.FISHING_ROD, weight: 1 },
    { id: I.ENCHANTED_BOOK, weight: 1 },
  ],
};

export function randomFishingDelay(rng = Math.random, openWater = true) {
  const max = openWater ? 20 : 30;
  return 5 + rng() * (max - 5);
}

export function rollFishingLoot(rng = Math.random) {
  const categoryRoll = rng() * 100;
  const category = categoryRoll < 85 ? 'fish' : categoryRoll < 95 ? 'junk' : 'treasure';
  const table = FISHING_LOOT[category];
  const total = table.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng() * total;
  let selected = table[table.length - 1];
  for (const entry of table) {
    roll -= entry.weight;
    if (roll <= 0) { selected = entry; break; }
  }
  const result = { category, id: selected.id, count: selected.count || 1 };
  if (selected.id === I.ENCHANTED_BOOK) {
    const ids = ['protection', 'sharpness', 'efficiency', 'unbreaking', 'looting', 'infinity', 'knockback', 'depthStrider', 'frostWalker', 'aquaAffinity', 'silkTouch', 'mending'];
    const id = ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))];
    result.ench = { [id]: 1 + Math.floor(rng() * ENCHANTMENTS[id].maxLevel) };
  }
  return result;
}

export function canFishAt(world, x, y, z) {
  return isWaterBlock(world.getBlock(x, y, z)) && world.getBlock(x, y + 1, z) === 0;
}
