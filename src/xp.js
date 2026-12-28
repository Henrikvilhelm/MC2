export const XP_ORB_VALUES = [2477, 1237, 617, 307, 149, 73, 37, 17, 11, 7, 3, 1];
export const XP_ORB_LIFETIME = 300;
export const XP_ORB_ATTRACT_RADIUS = 7.25;

let nextOrbId = 1;

export function splitXpValues(total) {
  let remaining = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  const values = [];
  while (remaining > 0) {
    const value = XP_ORB_VALUES.find(candidate => candidate <= remaining);
    values.push(value);
    remaining -= value;
  }
  return values;
}

export function createXpOrb(value, pos = [0, 0, 0], vel = [0, 0, 0]) {
  return {
    id: nextOrbId++, value, count: 1,
    pos: [pos[0], pos[1], pos[2]], vel: [vel[0], vel[1], vel[2]],
    age: 0, pickupDelay: 0.4,
  };
}

export function mergeXpOrbs(orbs, radius = 1.5) {
  for (let i = 0; i < orbs.length; i++) {
    for (let j = i + 1; j < orbs.length;) {
      const a = orbs[i], b = orbs[j];
      const distance = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]);
      if (a.value === b.value && distance <= radius) {
        a.count += b.count;
        orbs.splice(j, 1);
      } else j++;
    }
  }
  return orbs;
}

export function serializeXpOrb(orb) {
  return {
    pos: [orb.pos[0], orb.pos[1], orb.pos[2]],
    vel: [orb.vel[0], orb.vel[1], orb.vel[2]],
    value: orb.value, count: orb.count, age: orb.age, pickupDelay: orb.pickupDelay,
  };
}

export function deserializeXpOrb(o) {
  if (!o || !Array.isArray(o.pos) || o.pos.length !== 3 || !o.pos.every(Number.isFinite) ||
    !Number.isFinite(o.value) || o.value < 1) return null;
  const velocity = Array.isArray(o.vel) && o.vel.length === 3 && o.vel.every(Number.isFinite) ? o.vel : [0, 0, 0];
  const orb = createXpOrb(Math.floor(o.value), o.pos, velocity);
  orb.count = Math.max(1, Math.floor(Number.isFinite(o.count) ? o.count : 1));
  orb.age = Math.max(0, Number.isFinite(o.age) ? o.age : 0);
  orb.pickupDelay = Math.max(0, Number.isFinite(o.pickupDelay) ? o.pickupDelay : 0);
  return orb;
}
