import { B, BLOCKS, isWaterBlock } from './blocks.js';
import { BOAT_BY_ITEM } from './items.js';
import { rayAABB } from './mobs.js';

export const BOAT_WIDTH = 1.375;
export const BOAT_HEIGHT = 0.5625;
export const BOAT_FORWARD_THRUST = 16;
export const BOAT_BACKWARD_THRUST = 2;
export const BOAT_TURN_TORQUE = Math.PI * 400 / 180;

let nextBoatId = 1;

export function createBoat(itemId, pos = [0, 0, 0], yaw = 0) {
  const type = BOAT_BY_ITEM[itemId];
  if (!type) return null;
  return {
    id: nextBoatId++, itemId, type: type.key,
    pos: [pos[0], pos[1], pos[2]], vel: [0, 0, 0],
    yaw, angularVel: 0, damage: 0,
    onGround: false, inWater: false, inLava: false, submerged: false,
    playerRiding: false, dead: false,
  };
}

export function boatAABB(boat, margin = 0) {
  const half = BOAT_WIDTH / 2 + margin;
  return {
    min: [boat.pos[0] - half, boat.pos[1] - margin, boat.pos[2] - half],
    max: [boat.pos[0] + half, boat.pos[1] + BOAT_HEIGHT + margin, boat.pos[2] + half],
  };
}

export function boatRenderParts(boat) {
  const tile = BOAT_BY_ITEM[boat.itemId] ? BOAT_BY_ITEM[boat.itemId].tile : 'planks';
  return [
    { off: [0, 0.08, 0], size: [1.05, 0.12, 1.55], tile },
    { off: [-0.55, 0.32, 0], size: [0.12, 0.48, 1.65], tile },
    { off: [0.55, 0.32, 0], size: [0.12, 0.48, 1.65], tile },
    { off: [0, 0.32, -0.78], size: [1.1, 0.48, 0.12], tile },
    { off: [0, 0.32, 0.78], size: [1.1, 0.48, 0.12], tile },
  ];
}

function areaHasSolid(world, aabb) {
  const minX = Math.floor(aabb.min[0]), maxX = Math.floor(aabb.max[0]);
  const minY = Math.floor(aabb.min[1]), maxY = Math.floor(aabb.max[1]);
  const minZ = Math.floor(aabb.min[2]), maxZ = Math.floor(aabb.max[2]);
  for (let y = minY; y <= maxY; y++) for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
    const id = world.getBlock(x, y, z);
    if (!id || !BLOCKS[id] || !BLOCKS[id].solid) continue;
    if (aabb.max[0] <= x || aabb.min[0] >= x + 1 ||
        aabb.max[1] <= y || aabb.min[1] >= y + 1 ||
        aabb.max[2] <= z || aabb.min[2] >= z + 1) continue;
    return true;
  }
  return false;
}

export function canPlaceBoat(world, pos) {
  return !areaHasSolid(world, boatAABB({ pos }));
}

function boatBlockSurface(id) {
  if (id === B.ICE || id === B.PACKED_ICE) return { friction: 0.4, slipperiness: 0.98 };
  if (id === B.BLUE_ICE) return { friction: 0.22, slipperiness: 0.989 };
  if (id === B.SLIME_BLOCK) return { friction: 4, slipperiness: 0.8 };
  if (id && BLOCKS[id] && BLOCKS[id].solid) return { friction: 8, slipperiness: 0.6 };
  return { friction: 2, slipperiness: 0.9 };
}

export function boatSurface(world, pos) {
  const x = Math.floor(pos[0]), z = Math.floor(pos[2]);
  const centerId = world.getBlock(x, Math.floor(pos[1] + 0.2), z);
  const supportY = Math.floor(pos[1] - 0.15);
  const belowId = world.getBlock(x, supportY, z);
  const inWater = isWaterBlock(centerId);
  const inLava = centerId === B.LAVA;
  const submerged = isWaterBlock(world.getBlock(x, Math.floor(pos[1] + BOAT_HEIGHT), z));
  const half = BOAT_WIDTH / 2;
  let frictionTotal = 0, slipperinessTotal = 0, supports = 0;
  for (let sx = Math.floor(pos[0] - half); sx <= Math.floor(pos[0] + half); sx++) {
    for (let sz = Math.floor(pos[2] - half); sz <= Math.floor(pos[2] + half); sz++) {
      const id = world.getBlock(sx, supportY, sz);
      if (!id || !BLOCKS[id] || !BLOCKS[id].solid) continue;
      const surface = boatBlockSurface(id);
      frictionTotal += surface.friction;
      slipperinessTotal += surface.slipperiness;
      supports++;
    }
  }
  let friction = supports ? frictionTotal / supports : 2;
  let slipperiness = supports ? slipperinessTotal / supports : 0.9;
  if (inWater) {
    friction = submerged ? 16 : 2;
    slipperiness = submerged ? 0.45 : 0.9;
  }
  return { inWater, inLava, submerged, belowId, friction, supports, slipperiness };
}

function moveBoatAxis(boat, world, dt, axis) {
  const delta = boat.vel[axis] * dt;
  if (!delta) return;
  boat.pos[axis] += delta;
  const aabb = boatAABB(boat);
  const minX = Math.floor(aabb.min[0]), maxX = Math.floor(aabb.max[0]);
  const minY = Math.floor(aabb.min[1]), maxY = Math.floor(aabb.max[1]);
  const minZ = Math.floor(aabb.min[2]), maxZ = Math.floor(aabb.max[2]);
  const half = BOAT_WIDTH / 2;
  for (let y = minY; y <= maxY; y++) for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
    const id = world.getBlock(x, y, z);
    if (!id || !BLOCKS[id] || !BLOCKS[id].solid) continue;
    const current = boatAABB(boat);
    if (current.max[0] <= x || current.min[0] >= x + 1 ||
        current.max[1] <= y || current.min[1] >= y + 1 ||
        current.max[2] <= z || current.min[2] >= z + 1) continue;
    if (axis === 0) {
      boat.pos[0] = delta > 0 ? x - half - 0.0001 : x + 1 + half + 0.0001;
      boat.vel[0] = 0;
    } else if (axis === 1) {
      if (delta > 0) boat.pos[1] = y - BOAT_HEIGHT - 0.0001;
      else {
        boat.pos[1] = y + 1 + 0.0001;
        boat.onGround = true;
      }
      boat.vel[1] = 0;
    } else {
      boat.pos[2] = delta > 0 ? z - half - 0.0001 : z + 1 + half + 0.0001;
      boat.vel[2] = 0;
    }
  }
}

export function tickBoat(boat, dt, world, input = {}) {
  if (!boat || boat.dead || !Number.isFinite(dt) || dt <= 0) return boat;
  const surface = boatSurface(world, boat.pos);
  const drag = Math.pow(surface.slipperiness, dt * 20);
  boat.vel[0] *= drag; boat.vel[2] *= drag; boat.angularVel *= drag;
  const forward = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
  if (forward) {
    const thrust = (forward > 0 ? BOAT_FORWARD_THRUST : BOAT_BACKWARD_THRUST) * forward * dt;
    boat.vel[0] += Math.sin(boat.yaw) * thrust;
    boat.vel[2] -= Math.cos(boat.yaw) * thrust;
  }
  const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  boat.angularVel += turn * BOAT_TURN_TORQUE * dt;
  boat.yaw += boat.angularVel * dt;
  const submerged = surface.submerged;
  boat.vel[1] -= 24 * dt;
  if (surface.inWater) {
    boat.vel[1] += (submerged ? 36 : 24) * dt;
    boat.vel[1] *= Math.exp(-4 * dt);
    boat.vel[1] = Math.max(-3, Math.min(3, boat.vel[1]));
  } else boat.vel[1] = Math.max(-55, boat.vel[1]);
  if (surface.inLava) boat.damage += 40 * dt;
  boat.inWater = surface.inWater; boat.inLava = surface.inLava; boat.submerged = submerged; boat.onGround = false;
  moveBoatAxis(boat, world, dt, 0);
  moveBoatAxis(boat, world, dt, 1);
  moveBoatAxis(boat, world, dt, 2);
  boat.damage = Math.max(0, boat.damage - 20 * dt);
  return boat;
}

export function damageBoat(boat, amount, creative = false) {
  if (creative) {
    boat.damage = 41;
    return true;
  }
  boat.damage += Math.max(0, Number.isFinite(amount) ? amount : 0) * 10;
  return boat.damage > 40;
}

export function canMobBoardBoat(mob) {
  if (!mob || mob.dead || mob.boatId != null || !mob.def) return false;
  const width = mob.def.width * (mob.scale || 1);
  if (width > BOAT_WIDTH) return false;
  if (mob.isBaby) return true;
  if (['bat', 'dragon', 'ghast', 'spider'].includes(mob.type)) return false;
  if (mob.type === 'slime' && (mob.scale || 1) > 1) return false;
  return true;
}

export function raycastBoats(boats, origin, dir, maxDist) {
  let best = null;
  for (const boat of boats || []) {
    if (boat.dead) continue;
    const aabb = boatAABB(boat, 0.1);
    const t = rayAABB(origin, dir, aabb.min, aabb.max);
    if (t !== null && t >= 0 && t <= maxDist && (!best || t < best.t)) best = { boat, t };
  }
  return best;
}

export function findBoatDismount(world, boat, dir) {
  const length = Math.hypot(dir[0], dir[2]);
  const dx = length > 0.001 ? dir[0] / length : Math.sin(boat.yaw);
  const dz = length > 0.001 ? dir[2] / length : -Math.cos(boat.yaw);
  const candidates = [[dx, dz], [-dz, dx], [dz, -dx], [-dx, -dz]];
  const y = boat.pos[1] + BOAT_HEIGHT + 0.05;
  for (const [xDirection, zDirection] of candidates) {
    const x = boat.pos[0] + xDirection * 1.25, z = boat.pos[2] + zDirection * 1.25;
    const aabb = {
      min: [x - 0.3, y, z - 0.3], max: [x + 0.3, y + 1.8, z + 0.3],
    };
    if (!areaHasSolid(world, aabb)) return [x, y, z];
  }
  return [boat.pos[0], boat.pos[1] + BOAT_HEIGHT + 0.1, boat.pos[2]];
}

export function serializeBoat(boat) {
  return {
    id: boat.id, itemId: boat.itemId,
    pos: [boat.pos[0], boat.pos[1], boat.pos[2]],
    vel: [boat.vel[0], boat.vel[1], boat.vel[2]],
    yaw: boat.yaw, angularVel: boat.angularVel, damage: boat.damage,
  };
}

export function deserializeBoat(o) {
  if (!o || !BOAT_BY_ITEM[o.itemId] || !Array.isArray(o.pos) || o.pos.length !== 3 ||
      !o.pos.every(Number.isFinite)) return null;
  const boat = createBoat(o.itemId, o.pos, Number.isFinite(o.yaw) ? o.yaw : 0);
  if (Number.isFinite(o.id) && o.id >= 1) {
    boat.id = Math.floor(o.id);
    nextBoatId = Math.max(nextBoatId, boat.id + 1);
  }
  if (Array.isArray(o.vel) && o.vel.length === 3 && o.vel.every(Number.isFinite)) boat.vel = [...o.vel];
  boat.angularVel = Number.isFinite(o.angularVel) ? o.angularVel : 0;
  boat.damage = Math.max(0, Number.isFinite(o.damage) ? o.damage : 0);
  return boat;
}
