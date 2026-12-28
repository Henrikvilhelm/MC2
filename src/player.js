// player.js — spiller-fysik: AABB-kollision mod voxels, gang/flyvning, faldskade

import { vec3 } from './math.js';
import { isSolid, B, isWaterBlock } from './blocks.js';
import { WORLD_H } from './chunk.js';
import {
  EFFECT_DEFS, createEffect, speedMultiplier, serializeEffects, deserializeEffects,
} from './effects.js';
import { stackToSave, stackFromSave } from './save.js';
import { xpForLevel, xpProgress, reduceIncomingDamage, rollDurability, armorStats, enchLevel, depthStriderMultiplier, soulSandSpeedMultiplier, soulSpeedDurabilityChance } from './enchanting.js';
import { getItemDef } from './items.js';
import { iceSlipperiness, slideMomentum } from './ice.js';
import { waterVerticalVelocity } from './water.js';

const GRAVITY = 28;
const JUMP_VEL = 8.6;
const MAX_FALL = 55;
const EPS = 0.0001;
export const SHIELD_BLOCK_DELAY = 0.25;
export const SHIELD_DISABLE_TIME = 5;
const SHIELD_BLOCKABLE = new Set([
  'spider', 'wolf', 'enderman', 'slime', 'magma', 'zombie', 'skeleton', 'creeper', 'blaze', 'ghast',
  'zombified_piglin', 'dragon', 'arrow', 'fireball', 'small_fireball', 'eksplosion', 'player', 'mob', 'test',
]);

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = vec3.create(0, 40, 0);   // fødder (centrum af AABB i xz)
    this.vel = vec3.create();
    this.yaw = 0;                        // 0 = kig mod -Z
    this.pitch = 0;
    this.mode = 'creative';
    this.flying = false;
    this.onGround = false;
    this.width = 0.6;
    this.height = 1.8;
    this.eyeHeight = 1.62;
    this.health = 20;
    this.maxHealth = 20;
    this.hunger = 20;                     // 0-20 (survival)
    this.maxHunger = 20;
    this.hungerTimer = 0;
    this.regenTimer = 0;
    this.starveTimer = 0;
    this.fallPeak = this.pos[1];
    this.walkDist = 0;                   // til footstep-lyde
    this.swing = 0;                      // 0..1 arm-sving animation
    this.hurtCooldown = 0;
    this.inWater = false;
    this.onLadder = false;
    this.headInWater = false;
    this.inLava = false;
    this.onHoney = false;
    this.onSlime = false;
    this.onIce = false;
    this.didBounce = false;
    this.blocking = false;
    this.blockingActive = false;
    this.blockingTime = 0;
    this.blockingStack = null;
    this.shieldCooldown = 0;
    this.lastDamageBlocked = false;
    this.effects = new Map();           // type -> { type, time, duration, amplifier, timer }
    this.xpTotal = 0;
    this.xpLevel = 0;
    this.xpProgress = 0;
    this.xpNext = 7;
    this.armor = { helmet: null, chestplate: null, leggings: null, boots: null };
    this.soulSpeedBlock = null;
  }

  recomputeXp() {
    const p = xpProgress(this.xpTotal);
    this.xpLevel = p.level;
    this.xpProgress = p.progress;
    this.xpNext = p.next;
  }

  addXp(points) {
    if (this.mode !== 'survival' || !Number.isFinite(points) || points <= 0) return false;
    this.xpTotal += points;
    this.recomputeXp();
    return true;
  }

  spendLevels(levels) {
    const cost = Math.floor(levels);
    if (this.mode !== 'survival' || cost <= 0) return true;
    if (this.xpLevel < cost) return false;
    this.xpTotal = xpForLevel(this.xpLevel - cost);
    this.recomputeXp();
    return true;
  }

  // Teleport med nulstilling af fald-sporing (undgår falsk faldskade)
  teleport(x, y, z) {
    vec3.set(this.pos, x, y, z);
    vec3.set(this.vel, 0, 0, 0);
    this.fallPeak = y;
    this.onGround = false;
  }

  getEye(out = vec3.create()) {
    return vec3.set(out, this.pos[0], this.pos[1] + this.eyeHeight, this.pos[2]);
  }

  getLookDir(out = vec3.create()) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    return vec3.set(out, Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp);
  }

  aabb() {
    const w = this.width / 2;
    return {
      min: [this.pos[0] - w, this.pos[1], this.pos[2] - w],
      max: [this.pos[0] + w, this.pos[1] + this.height, this.pos[2] + w],
    };
  }

  // Flyt langs én akse og løs kollisioner
  moveAxis(dt, axis) {
    const d = this.vel[axis] * dt;
    if (d === 0) return;
    this.pos[axis] += d;
    const w = this.width / 2;
    let minX = Math.floor(this.pos[0] - w), maxX = Math.floor(this.pos[0] + w);
    let minY = Math.floor(this.pos[1]), maxY = Math.floor(this.pos[1] + this.height);
    let minZ = Math.floor(this.pos[2] - w), maxZ = Math.floor(this.pos[2] + w);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const id = this.world.getBlock(x, y, z);
          if (!isSolid(id)) continue;
          // Overlap-tjek (AABB mod blok [x,x+1],[y,y+1],[z,z+1])
          const pmin = [this.pos[0] - w, this.pos[1], this.pos[2] - w];
          const pmax = [this.pos[0] + w, this.pos[1] + this.height, this.pos[2] + w];
          if (pmax[0] <= x || pmin[0] >= x + 1) continue;
          if (pmax[1] <= y || pmin[1] >= y + 1) continue;
          if (pmax[2] <= z || pmin[2] >= z + 1) continue;
          // Kollision — skub ud langs aksen
          if (axis === 0) {
            if (d > 0) this.pos[0] = x - w - EPS;
            else this.pos[0] = x + 1 + w + EPS;
            this.vel[0] = 0;
          } else if (axis === 1) {
            if (d > 0) {
              this.pos[1] = y - this.height - EPS;
              this.vel[1] = 0;
            } else {
              this.pos[1] = y + 1 + EPS;
              const impact = -this.vel[1];
              if (id === B.SLIME_BLOCK) {
                this.onSlime = true;
                if (impact > 4 && !this.didBounce) {
                  // Bevar bouncet hvis AABB rammer flere slime-blokke i samme frame.
                  this.vel[1] = Math.min(18, Math.max(9, impact * 0.8));
                  this.onGround = false;
                  this.didBounce = true;
                  this.fallPeak = this.pos[1];
                } else if (!this.didBounce) {
                  this.onGround = true;
                  this.vel[1] = 0;
                }
              } else if (!this.didBounce) {
                this.onGround = true;
                this.vel[1] = 0;
              }
            }
          } else {
            if (d > 0) this.pos[2] = z - w - EPS;
            else this.pos[2] = z + 1 + w + EPS;
            this.vel[2] = 0;
          }
          // Opdatér bounds efter resolutions
          minX = Math.floor(this.pos[0] - w); maxX = Math.floor(this.pos[0] + w);
          minY = Math.floor(this.pos[1]); maxY = Math.floor(this.pos[1] + this.height);
          minZ = Math.floor(this.pos[2] - w); maxZ = Math.floor(this.pos[2] + w);
        }
      }
    }
  }

  update(dt, input) {
    const wasGround = this.onGround;
    this.onGround = false;
    this.onHoney = false;
    this.onSlime = false;
    this.onIce = false;
    this.didBounce = false;
    if (this.hurtCooldown > 0) this.hurtCooldown -= dt;
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 3.2);

    // Ønsket bevægelsesretning (xz) ud fra yaw
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = 0, wz = 0;
    if (input.forward) { wx += sin; wz += -cos; }
    if (input.back) { wx -= sin; wz += cos; }
    if (input.right) { wx += cos; wz += sin; }
    if (input.left) { wx -= cos; wz -= sin; }
    const wl = Math.hypot(wx, wz);
    if (wl > 0) { wx /= wl; wz /= wl; }

    const sprint = input.sprint && !input.sneak;
    let speed;
    if (this.flying) speed = sprint ? 24 : 11;
    else if (input.sneak) speed = 1.6;
    else if (sprint) speed = 7.0;
    else speed = 4.6;
    const effectX = Math.floor(this.pos[0]), effectZ = Math.floor(this.pos[2]);
    const belowBlock = this.world.getBlock(effectX, Math.floor(this.pos[1] - 0.2), effectZ);
    if (!this.flying && this.inWater) speed *= depthStriderMultiplier(enchLevel(this.armor.boots, 'depthStrider'));
    else if (!this.flying && this.inLava) speed *= 0.6;
    if (!this.flying && belowBlock === B.SOUL_SAND) {
      speed *= soulSandSpeedMultiplier(enchLevel(this.armor.boots, 'soulSpeed'));
    }
    if (this.blocking) speed = Math.min(speed, 1.6);
    const feetHoney = this.world.getBlock(effectX, Math.floor(this.pos[1] + 0.4), effectZ);
    this.onHoney = !this.flying && (belowBlock === B.HONEY_BLOCK || feetHoney === B.HONEY_BLOCK);
    const speedEffect = this.effects.get('speed');
    if (speedEffect) speed *= speedMultiplier(speedEffect);
    if (this.onHoney) speed *= 0.45;

    if (this.flying) {
      this.vel[0] = wx * speed;
      this.vel[2] = wz * speed;
      this.vel[1] = (input.jump ? speed : 0) - (input.sneak ? speed : 0);
    } else {
      // Lidt glidende acceleration for bedre følelse
      const accel = this.onGround || wasGround ? 14 : 4;
      const slipperiness = iceSlipperiness(belowBlock);
      if (wasGround && slipperiness !== null) {
        const response = wl > 0 ? accel * 0.35 : 0;
        this.vel[0] = slideMomentum(this.vel[0], wx * speed, dt, slipperiness, response);
        this.vel[2] = slideMomentum(this.vel[2], wz * speed, dt, slipperiness, response);
      } else {
        this.vel[0] += (wx * speed - this.vel[0]) * Math.min(1, accel * dt);
        this.vel[2] += (wz * speed - this.vel[2]) * Math.min(1, accel * dt);
      }
      if (!this.inWater) {
        this.vel[1] -= GRAVITY * dt;
        if (this.vel[1] < -MAX_FALL) this.vel[1] = -MAX_FALL;
      }
      if (this.onLadder && !this.flying) {
        // Stige: langsomt fald, space klatrer op, shift glider ned
        this.vel[1] = Math.max(this.vel[1], -3);
        if (input.jump) this.vel[1] = 3.6;
        else if (input.sneak) this.vel[1] = -3.5;
      } else if (this.inWater) {
        this.vel[1] = waterVerticalVelocity(this.vel[1], dt, {
          jump: input.jump, sneak: input.sneak, headInWater: this.headInWater,
        });
        if (input.jump && !this.headInWater) this.vel[1] = Math.max(this.vel[1], JUMP_VEL);
      } else if (this.inLava) {
        this.vel[1] = Math.max(this.vel[1], -4);
        if (input.jump) this.vel[1] = 4.2;
      } else if (input.jump && wasGround) {
        this.vel[1] = JUMP_VEL * (this.onHoney ? 0.65 : 1);
      }
    }

    // Integrér med kollision, akse for akse
    this.moveAxis(dt, 0);
    this.moveAxis(dt, 1);
    this.moveAxis(dt, 2);

    // Vand/lava-tjek
    const feetBlock = this.world.getBlock(Math.floor(this.pos[0]), Math.floor(this.pos[1] + 0.4), Math.floor(this.pos[2]));
    const headBlock = this.world.getBlock(Math.floor(this.pos[0]), Math.floor(this.pos[1] + this.eyeHeight), Math.floor(this.pos[2]));
    this.inWater = isWaterBlock(feetBlock);
    const bodyBlock = this.world.getBlock(Math.floor(this.pos[0]), Math.floor(this.pos[1] + 0.9), Math.floor(this.pos[2]));
    this.onLadder = !this.flying && (feetBlock === B.LADDER || bodyBlock === B.LADDER);
    this.headInWater = isWaterBlock(headBlock);
    this.inLava = feetBlock === 41 || headBlock === 41;
    const groundBlock = this.world.getBlock(Math.floor(this.pos[0]), Math.floor(this.pos[1] - 0.2), Math.floor(this.pos[2]));
    this.onIce = !this.flying && this.onGround && iceSlipperiness(groundBlock) !== null;
    this.onHoney = !this.flying && (groundBlock === B.HONEY_BLOCK || feetBlock === B.HONEY_BLOCK || bodyBlock === B.HONEY_BLOCK);
    this.onSlime = this.onSlime || groundBlock === B.SLIME_BLOCK || feetBlock === B.SLIME_BLOCK;
    this.tickSoulSpeed();

    // Faldskade
    if (this.flying || this.onLadder || this.inWater || this.headInWater) {
      this.fallPeak = this.pos[1];
    } else if (!this.onGround) {
      if (this.pos[1] > this.fallPeak) this.fallPeak = this.pos[1];
    } else {
      if (!wasGround && this.onLanded) this.onLanded(Math.max(0, this.fallPeak - this.pos[1]), !!input.sneak);
      if (!wasGround && this.fallPeak - this.pos[1] > 3.5 && this.mode === 'survival' && !this.onHoney && !this.onSlime) {
        const dmg = Math.floor(this.fallPeak - this.pos[1] - 3);
        if (dmg > 0) this.damage(dmg, 'fald');
      }
      this.fallPeak = this.pos[1];
    }

    // Footstep-afstand
    if (this.onGround) {
      this.walkDist += Math.hypot(this.vel[0], this.vel[2]) * dt;
    }

    // Sikkerhedsnet: fald ud af verden
    if (this.pos[1] < -20) {
      const spawn = this.world.findSpawn();
      this.teleport(spawn[0], spawn[1], spawn[2]);
      if (this.mode === 'survival') this.damage(4, 'void');
    }
    // Loft over verden
    if (this.pos[1] > WORLD_H + 32) { this.pos[1] = WORLD_H + 32; this.vel[1] = Math.min(0, this.vel[1]); }
  }

  tickSoulSpeed(rng = Math.random) {
    const x = Math.floor(this.pos[0]), y = Math.floor(this.pos[1] - 0.2), z = Math.floor(this.pos[2]);
    const active = !this.flying && this.onGround && this.world.getBlock(x, y, z) === B.SOUL_SAND;
    const key = active ? x + ',' + y + ',' + z : null;
    const changed = key !== this.soulSpeedBlock;
    this.soulSpeedBlock = key;
    const boots = this.armor.boots;
    if (!active || !changed || this.mode !== 'survival' || !boots || enchLevel(boots, 'soulSpeed') <= 0 ||
      !Number.isFinite(boots.dur) || boots.dur <= 0 || rng() >= soulSpeedDurabilityChance(boots)) return false;
    boots.dur--;
    if (this.onArmorDurability) this.onArmorDurability(boots);
    if (boots.dur <= 0) {
      this.armor.boots = null;
      if (this.onArmorBreak) this.onArmorBreak(getItemDef(boots.id).name);
    }
    return true;
  }

  updateBlocking(dt, stack, wantsBlocking) {
    const step = Math.max(0, Number.isFinite(dt) ? dt : 0);
    const cooldown = this.shieldCooldown;
    this.shieldCooldown = Math.max(0, cooldown - step);
    const blockingStep = cooldown > 0 ? Math.max(0, step - cooldown) : step;
    const kind = stack ? getItemDef(stack.id).tool?.kind : null;
    const valid = wantsBlocking && kind === 'shield' && stack.dur !== 0 && this.shieldCooldown <= 0;
    if (!valid) {
      this.blocking = false;
      this.blockingActive = false;
      this.blockingTime = 0;
      this.blockingStack = stack || null;
      return;
    }
    if (this.blockingStack !== stack) this.blockingTime = 0;
    this.blockingTime += blockingStep;
    this.blockingStack = stack;
    this.blocking = true;
    this.blockingActive = this.blockingTime >= SHIELD_BLOCK_DELAY;
  }

  isFrontal(sourcePos) {
    if (!sourcePos || sourcePos.length < 3) return false;
    const sx = Number(sourcePos[0]), sz = Number(sourcePos[2]);
    if (!Number.isFinite(sx) || !Number.isFinite(sz)) return false;
    const dx = sx - this.pos[0], dz = sz - this.pos[2];
    const distance = Math.hypot(dx, dz);
    if (distance <= 0.0001) return true;
    const look = this.getLookDir();
    const lookLength = Math.hypot(look[0], look[2]);
    if (lookLength <= 0.0001) return false;
    return (look[0] * dx + look[2] * dz) / (lookLength * distance) >= 0;
  }

  damageShield(amount) {
    const stack = this.blockingStack;
    if (!stack || amount <= 0 || stack.dur == null || stack.dur === Infinity || !rollDurability(stack)) return;
    stack.dur = Math.max(0, stack.dur - Math.ceil(amount));
    if (this.onShieldDurability) this.onShieldDurability(stack);
    if (stack.dur > 0) return;
    if (this.onShieldBreak) this.onShieldBreak(stack);
    this.blocking = false;
    this.blockingActive = false;
    this.blockingTime = 0;
    this.blockingStack = null;
  }

  tryBlockDamage(amount, cause, sourcePos, options = {}) {
    if (!this.blockingActive || this.shieldCooldown > 0 || !SHIELD_BLOCKABLE.has(cause) || !this.isFrontal(sourcePos)) return false;
    if (options.axe) {
      this.shieldCooldown = SHIELD_DISABLE_TIME;
      this.blocking = false;
      this.blockingActive = false;
      this.blockingTime = 0;
      this.damageShield(Math.max(1, Math.ceil(amount)));
      return false;
    }
    this.damageShield(amount >= 3 ? Math.ceil(amount) : 0);
    this.lastDamageBlocked = true;
    return true;
  }

  knockback(dx, dz, force, vertical = 0) {
    const length = Math.hypot(dx, dz);
    if (length <= 0.0001 || !Number.isFinite(force)) return;
    const scale = 1 - armorStats(this.armor).knockbackResistance;
    this.vel[0] += dx / length * force * scale;
    this.vel[2] += dz / length * force * scale;
    if (vertical > 0) this.vel[1] = Math.max(this.vel[1], vertical * scale);
  }

  damage(amount, cause = '', sourcePos = null, options = {}) {
    this.lastDamageBlocked = false;
    if (this.mode !== 'survival' || this.hurtCooldown > 0) return 0;
    if (enchLevel(this.armor.boots, 'frostWalker') > 0 && (cause === 'magma_block' || cause === 'campfire')) return 0;
    if (this.tryBlockDamage(amount, cause, sourcePos, options)) {
      this.hurtCooldown = 0.6;
      return 0;
    }
    let finalAmount = amount;
    const bypassArmor = ['void', 'sult', 'starve', 'poison'].includes(cause);
    if (!bypassArmor && amount > 0) {
      finalAmount = reduceIncomingDamage(amount, this.armor, cause);
      // Armor slides kun når skaden rammer; Unbreaking kan springe tab over.
      for (const slot of Object.keys(this.armor)) {
        const stack = this.armor[slot];
        if (!stack || stack.dur == null || stack.dur === Infinity || !rollDurability(stack)) continue;
        stack.dur--;
        if (stack.dur <= 0) {
          this.armor[slot] = null;
          if (this.onArmorBreak) this.onArmorBreak(getItemDef(stack.id).name);
        }
      }
    }
    this.health = Math.max(0, this.health - finalAmount);
    this.hurtCooldown = 0.6;
    if (this.onHurt) this.onHurt(finalAmount, cause);
    if (this.health <= 0 && this.onDeath) this.onDeath(cause);
    return finalAmount;
  }

  respawn() {
    const spawn = this.world.findSpawn();
    this.teleport(spawn[0], spawn[1], spawn[2]);
    this.health = this.maxHealth;
    this.hunger = this.maxHunger;
    this.effects.clear();
    this.xpTotal = 0;
    this.recomputeXp();
  }

  // Spis mad: genopret sult (0-20)
  eat(foodHunger, heal = 0) {
    this.hunger = Math.min(this.maxHunger, this.hunger + foodHunger);
    if (heal > 0) this.health = Math.min(this.maxHealth, this.health + heal);
  }

  // Survival-tick: sult falder, regen ved mæthed, skade ved udsultning.
  // Returnerer true hvis health/hunger ændrede sig (UI skal opdateres).
  tickSurvival(dt, sprinting) {
    if (this.mode !== 'survival') return false;
    const before = this.health * 100 + this.hunger;
    // Sult falder langsomt — dobbelt hastighed når man løber
    this.hungerTimer += dt * (sprinting ? 2 : 1);
    if (this.hungerTimer >= 24) {
      this.hungerTimer = 0;
      this.hunger = Math.max(0, this.hunger - 1);
    }
    // Regenerér helbred når man er mæt (hunger >= 18)
    if (this.hunger >= 18 && this.health < this.maxHealth) {
      this.regenTimer += dt;
      if (this.regenTimer >= 5) {
        this.regenTimer = 0;
        this.health = Math.min(this.maxHealth, this.health + 1);
      }
    } else this.regenTimer = 0;
    // Udsultning: tag skade (men ikke ned under 1 hp)
    if (this.hunger <= 0 && this.health > 1) {
      this.starveTimer += dt;
      if (this.starveTimer >= 5) {
        this.starveTimer = 0;
        this.damage(1, 'sult');
      }
    } else this.starveTimer = 0;
    return before !== this.health * 100 + this.hunger;
  }

  applyEffect(type, duration, amplifier = 0) {
    const effect = createEffect(type, duration, amplifier);
    if (!effect) return null;
    const existing = this.effects.get(type);
    if (existing && existing.time > 0 && existing.amplifier > effect.amplifier) return existing;
    this.effects.set(type, effect);
    return effect;
  }

  hasEffect(type) { return this.effects.has(type) && this.effects.get(type).time > 0; }

  // Tik timers og periodiske effekter. Gift/regenerering virker kun i survival.
  tickEffects(dt) {
    let changed = false;
    for (const [type, effect] of this.effects) {
      effect.time -= dt;
      if (effect.time <= 0) {
        this.effects.delete(type);
        changed = true;
        continue;
      }
      if (this.mode !== 'survival') continue;
      const def = EFFECT_DEFS[type];
      if (!def || !def.interval) continue;
      effect.timer = (effect.timer || 0) + dt;
      const interval = def.interval / (effect.amplifier + 1);
      if (effect.timer < interval) continue;
      effect.timer -= interval;
      if (type === 'poison' && this.health > def.minHealth) {
        this.damage(def.damage, 'poison');
        changed = true;
      } else if (type === 'regeneration' && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + def.heal);
        changed = true;
      }
    }
    return changed;
  }

  serialize() {
    return {
      pos: [this.pos[0], this.pos[1], this.pos[2]],
      yaw: this.yaw, pitch: this.pitch,
      mode: this.mode, flying: this.flying, health: this.health, hunger: this.hunger,
      shieldCooldown: this.shieldCooldown,
      effects: serializeEffects(this.effects),
      xpTotal: this.xpTotal, xpLevel: this.xpLevel, xpProgress: this.xpProgress,
      armor: Object.fromEntries(Object.entries(this.armor).map(([slot, stack]) => [slot, stackToSave(stack)])),
    };
  }

  deserialize(o) {
    if (!o) return;
    if (o.pos) vec3.set(this.pos, o.pos[0], o.pos[1], o.pos[2]);
    this.yaw = o.yaw || 0; this.pitch = o.pitch || 0;
    this.mode = o.mode || 'creative';
    this.flying = !!o.flying;
    this.health = o.health ?? this.maxHealth;
    this.hunger = o.hunger ?? this.maxHunger;
    this.shieldCooldown = Number.isFinite(o.shieldCooldown) ? Math.max(0, o.shieldCooldown) : 0;
    this.blocking = false;
    this.blockingActive = false;
    this.blockingTime = 0;
    this.blockingStack = null;
    this.effects = deserializeEffects(o.effects);
    this.xpTotal = Number.isFinite(o.xpTotal) ? Math.max(0, o.xpTotal) : 0;
    this.recomputeXp();
    this.armor = { helmet: null, chestplate: null, leggings: null, boots: null };
    if (o.armor) for (const slot of Object.keys(this.armor)) this.armor[slot] = stackFromSave(o.armor[slot]);
    this.fallPeak = this.pos[1];
  }
}
