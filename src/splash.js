import { getItemDef } from './items.js';

export function splashPotionInfo(id) {
  const def = getItemDef(id);
  if (!def.splashPotion) return null;
  return { id, baseId: def.basePotion, potion: def.splashPotion, color: def.color };
}

export function splashEffectScale(distance, direct = false) {
  if (direct) return 1;
  const d = Number.isFinite(distance) ? Math.max(0, distance) : 4;
  return d >= 4 ? 0 : 1 - d / 4;
}

export function scaledSplashEffect(potion, distance, direct = false) {
  if (!potion) return null;
  const scale = splashEffectScale(distance, direct);
  if (scale <= 0) return null;
  if (potion.instantHeal) return { instantHeal: potion.instantHeal * scale };
  const duration = Math.round(potion.duration * scale * 20) / 20;
  if (duration <= 1) return null;
  return { effect: potion.effect, duration, amplifier: potion.amplifier || 0 };
}

export function distanceToAABB(point, aabb) {
  const dx = Math.max(aabb.min[0] - point[0], 0, point[0] - aabb.max[0]);
  const dy = Math.max(aabb.min[1] - point[1], 0, point[1] - aabb.max[1]);
  const dz = Math.max(aabb.min[2] - point[2], 0, point[2] - aabb.max[2]);
  return Math.hypot(dx, dy, dz);
}

export function isUndeadMob(type) {
  return type === 'zombie' || type === 'skeleton' || type === 'zombified_piglin';
}
