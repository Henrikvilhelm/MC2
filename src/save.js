// save.js — gem/load af verden(er) + spiller i localStorage (format v2 med dimensioner)

const KEY = 'mc2-save-v2';

export function saveGame(game) {
  try {
    const edits = {};
    for (const [dim, w] of Object.entries(game.worlds)) {
      edits[dim] = w.serializeEdits();
    }
    const data = {
      version: 2,
      seed: game.baseSeed,
      dim: game.dim,
      dimPositions: game.dimPositions,
      timeOfDay: game.timeOfDay,
      renderDist: game.renderDist,
      player: game.player.serialize(),
      inventory: game.inventory.serialize(),
      edits,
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
    if (!data || data.version !== 2) return null;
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
