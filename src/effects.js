// effects.js — status effect-definitioner og save-venlige tilstande (ingen DOM).

export const EFFECT_DEFS = {
  speed: {
    name: 'Swiftness', nameDa: 'Hurtighed', color: '#7df0e4', defaultDuration: 180,
    speedPerLevel: 0.20,
  },
  fire_resistance: {
    name: 'Fire Resistance', nameDa: 'Brandmodstand', color: '#ffb040', defaultDuration: 180,
  },
  poison: {
    name: 'Poison', nameDa: 'Gift', color: '#a45ad8', defaultDuration: 45,
    interval: 2, damage: 1, minHealth: 1,
  },
  regeneration: {
    name: 'Regeneration', nameDa: 'Regenerering', color: '#ff6a8a', defaultDuration: 45,
    interval: 3, heal: 1,
  },
};

export function createEffect(type, duration, amplifier = 0) {
  const def = EFFECT_DEFS[type];
  if (!def) return null;
  const total = Number.isFinite(duration) && duration > 0 ? duration : def.defaultDuration;
  return {
    type,
    time: total,
    duration: total,
    amplifier: Math.max(0, Math.floor(amplifier || 0)),
    timer: 0,
  };
}

export function speedMultiplier(effect) {
  if (!effect) return 1;
  const def = EFFECT_DEFS.speed;
  return 1 + def.speedPerLevel * (effect.amplifier + 1);
}

export function serializeEffects(effects) {
  if (!effects) return [];
  return [...effects.values()].map(e => ({
    type: e.type,
    time: e.time,
    duration: e.duration,
    amplifier: e.amplifier,
    timer: e.timer || 0,
  }));
}

export function deserializeEffects(list) {
  const out = new Map();
  if (!Array.isArray(list)) return out;
  for (const o of list) {
    const e = createEffect(o && o.type, o && o.duration, o && o.amplifier);
    if (!e) continue;
    if (Number.isFinite(o.time) && o.time > 0) e.time = o.time;
    if (Number.isFinite(o.timer) && o.timer >= 0) e.timer = o.timer;
    out.set(e.type, e);
  }
  return out;
}
