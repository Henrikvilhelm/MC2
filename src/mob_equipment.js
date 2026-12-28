import { I, getItemDef, toolMaxDur } from './items.js';

export const ZOMBIE_WEAPON_CHANCE = 0.15;
export const MOB_EQUIPMENT_DROP_CHANCE = 0.085;

const ZOMBIE_WEAPONS = [
  [I.WOOD_SWORD, 14], [I.WOOD_AXE, 14],
  [I.STONE_SWORD, 12], [I.STONE_AXE, 12],
  [I.IRON_SWORD, 8], [I.IRON_AXE, 8],
  [I.DIAMOND_SWORD, 1], [I.DIAMOND_AXE, 1],
];

const WEAPON_TILES = {
  wood: 'planks', stone: 'cobblestone', iron: 'iron_block', diamond: 'diamond_ore', netherite: 'netherite_block',
};

function unitRng(rng) {
  const value = rng();
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

export function randomWeaponDurability(id, rng = Math.random) {
  const max = toolMaxDur(id);
  if (!max) return null;
  return Math.max(1, Math.floor(max * (0.5 + unitRng(rng) * 0.5)));
}

export function rollZombieWeapon(rng = Math.random) {
  if (unitRng(rng) >= ZOMBIE_WEAPON_CHANCE) return null;
  const total = ZOMBIE_WEAPONS.reduce((sum, entry) => sum + entry[1], 0);
  let roll = unitRng(rng) * total;
  let id = ZOMBIE_WEAPONS[0][0];
  for (const [itemId, weight] of ZOMBIE_WEAPONS) {
    roll -= weight;
    if (roll <= 0) { id = itemId; break; }
  }
  return { id, count: 1, dur: randomWeaponDurability(id, rng) };
}

export function equipZombie(mob, rng = Math.random) {
  if (!mob || mob.type !== 'zombie') return null;
  mob.weapon = rollZombieWeapon(rng);
  return mob.weapon;
}

export function weaponFromSave(o) {
  if (!o || !Number.isFinite(o.id)) return null;
  const def = getItemDef(o.id);
  if (!def || !def.tool || !['sword', 'axe'].includes(def.tool.kind)) return null;
  const max = toolMaxDur(o.id);
  const dur = Number.isFinite(o.dur) ? Math.max(1, Math.min(max, Math.floor(o.dur))) : max;
  return { id: o.id, count: 1, dur };
}

export function mobWeaponDef(mob) {
  return mob && mob.weapon ? getItemDef(mob.weapon.id) : null;
}

export function mobAttackDamage(mob, baseDamage) {
  const def = mobWeaponDef(mob);
  return baseDamage + (def && def.tool ? def.tool.damage : 0);
}

export function mobWeaponOptions(mob) {
  const def = mobWeaponDef(mob);
  return { axe: !!(def && def.tool && def.tool.kind === 'axe') };
}

export function damageMobWeapon(mob, amount = 1) {
  if (!mob || !mob.weapon || !Number.isFinite(mob.weapon.dur) || amount <= 0) return mob && mob.weapon ? mob.weapon.dur : null;
  mob.weapon.dur = Math.max(0, mob.weapon.dur - Math.ceil(amount));
  if (mob.weapon.dur > 0) return mob.weapon.dur;
  mob.weapon = null;
  return 0;
}

export function rollMobEquipmentDrop(mob, rng = Math.random, looting = 0) {
  const level = Math.max(0, Math.floor(Number.isFinite(looting) ? looting : 0));
  const chance = Math.min(1, MOB_EQUIPMENT_DROP_CHANCE + level * 0.01);
  if (!mob || !mob.weapon || unitRng(rng) >= chance) return null;
  return { id: mob.weapon.id, count: 1, dur: randomWeaponDurability(mob.weapon.id, rng) };
}

export function mobEquipmentXp(mob, rng = Math.random) {
  if (!mob || !mob.weapon) return 0;
  return 1 + Math.floor(unitRng(rng) * 3);
}

export function mobEquipmentParts(mob) {
  const def = mobWeaponDef(mob);
  if (!def || !def.tool || !['sword', 'axe'].includes(def.tool.kind)) return [];
  const tile = WEAPON_TILES[def.tool.tier] || 'iron_block';
  if (def.tool.kind === 'axe') return [
    { off: [0.42, 1.08, -0.48], size: [0.10, 0.10, 0.90], tile: 'planks' },
    { off: [0.42, 1.28, -0.82], size: [0.38, 0.30, 0.18], tile },
  ];
  return [
    { off: [0.42, 1.12, -0.50], size: [0.11, 0.11, 0.90], tile },
    { off: [0.42, 1.12, -0.10], size: [0.36, 0.09, 0.10], tile: 'planks' },
  ];
}
