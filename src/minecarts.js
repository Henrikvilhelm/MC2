import { B, BLOCKS } from './blocks.js';
import { I } from './items.js';
import { rayAABB } from './mobs.js';

export const MINECART_WIDTH = 0.75;
export const MINECART_HEIGHT = 0.75;
export const MINECART_MAX_SPEED = 12;
export const MINECART_MAX_DAMAGE = 6;
export const RAIL_HEIGHT = 0.125;

let nextMinecartId = 1;

export function railAxis(id) {
  if (id === B.RAIL_X) return 0;
  if (id === B.RAIL_Z) return 2;
  return null;
}

export function railPlacementId(world, x, y, z, look = [0, 0, -1]) {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const axis = railAxis(world.getBlock(x + dx, y, z + dz));
    if (axis !== null) return axis === 0 ? B.RAIL_X : B.RAIL_Z;
  }
  return Math.abs(look[0]) > Math.abs(look[2]) ? B.RAIL_X : B.RAIL_Z;
}

export function createMinecart(pos = [0, 0, 0], yaw = 0) {
  return {
    id: nextMinecartId++, itemId: I.MINECART,
    pos: [pos[0], pos[1], pos[2]], vel: [0, 0, 0], yaw,
    damage: 0, onGround: false, onRail: false, playerRiding: false, dead: false,
  };
}

export function minecartAABB(cart, margin = 0) {
  const half = MINECART_WIDTH / 2 + margin;
  return {
    min: [cart.pos[0] - half, cart.pos[1] - margin, cart.pos[2] - half],
    max: [cart.pos[0] + half, cart.pos[1] + MINECART_HEIGHT + margin, cart.pos[2] + half],
  };
}

export function minecartRenderParts() {
  return [
    { off: [0, 0.16, 0], size: [0.75, 0.18, 1.0], tile: 'iron_block' },
    { off: [-0.36, 0.40, 0], size: [0.12, 0.46, 1.05], tile: 'iron_block' },
    { off: [0.36, 0.40, 0], size: [0.12, 0.46, 1.05], tile: 'iron_block' },
    { off: [0, 0.40, -0.48], size: [0.75, 0.46, 0.12], tile: 'iron_block' },
    { off: [0, 0.40, 0.48], size: [0.75, 0.46, 0.12], tile: 'iron_block' },
  ];
}

export function minecartSurface(world, pos) {
  const x = Math.floor(pos[0]), y = Math.floor(pos[1] + 0.2), z = Math.floor(pos[2]);
  const id = world.getBlock(x, y, z), axis = railAxis(id);
  return axis === null ? null : { x, y, z, id, axis };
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

export function canPlaceMinecart(world, pos) {
  return !areaHasSolid(world, minecartAABB({ pos }));
}

function moveMinecartAxis(cart, world, dt, axis) {
  const delta = cart.vel[axis] * dt;
  if (!delta) return;
  cart.pos[axis] += delta;
  const half = MINECART_WIDTH / 2;
  const aabb = minecartAABB(cart);
  const minX = Math.floor(aabb.min[0]), maxX = Math.floor(aabb.max[0]);
  const minY = Math.floor(aabb.min[1]), maxY = Math.floor(aabb.max[1]);
  const minZ = Math.floor(aabb.min[2]), maxZ = Math.floor(aabb.max[2]);
  for (let y = minY; y <= maxY; y++) for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
    const id = world.getBlock(x, y, z);
    if (!id || !BLOCKS[id] || !BLOCKS[id].solid) continue;
    const current = minecartAABB(cart);
    if (current.max[0] <= x || current.min[0] >= x + 1 ||
        current.max[1] <= y || current.min[1] >= y + 1 ||
        current.max[2] <= z || current.min[2] >= z + 1) continue;
    if (axis === 0) {
      cart.pos[0] = delta > 0 ? x - half - 0.0001 : x + 1 + half + 0.0001;
      cart.vel[0] = 0;
    } else if (axis === 1) {
      if (delta > 0) cart.pos[1] = y - MINECART_HEIGHT - 0.0001;
      else {
        cart.pos[1] = y + 1 + 0.0001;
        cart.onGround = true;
      }
      cart.vel[1] = 0;
    } else {
      cart.pos[2] = delta > 0 ? z - half - 0.0001 : z + 1 + half + 0.0001;
      cart.vel[2] = 0;
    }
  }
}

function updateMinecartYaw(cart, axis) {
  if (axis === 0 && Math.abs(cart.vel[0]) > 0.05) cart.yaw = cart.vel[0] > 0 ? Math.PI / 2 : -Math.PI / 2;
  if (axis === 2 && Math.abs(cart.vel[2]) > 0.05) cart.yaw = cart.vel[2] > 0 ? Math.PI : 0;
}

export function tickMinecart(cart, dt, world, input = {}) {
  if (!cart || cart.dead || !Number.isFinite(dt) || dt <= 0) return cart;
  const surface = minecartSurface(world, cart.pos);
  const drag = Math.pow(surface ? 0.995 : 0.98, dt * 20);
  cart.vel[0] *= drag; cart.vel[2] *= drag;
  cart.onRail = !!surface;
  cart.onGround = false;
  if (surface) {
    const axis = surface.axis, other = axis === 0 ? 2 : 0;
    cart.vel[other] = 0;
    const forward = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    if (forward) {
      const direction = axis === 0 ? (Math.sin(cart.yaw) >= 0 ? 1 : -1) : (-Math.cos(cart.yaw) >= 0 ? 1 : -1);
      cart.vel[axis] += forward * direction * (forward > 0 ? 6 : 3) * dt;
      cart.vel[axis] = Math.max(-MINECART_MAX_SPEED, Math.min(MINECART_MAX_SPEED, cart.vel[axis]));
    }
    const center = axis === 0 ? surface.z + 0.5 : surface.x + 0.5;
    cart.pos[other] += (center - cart.pos[other]) * Math.min(1, dt * 12);
    cart.pos[1] = surface.y + RAIL_HEIGHT;
    cart.vel[1] = 0;
    cart.onGround = true;
    updateMinecartYaw(cart, axis);
  } else {
    cart.vel[1] = Math.max(-55, cart.vel[1] - 24 * dt);
  }
  moveMinecartAxis(cart, world, dt, 0);
  moveMinecartAxis(cart, world, dt, 1);
  moveMinecartAxis(cart, world, dt, 2);
  return cart;
}

export function damageMinecart(cart, amount, creative = false) {
  if (creative) {
    cart.damage = MINECART_MAX_DAMAGE;
    return true;
  }
  cart.damage += Math.max(0, Number.isFinite(amount) ? amount : 0);
  return cart.damage >= MINECART_MAX_DAMAGE;
}

export function raycastMinecarts(carts, origin, dir, maxDist) {
  let best = null;
  for (const cart of carts || []) {
    if (cart.dead) continue;
    const aabb = minecartAABB(cart, 0.1);
    const t = rayAABB(origin, dir, aabb.min, aabb.max);
    if (t !== null && t >= 0 && t <= maxDist && (!best || t < best.t)) best = { cart, t };
  }
  return best;
}

export function findMinecartDismount(world, cart, dir) {
  const length = Math.hypot(dir[0], dir[2]);
  const dx = length > 0.001 ? dir[0] / length : Math.sin(cart.yaw);
  const dz = length > 0.001 ? dir[2] / length : -Math.cos(cart.yaw);
  const candidates = [[dx, dz], [-dz, dx], [dz, -dx], [-dx, -dz]];
  const y = cart.pos[1] + MINECART_HEIGHT + 0.05;
  for (const [xDirection, zDirection] of candidates) {
    const x = cart.pos[0] + xDirection, z = cart.pos[2] + zDirection;
    const aabb = { min: [x - 0.3, y, z - 0.3], max: [x + 0.3, y + 1.8, z + 0.3] };
    if (!areaHasSolid(world, aabb)) return [x, y, z];
  }
  return [cart.pos[0], cart.pos[1] + MINECART_HEIGHT + 0.1, cart.pos[2]];
}

export function serializeMinecart(cart) {
  return {
    id: cart.id, itemId: cart.itemId,
    pos: [cart.pos[0], cart.pos[1], cart.pos[2]],
    vel: [cart.vel[0], cart.vel[1], cart.vel[2]],
    yaw: cart.yaw, damage: cart.damage,
  };
}

export function deserializeMinecart(o) {
  if (!o || o.itemId !== I.MINECART || !Array.isArray(o.pos) || o.pos.length !== 3 || !o.pos.every(Number.isFinite)) return null;
  const cart = createMinecart(o.pos, Number.isFinite(o.yaw) ? o.yaw : 0);
  if (Number.isFinite(o.id) && o.id >= 1) {
    cart.id = Math.floor(o.id);
    nextMinecartId = Math.max(nextMinecartId, cart.id + 1);
  }
  if (Array.isArray(o.vel) && o.vel.length === 3 && o.vel.every(Number.isFinite)) cart.vel = [...o.vel];
  cart.damage = Math.max(0, Number.isFinite(o.damage) ? o.damage : 0);
  return cart;
}
