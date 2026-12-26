// save.js — gem/load af verden + spiller i localStorage

const KEY = 'mc2-save-v1';

export function saveGame(game) {
  try {
    const data = {
      version: 1,
      seed: game.world.seed,
      timeOfDay: game.timeOfDay,
      renderDist: game.renderDist,
      player: game.player.serialize(),
      inventory: game.inventory.serialize(),
      edits: game.world.serializeEdits(),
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
    if (!data || data.version !== 1) return null;
    return data;
  } catch (e) {
    console.warn('Kunne ikke loade:', e);
    return null;
  }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}

export function hasSave() {
  try { return !!localStorage.getItem(KEY); } catch (e) { return false; }
}
