// ui.js — al DOM-baseret UI: hotbar, hjerter, inventory, menuer, debug, toast

import { BLOCKS, B, BIOME_BLOCK_IDS } from './blocks.js';
import { drawBlockIcon } from './textures.js';
import { HOTBAR_SIZE, STORAGE_SIZE, MAX_STACK } from './inventory.js';
import { getItemDef, drawItemIcon, I, ITEMS, toolMaxDur, ARMOR_ITEM_IDS, SPLASH_POTION_ITEMS, BOAT_ITEMS, NETHERITE_GEAR_IDS } from './items.js';
import { COOK_TIME, RECIPES } from './recipes.js';
import { EFFECT_DEFS } from './effects.js';
import { BREW_TIME, BREWING_SLOTS } from './brewing.js';
import { ENCHANTMENTS, armorStats } from './enchanting.js';

const HEART_PX = [
  ' XX XX ',
  'XXXXXXX',
  'XXXXXXX',
  'XXXXXXX',
  ' XXXXX ',
  '  XXX  ',
  '   X   ',
];

const HUNGER_PX = [
  '  XXX  ',
  ' XXXXX ',
  'XXXXXXX',
  'XXXXXXX',
  ' XXXXX ',
  '  XXX  ',
  '  XX   ',
  '  X    ',
  '  X    ',
];

// Splash-tekster til hovedmenuen (som Minecrafts gule roterede tekst)
const SPLASHES = [
  'Nu med TNT!', '100% procedurel!', 'Ingen build-step!', 'WebGL2 power!',
  'Også med redstone!', 'Free look!', '198 tests bestået!', 'Nu med Vibrant Visuals!', 'Nu med landbrug!', 'Nu med brygning!', 'Nu med pistons!', 'Nu med strongholds!',
  'Nu med enchanting!', 'Ambolten virker!', 'Blokken er større!', 'Husk at spise!', 'Nether venter!', 'Crafting since 2025!',
  'Armen er 3D!', 'Lavet fra bunden!', 'Ingen eksterne assets!',
];

// Kreative inventory-faner (som MC's creative tabs)
const CREATIVE_TABS = [
  {
    name: 'Byggeblokke', icon: B.GRASS, ids: [
      B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.SAND, B.SANDSTONE, B.GRAVEL, B.LOG, B.PLANKS,
      B.GLASS, B.BRICKS, B.SNOW, B.SNOW_GRASS, B.CACTUS, B.BEDROCK, B.GLOWSTONE, B.STONE_BRICKS, B.WOOL,
      B.SMOOTH_STONE, B.ANDESITE, B.DIORITE, B.GRANITE, B.DEEPSLATE, B.TUFF, B.CALCITE,
      B.CLAY, B.TERRACOTTA, B.CONCRETE, B.QUARTZ_BLOCK, B.NETHER_BRICKS, B.RED_NETHER_BRICKS,
      B.PURPUR_BLOCK, B.PRISMARINE, B.BONE_BLOCK, B.HAY_BALE, B.SLIME_BLOCK, B.HONEY_BLOCK, B.MAGMA_BLOCK,
      ...BIOME_BLOCK_IDS,
    ],
  },
  {
    name: 'Malm & decoration', icon: B.CRAFTING_TABLE, ids: [
      B.COAL_ORE, B.IRON_ORE, B.GOLD_ORE, B.DIAMOND_ORE, B.EMERALD_ORE, B.EMERALD_BLOCK,
      B.COPPER_ORE, B.DEEPSLATE_COPPER_ORE, B.COPPER_BLOCK, B.EXPOSED_COPPER, B.WEATHERED_COPPER, B.OXIDIZED_COPPER,
      B.WAXED_COPPER_BLOCK, B.WAXED_EXPOSED_COPPER, B.WAXED_WEATHERED_COPPER, B.WAXED_OXIDIZED_COPPER,
      B.LEAVES, B.CRAFTING_TABLE, B.FURNACE,
      B.DOOR_CLOSED, B.TORCH, B.CHEST, B.LADDER, B.FENCE, B.TRAPDOOR_CLOSED, B.BED,
      B.QUARTZ_ORE, B.SEA_LANTERN, B.BOOKSHELF, B.NOTE_BLOCK, B.BEE_NEST,
    ],
  },
  { name: 'Redstone', icon: B.REDSTONE_BLOCK, ids: [B.REDSTONE_ORE, B.REDSTONE_TORCH_ON, B.LEVER_OFF, B.BUTTON, B.REDSTONE_LAMP, B.REDSTONE_BLOCK, B.TNT, B.REPEATER, B.CRAFTER, B.HOPPER, B.COMPARATOR, B.OBSERVER, B.PISTON, B.STICKY_PISTON, I.REDSTONE_DUST] },
  { name: 'Dimensioner', icon: B.OBSIDIAN, ids: [B.OBSIDIAN, B.NETHERRACK, B.SOUL_SAND, B.LAVA, B.WATER, B.END_STONE, B.DRAGON_EGG, B.END_PORTAL_FRAME, B.END_CRYSTAL, I.ENDER_PEARL, I.EYE_OF_ENDER] },
  { name: 'Værktøj', icon: I.DIAMOND_PICKAXE, ids: [I.WOOD_PICKAXE, I.STONE_PICKAXE, I.IRON_PICKAXE, I.DIAMOND_PICKAXE, I.WOOD_AXE, I.STONE_AXE, I.IRON_AXE, I.DIAMOND_AXE, I.WOOD_SHOVEL, I.STONE_SHOVEL, I.IRON_SHOVEL, I.DIAMOND_SHOVEL, I.WOOD_SWORD, I.STONE_SWORD, I.IRON_SWORD, I.DIAMOND_SWORD, I.FLINT_STEEL, I.SHEARS, I.BOW, I.ARROW, I.CLOCK, I.COMPASS, I.SHIELD] },
  { name: 'Mad', icon: I.COOKED_BEEF, ids: [I.RAW_BEEF, I.COOKED_BEEF, I.RAW_PORKCHOP, I.COOKED_PORKCHOP, I.RAW_CHICKEN, I.COOKED_CHICKEN, I.RAW_MUTTON, I.COOKED_MUTTON, I.APPLE, I.ROTTEN_FLESH, I.GOLDEN_APPLE] },
  {
    name: 'Landbrug', icon: I.WHEAT_SEEDS, ids: [
      B.FARMLAND, B.PUMPKIN, I.WHEAT_SEEDS, I.WHEAT, I.CARROT, I.POTATO, I.BREAD, I.BAKED_POTATO,
      I.BEETROOT_SEEDS, I.BEETROOT, I.BEETROOT_SOUP, I.MELON_SEEDS, I.PUMPKIN_SEEDS,
      I.PUMPKIN_PIE, I.POISONOUS_POTATO, I.BOWL, I.EGG,
      I.WOOD_HOE, I.STONE_HOE, I.IRON_HOE, I.DIAMOND_HOE,
    ],
  },
  {
    name: 'Brygning', icon: I.POTION_SWIFTNESS, ids: [
      B.BREWING_STAND, B.SUGAR_CANE, B.MELON, I.GLASS_BOTTLE, I.WATER_BOTTLE,
      I.BLAZE_POWDER, I.GLOWSTONE_DUST, I.BLAZE_ROD, I.GHAST_TEAR, I.GOLD_NUGGET, I.MAGMA_CREAM,
      I.NETHER_WART, I.AWKWARD_POTION, I.POTION_HEALING,
      I.POTION_SWIFTNESS, I.POTION_FIRE_RESISTANCE, I.POTION_POISON, I.POTION_REGENERATION,
      I.POTION_SWIFTNESS_EXTENDED, I.POTION_FIRE_RESISTANCE_EXTENDED, I.POTION_POISON_EXTENDED, I.POTION_REGENERATION_EXTENDED,
      I.POTION_HEALING_ENHANCED, I.POTION_SWIFTNESS_ENHANCED, I.POTION_POISON_ENHANCED, I.POTION_REGENERATION_ENHANCED,
      ...SPLASH_POTION_ITEMS,
      I.SUGAR, I.MELON_SLICE, I.GLISTERING_MELON, I.SPIDER_EYE,
    ],
  },
  {
    name: 'Diverse', icon: I.DIAMOND, ids: [
      I.STICK, I.COAL, I.GUNPOWDER, I.IRON_INGOT, I.GOLD_INGOT, I.RAW_COPPER, I.COPPER_INGOT,
      I.DIAMOND, I.EMERALD, I.FLINT, I.MAGMA_CREAM,
      I.STRING, I.FEATHER, I.LEATHER, I.SNOWBALL, I.BONE, I.SLIMEBALL,
      I.QUARTZ, I.CLAY_BALL, I.BRICK, I.NETHER_BRICK, I.HONEYCOMB,
      I.PRISMARINE_SHARD, I.PRISMARINE_CRYSTAL, I.PAPER, I.BOOK,
    ],
  },
  { name: 'Mobs', icon: I.SPAWN_EGG_PIG, ids: Object.keys(ITEMS).map(Number).filter(id => ITEMS[id] && ITEMS[id].spawnMob) },
  { name: 'Enchanting', icon: B.ENCHANTING_TABLE, ids: [
    B.ENCHANTING_TABLE, B.ANVIL, B.LAPIS_ORE, B.LAPIS_BLOCK, B.IRON_BLOCK, B.BOOKSHELF,
    I.LAPIS_LAZULI, I.BOOK, I.ENCHANTED_BOOK,
    ...ARMOR_ITEM_IDS,
  ] },
  {
    name: 'Fishing', icon: I.FISHING_ROD, ids: [
      I.FISHING_ROD, I.RAW_COD, I.COOKED_COD, I.RAW_SALMON, I.COOKED_SALMON,
      I.TROPICAL_FISH, I.PUFFERFISH, I.INK_SAC, I.SADDLE, I.NAME_TAG,
    ],
  },
  { name: 'Transport', icon: I.OAK_BOAT, ids: [...BOAT_ITEMS, B.RAIL_X, B.RAIL_Z, I.MINECART] },
  { name: 'Netherite', icon: I.NETHERITE_INGOT, ids: [
    B.ANCIENT_DEBRIS, I.NETHERITE_SCRAP, I.NETHERITE_INGOT, B.NETHERITE_BLOCK,
    B.SMITHING_TABLE, I.NETHERITE_UPGRADE, ...NETHERITE_GEAR_IDS,
  ] },
  { name: 'Ice', icon: B.ICE, ids: [B.ICE, B.PACKED_ICE, B.BLUE_ICE] },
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
      hunger: document.getElementById('hunger'),
      debug: document.getElementById('debug'),
      effects: document.getElementById('effects'),
      breakbar: document.getElementById('breakbar'),
      breakbarFill: document.getElementById('breakbar-fill'),
      selname: document.getElementById('selname'),
      lockhint: document.getElementById('lockhint'),
      lookdot: document.getElementById('lookdot'),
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
    this.offhandSlot = null;
    this.heartEls = [];
    this.hungerEls = [];
    this.ccTab = 0;        // kreativ-fane
    this.ccScroll = 0;     // kreativ-scroll (rækker)
    this.ccSearch = '';    // kreativ-søgtekst
    this.rbOpen = false;     // recipe book sidepanel åben
    this.rbTab = -1;         // recipe book-fane (-1 = alle)
    this._ccWrap = null;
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
      const dur = document.createElement('div');
      dur.className = 'durbar hidden';
      dur.appendChild(document.createElement('div'));
      d.appendChild(cv); d.appendChild(count); d.appendChild(dur);
      this.el.hotbar.appendChild(d);
      this.slots.push({ div: d, canvas: cv, count, dur });
    }
    const offhand = document.createElement('div');
    offhand.className = 'slot offhand-slot';
    offhand.title = 'Offhand (Q)';
    const offhandCanvas = document.createElement('canvas');
    offhandCanvas.width = offhandCanvas.height = 48;
    const offhandCount = document.createElement('span');
    offhandCount.className = 'count';
    const offhandDur = document.createElement('div');
    offhandDur.className = 'durbar hidden';
    offhandDur.appendChild(document.createElement('div'));
    offhand.appendChild(offhandCanvas); offhand.appendChild(offhandCount); offhand.appendChild(offhandDur);
    this.el.hotbar.appendChild(offhand);
    this.offhandSlot = { div: offhand, canvas: offhandCanvas, count: offhandCount, dur: offhandDur };
    // Hjerter
    for (let i = 0; i < 10; i++) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 18;
      cv.className = 'heart';
      this.el.hearts.appendChild(cv);
      this.heartEls.push(cv);
    }
    // Sult (kølle-ikoner)
    if (this.el.hunger) {
      for (let i = 0; i < 10; i++) {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 18;
        cv.className = 'heart';
        this.el.hunger.appendChild(cv);
        this.hungerEls.push(cv);
      }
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
    const vibCb = document.getElementById('inp-vibrant');
    if (vibCb) {
      vibCb.checked = !!this.game.vibrant;
      vibCb.addEventListener('change', () => this.game.setVibrant(vibCb.checked));
    }
    // MC-menu-knapper: Options... åbner indstillingspanelet
    const btnOptions = document.getElementById('btn-options');
    if (btnOptions) btnOptions.addEventListener('click', () => {
      document.getElementById('menu-options').classList.toggle('hidden');
      this.game.sfx.click();
    });
    const btnOptionsBack = document.getElementById('btn-options-back');
    if (btnOptionsBack) btnOptionsBack.addEventListener('click', () => {
      document.getElementById('menu-options').classList.add('hidden');
      this.game.sfx.click();
    });
    const btnQuit = document.getElementById('btn-quit');
    if (btnQuit) btnQuit.addEventListener('click', () => {
      if (this.game.world) {
        this.game.saveNow();
        this.toastMsg('Verden gemt ✔');
        this.game.pause();
      } else {
        this.toastMsg('Luk browserfanen for at afslutte');
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (this.game.state === 'inventory') {
        this.cursorEl.style.left = e.clientX + 'px';
        this.cursorEl.style.top = e.clientY + 'px';
      }
    });

    this.refreshHotbar();
    this.refreshHearts();
    this.refreshHunger();
  }

  // Tegner et stack-ikon (blok eller item) på et canvas
  drawStackIcon(canvas, stack) {
    const def = getItemDef(stack.id);
    if (def.isBlock) drawBlockIcon(canvas, BLOCKS[stack.id], this.game.atlas);
    else drawItemIcon(canvas, def);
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
        this.drawStackIcon(s.canvas, stack);
        s.count.textContent = (stack.count !== Infinity && stack.count > 1) ? stack.count : '';
      } else {
        s.count.textContent = '';
      }
      // Holdbarheds-bjælke på værktøj
      this.updateDurBar(s.dur, stack);
      s.div.classList.toggle('selected', i === inv.selected);
      s.div.classList.toggle('enchanted', !!(stack && stack.ench && Object.keys(stack.ench).length));
    }
    if (this.offhandSlot) {
      const s = this.offhandSlot, stack = inv.offhand;
      const ctx = s.canvas.getContext('2d');
      ctx.clearRect(0, 0, 48, 48);
      if (stack) {
        this.drawStackIcon(s.canvas, stack);
        s.count.textContent = (stack.count !== Infinity && stack.count > 1) ? stack.count : '';
      } else s.count.textContent = '';
      this.updateDurBar(s.dur, stack);
      s.div.classList.toggle('enchanted', !!(stack && stack.ench && Object.keys(stack.ench).length));
    }
    this.updateHand();
    this.refreshXp();
    this.refreshArmor();
  }

  refreshXp() {
    const p = this.game.player, root = document.getElementById('xp');
    if (!p || !root) return;
    root.classList.toggle('hidden', p.mode !== 'survival');
    const pct = p.xpNext > 0 ? Math.max(0, Math.min(1, p.xpProgress / p.xpNext)) : 0;
    const fill = document.getElementById('xp-fill');
    const level = document.getElementById('xp-level');
    if (fill) fill.style.width = (pct * 100).toFixed(1) + '%';
    if (level) level.textContent = p.xpLevel > 0 ? String(p.xpLevel) : '';
  }

  refreshArmor() {
    const p = this.game.player, root = document.getElementById('armor');
    if (!p || !root) return;
    const stats = armorStats(p.armor);
    root.classList.toggle('hidden', p.mode !== 'survival' || stats.points <= 0);
    root.innerHTML = '';
    root.title = `Armor: ${stats.points} · Protection: ${stats.protection}`;
    for (let i = 0; i < 10; i++) {
      const icon = document.createElement('span');
      const value = stats.points - i * 2;
      icon.className = 'armor-point' + (value >= 2 ? ' full' : value === 1 ? ' half' : '');
      root.appendChild(icon);
    }
  }

  // Opdatér holdbarheds-bjælke under et slot-ikon
  updateDurBar(durEl, stack) {
    if (!durEl) return;
    const max = stack ? toolMaxDur(stack.id) : 0;
    if (stack && stack.dur != null && stack.dur !== Infinity && max > 0) {
      const pct = Math.max(0, Math.min(1, stack.dur / max));
      durEl.classList.remove('hidden');
      const fill = durEl.firstChild;
      fill.style.width = (pct * 100) + '%';
      fill.style.background = pct > 0.5 ? '#7ddf64' : pct > 0.25 ? '#e8c040' : '#e05050';
    } else {
      durEl.classList.add('hidden');
    }
  }

  refreshHunger() {
    const p = this.game.player;
    if (!p || !this.el.hunger) return;
    const h = p.hunger;
    this.hungerEls.forEach((cv, i) => {
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 18, 18);
      const val = h - i * 2;
      const scale = 2.2, ox = 1.3, oy = 1.5;
      for (let y = 0; y < HUNGER_PX.length; y++) {
        for (let x = 0; x < 7; x++) {
          if (HUNGER_PX[y][x] !== 'X') continue;
          let color = '#3d3d3d';
          if (val >= 2) color = '#c87a3a';
          else if (val === 1 && x < 3) color = '#c87a3a';
          ctx.fillStyle = color;
          ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
        }
      }
    });
    this.el.hunger.style.display = (p.mode === 'survival') ? 'flex' : 'none';
  }

  drawEffectIcon(canvas, type, color) {
    const ctx = canvas.getContext('2d');
    const S = canvas.width / 16;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x * S, y * S, w * S, h * S); };
    R(1, 1, 14, 14, '#00000055');
    R(2, 2, 12, 12, color);
    if (type === 'speed') {
      R(3, 9, 8, 2, '#ffffff'); R(6, 5, 7, 2, '#d8ffff'); R(4, 11, 5, 2, '#d8ffff');
      R(10, 3, 2, 2, '#ffffff'); R(3, 6, 2, 2, '#ffffff');
    } else if (type === 'fire_resistance') {
      R(5, 3, 6, 2, '#fff0b0'); R(4, 5, 8, 5, '#fff0b0'); R(5, 10, 6, 2, '#fff0b0');
      R(7, 12, 2, 2, '#fff0b0'); R(7, 5, 2, 6, '#e87820');
    } else if (type === 'poison') {
      R(5, 4, 6, 6, '#f0e8ff'); R(4, 6, 8, 4, '#f0e8ff'); R(5, 10, 2, 2, '#f0e8ff');
      R(9, 10, 2, 2, '#f0e8ff'); R(5, 6, 2, 2, '#3a1a4a'); R(9, 6, 2, 2, '#3a1a4a');
      R(7, 9, 2, 1, '#3a1a4a');
    } else if (type === 'regeneration') {
      for (let y = 0; y < HEART_PX.length; y++)
        for (let x = 0; x < 7; x++) if (HEART_PX[y][x] === 'X') R(4 + x, 4 + y, 1, 1, '#fff0f4');
    }
  }

  refreshEffects() {
    const root = this.el.effects;
    if (!root) return;
    const player = this.game.player;
    const effects = player && player.effects ? [...player.effects.values()] : [];
    root.innerHTML = '';
    root.style.display = effects.length ? 'flex' : 'none';
    for (const effect of effects) {
      const def = EFFECT_DEFS[effect.type];
      if (!def) continue;
      const row = document.createElement('div');
      row.className = 'effect';
      const cv = document.createElement('canvas');
      cv.width = cv.height = 32;
      cv.className = 'effect-icon';
      this.drawEffectIcon(cv, effect.type, def.color);
      const seconds = Math.max(0, Math.ceil(effect.time));
      const time = document.createElement('span');
      time.className = 'effect-time';
      time.textContent = seconds >= 60
        ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
        : String(seconds);
      const level = effect.amplifier > 0 ? ` ${effect.amplifier + 1}` : '';
      row.title = `${def.nameDa || def.name}${level} — ${seconds}s`;
      row.appendChild(cv); row.appendChild(time);
      root.appendChild(row);
    }
  }

  // Hånd-item: 2D-ikon for items (blokke renderes som 3D-kube af renderer)
  updateHand() {
    // 2D-håndikonet er erstattet af 3D-arm + item-quad i renderer.js
    const hand = document.getElementById('handitem');
    if (hand) hand.classList.add('hidden');
  }

  setHandSwing(s) {
    const hand = document.getElementById('handitem');
    if (hand && !hand.classList.contains('hidden')) {
      hand.style.transform = `rotate(${-15 - s * 55}deg) translate(${-s * 12}px, ${s * 16}px)`;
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
      // Knap-tekster og synlighed som i Minecraft (titel vs. pause)
      this.el.btnPlay.textContent = has ? 'Tilbage til spil' : 'Singleplayer';
      const mp = document.getElementById('btn-mp');
      const realms = document.getElementById('btn-realms');
      if (mp) mp.classList.toggle('hidden', has);
      if (realms) realms.classList.toggle('hidden', has);
      this.el.btnSave.classList.toggle('hidden', !has);
      const quit = document.getElementById('btn-quit');
      if (quit) quit.textContent = has ? 'Gem og afslut' : 'Quit Game';
      const opts = document.getElementById('menu-options');
      if (opts) opts.classList.add('hidden');
      // Baggrund: verden bagved ved pause, live panorama ved titel
      this.el.menu.style.backgroundImage = has
        ? 'linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.55))'
        : '';
      this.el.menuMain.classList.remove('hidden');
      this.el.loading.classList.add('hidden');
      const sp = document.getElementById('splash');
      if (sp) sp.textContent = SPLASHES[Math.floor(Math.random() * SPLASHES.length)];
    }
  }

  showHud(show) {
    this.el.hud.classList.toggle('hidden', !show);
  }

  showLockHint(show) {
    if (this.el.lockhint) this.el.lockhint.classList.toggle('hidden', !show);
  }

  // Lille prik der følger musen ved free look uden pointer lock
  moveLookDot(x, y, show) {
    const d = this.el.lookdot;
    if (!d) return;
    d.classList.toggle('hidden', !show);
    if (show) { d.style.left = x + 'px'; d.style.top = y + 'px'; }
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

  // ---- Boss-helbredsbar (Ender-drage) ----
  updateBossBar(dragon) {
    if (!this.bossBar) {
      this.bossBar = document.createElement('div');
      this.bossBar.id = 'boss-bar';
      this.bossBar.className = 'hidden';
      this.bossBar.innerHTML = '<div id="boss-name"></div><div id="boss-hp-wrap"><div id="boss-hp"></div></div>';
      document.getElementById('hud').appendChild(this.bossBar);
      this.bossName = this.bossBar.querySelector('#boss-name');
      this.bossHp = this.bossBar.querySelector('#boss-hp');
    }
    if (!dragon) {
      this.bossBar.classList.add('hidden');
      return;
    }
    this.bossBar.classList.remove('hidden');
    this.bossName.textContent = dragon.def.name;
    const pct = Math.max(0, Math.min(1, dragon.health / dragon.def.health));
    this.bossHp.style.width = (pct * 100).toFixed(1) + '%';
  }

  // ---- Inventory ----
  openInventory() {
    this.cursorEl.style.display = 'none';
    this.buildInventory();
    this.el.inventory.classList.remove('hidden');
    this.showHud(false);
  }

  closeInventory() {
    // Direkt kald skal også være tabsikre; Game.returnCursorStack beholder
    // remainder på cursoren og lader vinduet stå åbent, hvis inventory er fuldt.
    if (this.cursorStack && this.game && !this.game.returnCursorStack()) return false;
    this.cursorEl.style.display = 'none';
    this.el.inventory.classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
    return true;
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
      this.drawStackIcon(cv, stack);
      const def = getItemDef(stack.id);
      const enchantLines = Object.entries(stack.ench || {}).map(([id, level]) =>
        `${ENCHANTMENTS[id] ? ENCHANTMENTS[id].name : id} ${['', 'I', 'II', 'III', 'IV', 'V'][level] || level}`);
      d.title = def.name + (enchantLines.length ? '\n' + enchantLines.join('\n') : '');
      if (enchantLines.length) d.classList.add('enchanted');
      if (stack.count !== Infinity && stack.count > 1) count.textContent = stack.count;
      // Holdbarheds-bjælke
      const max = toolMaxDur(stack.id);
      if (stack.dur != null && stack.dur !== Infinity && max > 0) {
        const bar = document.createElement('div');
        bar.className = 'durbar';
        const fill = document.createElement('div');
        const pct = Math.max(0, Math.min(1, stack.dur / max));
        fill.style.width = (pct * 100) + '%';
        fill.style.background = pct > 0.5 ? '#7ddf64' : pct > 0.25 ? '#e8c040' : '#e05050';
        bar.appendChild(fill);
        d.appendChild(bar);
      }
    }
    d.addEventListener('click', onClick);
    return d;
  }

  // Hvilke item-ids vises i kreativ-gitteret (fane eller søgning på tværs)
  ccIds() {
    const q = this.ccSearch.trim().toLowerCase();
    if (q) {
      const all = [];
      for (const tab of CREATIVE_TABS)
        for (const id of tab.ids) if (!all.includes(id)) all.push(id);
      return all.filter(id => getItemDef(id).name.toLowerCase().includes(q));
    }
    return CREATIVE_TABS[this.ccTab].ids;
  }

  // Byg kreativ-gitteret med scrollbar (kaldes af søgning, hjul og fane-skift)
  buildCreativeGrid() {
    const wrap = this._ccWrap;
    if (!wrap) return;
    const inv = this.game.inventory;
    wrap.innerHTML = '';
    const ids = this.ccIds();
    const COLS = 9;
    const slot = this._ccSlot || 64;
    const k = this._ccK || 1;
    const GAP = Math.max(4, Math.round(6 * k));
    const ROW_H = slot + GAP;
    // Fast antal rækker som MC's creative-vindue (bestemt ved åbning)
    const ROWS = this._ccRows || 5;
    const totalRows = Math.ceil(ids.length / COLS);
    const maxScroll = Math.max(0, totalRows - ROWS);
    if (this.ccScroll > maxScroll) this.ccScroll = maxScroll;
    const viewport = document.createElement('div');
    viewport.className = 'cc-grid-viewport';
    viewport.style.height = (ROWS * ROW_H - GAP) + 'px';
    const grid = document.createElement('div');
    grid.className = 'cc-grid';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const idx = (this.ccScroll + r) * COLS + c;
        if (idx >= ids.length) {
          const el = this.makeSlotEl(null, null);
          el.classList.add('empty');
          grid.appendChild(el);
          continue;
        }
        const id = ids[idx];
        const el = this.makeSlotEl({ id, count: Infinity }, () => {
          inv.hotbar[inv.selected] = { id, count: Infinity };
          this.game.sfx.click();
          this.refreshHotbar();
          this.showSelName(getItemDef(id).name);
        });
        if (getItemDef(id).isBlock) el.classList.add('blk');
        grid.appendChild(el);
      }
    }
    viewport.appendChild(grid);
    wrap.appendChild(viewport);
    // Scroll-kolonne med pile og spor (som i MC)
    const col = document.createElement('div');
    col.className = 'cc-scroll-col';
    const mkBtn = (label, dir) => {
      const b = document.createElement('button');
      b.className = 'cc-scroll-btn';
      b.textContent = label;
      b.addEventListener('click', () => {
        const next = Math.max(0, Math.min(maxScroll, this.ccScroll + dir));
        if (next !== this.ccScroll) {
          this.ccScroll = next;
          this.buildCreativeGrid();
        }
      });
      return b;
    };
    col.appendChild(mkBtn('▲', -1));
    const bar = document.createElement('div');
    bar.className = 'cc-scrollbar';
    if (maxScroll > 0) {
      const thumb = document.createElement('div');
      thumb.className = 'cc-scrollbar-thumb';
      const btnH = Math.round(22 * k) + 2;
      const trackH = ROWS * ROW_H - GAP - 2 * btnH - 4;
      const thumbH = Math.max(20, trackH * (ROWS / totalRows));
      thumb.style.height = thumbH + 'px';
      thumb.style.top = ((trackH - thumbH) * (this.ccScroll / maxScroll)) + 'px';
      bar.appendChild(thumb);
    }
    col.appendChild(bar);
    col.appendChild(mkBtn('▼', 1));
    wrap.appendChild(col);
    viewport.onwheel = (e) => {
      e.preventDefault();
      const dir = e.deltaY > 0 ? 1 : -1;
      const next = Math.max(0, Math.min(maxScroll, this.ccScroll + dir));
      if (next !== this.ccScroll) {
        this.ccScroll = next;
        this.buildCreativeGrid();
      }
    };
  }

  buildInventory() {
    const inv = this.game.inventory;
    const body = this.el.invBody;
    body.innerHTML = '';
    if (inv.mode === 'creative') {
      // Centreret MC-panel (ikke fullscreen)
      const panel = this.el.inventory.querySelector('.panel');
      if (panel) panel.classList.add('cc-full');
      // GUI-scale som i MC: centreret vindue, alle mål udledes af vinduets størrelse
      const W = window.innerWidth, H = window.innerHeight;
      let slot = 48, rows = 5;
      for (const r of [5, 4, 3]) {
        const s = Math.min(
          Math.floor((W * 0.8 - 36) / 10.35),
          Math.floor((H * 0.85 - 32) / (4.38 + 1.094 * r)),
          100
        );
        if (s >= 56 || r === 3) { slot = Math.max(40, s); rows = r; break; }
      }
      const k = slot / 64;
      const tabSize = Math.max(44, Math.min(Math.round(slot * 1.3), Math.floor((W * 0.8 - 80) / (CREATIVE_TABS.length + 0.7))));
      panel.style.setProperty('--cc-k', k.toFixed(3));
      panel.style.setProperty('--cc-slot', slot + 'px');
      panel.style.setProperty('--cc-tab', tabSize + 'px');
      panel.style.setProperty('--cc-hb', slot + 'px');
      this._ccSlot = slot; this._ccK = k; this._ccTab = tabSize; this._ccRows = rows;
      // --- Faner (kategorier) + rund knap som i MC creative inventory ---
      const tabsEl = document.createElement('div');
      tabsEl.className = 'cc-tabs';
      CREATIVE_TABS.forEach((tab, ti) => {
        const el = this.makeSlotEl({ id: tab.icon, count: Infinity }, () => {
          this.ccTab = ti;
          this.ccScroll = 0;
          this.game.sfx.click();
          this.buildInventory();
        });
        el.title = tab.name;
        if (ti === this.ccTab && !this.ccSearch.trim()) el.classList.add('selected');
        tabsEl.appendChild(el);
      });
      const round = document.createElement('div');
      round.className = 'cc-round';
      round.title = 'Operator-items er ikke implementeret endnu';
      round.addEventListener('click', () => {
        this.game.sfx.click();
        this.toastMsg('Operator-items er ikke implementeret endnu');
      });
      tabsEl.appendChild(round);
      body.appendChild(tabsEl);

      // --- Søgefelt (bredt, som MC's "Search Items") ---
      const search = document.createElement('input');
      search.type = 'text';
      search.className = 'cc-search';
      search.placeholder = 'Search Items';
      search.value = this.ccSearch;
      search.addEventListener('input', () => {
        this.ccSearch = search.value;
        this.ccScroll = 0;
        this.buildCreativeGrid();
      });
      body.appendChild(search);

      // --- Gitter med scrollbar ---
      const wrap = document.createElement('div');
      wrap.className = 'cc-grid-wrap';
      body.appendChild(wrap);
      this._ccWrap = wrap;
      this.buildCreativeGrid();

      // --- Hotbar nederst ---
      const hb = document.createElement('div');
      hb.className = 'inv-section cc-hotbar';
      const row = document.createElement('div');
      row.className = 'inv-grid';
      row.style.gridTemplateColumns = 'repeat(9, var(--cc-hb))';
      for (let i = 0; i < HOTBAR_SIZE; i++) {
        const el = this.makeSlotEl(inv.hotbar[i], () => {
          inv.selected = i;
          this.refreshHotbar();
          this.buildInventory();
        });
        if (i === inv.selected) el.classList.add('selected');
        row.appendChild(el);
      }
      hb.appendChild(row);
      body.appendChild(hb);
      this.buildOffhandSlot(body);
    } else {
      const panel = this.el.inventory.querySelector('.panel');
      if (panel) panel.classList.remove('cc-full');
      this.el.invTitle.textContent = 'Inventory';
      this.attachRecipeBook(panel);
      // Recipe book-knap
      const rbBtn = document.createElement('button');
      rbBtn.className = 'rb-btn';
      rbBtn.textContent = `Opskrifter (${this.game.unlocked ? this.game.unlocked.size : 0}/${RECIPES.length})`;
      rbBtn.addEventListener('click', () => { this.rbOpen = !this.rbOpen; this.game.sfx.click(); this.buildInventory(); });
      body.appendChild(rbBtn);
      this.buildArmorSlots(body);
      this.buildOffhandSlot(body);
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

      // 2x2 crafting (survival)
      const cr = document.createElement('div');
      cr.className = 'inv-section';
      const lblCraft = document.createElement('div');
      lblCraft.className = 'inv-label';
      lblCraft.textContent = 'Crafting (2x2)';
      const craftRow = document.createElement('div');
      craftRow.className = 'craft-row';
      const grid2 = document.createElement('div');
      grid2.className = 'inv-grid';
      grid2.style.gridTemplateColumns = 'repeat(2, 52px)';
      const invCraft = this.game.invCraft;
      for (let i = 0; i < 4; i++) {
        grid2.appendChild(this.makeSlotEl(invCraft.grid[i], () => {
          this.slotClick(invCraft.grid, i, () => this.game.onInvCraftChanged());
        }));
      }
      const arrow = document.createElement('div');
      arrow.className = 'craft-arrow';
      arrow.textContent = '→';
      const resultSlot = this.makeSlotEl(invCraft.result, () => this.game.takeCraftResult('inv'));
      if (invCraft.result) resultSlot.style.borderColor = '#7ddf64';
      craftRow.appendChild(grid2); craftRow.appendChild(arrow); craftRow.appendChild(resultSlot);
      cr.appendChild(lblCraft); cr.appendChild(craftRow);
      body.appendChild(cr);
    }
  }

  slotClick(arr, i, refreshFn) {
    const cur = this.cursorStack;
    const slot = arr[i];
    if (!cur && !slot) return;
    if (!cur) { this.cursorStack = slot; arr[i] = null; }
    else if (!slot) { arr[i] = cur; this.cursorStack = null; }
    else if (slot.id === cur.id && slot.count !== Infinity && cur.count !== Infinity) {
      const maxStack = getItemDef(cur.id).stack || MAX_STACK;
      const total = slot.count + cur.count;
      if (total <= maxStack) { slot.count = total; this.cursorStack = null; }
      else { slot.count = maxStack; cur.count = total - maxStack; }
    } else { arr[i] = cur; this.cursorStack = slot; }
    this.game.sfx.click();
    if (refreshFn) refreshFn();
    else { this.buildInventory(); this.refreshHotbar(); }
    this.updateCursorEl();
  }

  // ---- Ovn-overlay ----
  openFurnace() {
    this.cursorEl.style.display = 'none';
    this.buildFurnace();
    document.getElementById('furnace').classList.remove('hidden');
    this.showHud(false);
  }

  closeFurnace() {
    this.cursorEl.style.display = 'none';
    document.getElementById('furnace').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  // ---- Kiste-overlay ----
  openChest() {
    this.cursorEl.style.display = 'none';
    this.buildChest();
    document.getElementById('chest').classList.remove('hidden');
    this.showHud(false);
  }

  closeChest() {
    this.cursorEl.style.display = 'none';
    document.getElementById('chest').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  buildChest() {
    const game = this.game;
    const c = game.chestState();
    const body = document.getElementById('chest-body');
    if (!c || !body) return;
    body.innerHTML = '';
    const lbl = document.createElement('div');
    lbl.className = 'inv-label';
    lbl.textContent = 'Kiste';
    body.appendChild(lbl);
    const grid = document.createElement('div');
    grid.className = 'inv-grid';
    grid.style.gridTemplateColumns = 'repeat(9, 52px)';
    for (let i = 0; i < c.slots.length; i++) {
      grid.appendChild(this.makeSlotEl(c.slots[i], () => {
        this.slotClick(c.slots, i, () => this.buildChest());
      }));
    }
    body.appendChild(grid);
    const inv = game.inventory;
    const lbl2 = document.createElement('div');
    lbl2.className = 'inv-label';
    lbl2.style.marginTop = '14px';
    lbl2.textContent = 'Inventory';
    body.appendChild(lbl2);
    const storageGrid = document.createElement('div');
    storageGrid.className = 'inv-grid';
    storageGrid.style.gridTemplateColumns = 'repeat(9, 52px)';
    for (let i = 0; i < STORAGE_SIZE; i++) {
      storageGrid.appendChild(this.makeSlotEl(inv.storage[i], () => {
        this.slotClick(inv.storage, i, () => this.buildChest());
      }));
    }
    const hotbarRow = document.createElement('div');
    hotbarRow.className = 'inv-grid';
    hotbarRow.style.marginTop = '6px';
    hotbarRow.style.gridTemplateColumns = 'repeat(9, 52px)';
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const el = this.makeSlotEl(inv.hotbar[i], () => {
        this.slotClick(inv.hotbar, i, () => this.buildChest());
      });
      if (i === inv.selected) el.classList.add('selected');
      hotbarRow.appendChild(el);
    }
    body.appendChild(storageGrid);
    body.appendChild(hotbarRow);
    this.updateCursorEl();
  }

  // ---- Crafter- og hopper-overlays ----
  openCrafter() {
    this.cursorEl.style.display = 'none';
    this.buildCrafter();
    document.getElementById('crafter').classList.remove('hidden');
    this.showHud(false);
  }

  closeCrafter() {
    this.cursorEl.style.display = 'none';
    document.getElementById('crafter').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  buildCrafter() {
    const game = this.game;
    const c = game.chestState();
    const body = document.getElementById('crafter-body');
    if (!c || !body) return;
    body.innerHTML = '';
    const lbl = document.createElement('div');
    lbl.className = 'inv-label';
    lbl.textContent = 'Crafter (3x3) — aktiveres med redstone-puls';
    body.appendChild(lbl);
    const row = document.createElement('div');
    row.className = 'craft-row';
    const grid = document.createElement('div');
    grid.className = 'inv-grid';
    grid.style.gridTemplateColumns = 'repeat(3, 52px)';
    for (let i = 0; i < 9; i++) {
      grid.appendChild(this.makeSlotEl(c.slots[i], () => {
        this.slotClick(c.slots, i, () => this.buildCrafter());
      }));
    }
    const arrow = document.createElement('div');
    arrow.className = 'craft-arrow';
    arrow.textContent = '→';
    const outSlot = this.makeSlotEl(c.slots[9], () => {
      // Output-slot: kun tag imod
      const cur = this.cursorStack;
      const slot = c.slots[9];
      if (!slot) return;
      const maxStack = getItemDef(slot.id).stack || MAX_STACK;
      if (!cur) { this.cursorStack = slot; c.slots[9] = null; }
      else if (cur.id === slot.id && cur.count !== Infinity && cur.count + slot.count <= maxStack) {
        cur.count += slot.count;
        c.slots[9] = null;
      } else return;
      this.game.sfx.click();
      this.buildCrafter();
      this.updateCursorEl();
    });
    if (c.slots[9]) outSlot.style.borderColor = '#7ddf64';
    row.appendChild(grid); row.appendChild(arrow); row.appendChild(outSlot);
    body.appendChild(row);
    this.buildPlayerInv(body, () => this.buildCrafter());
    this.updateCursorEl();
  }

  openHopper() {
    this.cursorEl.style.display = 'none';
    this.buildHopper();
    document.getElementById('hopper').classList.remove('hidden');
    this.showHud(false);
  }

  closeHopper() {
    this.cursorEl.style.display = 'none';
    document.getElementById('hopper').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  buildHopper() {
    const game = this.game;
    const c = game.chestState();
    const body = document.getElementById('hopper-body');
    if (!c || !body) return;
    body.innerHTML = '';
    const lbl = document.createElement('div');
    lbl.className = 'inv-label';
    lbl.textContent = 'Hopper — trækker ovenfra, skubber nedad';
    body.appendChild(lbl);
    const grid = document.createElement('div');
    grid.className = 'inv-grid';
    grid.style.gridTemplateColumns = 'repeat(5, 52px)';
    for (let i = 0; i < c.slots.length; i++) {
      grid.appendChild(this.makeSlotEl(c.slots[i], () => {
        this.slotClick(c.slots, i, () => this.buildHopper());
      }));
    }
    body.appendChild(grid);
    this.buildPlayerInv(body, () => this.buildHopper());
    this.updateCursorEl();
  }

  // ---- Brewing stand-overlay ----
  openBrewing() {
    this.cursorEl.style.display = 'none';
    this.buildBrewing();
    document.getElementById('brewing').classList.remove('hidden');
    this.showHud(false);
  }

  closeBrewing() {
    this.cursorEl.style.display = 'none';
    document.getElementById('brewing').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  buildBrewing() {
    const game = this.game;
    const st = game.brewingState();
    const body = document.getElementById('brewing-body');
    if (!st || !body) return;
    body.innerHTML = '';
    const mk = (index, label) => {
      const wrap = document.createElement('div');
      wrap.style.textAlign = 'center';
      const lbl = document.createElement('div');
      lbl.className = 'inv-label';
      lbl.textContent = label;
      wrap.appendChild(lbl);
      wrap.appendChild(this.makeSlotEl(st.slots[index], () => game.brewingSlotClick(index)));
      return wrap;
    };
    const top = document.createElement('div');
    top.className = 'craft-row';
    top.appendChild(mk(BREWING_SLOTS.INGREDIENT, 'Ingredient'));
    const mid = document.createElement('div');
    mid.style.display = 'flex'; mid.style.flexDirection = 'column'; mid.style.alignItems = 'center'; mid.style.gap = '6px';
    const flame = document.createElement('div');
    flame.className = 'furnace-flame' + (st.fuel > 0 ? ' on' : '');
    const prog = document.createElement('div');
    prog.className = 'furnace-cookbar brewing-progress';
    const fill = document.createElement('div');
    fill.style.width = Math.round(100 * Math.min(1, st.brewTime / BREW_TIME)) + '%';
    prog.appendChild(fill);
    mid.appendChild(flame); mid.appendChild(prog);
    top.appendChild(mid);
    top.appendChild(mk(BREWING_SLOTS.FUEL, 'Fuel'));
    body.appendChild(top);
    const status = document.createElement('div');
    status.className = 'brewing-status';
    status.textContent = `Fuel: ${st.fuel} batches · ${st.brewTime.toFixed(1)} / ${BREW_TIME}s`;
    body.appendChild(status);
    const bottles = document.createElement('div');
    bottles.className = 'brewing-bottle-row';
    BREWING_SLOTS.BOTTLES.forEach((index, i) => bottles.appendChild(mk(index, `Flaske ${i + 1}`)));
    body.appendChild(bottles);
    this.buildPlayerInv(body, () => this.buildBrewing());
    this.updateCursorEl();
  }

  // ---- Enchanting table ----
  openEnchanting() {
    this.cursorEl.style.display = 'none';
    this.buildEnchanting();
    document.getElementById('enchanting').classList.remove('hidden');
    this.showHud(false);
  }

  closeEnchanting() {
    this.cursorEl.style.display = 'none';
    document.getElementById('enchanting').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  buildEnchanting() {
    const game = this.game, st = game.enchantingState();
    const body = document.getElementById('enchanting-body');
    if (!st || !body) return;
    body.innerHTML = '';
    const { books, offers } = game.enchantingOffers();
    const row = document.createElement('div');
    row.className = 'craft-row enchant-input-row';
    for (const [index, label] of [[0, 'Item / bog'], [1, 'Lapis']]) {
      const wrap = document.createElement('div');
      const lbl = document.createElement('div');
      lbl.className = 'inv-label'; lbl.textContent = label;
      wrap.appendChild(lbl);
      wrap.appendChild(this.makeSlotEl(st.slots[index], () => game.enchantingSlotClick(index)));
      row.appendChild(wrap);
    }
    const info = document.createElement('div');
    info.className = 'enchant-books';
    info.textContent = `Bookshelves: ${books}/15\nLevel: ${game.player.xpLevel}`;
    row.appendChild(info);
    body.appendChild(row);
    const options = document.createElement('div');
    options.className = 'enchant-options';
    for (let i = 0; i < 3; i++) {
      const offer = offers[i];
      const btn = document.createElement('button');
      btn.className = 'enchant-option';
      btn.disabled = !offer;
      if (offer) {
        const def = ENCHANTMENTS[offer.ench];
        const roman = ['', 'I', 'II', 'III', 'IV', 'V'][offer.level] || offer.level;
        btn.textContent = `${def.name} ${roman}\n${offer.costLevels} level + ${offer.lapis} lapis`;
        btn.addEventListener('click', () => game.applyEnchantOption(i));
      } else btn.textContent = '—';
      options.appendChild(btn);
    }
    body.appendChild(options);
    const hint = document.createElement('div');
    hint.className = 'brewing-status';
    hint.textContent = 'Placér op til 15 bookshelves i 5×5-ringen med luft imellem for bedre tilbud.';
    body.appendChild(hint);
    this.buildPlayerInv(body, () => this.buildEnchanting());
    this.updateCursorEl();
  }

  // ---- Anvil ----
  openAnvil() {
    this.cursorEl.style.display = 'none';
    this.buildAnvil();
    document.getElementById('anvil').classList.remove('hidden');
    this.showHud(false);
  }

  closeAnvil() {
    this.cursorEl.style.display = 'none';
    document.getElementById('anvil').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  buildAnvil() {
    const game = this.game, st = game.anvilState(), quote = game.currentAnvilQuote();
    const body = document.getElementById('anvil-body');
    if (!st || !body) return;
    body.innerHTML = '';
    const row = document.createElement('div');
    row.className = 'craft-row';
    for (const [index, label] of [[0, 'Target'], [1, 'Offer / materiale']]) {
      const wrap = document.createElement('div');
      const lbl = document.createElement('div');
      lbl.className = 'inv-label'; lbl.textContent = label;
      wrap.appendChild(lbl);
      wrap.appendChild(this.makeSlotEl(st.slots[index], () => game.anvilSlotClick(index)));
      row.appendChild(wrap);
    }
    const arrow = document.createElement('div');
    arrow.className = 'craft-arrow'; arrow.textContent = '→'; row.appendChild(arrow);
    const out = this.makeSlotEl(quote.result, () => game.anvilSlotClick(2));
    if (quote.valid) out.style.borderColor = '#7ddf64';
    if (quote.tooExpensive) out.style.borderColor = '#e05050';
    row.appendChild(out);
    body.appendChild(row);
    const status = document.createElement('div');
    status.className = 'anvil-status' + (quote.tooExpensive ? ' too-expensive' : '');
    status.textContent = quote.valid ? `Cost: ${quote.cost} levels · Level: ${game.player.xpLevel}` : quote.reason;
    body.appendChild(status);
    this.buildPlayerInv(body, () => this.buildAnvil());
    this.updateCursorEl();
  }

  openSmithing() {
    this.cursorEl.style.display = 'none';
    this.buildSmithing();
    document.getElementById('anvil').classList.remove('hidden');
    this.showHud(false);
  }

  closeSmithing() {
    this.cursorEl.style.display = 'none';
    document.getElementById('anvil').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  buildSmithing() {
    const game = this.game, st = game.smithingState(), quote = game.currentSmithingQuote();
    const body = document.getElementById('anvil-body');
    if (!st || !body) return;
    body.innerHTML = '';
    const row = document.createElement('div');
    row.className = 'craft-row';
    for (const [index, label] of [[0, 'Template'], [1, 'Diamond gear'], [2, 'Netherite ingot']]) {
      const wrap = document.createElement('div');
      const lbl = document.createElement('div');
      lbl.className = 'inv-label'; lbl.textContent = label;
      wrap.appendChild(lbl);
      wrap.appendChild(this.makeSlotEl(st.slots[index], () => game.smithingSlotClick(index)));
      row.appendChild(wrap);
    }
    const arrow = document.createElement('div');
    arrow.className = 'craft-arrow'; arrow.textContent = '→'; row.appendChild(arrow);
    const out = this.makeSlotEl(quote.result, () => game.smithingSlotClick(3));
    if (quote.valid) out.style.borderColor = '#7ddf64';
    row.appendChild(out);
    body.appendChild(row);
    const status = document.createElement('div');
    status.className = 'anvil-status';
    status.textContent = quote.valid ? 'No XP cost · durability and enchantments preserved' : quote.reason;
    body.appendChild(status);
    this.buildPlayerInv(body, () => this.buildSmithing());
    this.updateCursorEl();
  }

  buildArmorSlots(body) {
    const game = this.game;
    const section = document.createElement('div');
    section.className = 'inv-section armor-slots';
    const label = document.createElement('div');
    label.className = 'inv-label'; label.textContent = 'Armor';
    section.appendChild(label);
    const row = document.createElement('div');
    row.className = 'inv-grid armor-slot-row';
    const names = { helmet: 'Hjelm', chestplate: 'Rustning', leggings: 'Bukser', boots: 'Støvler' };
    for (const slot of Object.keys(game.player.armor)) {
      const el = this.makeSlotEl(game.player.armor[slot], () => game.armorSlotClick(slot));
      if (!game.player.armor[slot]) el.title = names[slot];
      row.appendChild(el);
    }
    section.appendChild(row);
    body.appendChild(section);
  }

  buildOffhandSlot(body, refreshFn) {
    const inv = this.game.inventory;
    const section = document.createElement('div');
    section.className = 'inv-section offhand-section';
    const label = document.createElement('div');
    label.className = 'inv-label';
    label.textContent = 'Offhand (Q)';
    const slot = this.makeSlotEl(inv.offhand, () => this.slotClick(inv.offhandSlots, 0, refreshFn));
    if (!inv.offhand) slot.title = 'Offhand (Q)';
    section.appendChild(label); section.appendChild(slot);
    body.appendChild(section);
  }

  // Fælles spiller-inventory sektion til container-overlays
  buildPlayerInv(body, refreshFn) {
    const inv = this.game.inventory;
    const lbl = document.createElement('div');
    lbl.className = 'inv-label';
    lbl.style.marginTop = '14px';
    lbl.textContent = 'Inventory';
    body.appendChild(lbl);
    const storageGrid = document.createElement('div');
    storageGrid.className = 'inv-grid';
    storageGrid.style.gridTemplateColumns = 'repeat(9, 52px)';
    for (let i = 0; i < STORAGE_SIZE; i++) {
      storageGrid.appendChild(this.makeSlotEl(inv.storage[i], () => {
        this.slotClick(inv.storage, i, refreshFn);
      }));
    }
    const hotbarRow = document.createElement('div');
    hotbarRow.className = 'inv-grid';
    hotbarRow.style.marginTop = '6px';
    hotbarRow.style.gridTemplateColumns = 'repeat(9, 52px)';
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const el = this.makeSlotEl(inv.hotbar[i], () => {
        this.slotClick(inv.hotbar, i, refreshFn);
      });
      if (i === inv.selected) el.classList.add('selected');
      hotbarRow.appendChild(el);
    }
    body.appendChild(storageGrid);
    body.appendChild(hotbarRow);
    this.buildOffhandSlot(body, refreshFn);
  }

  // ---- Recipe book sidepanel ----
  attachRecipeBook(panel) {
    if (!panel) return;
    const old = panel.querySelector('.rb-panel');
    if (old) old.remove();
    // .panel har overflow:auto som klipper sidepanelet — slå fra når bogen er åben
    if (!this.rbOpen || !this.game.inventory || this.game.inventory.mode !== 'survival') {
      panel.style.overflow = '';
      return;
    }
    panel.style.overflow = 'visible';
    panel.appendChild(this.buildRecipeBookPanel());
  }

  buildRecipeBookPanel() {
    const game = this.game;
    const el = document.createElement('div');
    el.className = 'rb-panel';
    const head = document.createElement('div');
    head.className = 'rb-head';
    const title = document.createElement('span');
    title.textContent = 'Opskrifter';
    const close = document.createElement('span');
    close.className = 'rb-close';
    close.textContent = 'X';
    close.title = 'Luk';
    close.addEventListener('click', () => { this.rbOpen = false; this.game.sfx.click(); this.rebuildCurrentOverlay(); });
    head.appendChild(title); head.appendChild(close);
    el.appendChild(head);
    // Faner (kategorier som MC Java)
    const tabs = document.createElement('div');
    tabs.className = 'rb-tabs';
    const mkTab = (label, idx) => {
      const b = document.createElement('button');
      b.className = 'rb-tab' + (this.rbTab === idx ? ' active' : '');
      b.textContent = label;
      b.addEventListener('click', () => { this.rbTab = idx; this.game.sfx.click(); this.rebuildCurrentOverlay(); });
      return b;
    };
    tabs.appendChild(mkTab('Alle', -1));
    CREATIVE_TABS.forEach((t, i) => tabs.appendChild(mkTab(t.name, i)));
    el.appendChild(tabs);
    // Gitter med oplåste opskrifter
    const grid = document.createElement('div');
    grid.className = 'rb-grid';
    let shown = 0;
    RECIPES.forEach((r, i) => {
      if (!game.unlocked || !game.unlocked.has(i)) return;
      if (this.rbTab >= 0 && this.recipeCategory(r.result) !== this.rbTab) return;
      shown++;
      const slot = this.makeSlotEl({ id: r.result, count: r.count > 1 ? r.count : Infinity }, () => {
        game.autoPlaceRecipe(i);
      });
      slot.title = getItemDef(r.result).name + (r.count > 1 ? ' x' + r.count : '');
      grid.appendChild(slot);
    });
    if (!shown) {
      const empty = document.createElement('div');
      empty.className = 'rb-count';
      empty.textContent = 'Ingen opskrifter her endnu — saml materialer for at låse op!';
      grid.appendChild(empty);
    }
    el.appendChild(grid);
    const count = document.createElement('div');
    count.className = 'rb-count';
    count.textContent = `${game.unlocked ? game.unlocked.size : 0}/${RECIPES.length} låst op — klik for at placere ingredienser i gitteret`;
    el.appendChild(count);
    return el;
  }

  recipeCategory(resultId) {
    for (let i = 0; i < CREATIVE_TABS.length; i++)
      if (CREATIVE_TABS[i].ids.includes(resultId)) return i;
    return CREATIVE_TABS.length - 1; // Diverse
  }

  rebuildCurrentOverlay() {
    const st = this.game.state;
    if (st === 'crafting') this.buildCrafting();
    else if (st === 'inventory') this.buildInventory();
    else if (st === 'chest') this.buildChest();
    else if (st === 'furnace') this.buildFurnace();
    else if (st === 'brewing') this.buildBrewing();
    else if (st === 'enchanting') this.buildEnchanting();
    else if (st === 'anvil') this.buildAnvil();
  }

  buildFurnace() {
    const game = this.game;
    const st = game.furnaceState();
    const body = document.getElementById('furnace-body');
    if (!st || !body) return;
    body.innerHTML = '';
    const mk = (stack, which, label) => {
      const wrap = document.createElement('div');
      wrap.style.textAlign = 'center';
      const lbl = document.createElement('div');
      lbl.className = 'inv-label';
      lbl.textContent = label;
      wrap.appendChild(lbl);
      wrap.appendChild(this.makeSlotEl(stack, () => game.furnaceSlotClick(which)));
      return wrap;
    };
    const row = document.createElement('div');
    row.className = 'craft-row';
    // Venstre kolonne: input over brændsel
    const left = document.createElement('div');
    left.style.display = 'flex';
    left.style.flexDirection = 'column';
    left.style.gap = '10px';
    left.appendChild(mk(st.input, 'input', 'Smelt'));
    left.appendChild(mk(st.fuel, 'fuel', 'Brændsel'));
    row.appendChild(left);
    // Midte: flamme + pil + fremskridt
    const mid = document.createElement('div');
    mid.style.display = 'flex';
    mid.style.flexDirection = 'column';
    mid.style.alignItems = 'center';
    mid.style.gap = '6px';
    const flame = document.createElement('div');
    flame.className = 'furnace-flame' + (st.burn > 0 ? ' on' : '');
    const arrow = document.createElement('div');
    arrow.className = 'craft-arrow';
    arrow.textContent = '→';
    const prog = document.createElement('div');
    prog.className = 'furnace-cookbar';
    const progFill = document.createElement('div');
    progFill.style.width = Math.round(100 * Math.min(1, st.cook / COOK_TIME)) + '%';
    prog.appendChild(progFill);
    mid.appendChild(flame);
    mid.appendChild(arrow);
    mid.appendChild(prog);
    row.appendChild(mid);
    row.appendChild(mk(st.output, 'output', 'Resultat'));
    body.appendChild(row);
    // Spillerens inventory nedenunder
    const inv = game.inventory;
    const lbl = document.createElement('div');
    lbl.className = 'inv-label';
    lbl.style.marginTop = '14px';
    lbl.textContent = 'Inventory';
    body.appendChild(lbl);
    const storageGrid = document.createElement('div');
    storageGrid.className = 'inv-grid';
    for (let i = 0; i < STORAGE_SIZE; i++) {
      storageGrid.appendChild(this.makeSlotEl(inv.storage[i], () => {
        this.slotClick(inv.storage, i, () => this.buildFurnace());
      }));
    }
    const hotbarRow = document.createElement('div');
    hotbarRow.className = 'inv-grid';
    hotbarRow.style.marginTop = '6px';
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const el = this.makeSlotEl(inv.hotbar[i], () => {
        this.slotClick(inv.hotbar, i, () => this.buildFurnace());
      });
      if (i === inv.selected) el.classList.add('selected');
      hotbarRow.appendChild(el);
    }
    body.appendChild(storageGrid);
    body.appendChild(hotbarRow);
    this.updateCursorEl();
  }

  // ---- Crafting-bord overlay ----
  openCrafting() {
    this.cursorEl.style.display = 'none';
    this.buildCrafting();
    document.getElementById('crafting').classList.remove('hidden');
    this.showHud(false);
  }

  closeCrafting() {
    this.cursorEl.style.display = 'none';
    document.getElementById('crafting').classList.add('hidden');
    this.showHud(true);
    this.refreshHotbar();
  }

  buildCrafting() {
    const game = this.game;
    const craft = game.craft;
    const panel = document.querySelector('#crafting .panel');
    if (panel) this.attachRecipeBook(panel);
    let rbBtn = document.getElementById('rb-btn-craft');
    if (!rbBtn) {
      rbBtn = document.createElement('button');
      rbBtn.id = 'rb-btn-craft';
      rbBtn.className = 'rb-btn';
      rbBtn.addEventListener('click', () => { this.rbOpen = !this.rbOpen; this.game.sfx.click(); this.buildCrafting(); });
      document.getElementById('craft-body').prepend(rbBtn);
    }
    rbBtn.textContent = `Opskrifter (${game.unlocked ? game.unlocked.size : 0}/${RECIPES.length})`;
    const gridEl = document.getElementById('craft-grid');
    const resultEl = document.getElementById('craft-result');
    const invEl = document.getElementById('craft-inv');
    gridEl.innerHTML = '';
    resultEl.innerHTML = '';
    invEl.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      gridEl.appendChild(this.makeSlotEl(craft.grid[i], () => {
        this.slotClick(craft.grid, i, () => game.onCraftChanged());
      }));
    }
    const resultSlot = this.makeSlotEl(craft.result, () => game.takeCraftResult('table'));
    if (craft.result) resultSlot.style.borderColor = '#7ddf64';
    resultEl.appendChild(resultSlot);
    // Spillerens inventory nedenunder
    const inv = game.inventory;
    const storageGrid = document.createElement('div');
    storageGrid.className = 'inv-grid';
    for (let i = 0; i < STORAGE_SIZE; i++) {
      storageGrid.appendChild(this.makeSlotEl(inv.storage[i], () => {
        this.slotClick(inv.storage, i, () => this.buildCrafting());
      }));
    }
    const hotbarRow = document.createElement('div');
    hotbarRow.className = 'inv-grid';
    hotbarRow.style.marginTop = '6px';
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const el = this.makeSlotEl(inv.hotbar[i], () => {
        this.slotClick(inv.hotbar, i, () => this.buildCrafting());
      });
      if (i === inv.selected) el.classList.add('selected');
      hotbarRow.appendChild(el);
    }
    invEl.appendChild(storageGrid);
    invEl.appendChild(hotbarRow);
    this.updateCursorEl();
  }

  updateCursorEl() {
    if (!this.cursorStack) { this.cursorEl.style.display = 'none'; return; }
    this.cursorEl.style.display = 'block';
    const ctx = this.cursorCanvas.getContext('2d');
    ctx.clearRect(0, 0, 48, 48);
    this.drawStackIcon(this.cursorCanvas, this.cursorStack);
    this.cursorCount.textContent = (this.cursorStack.count !== Infinity && this.cursorStack.count > 1) ? this.cursorStack.count : '';
  }
}
