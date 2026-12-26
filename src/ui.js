// ui.js — al DOM-baseret UI: hotbar, hjerter, inventory, menuer, debug, toast

import { BLOCKS, CREATIVE_BLOCKS } from './blocks.js';
import { drawBlockIcon } from './textures.js';
import { HOTBAR_SIZE, STORAGE_SIZE, MAX_STACK } from './inventory.js';

const HEART_PX = [
  ' XX XX ',
  'XXXXXXX',
  'XXXXXXX',
  'XXXXXXX',
  ' XXXXX ',
  '  XXX  ',
  '   X   ',
];

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: document.getElementById('hud'),
      menu: document.getElementById('menu'),
      inventory: document.getElementById('inventory'),
      invBody: document.getElementById('inv-body'),
      invTitle: document.getElementById('inv-title'),
      hotbar: document.getElementById('hotbar'),
      hearts: document.getElementById('hearts'),
      debug: document.getElementById('debug'),
      breakbar: document.getElementById('breakbar'),
      breakbarFill: document.getElementById('breakbar-fill'),
      selname: document.getElementById('selname'),
      loading: document.getElementById('loading'),
      loadpct: document.getElementById('loadpct'),
      btnPlay: document.getElementById('btn-play'),
      btnSave: document.getElementById('btn-save'),
      btnNew: document.getElementById('btn-new'),
      inpSeed: document.getElementById('inp-seed'),
      inpMode: document.getElementById('inp-mode'),
      inpRender: document.getElementById('inp-render'),
      menuMain: document.getElementById('menu-main'),
    };
    this.slots = [];
    this.heartEls = [];
    this.debugOn = false;
    this.cursorStack = null;
    this.selNameTimer = null;
    this.toastTimer = null;
  }

  init() {
    // Hotbar
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const d = document.createElement('div');
      d.className = 'slot';
      const cv = document.createElement('canvas');
      cv.width = cv.height = 48;
      const count = document.createElement('span');
      count.className = 'count';
      d.appendChild(cv); d.appendChild(count);
      this.el.hotbar.appendChild(d);
      this.slots.push({ div: d, canvas: cv, count });
    }
    // Hjerter
    for (let i = 0; i < 10; i++) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 18;
      cv.className = 'heart';
      this.el.hearts.appendChild(cv);
      this.heartEls.push(cv);
    }
    // Toast
    this.toast = document.createElement('div');
    this.toast.style.cssText = 'position:fixed;top:12%;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.65);color:#fff;padding:8px 18px;border-radius:8px;font:14px monospace;opacity:0;transition:opacity .3s;pointer-events:none;z-index:40;';
    document.body.appendChild(this.toast);
    // Inventory-cursor
    this.cursorEl = document.createElement('div');
    this.cursorEl.id = 'inv-cursor';
    const cc = document.createElement('canvas');
    cc.width = cc.height = 48;
    this.cursorEl.appendChild(cc);
    this.cursorCount = document.createElement('span');
    this.cursorCount.className = 'count';
    this.cursorEl.appendChild(this.cursorCount);
    document.body.appendChild(this.cursorEl);
    this.cursorCanvas = cc;

    // Menu-knapper
    this.el.btnPlay.addEventListener('click', () => this.game.onPlayButton());
    this.el.btnSave.addEventListener('click', () => {
      if (this.game.saveNow()) this.toastMsg('Verden gemt ✔');
      else this.toastMsg('Kunne ikke gemme');
    });
    this.el.btnNew.addEventListener('click', () => this.game.onNewWorldButton());

    document.addEventListener('mousemove', (e) => {
      if (this.game.state === 'inventory') {
        this.cursorEl.style.left = e.clientX + 'px';
        this.cursorEl.style.top = e.clientY + 'px';
      }
    });

    this.refreshHotbar();
    this.refreshHearts();
  }

  // ---- Hotbar ----
  refreshHotbar() {
    const inv = this.game.inventory;
    if (!inv) return;
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const s = this.slots[i];
      const stack = inv.hotbar[i];
      const ctx = s.canvas.getContext('2d');
      ctx.clearRect(0, 0, 48, 48);
      if (stack) {
        drawBlockIcon(s.canvas, BLOCKS[stack.id], this.game.atlas);
        s.count.textContent = (stack.count === Infinity || stack.count > 1) && stack.count !== Infinity ? stack.count : '';
        if (stack.count === Infinity) s.count.textContent = '';
      } else {
        s.count.textContent = '';
      }
      s.div.classList.toggle('selected', i === inv.selected);
    }
  }

  showSelName(name) {
    this.el.selname.textContent = name;
    this.el.selname.classList.add('show');
    clearTimeout(this.selNameTimer);
    this.selNameTimer = setTimeout(() => this.el.selname.classList.remove('show'), 1400);
  }

  // ---- Hjerter ----
  refreshHearts() {
    const p = this.game.player;
    if (!p) return;
    const hp = p.health;
    this.heartEls.forEach((cv, i) => {
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 18, 18);
      const heartVal = hp - i * 2; // 2, 1 eller <=0
      const scale = 2.2, ox = 1.3, oy = 1.5;
      for (let y = 0; y < HEART_PX.length; y++) {
        for (let x = 0; x < 7; x++) {
          if (HEART_PX[y][x] !== 'X') continue;
          let color = '#3d3d3d';
          if (heartVal >= 2) color = '#e03131';
          else if (heartVal === 1 && x < 3) color = '#e03131';
          else if (heartVal === 1 && x === 3) color = '#e03131';
          ctx.fillStyle = color;
          ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
        }
      }
    });
    // Skjul hjerter i kreativ
    this.el.hearts.style.display = (p.mode === 'survival') ? 'flex' : 'none';
  }

  // ---- Breakbar ----
  breakbar(show, pct) {
    this.el.breakbar.classList.toggle('hidden', !show);
    if (show) this.el.breakbarFill.style.width = Math.min(100, pct * 100) + '%';
  }

  // ---- Debug ----
  toggleDebug() {
    this.debugOn = !this.debugOn;
    this.el.debug.classList.toggle('hidden', !this.debugOn);
  }

  updateDebug(text) {
    if (this.debugOn) this.el.debug.textContent = text;
  }

  // ---- Menu ----
  showMenu(show) {
    this.el.menu.classList.toggle('hidden', !show);
    if (show) {
      const has = !!this.game.world;
      this.el.btnPlay.textContent = has ? '▶ Fortsæt' : '▶ Spil';
      this.el.menuMain.classList.remove('hidden');
      this.el.loading.classList.add('hidden');
    }
  }

  showHud(show) {
    this.el.hud.classList.toggle('hidden', !show);
  }

  setLoading(show, pct) {
    this.el.loading.classList.toggle('hidden', !show);
    if (pct != null) this.el.loadpct.textContent = Math.round(pct * 100) + '%';
  }

  toastMsg(msg) {
    this.toast.textContent = msg;
    this.toast.style.opacity = '1';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toast.style.opacity = '0'; }, 1800);
  }

  // ---- Inventory ----
  openInventory() {
    this.cursorStack = null;
    this.cursorEl.style.display = 'none';
    this.buildInventory();
    this.el.inventory.classList.remove('hidden');
    this.showHud(false);
  }

  closeInventory() {
    // Læg cursor-stak tilbage
    if (this.cursorStack) {
      const inv = this.game.inventory;
      const rest = inv.addItem(this.cursorStack.id, this.cursorStack.count === Infinity ? 1 : this.cursorStack.count);
      if (rest > 0) this.game.ui.toastMsg('Inventory fuld — item tabt');
      this.cursorStack = null;
    }
    this.cursorEl.style.display = 'none';
    this.el.inventory.classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  makeSlotEl(stack, onClick) {
    const d = document.createElement('div');
    d.className = 'slot';
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    d.appendChild(cv);
    const count = document.createElement('span');
    count.className = 'count';
    d.appendChild(count);
    if (stack) {
      drawBlockIcon(cv, BLOCKS[stack.id], this.game.atlas);
      if (stack.count !== Infinity && stack.count > 1) count.textContent = stack.count;
    }
    d.addEventListener('click', onClick);
    return d;
  }

  buildInventory() {
    const inv = this.game.inventory;
    const body = this.el.invBody;
    body.innerHTML = '';
    if (inv.mode === 'creative') {
      this.el.invTitle.textContent = 'Kreativ — klik en blok for at lægge den i valgt hotbar-slot';
      const section = document.createElement('div');
      section.className = 'inv-section';
      const grid = document.createElement('div');
      grid.className = 'inv-grid';
      grid.style.gridTemplateColumns = `repeat(7, 52px)`;
      for (const id of CREATIVE_BLOCKS) {
        const el = this.makeSlotEl({ id, count: Infinity }, () => {
          inv.hotbar[inv.selected] = { id, count: Infinity };
          this.game.sfx.click();
          this.refreshHotbar();
          this.showSelName(BLOCKS[id].name);
        });
        grid.appendChild(el);
      }
      section.appendChild(grid);
      body.appendChild(section);
      // Vis også hotbar så man kan se resultatet
      const hb = document.createElement('div');
      hb.className = 'inv-section';
      const lbl = document.createElement('div');
      lbl.className = 'inv-label';
      lbl.textContent = 'Hotbar';
      const row = document.createElement('div');
      row.className = 'inv-grid';
      row.style.gridTemplateColumns = `repeat(9, 52px)`;
      for (let i = 0; i < HOTBAR_SIZE; i++) {
        const el = this.makeSlotEl(inv.hotbar[i], () => {
          inv.selected = i;
          this.refreshHotbar();
          this.buildInventory();
        });
        if (i === inv.selected) el.classList.add('selected');
        row.appendChild(el);
      }
      hb.appendChild(lbl); hb.appendChild(row);
      body.appendChild(hb);
    } else {
      this.el.invTitle.textContent = 'Inventory';
      // Lager
      const st = document.createElement('div');
      st.className = 'inv-section';
      const lbl1 = document.createElement('div');
      lbl1.className = 'inv-label';
      lbl1.textContent = 'Lager';
      const grid = document.createElement('div');
      grid.className = 'inv-grid';
      grid.style.gridTemplateColumns = `repeat(9, 52px)`;
      for (let i = 0; i < STORAGE_SIZE; i++) {
        grid.appendChild(this.makeSlotEl(inv.storage[i], () => this.slotClick(inv.storage, i)));
      }
      st.appendChild(lbl1); st.appendChild(grid);
      body.appendChild(st);
      // Hotbar
      const hb = document.createElement('div');
      hb.className = 'inv-section';
      const lbl2 = document.createElement('div');
      lbl2.className = 'inv-label';
      lbl2.textContent = 'Hotbar';
      const row = document.createElement('div');
      row.className = 'inv-grid';
      row.style.gridTemplateColumns = `repeat(9, 52px)`;
      for (let i = 0; i < HOTBAR_SIZE; i++) {
        const el = this.makeSlotEl(inv.hotbar[i], () => this.slotClick(inv.hotbar, i));
        if (i === inv.selected) el.classList.add('selected');
        row.appendChild(el);
      }
      hb.appendChild(lbl2); hb.appendChild(row);
      body.appendChild(hb);
    }
  }

  slotClick(arr, i) {
    const cur = this.cursorStack;
    const slot = arr[i];
    if (!cur && !slot) return;
    if (!cur) { this.cursorStack = slot; arr[i] = null; }
    else if (!slot) { arr[i] = cur; this.cursorStack = null; }
    else if (slot.id === cur.id && slot.count !== Infinity && cur.count !== Infinity) {
      const total = slot.count + cur.count;
      if (total <= MAX_STACK) { slot.count = total; this.cursorStack = null; }
      else { slot.count = MAX_STACK; cur.count = total - MAX_STACK; }
    } else { arr[i] = cur; this.cursorStack = slot; }
    this.game.sfx.click();
    this.buildInventory();
    this.refreshHotbar();
    this.updateCursorEl();
  }

  updateCursorEl() {
    if (!this.cursorStack) { this.cursorEl.style.display = 'none'; return; }
    this.cursorEl.style.display = 'block';
    const ctx = this.cursorCanvas.getContext('2d');
    ctx.clearRect(0, 0, 48, 48);
    drawBlockIcon(this.cursorCanvas, BLOCKS[this.cursorStack.id], this.game.atlas);
    this.cursorCount.textContent = (this.cursorStack.count !== Infinity && this.cursorStack.count > 1) ? this.cursorStack.count : '';
  }
}
