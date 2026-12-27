// save.js — gem/load af verden(er) + spiller i localStorage (format v5: + containere + oplåste opskrifter)

const KEY = 'mc2-save-v2';

export function saveGame(game) {
  try {
    const edits = {};
    const furnaces = {};
    const containers = {};
    for (const [dim, w] of Object.entries(game.worlds)) {
      edits[dim] = w.serializeEdits();
      furnaces[dim] = w.serializeFurnaces();
      containers[dim] = w.serializeContainers();
    }
    const mobs = {};
    if (game.mobsByDim) {
      for (const [dim, mm] of Object.entries(game.mobsByDim)) {
        mobs[dim] = mm.mobs.filter(m => !m.dead).map(m => ({
          type: m.type,
          pos: [m.pos[0], m.pos[1], m.pos[2]],
          health: m.health,
        }));
      }
    }
    const data = {
      version: 5,
      seed: game.baseSeed,
      dim: game.dim,
      dimPositions: game.dimPositions,
      timeOfDay: game.timeOfDay,
      renderDist: game.renderDist,
      player: game.player.serialize(),
      inventory: game.inventory.serialize(),
      edits,
      furnaces,
      containers,
      unlocked: [...(game.unlocked || [])],
      mobs,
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
