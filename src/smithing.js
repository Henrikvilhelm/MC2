import { I, toolMaxDur } from './items.js';
import { cloneStack } from './enchanting.js';

export const SMITHING_SLOTS = { TEMPLATE: 0, BASE: 1, ADDITION: 2, OUTPUT: 3 };

export const SMITHING_UPGRADES = {
  [I.DIAMOND_PICKAXE]: I.NETHERITE_PICKAXE,
  [I.DIAMOND_AXE]: I.NETHERITE_AXE,
  [I.DIAMOND_SHOVEL]: I.NETHERITE_SHOVEL,
  [I.DIAMOND_SWORD]: I.NETHERITE_SWORD,
  [I.DIAMOND_HOE]: I.NETHERITE_HOE,
  [I.DIAMOND_HELMET]: I.NETHERITE_HELMET,
  [I.DIAMOND_CHESTPLATE]: I.NETHERITE_CHESTPLATE,
  [I.DIAMOND_LEGGINGS]: I.NETHERITE_LEGGINGS,
  [I.DIAMOND_BOOTS]: I.NETHERITE_BOOTS,
};

export function smithingUpgradeId(itemId) {
  return SMITHING_UPGRADES[itemId] || 0;
}

export function smithingQuote(template, base, addition) {
  if (!template || template.id !== I.NETHERITE_UPGRADE || template.count < 1) {
    return { valid: false, cost: 0, result: null, reason: 'Placér en Netherite Upgrade-skabelon' };
  }
  if (!base || !smithingUpgradeId(base.id)) {
    return { valid: false, cost: 0, result: null, reason: 'Kun diamond-værktøj og -rustning kan opgraderes' };
  }
  if (base.count !== 1) {
    return { valid: false, cost: 0, result: null, reason: 'Kun ét item kan opgraderes ad gangen' };
  }
  if (!addition || addition.id !== I.NETHERITE_INGOT || addition.count < 1) {
    return { valid: false, cost: 0, result: null, reason: 'Tilføj en netherite-barre som materiale' };
  }
  const result = cloneStack(base);
  result.id = smithingUpgradeId(base.id);
  result.count = 1;
  const maxDur = toolMaxDur(result.id);
  if (Number.isFinite(base.dur)) result.dur = Math.min(maxDur, base.dur);
  else if (maxDur > 0) result.dur = maxDur;
  return { valid: true, cost: 0, result, reason: '' };
}
