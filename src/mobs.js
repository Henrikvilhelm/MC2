// mobs.js — mob-definitioner, AI, fysik, spawning, kamp og avl

import { vec3 } from './math.js';
import { BLOCKS, B, isSolid, isWaterBlock } from './blocks.js';
import { WORLD_H, CHUNK } from './chunk.js';
import { I } from './items.js';
import {
  createEffect, EFFECT_DEFS, speedMultiplier, serializeEffects, deserializeEffects,
} from './effects.js';
import { iceSlipperiness, slideMomentum } from './ice.js';
import { waterVerticalVelocity, WATER_SWIM_UP_SPEED } from './water.js';
import {
  equipZombie, weaponFromSave, mobAttackDamage, mobWeaponOptions, damageMobWeapon,
} from './mob_equipment.js';

export function mobDropCount(drop, rng = Math.random, looting = 0) {
  if (!drop) return 0;
  let count = drop.count || 1;
  if (drop.min != null) {
    const max = drop.max ?? drop.min;
    count = drop.min + Math.floor(rng() * (max - drop.min + 1));
  }
  const level = Math.max(0, Math.floor(Number.isFinite(looting) ? looting : 0));
  return count + (level > 0 ? Math.floor(rng() * (level + 1)) : 0);
}

// Model: liste af kasser. off = centrum ift. mob-origin (fødder), size = mål i blokke.
// leg: ben med gang-animation (0/1 = fase) · arm: zombie-arm pegende frem · faceTile: tekstur på front (-Z)
export const MOB_TYPES = {
  pig: {
    name: 'Gris', width: 0.9, height: 0.9, health: 10, speed: 1.3, passive: true,
    drop: { id: 128, count: 2 }, // rå svinekoteletter
    breedItem: 186, // hvede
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
    breedItem: 186, // hvede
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
    breedItem: 186, // hvede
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
    drop3: { id: I.EGG, count: 1 },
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
  creeper: {
    name: 'Creeper', width: 0.6, height: 1.75, health: 20, speed: 2.2, passive: false,
    drop: { id: I.GUNPOWDER, min: 0, max: 2 },
    parts: [
      { off: [0, 0.85, 0], size: [0.55, 1.0, 0.55], tile: 'creeper' },
      { off: [0, 1.5, -0.02], size: [0.55, 0.55, 0.55], tile: 'creeper_face' },
      { off: [-0.17, 0.2, -0.17], size: [0.22, 0.4, 0.22], tile: 'creeper', leg: 0 },
      { off: [0.17, 0.2, -0.17], size: [0.22, 0.4, 0.22], tile: 'creeper', leg: 1 },
      { off: [-0.17, 0.2, 0.17], size: [0.22, 0.4, 0.22], tile: 'creeper', leg: 1 },
      { off: [0.17, 0.2, 0.17], size: [0.22, 0.4, 0.22], tile: 'creeper', leg: 0 },
    ],
  },
  spider: {
    name: 'Edderkop', width: 1.1, height: 0.9, health: 16, speed: 2.6, passive: false, neutral: true,
    drop: { id: 137, count: 2 }, // snor
    drop2: { id: 269, count: 1, chance: 0.35 }, // spider eye til brygning
    parts: [
      { off: [0, 0.45, 0.15], size: [0.7, 0.5, 0.9], tile: 'spider' },
      { off: [0, 0.45, -0.5], size: [0.5, 0.45, 0.5], tile: 'spider_face' },
      { off: [-0.55, 0.3, -0.25], size: [0.55, 0.1, 0.1], tile: 'spider', leg: 0 },
      { off: [0.55, 0.3, -0.25], size: [0.55, 0.1, 0.1], tile: 'spider', leg: 1 },
      { off: [-0.55, 0.3, 0.3], size: [0.55, 0.1, 0.1], tile: 'spider', leg: 1 },
      { off: [0.55, 0.3, 0.3], size: [0.55, 0.1, 0.1], tile: 'spider', leg: 0 },
    ],
  },
  wolf: {
    name: 'Ulv', width: 0.7, height: 0.85, health: 20, speed: 2.8, passive: false, neutral: true, tameable: true,
    parts: [
      { off: [0, 0.5, 0.05], size: [0.45, 0.45, 0.8], tile: 'wolf' },
      { off: [0, 0.62, -0.5], size: [0.4, 0.4, 0.4], tile: 'wolf_face' },
      { off: [-0.15, 0.18, -0.25], size: [0.16, 0.36, 0.16], tile: 'wolf', leg: 0 },
      { off: [0.15, 0.18, -0.25], size: [0.16, 0.36, 0.16], tile: 'wolf', leg: 1 },
      { off: [-0.15, 0.18, 0.3], size: [0.16, 0.36, 0.16], tile: 'wolf', leg: 1 },
      { off: [0.15, 0.18, 0.3], size: [0.16, 0.36, 0.16], tile: 'wolf', leg: 0 },
      { off: [0, 0.55, 0.55], size: [0.12, 0.12, 0.35], tile: 'wolf' },
    ],
  },
  rabbit: {
    name: 'Kanin', width: 0.4, height: 0.5, health: 6, speed: 3.4, passive: true,
    parts: [
      { off: [0, 0.22, 0], size: [0.3, 0.3, 0.4], tile: 'rabbit' },
      { off: [0, 0.32, -0.25], size: [0.26, 0.26, 0.26], tile: 'rabbit_face' },
      { off: [-0.06, 0.52, -0.25], size: [0.07, 0.22, 0.05], tile: 'rabbit' },
      { off: [0.06, 0.52, -0.25], size: [0.07, 0.22, 0.05], tile: 'rabbit' },
      { off: [0, 0.25, 0.22], size: [0.1, 0.1, 0.1], tile: 'rabbit' },
    ],
  },
  bat: {
    name: 'Flagermus', width: 0.5, height: 0.4, health: 6, speed: 2.2, passive: true, flying: true,
    parts: [
      { off: [0, 0.2, 0], size: [0.22, 0.25, 0.3], tile: 'bat' },
      { off: [-0.3, 0.25, 0], size: [0.42, 0.05, 0.25], tile: 'bat', leg: 0 },
      { off: [0.3, 0.25, 0], size: [0.42, 0.05, 0.25], tile: 'bat', leg: 1 },
    ],
  },
  slime: {
    name: 'Slime', width: 0.9, height: 0.9, health: 12, speed: 1.8, passive: false,
    parts: [
      { off: [0, 0.45, 0], size: [0.9, 0.9, 0.9], tile: 'slime', faceTile: 'slime_face' },
    ],
  },
  skeleton: {
    name: 'Skelet', width: 0.6, height: 1.8, health: 20, speed: 2.0, passive: false,
    drop: { id: 164, count: 2 }, // ben
    parts: [
      { off: [0, 1.0, 0], size: [0.4, 0.7, 0.25], tile: 'skeleton' },
      { off: [0, 1.55, 0], size: [0.4, 0.4, 0.4], tile: 'skeleton_face' },
      { off: [-0.28, 1.15, 0], size: [0.12, 0.6, 0.12], tile: 'skeleton', arm: true },
      { off: [0.28, 1.15, 0], size: [0.12, 0.6, 0.12], tile: 'skeleton', arm: true },
      { off: [-0.12, 0.35, 0], size: [0.14, 0.7, 0.14], tile: 'skeleton', leg: 0 },
      { off: [0.12, 0.35, 0], size: [0.14, 0.7, 0.14], tile: 'skeleton', leg: 1 },
    ],
  },
  blaze: {
    name: 'Blaze', width: 0.6, height: 1.8, health: 20, speed: 2.4, passive: false, flying: true,
    drop: { id: 183, count: 1 }, // blaze-stang
    parts: [
      { off: [0, 0.9, 0], size: [0.36, 0.8, 0.36], tile: 'blaze' },
      { off: [0, 1.55, 0], size: [0.42, 0.42, 0.42], tile: 'blaze_face' },
      { off: [-0.42, 0.95, 0], size: [0.1, 0.75, 0.1], tile: 'blaze', arm: true },
      { off: [0.42, 0.95, 0], size: [0.1, 0.75, 0.1], tile: 'blaze', arm: true },
      { off: [0, 0.95, -0.42], size: [0.1, 0.75, 0.1], tile: 'blaze', leg: 0 },
      { off: [0, 0.95, 0.42], size: [0.1, 0.75, 0.1], tile: 'blaze', leg: 1 },
    ],
  },
  ghast: {
    name: 'Ghast', width: 2.0, height: 2.0, health: 10, speed: 1.8, passive: false, flying: true,
    drop: { id: 184, count: 1 }, // ghast-tåre
    parts: [
      { off: [0, 1.2, 0], size: [1.5, 1.5, 1.5], tile: 'ghast', faceTile: 'ghast_face' },
      { off: [-0.45, 0.25, -0.35], size: [0.22, 0.6, 0.22], tile: 'ghast', leg: 0 },
      { off: [0.45, 0.25, -0.35], size: [0.22, 0.6, 0.22], tile: 'ghast', leg: 1 },
      { off: [-0.45, 0.25, 0.35], size: [0.22, 0.6, 0.22], tile: 'ghast', leg: 1 },
      { off: [0.45, 0.25, 0.35], size: [0.22, 0.6, 0.22], tile: 'ghast', leg: 0 },
    ],
  },
  zombified_piglin: {
    name: 'Zombificeret grisemand', width: 0.6, height: 1.8, health: 20, speed: 2.3, passive: false, neutral: true,
    drop: { id: 135, count: 1 }, // rådden kød
    drop2: { id: 185, count: 1 }, // guldklump
    parts: [
      { off: [0, 1.0, 0], size: [0.4, 0.7, 0.25], tile: 'zpiglin' },
      { off: [0, 1.55, 0], size: [0.4, 0.4, 0.4], tile: 'zpiglin_face' },
      { off: [0, 1.48, -0.24], size: [0.16, 0.12, 0.1], tile: 'zpiglin_snout' },
      { off: [-0.28, 1.15, 0], size: [0.12, 0.6, 0.12], tile: 'zpiglin', arm: true },
      { off: [0.28, 1.15, 0], size: [0.12, 0.6, 0.12], tile: 'zpiglin', arm: true },
      { off: [-0.12, 0.35, 0], size: [0.14, 0.7, 0.14], tile: 'zpiglin', leg: 0 },
      { off: [0.12, 0.35, 0], size: [0.14, 0.7, 0.14], tile: 'zpiglin', leg: 1 },
    ],
  },
  villager: {
    name: 'Landsbyboer', width: 0.6, height: 1.95, health: 20, speed: 1.1, passive: true,
    trades: [
      { buy: { id: I.WHEAT, count: 2 }, sell: { id: I.EMERALD, count: 1 } },
      { buy: { id: I.EMERALD, count: 1 }, sell: { id: I.BREAD, count: 2 } },
      { buy: { id: I.EMERALD, count: 1 }, sell: { id: I.BEETROOT_SEEDS, count: 2 } },
    ],
    parts: [
      { off: [0, 0.95, 0], size: [0.45, 0.85, 0.3], tile: 'villager_body' },
      { off: [0, 1.6, 0], size: [0.45, 0.45, 0.45], tile: 'villager_head', faceTile: 'villager_face' },
      { off: [0, 1.55, -0.28], size: [0.16, 0.18, 0.16], tile: 'villager_nose' },
      { off: [-0.3, 1.0, 0], size: [0.14, 0.75, 0.14], tile: 'villager_body', arm: true },
      { off: [0.3, 1.0, 0], size: [0.14, 0.75, 0.14], tile: 'villager_body', arm: true },
      { off: [-0.13, 0.35, 0], size: [0.16, 0.7, 0.16], tile: 'villager_legs', leg: 0 },
      { off: [0.13, 0.35, 0], size: [0.16, 0.7, 0.16], tile: 'villager_legs', leg: 1 },
    ],
  },
  fox: {
    name: 'Ræv', width: 0.7, height: 0.85, health: 10, speed: 2.8, passive: true,
    parts: [
      { off: [0, 0.45, 0], size: [0.45, 0.45, 0.85], tile: 'fox' },
      { off: [0, 0.62, -0.5], size: [0.4, 0.4, 0.4], tile: 'fox_face' },
      { off: [0, 0.5, 0.65], size: [0.25, 0.25, 0.65], tile: 'fox_tail' },
      { off: [-0.16, 0.18, -0.25], size: [0.14, 0.36, 0.14], tile: 'fox', leg: 0 },
      { off: [0.16, 0.18, -0.25], size: [0.14, 0.36, 0.14], tile: 'fox', leg: 1 },
      { off: [-0.16, 0.18, 0.25], size: [0.14, 0.36, 0.14], tile: 'fox', leg: 1 },
      { off: [0.16, 0.18, 0.25], size: [0.14, 0.36, 0.14], tile: 'fox', leg: 0 },
    ],
  },
  ocelot: {
    name: 'Ozelot', width: 0.7, height: 0.85, health: 10, speed: 2.6, passive: true,
    parts: [
      { off: [0, 0.45, 0], size: [0.45, 0.45, 0.85], tile: 'ocelot' },
      { off: [0, 0.62, -0.5], size: [0.4, 0.4, 0.4], tile: 'ocelot_face' },
      { off: [0, 0.5, 0.6], size: [0.18, 0.18, 0.6], tile: 'ocelot' },
      { off: [-0.16, 0.18, -0.25], size: [0.14, 0.36, 0.14], tile: 'ocelot', leg: 0 },
      { off: [0.16, 0.18, -0.25], size: [0.14, 0.36, 0.14], tile: 'ocelot', leg: 1 },
      { off: [-0.16, 0.18, 0.25], size: [0.14, 0.36, 0.14], tile: 'ocelot', leg: 1 },
      { off: [0.16, 0.18, 0.25], size: [0.14, 0.36, 0.14], tile: 'ocelot', leg: 0 },
    ],
  },
  panda: {
    name: 'Panda', width: 0.9, height: 1.2, health: 20, speed: 1.2, passive: true,
    parts: [
      { off: [0, 0.65, 0], size: [0.75, 0.75, 0.9], tile: 'panda_body' },
      { off: [0, 1.05, -0.5], size: [0.55, 0.5, 0.5], tile: 'panda_head' },
      { off: [-0.22, 1.32, -0.5], size: [0.18, 0.18, 0.18], tile: 'panda_leg' },
      { off: [0.22, 1.32, -0.5], size: [0.18, 0.18, 0.18], tile: 'panda_leg' },
      { off: [-0.28, 0.25, -0.3], size: [0.24, 0.5, 0.24], tile: 'panda_leg', leg: 0 },
      { off: [0.28, 0.25, -0.3], size: [0.24, 0.5, 0.24], tile: 'panda_leg', leg: 1 },
      { off: [-0.28, 0.25, 0.3], size: [0.24, 0.5, 0.24], tile: 'panda_leg', leg: 1 },
      { off: [0.28, 0.25, 0.3], size: [0.24, 0.5, 0.24], tile: 'panda_leg', leg: 0 },
    ],
  },
  turtle: {
    name: 'Havskildpadde', width: 0.8, height: 0.45, health: 15, speed: 1.0, passive: true,
    parts: [
      { off: [0, 0.25, 0], size: [0.75, 0.35, 0.9], tile: 'turtle_shell' },
      { off: [0, 0.28, -0.58], size: [0.3, 0.25, 0.3], tile: 'turtle_head' },
      { off: [-0.42, 0.12, -0.25], size: [0.25, 0.15, 0.2], tile: 'turtle_shell', leg: 0 },
      { off: [0.42, 0.12, -0.25], size: [0.25, 0.15, 0.2], tile: 'turtle_shell', leg: 1 },
      { off: [-0.42, 0.12, 0.25], size: [0.25, 0.15, 0.2], tile: 'turtle_shell', leg: 1 },
      { off: [0.42, 0.12, 0.25], size: [0.25, 0.15, 0.2], tile: 'turtle_shell', leg: 0 },
    ],
  },
  dragon: {
    name: 'Ender-drage', width: 3.0, height: 2.5, health: 200, speed: 6, passive: false, flying: true, boss: true,
    drop: { id: 107, count: 5 }, // eye of ender
    parts: [
      { off: [0, 1.2, 0.8], size: [1.6, 1.2, 2.6], tile: 'dragon_body' },
      { off: [0, 1.5, -1.2], size: [0.9, 0.9, 1.6], tile: 'dragon_body' },
      { off: [0, 1.6, -2.4], size: [1.0, 0.8, 1.2], tile: 'dragon_head' },
      { off: [-1.7, 1.5, 0.6], size: [2.6, 0.15, 1.5], tile: 'dragon_wing', arm: true },
      { off: [1.7, 1.5, 0.6], size: [2.6, 0.15, 1.5], tile: 'dragon_wing', arm: true },
      { off: [0, 1.0, 2.6], size: [0.5, 0.5, 2.0], tile: 'dragon_body' },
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

// Fælles sigtelinje-tjek for mobs der skyder projektiler.
function hasClearShot(world, from, to) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const hit = world.raycast(from, [dx / len, dy / len, dz / len], len + 1);
  return !hit || hit.t >= len - 0.5;
}

let nextId = 1;

export class Mob {
  constructor(type, x, y, z) {
    this.id = nextId++;
    this.boatId = null;
    this.type = type;
    this.def = MOB_TYPES[type];
    this.pos = vec3.create(x, y, z);
    this.vel = vec3.create();
    this.yaw = Math.random() * Math.PI * 2;
    this.health = this.def.health;
    this.onGround = false;
    this.onIce = false;
    this.inWater = false;
    this.headInWater = false;
    this.fallPeak = this.pos[1];
    this.walkPhase = Math.random() * 10;
    this.moveAmount = 0;
    this.wanderTimer = 1 + Math.random() * 3;
    this.idle = false;
    this.attackCd = 0;
    this.hurtTime = 0;
    this.invulnerabilityTime = 0;
    this.lastDamage = 0;
    this.dead = false;
    this.teleportTimer = 4 + Math.random() * 6;
    this.hostileTimer = 0;
    this.fleeTimer = 0;       // passive dyr flygter efter skade
    this.fuseTimer = 0;       // creeper-eksplosions-fuse
    this.tamed = false;       // tæmmet ulv
    this.scale = 1;           // bruges af slime-unger og babyer
    this.loveTimer = 0;       // avl: kærlighedstilstand efter fodring
    this.breedCd = 0;         // avl: cooldown efter parring
    this.effects = new Map();
    this.isBaby = false;      // avl: baby der vokser
    this.growthTimer = 0;     // avl: baby-vækst (120s til voksen)
    this.profession = type === 'villager' ? 'farmer' : null;
    this.tradeIndex = 0;
    this.weapon = null;
  }

  aabb() {
    const w = this.def.width / 2 * this.scale;
    const h = this.def.height * this.scale;
    return {
      min: [this.pos[0] - w, this.pos[1], this.pos[2] - w],
      max: [this.pos[0] + w, this.pos[1] + h, this.pos[2] + w],
    };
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

  moveSpeed() {
    return this.def.speed * speedMultiplier(this.effects.get('speed'));
  }

  tickEffects(dt) {
    for (const [type, effect] of this.effects) {
      effect.time -= dt;
      if (effect.time <= 0) {
        this.effects.delete(type);
        continue;
      }
      const def = EFFECT_DEFS[type];
      if (!def || !def.interval) continue;
      effect.timer = (effect.timer || 0) + dt;
      const interval = def.interval / (effect.amplifier + 1);
      if (effect.timer < interval) continue;
      effect.timer -= interval;
      if (type === 'poison' && this.health > def.minHealth) {
        this.health = Math.max(def.minHealth, this.health - def.damage);
      } else if (type === 'regeneration') {
        this.health = Math.min(this.def.health * this.scale, this.health + def.heal);
      }
    }
  }

  moveAxis(world, dt, axis) {
    const d = this.vel[axis] * dt;
    if (d === 0) return;
    this.pos[axis] += d;
    const w = this.def.width / 2 * this.scale, h = this.def.height * this.scale;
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

  updateWaterState(world) {
    const x = Math.floor(this.pos[0]), z = Math.floor(this.pos[2]);
    const feet = world.getBlock(x, Math.floor(this.pos[1] + 0.4 * this.scale), z);
    const head = world.getBlock(x, Math.floor(this.pos[1] + this.def.height * this.scale), z);
    this.inWater = isWaterBlock(feet);
    this.headInWater = isWaterBlock(head);
  }

  update(dt, game) {
    const world = game.world, player = game.player;
    this.updateWaterState(world);
    const previousVelX = this.vel[0], previousVelZ = this.vel[2];
    const groundBlock = world.getBlock(Math.floor(this.pos[0]), Math.floor(this.pos[1] - 0.2), Math.floor(this.pos[2]));
    const slipperiness = !this.def.flying && this.onGround ? iceSlipperiness(groundBlock) : null;
    this.tickEffects(dt);
    const baseSpeed = this.moveSpeed() * (this.inWater && !this.def.flying ? 0.6 : 1);
    const day = game.sky ? game.sky.day : 1;
    if (this.hurtTime > 0) this.hurtTime -= dt;
    if (this.invulnerabilityTime > 0) this.invulnerabilityTime -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.breedCd > 0) this.breedCd -= dt;
    // Babyer vokser til voksne over 120 sekunder
    if (this.isBaby) {
      this.growthTimer += dt;
      this.scale = 0.5 + 0.5 * Math.min(1, this.growthTimer / 120);
      if (this.growthTimer >= 120) { this.isBaby = false; this.scale = 1; }
    }
    // Tilfældige idle-lyde når spilleren er tæt på
    this.idleSoundTimer = (this.idleSoundTimer ?? (6 + Math.random() * 10)) - dt;
    if (this.idleSoundTimer <= 0) {
      this.idleSoundTimer = 10 + Math.random() * 15;
      const dSnd = Math.hypot(this.pos[0] - player.pos[0], this.pos[2] - player.pos[2]);
      if (dSnd < 16 && game.sfx && game.sfx.mobSound) game.sfx.mobSound('idle', this.type);
    }

    if (this.def.passive && !this.def.flying) {
      if (this.fleeTimer > 0) {
        // Flygter væk fra spilleren efter at være ramt (som i MC)
        this.fleeTimer -= dt;
        const dx = this.pos[0] - player.pos[0], dz = this.pos[2] - player.pos[2];
        const dist = Math.hypot(dx, dz);
        if (dist > 0.01) this.yaw = Math.atan2(dx, -dz);
        const speed = baseSpeed * 1.9;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
      } else if (this.loveTimer > 0 && !this.isBaby) {
        // Kærlighedstilstand: find en partner af samme type og par jer
        this.loveTimer -= dt;
        let partner = null, bestD = 8;
        if (game.mobs) for (const m of game.mobs.mobs) {
          if (m === this || m.type !== this.type || m.loveTimer <= 0 || m.isBaby) continue;
          const d = Math.hypot(m.pos[0] - this.pos[0], m.pos[2] - this.pos[2]);
          if (d < bestD) { bestD = d; partner = m; }
        }
        if (partner) {
          const dx = partner.pos[0] - this.pos[0], dz = partner.pos[2] - this.pos[2];
          if (bestD > 0.01) this.yaw = Math.atan2(dx, -dz);
          this.vel[0] = Math.sin(this.yaw) * baseSpeed;
          this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
          if (bestD < 1.6 && this.breedCd <= 0 && partner.breedCd <= 0) {
            const baby = new Mob(this.type,
              (this.pos[0] + partner.pos[0]) / 2, this.pos[1] + 0.1, (this.pos[2] + partner.pos[2]) / 2);
            baby.isBaby = true;
            baby.scale = 0.5;
            baby.growthTimer = 0;
            baby.health = Math.max(1, Math.round(this.def.health * 0.5));
            game.mobs.mobs.push(baby);
            this.breedCd = 30; partner.breedCd = 30;
            this.loveTimer = 0; partner.loveTimer = 0;
            if (game.onBabyBorn) game.onBabyBorn(baby);
          }
        } else {
          // Ingen partner i nærheden: vandr roligt mens kærligheden varer
          this.wanderTimer -= dt;
          if (this.wanderTimer <= 0) { this.wanderTimer = 2 + Math.random() * 3; this.yaw = Math.random() * Math.PI * 2; this.idle = Math.random() < 0.3; }
          const speed = this.idle ? 0 : baseSpeed * 0.6;
          this.vel[0] = Math.sin(this.yaw) * speed;
          this.vel[2] = -Math.cos(this.yaw) * speed;
        }
      } else {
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
      if (isWaterBlock(ahead)) this.yaw += Math.PI * (0.5 + Math.random() * 0.5);
      const speed = this.idle ? 0 : baseSpeed;
      this.vel[0] = Math.sin(this.yaw) * speed;
      this.vel[2] = -Math.cos(this.yaw) * speed;
      }
    } else if (this.type === 'creeper') {
      // Creeper: forfølger spilleren, antænder fuse tæt på og eksploderer
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      if (dist < 20 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        const speed = dist < 3.5 ? baseSpeed * 0.35 : baseSpeed;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
        if (dist < 3.2 && Math.abs(player.pos[1] - this.pos[1]) < 2.5) {
          if (this.fuseTimer === 0 && game.sfx) game.sfx.hiss();
          this.fuseTimer += dt;
          // Blink hurtigere jo tættere på eksplosion
          this.hurtTime = (Math.sin(game.elapsed * (10 + this.fuseTimer * 20)) > 0) ? 0.08 : 0;
          if (this.fuseTimer >= 1.5) {
            this.dead = true; // ingen drop ved selveksplosion
            game.explode(this.pos[0], this.pos[1] + 0.5, this.pos[2], 3);
            return;
          }
        } else if (this.fuseTimer > 0) {
          this.fuseTimer = Math.max(0, this.fuseTimer - dt * 2);
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) { this.wanderTimer = 3 + Math.random() * 3; this.yaw = Math.random() * Math.PI * 2; }
        this.vel[0] = Math.sin(this.yaw) * baseSpeed * 0.3;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed * 0.3;
        this.fuseTimer = Math.max(0, this.fuseTimer - dt);
      }
    } else if (this.type === 'spider') {
      // Edderkop: neutral i dagslys, fjendtlig i mørke eller når provokeret
      if (this.hostileTimer > 0) this.hostileTimer -= dt;
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      const hostile = this.hostileTimer > 0 || day < 0.35;
      if (hostile && dist < 22 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        this.vel[0] = Math.sin(this.yaw) * baseSpeed;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
        if (dist < 1.9 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 2) {
          this.attackCd = 1.0;
          player.damage(2, 'spider', this.pos);
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) { this.wanderTimer = 2 + Math.random() * 3; this.yaw = Math.random() * Math.PI * 2; this.idle = Math.random() < 0.4; }
        const speed = this.idle ? 0 : baseSpeed * 0.4;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
      }
    } else if (this.type === 'wolf') {
      // Ulv: neutral; tæmmet ulv følger spilleren og angriber fjendtlige mobs
      if (this.hostileTimer > 0) this.hostileTimer -= dt;
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      if (this.tamed) {
        let target = null, bestD = 10;
        if (game.mobs) for (const m of game.mobs.mobs) {
          if (m === this || m.dead || m.def.passive || m.tamed) continue;
          const d = Math.hypot(m.pos[0] - this.pos[0], m.pos[2] - this.pos[2]);
          if (d < bestD) { bestD = d; target = m; }
        }
        if (target) {
          const tx = target.pos[0] - this.pos[0], tz = target.pos[2] - this.pos[2];
          const td = Math.hypot(tx, tz);
          if (td > 0.01) {
            this.yaw = Math.atan2(tx, -tz);
            this.vel[0] = Math.sin(this.yaw) * baseSpeed;
            this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
            if (td < 1.7 && this.attackCd <= 0) {
              this.attackCd = 1.2;
              target.damage(4, game, [tx / td, 0, tz / td]);
            }
          }
        } else if (dist > 4 && dist < 30 && dist > 0.01) {
          this.yaw = Math.atan2(dx, -dz);
          this.vel[0] = Math.sin(this.yaw) * baseSpeed;
          this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
        } else { this.vel[0] = 0; this.vel[2] = 0; }
      } else if (this.hostileTimer > 0 && dist < 20 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        this.vel[0] = Math.sin(this.yaw) * baseSpeed;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
        if (dist < 1.7 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 2) {
          this.attackCd = 1.2;
          player.damage(3, 'wolf', this.pos);
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) { this.wanderTimer = 2 + Math.random() * 4; this.yaw = Math.random() * Math.PI * 2; this.idle = Math.random() < 0.4; }
        const speed = this.idle ? 0 : baseSpeed * 0.4;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
      }
    } else if (this.type === 'bat') {
      // Flagermus: flyver rundt uden tyngdekraft (def.flying)
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = 0.8 + Math.random() * 1.5;
        this.yaw = Math.random() * Math.PI * 2;
        this.flyTargetY = this.pos[1] + (Math.random() - 0.5) * 3;
      }
      this.vel[0] = Math.sin(this.yaw) * baseSpeed;
      this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
      const dy = (this.flyTargetY ?? this.pos[1]) - this.pos[1];
      this.vel[1] = Math.max(-2, Math.min(2, dy * 2));
    } else if (this.def.passive) {
      // Flyvende passive (flagermus) håndteres ovenfor; dette er reserve
      this.vel[0] = 0; this.vel[2] = 0;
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
        this.vel[0] = Math.sin(this.yaw) * baseSpeed;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
        if (dist < 1.8 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 3) {
          this.attackCd = 1.5;
          player.damage(4, 'enderman', this.pos);
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 3 + Math.random() * 3;
          this.yaw = Math.random() * Math.PI * 2;
          this.idle = Math.random() < 0.4;
        }
        const speed = this.idle ? 0 : baseSpeed * 0.4;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
      }
    } else if (this.type === 'magma' || this.type === 'slime') {
      // Magma-kube/slime: hopper efter spilleren og angriber ved kontakt
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      this.hopTimer = (this.hopTimer || 0) - dt;
      if (dist < 28 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        this.vel[0] = Math.sin(this.yaw) * baseSpeed;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
        if (this.onGround && this.hopTimer <= 0) {
          this.hopTimer = 0.7 + Math.random() * 0.5;
          this.vel[1] = 7.5;
        }
        if (dist < 1.7 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 2.2) {
          this.attackCd = 1.0;
          const dealt = player.damage(this.type === 'magma' ? 3 : 2, this.type, this.pos);
          if (dealt !== 0) player.vel[1] = Math.max(player.vel[1], 5);
        }
      } else {
        this.vel[0] = 0; this.vel[2] = 0;
        if (this.onGround && this.hopTimer <= 0) {
          this.hopTimer = 1 + Math.random() * 2;
          this.vel[1] = 6;
          this.yaw = Math.random() * Math.PI * 2;
        }
      }
    } else if (this.type === 'skeleton') {
      // Skelet: brænder i dagslys, holder afstand og skyder pile
      if (day > 0.55 && game.dim === 'overworld') {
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
      this.shootTimer = (this.shootTimer ?? (1 + Math.random() * 2)) - dt;
      if (dist < 16 && dist > 0.01 && day < 0.6) {
        this.yaw = Math.atan2(dx, -dz);
        if (dist < 5) {
          this.vel[0] = -Math.sin(this.yaw) * baseSpeed * 0.6;
          this.vel[2] = Math.cos(this.yaw) * baseSpeed * 0.6;
        } else if (dist > 10) {
          this.vel[0] = Math.sin(this.yaw) * baseSpeed;
          this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
        } else { this.vel[0] = 0; this.vel[2] = 0; }
        // Skyd pil kun med frit sigte
        if (this.shootTimer <= 0 && game.spawnProjectile) {
          const eye = [this.pos[0], this.pos[1] + 1.5, this.pos[2]];
          const target = [player.pos[0], player.pos[1] + 1.2, player.pos[2]];
          if (hasClearShot(game.world, eye, target)) {
            this.shootTimer = 2 + Math.random() * 1.5;
            game.spawnProjectile('arrow', eye, target, false);
            if (game.sfx) game.sfx.tone({ freq: 800, dur: 0.08, gain: 0.05, slideTo: 400 });
          } else {
            this.shootTimer = 0.5;
          }
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) { this.wanderTimer = 3 + Math.random() * 3; this.yaw = Math.random() * Math.PI * 2; }
        this.vel[0] = Math.sin(this.yaw) * baseSpeed * 0.35;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed * 0.35;
      }
    } else if (this.type === 'blaze') {
      // Blaze: svæver, holder afstand og skyder salvoer på 3 små ildkugler
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      this.shootTimer = (this.shootTimer ?? (1 + Math.random())) - dt;
      this.burstCount = this.burstCount || 0;
      this.burstTimer = (this.burstTimer || 0) - dt;
      if (dist < 20 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        const targetY = player.pos[1] + 1.2 + Math.sin(game.elapsed * 2 + this.id) * 0.4;
        this.vel[1] = Math.max(-3, Math.min(3, (targetY - this.pos[1]) * 2));
        if (dist < 5) { this.vel[0] = -Math.sin(this.yaw) * baseSpeed; this.vel[2] = Math.cos(this.yaw) * baseSpeed; }
        else if (dist > 9) { this.vel[0] = Math.sin(this.yaw) * baseSpeed; this.vel[2] = -Math.cos(this.yaw) * baseSpeed; }
        else { this.vel[0] = 0; this.vel[2] = 0; }
        if (this.burstCount > 0 && this.burstTimer <= 0 && game.spawnProjectile) {
          this.burstCount--;
          this.burstTimer = 0.25;
          const eye = [this.pos[0], this.pos[1] + 1.5, this.pos[2]];
          game.spawnProjectile('small_fireball', eye, [player.pos[0], player.pos[1] + 1.0, player.pos[2]], false);
          if (game.sfx) game.sfx.tone({ freq: 500, dur: 0.15, gain: 0.06, slideTo: 200, type: 'sawtooth' });
        } else if (this.shootTimer <= 0 && this.burstCount === 0 && game.spawnProjectile) {
          const eye = [this.pos[0], this.pos[1] + 1.5, this.pos[2]];
          const target = [player.pos[0], player.pos[1] + 1.0, player.pos[2]];
          if (hasClearShot(game.world, eye, target)) {
            this.burstCount = 3;
            this.burstTimer = 0;
            this.shootTimer = 3 + Math.random() * 2;
          } else this.shootTimer = 0.6;
        }
        if (dist < 1.6 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 2.2) {
          this.attackCd = 1.0;
          player.damage(4, 'blaze', this.pos);
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 2 + Math.random() * 2;
          this.yaw = Math.random() * Math.PI * 2;
          this.flyTargetY = this.pos[1] + (Math.random() - 0.5) * 2;
        }
        this.vel[0] = Math.sin(this.yaw) * baseSpeed * 0.4;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed * 0.4;
        const dy = (this.flyTargetY ?? this.pos[1]) - this.pos[1];
        this.vel[1] = Math.max(-2, Math.min(2, dy * 2));
      }
    } else if (this.type === 'ghast') {
      // Ghast: stor flyvende mob der skyder eksplosive ildkugler på lang afstand
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      this.shootTimer = (this.shootTimer ?? (2 + Math.random() * 2)) - dt;
      if (dist < 28 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        const targetY = player.pos[1] + 3.5 + Math.sin(game.elapsed * 0.8 + this.id) * 0.8;
        this.vel[1] = Math.max(-2, Math.min(2, (targetY - this.pos[1]) * 1.5));
        if (dist < 10) { this.vel[0] = -Math.sin(this.yaw) * baseSpeed; this.vel[2] = Math.cos(this.yaw) * baseSpeed; }
        else if (dist > 16) { this.vel[0] = Math.sin(this.yaw) * baseSpeed * 0.7; this.vel[2] = -Math.cos(this.yaw) * baseSpeed * 0.7; }
        else { this.vel[0] = 0; this.vel[2] = 0; }
        if (this.shootTimer <= 0 && game.spawnProjectile) {
          const eye = [this.pos[0], this.pos[1] + 1.2, this.pos[2]];
          const target = [player.pos[0], player.pos[1] + 1.0, player.pos[2]];
          if (hasClearShot(game.world, eye, target)) {
            this.shootTimer = 4 + Math.random() * 3;
            game.spawnProjectile('fireball', eye, target, false);
            if (game.sfx && game.sfx.mobSound) game.sfx.mobSound('hurt', 'ghast');
          } else this.shootTimer = 1;
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 3 + Math.random() * 3;
          this.yaw = Math.random() * Math.PI * 2;
          this.flyTargetY = this.pos[1] + (Math.random() - 0.5) * 3;
        }
        this.vel[0] = Math.sin(this.yaw) * baseSpeed * 0.4;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed * 0.4;
        const dy = (this.flyTargetY ?? this.pos[1]) - this.pos[1];
        this.vel[1] = Math.max(-2, Math.min(2, dy * 2));
      }
    } else if (this.type === 'zombified_piglin') {
      // Zombificeret grisemand: neutral indtil provokeret (brænder ikke i dagslys)
      if (this.hostileTimer > 0) this.hostileTimer -= dt;
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      if (this.hostileTimer > 0 && dist < 24 && dist > 0.01) {
        this.yaw = Math.atan2(dx, -dz);
        this.vel[0] = Math.sin(this.yaw) * baseSpeed;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed;
        if (dist < 1.7 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 2.2) {
          this.attackCd = 1.0;
          player.damage(3, 'zombified_piglin', this.pos);
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) { this.wanderTimer = 3 + Math.random() * 4; this.yaw = Math.random() * Math.PI * 2; this.idle = Math.random() < 0.4; }
        const speed = this.idle ? 0 : baseSpeed * 0.35;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
      }
    } else if (this.type === 'dragon') {
      // Ender-drage: cirkler om spilleren og dykker til angreb
      const dx = player.pos[0] - this.pos[0], dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      this.swoopTimer = (this.swoopTimer ?? (5 + Math.random() * 3)) - dt;
      this.swoopState = this.swoopState || 'circle';
      this.circleAngle = (this.circleAngle ?? Math.random() * Math.PI * 2) + dt * 0.5;
      if (this.swoopState === 'circle') {
        const tx = player.pos[0] + Math.cos(this.circleAngle) * 18;
        const tz = player.pos[2] + Math.sin(this.circleAngle) * 18;
        const ty = player.pos[1] + 8;
        const ddx = tx - this.pos[0], ddy = ty - this.pos[1], ddz = tz - this.pos[2];
        const dl = Math.hypot(ddx, ddy, ddz) || 1;
        this.vel[0] = ddx / dl * baseSpeed;
        this.vel[1] = ddy / dl * baseSpeed;
        this.vel[2] = ddz / dl * baseSpeed;
        this.yaw = Math.atan2(this.vel[0], -this.vel[2]);
        if (this.swoopTimer <= 0 && dist < 30) { this.swoopState = 'dive'; this.swoopTimer = 2.5; }
      } else if (this.swoopState === 'dive') {
        const ddx = player.pos[0] - this.pos[0], ddy = (player.pos[1] + 1) - this.pos[1], ddz = player.pos[2] - this.pos[2];
        const dl = Math.hypot(ddx, ddy, ddz) || 1;
        this.vel[0] = ddx / dl * baseSpeed * 1.6;
        this.vel[1] = ddy / dl * baseSpeed * 1.6;
        this.vel[2] = ddz / dl * baseSpeed * 1.6;
        this.yaw = Math.atan2(this.vel[0], -this.vel[2]);
        if (dist < 3.5 && this.attackCd <= 0 && Math.abs(player.pos[1] + 1 - this.pos[1]) < 3) {
          this.attackCd = 1.5;
          const dealt = player.damage(8, 'dragon', this.pos);
          if (dealt !== 0) player.vel[1] = Math.max(player.vel[1], 6);
          if (game.sfx && game.sfx.mobSound) game.sfx.mobSound('hurt', 'dragon');
        }
        if (this.swoopTimer <= 0 || dist < 2.5) { this.swoopState = 'climb'; this.swoopTimer = 3; }
      } else {
        const ty = player.pos[1] + 10;
        this.vel[1] = Math.max(-2, Math.min(4, (ty - this.pos[1]) * 1.5));
        this.vel[0] *= 0.95; this.vel[2] *= 0.95;
        if (this.swoopTimer <= 0) { this.swoopState = 'circle'; this.swoopTimer = 6 + Math.random() * 4; }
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
        const speed = dist < 12 ? baseSpeed * 1.2 : baseSpeed;
        this.vel[0] = Math.sin(this.yaw) * speed;
        this.vel[2] = -Math.cos(this.yaw) * speed;
        if (dist < 1.6 && this.attackCd <= 0 && Math.abs(player.pos[1] - this.pos[1]) < 2.2) {
          this.attackCd = 1.2;
          const dealt = player.damage(mobAttackDamage(this, 3), 'zombie', this.pos, mobWeaponOptions(this));
          damageMobWeapon(this);
          if (dealt !== 0) {
            if (player.knockback) player.knockback(dx, dz, 5, 4);
            else {
              player.vel[0] += (dx / dist) * 5;
              player.vel[2] += (dz / dist) * 5;
              player.vel[1] = Math.max(player.vel[1], 4);
            }
          }
        }
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 3 + Math.random() * 3;
          this.yaw = Math.random() * Math.PI * 2;
        }
        this.vel[0] = Math.sin(this.yaw) * baseSpeed * 0.35;
        this.vel[2] = -Math.cos(this.yaw) * baseSpeed * 0.35;
      }
    }

    if (slipperiness !== null) {
      const desiredX = this.vel[0], desiredZ = this.vel[2];
      const response = Math.hypot(desiredX, desiredZ) > 0.001 ? 4 : 0;
      this.vel[0] = slideMomentum(previousVelX, desiredX, dt, slipperiness, response);
      this.vel[2] = slideMomentum(previousVelZ, desiredZ, dt, slipperiness, response);
    }

    // Tyngdekraft (ikke for flyvende mobs som flagermus)
    if (!this.def.flying) {
      if (this.inWater) {
        this.vel[1] = waterVerticalVelocity(this.vel[1], dt, { headInWater: this.headInWater });
      } else {
        this.vel[1] -= 28 * dt;
        if (this.vel[1] < -50) this.vel[1] = -50;
      }
    }

    // Integrér med kollision
    const wasGround = this.onGround;
    this.onGround = false;
    const px = this.pos[0], pz = this.pos[2];
    // wantMove måles FØR moveAxis (kollision nulstiller vel, så ellers udløses hop aldrig)
    const wantMove = Math.hypot(this.vel[0], this.vel[2]) * dt;
    this.moveAxis(world, dt, 0);
    this.moveAxis(world, dt, 1);
    this.moveAxis(world, dt, 2);
    this.updateWaterState(world);
    const currentGroundBlock = world.getBlock(Math.floor(this.pos[0]), Math.floor(this.pos[1] - 0.2), Math.floor(this.pos[2]));
    this.onIce = !this.def.flying && this.onGround && iceSlipperiness(currentGroundBlock) !== null;

    if (this.def.flying || this.inWater || this.headInWater) this.fallPeak = this.pos[1];
    else if (!this.onGround) {
      if (this.pos[1] > this.fallPeak) this.fallPeak = this.pos[1];
    } else {
      if (!wasGround && game.onEntityLanded) game.onEntityLanded(this, Math.max(0, this.fallPeak - this.pos[1]));
      this.fallPeak = this.pos[1];
    }

    // Hop over forhindringer (1-blok trin) — cooldown så mobs ikke hopper i ét væk ved høje mure
    this.obstacleHopCd = (this.obstacleHopCd || 0) - dt;
    const moved = Math.hypot(this.pos[0] - px, this.pos[2] - pz);
    if (!this.def.flying && (wasGround || this.inWater) && this.obstacleHopCd <= 0 && wantMove > 0.002 && moved < wantMove * 0.3) {
      this.vel[1] = this.inWater && this.headInWater ? WATER_SWIM_UP_SPEED : 7.8;
      this.obstacleHopCd = 0.6;
    }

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

  damage(amount, game, knockDir, cause = '', verticalKnockbackScale = 1) {
    if (this.dead) return false;
    if (this.hasEffect('fire_resistance') && ['fire', 'lava', 'fireball', 'small_fireball'].includes(cause)) return false;
    const incoming = amount;
    if (this.invulnerabilityTime > 0) {
      if (incoming <= this.lastDamage) return false;
      amount = incoming - this.lastDamage;
    }
    this.lastDamage = incoming;
    this.health -= amount;
    this.hurtTime = 0.35;
    this.invulnerabilityTime = 0.5;
    if (game.sfx && game.sfx.mobSound) game.sfx.mobSound('hurt', this.type);
    if (this.def.passive) this.fleeTimer = 5; // dyr flygter når de rammes
    if (this.def.neutral && this.type !== 'enderman') this.hostileTimer = 12; // ulv/edderkop bliver fjendtlige
    if (this.type === 'zombified_piglin' && game.mobs) {
      // Hele gruppen bliver fjendtlig som i MC
      for (const m of game.mobs.mobs) {
        if (m.type === 'zombified_piglin' && !m.dead &&
            Math.hypot(m.pos[0] - this.pos[0], m.pos[2] - this.pos[2]) < 16) m.hostileTimer = 12;
      }
    }
    if (this.type === 'enderman') {
      this.hostileTimer = 12;
      if (Math.random() < 0.6) this.tryTeleport(game); // undviger som i Minecraft
    }
    if (knockDir && this.type !== 'enderman') {
      this.vel[0] += knockDir[0] * 4;
      this.vel[2] += knockDir[2] * 4;
      this.vel[1] = Math.max(this.vel[1], 4.5 * verticalKnockbackScale);
    }
    if (this.health <= 0) {
      // Slime deler sig i to mindre ved død (indtil mindste størrelse)
      if (this.type === 'slime' && this.scale > 0.4 && game.mobs) {
        const childScale = this.scale * 0.55;
        for (let i = 0; i < 2; i++) {
          const child = new Mob('slime',
            this.pos[0] + (Math.random() - 0.5) * 0.8,
            this.pos[1] + 0.1,
            this.pos[2] + (Math.random() - 0.5) * 0.8);
          child.scale = childScale;
          child.health = Math.max(1, Math.round(this.def.health * childScale));
          game.mobs.mobs.push(child);
        }
      }
      this.dead = true;
      if (game.onMobDeath) game.onMobDeath(this);
    }
    return true;
  }
}

// ---- Serialisering (gem/load af mobs) ----
export function serializeMob(m) {
  return {
    id: m.id, type: m.type, pos: [m.pos[0], m.pos[1], m.pos[2]], health: m.health,
    ...(m.boatId != null ? { boatId: m.boatId } : {}),
    ...(m.effects?.size ? { effects: serializeEffects(m.effects) } : {}),
    ...(m.profession ? { profession: m.profession } : {}),
    ...(Number.isFinite(m.tradeIndex) ? { tradeIndex: m.tradeIndex } : {}),
    ...(m.weapon ? { weapon: { id: m.weapon.id, count: 1, dur: m.weapon.dur } } : {}),
  };
}

export function deserializeMob(o) {
  if (!o || !MOB_TYPES[o.type]) return null;
  const m = new Mob(o.type, o.pos[0], o.pos[1], o.pos[2]);
  if (Number.isFinite(o.id) && o.id >= 1) {
    m.id = Math.floor(o.id);
    nextId = Math.max(nextId, m.id + 1);
  }
  if (Number.isFinite(o.boatId) && o.boatId >= 1) m.boatId = Math.floor(o.boatId);
  m.health = o.health ?? m.def.health;
  if (o.effects) m.effects = deserializeEffects(o.effects);
  if (typeof o.profession === 'string') m.profession = o.profession;
  if (Number.isFinite(o.tradeIndex)) m.tradeIndex = Math.max(0, Math.floor(o.tradeIndex));
  if (m.type === 'zombie') m.weapon = weaponFromSave(o.weapon);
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
    for (const m of this.mobs) {
      if (m.boatId != null) m.tickEffects(dt);
      else m.update(dt, game);
    }
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (m.dead) { this.mobs.splice(i, 1); continue; }
      if (m.boatId != null) continue;
      const d = Math.hypot(m.pos[0] - player.pos[0], m.pos[2] - player.pos[2]);
      // Passive og tæmmede mobs despawner (næsten) aldrig som i MC Java; fjendtlige forsvinder ved afstand
      const limit = (m.def.passive || m.tamed) ? 220 : 90;
      if (d > limit || Math.abs(m.pos[1] - player.pos[1]) > 70) this.mobs.splice(i, 1);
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
      if (m.boatId != null || m.def.passive !== passive) continue;
      if (Math.hypot(m.pos[0] - player.pos[0], m.pos[2] - player.pos[2]) < radius) n++;
    }
    return n;
  }

  trySpawn(game) {
    const player = game.player, world = this.world;
    const day = game.sky ? game.sky.day : 1;
    const dim = game.dim || 'overworld';
    const biome = dim === 'overworld' ? world.gen.biomeAt(Math.floor(player.pos[0]), Math.floor(player.pos[2])) : dim;
    const village = dim === 'overworld' && world.gen.villageCenter ? world.gen.villageCenter() : null;
    const nearVillage = village && Math.hypot(player.pos[0] - village.x, player.pos[2] - village.z) < 32;
    const near = (m, r) => Math.hypot(m.pos[0] - player.pos[0], m.pos[2] - player.pos[2]) < r;
    const count = (pred, r) => this.mobs.filter(m => m.boatId == null && pred(m) && near(m, r)).length;
    const passiveCount = count(m => m.def.passive, 48);
    const zombieCount = count(m => m.type === 'zombie', 40);
    const enderCount = count(m => m.type === 'enderman', 48);
    const magmaCount = count(m => m.type === 'magma', 40);
    const creeperCount = count(m => m.type === 'creeper', 40);
    const spiderCount = count(m => m.type === 'spider', 40);
    const wolfCount = count(m => m.type === 'wolf', 48);
    const rabbitCount = count(m => m.type === 'rabbit', 48);
    const batCount = count(m => m.type === 'bat', 40);
    const skeletonCount = count(m => m.type === 'skeleton', 40);
    const slimeCount = count(m => m.type === 'slime', 40);
    const blazeCount = count(m => m.type === 'blaze', 44);
    const ghastCount = count(m => m.type === 'ghast', 48);
    const zpiglinCount = count(m => m.type === 'zombified_piglin', 40);

    // Kandidater med vægte afhængig af dimension, tid og lys
    const candidates = [];
    if (dim === 'overworld') {
      if (day > 0.35 && passiveCount < 10) {
        candidates.push(['pig', 3], ['sheep', 3], ['cow', 3], ['chicken', 2]);
        if (rabbitCount < 4 && ['desert', 'snow', 'snowy_taiga', 'taiga', 'savanna'].includes(biome)) candidates.push(['rabbit', 2]);
        if (wolfCount < 2 && ['forest', 'taiga', 'snowy_taiga', 'snow'].includes(biome)) candidates.push(['wolf', biome === 'taiga' || biome === 'snowy_taiga' ? 3 : 1]);
        if (nearVillage && count(m => m.type === 'villager', 32) < 4) candidates.push(['villager', 5]);
        if (['taiga', 'snowy_taiga'].includes(biome) && count(m => m.type === 'fox', 48) < 2) candidates.push(['fox', 2]);
        if (biome === 'jungle' && count(m => m.type === 'ocelot', 48) < 2) candidates.push(['ocelot', 2]);
        if (biome === 'jungle' && count(m => m.type === 'panda', 48) < 2) candidates.push(['panda', 1]);
        if (biome === 'swamp' && count(m => m.type === 'turtle', 48) < 3) candidates.push(['turtle', 2]);
      }
      if (day < 0.3) {
        if (zombieCount < 5) candidates.push(['zombie', 5]);
        if (creeperCount < 3) candidates.push(['creeper', 3]);
        if (spiderCount < 3) candidates.push(['spider', 3]);
        if (batCount < 4) candidates.push(['bat', 2]);
        if (skeletonCount < 4) candidates.push(['skeleton', 3]);
        if (slimeCount < 2) candidates.push(['slime', biome === 'swamp' ? 5 : 1]);
        if (enderCount < 1) candidates.push(['enderman', 1]);
      }
    } else if (dim === 'end') {
      if (enderCount < 6) candidates.push(['enderman', 5]);
      if (!game.dragonDefeated && !this.mobs.some(m => m.type === 'dragon' && !m.dead)) candidates.push(['dragon', 2]);
    } else if (dim === 'nether') {
      if (magmaCount < 4) candidates.push(['magma', 5]);
      if (zpiglinCount < 4) candidates.push(['zombified_piglin', 4]);
      if (blazeCount < 2) candidates.push(['blaze', 3]);
      if (ghastCount < 1) candidates.push(['ghast', 1]);
    }
    if (!candidates.length) return;
    let total = 0;
    for (const c of candidates) total += c[1];
    let roll = Math.random() * total;
    let type = candidates[0][0];
    for (const [t, w] of candidates) { roll -= w; if (roll <= 0) { type = t; break; } }

    // Dragen spawner i luften — spring over overflade-søgningen
    if (type === 'dragon') {
      const ang = Math.random() * Math.PI * 2;
      this.mobs.push(new Mob('dragon',
        player.pos[0] + Math.cos(ang) * 22, player.pos[1] + 10, player.pos[2] + Math.sin(ang) * 22));
      if (game.onDragonSpawn) game.onDragonSpawn();
      return;
    }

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
      const light = world.getLight(wx, sy + 1, wz);
      const badGround = groundId === B.LEAVES || isWaterBlock(groundId) || groundId === B.LAVA;

      if (type === 'enderman') {
        if (badGround) continue;
        if (world.getBlock(wx, sy + 3, wz) !== 0) continue; // skal have 3 luft over
        this.mobs.push(new Mob('enderman', wx + 0.5, sy + 1.02, wz + 0.5));
        return;
      }
      if (type === 'zombie' || type === 'creeper' || type === 'spider' || type === 'bat' || type === 'skeleton' || type === 'slime') {
        if (badGround) continue;
        if (light > 7) continue; // kun i mørke
        if (type === 'bat' && light > 4) continue; // flagermus kræver ekstra mørke
        const mob = new Mob(type, wx + 0.5, sy + 1.02, wz + 0.5);
        if (type === 'zombie') equipZombie(mob);
        this.mobs.push(mob);
        return;
      }
      if (type === 'magma') {
        if (groundId !== B.NETHERRACK && groundId !== B.SOUL_SAND && groundId !== B.GLOWSTONE) continue;
        this.mobs.push(new Mob('magma', wx + 0.5, sy + 1.02, wz + 0.5));
        return;
      }
      if (type === 'zombified_piglin') {
        if (groundId !== B.NETHERRACK && groundId !== B.SOUL_SAND && groundId !== B.GLOWSTONE) continue;
        this.mobs.push(new Mob('zombified_piglin', wx + 0.5, sy + 1.02, wz + 0.5));
        return;
      }
      if (type === 'blaze') {
        if (groundId !== B.NETHERRACK && groundId !== B.SOUL_SAND && groundId !== B.GLOWSTONE) continue;
        this.mobs.push(new Mob('blaze', wx + 0.5, sy + 2.5, wz + 0.5)); // svæver over jorden
        return;
      }
      if (type === 'ghast') {
        this.mobs.push(new Mob('ghast', wx + 0.5, sy + 5, wz + 0.5)); // svæver højt over landskabet
        return;
      }
      // Passive dyr + ulv: græs/sand/sne i dagslys
      if (groundId !== B.GRASS && groundId !== B.SAND && groundId !== B.SNOW_GRASS && groundId !== B.PODZOL && groundId !== B.COARSE_DIRT && groundId !== B.MYCELIUM) continue;
      if (light < 9) continue; // dyr kun i dagslys
      if (type === 'wolf' && groundId === B.SAND) continue;
      this.mobs.push(new Mob(type, wx + 0.5, sy + 1.02, wz + 0.5));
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
