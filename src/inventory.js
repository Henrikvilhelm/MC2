// inventory.js — hotbar (9) + lager (27) + offhand, stakke op til 64, kreativ = uendelig

import { toolMaxDur, getItemDef } from './items.js';
import { stackToSave, stackFromSave } from './save.js';

export const HOTBAR_SIZE = 9;
export const STORAGE_SIZE = 27;
export const MAX_STACK = 64;

export class Inventory {
  constructor(mode = 'creative') {
    this.mode = mode;
    this.hotbar = new Array(HOTBAR_SIZE).fill(null);   // {id, count}
    this.storage = new Array(STORAGE_SIZE).fill(null);
    this.offhandSlots = [null];
    this.selected = 0;
    if (mode === 'creative') {
      // Start-hotbar med de mest brugte blokke
      const start = [1, 3, 4, 9, 6, 23, 24, 18, 22]; // græs, sten, brosten, planker, stamme, crafting-bord, fakkel, glas, glowstone
      start.forEach((id, i) => { this.hotbar[i] = { id, count: Infinity }; });
    }
  }

  get offhand() { return this.offhandSlots[0]; }
  set offhand(stack) { this.offhandSlots[0] = stack || null; }

  setMode(mode) {
    this.mode = mode;
    for (const arr of [this.hotbar, this.storage, this.offhandSlots]) for (const s of arr) {
      if (!s) continue;
      const maxStack = getItemDef(s.id).stack || MAX_STACK;
      if (mode === 'creative') {
        // Bevar den oprindelige finite count til en senere survival-roundtrip.
        if (s.count !== Infinity) s._survivalCount = s.count;
        s.count = Infinity;
      } else if (s.count === Infinity) {
        const original = Number.isFinite(s._survivalCount) ? s._survivalCount : maxStack;
        s.count = Math.max(1, Math.min(maxStack, original));
        delete s._survivalCount;
      }
    }
  }

  selectedItem() { return this.hotbar[this.selected]; }

  swapOffhand() {
    const selected = this.selectedItem();
    if (!selected && !this.offhand) return false;
    this.hotbar[this.selected] = this.offhand;
    this.offhand = selected;
    return true;
  }

  // Fælles additionslogik for rigtige og simulerede inventories.
  _addItemToArrays(arrays, id, count, dur = null, meta = null) {
    let remaining = count;
    const maxStack = getItemDef(id).stack || MAX_STACK;
    for (const arr of arrays) {
      for (let i = 0; i < arr.length && remaining > 0; i++) {
        const s = arr[i];
        // Fortryllede stacks må aldrig merges med almindelige stakke.
        if (s && s.id === id && s.count < maxStack && !s.ench && !(meta && meta.ench)) {
          const add = Math.min(maxStack - s.count, remaining);
          s.count += add; remaining -= add;
        }
      }
    }
    for (const arr of arrays) {
      for (let i = 0; i < arr.length && remaining > 0; i++) {
        if (!arr[i]) {
          const add = Math.min(maxStack, remaining);
          arr[i] = { id, count: add };
          const maxDur = toolMaxDur(id);
          if (dur != null) arr[i].dur = dur;
          else if (maxDur > 0) arr[i].dur = maxDur;
          if (meta && meta.ench) arr[i].ench = { ...meta.ench };
          if (meta && Number.isFinite(meta.priorWork)) arr[i].priorWork = meta.priorWork;
          if (meta && Number.isFinite(meta._survivalCount)) arr[i]._survivalCount = meta._survivalCount;
          remaining -= add;
        }
      }
    }
    return remaining;
  }

  // Læg en stak et vilkårligt sted; returnerer rest (0 hvis alt passede).
  // Creative-drops er normalt no-op; force bruges kun ved reel tilbagelevering.
  // dur bevares for værktøj i stedet for at nulstille det til fuld holdbarhed.
  addItem(id, count = 1, force = false, dur = null, meta = null) {
    if (this.mode === 'creative' && !force) return 0;
    return this._addItemToArrays([this.hotbar, this.storage], id, count, dur, meta);
  }

  // Simuler hele overførslen på klonede arrays. Det tæller korrekt med delte
  // tomme slots og eksisterende stakke på tværs af flere forskellige items.
  canAddStacks(stacks, force = false) {
    if (this.mode === 'creative' && !force) return true;
    const arrays = [this.hotbar, this.storage].map(arr => arr.map(s => s ? { ...s } : null));
    for (const s of stacks) {
      if (!s || s.count <= 0) continue;
      const count = s.count === Infinity ? 1 : s.count;
      if (this._addItemToArrays(arrays, s.id, count, s.dur ?? null, s) > 0) return false;
    }
    return true;
  }

  // Fjern ét item fra valgt hotbar-slot (survival)
  consumeSelected() {
    const s = this.selectedItem();
    if (!s) return;
    if (this.mode === 'creative') return;
    s.count--;
    if (s.count <= 0) this.hotbar[this.selected] = null;
  }

  countItem(id) {
    let n = 0;
    for (const arr of [this.hotbar, this.storage, this.offhandSlots])
      for (const s of arr) if (s && s.id === id) n += s.count === Infinity ? 1 : s.count;
    return n;
  }

  // Fjern op til count af et item fra hotbar+lager+offhand; returnerer rest
  removeItem(id, count = 1) {
    let remaining = count;
    for (const arr of [this.hotbar, this.storage, this.offhandSlots]) {
      for (let i = 0; i < arr.length && remaining > 0; i++) {
        const s = arr[i];
        if (s && s.id === id && s.count !== Infinity) {
          const take = Math.min(s.count, remaining);
          s.count -= take; remaining -= take;
          if (s.count <= 0) arr[i] = null;
        }
      }
    }
    return remaining;
  }

  serialize() {
    return {
      mode: this.mode,
      selected: this.selected,
      hotbar: this.hotbar.map(stackToSave),
      storage: this.storage.map(stackToSave),
      offhand: stackToSave(this.offhand),
    };
  }

  deserialize(o) {
    if (!o) return;
    this.mode = o.mode || this.mode;
    this.selected = o.selected || 0;
    if (o.hotbar) this.hotbar = o.hotbar.map(stackFromSave);
    if (o.storage) this.storage = o.storage.map(stackFromSave);
    this.offhand = stackFromSave(o.offhand);
    while (this.hotbar.length < HOTBAR_SIZE) this.hotbar.push(null);
    while (this.storage.length < STORAGE_SIZE) this.storage.push(null);
  }
}
