// inventory.js — hotbar (9) + lager (27), stakke op til 64, kreativ = uendelig

import { toolMaxDur } from './items.js';

export const HOTBAR_SIZE = 9;
export const STORAGE_SIZE = 27;
export const MAX_STACK = 64;

export class Inventory {
  constructor(mode = 'creative') {
    this.mode = mode;
    this.hotbar = new Array(HOTBAR_SIZE).fill(null);   // {id, count}
    this.storage = new Array(STORAGE_SIZE).fill(null);
    this.selected = 0;
    if (mode === 'creative') {
      // Start-hotbar med de mest brugte blokke
      const start = [1, 3, 4, 9, 6, 23, 24, 18, 22]; // græs, sten, brosten, planker, stamme, crafting-bord, fakkel, glas, glowstone
      start.forEach((id, i) => { this.hotbar[i] = { id, count: Infinity }; });
    }
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'creative') {
      for (let i = 0; i < HOTBAR_SIZE; i++)
        if (this.hotbar[i]) this.hotbar[i].count = Infinity;
    } else {
      for (let i = 0; i < HOTBAR_SIZE; i++)
        if (this.hotbar[i] && this.hotbar[i].count === Infinity) this.hotbar[i].count = 64;
    }
  }

  selectedItem() { return this.hotbar[this.selected]; }

  // Læg en stak et vilkårligt sted; returnerer rest (0 hvis alt passede)
  addItem(id, count = 1) {
    if (this.mode === 'creative') return 0;
    let remaining = count;
    // Fyld eksisterende stakke først
    for (const arr of [this.hotbar, this.storage]) {
      for (let i = 0; i < arr.length && remaining > 0; i++) {
        const s = arr[i];
        if (s && s.id === id && s.count < MAX_STACK) {
          const add = Math.min(MAX_STACK - s.count, remaining);
          s.count += add; remaining -= add;
        }
      }
    }
    // Så tomme pladser (hotbar først)
    for (const arr of [this.hotbar, this.storage]) {
      for (let i = 0; i < arr.length && remaining > 0; i++) {
        if (!arr[i]) {
          const add = Math.min(MAX_STACK, remaining);
          arr[i] = { id, count: add };
          const maxDur = toolMaxDur(id);
          if (maxDur > 0) arr[i].dur = maxDur; // nye værktøjer starter med fuld holdbarhed
          remaining -= add;
        }
      }
    }
    return remaining;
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
    for (const arr of [this.hotbar, this.storage])
      for (const s of arr) if (s && s.id === id) n += s.count === Infinity ? 1 : s.count;
    return n;
  }

  // Fjern op til count af et item fra hotbar+lager; returnerer rest
  removeItem(id, count = 1) {
    let remaining = count;
    for (const arr of [this.hotbar, this.storage]) {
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
    const ser = (s) => s ? { id: s.id, count: s.count === Infinity ? -1 : s.count, ...(s.dur != null ? { dur: s.dur } : {}) } : null;
    return {
      mode: this.mode,
      selected: this.selected,
      hotbar: this.hotbar.map(ser),
      storage: this.storage.map(ser),
    };
  }

  deserialize(o) {
    if (!o) return;
    const de = (s) => s ? { id: s.id, count: s.count === -1 ? Infinity : s.count, ...(s.dur != null ? { dur: s.dur } : {}) } : null;
    this.mode = o.mode || this.mode;
    this.selected = o.selected || 0;
    if (o.hotbar) this.hotbar = o.hotbar.map(de);
    if (o.storage) this.storage = o.storage.map(de);
    while (this.hotbar.length < HOTBAR_SIZE) this.hotbar.push(null);
    while (this.storage.length < STORAGE_SIZE) this.storage.push(null);
  }
}
