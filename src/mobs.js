// mobs.js — dyr (gris, får, ko, kylling) og zombier med simpel AI, fysik og kollision

import { vec3 } from './math.js';
import { BLOCKS, B, isSolid } from './blocks.js';
import { WORLD_H, CHUNK } from './chunk.js';

// Model: liste af kasser. off = centrum ift. mob-origin (fødder), size = mål i blokke.
// leg: ben med gang-animation (0/1 = fase) · arm: zombie-arm pegende frem · faceTile: tekstur på front (-Z)
export const MOB_TYPES = {
  pig: {
    name: 'Gris', width: 0.9, height: 0.9, health: 10, speed: 1.3, passive: true,
    drop: { id: 128, count: 2 }, // rå svinekoteletter
    parts: [
      { off: [0, 0.55, 0], size: [0.9, 0.6, 1.2], tile: 'pig' },
      { off: [0, 0.6, -0.78], size: [0.5, 0.5, 0.5], tile: 'pig' },
      { off: [-0.3, 0.15, -0.4], size: [0.25, 0.3, 0.25], tile: 'pig', leg: 0 },
      { off: [0.3, 0.15, -0.4], size: [0.25, 0.3, 0.25], tile: 'pig', leg: 1 },
      { off: [-0.3, 0.15, 0.4], size: [0.25, 0.3, 0.25], tile: 'pig', leg: 1 },
      { off: [0.3, 0.15, 0.4], size: [0.25, 0.3, 0.25], tile: 'pig', leg: 0 },
    ],
  },
  sheep: {
    name: 'Får', width: 0.9, height: 1.0, health: 8, speed: 1.15, passive: true,
    drop: { id: 132, count: 1 }, // råt fårekød
    parts: [
      { off: [0, 0.62, 0], size: [0.9, 0.7, 1.1], tile: 'wool' },
      { off: [0, 0.78, -0.72], size: [0.42, 0.45, 0.45], tile: 'wool' },
      { off: [-0.28, 0.175, -0.35], size: [0.22, 0.35, 0.22], tile: 'wool', leg: 0 },
      { off: [0.28, 0.175, -0.35], size: [0.22, 0.35, 0.22], tile: 'wool', leg: 1 },
      { off: [-0.28, 0.175, 0.35], size: [0.22, 0.35, 0.22], tile: 'wool', leg: 1 },
      { off: [0.28, 0.175, 0.35], size: [0.22, 0.35, 0.22], tile: 'wool', leg: 0 },
    ],
  },
  cow: {
    name: 'Ko', width: 0.9, height: 1.1, health: 10, speed: 1.1, passive: true,
    drop: { id: 126, count: 2 }, // råt oksekød
    drop2: { id: 139, count: 1 }, // læder
    parts: [
      { off: [0, 0.68, 0], size: [0.9, 0.7, 1.3], tile: 'cow' },
      { off: [0, 0.82, -0.82], size: [0.45, 0.45, 0.5], tile: 'cow' },
      { off: [-0.3, 0.2, -0.45], size: [0.25, 0.4, 0.25], tile: 'cow', leg: 0 },
      { off: [0.3, 0.2, -0.45], size: [0.25, 0.4, 0.25], tile: 'cow', leg: 1 },
      { off: [-0.3, 0.2, 0.45], size: [0.25, 0.4, 0.25], tile: 'cow', leg: 1 },
      { off: [0.3, 0.2, 0.45], size: [0.25, 0.4, 0.25], tile: 'cow', leg: 0 },
    ],
  },
  chicken: {
    name: 'Kylling', width: 0.5, height: 0.75, health: 4, speed: 1.0, passive: true,
    drop: { id: 130, count: 1 }, // rå kylling
    drop2: { id: 138, count: 1 }, // fjer
    parts: [
      { off: [0, 0.38, 0], size: [0.4, 0.4, 0.5], tile: 'chicken' },
      { off: [0, 0.64, -0.28], size: [0.26, 0.26, 0.26], tile: 'chicken' },
      { off: [0, 0.6, -0.46], size: [0.12, 0.1, 0.16], tile: 'beak' },
      { off: [-0.24, 0.42, 0], size: [0.08, 0.3, 0.4], tile: 'chicken' },
      { off: [0.24, 0.42, 0], size: [0.08, 0.3, 0.4], tile: 'chicken' },
      { off: [-0.1, 0.1, 0.05], size: [0.08, 0.2, 0.08], tile: 'beak', leg: 0 },
      { off: [0.1, 0.1, 0.05], size: [0.08, 0.2, 0.08], tile: 'beak', leg: 1 },
    ],
  },
  zombie: {
    name: 'Zombie', width: 0.6, height: 1.9, health: 20, speed: 1.9, passive: false,
    drop: { id: 135, count: 1 }, // rådnende kød
    parts: [
      { off: [0, 1.05, 0], size: [0.5, 0.75, 0.3], tile: 'zombie_shirt' },
      { off: [0, 1.65, 0], size: [0.5, 0.5, 0.5], tile: 'zombie_skin', faceTile: 'zombie_face' },
      { off: [-0.37, 1.12, 0], size: [0.22, 0.7, 0.22], tile: 'zombie_skin', arm: true },
      { off: [0.37, 1.12, 0], size: [0.22, 0.7, 0.22], tile: 'zombie_skin', arm: true },
      { off: [-0.13, 0.375, 0], size: [0.22, 0.75, 0.22], tile: 'zombie_pants', leg: 0 },
      { off: [0.13, 0.375, 0], size: [0.22, 0.75, 0.22], tile: 'zombie_pants', leg: 1 },
    ],
  },
  enderman: {
    name: 'Enderman', width: 0.6, height: 2.8, health: 40, speed: 2.4, passive: false, neutral: true,
    drop: { id: 106, count: 1 }, // ender-perle
    parts: [
      { off: [0, 1.7, 0], size: [0.4, 0.9, 0.3], tile: 'enderman_body' },
      { off: [0, 2.5, 0], size: [0.4, 0.4, 0.4], tile: 'enderman_body', faceTile: 'enderman_eyes' },
      { off: [-0.3, 1.75, 0], size: [0.15, 1.1, 0.15], tile: 'enderman_body', arm: true, armAngle: 0.08 },
      { off: [0.3, 1.75, 0], size: [0.15, 1.1, 0.15], tile: 'enderman_body', arm: true, armAngle: 0.08 },
      { off: [-0.12, 0.6, 0], size: [0.2, 1.2, 0.2], tile: 'enderman_body', leg: 0 },
      { off: [0.12, 0.6, 0], size: [0.2, 1.2, 0.2], tile: 'enderman_body', leg: 1 },
    ],
  },
  magma: {
    name: 'Magma-kube', width: 0.9, height: 0.9, health: 14, speed: 1.7, passive: false,
    drop: { id: 136, count: 1 }, // magma-creme
    parts: [
      { off: [0, 0.45, 0], size: [0.9, 0.9, 0.9], tile: 'magma', faceTile: 'magma_face' },
    ],
  },
};

// Ray mod AABB (slab-metoden). Returnerer t (afstand) eller null.
export function rayAABB(origin, dir, min, max) {
  let tmin = 0, tmax = Infinity;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(dir[a]) < 1e-8) {
      if (origin[a] < min[a] || origin[a] > max[a]) return null;
      continue;
    }
    const inv = 1 / dir[a];
    let t1 = (min[a] - origin[a]) * inv;
    let t2 = (max[a] - origin[a]) * inv;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return tmin;
}

let nextId = 1;

export class Mob {
  constructor(type, x, y, z) {
    this.id = nextId++;
    this.type = type;
    this.def = MOB_TYPES[type];
    this.pos = vec3.create(x, y, z);
    this.vel = vec3.create();
    this.yaw = Math.random() * Math.PI * 2;
    this.health = this.def.health;
    this.onGround = false;
    this.walkPhase = Math.random() * 10;
    this.moveAmount = 0;
    this.wanderTimer = 1 + Math.random() * 3;
    this.idle = false;
    this.attackCd = 0;
    this.hurtTime = 0;
    this.dead = false;
    this.teleportTimer = 4 + Math.random() * 6;
    this.hostileTimer = 0;
  }

  aabb() {
    const w = this.def.width / 2;
    return {
      min: [this.pos[0] - w, this.pos[1], this.pos[2] - w],
      max: [this.pos[0] + w, this.pos[1] + this.def.height, this.pos[2] + w],
    };
  }

  moveAxis(world, dt, axis) {
    const d = this.vel[axis] * dt;
    if (d === 0) return;
    this.pos[axis] += d;
    const w = this.def.width / 2, h = this.def.height;
    const EPS = 0.0001;
    let minX = Math.floor(this.pos[0] - w), maxX = Math.floor(this.pos[0] + w);
    let minY = Math.floor(this.pos[1]), maxY = Math.floor(this.pos[1] + h);
    let minZ = Math.floor(this.pos[2] - w), maxZ = Math.floor(this.pos[2] + w);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (!isSolid(world.getBlock(x, y, z))) continue;
          const pmin = [this.pos[0] - w, this.pos[1], this.pos[2] - w];
          const pmax = [this.pos[0] + w, this.pos[1] + h, this.pos[2] + w];
          if (pmax[0] <= x || pmin[0] >= x + 1) continue;
          if (pmax[1] <= y || pmin[1] >= y + 1) continue;
          if (pmax[2] <= z || pmin[2] >= z + 1) continue;
          if (axis === 0) {
            this.pos[0] = d > 0 ? x - w - EPS : x + 1 + w + EPS;
            this.vel[0] = 0;
          } else if (axis === 1) {
            if (d > 0) this.pos[1] = y - h - EPS;
            else { this.pos[1] = y + 1 + EPS; this.onGround = true; }
            this.vel[1] = 0;
          } else {
            this.pos[2] = d > 0 ? z - w - EPS : z + 1 + w + EPS;
            this.vel[2] = 0;
          }
          minX = Math.floor(this.pos[0] - w); maxX = Math.floor(this.pos[0] + w);
          minY = Math.floor(this.pos[1]); maxY = Math.floor(this.pos[1] + h);
          minZ = Math.floor(this.pos[2] - w); maxZ = Math.floor(this.pos[2] + w);
        }
      }
    }
  }

  update(dt, game) {
    const world = game.world, player = game.player;
    const day = game.sky ? game.sky.day : 1;
    if (this.hurtTime > 0) this.hurtTime -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;

    if (this.def.passive) {
      // Vandr omkring, undgå vand
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = 2 + Math.random() * 4;
        this.idle = Math.random() < 0.35;
        this.yaw = Math.random() * Math.PI * 2;
      }
      const fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const ahead = world.getBlock(
        Math.floor(this.pos[0] + fx * 0.9), Math.floor(this.pos[1] + 0.2), Math.floor(this.pos[2] + fz * 0.9));
      if (ahead === B.WATER) this.yaw += Math.PI * (0.5 + Math.random() * 0.5);
      const speed = this.idle ? 0 : this.def.speed;
      this.vel[0] = Math.sin(this.yaw) * speed;
      this.vel[2] = -Math.cos(this.yaw) * speed;
    } else if (this.type === 'enderman') {
      // Enderman: neutral, teleporterer rundt; bliver fjendtlig når den rammes
      if (this.hostileTimer > 0) this.hostileTimer -= dt;
      this.teleportTimer -= dt;
      if (day > 0.5 && game.dim === 'overworld') this.teleportTimer = Math.min(this.teleportTimer, 1.5);
      if (this.teleportTimer <= 0) {
        this.teleportTimer = 6 + Math.random() * 8;
        this.tryTeleport(game);
      }
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      if (this.hostileTimer > 0 && dist < 24 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        this.vel[0] = Math.sin(this.yaw) * this.def.speed;
        this.vel[2] = -Math.cos(this.yaw) * this.def.speed;
        if (dist < 1.8 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 3) {
          this.attackCd = 1.5;
          player.damage(4, 'enderman');
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 3 + Math.random() * 3;
          this.yaw = Math.random() * Math.PI * 2;
          this.idle = Math.random() < 0.4;
        }
        const speed = this.idle ? 0 : this.def.speed * 0.4;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
      }
    } else if (this.type === 'magma') {
      // Magma-kube: hopper efter spilleren og angriber ved kontakt
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      this.hopTimer = (this.hopTimer || 0) - dt;
      if (dist < 28 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        this.vel[0] = Math.sin(this.yaw) * this.def.speed;
        this.vel[2] = -Math.cos(this.yaw) * this.def.speed;
        if (this.onGround && this.hopTimer <= 0) {
          this.hopTimer = 0.7 + Math.random() * 0.5;
          this.vel[1] = 7.5;
        }
        if (dist < 1.7 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 2.2) {
          this.attackCd = 1.0;
          player.damage(3, 'magma');
          player.vel[1] = Math.max(player.vel[1], 5);
        }
      } else {
        this.vel[0] = 0; this.vel[2] = 0;
        if (this.onGround && this.hopTimer <= 0) {
          this.hopTimer = 1 + Math.random() * 2;
          this.vel[1] = 6;
          this.yaw = Math.random() * Math.PI * 2;
        }
      }
    } else {
      // Zombie: brænder i dagslys
      if (day > 0.55) {
        this.health -= dt * 5;
        this.hurtTime = Math.max(this.hurtTime, 0.1);
        if (this.health <= 0) {
          this.dead = true;
          if (game.onMobDeath) game.onMobDeath(this);
          return;
        }
      }
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      if (dist < 24 && dist > 0.01 && day < 0.6) {
        this.yaw = Math.atan2(dx, -dz);
        const speed = dist < 12 ? this.def.speed * 1.2 : this.def.speed;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
        if (dist < 1.6 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 2.2) {
          this.attackCd = 1.2;
          player.damage(3, 'zombie');
          player.vel[0] += (dx / dist) * 5;
          player.vel[2] += (dz / dist) * 5;
          player.vel[1] = Math.max(player.vel[1], 4);
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 3 + Math.random() * 3;
          this.yaw = Math.random() * Math.PI * 2;
        }
        this.vel[0] = Math.sin(this.yaw) * this.def.speed * 0.35;
        this.vel[2] = -Math.cos(this.yaw) * this.def.speed * 0.35;
      }
    }

    // Tyngdekraft
    this.vel[1] -= 28 * dt;
    if (this.vel[1] < -50) this.vel[1] = -50;

    // Integrér med kollision
    const wasGround = this.onGround;
    this.onGround = false;
    const px = this.pos[0], pz = this.pos[2];
    this.moveAxis(world, dt, 0);
    this.moveAxis(world, dt, 1);
    this.moveAxis(world, dt, 2);

    // Hop over forhindringer
    const moved = Math.hypot(this.pos[0] - px, this.pos[2] - pz);
    const wantMove = Math.hypot(this.vel[0], this.vel[2]) * dt;
    if (wasGround && wantMove > 0.002 && moved < wantMove * 0.3) this.vel[1] = 7.8;

    // Gang-animation
    const spd = Math.hypot(this.vel[0], this.vel[2]);
    this.moveAmount += ((spd > 0.1 ? 1 : 0) - this.moveAmount) * Math.min(1, dt * 8);
    this.walkPhase += spd * dt * 3.5;

    // Skub væk fra spilleren (mobs må ikke gå ind i kameraet)
    if (player) {
      const dxp = this.pos[0] - player.pos[0], dzp = this.pos[2] - player.pos[2];
      const distP = Math.hypot(dxp, dzp);
      const minDist = this.def.width / 2 + player.width / 2 + 0.05;
      if (distP < minDist && distP > 0.001 && Math.abs(this.pos[1] - player.pos[1]) < player.height) {
        const push = minDist - distP;
        this.pos[0] += (dxp / distP) * push;
        this.pos[2] += (dzp / distP) * push;
      }
    }

    if (this.pos[1] < -10) this.dead = true;
  }

  tryTeleport(game) {
    const world = game.world;
    for (let attempt = 0; attempt < 8; attempt++) {
      const tx = Math.floor(this.pos[0] + (Math.random() - 0.5) * 20);
      const tz = Math.floor(this.pos[2] + (Math.random() - 0.5) * 20);
      const chunk = world.getChunk(Math.floor(tx / CHUNK), Math.floor(tz / CHUNK));
      if (!chunk || !chunk.generated) continue;
      // Find sikkert sted: fast blok med 3 luft over
      for (let y = Math.min(WORLD_H - 4, Math.floor(this.pos[1]) + 6); y > 1; y--) {
        const id = world.getBlock(tx, y, tz);
        if (id && BLOCKS[id].solid && id !== B.LAVA && id !== B.CACTUS) {
          if (world.getBlock(tx, y + 1, tz) === 0 && world.getBlock(tx, y + 2, tz) === 0 && world.getBlock(tx, y + 3, tz) === 0) {
            if (game.renderer) {
              const tileIdx = game.atlas ? (game.atlas.tileIndex['enderman_body'] ?? 0) : 0;
              game.renderer.spawnTileParticles(this.pos[0], this.pos[1] + 1.4, this.pos[2], tileIdx, 10, 0.4);
              game.renderer.spawnTileParticles(tx + 0.5, y + 2.4, tz + 0.5, tileIdx, 10, 0.4);
            }
            this.pos[0] = tx + 0.5; this.pos[1] = y + 1.02; this.pos[2] = tz + 0.5;
            this.vel[0] = 0; this.vel[1] = 0; this.vel[2] = 0;
            return true;
          }
          break;
        }
      }
    }
    return false;
  }

  damage(amount, game, knockDir) {
    if (this.dead) return;
    this.health -= amount;
    this.hurtTime = 0.35;
    if (this.type === 'enderman') {
      this.hostileTimer = 12;
      if (Math.random() < 0.6) this.tryTeleport(game); // undviger som i Minecraft
    }
    if (knockDir && this.type !== 'enderman') {
      this.vel[0] += knockDir[0] * 4;
      this.vel[2] += knockDir[2] * 4;
      this.vel[1] = Math.max(this.vel[1], 4.5);
    }
    if (this.health <= 0) {
      this.dead = true;
      if (game.onMobDeath) game.onMobDeath(this);
    }
  }
}

// ---- Serialisering (gem/load af mobs) ----
export function serializeMob(m) {
  return { type: m.type, pos: [m.pos[0], m.pos[1], m.pos[2]], health: m.health };
}

export function deserializeMob(o) {
  if (!o || !MOB_TYPES[o.type]) return null;
  const m = new Mob(o.type, o.pos[0], o.pos[1], o.pos[2]);
  m.health = o.health ?? m.def.health;
  return m;
}

export class MobManager {
  constructor(world) {
    this.world = world;
    this.mobs = [];
    this.spawnTimer = 2;
  }

  update(dt, game) {
    const player = game.player;
    for (const m of this.mobs) m.update(dt, game);
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const d = Math.hypot(m.pos[0] - player.pos[0], m.pos[2] - player.pos[2]);
      if (m.dead || d > 90 || Math.abs(m.pos[1] - player.pos[1]) > 70) this.mobs.splice(i, 1);
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1.5;
      this.trySpawn(game);
    }
  }

  countNear(player, passive, radius) {
    let n = 0;
    for (const m of this.mobs) {
      if (m.def.passive !== passive) continue;
      if (Math.hypot(m.pos[0] - player.pos[0], m.pos[2] - player.pos[2]) < radius) n++;
    }
    return n;
  }

  trySpawn(game) {
    const player = game.player, world = this.world;
    const day = game.sky ? game.sky.day : 1;
    const dim = game.dim || 'overworld';
    const near = (m, r) => Math.hypot(m.pos[0] - player.pos[0], m.pos[2] - player.pos[2]) < r;
    const passiveCount = this.mobs.filter(m => m.def.passive && near(m, 48)).length;
    const zombieCount = this.mobs.filter(m => m.type === 'zombie' && near(m, 40)).length;
    const enderCount = this.mobs.filter(m => m.type === 'enderman' && near(m, 48)).length;
    const magmaCount = this.mobs.filter(m => m.type === 'magma' && near(m, 40)).length;
    const wantPassive = dim === 'overworld' && day > 0.35 && passiveCount < 10;
    const wantZombie = dim === 'overworld' && day < 0.3 && zombieCount < 5;
    const wantEnder = dim === 'end' ? enderCount < 6 : (dim === 'overworld' && day < 0.25 && enderCount < 1);
    const wantMagma = dim === 'nether' && magmaCount < 4;
    if (dim === 'nether' && !wantMagma) return; // kun magma-kuber i nether
    if (!wantPassive && !wantZombie && !wantEnder && !wantMagma) return;

    // Vælg type
    let type = null;
    const roll = Math.random();
    if (wantMagma) type = 'magma';
    else if (wantEnder && ((!wantPassive && !wantZombie) || roll < 0.3)) type = 'enderman';
    else if (wantZombie && (!wantPassive || roll < 0.45)) type = 'zombie';
    else if (!wantPassive) return;

    for (let attempt = 0; attempt < 10; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 26;
      const wx = Math.floor(player.pos[0] + Math.cos(ang) * dist);
      const wz = Math.floor(player.pos[2] + Math.sin(ang) * dist);
      const chunk = world.getChunk(Math.floor(wx / CHUNK), Math.floor(wz / CHUNK));
      if (!chunk || !chunk.generated) continue;
      // Find overflade
      let sy = -1;
      for (let y = Math.min(WORLD_H - 3, 60); y > 1; y--) {
        const id = world.getBlock(wx, y, wz);
        if (id && BLOCKS[id].solid) { sy = y; break; }
      }
      if (sy < 0) continue;
      if (world.getBlock(wx, sy + 1, wz) !== 0 || world.getBlock(wx, sy + 2, wz) !== 0) continue;
      const groundId = world.getBlock(wx, sy, wz);

      if (type === 'enderman') {
        if (groundId === B.LEAVES || groundId === B.WATER || groundId === B.LAVA) continue;
        if (world.getBlock(wx, sy + 3, wz) !== 0) continue; // skal have 3 luft over
        this.mobs.push(new Mob('enderman', wx + 0.5, sy + 1.02, wz + 0.5));
        return;
      }
      if (type === 'zombie') {
        if (groundId === B.LEAVES || groundId === B.WATER || groundId === B.LAVA) continue;
        if (world.getLight(wx, sy + 1, wz) > 7) continue; // kun i mørke
        this.mobs.push(new Mob('zombie', wx + 0.5, sy + 1.02, wz + 0.5));
        return;
      }
      // Passive dyr
      if (groundId !== B.GRASS && groundId !== B.SAND && groundId !== B.SNOW_GRASS) continue;
      if (world.getLight(wx, sy + 1, wz) < 9) continue; // dyr kun i dagslys
      const types = groundId === B.SAND ? ['chicken', 'pig'] : ['pig', 'sheep', 'cow', 'chicken'];
      const t = types[Math.floor(Math.random() * types.length)];
      this.mobs.push(new Mob(t, wx + 0.5, sy + 1.02, wz + 0.5));
      return;
    }
  }

  // Raycast mod alle mobs; returnerer {mob, t} for den nærmeste eller null
  raycastMobs(origin, dir, maxDist) {
    let best = null;
    for (const m of this.mobs) {
      const a = m.aabb();
      const t = rayAABB(origin, dir,
        [a.min[0] - 0.1, a.min[1] - 0.1, a.min[2] - 0.1],
        [a.max[0] + 0.1, a.max[1] + 0.1, a.max[2] + 0.1]);
      if (t !== null && t >= 0 && t <= maxDist && (!best || t < best.t)) best = { mob: m, t };
    }
    return best;
  }
}
