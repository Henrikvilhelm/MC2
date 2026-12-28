// save.js — gem/load af verden(er) + spiller i localStorage.
// Format v5 udvides bagudkompatibelt med bl.a. containere, mobs, opskrifter og vejr.

import { serializeXpOrb } from './xp.js';
import { serializeBoat } from './boats.js';
import { serializeMob } from './mobs.js';
import { serializeMinecart } from './minecarts.js';

const KEY = 'mc2-save-v2';

// Fælles stack-format til transient UI-data (cursor og crafting-grids).
export function stackToSave(s) {
  return s ? {
    id: s.id, count: s.count === Infinity ? -1 : s.count,
    ...(s.dur != null ? { dur: s.dur } : {}),
    ...(s.ench && Object.keys(s.ench).length ? { ench: { ...s.ench } } : {}),
    ...(Number.isFinite(s.priorWork) ? { pw: s.priorWork } : {}),
    ...(Number.isFinite(s._survivalCount) ? { sv: s._survivalCount } : {}),
  } : null;
}

export function stackFromSave(s) {
  return s ? {
    id: s.id, count: s.count === -1 ? Infinity : s.count,
    ...(s.dur != null ? { dur: s.dur } : {}),
    ...(s.ench && Object.keys(s.ench).length ? { ench: { ...s.ench } } : {}),
    ...(Number.isFinite(s.pw) ? { priorWork: s.pw } : {}),
    ...(Number.isFinite(s.sv) ? { _survivalCount: s.sv } : {}),
  } : null;
}

export function weatherFromSave(o) {
  if (!o) return null;
  return {
    mode: ['clear', 'rain', 'snow'].includes(o.mode) ? o.mode : 'clear',
    timer: Number.isFinite(o.timer) ? o.timer : 120,
    intensity: Number.isFinite(o.intensity) ? o.intensity : 0,
    thunderTimer: Number.isFinite(o.thunderTimer) ? o.thunderTimer : 20,
  };
}

export function saveGame(game) {
  try {
    const edits = {};
    const furnaces = {};
    const containers = {};
    const redstoneStates = {};
    const frostedIce = {};
    for (const [dim, w] of Object.entries(game.worlds)) {
      edits[dim] = w.serializeEdits();
      furnaces[dim] = w.serializeFurnaces();
      containers[dim] = w.serializeContainers();
      redstoneStates[dim] = w.serializeRedstoneStates();
      frostedIce[dim] = w.serializeFrostedIce();
    }
    const mobs = {};
    if (game.mobsByDim) {
      for (const [dim, mm] of Object.entries(game.mobsByDim)) {
        mobs[dim] = mm.mobs.filter(m => !m.dead).map(serializeMob);
      }
    }
    const xpOrbs = {};
    if (game.xpOrbsByDim) {
      for (const [dim, list] of Object.entries(game.xpOrbsByDim)) xpOrbs[dim] = list.map(serializeXpOrb);
    }
    const boats = {};
    if (game.boatsByDim) {
      for (const [dim, list] of Object.entries(game.boatsByDim)) {
        boats[dim] = list.filter(boat => !boat.dead).map(serializeBoat);
      }
    }
    const minecarts = {};
    if (game.minecartsByDim) {
      for (const [dim, list] of Object.entries(game.minecartsByDim)) {
        minecarts[dim] = list.filter(cart => !cart.dead).map(serializeMinecart);
      }
    }
    const data = {
      version: 5,
      seed: game.baseSeed,
      dim: game.dim,
      dimPositions: game.dimPositions,
      dragonDefeated: !!game.dragonDefeated,
      playerCrystals: [...(game.playerCrystals || [])],
      timeOfDay: game.timeOfDay,
      weather: game.weather ? {
        mode: game.weather.mode,
        timer: game.weather.timer,
        intensity: game.weather.intensity,
        thunderTimer: game.weather.thunderTimer,
      } : undefined,
      renderDist: game.renderDist,
      player: game.player.serialize(),
      inventory: game.inventory.serialize(),
      // Valgfri v5-data: items på cursor/i grids må ikke forsvinde ved reload.
      transient: {
        cursor: stackToSave(game.ui && game.ui.cursorStack),
        craftGrid: game.craft ? game.craft.grid.map(stackToSave) : [],
        invCraftGrid: game.invCraft ? game.invCraft.grid.map(stackToSave) : [],
      },
      edits,
      furnaces,
      containers,
      redstoneStates,
      frostedIce,
      unlocked: [...(game.unlocked || [])],
      mobs,
      xpOrbs,
      boats,
      minecarts,
      ridingBoatId: game.ridingBoat ? game.ridingBoat.id : null,
      ridingMinecartId: game.ridingMinecart ? game.ridingMinecart.id : null,
      savedAt: Date.now(),
    };
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.warn('Kunne ikke gemme:', e);
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || ![2, 3, 4, 5].includes(data.version)) return null;
    return data;
  } catch (e) {
    console.warn('Kunne ikke loade:', e);
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem('mc2-save-v1'); // ryd også gamle saves
  } catch (e) { /* ignore */ }
}

export function hasSave() {
  try { return !!localStorage.getItem(KEY); } catch (e) { return false; }
}
