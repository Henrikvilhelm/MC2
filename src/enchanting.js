// enchanting.js — ren XP-, enchantment-, armor- og anvil-logik uden DOM/WebGL.

import { B } from './blocks.js';
import { I, getItemDef, toolMaxDur } from './items.js';

export const MAX_BOOKSHELVES = 15;
export const MAX_ANVIL_COST = 39;

export function xpForLevel(level) {
  const l = Math.max(0, Math.floor(level));
  if (l <= 15) return l * l + 6 * l;
  if (l <= 30) return 2.5 * l * l - 40.5 * l + 360;
  return 4.5 * l * l - 162.5 * l + 2220;
}

export function levelFromXp(total) {
  let level = 0;
  const xp = Math.max(0, Number.isFinite(total) ? total : 0);
  while (level < 1000 && xpForLevel(level + 1) <= xp) level++;
  return level;
}

export function xpProgress(total) {
  const xp = Math.max(0, Number.isFinite(total) ? total : 0);
  const level = levelFromXp(xp);
  const start = xpForLevel(level);
  return { level, progress: xp - start, next: xpForLevel(level + 1) - start };
}

export const ENCHANTMENTS = {
  sharpness: { name: 'Skarphed', maxLevel: 5, anvilCost: 1 },
  knockback: { name: 'Knockback', maxLevel: 2, anvilCost: 2 },
  looting: { name: 'Looting', maxLevel: 3, anvilCost: 2 },
  efficiency: { name: 'Effektivitet', maxLevel: 5, anvilCost: 1 },
  unbreaking: { name: 'Ubrydelighed', maxLevel: 3, anvilCost: 2 },
  protection: { name: 'Beskyttelse', maxLevel: 4, anvilCost: 1 },
  blastProtection: { name: 'Eksplosionsbeskyttelse', maxLevel: 4, anvilCost: 4 },
  fireProtection: { name: 'Brandbeskyttelse', maxLevel: 4, anvilCost: 2 },
  projectileProtection: { name: 'Projektilbeskyttelse', maxLevel: 4, anvilCost: 2 },
  featherFalling: { name: 'Fjerfald', maxLevel: 4, anvilCost: 2 },
  depthStrider: { name: 'Depth Strider', maxLevel: 3, anvilCost: 4 },
  aquaAffinity: { name: 'Aqua Affinity', maxLevel: 1, anvilCost: 4 },
  infinity: { name: 'Infinity', maxLevel: 1, anvilCost: 8 },
  frostWalker: { name: 'Frost Walker', maxLevel: 2, anvilCost: 4, treasure: true },
  soulSpeed: { name: 'Soul Speed', maxLevel: 3, anvilCost: 8, treasure: true },
  silkTouch: { name: 'Silk Touch', maxLevel: 1, anvilCost: 4, treasure: true },
  mending: { name: 'Mending', maxLevel: 1, anvilCost: 4, treasure: true },
};

export const PROTECTION_EPF = {
  protection: 1,
  blastProtection: 2,
  fireProtection: 2,
  projectileProtection: 2,
  featherFalling: 3,
};

export const GENERAL_PROTECTION_ENCHANTMENTS = [
  'protection', 'blastProtection', 'fireProtection', 'projectileProtection',
];

export const BOOTS_EXCLUSIVE_ENCHANTMENTS = ['frostWalker', 'depthStrider', 'soulSpeed'];
export const BOW_EXCLUSIVE_ENCHANTMENTS = ['infinity', 'mending'];

export const PROTECTION_CAUSES = {
  eksplosion: ['blastProtection'],
  explosion: ['blastProtection'],
  arrow: ['projectileProtection'],
  fireball: ['projectileProtection'],
  small_fireball: ['projectileProtection', 'fireProtection'],
  lava: ['fireProtection'],
  magma_block: ['fireProtection'],
  fire: ['fireProtection'],
  campfire: ['fireProtection'],
  fald: ['featherFalling'],
  fall: ['featherFalling'],
};

export function cloneStack(stack) {
  if (!stack) return null;
  return { ...stack, ...(stack.ench ? { ench: { ...stack.ench } } : {}) };
}

export function enchLevel(stack, id) {
  return stack && stack.ench && Number.isFinite(stack.ench[id]) ? stack.ench[id] : 0;
}

export function applyMending(stacks, points, random = Math.random) {
  const xp = Math.max(0, Math.floor(Number.isFinite(points) ? points : 0));
  if (!xp) return { xp: 0, used: 0, repaired: 0, stack: null };
  const candidates = (stacks || []).filter(stack => {
    if (!stack || enchLevel(stack, 'mending') <= 0 || !Number.isFinite(stack.dur)) return false;
    const maxDur = toolMaxDur(stack.id);
    return maxDur > 0 && stack.dur < maxDur;
  });
  if (!candidates.length) return { xp, used: 0, repaired: 0, stack: null };
  const index = Math.max(0, Math.min(candidates.length - 1, Math.floor(random() * candidates.length)));
  const stack = candidates[index];
  const missing = toolMaxDur(stack.id) - stack.dur;
  const used = Math.min(xp, Math.ceil(missing / 2));
  const repaired = Math.min(missing, used * 2);
  stack.dur += repaired;
  return { xp: xp - used, used, repaired, stack };
}

export function canEnchant(itemId, enchId) {
  const enchant = ENCHANTMENTS[enchId];
  const def = getItemDef(itemId);
  if (!enchant || !def) return false;
  if (itemId === I.BOOK) return true; // Almindelig bog kan blive til enchanted book.
  if (itemId === I.ENCHANTED_BOOK) return false;
  const kind = def.tool && def.tool.kind;
  if (enchId === 'sharpness') return kind === 'sword' || kind === 'axe';
  if (enchId === 'knockback' || enchId === 'looting') return kind === 'sword';
  if (enchId === 'efficiency') return ['pickaxe', 'axe', 'shovel'].includes(kind);
  if (enchId === 'unbreaking') return !!def.armor || toolMaxDur(itemId) > 0;
  if (['protection', 'blastProtection', 'fireProtection', 'projectileProtection'].includes(enchId)) return !!def.armor;
  if (enchId === 'aquaAffinity') return def.armor && def.armor.slot === 'helmet';
  if (enchId === 'infinity') return kind === 'bow';
  if (['featherFalling', 'frostWalker', 'depthStrider', 'soulSpeed'].includes(enchId)) return def.armor && def.armor.slot === 'boots';
  if (enchId === 'silkTouch') return ['pickaxe', 'axe', 'shovel', 'hoe', 'shears'].includes(kind);
  if (enchId === 'mending') return toolMaxDur(itemId) > 0;
  return false;
}

export function compatibleEnchantments(itemId, includeTreasure = false) {
  return Object.keys(ENCHANTMENTS).filter(id =>
    (includeTreasure || !ENCHANTMENTS[id].treasure) && canEnchant(itemId, id));
}

export function withEnchantment(stack, id, level) {
  const out = cloneStack(stack);
  const max = ENCHANTMENTS[id] ? ENCHANTMENTS[id].maxLevel : 0;
  if (!out || !max) return out;
  out.ench = { ...(out.ench || {}), [id]: Math.max(1, Math.min(max, Math.floor(level))) };
  return out;
}

// Deterministiske tilbud: tre niveauer af intern power, men spillerens pris er
// 1/2/3 levels og 1/2/3 lapis som i vanilla-UI'et.
export function getEnchantOffers(stack, bookshelves) {
  if (!stack || (stack.ench && Object.keys(stack.ench).length)) return [];
  const compatible = compatibleEnchantments(stack.id);
  if (!compatible.length) return [];
  const books = Math.max(0, Math.min(MAX_BOOKSHELVES, Math.floor(bookshelves || 0)));
  const base = Math.min(30, 4 + books * 2);
  return [0.5, 0.75, 1].map((factor, i) => {
    const power = Math.max(1, Math.floor(base * factor));
    // Bøger roterer tilbuddene, så også Protection kan opnås i survival.
    const offset = stack.id === I.BOOK ? Math.floor(books * compatible.length / (MAX_BOOKSHELVES + 1)) : 0;
    const ench = compatible[(i + offset) % compatible.length];
    const max = ENCHANTMENTS[ench].maxLevel;
    const level = Math.max(1, Math.min(max, 1 + Math.floor(power / 6)));
    return { ench, level, power, costLevels: i + 1, lapis: i + 1 };
  });
}

// Bookshelves i 5x5-ringen, på samme eller én højde over bordet. Der skal være
// luft mellem bord og reol. Optællingen stopper ved vanilla-maksimum 15.
export function countBookshelves(world, x, y, z) {
  let count = 0;
  for (let dy = 0; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== 2) continue;
    if (world.getBlock(x + dx, y + dy, z + dz) !== B.BOOKSHELF) continue;
    const sx = Math.sign(dx), sz = Math.sign(dz);
    if (world.getBlock(x + sx, y, z + sz) !== 0 || world.getBlock(x + sx, y + 1, z + sz) !== 0) continue;
    count++;
    if (count >= MAX_BOOKSHELVES) return MAX_BOOKSHELVES;
  }
  return count;
}

export function sharpnessBonus(stack) {
  const level = enchLevel(stack, 'sharpness');
  return level > 0 ? 0.5 * level + 0.5 : 0;
}

export function knockbackMultipliers(level) {
  const value = Math.max(0, Number.isFinite(level) ? level : 0);
  return {
    horizontal: (1.552 + 2.586 * value) / 1.552,
    vertical: value > 0 ? 1 / 0.8125 : 1,
  };
}

export function efficiencyMultiplier(stack) {
  const level = enchLevel(stack, 'efficiency');
  return level > 0 ? level * level + 1 : 1;
}

export function depthStriderMultiplier(level) {
  const efficiency = Math.min(1, Math.max(0, (Number.isFinite(level) ? level : 0) / 3));
  return 0.6 + 0.4 * efficiency;
}

export function submergedMiningTimeMultiplier(level) {
  const value = Math.max(0, Number.isFinite(level) ? level : 0);
  return 5 / (1 + 4 * value);
}

export function soulSandSpeedMultiplier(level) {
  const value = Number.isFinite(level) ? level : 0;
  return value > 0 ? 1.3 + 0.105 * value : 0.5809;
}

export function soulSpeedDurabilityChance(stack) {
  const unbreaking = Math.max(0, enchLevel(stack, 'unbreaking'));
  return 0.04 * (0.6 + 0.4 / (unbreaking + 1));
}

// Return true hvis durability skal bruges. Unbreaking III giver 75% chance
// til at undgå tab, svarende til omtrent fire gange længere levetid.
export function rollDurability(stack, random = Math.random) {
  const level = enchLevel(stack, 'unbreaking');
  if (level > 0 && random() < level / (level + 1)) return false;
  return true;
}

export function armorStats(armor) {
  let points = 0, protection = 0, toughness = 0, knockbackResistance = 0;
  const specialProtectionEpf = {
    blastProtection: 0, fireProtection: 0, projectileProtection: 0, featherFalling: 0,
  };
  let blastProtectionLevels = 0;
  for (const stack of Object.values(armor || {})) {
    if (!stack) continue;
    const def = getItemDef(stack.id);
    if (def.armor) {
      points += def.armor.points || 0;
      toughness += def.armor.toughness || 0;
      knockbackResistance += def.armor.knockbackResistance || 0;
    }
    protection += enchLevel(stack, 'protection');
    for (const id of Object.keys(specialProtectionEpf)) {
      const level = enchLevel(stack, id);
      specialProtectionEpf[id] += level * PROTECTION_EPF[id];
      if (id === 'blastProtection') blastProtectionLevels += level;
    }
  }
  return {
    points, protection, toughness, specialProtectionEpf,
    knockbackResistance: Math.min(1, knockbackResistance),
    explosionKnockbackResistance: Math.min(1, blastProtectionLevels * 0.15),
    armorMultiplier: 1 - Math.min(0.8, points * 0.04),
    protectionMultiplier: 1 - Math.min(0.8, protection * 0.04),
  };
}

export function armorDamageMultiplier(amount, stats) {
  const damage = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const points = Math.min(30, Math.max(0, stats.points || 0));
  const toughness = Math.min(20, Math.max(0, stats.toughness || 0));
  const defense = Math.min(20, Math.max(points / 5, points - 4 * damage / (toughness + 8)));
  return 1 - defense / 25;
}

export function protectionMultiplierForCause(stats, cause = '') {
  let epf = stats.protection || 0;
  for (const id of PROTECTION_CAUSES[cause] || []) {
    epf += (stats.specialProtectionEpf && stats.specialProtectionEpf[id]) || 0;
  }
  return 1 - Math.min(20, Math.max(0, epf)) / 25;
}

export function reduceIncomingDamage(amount, armor, cause = '') {
  const stats = armorStats(armor);
  return amount * armorDamageMultiplier(amount, stats) * protectionMultiplierForCause(stats, cause);
}

export function mobExperience(type) {
  const rewards = {
    pig: 1, sheep: 1, cow: 1, chicken: 1, rabbit: 1, bat: 1, wolf: 1,
    zombie: 5, skeleton: 5, spider: 5, creeper: 5, slime: 2, enderman: 5,
    magma: 4, blaze: 10, ghast: 5, zombified_piglin: 5, dragon: 500,
    villager: 0, fox: 1, ocelot: 1, panda: 1, turtle: 1,
  };
  return rewards[type] ?? 3;
}

export function oreExperience(id, random = Math.random) {
  const ranges = { [B.COAL_ORE]: [0, 2], [B.DIAMOND_ORE]: [3, 7], [B.EMERALD_ORE]: [3, 7], [B.REDSTONE_ORE]: [4, 5], [B.LAPIS_ORE]: [2, 5], [B.QUARTZ_ORE]: [2, 5] };
  const range = ranges[id];
  if (!range) return 0;
  return range[0] + Math.floor(random() * (range[1] - range[0] + 1));
}

function mergeEnchants(target, sacrifice) {
  const ench = { ...(target.ench || {}) };
  let cost = 0;
  for (const [id, rawLevel] of Object.entries(sacrifice.ench || {})) {
    const def = ENCHANTMENTS[id];
    const level = Math.floor(rawLevel);
    if (!def || level <= 0) continue;
    if (target.id !== I.ENCHANTED_BOOK && !canEnchant(target.id, id)) continue;
    const exclusiveGroup = GENERAL_PROTECTION_ENCHANTMENTS.includes(id) ? GENERAL_PROTECTION_ENCHANTMENTS :
      (BOOTS_EXCLUSIVE_ENCHANTMENTS.includes(id) ? BOOTS_EXCLUSIVE_ENCHANTMENTS :
        (BOW_EXCLUSIVE_ENCHANTMENTS.includes(id) ? BOW_EXCLUSIVE_ENCHANTMENTS : null));
    if (exclusiveGroup) {
      for (const existing of exclusiveGroup) {
        if (existing !== id) delete ench[existing];
      }
    }
    const old = ench[id] || 0;
    const merged = old === level ? Math.min(def.maxLevel, old + 1) : Math.max(old, level);
    if (merged !== old) {
      ench[id] = merged;
      cost += merged * def.anvilCost;
    }
  }
  return { ench, cost };
}

function finishQuote(quote) {
  if (quote.cost > MAX_ANVIL_COST) return { ...quote, valid: false, tooExpensive: true, reason: 'Too Expensive!' };
  return quote;
}

// Returnerer et komplet tilbud uden at ændre input-stacks. Output-klik i main
// foretager den transaktionelle forbrugs-/level-opdatering.
export function anvilQuote(target, sacrifice) {
  if (!target) return { valid: false, reason: 'Læg et item i venstre slot', cost: 0, result: null };
  if (!sacrifice) return { valid: false, reason: 'Læg materiale eller offer i højre slot', cost: 0, result: null };
  const targetDef = getItemDef(target.id);
  const maxDur = toolMaxDur(target.id);

  // Materiale-reparation: én enhed heler op til 25% af maks-holdbarhed.
  if (maxDur > 0 && target.dur != null && target.dur < maxDur && sacrifice.id === targetDef.repairItem) {
    const quarter = Math.max(1, Math.ceil(maxDur * 0.25));
    const missing = maxDur - target.dur;
    const units = Math.min(sacrifice.count, Math.ceil(missing / quarter));
    if (units <= 0) return { valid: false, reason: 'Ingen reparation nødvendig', cost: 0, result: null };
    const result = cloneStack(target);
    result.dur = Math.min(maxDur, target.dur + units * quarter);
    result.priorWork = (target.priorWork || 0) * 2 + 1;
    return finishQuote({ valid: true, kind: 'repair', units, cost: units + (target.priorWork || 0), result, reason: '' });
  }

  const bookOffer = sacrifice.id === I.ENCHANTED_BOOK && target.id !== I.BOOK && target.id !== I.ENCHANTED_BOOK;
  if (sacrifice.id !== target.id && !bookOffer) return { valid: false, reason: 'Items kan ikke kombineres', cost: 0, result: null };
  if (target.count !== 1 || sacrifice.count !== 1) return { valid: false, reason: 'Kun ét item ad gangen', cost: 0, result: null };

  const result = cloneStack(target);
  const merged = mergeEnchants(target, sacrifice);
  result.ench = merged.ench;
  let cost = merged.cost + (target.priorWork || 0) + (sacrifice.priorWork || 0);
  let changed = merged.cost > 0;

  if (sacrifice.id === target.id && maxDur > 0 && (target.dur != null || sacrifice.dur != null)) {
    // Begge restdurabilities tælles med; bonus må ikke erstatte dem.
    const oldDur = target.dur ?? maxDur;
    const combined = Math.min(maxDur, oldDur + (sacrifice.dur ?? maxDur) + Math.floor(maxDur * 0.12));
    if (combined > oldDur) {
      result.dur = combined;
      changed = true;
    }
  }
  // To fulde, ufortryllede items er no-op og må ikke koste levels/priorWork.
  if (changed && sacrifice.id === target.id && maxDur > 0) cost += 2;
  if (!changed) return { valid: false, reason: 'Kombinationen tilføjer intet', cost: 0, result: null };
  result.priorWork = Math.max(target.priorWork || 0, sacrifice.priorWork || 0) * 2 + 1;
  return finishQuote({ valid: true, kind: bookOffer ? 'book' : 'combine', units: 1, cost, result, reason: '' });
}
