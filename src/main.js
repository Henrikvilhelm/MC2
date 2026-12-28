// main.js — game loop, input, blok/item-interaktion, crafting,
// redstone, portaler/dimensioner, dag/nat-cyklus, save/load

import { clamp, smoothstep, lerp } from './math.js';
import { buildAtlas } from './textures.js';
import { BLOCKS, B, isRepeater, repeaterId, isWaterBlock } from './blocks.js';
import { World, createContainer, CONTAINER_SIZES } from './world.js';
import { Player } from './player.js';
import { Inventory } from './inventory.js';
import { Renderer } from './renderer.js';
import { UI } from './ui.js';
import { Sfx, materialOf } from './audio.js';
import { saveGame, loadGame, clearSave, weatherFromSave, stackFromSave } from './save.js';
import { generateMeshData, CHUNK, WORLD_H } from './chunk.js';
import { runTests } from './tests.js';
import { MobManager, Mob, MOB_TYPES, deserializeMob, mobDropCount } from './mobs.js';
import { rollMobEquipmentDrop, mobEquipmentXp } from './mob_equipment.js';
import { getItemDef, isPlaceableBlock, I, TIER_ORDER, CREATIVE_ITEMS, toolMaxDur } from './items.js';
import { matchRecipe, consumeGrid, patternCells, RECIPES } from './recipes.js';
import {
  tickFurnace, createFurnaceState, isSmeltable, isFuel, takeFurnaceOutput, drainFurnaceXp,
} from './furnace.js';
import { detectPortalFrame, detectEndPortalFrame } from './portal.js';
import { randomFishingDelay, rollFishingLoot, canFishAt } from './fishing.js';
import { directionFromLook, isDirectionalComponent, prepareComponent, toggleComparator } from './redstone.js';
import {
  cropInfo, cropDrops, cropStageId, cropGrowthChance, zombieCropDrop,
  isFarmlandBlock, isHydratedFarmland, cropSoilMatches, farmlandMoisture,
  tickFarmlandMoisture, farmlandTrampleChance, sugarCaneBaseY, sugarCaneHeight, sugarCaneHasWater,
} from './farming.js';
import { isCopperBlock, waxCopperBlock, scrapeCopperBlock, tickCopperOxidation } from './copper.js';
import {
  isIceBlock, iceBreakReplacement, meltIceBlock, freezeWaterBlock, WATER_FREEZE_CHANCE,
  freezeWaterAround, tickFrostedIceBlock, ageAdjacentFrostedIce,
} from './ice.js';
import { scaledSplashEffect, distanceToAABB, isUndeadMob } from './splash.js';
import {
  splitXpValues, createXpOrb, mergeXpOrbs, deserializeXpOrb, XP_ORB_LIFETIME, XP_ORB_ATTRACT_RADIUS,
} from './xp.js';
import {
  BOAT_HEIGHT, createBoat, boatAABB, canPlaceBoat, tickBoat, damageBoat, raycastBoats,
  findBoatDismount, deserializeBoat, canMobBoardBoat,
} from './boats.js';
import {
  RAIL_HEIGHT, MINECART_HEIGHT, railAxis, railPlacementId, createMinecart, canPlaceMinecart,
  tickMinecart, damageMinecart, raycastMinecarts, findMinecartDismount, deserializeMinecart,
} from './minecarts.js';
import { SMITHING_SLOTS, smithingQuote, smithingUpgradeId } from './smithing.js';
import { WATER_TICK_INTERVAL, tickWaterFlow } from './water.js';
import {
  tickBrewing, isBrewingIngredient, isBrewingFuel, isBrewingBottle,
  BREW_TIME, BREWING_SLOTS,
} from './brewing.js';
import {
  xpProgress, getEnchantOffers, countBookshelves, sharpnessBonus, efficiencyMultiplier,
  rollDurability, mobExperience, oreExperience, anvilQuote, cloneStack, withEnchantment,
  ENCHANTMENTS, enchLevel, applyMending, canEnchant, armorStats, submergedMiningTimeMultiplier, knockbackMultipliers,
} from './enchanting.js';

function parseSeed(str) {
  if (!str || !str.trim()) return (Math.random() * 0x7fffffff) | 0;
  const t = str.trim();
  if (/^-?\d+$/.test(t)) return parseInt(t, 10) >>> 0;
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.atlas = buildAtlas();
    this.styleMenu();
    setTimeout(() => this.initPanorama(), 60);
    this.params = new URLSearchParams(location.search);

    this.state = 'menu';          // menu | playing | inventory | crafting
    this.locked = false;
    this.keys = {};
    this.elapsed = 0;
    this.lastNow = performance.now();
    this.frameCount = 0;
    this.maxFrames = this.params.has('frames') ? parseInt(this.params.get('frames'), 10) : 0;
    this.fps = 60;
    this.timeOfDay = 0.30;
    this.dayLength = 600;
    this.renderDist = 8;
    this.target = null;
    this.targetMob = null;
    this.targetBoat = null;
    this.ridingBoat = null;
    this.targetMinecart = null;
    this.ridingMinecart = null;
    this.lastMobAttack = 0;
    this.lastBoatAttack = 0;
    this.lastMinecartAttack = 0;
    this.breakProgress = 0;
    this.breakTargetKey = null;
    this.mouseLeft = false;
    this.mouseRight = false;
    this.cursor = { x: window.innerWidth / 2, y: window.innerHeight / 2 }; // musens position (free look)
    this._hintShown = false;
    this._lockErrToasted = false;
    this._lockGeneration = 0;
    this._lockQueue = Promise.resolve();
    this._lockSyncPending = 0;
    this._lockEventResolve = null;
    this._lockExitInProgress = false;
    this._lockWanted = false;
    this.lastBreakTime = 0;
    this.lastPlaceTime = 0;
    this.sprinting = false;
    this.saveTimer = 0;
    this.debugTimer = 0;
    this.effectUiTimer = 0;
    this.pendingSave = null;
    this.world = null;
    this.player = null;
    this.inventory = null;
    this.worlds = {};
    this.mobsByDim = {};
    this.mobs = null;
    this.boatsByDim = {};
    this.boats = [];
    this.minecartsByDim = {};
    this.minecarts = [];
    this.xpOrbsByDim = {};
    this.xpOrbs = [];
    this.xpPickupTimer = 0;
    this.baseSeed = 0;
    this.dim = 'overworld';
    this.dimPositions = {};
    this.dragonDefeated = false; // Dragen respawner ikke efter nederlag
    this.playerCrystals = new Set(); // spillerplacerede End-krystaller til respawn
    this.endCrystalTimer = 0;
    this.pendingEdits = null;
    this.pendingRedstoneStates = null;
    this.craft = { grid: new Array(9).fill(null), result: null };
    this.invCraft = { grid: new Array(4).fill(null), result: null };
    this.unlocked = new Set();   // oplåste opskrifter (recipe book)
    this.unlockTimer = 0;
    this.furnaceOpen = null;      // posKey på åben ovn (state 'furnace')
    this.chestOpen = null;        // posKey på åben kiste (state 'chest')
    this.projectiles = [];        // pile/ildkugler/splash potions i flugt
    this.bowCooldown = 0;
    this.splashCooldown = 0;
    this.eatCooldown = 0;
    this.furnaceUiTimer = 0;
    this.brewingUiTimer = 0;
    this.weather = { mode: 'clear', timer: 90 + Math.random() * 120, intensity: 0, thunderTimer: 15 + Math.random() * 20 };
    this.weatherDrops = null;
    this._weatherDrawn = false;
    this.pendingTasks = [];
    this.fishing = null;
    this.portalTimer = 0;
    this.travelCooldown = 0;
    this.lavaTimer = 0;
    this.magmaTimer = 0;
    this.farmingTimer = 0;
    this.copperTimer = 0;
    this.iceTimer = 0;
    this.waterTimer = 0;
    this.sky = { sunDir: [0, 1, 0], day: 1, timeOfDay: 0.3, fogNear: 60, fogFar: 120 };

    try {
      this.renderer = new Renderer(this.canvas, this.atlas);
      // Vibrant Visuals: URL-param > gemt indstilling > fra
      let vib = this.params.has('vibrant');
      if (!vib) { try { vib = localStorage.getItem('mc2-vibrant') === '1'; } catch (e) {} }
      this.setVibrant(vib, true);
    } catch (e) {
      this.renderer = null;
      console.warn('Renderer kunne ikke startes:', e.message);
      window.__errors.push('Renderer: ' + e.message);
      const el = document.getElementById('err');
      el.textContent = window.__errors.join('\n');
      el.style.display = 'block';
    }

    this.sfx = new Sfx();
    this.ui = new UI(this);
    this.ui.init();

    const save = loadGame();
    if (save) {
      this.pendingSave = save;
      this.ui.el.inpSeed.value = String(save.seed);
      this.ui.el.inpSeed.disabled = true;
      if (save.player && save.player.mode) this.ui.el.inpMode.value = save.player.mode;
      if (save.renderDist) this.ui.el.inpRender.value = String(save.renderDist);
      this.ui.el.btnPlay.textContent = '▶ Fortsæt';
    }

    this.bindInput();
    this.updateSky(0);

    if (this.params.has('test')) {
      this.runSelfTests();
    } else if (this.params.has('play')) {
      this.autoStart();
    } else {
      this.ui.showMenu(true);
    }

    window.addEventListener('beforeunload', () => { if (this.world) saveGame(this); });
    requestAnimationFrame(this.frame);
  }

  // ---- Dimensioner ----
  getOrCreateWorld(dim) {
    if (!this.worlds[dim]) {
      const seed = (this.baseSeed + (dim === 'nether' ? 1000 : dim === 'end' ? 2000 : 0)) >>> 0;
      const w = new World(seed, dim);
      w.tileIndex = this.atlas.tileIndex;
      if (this.pendingEdits && this.pendingEdits[dim]) w.loadEdits(this.pendingEdits[dim]);
      if (this.pendingFurnaces && this.pendingFurnaces[dim]) w.loadFurnaces(this.pendingFurnaces[dim]);
      if (this.pendingContainers && this.pendingContainers[dim]) w.loadContainers(this.pendingContainers[dim]);
      if (this.pendingRedstoneStates && this.pendingRedstoneStates[dim]) w.loadRedstoneStates(this.pendingRedstoneStates[dim]);
      if (this.pendingFrostedIce && this.pendingFrostedIce[dim]) w.loadFrostedIce(this.pendingFrostedIce[dim]);
      this.worlds[dim] = w;
    }
    return this.worlds[dim];
  }

  getMobs(dim) {
    if (!this.mobsByDim[dim]) this.mobsByDim[dim] = new MobManager(this.worlds[dim]);
    return this.mobsByDim[dim];
  }

  getXpOrbs(dim) {
    if (!this.xpOrbsByDim[dim]) this.xpOrbsByDim[dim] = [];
    return this.xpOrbsByDim[dim];
  }

  getBoats(dim) {
    if (!this.boatsByDim[dim]) this.boatsByDim[dim] = [];
    return this.boatsByDim[dim];
  }

  getMinecarts(dim) {
    if (!this.minecartsByDim[dim]) this.minecartsByDim[dim] = [];
    return this.minecartsByDim[dim];
  }

  createWorld(seed, save) {
    this.disposePanorama();
    this.baseSeed = seed >>> 0;
    this.worlds = {};
    this.mobsByDim = {};
    this.boatsByDim = {};
    this.ridingBoat = null;
    this.targetBoat = null;
    this.minecartsByDim = {};
    this.ridingMinecart = null;
    this.targetMinecart = null;
    this.xpOrbsByDim = {};
    this.xpPickupTimer = 0;
    this.dragonDefeated = !!(save && save.dragonDefeated);
    this.playerCrystals = new Set((save && save.playerCrystals) || []);
    this.endCrystalTimer = 0;
    this.pendingEdits = (save && save.edits) || null;
    this.pendingFurnaces = (save && save.furnaces) || null;
    this.pendingContainers = (save && save.containers) || null;
    this.pendingRedstoneStates = (save && save.redstoneStates) || null;
    this.pendingFrostedIce = (save && save.frostedIce) || null;
    this.projectiles = [];
    this.splashCooldown = 0;
    this.dim = (save && save.dim) || 'overworld';
    this.dimPositions = (save && save.dimPositions) || {};
    this.world = this.getOrCreateWorld(this.dim);
    this.player = new Player(this.world);
    this.player.onHurt = () => {
      this.sfx.hurt(); this.ui.refreshHearts();
      if (this.ui.refreshArmor) this.ui.refreshArmor();
    };
    this.player.onArmorDurability = () => {
      if (this.ui.refreshArmor) this.ui.refreshArmor();
    };
    this.player.onArmorBreak = (name) => {
      this.ui.toastMsg(name + ' gik i stykker!');
      if (this.ui.refreshArmor) this.ui.refreshArmor();
    };
    this.player.onShieldDurability = () => this.ui.refreshHotbar();
    this.player.onShieldBreak = (stack) => {
      if (this.inventory) {
        if (this.inventory.selectedItem() === stack) this.inventory.hotbar[this.inventory.selected] = null;
        if (this.inventory.offhand === stack) this.inventory.offhand = null;
      }
      this.ui.toastMsg('Skjoldet gik i stykker!');
      this.ui.refreshHotbar();
    };
    this.player.onDeath = () => {
      this.spawnPlayerDeathXp();
      if (this.ridingBoat) this.dismountBoat();
      if (this.ridingMinecart) this.dismountMinecart();
      this.player.respawn();
      this.ui.refreshHearts();
      this.ui.refreshHunger();
      if (this.ui.refreshXp) this.ui.refreshXp();
      if (this.ui.refreshArmor) this.ui.refreshArmor();
      this.ui.toastMsg('Du døde! Genoplivet ved spawn.');
    };
    this.player.onLanded = (fallHeight, sneaking) => {
      this.tryTrampleFarmland(this.player, fallHeight, sneaking);
    };
    this.mobs = this.getMobs(this.dim);
    this.xpOrbs = this.getXpOrbs(this.dim);
    this.boats = this.getBoats(this.dim);
    this.minecarts = this.getMinecarts(this.dim);
    this.target = null;
    this.targetMob = null;
    this.targetBoat = null;
    this.targetMinecart = null;
    this.breakProgress = 0;
    this.mouseLeft = false;
    this.mouseRight = false;
    this.craft = { grid: new Array(9).fill(null), result: null };
    this.invCraft = { grid: new Array(4).fill(null), result: null };
    if (this.ui) this.ui.cursorStack = null;
    this.unlocked = new Set();   // oplåste opskrifter (recipe book)
    this.unlockTimer = 0;
    this.furnaceOpen = null;
    this.chestOpen = null;
    this.eatCooldown = 0;
    this.brewingUiTimer = 0;
    this.effectUiTimer = 0;
    this.weather = weatherFromSave(save && save.weather) || {
      mode: 'clear', timer: 90 + Math.random() * 120, intensity: 0, thunderTimer: 15 + Math.random() * 20,
    };
    this.weatherDrops = null;
    this.pendingTasks = [];
    this.fishing = null;
    this.portalTimer = 0;
    this.travelCooldown = 0;
    this.lavaTimer = 0;
    this.magmaTimer = 0;
    this.farmingTimer = 0;
    this.copperTimer = 0;
    this.iceTimer = 0;
    this.waterTimer = 0;
    this.frostWalkerLevel = 0;
    this.frostWalkerGround = false;
  }

  pregenerate() {
    const pcx = Math.floor(this.player.pos[0] / CHUNK), pcz = Math.floor(this.player.pos[2] / CHUNK);
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++)
        this.world.ensureChunk(pcx + dx, pcz + dz);
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const c = this.world.getChunk(pcx + dx, pcz + dz);
        if (c && c.dirty && this.world.neighborsReady(c)) {
          c.meshData = generateMeshData(this.world, c, this.atlas.tileIndex);
          c.dirty = false;
          c.needsUpload = true;
        }
      }
  }

  startWorld(seed, mode, renderDist) {
    this.disposePanorama();
    this.createWorld(seed, null);
    this.inventory = new Inventory(mode);
    this.player.mode = mode;
    this.renderDist = renderDist;
    this.timeOfDay = 0.30;
    const spawn = this.world.findSpawn();
    this.player.teleport(spawn[0], spawn[1], spawn[2]);
    this.player.yaw = Math.PI * 0.3;
    this.player.pitch = -0.3;
    this.pregenerate();
    this.enterPlaying();
  }

  startFromSave(save) {
    this.createWorld(save.seed, save);
    this.inventory = new Inventory((save.player && save.player.mode) || 'creative');
    this.inventory.deserialize(save.inventory);
    this.player.deserialize(save.player);
    this.player.mode = this.inventory.mode;
    this.renderDist = save.renderDist || 8;
    this.timeOfDay = save.timeOfDay ?? 0.3;
    this.unlocked = new Set(save.unlocked || []);
    const transient = save.transient || null;
    if (transient) {
      const grid = (arr, length) => Array.from({ length }, (_, i) => stackFromSave(arr && arr[i]));
      this.craft.grid = grid(transient.craftGrid, 9);
      this.invCraft.grid = grid(transient.invCraftGrid, 4);
      this.ui.cursorStack = stackFromSave(transient.cursor);
      this.updateCraftResults();
    }
    const restoreTable = !!(transient && this.craft.grid.some(Boolean));
    const restoreInventory = !!(transient && (this.ui.cursorStack || this.invCraft.grid.some(Boolean)));
    // Gendan mobs pr. dimension
    if (save.mobs) {
      for (const [dim, list] of Object.entries(save.mobs)) {
        this.getOrCreateWorld(dim);
        const mm = this.getMobs(dim);
        mm.mobs = [];
        for (const o of list) {
          const m = deserializeMob(o);
          if (m) mm.mobs.push(m);
        }
      }
    }
    if (save.xpOrbs) {
      for (const [dim, list] of Object.entries(save.xpOrbs)) {
        this.xpOrbsByDim[dim] = (Array.isArray(list) ? list : []).map(deserializeXpOrb).filter(Boolean);
      }
    }
    if (save.boats) {
      for (const [dim, list] of Object.entries(save.boats)) {
        this.boatsByDim[dim] = (Array.isArray(list) ? list : []).map(deserializeBoat).filter(Boolean);
      }
    }
    if (save.minecarts) {
      for (const [dim, list] of Object.entries(save.minecarts)) {
        this.minecartsByDim[dim] = (Array.isArray(list) ? list : []).map(deserializeMinecart).filter(Boolean);
      }
    }
    this.xpOrbs = this.getXpOrbs(this.dim);
    this.boats = this.getBoats(this.dim);
    this.minecarts = this.getMinecarts(this.dim);
    this.ridingBoat = this.boats.find(boat => boat.id === save.ridingBoatId) || null;
    if (this.ridingBoat) {
      this.ridingBoat.playerRiding = true;
      this.snapPlayerToBoat(this.ridingBoat);
    }
    this.ridingMinecart = this.minecarts.find(cart => cart.id === save.ridingMinecartId) || null;
    if (this.ridingMinecart) {
      if (this.ridingBoat) { this.ridingBoat.playerRiding = false; this.ridingBoat = null; }
      this.ridingMinecart.playerRiding = true;
      this.snapPlayerToMinecart(this.ridingMinecart);
    }
    this.pregenerate();
    this.enterPlaying();
    // Genåbn overlayet med transient items, så de kan placeres eller returneres
    // tabsikkert i stedet for at ligge skjult i en playing-state.
    if (restoreTable) this.openCrafting();
    else if (restoreInventory) this.toggleInventory();
    this.ui.toastMsg('Verden indlæst ✔');
  }

  enterPlaying() {
    this.state = 'playing';
    this.keys = {};
    this.ui.showMenu(false);
    this.ui.showHud(true);
    this.ui.refreshHotbar();
    this.ui.refreshHearts();
    if (this.ui.refreshXp) this.ui.refreshXp();
    if (this.ui.refreshArmor) this.ui.refreshArmor();
    this.requestLock();
    this.lastNow = performance.now();
  }

  autoStart() {
    const seed = parseSeed(this.params.get('seed') || '');
    const mode = this.params.get('mode') || 'creative';
    const rd = parseInt(this.params.get('render') || '8', 10);
    this.startWorld(seed, mode, rd);
    this.state = 'playing';
    this.locked = false;
    if (this.params.has('cam')) {
      const [x, y, z, yaw, pitch] = this.params.get('cam').split(',').map(Number);
      this.player.teleport(x, y, z);
      this.player.yaw = yaw || 0;
      this.player.pitch = pitch || 0;
      this.player.flying = true;
      this.player.mode = 'creative';
    }
    if (this.params.has('time')) this.timeOfDay = parseFloat(this.params.get('time'));
    if (this.params.has('dim')) this.travelTo(this.params.get('dim'));
    this.ui.showMenu(false);
    this.ui.showHud(true);
    this.ui.refreshHotbar();
    this.updateSky(0);
    if (this.renderer) {
      try { this.renderer.render(this); } catch (e) {
        window.__errors.push('Første render: ' + (e.stack || e.message));
      }
    }
  }

  runSelfTests() {
    const results = runTests(this);
    const el = document.getElementById('err');
    const pass = results.filter(r => r.ok).length;
    el.style.display = 'block';
    el.style.background = pass === results.length ? 'rgba(0,60,0,.92)' : 'rgba(60,0,0,.92)';
    el.style.color = pass === results.length ? '#b3ffb3' : '#ffb3b3';
    el.textContent = results.map(r => (r.ok ? 'PASS' : 'FAIL') + '  ' + r.name + (r.ok ? '' : '\n      ' + r.msg)).join('\n')
      + `\n\n${pass}/${results.length} tests bestået`;
    window.__testResults = results;
    document.title = `MC2 tests: ${pass}/${results.length}`;
  }

  // ---- Menu-knapper ----
  onPlayButton() {
    this.sfx.ensure(); this.sfx.click();
    if (this.world) { this.enterPlaying(); return; }
    if (this.pendingSave) {
      const s = this.pendingSave;
      this.pendingSave = null;
      this.startFromSave(s);
    } else {
      const seed = parseSeed(this.ui.el.inpSeed.value);
      const mode = this.ui.el.inpMode.value;
      const rd = parseInt(this.ui.el.inpRender.value, 10) || 8;
      this.startWorld(seed, mode, rd);
    }
  }

  onNewWorldButton() {
    this.sfx.ensure(); this.sfx.click();
    clearSave();
    this.pendingSave = null;
    this.ui.el.inpSeed.disabled = false;
    const seed = parseSeed(this.ui.el.inpSeed.value);
    const mode = this.ui.el.inpMode.value;
    const rd = parseInt(this.ui.el.inpRender.value, 10) || 8;
    this.startWorld(seed, mode, rd);
    this.ui.toastMsg('Ny verden genereret (seed ' + seed + ')');
  }

  saveNow() {
    if (!this.world) return false;
    return saveGame(this);
  }

  // ---- Menu-styling i Minecraft-stil (sten-logo; panorama bagved) ----
  styleMenu() {
    try {
      const mk = (tile, size) => {
        const src = this.atlas.tileCanvases[tile];
        if (!src) return null;
        const cv = document.createElement('canvas');
        cv.width = cv.height = size;
        const ctx = cv.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(src, 0, 0, size, size);
        return cv.toDataURL();
      };
      const menu = document.getElementById('menu');
      const stone = mk('stone', 48);
      const h1 = menu ? menu.querySelector('h1') : null;
      if (stone && h1) {
        h1.style.backgroundImage = `url(${stone})`;
        h1.style.backgroundSize = '48px 48px';
        h1.style.webkitBackgroundClip = 'text';
        h1.style.backgroundClip = 'text';
        h1.style.color = 'transparent';
        h1.style.textShadow = 'none';
        h1.style.filter = 'drop-shadow(4px 4px 0 rgba(0,0,0,0.45))';
      }
    } catch (e) { /* kun kosmetisk */ }
  }

  // ---- Live 3D-panorama bag titel-menuen (som Minecrafts roterende verden) ----
  initPanorama() {
    if (this.params.has('play') || this.params.has('test')) return;
    if (this.world || this.menuScene) return;
    try {
      const w = new World(20250901, 'overworld');
      w.tileIndex = this.atlas.tileIndex;
      const spawn = w.findSpawn();
      const pcx = Math.floor(spawn[0] / CHUNK), pcz = Math.floor(spawn[2] / CHUNK);
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++) w.ensureChunk(pcx + dx, pcz + dz);
      const sd = [0.35, 0.75, 0.55];
      const sl = Math.hypot(sd[0], sd[1], sd[2]);
      const fakePlayer = {
        pos: [spawn[0] + 0.5, spawn[1] + 8, spawn[2] + 0.5],
        yaw: 0.6, pitch: -0.20, swing: 0,
        getEye() { return [this.pos[0], this.pos[1] + 1.62, this.pos[2]]; },
        getLookDir() {
          const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
          return [Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp];
        },
      };
      this.menuWorld = w;
      this.menuScene = {
        world: w, player: fakePlayer, dim: 'overworld', renderDist: 6,
        sky: {
          sunDir: [sd[0] / sl, sd[1] / sl, sd[2] / sl],
          day: 0.95, timeOfDay: 0.25, fogNear: 50, fogFar: 95,
        },
        mobs: null, inventory: { selectedItem: () => null },
        state: 'menu', target: null, breakProgress: 0, sprinting: false, elapsed: 0,
      };
    } catch (e) { console.warn('Panorama kunne ikke startes:', e); }
  }

  disposePanorama() {
    if (this.menuWorld && this.renderer) {
      for (const chunk of this.menuWorld.chunks.values()) {
        try { this.renderer.disposeChunk(chunk); } catch (e) { /* ignore */ }
      }
    }
    this.menuWorld = null;
    this.menuScene = null;
  }

  // ---- Vibrant Visuals (grafik-tilstand) ----
  setVibrant(on, silent = false) {
    this.vibrant = !!on;
    if (this.renderer) this.renderer.vibrant = this.vibrant;
    try { localStorage.setItem('mc2-vibrant', this.vibrant ? '1' : '0'); } catch (e) {}
    const cb = document.getElementById('inp-vibrant');
    if (cb) cb.checked = this.vibrant;
    if (!silent) this.ui.toastMsg('Vibrant Visuals: ' + (this.vibrant ? 'TIL' : 'FRA'));
  }

  // ---- Input ----
  // Pointer lock køres som én serialiseret async operation. Overlay-lukning
  // efterlader bevidst free look uden auto-relock, så gamle events ikke kan
  // overskrive en nyere brugerintention. Free look kræver ingen lock.
  requestLock() {
    if (this.params.has('play') || this.params.has('test') || this.state !== 'playing') return;
    // Lock er et eksplicit klik-valg. Ignorér klik mens en ældre operation
    // stadig er under afvikling; ellers kunne dens event genstarte lock.
    if (this._lockSyncPending > 0) return;
    this.setLockWanted(true);
  }

  exitPointerLockForOverlay() {
    this.setLockWanted(false);
  }

  setLockWanted(wanted) {
    if (this._lockWanted !== wanted) {
      this._lockWanted = wanted;
      this._lockGeneration++;
    }
    this.queueLockSync();
  }

  queueLockSync() {
    this._lockSyncPending++;
    this._lockQueue = this._lockQueue.then(() => this.syncLock()).catch(() => {}).finally(() => {
      this._lockSyncPending--;
    });
  }

  async syncLock() {
    while (true) {
      const wanted = this._lockWanted && this.state === 'playing';
      const locked = document.pointerLockElement === this.canvas;
      if (wanted === locked) return;
      const generation = this._lockGeneration;
      await this.waitForLockOperation(wanted);
      // Kun en ændret intention/state under operationen berettiger en ny
      // iteration. Et afvist request giver bare free look og stopper her.
      if (generation === this._lockGeneration) return;
    }
  }

  waitForLockOperation(wanted) {
    return new Promise((resolve) => {
      let timer = null;
      const done = () => {
        if (this._lockEventResolve !== done) return;
        this._lockEventResolve = null;
        if (timer) clearTimeout(timer);
        resolve();
      };
      this._lockEventResolve = done;
      // Request kan afvises uden change-event. Exit har altid et change-event
      // i browseren, så der venter vi ubetinget og undgår gamle exit-events.
      if (wanted) timer = setTimeout(done, 1500);
      try {
        if (wanted) {
          const p = this.canvas.requestPointerLock();
          if (p && p.catch) p.catch(done);
        } else {
          this._lockExitInProgress = true;
          document.exitPointerLock();
        }
      } catch (e) { done(); }
    });
  }

  handlePointerLockChange() {
    const wasLocked = this.locked;
    const intentionalExit = this._lockExitInProgress;
    this.locked = document.pointerLockElement === this.canvas;
    this._lockExitInProgress = false;
    if (this._lockEventResolve) this._lockEventResolve();
    if (this.locked && (!this._lockWanted || this.state !== 'playing')) {
      // Et request kan være startet før overlay/menu åbnede. Køen slipper den
      // igen, før en eventuel senere resume får lov at request'e på ny.
      this.queueLockSync();
      return;
    }
    if (!this.locked && wasLocked && !intentionalExit && this._lockWanted &&
        this.state === 'playing' && !this.params.has('play')) this.pause();
  }

  resumeFromOverlay() {
    this.state = 'playing';
    // Bevidst ingen auto-relock: native pointerlockchange-events kan ikke
    // skelne et gammelt programmatisk exit fra et nyt bruger-Esc. Free look er
    // aktiv med det samme; et nyt eksplicit canvas-klik kan vælge lock senere.
    this.setLockWanted(false);
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { this.keys[e.code] = true; return; }
      this.keys[e.code] = true;
      if (e.code.startsWith('Arrow') && this.state === 'playing') e.preventDefault();
      if (e.code === 'F3') { e.preventDefault(); this.ui.toggleDebug(); }
      else if (e.code === 'KeyE') {
        if (this.state === 'crafting') this.closeCrafting();
        else if (this.state === 'furnace') this.closeFurnace();
        else if (this.state === 'chest' || this.state === 'crafter' || this.state === 'hopper' || this.state === 'brewing' || this.state === 'enchanting' || this.state === 'anvil' || this.state === 'smithing') this.closeContainerUI();
        else this.toggleInventory();
      }
      else if (e.code === 'Escape' && this.state === 'crafting') { this.closeCrafting(); }
      else if (e.code === 'Escape' && this.state === 'furnace') { this.closeFurnace(); }
      else if (e.code === 'Escape' && (this.state === 'chest' || this.state === 'crafter' || this.state === 'hopper' || this.state === 'brewing' || this.state === 'enchanting' || this.state === 'anvil' || this.state === 'smithing')) { this.closeContainerUI(); }
      else if (e.code === 'KeyQ' && (this.state === 'playing' || this.state === 'inventory')) this.swapOffhand();
      else if (e.code === 'KeyF' && this.state === 'playing' && this.player && this.player.mode === 'creative') {
        this.player.flying = !this.player.flying;
        this.player.vel[1] = 0;
        this.ui.toastMsg(this.player.flying ? 'Flyvning: TIL' : 'Flyvning: FRA');
      }
      else if (e.code === 'KeyV') { if (this.renderer) this.renderer.thirdPerson = !this.renderer.thirdPerson; }
      else if (e.code === 'KeyG') { this.setVibrant(!this.vibrant); }
      else if (e.code === 'Escape' && this.state === 'inventory') { this.toggleInventory(); }
      else if (e.code === 'Escape' && this.state === 'playing') {
        // Tastaturet er den eksplicitte brugerintention og har altid prioritet
        // over en eventuel igangværende lock-overgang.
        this.pause();
      }
      else if (/^Digit[1-9]$/.test(e.code) && this.inventory) {
        this.inventory.selected = parseInt(e.code.slice(5), 10) - 1;
        this.ui.refreshHotbar();
        const it = this.inventory.selectedItem();
        if (it) this.ui.showSelName(getItemDef(it.id).name);
      }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouseLeft = false; this.mouseRight = false; });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing') return;
      if (e.button === 0) {
        this.mouseLeft = true;
        if (this.targetBoat && this.elapsed - this.lastBoatAttack > 0.35) {
          this.lastBoatAttack = this.elapsed;
          this.attackBoat(this.targetBoat);
        } else if (this.targetMob && this.elapsed - this.lastMobAttack > this.mobAttackCooldown()) {
          this.lastMobAttack = this.elapsed;
          this.attackMob(this.targetMob, this.player.getLookDir());
        } else if (this.player.mode === 'creative' && this.target && !this.targetMob && !this.targetBoat && this.elapsed - this.lastBreakTime > 0.18) {
          this.lastBreakTime = this.elapsed;
          this.breakBlock(this.target);
        }
      } else if (e.button === 2) {
        this.mouseRight = true;
        this.onRightClick();
        this.lastPlaceTime = this.elapsed;
      } else if (e.button === 1) {
        e.preventDefault();
        if (this.target && this.player.mode === 'creative') {
          const pickId = this.pickItemForBlock(this.target.id);
          this.inventory.hotbar[this.inventory.selected] = { id: pickId, count: Infinity };
          this.ui.refreshHotbar();
          this.ui.showSelName(getItemDef(pickId).name);
        }
      }
      // Request først efter interaktionen: højreklik kan have åbnet et
      // overlay, og så må vi ikke efterlade et pending lock-request.
      if (this.state === 'playing' && !this.locked) this.requestLock();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseLeft = false;
      if (e.button === 2) this.mouseRight = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('mousemove', (e) => {
      this.cursor.x = e.clientX;
      this.cursor.y = e.clientY;
      // FREE LOOK: kameraet følger musens bevægelse direkte — ingen knap krævet,
      // med eller uden pointer lock. (Uden lock overtager kant-styring i update(),
      // når cursoren rammer skærmkanten.)
      if (this.state === 'playing' && this.player) {
        const sens = 0.0022;
        this.player.yaw += e.movementX * sens;
        this.player.pitch = clamp(this.player.pitch - e.movementY * sens, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
      }
      this.ui.moveLookDot(e.clientX, e.clientY, this.state === 'playing' && !this.locked);
    });

    this.canvas.addEventListener('wheel', (e) => {
      if (this.state !== 'playing' || !this.inventory) return;
      e.preventDefault();
      const dir = e.deltaY > 0 ? 1 : -1;
      this.inventory.selected = (this.inventory.selected + dir + 9) % 9;
      this.ui.refreshHotbar();
      const it = this.inventory.selectedItem();
      if (it) this.ui.showSelName(getItemDef(it.id).name);
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => this.handlePointerLockChange());
    document.addEventListener('pointerlockerror', () => {
      if (this._lockEventResolve) this._lockEventResolve();
      if (!this._lockErrToasted) {
        this._lockErrToasted = true;
        this.ui.toastMsg('Musen kan ikke fanges her — free look virker stadig');
      }
    });
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'menu';
    this.setLockWanted(false);
    this.keys = {};
    this.mouseLeft = false;
    this.mouseRight = false;
    this.ui.showMenu(true);
    this.ui.showHud(false);
    this.ui.breakbar(false, 0);
    saveGame(this);
  }

  toggleInventory() {
    if (!this.world) return;
    if (this.state === 'playing') {
      this.state = 'inventory';
      this.keys = {};
      this.mouseLeft = false;
      this.exitPointerLockForOverlay();
      this.ui.openInventory();
    } else if (this.state === 'inventory') {
      const gridOk = this.returnCraftGrid(this.invCraft.grid);
      const cursorOk = this.returnCursorStack();
      this.updateCraftResults();
      if (!gridOk || !cursorOk) {
        this.ui.buildInventory(); this.ui.refreshHotbar(); this.ui.updateCursorEl();
        return;
      }
      this.ui.closeInventory();
      this.ui.showHud(true);
      this.resumeFromOverlay();
    }
  }

  updateShield(dt) {
    if (!this.player) return;
    let stack = null;
    if (this.inventory) {
      const main = this.inventory.selectedItem(), offhand = this.inventory.offhand;
      const valid = s => s && getItemDef(s.id).tool?.kind === 'shield' && s.dur !== 0;
      stack = valid(main) ? main : valid(offhand) ? offhand : null;
    }
    this.player.updateBlocking(dt, stack, this.mouseRight && this.state === 'playing' && !this.ridingBoat && !this.ridingMinecart);
  }

  swapOffhand() {
    if (!this.inventory || !this.inventory.swapOffhand()) return false;
    this.ui.refreshHotbar();
    if (this.state === 'inventory') this.ui.buildInventory();
    const stack = this.inventory.offhand;
    if (stack) this.ui.showSelName(getItemDef(stack.id).name);
    return true;
  }

  readInput() {
    const k = this.keys;
    return {
      forward: !!(k['KeyW'] || k['ArrowUp']),
      back: !!(k['KeyS'] || k['ArrowDown']),
      left: !!(k['KeyA'] || k['ArrowLeft']),
      right: !!(k['KeyD'] || k['ArrowRight']),
      jump: !!k['Space'],
      sneak: !!(k['ShiftLeft'] || k['ShiftRight']),
      sprint: !!(k['ControlLeft'] || k['ControlRight']),
    };
  }

  // ---- Blok/item-interaktion ----
  spawnPlayerDeathXp() {
    if (this.player.mode !== 'survival') return;
    const droppedXp = Math.min(100, this.player.xpLevel * 7);
    this.spawnXpOrbs(this.player.pos[0], this.player.pos[1] + 0.5, this.player.pos[2], droppedXp);
  }

  spawnFurnaceXp(key, xp) {
    if (xp <= 0 || this.player.mode !== 'survival') return;
    const [x, y, z] = key.split(',').map(Number);
    this.spawnXpOrbs(x + 0.5, y + 0.5, z + 0.5, xp);
  }

  spawnXpOrbs(x, y, z, total, rng = Math.random) {
    const values = splitXpValues(total);
    if (!values.length || !this.xpOrbs) return;
    for (const value of values) {
      this.xpOrbs.push(createXpOrb(value,
        [x + (rng() - 0.5) * 0.5, y + rng() * 0.4, z + (rng() - 0.5) * 0.5],
        [(rng() - 0.5) * 2, 2 + rng() * 2, (rng() - 0.5) * 2]));
    }
    mergeXpOrbs(this.xpOrbs);
  }

  collectXpOrb(points) {
    if (this.player.mode !== 'survival') return false;
    const stacks = [this.inventory ? this.inventory.selectedItem() : null, this.inventory ? this.inventory.offhand : null,
      ...Object.values(this.player.armor || {})];
    const result = applyMending(stacks, points);
    if (result.repaired > 0) {
      if (this.ui.refreshHotbar) this.ui.refreshHotbar();
      if (this.ui.refreshArmor) this.ui.refreshArmor();
    }
    if (result.xp > 0) this.player.addXp(result.xp);
    return true;
  }

  tickXpOrbs(dt) {
    if (!this.world || !this.player || !this.xpOrbs) return;
    mergeXpOrbs(this.xpOrbs);
    for (let i = this.xpOrbs.length - 1; i >= 0; i--) {
      const orb = this.xpOrbs[i];
      orb.age += dt;
      if (orb.age >= XP_ORB_LIFETIME) {
        this.xpOrbs.splice(i, 1);
        continue;
      }
      orb.pickupDelay = Math.max(0, orb.pickupDelay - dt);
      const drag = Math.pow(0.98, dt * 20);
      orb.vel[0] *= drag; orb.vel[2] *= drag;
      orb.vel[1] = orb.vel[1] * drag - 12 * dt;
      const dx = this.player.pos[0] - orb.pos[0];
      const dy = this.player.pos[1] + 0.5 - orb.pos[1];
      const dz = this.player.pos[2] - orb.pos[2];
      const distance = Math.hypot(dx, dy, dz);
      if (distance > 0.001 && distance <= XP_ORB_ATTRACT_RADIUS && orb.pickupDelay <= 0) {
        const speed = 2 + (XP_ORB_ATTRACT_RADIUS - distance) * 1.5;
        const blend = Math.min(1, Math.max(0, dt * 8));
        orb.vel[0] += (dx / distance * speed - orb.vel[0]) * blend;
        orb.vel[1] += (dy / distance * speed - orb.vel[1]) * blend;
        orb.vel[2] += (dz / distance * speed - orb.vel[2]) * blend;
      }
      const next = [orb.pos[0] + orb.vel[0] * dt, orb.pos[1] + orb.vel[1] * dt, orb.pos[2] + orb.vel[2] * dt];
      const id = this.world.getBlock(Math.floor(next[0]), Math.floor(next[1]), Math.floor(next[2]));
      if (id && BLOCKS[id].solid) {
        orb.vel[0] = 0; orb.vel[1] = 0; orb.vel[2] = 0;
      } else {
        orb.pos[0] = next[0]; orb.pos[1] = next[1]; orb.pos[2] = next[2];
      }
      if (isWaterBlock(this.world.getBlock(Math.floor(orb.pos[0]), Math.floor(orb.pos[1]), Math.floor(orb.pos[2])))) {
        orb.vel[1] = Math.max(2, orb.vel[1]);
      }
    }
    this.xpPickupTimer = Math.min(0.5, (this.xpPickupTimer || 0) + Math.max(0, dt));
    while (this.xpPickupTimer >= 0.1) {
      this.xpPickupTimer -= 0.1;
      if (this.player.mode !== 'survival') continue;
      let bestIndex = -1, bestDistance = Infinity;
      const aabb = this.player.aabb();
      for (let i = 0; i < this.xpOrbs.length; i++) {
        const orb = this.xpOrbs[i];
        if (orb.pickupDelay > 0) continue;
        const distance = distanceToAABB(orb.pos, aabb);
        if (distance <= 1 && distance < bestDistance) {
          bestDistance = distance;
          bestIndex = i;
        }
      }
      if (bestIndex < 0) continue;
      const orb = this.xpOrbs[bestIndex];
      if (!this.collectXpOrb(orb.value)) continue;
      orb.count--;
      if (orb.count <= 0) this.xpOrbs.splice(bestIndex, 1);
      this.sfx.pickup();
      if (this.ui.refreshXp) this.ui.refreshXp();
    }
  }

  boatMobPassengers(boat) {
    if (!this.mobs || !this.mobs.mobs) return [];
    return this.mobs.mobs.filter(mob => !mob.dead && mob.boatId === boat.id);
  }

  boatPassengerCount(boat) {
    return (boat.playerRiding ? 1 : 0) + this.boatMobPassengers(boat).length;
  }

  snapMobToBoat(mob, boat, index) {
    const offset = boat.playerRiding ? 0.35 : (index % 2 === 0 ? -0.35 : 0.35);
    mob.pos[0] = boat.pos[0] + Math.sin(boat.yaw) * offset;
    mob.pos[1] = boat.pos[1] + BOAT_HEIGHT;
    mob.pos[2] = boat.pos[2] + Math.cos(boat.yaw) * offset;
    mob.vel[0] = boat.vel[0]; mob.vel[1] = 0; mob.vel[2] = boat.vel[2];
    mob.yaw = boat.yaw;
    mob.onGround = true;
    mob.fallPeak = mob.pos[1];
  }

  releaseMobFromBoat(mob, boat) {
    if (mob.boatId !== boat.id) return;
    mob.boatId = null;
    mob.pos[1] = boat.pos[1] + BOAT_HEIGHT + 0.1;
    mob.vel[0] = boat.vel[0]; mob.vel[1] = 0; mob.vel[2] = boat.vel[2];
    mob.onGround = false;
    mob.fallPeak = mob.pos[1];
  }

  boardNearbyMobs(boat) {
    if (!this.mobs || !this.mobs.mobs || boat.playerRiding) return 0;
    let boarded = 0;
    const boatBox = boatAABB(boat, 0.15);
    for (const mob of this.mobs.mobs) {
      if (this.boatPassengerCount(boat) >= 2) break;
      if (!canMobBoardBoat(mob)) continue;
      const mobBox = mob.aabb();
      const overlaps = mobBox.min[0] <= boatBox.max[0] && mobBox.max[0] >= boatBox.min[0] &&
        mobBox.min[1] <= boatBox.max[1] && mobBox.max[1] >= boatBox.min[1] &&
        mobBox.min[2] <= boatBox.max[2] && mobBox.max[2] >= boatBox.min[2];
      if (!overlaps) continue;
      mob.boatId = boat.id;
      this.snapMobToBoat(mob, boat, this.boatMobPassengers(boat).length - 1);
      boarded++;
    }
    return boarded;
  }

  snapPlayerToBoat(boat) {
    if (!boat || !this.player) return;
    this.player.pos[0] = boat.pos[0];
    this.player.pos[1] = boat.pos[1] + BOAT_HEIGHT;
    this.player.pos[2] = boat.pos[2];
    this.player.vel[0] = boat.vel[0]; this.player.vel[1] = 0; this.player.vel[2] = boat.vel[2];
    this.player.fallPeak = this.player.pos[1];
    this.player.onGround = true;
    this.player.inWater = false; this.player.headInWater = false; this.player.inLava = false;
  }

  mountBoat(boat) {
    if (!boat || boat.dead || boat.playerRiding || this.ridingBoat || this.boatPassengerCount(boat) >= 2) return false;
    if (this.ridingMinecart) this.dismountMinecart();
    boat.playerRiding = true;
    this.ridingBoat = boat;
    this.player.flying = false;
    this.snapPlayerToBoat(boat);
    this.sfx.click();
    return true;
  }

  dismountBoat() {
    const boat = this.ridingBoat;
    if (!boat) return false;
    boat.playerRiding = false;
    this.ridingBoat = null;
    const spot = findBoatDismount(this.world, boat, this.player.getLookDir());
    this.player.teleport(spot[0], spot[1], spot[2]);
    this.targetBoat = null;
    return true;
  }

  placeBoat(itemId, hit) {
    if (!hit || !this.world || !this.boats) return false;
    const pos = isWaterBlock(hit.id)
      ? [hit.x + 0.5, hit.y + 0.55, hit.z + 0.5]
      : [hit.x + (hit.nx || 0) + 0.5, hit.y + (hit.ny || 0) + 0.05, hit.z + (hit.nz || 0) + 0.5];
    const boat = createBoat(itemId, pos, this.player.yaw);
    if (!boat || !canPlaceBoat(this.world, pos)) {
      this.ui.toastMsg('Der er ikke plads til båden her');
      return false;
    }
    this.boats.push(boat);
    this.inventory.consumeSelected();
    this.sfx.place();
    this.player.swing = 1;
    this.ui.refreshHotbar();
    return true;
  }

  attackBoat(boat) {
    if (this.player.blocking || !boat || boat.dead) return;
    const held = this.inventory ? this.inventory.selectedItem() : null;
    const heldDef = held ? getItemDef(held.id) : null;
    let damage = 2;
    if (this.player.mode === 'creative') damage = 10;
    else if (heldDef && heldDef.tool && ['sword', 'axe'].includes(heldDef.tool.kind)) damage = heldDef.tool.damage;
    else if (heldDef && heldDef.tool) damage = 2.5;
    if (this.player.mode !== 'creative') damage += sharpnessBonus(held);
    const destroyed = damageBoat(boat, damage, this.player.mode === 'creative');
    this.useToolDurability(true);
    this.player.swing = 1;
    this.sfx.dig('wood');
    if (destroyed) this.destroyBoat(boat, this.player.mode !== 'creative');
  }

  destroyBoat(boat, drop = true) {
    const index = this.boats ? this.boats.indexOf(boat) : -1;
    if (index < 0 || boat.dead) return false;
    const shouldDrop = drop && this.player.mode === 'survival';
    if (shouldDrop && !this.inventory.canAddStacks([{ id: boat.itemId, count: 1 }])) {
      this.ui.toastMsg('Inventory fuld — båden blev ikke ødelagt');
      return false;
    }
    if (this.ridingBoat === boat) this.dismountBoat();
    for (const mob of this.boatMobPassengers(boat)) this.releaseMobFromBoat(mob, boat);
    boat.dead = true;
    this.boats.splice(index, 1);
    if (this.targetBoat === boat) this.targetBoat = null;
    if (shouldDrop) {
      this.inventory.addItem(boat.itemId, 1);
      this.sfx.pickup();
      this.ui.refreshHotbar();
      this.ui.toastMsg('+ ' + getItemDef(boat.itemId).name);
    }
    return true;
  }

  tickBoats(dt, input = {}) {
    if (!this.world || !this.boats) return;
    for (let i = this.boats.length - 1; i >= 0; i--) {
      const boat = this.boats[i];
      if (boat.dead) continue;
      const controlled = this.ridingBoat === boat && this.state === 'playing';
      if (controlled && (input.sneak || input.jump)) this.dismountBoat();
      tickBoat(boat, dt, this.world, this.ridingBoat === boat && this.state === 'playing' ? input : {});
      if (boat.pos[1] < -20 || (boat.inLava && boat.damage > 40)) {
        this.destroyBoat(boat, false);
        continue;
      }
      if (boat.submerged) {
        if (this.ridingBoat === boat) this.dismountBoat();
        for (const mob of this.boatMobPassengers(boat)) this.releaseMobFromBoat(mob, boat);
        continue;
      }
      this.boardNearbyMobs(boat);
      const passengers = this.boatMobPassengers(boat);
      for (let p = 0; p < passengers.length; p++) this.snapMobToBoat(passengers[p], boat, p);
      if (this.ridingBoat === boat) this.snapPlayerToBoat(boat);
    }
    if (this.mobs && this.mobs.mobs) {
      for (const mob of this.mobs.mobs) {
        if (mob.boatId != null && !this.boats.some(boat => !boat.dead && boat.id === mob.boatId)) mob.boatId = null;
      }
    }
  }

  snapPlayerToMinecart(cart) {
    if (!cart || !this.player) return;
    this.player.pos[0] = cart.pos[0];
    this.player.pos[1] = cart.pos[1] + MINECART_HEIGHT;
    this.player.pos[2] = cart.pos[2];
    this.player.vel[0] = cart.vel[0]; this.player.vel[1] = 0; this.player.vel[2] = cart.vel[2];
    this.player.fallPeak = this.player.pos[1];
    this.player.onGround = true;
    this.player.inWater = false; this.player.headInWater = false; this.player.inLava = false;
  }

  mountMinecart(cart) {
    if (!cart || cart.dead || cart.playerRiding || this.ridingMinecart) return false;
    if (this.ridingBoat) this.dismountBoat();
    cart.playerRiding = true;
    this.ridingMinecart = cart;
    this.player.flying = false;
    this.snapPlayerToMinecart(cart);
    this.sfx.click();
    return true;
  }

  dismountMinecart() {
    const cart = this.ridingMinecart;
    if (!cart) return false;
    cart.playerRiding = false;
    this.ridingMinecart = null;
    const spot = findMinecartDismount(this.world, cart, this.player.getLookDir());
    this.player.teleport(spot[0], spot[1], spot[2]);
    this.targetMinecart = null;
    return true;
  }

  placeMinecart(hit) {
    if (!hit || !this.world || !this.minecarts) return false;
    let x = hit.x, y = hit.y, z = hit.z;
    if (railAxis(this.world.getBlock(x, y, z)) === null) {
      x += hit.nx || 0; y += hit.ny || 0; z += hit.nz || 0;
    }
    if (railAxis(this.world.getBlock(x, y, z)) === null) {
      this.ui.toastMsg('En minecart skal placeres på skinner');
      return false;
    }
    const pos = [x + 0.5, y + RAIL_HEIGHT, z + 0.5];
    const cart = createMinecart(pos, this.player.yaw);
    if (!canPlaceMinecart(this.world, pos)) {
      this.ui.toastMsg('Der er ikke plads til minecarten her');
      return false;
    }
    this.minecarts.push(cart);
    this.inventory.consumeSelected();
    this.sfx.place();
    this.player.swing = 1;
    this.ui.refreshHotbar();
    return true;
  }

  attackMinecart(cart) {
    if (this.player.blocking || !cart || cart.dead) return;
    const held = this.inventory ? this.inventory.selectedItem() : null;
    const heldDef = held ? getItemDef(held.id) : null;
    let damage = 2;
    if (this.player.mode === 'creative') damage = 10;
    else if (heldDef && heldDef.tool && ['sword', 'axe'].includes(heldDef.tool.kind)) damage = heldDef.tool.damage;
    else if (heldDef && heldDef.tool) damage = 2.5;
    if (this.player.mode !== 'creative') damage += sharpnessBonus(held);
    const destroyed = damageMinecart(cart, damage, this.player.mode === 'creative');
    this.useToolDurability(true);
    this.player.swing = 1;
    this.sfx.dig('stone');
    if (destroyed) this.destroyMinecart(cart, this.player.mode !== 'creative');
  }

  destroyMinecart(cart, drop = true) {
    const index = this.minecarts ? this.minecarts.indexOf(cart) : -1;
    if (index < 0 || cart.dead) return false;
    const shouldDrop = drop && this.player.mode === 'survival';
    if (shouldDrop && !this.inventory.canAddStacks([{ id: cart.itemId, count: 1 }])) {
      this.ui.toastMsg('Inventory fuld — minecarten blev ikke ødelagt');
      return false;
    }
    if (this.ridingMinecart === cart) this.dismountMinecart();
    cart.dead = true;
    this.minecarts.splice(index, 1);
    if (this.targetMinecart === cart) this.targetMinecart = null;
    if (shouldDrop) {
      this.inventory.addItem(cart.itemId, 1);
      this.sfx.pickup();
      this.ui.refreshHotbar();
      this.ui.toastMsg('+ ' + getItemDef(cart.itemId).name);
    }
    return true;
  }

  tickMinecarts(dt, input = {}) {
    if (!this.world || !this.minecarts) return;
    for (let i = this.minecarts.length - 1; i >= 0; i--) {
      const cart = this.minecarts[i];
      if (cart.dead) continue;
      const controlled = this.ridingMinecart === cart && this.state === 'playing';
      if (controlled && (input.sneak || input.jump)) this.dismountMinecart();
      tickMinecart(cart, dt, this.world, this.ridingMinecart === cart && this.state === 'playing' ? input : {});
      if (cart.pos[1] < -20) {
        this.destroyMinecart(cart, false);
        continue;
      }
      if (this.ridingMinecart === cart) this.snapPlayerToMinecart(cart);
    }
  }

  breakInfo(def) {
    const held = this.inventory ? this.inventory.selectedItem() : null;
    const heldDef = held ? getItemDef(held.id) : null;
    const tool = heldDef && heldDef.tool ? heldDef.tool : null;
    let time = def.hardness;
    let canDrop = true;
    if (def.toolRequired) {
      const hasTool = tool && tool.kind === def.toolRequired &&
        TIER_ORDER[tool.tier] >= TIER_ORDER[def.toolTier || 'wood'];
      if (!hasTool) { canDrop = false; time = def.hardness * 5; }
      else time = def.hardness / (tool.speed * efficiencyMultiplier(held));
    } else if (tool && def.toolKind && tool.kind === def.toolKind) {
      time = def.hardness / (tool.speed * efficiencyMultiplier(held));
    }
    if (this.player.headInWater) {
      const level = this.player.armor ? enchLevel(this.player.armor.helmet, 'aquaAffinity') : 0;
      time *= submergedMiningTimeMultiplier(level);
    }
    return { time: Math.max(0.05, time), canDrop };
  }

  pickItemForBlock(id) {
    const crop = cropInfo(id);
    if (crop) return crop.seed;
    if (id === B.NETHER_WART) return I.NETHER_WART;
    if (isFarmlandBlock(id)) return B.FARMLAND;
    return id;
  }

  breakBlock(hit) {
    const id = this.world.getBlock(hit.x, hit.y, hit.z);
    if (!id || BLOCKS[id].hardness === Infinity) return;
    const def = BLOCKS[id];
    const crop = cropInfo(id);
    const heldStack = this.inventory.selectedItem();
    const heldTool = heldStack ? getItemDef(heldStack.id).tool : null;
    const silkTouch = heldTool && canEnchant(heldStack.id, 'silkTouch') && enchLevel(heldStack, 'silkTouch') > 0;
    const replacement = (id === B.ICE || id === B.FROSTED_ICE) && !silkTouch ?
      iceBreakReplacement(this.world, hit.x, hit.y, hit.z, this.dim) : 0;
    const info = this.player.mode === 'survival' ? this.breakInfo(def) : { canDrop: false };
    // Container-indhold skal passe samlet (inkl. blokkens eget drop), før noget
    // ændres. Ellers bliver blokken stående med hele sit indhold intakt.
    if ((id === B.FURNACE || id === B.FURNACE_LIT) && !this.spillFurnace(hit.x, hit.y, hit.z)) return;
    if (CONTAINER_SIZES[id] && !this.spillContainer(hit.x, hit.y, hit.z)) return;
    // Hele sukkerrørsplanten droppes, også når man rammer den nederste blok.
    if (id === B.SUGAR_CANE) {
      let aboveY = hit.y + 1;
      while (this.world.getBlock(hit.x, aboveY, hit.z) === B.SUGAR_CANE) {
        this.breakBlock({ x: hit.x, y: aboveY, z: hit.z, id: B.SUGAR_CANE });
        aboveY++;
      }
    }
    // Når farmland fjernes, høstes/droppes croppen ovenover først.
    if (isFarmlandBlock(id)) {
      const aboveId = this.world.getBlock(hit.x, hit.y + 1, hit.z);
      if (cropInfo(aboveId)) this.breakBlock({ x: hit.x, y: hit.y + 1, z: hit.z, id: aboveId });
    }
    if (!this.world.setBlock(hit.x, hit.y, hit.z, replacement)) return;
    if (id === B.FROSTED_ICE) ageAdjacentFrostedIce(this.world, hit.x, hit.y, hit.z, this.dim);
    if (this.renderer) this.renderer.spawnBreakParticles(hit.x, hit.y, hit.z, id, 16);
    this.sfx.breakBlock(materialOf(id, BLOCKS));
    if (this.player.mode === 'survival' && info.canDrop) {
      if (crop) {
        const drops = cropDrops(id);
        for (const drop of drops) {
          if (drop.id && drop.count > 0) this.inventory.addItem(drop.id, drop.count);
        }
        if (drops.length) this.sfx.pickup();
      } else {
        let dropId = id === B.FROSTED_ICE ? 0 : (isIceBlock(id) ? (silkTouch ? id : 0) : def.drop), count = def.dropCount || 1;
        if (def.dropMin != null) {
          const max = def.dropMax ?? def.dropMin;
          count = def.dropMin + Math.floor(Math.random() * (max - def.dropMin + 1));
        }
        if (def.dropAlt && Math.random() < def.dropAlt.chance) { dropId = def.dropAlt.id; count = 1; }
        if (def.dropAlts) for (const alt of def.dropAlts) {
          if (Math.random() < alt.chance) { dropId = alt.id; count = 1; }
        }
        // Saks på blade giver hele blokken (og slider saksen)
        const usedShears = def.leaves && heldStack && heldStack.id === I.SHEARS;
        if (usedShears) { dropId = id; count = 1; }
        if (dropId) {
          this.inventory.addItem(dropId, count);
          this.sfx.pickup();
        }
        // Græs er MC2's kilde til de første frø; moden hvede giver derefter både hvede og frø.
        if (id === B.GRASS && Math.random() < 0.35) {
          const seeds = 1 + Math.floor(Math.random() * 2);
          this.inventory.addItem(I.WHEAT_SEEDS, seeds);
          this.ui.toastMsg('+ ' + seeds + ' Hvedefrø');
        }
        this.useToolDurability(false);
        if (usedShears) this.slideDur(heldStack);
        const xp = oreExperience(id);
        if (xp > 0) this.spawnXpOrbs(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, xp);
      }
      this.ui.refreshHotbar();
    }
    this.player.swing = 1;
  }

  // Fælles transaktionel spild-logik. Kapacitetssimuleringen inkluderer
  // blokkens eget drop; rollback dækker en eventuel uventet addition-rest.
  spillStacks(blockId, stacks) {
    const contents = stacks.filter(s => s && s.count > 0 &&
      !(s.count === Infinity && this.inventory.mode === 'creative'));
    const simulated = contents.map(s => ({ id: s.id, count: s.count === Infinity ? 1 : s.count, dur: s.dur }));
    const def = BLOCKS[blockId];
    const info = this.player.mode === 'survival' ? this.breakInfo(def) : { canDrop: false };
    if (info.canDrop && def.drop) simulated.push({ id: def.drop, count: def.dropCount || 1 });
    if (!this.inventory.canAddStacks(simulated, true)) {
      this.ui.toastMsg('Inventory fuld — blokken og dens indhold blev ikke ødelagt');
      return false;
    }
    const before = this.inventory.serialize();
    for (const s of contents) {
      const rest = this.inventory.addItem(s.id, s.count === Infinity ? 1 : s.count, true, s.dur ?? null, s);
      if (rest > 0) {
        this.inventory.deserialize(before);
        this.ui.toastMsg('Inventory fuld — intet indhold blev tabt');
        return false;
      }
    }
    return true;
  }

  // Tøm en ovns indhold ud i inventory og fjern dens tilstand kun ved succes.
  spillFurnace(x, y, z) {
    const key = World.posKey(x, y, z);
    const st = this.world.furnaces.get(key);
    if (!st) return true;
    const blockId = this.world.getBlock(x, y, z) || B.FURNACE;
    if (!this.spillStacks(blockId, [st.input, st.fuel, st.output])) return false;
    const xp = drainFurnaceXp(st);
    this.world.furnaces.delete(key);
    this.spawnFurnaceXp(key, xp);
    return true;
  }

  // Tøm en container-blok transaktionelt og fjern tilstanden kun ved succes.
  spillContainer(x, y, z) {
    const key = World.posKey(x, y, z);
    const c = this.world.containers.get(key);
    if (!c) return true;
    const blockId = this.world.getBlock(x, y, z) || c.blockId;
    if (!this.spillStacks(blockId, c.slots)) return false;
    this.world.containers.delete(key);
    return true;
  }

  // Slide holdbarhed på et vilkårligt stack (bruges af saks m.m.)
  slideDur(stack) {
    if (!stack || stack.dur == null || stack.dur === Infinity || !rollDurability(stack)) return;
    stack.dur--;
    if (stack.dur <= 0) {
      this.inventory.hotbar[this.inventory.selected] = null;
      this.ui.toastMsg(getItemDef(stack.id).name + ' gik i stykker!');
    }
    this.ui.refreshHotbar();
  }

  // Eksplosion: fjern blokke i radius, skad entiteter, kædereaktion på TNT.
  // playerCredit markerer eksplosioner spilleren har antændt/affyret; miljø-
  // eksplosioner (creepers, drager m.m.) må ikke give spiller-XP.
  explode(x, y, z, radius, cause = 'explosion', playerCredit = false) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); // mobs kalder med float-positioner
    const R = radius || 4;
    const w = this.world;
    w.deferLight = true; // batch lys-genberegning (setBlock køer selv chunks)
    try {
      for (let dx = -R; dx <= R; dx++)
        for (let dy = -R; dy <= R; dy++)
          for (let dz = -R; dz <= R; dz++) {
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (d > R + 0.2) continue;
            const wx = x + dx, wy = y + dy, wz = z + dz;
            if (wy < 0 || wy >= WORLD_H) continue;
            const id = w.getBlock(wx, wy, wz);
            if (!id) continue;
            const def = BLOCKS[id];
            if (def.hardness === Infinity || (def.blastResistance || 0) > R) continue;
            // Yderkanten overlever tilfældigt, centrum ødelægges altid
            if (d > R * 0.55 && Math.random() < 0.45) continue;
            if (id === B.FURNACE || id === B.FURNACE_LIT) {
              w.furnaces.delete(World.posKey(wx, wy, wz));
            }
            if (CONTAINER_SIZES[id]) w.containers.delete(World.posKey(wx, wy, wz));
            if (id === B.TNT || id === B.TNT_LIT) {
              // Kædereaktion!
              w.setBlock(wx, wy, wz, 0);
              this.pendingTasks.push({
                time: 0.5 + Math.random() * 1.0,
                fn: () => this.explode(wx, wy, wz, R, cause, playerCredit),
              });
            } else {
              w.setBlock(wx, wy, wz, 0);
            }
          }
    } finally {
      w.deferLight = false;
    }
    // Skade på spiller og mobs efter afstand
    const pd = Math.hypot(this.player.pos[0] - x, this.player.pos[1] + 0.9 - y, this.player.pos[2] - z);
    if (pd < R * 1.6) {
      const fireImmune = cause === 'fireball' && this.player.hasEffect('fire_resistance');
      this.player.lastDamageBlocked = false;
      if (!fireImmune) this.player.damage(Math.max(1, Math.round(18 * (1 - pd / (R * 1.6)))), 'eksplosion', [x, y, z]);
      const protection = armorStats(this.player.armor);
      const resistance = (1 - protection.knockbackResistance) * (1 - protection.explosionKnockbackResistance);
      const k = (1 - pd / (R * 1.6)) * (this.player.lastDamageBlocked ? 0.25 : 1) * resistance;
      this.player.vel[0] += (this.player.pos[0] - x) * k * 1.5;
      this.player.vel[2] += (this.player.pos[2] - z) * k * 1.5;
      this.player.vel[1] = Math.max(this.player.vel[1], 6 * k);
    }
    if (this.mobs) {
      for (const m of this.mobs.mobs) {
        const md = Math.hypot(m.pos[0] - x, m.pos[1] - y, m.pos[2] - z);
        if (md < R * 1.6) {
          if (playerCredit) m.lastPlayerHitTime = this.elapsed;
          m.damage(20 * (1 - md / (R * 1.6)), this, [0, 1, 0], cause);
        }
      }
    }
    if (this.boats) {
      for (const boat of [...this.boats]) {
        const distance = Math.hypot(boat.pos[0] - x, boat.pos[1] + 0.3 - y, boat.pos[2] - z);
        if (distance >= R * 1.6) continue;
        const scale = 1 - distance / (R * 1.6);
        const destroyed = damageBoat(boat, 20 * scale);
        boat.vel[0] += (boat.pos[0] - x) * scale * 1.5;
        boat.vel[2] += (boat.pos[2] - z) * scale * 1.5;
        boat.vel[1] = Math.max(boat.vel[1], 6 * scale);
        if (destroyed) this.destroyBoat(boat, true);
      }
    }
    // Partikler og lyd
    if (this.renderer) {
      this.renderer.spawnBreakParticles(x, y, z, B.TNT, 50);
      this.renderer.spawnBreakParticles(x, y, z, B.STONE, 30);
    }
    this.sfx.explosion();
  }

  // Slide på det valgte værktøj; det går i stykker ved 0
  useToolDurability(isSword) {
    if (this.player.mode !== 'survival') return;
    const stack = this.inventory.selectedItem();
    if (!stack || stack.dur == null || stack.dur === Infinity) return;
    const def = getItemDef(stack.id);
    if (!def.tool) return;
    const kind = def.tool.kind;
    const mining = ['pickaxe', 'axe', 'shovel', 'bow', 'fishing_rod'].includes(kind);
    if (isSword ? !['sword', 'axe'].includes(kind) : !mining) return;
    if (!rollDurability(stack)) { this.ui.refreshHotbar(); return; }
    stack.dur--;
    if (stack.dur <= 0) {
      this.inventory.hotbar[this.inventory.selected] = null;
      this.ui.toastMsg(def.name + ' gik i stykker!');
      this.sfx.breakBlock('stone');
    }
    this.ui.refreshHotbar();
  }

  // Hoe: højreklik på toppen af græs/jord for at lave farmland.
  tillSoil(hit, held) {
    if (!hit || !held || hit.ny !== 1) return false;
    const heldDef = getItemDef(held.id);
    if (!heldDef.tool || heldDef.tool.kind !== 'hoe') return false;
    const id = this.world.getBlock(hit.x, hit.y, hit.z);
    if (id !== B.GRASS && id !== B.DIRT) return false;
    const above = this.world.getBlock(hit.x, hit.y + 1, hit.z);
    if (above !== 0 && !BLOCKS[above].liquid) return false;
    if (!this.world.setBlock(hit.x, hit.y, hit.z, B.FARMLAND)) return false;
    if (this.player.mode === 'survival') this.slideDur(held);
    this.sfx.place();
    this.player.swing = 1;
    return true;
  }

  // Seeds/carrot/potato plantes direkte på farmland via item-def.crop.
  plantCrop(hit, heldDef) {
    if (!hit || !heldDef || !heldDef.crop || hit.ny !== 1) return false;
    const soil = this.world.getBlock(hit.x, hit.y, hit.z);
    const stageId = cropStageId(heldDef.crop, 0);
    const info = cropInfo(stageId);
    if (!info || !cropSoilMatches(info, soil)) return false;
    const y = hit.y + 1;
    if (this.world.getBlock(hit.x, y, hit.z) !== 0) return false;
    if (!this.world.setBlock(hit.x, y, hit.z, stageId)) return false;
    this.inventory.consumeSelected();
    this.sfx.place();
    this.player.swing = 1;
    this.ui.refreshHotbar();
    return true;
  }

  equipArmor(held) {
    const def = held && getItemDef(held.id);
    if (!def || !def.armor) return false;
    const slot = def.armor.slot;
    if (this.player.mode === 'survival' && held.count !== 1) return false;
    if (this.player.mode === 'survival' && held.dur == null) held.dur = toolMaxDur(held.id);
    const previous = this.player.armor[slot] || null;
    this.player.armor[slot] = held;
    this.inventory.hotbar[this.inventory.selected] = previous;
    this.sfx.click();
    this.player.swing = 1;
    this.ui.refreshHotbar();
    if (this.ui.refreshArmor) this.ui.refreshArmor();
    return true;
  }

  armorSlotClick(slot) {
    if (!Object.hasOwn(this.player.armor, slot)) return;
    const current = this.player.armor[slot];
    const cur = this.ui.cursorStack;
    if (cur) {
      const def = getItemDef(cur.id);
      if (!def.armor || def.armor.slot !== slot || cur.count !== 1) {
        this.ui.toastMsg('Forkert armor-slot');
        return;
      }
    }
    if (!cur && !current) return;
    if (!cur) {
      this.ui.cursorStack = current;
      this.player.armor[slot] = null;
    } else {
      this.player.armor[slot] = cur;
      this.ui.cursorStack = current || null;
    }
    this.sfx.click();
    this.ui.buildInventory();
    this.ui.refreshHotbar();
    if (this.ui.refreshArmor) this.ui.refreshArmor();
    this.ui.updateCursorEl();
  }

  // Forbrug én selected item og giv én erstatning uden at slette noget ved
  // fuld inventory. Ved stak > 1 indsættes erstatningen først; ved stak 1
  // kan selected slot altid erstattes direkte.
  consumeSelectedForItem(resultId) {
    const held = this.inventory.selectedItem();
    if (!held) return false;
    if (held.count === 1 || held.count === Infinity) {
      this.inventory.hotbar[this.inventory.selected] = { id: resultId, count: 1 };
      return true;
    }
    const rest = this.inventory.addItem(resultId, 1);
    if (rest > 0) {
      this.ui.toastMsg('Inventory fuld — frigør plads til ' + getItemDef(resultId).name);
      return false;
    }
    held.count--;
    return true;
  }

  tryFillBottle() {
    const held = this.inventory.selectedItem();
    if (!held || held.id !== I.GLASS_BOTTLE) return false;
    const eye = this.player.getEye(), dir = this.player.getLookDir();
    let found = false;
    for (let t = 0.35; t <= 5.5; t += 0.2) {
      const id = this.world.getBlock(
        Math.floor(eye[0] + dir[0] * t),
        Math.floor(eye[1] + dir[1] * t),
        Math.floor(eye[2] + dir[2] * t));
      if (isWaterBlock(id)) { found = true; break; }
      if (id && BLOCKS[id].solid) break; // fyld ikke gennem vægge
    }
    if (!found) {
      this.ui.toastMsg('Sig mod vand for at fylde glasflasken');
      return false;
    }
    if (this.player.mode === 'creative') {
      this.inventory.hotbar[this.inventory.selected] = { id: I.WATER_BOTTLE, count: Infinity };
    } else if (!this.consumeSelectedForItem(I.WATER_BOTTLE)) return false;
    this.sfx.splash();
    this.player.swing = 1;
    this.ui.refreshHotbar();
    return true;
  }

  drinkPotion(held, heldDef) {
    const potion = heldDef && heldDef.potion;
    if (!potion) return false;
    if (potion.instantHeal && this.player.health >= this.player.maxHealth) {
      this.ui.toastMsg('Du har allerede fuldt helbred');
      return true;
    }
    if (this.player.mode === 'survival' && !this.consumeSelectedForItem(I.GLASS_BOTTLE)) return false;
    if (potion.instantHeal) {
      this.player.health = Math.min(this.player.maxHealth, this.player.health + potion.instantHeal);
      this.ui.refreshHearts();
    } else {
      this.player.applyEffect(potion.effect, potion.duration, potion.amplifier || 0);
      this.ui.refreshEffects();
    }
    this.sfx.eat();
    this.player.swing = 1;
    this.ui.refreshHotbar();
    return true;
  }

  findFishingWater() {
    if (!this.world || !this.player) return null;
    const eye = this.player.getEye(), dir = this.player.getLookDir();
    for (let t = 1; t <= 32; t += 0.5) {
      const x = Math.floor(eye[0] + dir[0] * t), y = Math.floor(eye[1] + dir[1] * t), z = Math.floor(eye[2] + dir[2] * t);
      if (canFishAt(this.world, x, y, z)) {
        let openWater = true;
        for (let dx = -2; dx <= 2 && openWater; dx++) for (let dz = -2; dz <= 2; dz++) {
          if (!isWaterBlock(this.world.getBlock(x + dx, y, z + dz))) { openWater = false; break; }
        }
        return { x, y, z, openWater };
      }
      const id = this.world.getBlock(x, y, z);
      if (id && BLOCKS[id].solid && !BLOCKS[id].liquid) break;
    }
    return null;
  }

  useFishingRod(held) {
    if (this.fishing) {
      const active = this.fishing;
      if (active.state === 'bite' && this.elapsed <= active.expires) {
        const loot = rollFishingLoot();
        const stack = { id: loot.id, count: loot.count, ...(loot.ench ? { ench: loot.ench } : {}) };
        if (!this.inventory.canAddStacks([stack])) {
          this.ui.toastMsg('Inventory fuld — frigør plads til fangsten');
          return;
        }
        this.inventory.addItem(loot.id, loot.count, false, null, loot.ench ? { ench: loot.ench } : null);
        if (this.player.addXp(1 + Math.floor(Math.random() * 5)) && this.ui.refreshXp) this.ui.refreshXp();
        this.fishing = null;
        this.slideDur(held);
        this.sfx.pickup();
        this.ui.toastMsg(`Fangst (${loot.category}): + ${getItemDef(loot.id).name}`);
        this.ui.refreshHotbar();
      } else {
        this.fishing = null;
        this.ui.toastMsg('Fiskeriet afbrudt');
      }
      this.player.swing = 1;
      return;
    }
    const spot = this.findFishingWater();
    if (!spot) {
      this.ui.toastMsg('Sig mod vand for at kaste fiskestangen');
      return;
    }
    this.fishing = {
      state: 'waiting', x: spot.x, y: spot.y, z: spot.z,
      biteAt: this.elapsed + randomFishingDelay(Math.random, spot.openWater), expires: 0,
    };
    this.sfx.splash();
    this.player.swing = 1;
  }

  tickFishing() {
    const active = this.fishing;
    if (!active) return;
    if (active.state === 'waiting' && this.elapsed >= active.biteAt) {
      active.state = 'bite';
      active.expires = this.elapsed + 1.2;
      this.sfx.splash();
      if (this.renderer) this.renderer.spawnBreakParticles(active.x + 0.5, active.y + 1, active.z + 0.5, B.WATER, 8);
      this.ui.toastMsg('Bid! Højreklik nu for at hale fisken ind');
    } else if (active.state === 'bite' && this.elapsed > active.expires) {
      this.fishing = null;
      this.ui.toastMsg('Fisken slap væk');
    }
  }

  tradeWithVillager(mob) {
    if (!mob || mob.type !== 'villager' || !mob.def.trades || !mob.def.trades.length) return false;
    if (this.player.mode !== 'survival') {
      this.ui.toastMsg('Direkte handel kræver survival-mode');
      return false;
    }
    const offer = mob.def.trades[mob.tradeIndex % mob.def.trades.length];
    const { buy, sell } = offer;
    if (this.inventory.countItem(buy.id) < buy.count) {
      this.ui.toastMsg(`Handlen kræver ${buy.count}× ${getItemDef(buy.id).name}`);
      return false;
    }
    const snapshot = this.inventory.serialize();
    this.inventory.removeItem(buy.id, buy.count);
    const rest = this.inventory.addItem(sell.id, sell.count);
    if (rest > 0) {
      this.inventory.deserialize(snapshot);
      this.ui.toastMsg('Inventory fuld — handelen er annulleret');
      return false;
    }
    mob.tradeIndex = (mob.tradeIndex + 1) % mob.def.trades.length;
    this.player.addXp(2);
    if (this.ui.refreshXp) this.ui.refreshXp();
    this.ui.refreshHotbar();
    this.sfx.pickup();
    this.ui.toastMsg(`Handlet: ${buy.count}× ${getItemDef(buy.id).name} → ${sell.count}× ${getItemDef(sell.id).name}`);
    return true;
  }

  tryCopperInteraction(hit, held, heldDef) {
    if (!hit || !held || !heldDef || this.targetMob) return false;
    const id = this.world.getBlock(hit.x, hit.y, hit.z);
    const waxing = heldDef.id === I.HONEYCOMB;
    const result = waxing ? waxCopperBlock(id) : heldDef.tool?.kind === 'axe' ? scrapeCopperBlock(id) : null;
    if (!result || !this.world.setBlock(hit.x, hit.y, hit.z, result)) return false;
    if (waxing) this.inventory.consumeSelected();
    else if (this.player.mode === 'survival') this.slideDur(held);
    this.sfx.click();
    this.player.swing = 1;
    this.ui.refreshHotbar();
    this.ui.toastMsg(waxing ? 'Kobberet er vokset' : 'Kobberet er skrabet');
    return true;
  }

  throwSplashPotion(held, heldDef) {
    if (!held || !heldDef.splashPotion || this.splashCooldown > 0) return false;
    this.inventory.consumeSelected();
    const eye = this.player.getEye(), dir = this.player.getLookDir();
    const from = [eye[0] + dir[0] * 0.5, eye[1] + dir[1] * 0.5 - 0.1, eye[2] + dir[2] * 0.5];
    const to = [eye[0] + dir[0] * 20, eye[1] + dir[1] * 20, eye[2] + dir[2] * 20];
    this.spawnProjectile('splash_potion', from, to, true, {
      potion: { ...heldDef.splashPotion }, color: heldDef.color,
    });
    this.splashCooldown = 0.45;
    this.sfx.splash();
    this.player.swing = 1;
    this.ui.refreshHotbar();
    return true;
  }

  onRightClick() {
    const result = this.onRightClickHand();
    if (result !== false || !this.inventory || !this.inventory.offhand) return result;
    const inv = this.inventory, index = inv.selected;
    const main = inv.hotbar[index];
    inv.hotbar[index] = inv.offhand;
    inv.offhand = main;
    try {
      return this.onRightClickHand();
    } finally {
      const remaining = inv.hotbar[index];
      inv.hotbar[index] = inv.offhand;
      inv.offhand = remaining;
      this.ui.refreshHotbar();
    }
  }

  onRightClickHand() {
    const hit = this.target;
    const held = this.inventory ? this.inventory.selectedItem() : null;
    const heldDef = held ? getItemDef(held.id) : null;
    const sneaking = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    if (this.ridingBoat || this.ridingMinecart) return true;
    if (this.targetMinecart && !this.targetMob) {
      if (!sneaking) this.mountMinecart(this.targetMinecart);
      return true;
    }
    if (this.targetBoat && !this.targetMob) {
      if (!sneaking) this.mountBoat(this.targetBoat);
      return true;
    }
    if (heldDef && heldDef.tool && heldDef.tool.kind === 'shield') return true;
    // Spawn-æg (creative): højreklik spawner den pågældende mob
    if (heldDef && heldDef.spawnMob && this.player.mode === 'creative') {
      let sx, sy, sz;
      if (hit && !this.targetMob) {
        sx = hit.x + hit.nx + 0.5; sy = hit.y + hit.ny + 1.02; sz = hit.z + hit.nz + 0.5;
      } else {
        const d = this.player.getLookDir();
        sx = this.player.pos[0] + d[0] * 2.5; sy = this.player.pos[1] + 1.0; sz = this.player.pos[2] + d[2] * 2.5;
      }
      this.getMobs(this.dim).mobs.push(new Mob(heldDef.spawnMob, sx, sy, sz));
      this.sfx.click();
      this.ui.toastMsg('Spawnede: ' + (MOB_TYPES[heldDef.spawnMob] ? MOB_TYPES[heldDef.spawnMob].name : heldDef.spawnMob));
      this.player.swing = 1;
      return true;
    }
    if (heldDef && heldDef.minecart && hit && !this.targetMob) {
      this.placeMinecart(hit);
      return true;
    }
    if (heldDef && heldDef.boat && hit && !this.targetMob) {
      this.placeBoat(held.id, hit);
      return true;
    }
    if (this.targetMob && this.targetMob.type === 'villager') {
      this.tradeWithVillager(this.targetMob);
      return true;
    }
    // Tæm ulv med ben (højreklik på ulven)
    if (this.targetMob && heldDef && heldDef.id === I.BONE && this.targetMob.type === 'wolf' && !this.targetMob.tamed) {
      const wolf = this.targetMob;
      this.inventory.consumeSelected();
      this.player.swing = 1;
      if (Math.random() < 0.34) {
        wolf.tamed = true;
        wolf.hostileTimer = 0;
        this.ui.toastMsg('Ulven er nu tæmmet!');
        this.sfx.pickup();
      } else {
        this.ui.toastMsg('Ulven accepterede ikke benet — prøv igen');
        wolf.hostileTimer = 6;
      }
      return true;
    }
    // Avl: højreklik et dyr med hvede for at starte kærlighedstilstand
    if (this.targetMob && heldDef && heldDef.id === I.WHEAT &&
        this.targetMob.def.breedItem === I.WHEAT && !this.targetMob.isBaby) {
      const mob = this.targetMob;
      if (mob.breedCd > 0) {
        this.ui.toastMsg(mob.def.name + ' er ikke klar endnu');
        return true;
      }
      this.inventory.consumeSelected();
      this.player.swing = 1;
      mob.loveTimer = 30; // søger partner i 30 sekunder
      this.sfx.pickup();
      this.ui.toastMsg(mob.def.name + ' elsker hvede! Find en mage til den');
      if (this.renderer) this.renderer.spawnBreakParticles(
        mob.pos[0], mob.pos[1] + mob.def.height + 0.4, mob.pos[2], B.REDSTONE_BLOCK, 8);
      this.ui.refreshHotbar();
      return true;
    }
    // Armor udrustes med højreklik; det gamle stykke byttes direkte til hotbar.
    if (!this.targetMob && heldDef && heldDef.armor && this.equipArmor(held)) return true;
    // Landbrug har prioritet over almindelig blokplacering.
    if (hit && !this.targetMob && held && heldDef) {
      if (this.tryCopperInteraction(hit, held, heldDef)) return true;
      if (heldDef.tool && heldDef.tool.kind === 'hoe' && this.tillSoil(hit, held)) return true;
      if (heldDef.crop && this.plantCrop(hit, heldDef)) return true;
    }
    // Interaktion med blok foran (ovn, crafting-bord, håndtag, portal...) har prioritet
    if (hit && !this.targetMob && BLOCKS[hit.id].interactive && (!heldDef || !heldDef.isBlock || sneaking)) {
      if (this.interact(hit)) return true;
    }
    // Flasker og potions (efter blok-interaktion, så brewing stand stadig kan åbnes)
    if (!this.targetMob && heldDef) {
      if (heldDef.id === I.GLASS_BOTTLE) return this.tryFillBottle();
      if (heldDef.splashPotion) return this.throwSplashPotion(held, heldDef);
      if (heldDef.potion) return this.drinkPotion(held, heldDef);
    }
    // Spis mad (virker også når man ikke sigter på en blok)
    if (heldDef && heldDef.food && this.player.mode === 'survival' && this.eatCooldown <= 0 && !this.targetMob) {
      if (this.player.hunger >= this.player.maxHunger) {
        this.eatCooldown = 0.6;
        this.ui.toastMsg('Du er ikke sulten');
        return true;
      }
      this.eatCooldown = 0.9;
      if (heldDef.food.containerItem) {
        if (!this.consumeSelectedForItem(heldDef.food.containerItem)) return true;
      } else this.inventory.consumeSelected();
      this.player.eat(heldDef.food.hunger, heldDef.food.heal || 0);
      if (heldDef.food.poisonChance && Math.random() < heldDef.food.poisonChance) {
        this.player.applyEffect('poison', heldDef.food.poisonDuration || 4, 0);
        this.ui.refreshEffects();
      }
      this.sfx.eat();
      this.player.swing = 1;
      this.ui.refreshHotbar();
      this.ui.refreshHunger();
      return true;
    }
    if (heldDef && heldDef.tool && heldDef.tool.kind === 'fishing_rod' && !this.targetMob) {
      this.useFishingRod(held);
      return true;
    }
    // Bue: højreklik skyder en pil (kræver pile i inventory)
    if (heldDef && heldDef.tool && heldDef.tool.kind === 'bow' && !this.targetMob) {
      if (this.bowCooldown > 0) return true;
      if (this.inventory.countItem(I.ARROW) <= 0) { this.ui.toastMsg('Du har ingen pile'); return true; }
      this.bowCooldown = 0.7;
      if (enchLevel(held, 'infinity') <= 0) this.inventory.removeItem(I.ARROW, 1);
      const eye = this.player.getEye();
      const dir = this.player.getLookDir();
      const from = [eye[0] + dir[0] * 0.5, eye[1] + dir[1] * 0.5 - 0.1, eye[2] + dir[2] * 0.5];
      const to = [eye[0] + dir[0] * 30, eye[1] + dir[1] * 30, eye[2] + dir[2] * 30];
      this.spawnProjectile('arrow', from, to, true);
      this.slideDur(held);
      this.sfx.tone({ freq: 900, dur: 0.1, gain: 0.08, slideTo: 300 });
      this.player.swing = 1;
      return true;
    }
    if (!hit || this.targetMob || !this.inventory) return false;
    return this.placeBlock();
  }

  interact(hit) {
    const def = BLOCKS[hit.id];
    const held = this.inventory.selectedItem();
    switch (def.interactive) {
      case 'table':
        this.openCrafting();
        return true;
      case 'furnace':
        this.openFurnace(hit);
        return true;
      case 'chest':
        this.openChest(hit);
        return true;
      case 'crafter':
        this.openContainerUI(hit, 'crafter');
        return true;
      case 'hopper':
        this.openContainerUI(hit, 'hopper');
        return true;
      case 'brewing':
        this.openContainerUI(hit, 'brewing');
        return true;
      case 'enchanting':
        this.openContainerUI(hit, 'enchanting');
        return true;
      case 'anvil':
        this.openContainerUI(hit, 'anvil');
        return true;
      case 'smithing':
        this.openContainerUI(hit, 'smithing');
        return true;
      case 'comparator':
        toggleComparator(this.world, hit.x, hit.y, hit.z);
        this.sfx.click();
        return true;
      case 'end_frame': {
        if (hit.id === B.END_PORTAL_FRAME && held && held.id === I.EYE_OF_ENDER) {
          if (this.world.setBlock(hit.x, hit.y, hit.z, B.END_PORTAL_FRAME_FILLED)) {
            this.inventory.consumeSelected();
            this.sfx.click();
            this.tryActivateEndPortal(hit.x, hit.y, hit.z);
          }
          return true;
        }
        if (hit.id === B.END_PORTAL_FRAME_FILLED) this.tryActivateEndPortal(hit.x, hit.y, hit.z);
        else this.ui.toastMsg('Brug Eye of Ender på rammen (12 frames)');
        return true;
      }
      case 'end_crystal':
        this.ui.toastMsg('End-krystallen heler dragen, så længe den står');
        return true;
      case 'trapdoor': {
        const newId = hit.id === B.TRAPDOOR_CLOSED ? B.TRAPDOOR_OPEN : B.TRAPDOOR_CLOSED;
        this.world.setBlock(hit.x, hit.y, hit.z, newId);
        this.sfx.door(newId === B.TRAPDOOR_OPEN);
        return true;
      }
      case 'bed': {
        const t = this.timeOfDay;
        const isNight = t > 0.78 || t < 0.22;
        if (!isNight) { this.ui.toastMsg('Du kan kun sove om natten'); return true; }
        this.timeOfDay = 0.26;
        this.player.health = this.player.maxHealth;
        this.sfx.tone({ freq: 220, dur: 0.6, gain: 0.12, slideTo: 440 });
        this.ui.toastMsg('Du sov til morgen');
        return true;
      }
      case 'door': {
        const newId = hit.id === B.DOOR_CLOSED ? B.DOOR_OPEN : B.DOOR_CLOSED;
        this.world.setBlock(hit.x, hit.y, hit.z, newId);
        this.sfx.door(newId === B.DOOR_OPEN);
        return true;
      }
      case 'egg': {
        const rx = hit.x + Math.floor(Math.random() * 17) - 8;
        const rz = hit.z + Math.floor(Math.random() * 17) - 8;
        let ry = -1;
        for (let y = WORLD_H - 2; y > 1; y--) {
          const id = this.world.getBlock(rx, y, rz);
          if (id && BLOCKS[id].solid) { ry = y + 1; break; }
        }
        if (ry < 0 || ry >= WORLD_H - 1) return true;
        this.world.setBlock(hit.x, hit.y, hit.z, 0);
        this.world.setBlock(rx, ry, rz, B.DRAGON_EGG);
        this.sfx.tone({ freq: 300, dur: 0.5, gain: 0.15, slideTo: 900 });
        if (this.renderer) this.renderer.spawnBreakParticles(rx, ry, rz, B.DRAGON_EGG, 20);
        this.ui.toastMsg('Drage-ægget teleporterede!');
        return true;
      }
      case 'tnt': {
        const held = this.inventory ? this.inventory.selectedItem() : null;
        if (hit.id === B.TNT_LIT) return true; // allerede antændt
        if (!held || held.id !== I.FLINT_STEEL) {
          this.ui.toastMsg('Brug flint & stål for at antænde TNT');
          return true;
        }
        this.world.setBlock(hit.x, hit.y, hit.z, B.TNT_LIT);
        this.sfx.hiss();
        this.ui.toastMsg('TNT antændt — løb!');
        this.scheduleTNT(hit.x, hit.y, hit.z, true);
        return true;
      }
      case 'lever': {
        const newId = hit.id === B.LEVER_ON ? B.LEVER_OFF : B.LEVER_ON;
        this.world.setBlock(hit.x, hit.y, hit.z, newId);
        this.sfx.click();
        return true;
      }
      case 'button': {
        if (hit.id === B.BUTTON) {
          this.world.setBlock(hit.x, hit.y, hit.z, B.BUTTON_PRESSED);
          this.sfx.click();
          this.pendingTasks.push({
            time: 1.0, fn: () => {
              if (this.world.getBlock(hit.x, hit.y, hit.z) === B.BUTTON_PRESSED) {
                this.world.setBlock(hit.x, hit.y, hit.z, B.BUTTON);
              }
            },
          });
        }
        return true;
      }
      case 'note': {
        const note = ((hit.x * 13 + hit.y * 7 + hit.z * 11) % 24 + 24) % 24;
        const freq = 220 * Math.pow(2, note / 12);
        this.sfx.tone({ freq, dur: 0.35, gain: 0.12, type: 'square' });
        return true;
      }
      case 'bee_nest': {
        if (!held || held.id !== I.SHEARS) {
          this.ui.toastMsg('Brug saks for at høste honeycomb');
          return true;
        }
        this.inventory.addItem(I.HONEYCOMB, 3);
        this.slideDur(held);
        this.world.setBlock(hit.x, hit.y, hit.z, B.BEE_NEST_EMPTY);
        this.sfx.pickup();
        this.ui.toastMsg('+ 3 Honeycomb');
        this.ui.refreshHotbar();
        return true;
      }
      case 'bee_nest_empty': {
        this.ui.toastMsg('Bistadet er tomt');
        return true;
      }
      case 'obsidian': {
        if (held && held.id === I.FLINT_STEEL) { this.tryActivatePortal(hit.x, hit.y, hit.z, 'nether'); return true; }
        if (held && held.id === I.EYE_OF_ENDER) { this.tryActivatePortal(hit.x, hit.y, hit.z, 'end'); return true; }
        return false;
      }
    }
    return false;
  }

  canPlaceSugarCane(x, y, z) {
    const below = this.world.getBlock(x, y - 1, z);
    let baseY = y;
    if (below === B.SUGAR_CANE) {
      baseY = sugarCaneBaseY(this.world, x, y - 1, z);
      if (sugarCaneHeight(this.world, x, baseY, z) >= 3) return false;
    } else if (![B.GRASS, B.DIRT, B.SAND, B.PODZOL, B.COARSE_DIRT].includes(below)) return false;
    return sugarCaneHasWater(this.world, x, baseY, z);
  }

  placeBlock() {
    const hit = this.target;
    if (!hit || !this.inventory || this.targetMob) return false;
    const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
    if (py < 0 || py >= WORLD_H) return false;
    const existing = this.world.getBlock(px, py, pz);
    if (existing !== 0 && !BLOCKS[existing].liquid) return false;
    const item = this.inventory.selectedItem();
    if (!item) return false;
    if (!isPlaceableBlock(item.id)) return false;
    const def = BLOCKS[item.id];
    if (!def || !def.placeable) return false;
    if (def.solid) {
      const a = this.player.aabb();
      if (a.max[0] > px && a.min[0] < px + 1 &&
          a.max[1] > py && a.min[1] < py + 1 &&
          a.max[2] > pz && a.min[2] < pz + 1) return false;
    }
    if (item.id === B.SUGAR_CANE && !this.canPlaceSugarCane(px, py, pz)) return false;
    // Cross/wire-blokke kræver fast støtte nedenunder
    if (def.needsSupport && item.id !== B.SUGAR_CANE && !BLOCKS[this.world.getBlock(px, py - 1, pz)].solid) return false;
    // Repeatere placeres med output rettet væk fra spilleren
    let placeId = item.id;
    if (item.id === B.RAIL_X || item.id === B.RAIL_Z) {
      placeId = railPlacementId(this.world, px, py, pz, this.player.getLookDir());
    }
    if (isRepeater(item.id)) {
      const look = this.player.getLookDir();
      const dir = Math.abs(look[0]) > Math.abs(look[2])
        ? [Math.sign(look[0]) || 1, 0] : [0, Math.sign(look[2]) || 1];
      placeId = repeaterId(dir, false);
    }
    const directional = isDirectionalComponent(item.id);
    if (directional) {
      const dir = directionFromLook(this.player.getLookDir(), item.id === B.COMPARATOR);
      prepareComponent(this.world, px, py, pz, item.id, dir);
    }
    const placed = this.world.setBlock(px, py, pz, placeId);
    if (placed) {
      if (item.id === B.FURNACE) {
        this.world.furnaces.set(World.posKey(px, py, pz), createFurnaceState());
      }
      if (CONTAINER_SIZES[placeId]) {
        this.world.containers.set(World.posKey(px, py, pz), createContainer(placeId));
      }
      if (placeId === B.END_CRYSTAL) this.onEndCrystalPlaced(px, py, pz);
      this.inventory.consumeSelected();
      this.sfx.place();
      this.player.swing = 1;
      this.ui.refreshHotbar();
    } else if (directional) {
      this.world.redstoneStates.delete(World.posKey(px, py, pz));
    }
    return placed;
  }

  mobAttackCooldown() {
    const held = this.inventory ? this.inventory.selectedItem() : null;
    const def = held ? getItemDef(held.id) : null;
    return def?.tool?.kind === 'sword' ? 0.625 : 0.35;
  }

  attackMob(mob, dir) {
    if (this.player.blocking) return;
    const held = this.inventory ? this.inventory.selectedItem() : null;
    const heldDef = held ? getItemDef(held.id) : null;
    let dmg = 1;
    if (heldDef && heldDef.tool && ['sword', 'axe'].includes(heldDef.tool.kind)) dmg = heldDef.tool.damage;
    else if (heldDef && heldDef.tool) dmg = 2.5;
    if (this.player.mode !== 'creative') dmg += sharpnessBonus(held);
    const knockback = knockbackMultipliers(enchLevel(held, 'knockback'));
    const knockDir = dir && knockback.horizontal !== 1 ?
      [dir[0] * knockback.horizontal, dir[1], dir[2] * knockback.horizontal] : dir;
    const previousHitTime = mob.lastPlayerHitTime;
    mob.lastPlayerHitTime = this.elapsed;
    const applied = mob.damage(dmg, this, knockDir, 'player', knockback.vertical);
    this.player.swing = 1;
    if (applied === false) {
      mob.lastPlayerHitTime = previousHitTime;
      return;
    }
    this.useToolDurability(true);
    this.sfx.dig('stone');
  }

  // Kaldt når Ender-dragen spawner
  onDragonSpawn() {
    this.ui.toastMsg('Ender-dragen er vågnet!');
    if (this.sfx && this.sfx.mobSound) this.sfx.mobSound('death', 'dragon');
  }

  // Kaldt når to dyr parrer sig og får en baby
  onBabyBorn(baby) {
    this.sfx.pickup();
    this.sfx.mobSound('idle', baby.type);
    this.ui.toastMsg('En baby ' + baby.def.name.toLowerCase() + ' er født!');
    if (this.player.mode === 'survival') {
      this.spawnXpOrbs(baby.pos[0], baby.pos[1] + 0.5, baby.pos[2], 1 + Math.floor(Math.random() * 7));
    }
    if (this.renderer) this.renderer.spawnBreakParticles(
      baby.pos[0], baby.pos[1] + 0.8, baby.pos[2], B.REDSTONE_BLOCK, 12);
  }

  onMobDeath(mob, rng = Math.random) {
    mob.boatId = null;
    const firstDragonKill = mob.type === 'dragon' && !this.dragonDefeated;
    const playerKill = mob.lastPlayerHitTime != null && this.elapsed - mob.lastPlayerHitTime <= 5;
    const looting = playerKill && this.inventory ? enchLevel(this.inventory.selectedItem(), 'looting') : 0;
    // Ender-dragen: stor eksplosion og registrering af nederlag
    if (mob.type === 'dragon') {
      this.dragonDefeated = true;
      this.explode(mob.pos[0], mob.pos[1] + 1, mob.pos[2], 4);
      this.ui.toastMsg('Ender-dragen er besejret!');
      if (this.ui.updateBossBar) this.ui.updateBossBar(null);
    }
    if (this.renderer) {
      const tileIdx = this.atlas.tileIndex[mob.def.parts[0].tile] ?? 0;
      this.renderer.spawnTileParticles(
        mob.pos[0], mob.pos[1] + mob.def.height * 0.5, mob.pos[2], tileIdx, 22, mob.def.width * 0.6);
    }
    this.sfx.breakBlock('leaves');
    if (this.sfx.mobSound) this.sfx.mobSound('death', mob.type);
    if (this.player.mode === 'survival' && mob.def.drop) {
      const count = mobDropCount(mob.def.drop, Math.random, looting);
      if (count > 0) {
        this.inventory.addItem(mob.def.drop.id, count);
        this.sfx.pickup();
        this.ui.refreshHotbar();
        this.ui.toastMsg('+ ' + getItemDef(mob.def.drop.id).name);
      }
    }
    if (this.player.mode === 'survival') {
      for (const drop of [mob.def.drop2, mob.def.drop3]) {
        const chance = drop && drop.chance != null ? Math.min(1, drop.chance + looting * 0.01) : null;
        if (!drop || (chance != null && Math.random() >= chance)) continue;
        const count = mobDropCount(drop, Math.random);
        if (count <= 0) continue;
        this.inventory.addItem(drop.id, count);
        this.ui.toastMsg('+ ' + getItemDef(drop.id).name);
      }
    }
    if (this.player.mode === 'survival' && playerKill) {
      const equipment = rollMobEquipmentDrop(mob, rng, looting);
      if (equipment) {
        this.inventory.addItem(equipment.id, 1, false, equipment.dur, equipment);
        this.ui.refreshHotbar();
        this.ui.toastMsg('+ ' + getItemDef(equipment.id).name);
      }
    }
    // Sjældent zombie-drop gør carrot/potato-farms mulige i en frisk survival-verden.
    if (this.player.mode === 'survival' && mob.type === 'zombie') {
      const cropDrop = zombieCropDrop(Math.random, looting);
      if (cropDrop) {
        this.inventory.addItem(cropDrop, 1);
        this.ui.toastMsg('+ ' + getItemDef(cropDrop).name);
      }
    }
    // Lille slime dropper slimeball
    if (this.player.mode === 'survival' && mob.type === 'slime' && mob.scale <= 0.4) {
      const count = mobDropCount({ count: 1 }, Math.random, looting);
      this.inventory.addItem(I.SLIMEBALL, count);
      this.ui.toastMsg('+ Slimeball');
    }
    if (this.player.mode === 'survival' && playerKill && !mob.isBaby && mob.type !== 'bat') {
      const xp = (firstDragonKill ? 12000 : mobExperience(mob.type)) + mobEquipmentXp(mob, rng);
      if (xp > 0) this.spawnXpOrbs(mob.pos[0], mob.pos[1] + 0.5, mob.pos[2], xp);
    }
  }

  updateTargeting(dt) {
    const eye = this.player.getEye();
    const dir = this.player.getLookDir();
    const hit = this.world.raycast(eye, dir, 5.5);
    this.target = hit;
    const mobHit = this.mobs ? this.mobs.raycastMobs(eye, dir, 5.5) : null;
    const boatHit = raycastBoats(this.boats ? this.boats.filter(boat => boat !== this.ridingBoat) : [], eye, dir, 5.5);
    const cartHit = raycastMinecarts(this.minecarts ? this.minecarts.filter(cart => cart !== this.ridingMinecart) : [], eye, dir, 5.5);
    this.targetMob = (mobHit && (!hit || mobHit.t < hit.t) && (!boatHit || mobHit.t < boatHit.t) && (!cartHit || mobHit.t < cartHit.t)) ? mobHit.mob : null;
    this.targetBoat = (boatHit && (!hit || boatHit.t < hit.t) && (!mobHit || boatHit.t < mobHit.t) && (!cartHit || boatHit.t < cartHit.t)) ? boatHit.boat : null;
    this.targetMinecart = (cartHit && (!hit || cartHit.t < hit.t) && (!mobHit || cartHit.t < mobHit.t) && (!boatHit || cartHit.t < boatHit.t)) ? cartHit.cart : null;

    if (this.mouseRight && this.elapsed - this.lastPlaceTime > 0.22) {
      this.lastPlaceTime = this.elapsed;
      this.onRightClick();
    }

    if (this.mouseLeft && this.state === 'playing') {
      if (this.targetMinecart) {
        if (this.elapsed - this.lastMinecartAttack > 0.35) {
          this.lastMinecartAttack = this.elapsed;
          this.attackMinecart(this.targetMinecart);
        }
        this.ui.breakbar(false, 0);
        this.breakProgress = 0;
        this.breakTargetKey = null;
        return;
      }
      if (this.targetBoat) {
        if (this.elapsed - this.lastBoatAttack > 0.35) {
          this.lastBoatAttack = this.elapsed;
          this.attackBoat(this.targetBoat);
        }
        this.ui.breakbar(false, 0);
        this.breakProgress = 0;
        this.breakTargetKey = null;
        return;
      }
      if (this.targetMob) {
        if (this.elapsed - this.lastMobAttack > this.mobAttackCooldown()) {
          this.lastMobAttack = this.elapsed;
          this.attackMob(this.targetMob, dir);
        }
        this.ui.breakbar(false, 0);
        this.breakProgress = 0;
        this.breakTargetKey = null;
        return;
      }
      if (hit) {
        const key = hit.x + ',' + hit.y + ',' + hit.z;
        if (key !== this.breakTargetKey) { this.breakTargetKey = key; this.breakProgress = 0; }
        const def = BLOCKS[hit.id];
        if (this.player.mode === 'creative') {
          if (this.elapsed - this.lastBreakTime > 0.18) {
            this.lastBreakTime = this.elapsed;
            this.breakBlock(hit);
          }
          this.ui.breakbar(false, 0);
        } else if (def.hardness !== Infinity) {
          const info = this.breakInfo(def);
          this.breakProgress += dt / info.time;
          this.sfx.dig(materialOf(hit.id, BLOCKS));
          if (this.renderer && Math.random() < dt * 10) {
            this.renderer.spawnBreakParticles(hit.x, hit.y, hit.z, hit.id, 2);
          }
          if (this.breakProgress >= 1) {
            this.breakBlock(hit);
            this.breakProgress = 0;
            this.breakTargetKey = null;
          }
          this.ui.breakbar(true, this.breakProgress);
        } else {
          this.ui.breakbar(false, 0);
        }
      } else {
        this.breakProgress = 0;
        this.breakTargetKey = null;
        this.ui.breakbar(false, 0);
      }
    } else {
      this.breakProgress = 0;
      this.breakTargetKey = null;
      this.ui.breakbar(false, 0);
    }
  }

  // ---- Crafting ----
  openCrafting() {
    if (this.state !== 'playing') return;
    this.state = 'crafting';
    this.keys = {};
    this.mouseLeft = false;
    this.mouseRight = false;
    this.exitPointerLockForOverlay();
    this.updateCraftResults();
    this.ui.openCrafting();
  }

  closeCrafting() {
    if (this.state !== 'crafting') return;
    const gridOk = this.returnCraftGrid(this.craft.grid);
    const cursorOk = this.returnCursorStack();
    this.updateCraftResults();
    if (!gridOk || !cursorOk) {
      this.ui.buildCrafting(); this.ui.refreshHotbar(); this.ui.updateCursorEl();
      return;
    }
    this.ui.closeCrafting();
    this.ui.showHud(true);
    this.resumeFromOverlay();
  }

  returnCraftGrid(grid) {
    let ok = true;
    for (let i = 0; i < grid.length; i++) {
      const s = grid[i];
      if (!s) continue;
      if (s.count === Infinity && this.inventory.mode === 'creative') { grid[i] = null; continue; }
      const rest = this.inventory.addItem(s.id, s.count === Infinity ? 1 : s.count, true, s.dur ?? null, s);
      if (rest > 0) { s.count = rest; ok = false; }
      else grid[i] = null;
    }
    if (!ok) this.ui.toastMsg('Inventory fuld — resten bliver i gitteret');
    return ok;
  }

  // Returnér cursor-stakken transaktionelt. Return false betyder at overlayet
  // skal forblive åbent; en eventuel rest bliver på cursoren, ikke slettet.
  returnCursorStack() {
    const cur = this.ui.cursorStack;
    if (!cur) return true;
    if (cur.count === Infinity && this.inventory.mode === 'creative') {
      this.ui.cursorStack = null;
      if (this.ui.updateCursorEl) this.ui.updateCursorEl();
      return true;
    }
    const rest = this.inventory.addItem(cur.id, cur.count === Infinity ? 1 : cur.count, true, cur.dur ?? null, cur);
    if (rest > 0) {
      cur.count = rest;
      this.ui.toastMsg('Inventory fuld — frigør plads til cursor-item');
      if (this.ui.updateCursorEl) this.ui.updateCursorEl();
      return false;
    }
    this.ui.cursorStack = null;
    if (this.ui.updateCursorEl) this.ui.updateCursorEl();
    return true;
  }

  // ---- Vejr (regn/sne) ----
  tickWeather(dt) {
    const w = this.weather;
    // Ingen vejr i Nether/End
    const canWeather = this.world && this.dim === 'overworld';
    if (canWeather) {
      w.timer -= dt;
      if (w.timer <= 0) {
        if (w.mode === 'clear') {
          const biome = this.world.gen.biomeAt(Math.floor(this.player.pos[0]), Math.floor(this.player.pos[2]));
          w.mode = biome === 'snow' || biome === 'snowy_taiga' ? 'snow' : 'rain';
          w.timer = 45 + Math.random() * 75;
          this.ui.toastMsg(w.mode === 'snow' ? 'Det sneer...' : 'Det regner...');
        } else {
          w.mode = 'clear';
          w.timer = 120 + Math.random() * 180;
          this.ui.toastMsg('Vejret klarer op');
        }
      }
      // Torden under regn
      if (w.mode === 'rain' && w.intensity > 0.6) {
        w.thunderTimer -= dt;
        if (w.thunderTimer <= 0) {
          w.thunderTimer = 15 + Math.random() * 25;
          if (Math.random() < 0.5) this.sfx.thunder();
        }
      }
    }
    const target = (canWeather && w.mode !== 'clear') ? 1 : 0;
    w.intensity += (target - w.intensity) * Math.min(1, dt * 0.6);
    this.drawWeather(dt);
  }

  drawWeather(dt) {
    const cv = document.getElementById('weather');
    if (!cv) return;
    const intensity = this.weather.intensity;
    if (intensity < 0.02) {
      if (this._weatherDrawn) {
        cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
        this._weatherDrawn = false;
        this.canvas.style.filter = '';
      }
      cv.style.display = 'none';
      return;
    }
    cv.style.display = 'block';
    const W = window.innerWidth, H = window.innerHeight;
    if (cv.width !== W || cv.height !== H) {
      cv.width = W; cv.height = H;
      this.weatherDrops = null;
    }
    if (!this.weatherDrops) {
      this.weatherDrops = [];
      for (let i = 0; i < 260; i++) {
        this.weatherDrops.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() });
      }
    }
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const snow = this.weather.mode === 'snow';
    if (snow) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * intensity) + ')';
      for (const d of this.weatherDrops) {
        d.y += dt * 0.06 * d.s;
        d.x += Math.sin((d.y * 30) + d.s * 10) * dt * 0.03;
        if (d.y > 1) { d.y = 0; d.x = Math.random(); }
        if (d.x > 1) d.x -= 1; else if (d.x < 0) d.x += 1;
        ctx.beginPath();
        ctx.arc(d.x * W, d.y * H, 1.6 * d.s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = 'rgba(174,194,214,' + (0.45 * intensity) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of this.weatherDrops) {
        d.y += dt * 1.7 * d.s;
        d.x += dt * 0.16 * d.s;
        if (d.y > 1) { d.y = 0; d.x = Math.random(); }
        if (d.x > 1) d.x -= 1;
        ctx.moveTo(d.x * W, d.y * H);
        ctx.lineTo((d.x - 0.005) * W, (d.y - 0.04 * d.s) * H);
      }
      ctx.stroke();
    }
    this._weatherDrawn = true;
    // Dæmp lyset under regn/sne
    this.canvas.style.filter = 'brightness(' + (1 - 0.28 * intensity).toFixed(3) + ')';
  }

  // ---- Ovn ----
  openFurnace(hit) {
    if (this.state !== 'playing') return;
    this.state = 'furnace';
    this.furnaceOpen = World.posKey(hit.x, hit.y, hit.z);
    this.keys = {};
    this.mouseLeft = false;
    this.mouseRight = false;
    this.exitPointerLockForOverlay();
    this.ui.openFurnace();
  }

  closeFurnace() {
    if (this.state !== 'furnace') return;
    if (!this.returnCursorStack()) return;
    this.furnaceOpen = null;
    this.ui.closeFurnace();
    this.ui.showHud(true);
    this.resumeFromOverlay();
  }

  openChest(hit) { this.openContainerUI(hit, 'chest'); }

  openContainerUI(hit, kind) {
    if (this.state !== 'playing') return;
    const key = World.posKey(hit.x, hit.y, hit.z);
    const container = this.world.containers.get(key);
    if (!container || container.kind !== kind) {
      this.ui.toastMsg('Containeren mangler eller passer ikke til blokken');
      return;
    }
    this.state = kind; // 'chest' | 'crafter' | 'hopper' | 'brewing' | 'enchanting' | 'anvil' | 'smithing'
    this.chestOpen = key;
    this.keys = {};
    this.mouseLeft = false;
    this.mouseRight = false;
    this.exitPointerLockForOverlay();
    if (kind === 'crafter') this.ui.openCrafter();
    else if (kind === 'hopper') this.ui.openHopper();
    else if (kind === 'brewing') this.ui.openBrewing();
    else if (kind === 'enchanting') this.ui.openEnchanting();
    else if (kind === 'anvil') this.ui.openAnvil();
    else if (kind === 'smithing') this.ui.openSmithing();
    else this.ui.openChest();
  }

  chestState() {
    return this.chestOpen ? this.world.containers.get(this.chestOpen) : null;
  }

  closeChest() { this.closeContainerUI(); }

  closeContainerUI() {
    const st = this.state;
    if (!['chest', 'crafter', 'hopper', 'brewing', 'enchanting', 'anvil', 'smithing'].includes(st)) return;
    if (!this.returnCursorStack()) return;
    this.chestOpen = null;
    if (st === 'crafter') this.ui.closeCrafter();
    else if (st === 'hopper') this.ui.closeHopper();
    else if (st === 'brewing') this.ui.closeBrewing();
    else if (st === 'enchanting') this.ui.closeEnchanting();
    else if (st === 'anvil') this.ui.closeAnvil();
    else if (st === 'smithing') this.ui.closeSmithing();
    else this.ui.closeChest();
    this.ui.showHud(true);
    this.resumeFromOverlay();
  }

  furnaceState() {
    return this.furnaceOpen ? this.world.furnaces.get(this.furnaceOpen) : null;
  }

  furnaceSlotClick(which) {
    const st = this.furnaceState();
    if (!st) return;
    const cur = this.ui.cursorStack;
    const slot = st[which];
    if (which === 'output') {
      // Output: kun tag imod
      if (!slot) return;
      const canMerge = cur && cur.id === slot.id && cur.count !== Infinity &&
        cur.count + slot.count <= (getItemDef(slot.id).stack || 64);
      if (cur && !canMerge) return;
      const taken = takeFurnaceOutput(st, slot.count, true);
      if (!taken) return;
      if (!cur) this.ui.cursorStack = taken.stack;
      else cur.count += taken.stack.count;
      this.spawnFurnaceXp(this.furnaceOpen, taken.xp);
    } else {
      if (!cur && !slot) return;
      if (cur && !slot) {
        const ok = which === 'input' ? isSmeltable(cur.id) : isFuel(cur.id);
        if (!ok) {
          this.ui.toastMsg(which === 'input' ? 'Det kan ikke smeltes' : 'Det kan ikke brænde');
          return;
        }
      }
      if (!cur) { this.ui.cursorStack = slot; st[which] = null; }
      else if (!slot) { st[which] = cur; this.ui.cursorStack = null; }
      else if (slot.id === cur.id && slot.count !== Infinity && cur.count !== Infinity) {
        const maxStack = getItemDef(cur.id).stack || 64;
        const total = slot.count + cur.count;
        if (total <= maxStack) { slot.count = total; this.ui.cursorStack = null; }
        else { slot.count = maxStack; cur.count = total - maxStack; }
      } else { st[which] = cur; this.ui.cursorStack = slot; }
    }
    this.sfx.click();
    this.ui.buildFurnace();
    this.ui.refreshHotbar();
    this.ui.updateCursorEl();
  }

  brewingState() {
    const st = this.chestState();
    return st && st.kind === 'brewing' ? st : null;
  }

  brewingSlotClick(index) {
    const st = this.brewingState();
    if (!st) return;
    const cur = this.ui.cursorStack;
    const slot = st.slots[index];
    if (!cur && !slot) return;
    if (cur) {
      const ok = index === BREWING_SLOTS.INGREDIENT ? isBrewingIngredient(cur.id)
        : index === BREWING_SLOTS.FUEL ? isBrewingFuel(cur.id) : isBrewingBottle(cur.id);
      if (!ok) {
        this.ui.toastMsg(index === BREWING_SLOTS.INGREDIENT ? 'Det er ikke en brewing-ingredient'
          : index === BREWING_SLOTS.FUEL ? 'Kun blaze powder kan bruges som fuel' : 'Brug vand- eller awkward-flasker');
        return;
      }
    }
    if (!cur) { this.ui.cursorStack = slot; st.slots[index] = null; }
    else if (!slot) { st.slots[index] = cur; this.ui.cursorStack = null; }
    else if (slot.id === cur.id && slot.count !== Infinity && cur.count !== Infinity) {
      const maxStack = getItemDef(cur.id).stack || 64;
      const total = slot.count + cur.count;
      if (total <= maxStack) { slot.count = total; this.ui.cursorStack = null; }
      else { slot.count = maxStack; cur.count = total - maxStack; }
    } else { st.slots[index] = cur; this.ui.cursorStack = slot; }
    this.sfx.click();
    this.ui.buildBrewing();
    this.ui.refreshHotbar();
    this.ui.updateCursorEl();
  }

  enchantingState() {
    const st = this.chestState();
    return st && st.kind === 'enchanting' ? st : null;
  }

  enchantingSlotClick(index) {
    const st = this.enchantingState();
    if (!st || index < 0 || index > 1) return;
    const cur = this.ui.cursorStack;
    if (cur && index === 0 && !getEnchantOffers(cur, 0).length) {
      this.ui.toastMsg('Dette item kan ikke fortrylles');
      return;
    }
    if (cur && index === 1 && cur.id !== I.LAPIS_LAZULI) {
      this.ui.toastMsg('Kun lapis lazuli kan bruges');
      return;
    }
    this.ui.slotClick(st.slots, index, () => this.ui.buildEnchanting());
    this.ui.refreshHotbar();
  }

  enchantingOffers() {
    const st = this.enchantingState();
    if (!st || !this.chestOpen) return { books: 0, offers: [] };
    const [x, y, z] = this.chestOpen.split(',').map(Number);
    const books = countBookshelves(this.world, x, y, z);
    return { books, offers: getEnchantOffers(st.slots[0], books) };
  }

  applyEnchantOption(index) {
    const st = this.enchantingState();
    const { offers } = this.enchantingOffers();
    const offer = offers[index];
    const input = st && st.slots[0], lapis = st && st.slots[1];
    if (!st || !input || !offer) { this.ui.toastMsg('Læg et kompatibelt item i bordet'); return false; }
    if (this.ui.cursorStack) { this.ui.toastMsg('Læg cursor-itemet før du fortryller'); return false; }
    const survival = this.player.mode === 'survival';
    if (survival && this.player.xpLevel < offer.costLevels) {
      this.ui.toastMsg('Du har ikke nok levels'); return false;
    }
    if (survival && (!lapis || lapis.id !== I.LAPIS_LAZULI || lapis.count < offer.lapis)) {
      this.ui.toastMsg('Du har ikke nok lapis lazuli'); return false;
    }
    const result = withEnchantment(cloneStack(input), offer.ench, offer.level);
    result.id = input.id === I.BOOK ? I.ENCHANTED_BOOK : input.id;
    result.count = 1;
    if (survival && !this.player.spendLevels(offer.costLevels)) return false;
    if (survival) {
      lapis.count -= offer.lapis;
      if (lapis.count <= 0) st.slots[1] = null;
    }
    input.count--;
    if (input.count <= 0) st.slots[0] = null;
    this.ui.cursorStack = result;
    this.sfx.pickup();
    if (this.ui.refreshXp) this.ui.refreshXp();
    this.ui.refreshHotbar();
    this.ui.buildEnchanting();
    this.ui.updateCursorEl();
    return true;
  }

  anvilState() {
    const st = this.chestState();
    return st && st.kind === 'anvil' ? st : null;
  }

  currentAnvilQuote() {
    const st = this.anvilState();
    return st ? anvilQuote(st.slots[0], st.slots[1]) : { valid: false, reason: 'Åbn en ambolt', cost: 0, result: null };
  }

  anvilSlotClick(index) {
    const st = this.anvilState();
    if (!st) return;
    if (index === 2) { this.takeAnvilResult(); return; }
    if (index !== 0 && index !== 1) return;
    this.ui.slotClick(st.slots, index, () => this.ui.buildAnvil());
    this.ui.refreshHotbar();
  }

  takeAnvilResult() {
    const st = this.anvilState(), quote = this.currentAnvilQuote();
    if (!st || !quote.valid) { this.ui.toastMsg(quote.reason || 'Ingen gyldig anvil-operation'); return false; }
    if (this.ui.cursorStack) { this.ui.toastMsg('Læg cursor-itemet før du tager resultatet'); return false; }
    const survival = this.player.mode === 'survival';
    if (survival && this.player.xpLevel < quote.cost) { this.ui.toastMsg('Du har ikke nok levels'); return false; }
    if (survival && !this.player.spendLevels(quote.cost)) return false;
    st.slots[0] = null;
    if (quote.kind === 'repair') {
      st.slots[1].count -= quote.units;
      if (st.slots[1].count <= 0) st.slots[1] = null;
    } else st.slots[1] = null;
    st.slots[2] = null;
    this.ui.cursorStack = cloneStack(quote.result);
    this.ui.cursorStack.count = 1;
    this.sfx.pickup();
    if (this.ui.refreshXp) this.ui.refreshXp();
    this.ui.refreshHotbar();
    this.ui.buildAnvil();
    this.ui.updateCursorEl();
    return true;
  }

  smithingState() {
    const st = this.chestState();
    return st && st.kind === 'smithing' ? st : null;
  }

  currentSmithingQuote() {
    const st = this.smithingState();
    return st ? smithingQuote(st.slots[SMITHING_SLOTS.TEMPLATE], st.slots[SMITHING_SLOTS.BASE], st.slots[SMITHING_SLOTS.ADDITION])
      : { valid: false, cost: 0, result: null, reason: 'Åbn et smithing table' };
  }

  smithingSlotClick(index) {
    const st = this.smithingState();
    if (!st) return;
    if (index === SMITHING_SLOTS.OUTPUT) { this.takeSmithingResult(); return; }
    if (![SMITHING_SLOTS.TEMPLATE, SMITHING_SLOTS.BASE, SMITHING_SLOTS.ADDITION].includes(index)) return;
    const cur = this.ui.cursorStack;
    if (cur) {
      const valid = index === SMITHING_SLOTS.TEMPLATE ? cur.id === I.NETHERITE_UPGRADE
        : index === SMITHING_SLOTS.BASE ? !!smithingUpgradeId(cur.id) : cur.id === I.NETHERITE_INGOT;
      if (!valid) {
        this.ui.toastMsg(index === SMITHING_SLOTS.TEMPLATE ? 'Kun Netherite Upgrade-skabeloner passer her'
          : index === SMITHING_SLOTS.BASE ? 'Kun diamond-gear kan opgraderes' : 'Kun netherite-barrer passer her');
        return;
      }
    }
    this.ui.slotClick(st.slots, index, () => this.ui.buildSmithing());
    this.ui.refreshHotbar();
  }

  takeSmithingResult() {
    const st = this.smithingState(), quote = this.currentSmithingQuote();
    if (!st || !quote.valid) { this.ui.toastMsg(quote.reason || 'Ingen gyldig smithing-operation'); return false; }
    if (this.ui.cursorStack) { this.ui.toastMsg('Læg cursor-itemet før du tager resultatet'); return false; }
    for (const index of [SMITHING_SLOTS.TEMPLATE, SMITHING_SLOTS.BASE, SMITHING_SLOTS.ADDITION]) {
      const slot = st.slots[index];
      slot.count--;
      if (slot.count <= 0) st.slots[index] = null;
    }
    st.slots[SMITHING_SLOTS.OUTPUT] = null;
    this.ui.cursorStack = cloneStack(quote.result);
    this.ui.cursorStack.count = 1;
    this.sfx.pickup();
    this.ui.refreshHotbar();
    this.ui.buildSmithing();
    this.ui.updateCursorEl();
    return true;
  }

  tickBrews(dt) {
    if (!this.world || !this.player) return;
    const px = this.player.pos[0], pz = this.player.pos[2];
    for (const [key, st] of this.world.containers) {
      if (st.kind !== 'brewing') continue;
      const [x, , z] = key.split(',').map(Number);
      if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
      const r = tickBrewing(st, dt);
      if (r.completed) {
        this.sfx.tone({ freq: 420, dur: 0.35, gain: 0.10, slideTo: 780 });
        if (this.chestOpen === key && this.state === 'brewing') this.ui.buildBrewing();
      }
    }
    if (this.state === 'brewing' && this.chestOpen) {
      this.brewingUiTimer = (this.brewingUiTimer || 0) + dt;
      if (this.brewingUiTimer > 0.25) {
        this.brewingUiTimer = 0;
        this.ui.buildBrewing();
      }
    }
  }

  // Tik alle ovne nær spilleren (køring, brændsel, smelting)
  applyPistonEvents() {
    if (!this.world || !this.world.pistonEvents || !this.world.pistonEvents.length) return;
    const events = this.world.pistonEvents.splice(0);
    const moveEntity = (entity, e) => {
      if (!entity || !entity.pos || entity.dead) return;
      const a = typeof entity.aabb === 'function' ? entity.aabb() : {
        min: [entity.pos[0] - 0.3, entity.pos[1], entity.pos[2] - 0.3],
        max: [entity.pos[0] + 0.3, entity.pos[1] + 1.8, entity.pos[2] + 0.3],
      };
      const [x, y, z] = e.from;
      const eps = 0.001; // fødder præcist ovenpå blokken skal også flyttes
      if (a.max[0] <= x || a.min[0] >= x + 1 || a.max[1] <= y + eps || a.min[1] >= y + 1 + eps ||
          a.max[2] <= z || a.min[2] >= z + 1) return;
      entity.pos[0] += e.dir[0]; entity.pos[1] += e.dir[1]; entity.pos[2] += e.dir[2];
      if (entity.vel) { entity.vel[0] = 0; entity.vel[1] = 0; entity.vel[2] = 0; }
    };
    for (const e of events) {
      moveEntity(this.player, e);
      if (this.mobs) for (const mob of this.mobs.mobs) moveEntity(mob, e);
    }
  }

  scheduleTNT(x, y, z, playerCredit = false) {
    const world = this.world;
    this.pendingTasks.push({
      time: 4.0,
      fn: () => {
        if (this.world === world && world.getBlock(x, y, z) === B.TNT_LIT) {
          this.explode(x, y, z, 4, 'explosion', playerCredit);
        }
      },
    });
  }

  applyRedstoneEvents() {
    if (!this.world || !this.world.redstoneEvents || !this.world.redstoneEvents.length) return;
    const events = this.world.redstoneEvents.splice(0);
    for (const e of events) {
      if (e.type === 'door') this.sfx.door(e.open);
      else if (e.type === 'tnt' && this.world.getBlock(e.x, e.y, e.z) === B.TNT_LIT) {
        this.sfx.hiss();
        this.scheduleTNT(e.x, e.y, e.z, false);
      }
    }
  }

  tickFurnaces(dt) {
    if (!this.world || !this.world.furnaces.size) return;
    const px = this.player.pos[0], pz = this.player.pos[2];
    for (const [key, st] of this.world.furnaces) {
      const parts = key.split(',');
      const x = +parts[0], y = +parts[1], z = +parts[2];
      if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
      const r = tickFurnace(st, dt);
      if (r.litChanged) {
        const cur = this.world.getBlock(x, y, z);
        if (cur === B.FURNACE || cur === B.FURNACE_LIT) {
          this.world.setBlock(x, y, z, r.lit ? B.FURNACE_LIT : B.FURNACE);
          if (r.lit) this.sfx.furnace();
        }
      }
      if (r.finished && this.furnaceOpen === key && this.state === 'furnace') this.ui.buildFurnace();
    }
    // Opdatér åben ovn-UI periodisk (fremskridt/flaske)
    if (this.state === 'furnace' && this.furnaceOpen) {
      this.furnaceUiTimer += dt;
      if (this.furnaceUiTimer > 0.25) {
        this.furnaceUiTimer = 0;
        this.ui.buildFurnace();
      }
    }
  }

  // Kun stacks med samme item-metadata må lægges sammen. Det forhindrer
  // bl.a. at en fortryllet/brugt tool arver en almindelig staks metadata.
  canMergeStacks(a, b) {
    if (!a || !b || a.id !== b.id) return false;
    // Enchantede items er altid individuelle, også når deres metadata er ens.
    if (a.ench || b.ench) return false;
    if ((a.dur ?? null) !== (b.dur ?? null)) return false;
    if ((a.priorWork ?? 0) !== (b.priorWork ?? 0)) return false;
    return true;
  }

  // Indsæt stack i slots [from, to); returnerer rest (0 = alt passede)
  insertIntoSlots(slots, stack, from, to) {
    let remaining = stack.count;
    const maxStack = getItemDef(stack.id).stack || 64;
    for (let i = from; i < to && remaining > 0; i++) {
      const s = slots[i];
      if (s && s.count < maxStack && this.canMergeStacks(s, stack)) {
        const add = Math.min(maxStack - s.count, remaining);
        s.count += add; remaining -= add;
      }
    }
    for (let i = from; i < to && remaining > 0; i++) {
      if (!slots[i]) {
        const add = Math.min(maxStack, remaining);
        const inserted = cloneStack(stack);
        inserted.count = add;
        slots[i] = inserted;
        remaining -= add;
      }
    }
    return remaining;
  }

  // Hoppere: træk 1 item fra blokken ovenover, skub 1 item ned i blokken under (pr. 0,4 s)
  tickHoppers(dt) {
    if (!this.world || !this.world.containers.size) return;
    this.hopperTimer = (this.hopperTimer || 0) + dt;
    if (this.hopperTimer < 0.4) return;
    this.hopperTimer = 0;
    const w = this.world;
    for (const [key, c] of w.containers) {
      if (c.kind !== 'hopper') continue;
      const [x, y, z] = key.split(',').map(Number);
      const aboveKey = World.posKey(x, y + 1, z);
      const above = w.containers.get(aboveKey);
      const belowKey = World.posKey(x, y - 1, z);
      const below = w.containers.get(belowKey);
      const aboveFurnace = w.furnaces.get(aboveKey);

      // 1) Træk fra ovenover. Brewing blokerer kun denne side, ikke et gyldigt
      // push nedad. Kilden forbruges først når hele item-et er indsat.
      let pulled = null, pullContainer = null, pullIndex = -1, pullFurnace = false;
      if (above && !['brewing', 'enchanting', 'anvil', 'smithing'].includes(above.kind)) {
        const order = above.kind === 'crafter' ? [9, 0, 1, 2, 3, 4, 5, 6, 7, 8] : above.slots.map((_, i) => i);
        for (const i of order) {
          const s = above.slots[i];
          if (s && s.count > 0) {
            pulled = cloneStack(s); pulled.count = 1;
            pullContainer = above; pullIndex = i;
            break;
          }
        }
      } else if (!above && aboveFurnace && aboveFurnace.output && aboveFurnace.output.count > 0) {
        const s = aboveFurnace.output;
        pulled = cloneStack(s); pulled.count = 1;
        pullFurnace = true;
      }
      if (pulled && this.insertIntoSlots(c.slots, pulled, 0, c.slots.length) === 0) {
        if (pullFurnace) {
          takeFurnaceOutput(aboveFurnace, 1, false);
        } else {
          const s = pullContainer.slots[pullIndex];
          s.count--;
          if (s.count <= 0) pullContainer.slots[pullIndex] = null;
        }
      }

      // 2) Skub ét item nedad. En brewing stand under hopperen stopper kun
      // pushet; træk fra en almindelig container ovenover virker stadig.
      if (!below || !['brewing', 'enchanting', 'anvil', 'smithing'].includes(below.kind)) {
        const belowId = w.getBlock(x, y - 1, z);
        const belowFurnace = w.furnaces.get(belowKey);
        for (let i = 0; i < c.slots.length; i++) {
          const s = c.slots[i];
          if (!s || s.count <= 0) continue;
          let moved = false;
          if (below) {
            const to = below.kind === 'crafter' ? 9 : below.slots.length;
            const transfer = cloneStack(s); transfer.count = 1;
            moved = this.insertIntoSlots(below.slots, transfer, 0, to) === 0;
          } else if (belowFurnace && (belowId === B.FURNACE || belowId === B.FURNACE_LIT)) {
            const maxStack = getItemDef(s.id).stack || 64;
            const transfer = cloneStack(s); transfer.count = 1;
            const canInsert = (current) => !current ||
              (current.id === s.id && current.count < maxStack && this.canMergeStacks(current, transfer));
            if (isSmeltable(s.id) && canInsert(belowFurnace.input)) {
              if (!belowFurnace.input) belowFurnace.input = transfer;
              else belowFurnace.input.count++;
              moved = true;
            } else if (isFuel(s.id) && canInsert(belowFurnace.fuel)) {
              if (!belowFurnace.fuel) belowFurnace.fuel = transfer;
              else belowFurnace.fuel.count++;
              moved = true;
            }
          }
          if (moved) {
            s.count--;
            if (s.count <= 0) c.slots[i] = null;
            break;
          }
        }
      }
      if (this.chestOpen === key && this.state === 'hopper') this.ui.buildHopper();
      if (this.chestOpen === aboveKey && this.state === 'crafter') this.ui.buildCrafter();
      if (this.chestOpen === belowKey && this.state === 'crafter') this.ui.buildCrafter();
    }
  }

  // Affyr et projektil ('arrow' | 'fireball' | 'splash_potion') fra from mod to
  spawnProjectile(kind, from, to, fromPlayer, data = {}) {
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const speed = kind === 'splash_potion' ? 14 : (kind === 'fireball' ? 8 : (kind === 'small_fireball' ? 12 : 22));
    this.projectiles.push({
      kind, fromPlayer,
      pos: [from[0], from[1], from[2]],
      vel: [dx / len * speed, dy / len * speed, dz / len * speed],
      life: 5,
      damage: kind === 'arrow' ? 5 : (kind === 'small_fireball' ? 4 : (kind === 'fireball' ? 6 : 0)),
      ...data,
    });
  }

  splashPotionImpact(p, directEntity = null) {
    if (!p.potion) return 0;
    let affected = 0;
    const apply = (entity, player) => {
      const direct = directEntity === entity;
      const distance = direct ? 0 : distanceToAABB(p.pos, entity.aabb());
      const effect = scaledSplashEffect(p.potion, distance, direct);
      if (!effect) return;
      const undead = !player && isUndeadMob(entity.type);
      if (undead && (effect.effect === 'poison' || effect.effect === 'regeneration')) return;
      if (effect.instantHeal) {
        if (player) entity.health = Math.min(entity.maxHealth, entity.health + effect.instantHeal);
        else if (undead) {
          if (p.fromPlayer) entity.lastPlayerHitTime = this.elapsed;
          entity.damage(effect.instantHeal, this, [0, 0, 0], 'splash_potion');
        } else entity.health = Math.min(entity.def.health * entity.scale, entity.health + effect.instantHeal);
      } else entity.applyEffect(effect.effect, effect.duration, effect.amplifier);
      affected++;
    };
    apply(this.player, true);
    if (this.mobs) for (const mob of this.mobs.mobs) {
      if (!mob.dead) apply(mob, false);
    }
    this.sfx.splash();
    if (this.renderer) this.renderer.spawnBreakParticles(p.pos[0], p.pos[1], p.pos[2], B.GLASS, 16);
    if (this.ui.refreshHearts) this.ui.refreshHearts();
    if (this.ui.refreshEffects) this.ui.refreshEffects();
    return affected;
  }

  updateProjectiles(dt) {
    if (!this.projectiles || !this.projectiles.length || !this.world) return;
    const w = this.world;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) { this.projectiles.splice(i, 1); continue; }
      if (p.kind === 'arrow') p.vel[1] -= 9 * dt; // tyngdekraft på pile
      else if (p.kind === 'splash_potion') {
        const drag = Math.pow(0.99, dt * 20);
        p.vel[0] *= drag; p.vel[2] *= drag;
        p.vel[1] = p.vel[1] * drag - 18 * dt;
      }
      const steps = Math.max(1, Math.ceil(Math.hypot(p.vel[0], p.vel[1], p.vel[2]) * dt / 0.25));
      let removed = false;
      for (let s = 0; s < steps && !removed; s++) {
        p.pos[0] += p.vel[0] * dt / steps;
        p.pos[1] += p.vel[1] * dt / steps;
        p.pos[2] += p.vel[2] * dt / steps;
        const bx = Math.floor(p.pos[0]), by = Math.floor(p.pos[1]), bz = Math.floor(p.pos[2]);
        const bid = w.getBlock(bx, by, bz);
        if (bid && BLOCKS[bid].solid) {
          if (p.kind === 'splash_potion') this.splashPotionImpact(p);
          else if (p.kind === 'fireball') this.explode(bx, by, bz, 2, 'fireball', p.fromPlayer);
          else if (this.renderer) this.renderer.spawnBreakParticles(p.pos[0], p.pos[1], p.pos[2], p.kind === 'small_fireball' ? B.GLOWSTONE : B.STONE, 4);
          this.projectiles.splice(i, 1); removed = true; break;
        }
        if (p.fromPlayer) {
          if (this.mobs) for (const m of this.mobs.mobs) {
            if (m.dead) continue;
            const a = m.aabb();
            const margin = p.kind === 'splash_potion' ? 0.3 : 0;
            if (p.pos[0] > a.min[0] - margin && p.pos[0] < a.max[0] + margin &&
                p.pos[1] > a.min[1] - margin && p.pos[1] < a.max[1] + margin &&
                p.pos[2] > a.min[2] - margin && p.pos[2] < a.max[2] + margin) {
              if (p.kind === 'splash_potion') {
                this.splashPotionImpact(p, m);
                this.projectiles.splice(i, 1); removed = true; break;
              }
              m.lastPlayerHitTime = this.elapsed;
              m.damage(p.damage, this, [p.vel[0] * 0.1, 0, p.vel[2] * 0.1], p.kind);
              this.projectiles.splice(i, 1); removed = true; break;
            }
          }
        } else {
          const pl = this.player;
          const pw = pl.width / 2;
          const margin = p.kind === 'splash_potion' ? 0.3 : 0.15;
          const verticalMargin = p.kind === 'splash_potion' ? 0.3 : 0.1;
          if (Math.abs(p.pos[0] - pl.pos[0]) < pw + margin &&
              p.pos[1] > pl.pos[1] - verticalMargin && p.pos[1] < pl.pos[1] + pl.height + verticalMargin &&
              Math.abs(p.pos[2] - pl.pos[2]) < pw + margin) {
            if (p.kind === 'splash_potion') {
              this.splashPotionImpact(p, pl);
              this.projectiles.splice(i, 1); removed = true; break;
            }
            const fireImmune = this.player.hasEffect('fire_resistance') &&
              (p.kind === 'fireball' || p.kind === 'small_fireball');
            if (!fireImmune) pl.damage(p.damage, p.kind, p.pos);
            if (p.kind === 'fireball') this.explode(p.pos[0], p.pos[1], p.pos[2], 2, 'fireball', p.fromPlayer);
            this.projectiles.splice(i, 1); removed = true; break;
          }
        }
      }
    }
  }

  onCraftChanged() {
    this.updateCraftResults();
    this.ui.buildCrafting();
    this.ui.refreshHotbar();
  }

  onInvCraftChanged() {
    this.updateCraftResults();
    this.ui.buildInventory();
    this.ui.refreshHotbar();
  }

  updateCraftResults() {
    const r1 = matchRecipe(this.craft.grid, 3);
    this.craft.result = r1 ? { id: r1.result, count: r1.count } : null;
    const r2 = matchRecipe(this.invCraft.grid, 2);
    this.invCraft.result = r2 ? { id: r2.result, count: r2.count } : null;
  }

  takeCraftResult(which) {
    const craft = which === 'table' ? this.craft : this.invCraft;
    const r = craft.result;
    if (!r) return;
    const cur = this.ui.cursorStack;
    const maxStack = getItemDef(r.id).stack || 64;
    if (cur && (cur.id !== r.id || cur.count === Infinity || cur.count + r.count > maxStack)) return;
    consumeGrid(craft.grid);
    if (cur) cur.count += r.count;
    else this.ui.cursorStack = { id: r.id, count: r.count };
    // Nye værktøjer starter med fuld holdbarhed
    const maxDur = toolMaxDur(r.id);
    if (maxDur > 0 && this.ui.cursorStack && this.ui.cursorStack.dur == null) {
      this.ui.cursorStack.dur = maxDur;
    }
    this.sfx.pickup();
    this.updateCraftResults();
    if (which === 'table') this.ui.buildCrafting();
    else this.ui.buildInventory();
    this.ui.refreshHotbar();
    this.ui.updateCursorEl();
  }

  // ---- Recipe book: oplåsning og auto-placering ----
  // Scanner spillerens items og låser opskrifter op (ingrediens eller resultat)
  scanUnlocks() {
    if (!this.inventory || this.inventory.mode !== 'survival' || !this.unlocked) return;
    const ids = new Set();
    for (const arr of [this.inventory.hotbar, this.inventory.storage])
      for (const s of arr) if (s) ids.add(s.id);
    if (this.ui.cursorStack) ids.add(this.ui.cursorStack.id);
    for (const id of ids) this.unlockRecipesFor(id);
  }

  unlockRecipesFor(id) {
    const fresh = [];
    RECIPES.forEach((r, i) => {
      if (this.unlocked.has(i)) return;
      let hit = r.result === id;
      if (!hit && r.type === 'shaped') hit = Object.values(r.key).includes(id);
      else if (!hit && r.type === 'shapeless') hit = r.ingredients.includes(id);
      if (hit) { this.unlocked.add(i); fresh.push(getItemDef(r.result).name); }
    });
    if (fresh.length) {
      if (fresh.length <= 2) for (const n of fresh) this.ui.toastMsg('Ny opskrift: ' + n);
      else this.ui.toastMsg(`Nye opskrifter: ${fresh[0]}, ${fresh[1]} +${fresh.length - 2} flere`);
      this.sfx.click();
    }
  }

  // Placer en oplåst opskrifts ingredienser i det åbne crafting-gitter
  autoPlaceRecipe(index) {
    const r = RECIPES[index];
    if (!r || !this.unlocked || !this.unlocked.has(index)) return;
    const table = this.state === 'crafting';
    const craft = table ? this.craft : (this.state === 'inventory' ? this.invCraft : null);
    if (!craft) { this.ui.toastMsg('Åbn inventory eller crafting-bord først'); return; }
    const width = table ? 3 : 2;
    let cells;
    if (r.type === 'shaped') {
      const pc = patternCells(r);
      const h = pc.length, w = pc[0].length;
      if (h > width || w > width) { this.ui.toastMsg('Opskriften kræver crafting-bord (3x3)'); return; }
      cells = [];
      for (let y = 0; y < width; y++)
        for (let x = 0; x < width; x++)
          cells.push(y < h && x < w ? pc[y][x] : 0);
    } else {
      if (r.ingredients.length > width * width) { this.ui.toastMsg('Opskriften kræver crafting-bord (3x3)'); return; }
      cells = new Array(width * width).fill(0);
      r.ingredients.forEach((id, i) => { cells[i] = id; });
    }
    // Tæl materialer og tjek at spilleren har nok
    const need = {};
    for (const id of cells) if (id) need[id] = (need[id] || 0) + 1;
    for (const [id, n] of Object.entries(need)) {
      if (this.inventory.countItem(Number(id)) < n) {
        this.ui.toastMsg('Mangler materialer: ' + getItemDef(Number(id)).name);
        return;
      }
    }
    // Returnér gitterets nuværende indhold, forbrug materialer, placér.
    // Ved fuld inventory abortes før nogle materialer forbruges.
    if (!this.returnCraftGrid(craft.grid)) {
      this.updateCraftResults();
      if (table) this.ui.buildCrafting(); else this.ui.buildInventory();
      return;
    }
    for (const [id, n] of Object.entries(need)) this.inventory.removeItem(Number(id), n);
    for (let i = 0; i < cells.length; i++) craft.grid[i] = cells[i] ? { id: cells[i], count: 1 } : null;
    this.updateCraftResults();
    this.sfx.click();
    if (table) this.ui.buildCrafting(); else this.ui.buildInventory();
    this.ui.refreshHotbar();
  }

  // ---- Landbrug: vækst og hydration ----
  // Flyt én crop et stadium op. Bruges både af tickFarming og deterministiske tests.
  growCropAt(x, y, z) {
    const id = this.world.getBlock(x, y, z);
    const info = cropInfo(id);
    if (!info || info.mature) return false;
    if (!cropSoilMatches(info, this.world.getBlock(x, y - 1, z))) return false;
    const next = cropStageId(info.type, info.stage + 1);
    return !!next && this.world.setBlock(x, y, z, next);
  }

  tryGrowFruitAt(x, y, z, info) {
    if (!info || !info.fruit) return false;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const start = Math.floor(Math.random() * dirs.length);
    for (let i = 0; i < dirs.length; i++) {
      const [dx, dz] = dirs[(start + i) % dirs.length];
      const fx = x + dx, fz = z + dz;
      if (this.world.getBlock(fx, y, fz) !== 0) continue;
      const soil = this.world.getBlock(fx, y - 1, fz);
      if (![B.GRASS, B.DIRT, B.PODZOL, B.COARSE_DIRT].includes(soil) && !isFarmlandBlock(soil)) continue;
      return this.world.setBlock(fx, y, fz, info.fruit);
    }
    return false;
  }

  decayFarmland(x, y, z) {
    const id = this.world.getBlock(x, y, z);
    if (!isFarmlandBlock(id)) return false;
    const aboveId = this.world.getBlock(x, y + 1, z);
    if (cropInfo(aboveId)) this.breakBlock({ x, y: y + 1, z, id: aboveId });
    if (!this.world.setBlock(x, y, z, B.DIRT)) return false;
    if (this.renderer) this.renderer.spawnBreakParticles(x, y, z, id, 8);
    this.sfx.breakBlock(materialOf(id, BLOCKS));
    return true;
  }

  tickFarmlandBlock(x, y, z, raining, step, rng = Math.random) {
    const id = this.world.getBlock(x, y, z);
    if (!isFarmlandBlock(id)) return false;
    const aboveId = this.world.getBlock(x, y + 1, z);
    if (BLOCKS[aboveId]?.solid) return this.decayFarmland(x, y, z);
    tickFarmlandMoisture(this.world, x, y, z, raining, rng, step);
    const currentId = this.world.getBlock(x, y, z);
    const decayChance = Math.min(1, Math.max(0, 0.005 * step));
    if (farmlandMoisture(currentId) === 0 && aboveId === 0 && decayChance > 0 && rng() < decayChance) {
      return this.decayFarmland(x, y, z);
    }
    return false;
  }

  tryTrampleFarmland(entity, fallHeight, sneaking = false, rng = Math.random) {
    if (!entity || sneaking || entity.flying || entity.def?.flying) return false;
    const scale = entity.scale ?? 1;
    const width = (entity.width ?? 0.6) * scale;
    const height = (entity.height ?? 1.8) * scale;
    if (width * width * height < 0.512) return false;
    const chance = farmlandTrampleChance(fallHeight);
    if (chance <= 0) return false;
    const y = Math.floor(entity.pos[1] - 0.2);
    const minX = Math.floor(entity.pos[0] - width / 2), maxX = Math.floor(entity.pos[0] + width / 2);
    const minZ = Math.floor(entity.pos[2] - width / 2), maxZ = Math.floor(entity.pos[2] + width / 2);
    let changed = false;
    for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
      if (!isFarmlandBlock(this.world.getBlock(x, y, z)) || rng() >= chance) continue;
      changed = this.decayFarmland(x, y, z) || changed;
    }
    return changed;
  }

  onEntityLanded(entity, fallHeight) {
    return this.tryTrampleFarmland(entity, fallHeight);
  }

  tickCopper(dt, rng = Math.random) {
    if (!this.world || !this.player) return;
    this.copperTimer = (this.copperTimer || 0) + dt;
    if (this.copperTimer < 1) return;
    const step = Math.min(5, this.copperTimer);
    this.copperTimer = 0;
    const px = this.player.pos[0], pz = this.player.pos[2];
    for (const [key] of [...this.world.copper]) {
      const [x, y, z] = key.split(',').map(Number);
      if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
      if (!isCopperBlock(this.world.getBlock(x, y, z))) {
        this.world.copper.delete(key);
        continue;
      }
      tickCopperOxidation(this.world, x, y, z, rng, step);
    }
  }

  frostWalkerBlocked(x, y, z) {
    const intersects = aabb => aabb &&
      aabb.min[0] < x + 1 && aabb.max[0] > x &&
      aabb.min[1] < y + 1 && aabb.max[1] > y &&
      aabb.min[2] < z + 1 && aabb.max[2] > z;
    if (this.mobs) for (const mob of this.mobs.mobs) {
      if (!mob.dead && intersects(mob.aabb())) return true;
    }
    if (this.boats) for (const boat of this.boats) {
      if (!boat.dead && intersects(boatAABB(boat))) return true;
    }
    if (this.minecarts) for (const cart of this.minecarts) {
      if (!cart.dead && intersects(minecartAABB(cart))) return true;
    }
    return false;
  }

  tickFrostWalker() {
    if (!this.world || !this.player) return 0;
    const level = enchLevel(this.player.armor.boots, 'frostWalker');
    const grounded = !this.player.flying && (this.player.onGround || this.player.inWater);
    const moving = this.state === 'playing' && Math.hypot(this.player.vel[0], this.player.vel[2]) > 0.05;
    const changed = level !== this.frostWalkerLevel || grounded !== this.frostWalkerGround;
    this.frostWalkerLevel = level;
    this.frostWalkerGround = grounded;
    if (level <= 0 || !grounded || this.ridingBoat || this.ridingMinecart || (!changed && !moving)) return 0;
    const x = Math.floor(this.player.pos[0]), z = Math.floor(this.player.pos[2]);
    const y = Math.floor(this.player.pos[1] - 0.2);
    return freezeWaterAround(this.world, x, y, z, level, (wx, wy, wz) => !this.frostWalkerBlocked(wx, wy, wz));
  }

  tickWater(dt) {
    if (!this.world || !this.player) return 0;
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    this.waterTimer = (this.waterTimer || 0) + step;
    if (this.waterTimer < WATER_TICK_INTERVAL) return 0;
    const steps = Math.min(5, Math.floor(this.waterTimer / WATER_TICK_INTERVAL));
    this.waterTimer %= WATER_TICK_INTERVAL;
    let changed = 0;
    const center = [this.player.pos[0], this.player.pos[2]];
    for (let i = 0; i < steps; i++) changed += tickWaterFlow(this.world, center);
    return changed;
  }

  tickIce(dt, rng = Math.random) {
    if (!this.world || !this.player) return;
    this.iceTimer = (this.iceTimer || 0) + dt;
    if (this.iceTimer < 1) return;
    const step = Math.min(5, this.iceTimer);
    this.iceTimer = 0;
    const px = this.player.pos[0], pz = this.player.pos[2];
    for (const [key] of [...this.world.ice]) {
      const [x, y, z] = key.split(',').map(Number);
      if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
      if (this.world.getBlock(x, y, z) !== B.ICE) {
        this.world.ice.delete(key);
        continue;
      }
      if (rng() < 0.08 * step) meltIceBlock(this.world, x, y, z, this.dim);
    }
    for (const [key] of [...this.world.frostedIce]) {
      const [x, y, z] = key.split(',').map(Number);
      if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
      if (this.world.getBlock(x, y, z) !== B.FROSTED_ICE) {
        this.world.frostedIce.delete(key);
        this.world.frostedIceAges.delete(key);
        continue;
      }
      tickFrostedIceBlock(this.world, x, y, z, this.dim, rng, step);
    }
    if (this.dim === 'overworld') {
      for (const [key] of [...this.world.water]) {
        const [x, y, z] = key.split(',').map(Number);
        if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
        if (!isWaterBlock(this.world.getBlock(x, y, z))) {
          this.world.water.delete(key);
          continue;
        }
        if (rng() < WATER_FREEZE_CHANCE * step) {
          freezeWaterBlock(this.world, x, y, z, this.world.gen.biomeAt(x, z));
        }
      }
    }
  }

  tickFarming(dt) {
    if (!this.world || !this.player) return;
    this.farmingTimer = (this.farmingTimer || 0) + dt;
    if (this.farmingTimer < 1) return;
    const step = Math.min(5, this.farmingTimer);
    this.farmingTimer = 0;
    const px = this.player.pos[0], pz = this.player.pos[2];
    const raining = this.dim === 'overworld' && this.weather &&
      this.weather.mode === 'rain' && this.weather.intensity > 0.4;

    for (const [key] of [...this.world.farmland]) {
      const [x, y, z] = key.split(',').map(Number);
      if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
      if (!isFarmlandBlock(this.world.getBlock(x, y, z))) {
        this.world.farmland.delete(key);
        continue;
      }
      this.tickFarmlandBlock(x, y, z, raining, step);
    }

    for (const [key] of this.world.crops) {
      const [x, y, z] = key.split(',').map(Number);
      if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
      const id = this.world.getBlock(x, y, z);
      const info = cropInfo(id);
      if (!info) { this.world.crops.delete(key); continue; }
      const soil = this.world.getBlock(x, y - 1, z);
      if (!cropSoilMatches(info, soil)) continue;
      const day = this.dim === 'overworld' && this.sky ? this.sky.day : 1;
      const light = Math.max(this.world.getLight(x, y, z) * day, this.world.getBlockLight(x, y, z));
      if (light < info.minLight) continue;
      if (info.mature) {
        if (info.stem && info.fruit && Math.random() < 0.08 * step) this.tryGrowFruitAt(x, y, z, info);
        continue;
      }
      const chance = cropGrowthChance(info, isHydratedFarmland(soil)) * step;
      if (Math.random() < chance) this.growCropAt(x, y, z);
    }

    for (const key of [...this.world.sugarCane.keys()]) {
      const [x, y, z] = key.split(',').map(Number);
      if (Math.abs(x - px) > 64 || Math.abs(z - pz) > 64) continue;
      if (this.world.getBlock(x, y, z) !== B.SUGAR_CANE) { this.world.sugarCane.delete(key); continue; }
      if (this.world.getBlock(x, y + 1, z) === B.SUGAR_CANE) continue;
      const baseY = sugarCaneBaseY(this.world, x, y, z);
      const soil = this.world.getBlock(x, baseY - 1, z);
      if (![B.GRASS, B.DIRT, B.SAND, B.PODZOL, B.COARSE_DIRT].includes(soil)) continue;
      if (sugarCaneHeight(this.world, x, baseY, z) >= 3 || !sugarCaneHasWater(this.world, x, baseY, z)) continue;
      const day = this.dim === 'overworld' && this.sky ? this.sky.day : 1;
      const light = Math.max(this.world.getLight(x, y + 1, z) * day, this.world.getBlockLight(x, y + 1, z));
      if (light >= 9 && Math.random() < 0.08 * step) this.world.setBlock(x, y + 1, z, B.SUGAR_CANE);
    }
  }

  // ---- Portaler & dimensioner ----
  tryActivateEndPortal(wx, wy, wz) {
    const frame = detectEndPortalFrame(this.world, wx, wy, wz);
    if (!frame) { this.ui.toastMsg('Ugyldig End-portalramme'); return false; }
    if (!frame.complete) {
      this.ui.toastMsg(`End-portalen mangler Eyes: ${frame.filled}/12`);
      return false;
    }
    this.world.deferLight = true;
    try { for (const [x, y, z] of frame.interior) this.world.setBlock(x, y, z, B.END_PORTAL); }
    finally { this.world.deferLight = false; }
    this.sfx.tone({ freq: 220, dur: 0.6, gain: 0.18, slideTo: 660, type: 'sawtooth' });
    this.ui.toastMsg('Stronghold-portalen til End er åbnet!');
    return true;
  }

  onEndCrystalPlaced(x, y, z) {
    if (this.dim !== 'end') return;
    this.playerCrystals.add(World.posKey(x, y, z));
    if (!this.dragonDefeated || !this.mobs || this.mobs.mobs.some(m => m.type === 'dragon' && !m.dead)) return;
    let nearby = 0;
    for (const k of this.playerCrystals) {
      const [cx, cy, cz] = k.split(',').map(Number);
      if (Math.hypot(cx, cz) > 16 || this.world.getBlock(cx, cy, cz) !== B.END_CRYSTAL) continue;
      nearby++;
    }
    if (nearby < 4) return;
    this.dragonDefeated = false;
    this.mobs.mobs.push(new Mob('dragon', 0.5, 50, 0.5));
    this.onDragonSpawn();
    this.ui.toastMsg('Fire krystaller har genkaldt Ender-dragen!');
  }

  tickEndCrystals(dt) {
    if (this.dim !== 'end' || !this.world || !this.mobs) return;
    this.endCrystalTimer += dt;
    if (this.endCrystalTimer < 0.5) return;
    const step = Math.min(1, this.endCrystalTimer);
    this.endCrystalTimer = 0;
    const dragon = this.mobs.mobs.find(m => m.type === 'dragon' && !m.dead);
    if (!dragon || dragon.health >= dragon.def.health) return;
    for (const [k] of this.world.endCrystals) {
      const [x, y, z] = k.split(',').map(Number);
      const chunk = this.world.getChunk(Math.floor(x / CHUNK), Math.floor(z / CHUNK));
      if (!chunk || !chunk.generated) continue;
      if (this.world.getBlock(x, y, z) !== B.END_CRYSTAL) { this.world.endCrystals.delete(k); continue; }
      const distance = Math.hypot(dragon.pos[0] - x - 0.5, dragon.pos[1] - y - 0.5, dragon.pos[2] - z - 0.5);
      if (distance > 32) continue;
      dragon.health = Math.min(dragon.def.health, dragon.health + step * 2);
      if (this.renderer) {
        this.renderer.spawnBreakParticles(x + 0.5, y + 0.5, z + 0.5, B.END_CRYSTAL, 2);
        this.renderer.spawnBreakParticles(dragon.pos[0], dragon.pos[1] + 1, dragon.pos[2], B.END_CRYSTAL, 2);
      }
    }
  }

  tryActivatePortal(wx, wy, wz, kind) {
    const frame = detectPortalFrame(this.world, wx, wy, wz);
    if (!frame) {
      this.ui.toastMsg('Ugyldig ramme — byg en rektangel af obsidian (indre 2x3)');
      return false;
    }
    const portalId = kind === 'end' ? B.END_PORTAL : B.PORTAL;
    this.world.deferLight = true;
    for (const [x, y, z] of frame.interior) this.world.setBlock(x, y, z, portalId);
    this.world.deferLight = false;
    this.sfx.tone({ freq: 220, dur: 0.6, gain: 0.18, slideTo: 660, type: 'sawtooth' });
    this.ui.toastMsg(kind === 'end' ? 'End-portalen er åbnet!' : 'Nether-portalen er åbnet!');
    return true;
  }

  updatePortal(dt) {
    if (this.travelCooldown > 0) { this.portalTimer = 0; return; }
    const p = this.player.pos;
    const feet = this.world.getBlock(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]));
    const head = this.world.getBlock(Math.floor(p[0]), Math.floor(p[1] + 1.6), Math.floor(p[2]));
    const inNether = feet === B.PORTAL || head === B.PORTAL;
    const inEnd = feet === B.END_PORTAL || head === B.END_PORTAL;
    if (inNether || inEnd) {
      this.portalTimer += dt;
      if (this.portalTimer > 2.5) {
        this.portalTimer = 0;
        if (inEnd) this.travelTo(this.dim === 'end' ? 'overworld' : 'end');
        else this.travelTo(this.dim === 'nether' ? 'overworld' : 'nether');
      }
    } else {
      this.portalTimer = 0;
    }
  }

  travelTo(dim) {
    if (this.travelCooldown > 0 || dim === this.dim || !this.world) return;
    if (this.ridingBoat) this.dismountBoat();
    if (this.ridingMinecart) this.dismountMinecart();
    this.dimPositions[this.dim] = [this.player.pos[0], this.player.pos[1], this.player.pos[2]];
    const target = this.getOrCreateWorld(dim);
    let arr = this.dimPositions[dim];
    if (!arr) {
      if (dim === 'end') arr = [0.5, target.gen.endIslandHeight(0, 0) + 1.05, 0.5];
      else arr = target.findSpawn();
    }
    // Forgenerér omkring ankomst så portalen kan bygges
    const acx = Math.floor(arr[0] / CHUNK), acz = Math.floor(arr[2] / CHUNK);
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++)
        target.ensureChunk(acx + dx, acz + dz);

    this.dim = dim;
    this.world = target;
    this.player.world = target;
    this.mobs = this.getMobs(dim);
    this.xpOrbs = this.getXpOrbs(dim);
    this.boats = this.getBoats(dim);
    this.minecarts = this.getMinecarts(dim);
    this.targetBoat = null;
    this.targetMinecart = null;

    const spot = this.buildReturnPortal(target, arr, dim);
    this.player.teleport(spot[0], spot[1], spot[2]);
    this.player.yaw = spot[3];
    this.player.pitch = 0;
    this.travelCooldown = 5;
    this.portalTimer = 0;
    this.pregenerate();
    this.updateSky(0);
    this.ui.toastMsg(dim === 'nether' ? 'Velkommen til Nether!' : dim === 'end' ? 'Velkommen til Endet!' : 'Tilbage i Overworld');
    this.sfx.tone({ freq: 440, dur: 0.4, gain: 0.15, slideTo: 220 });
    saveGame(this);
  }

  // Bygger en retur-portal nær ankomstpunktet; returnerer spillerens startpos [x,y,z,yaw]
  buildReturnPortal(world, arr, dim) {
    world.deferLight = true;
    try {
      return this.buildReturnPortalInner(world, arr, dim);
    } finally {
      world.deferLight = false;
    }
  }

  buildReturnPortalInner(world, arr, dim) {
    let bx = Math.floor(arr[0]), bz = Math.floor(arr[2]);
    let by = -1;
    for (let y = Math.min(WORLD_H - 8, Math.floor(arr[1]) + 4); y > 1; y--) {
      const id = world.getBlock(bx, y, bz);
      if (id && BLOCKS[id].solid && id !== B.LAVA) { by = y; break; }
    }
    if (by < 0) by = Math.max(2, Math.floor(arr[1]) - 1);
    const portalId = dim === 'end' ? B.END_PORTAL : B.PORTAL;
    const floorId = dim === 'end' ? B.END_STONE : B.OBSIDIAN;
    const fz = bz + 1; // portal-plan

    // Ryd plads
    for (let x = bx - 3; x <= bx + 3; x++)
      for (let z = bz - 3; z <= bz + 3; z++)
        for (let y = by + 1; y <= by + 6; y++)
          if (world.getBlock(x, y, z) !== 0) world.setBlock(x, y, z, 0);
    // Platform
    for (let x = bx - 2; x <= bx + 2; x++)
      for (let z = bz - 3; z <= bz + 3; z++)
        if (!BLOCKS[world.getBlock(x, by, z)] || !BLOCKS[world.getBlock(x, by, z)].solid)
          world.setBlock(x, by, z, floorId);
    // Ramme: indre 2 bred (x: bx..bx+1) x 3 høj (y: by+1..by+3) ved z = fz
    for (let x = bx - 1; x <= bx + 2; x++) {
      world.setBlock(x, by, fz, B.OBSIDIAN);
      world.setBlock(x, by + 4, fz, B.OBSIDIAN);
    }
    for (let y = by; y <= by + 4; y++) {
      world.setBlock(bx - 1, y, fz, B.OBSIDIAN);
      world.setBlock(bx + 2, y, fz, B.OBSIDIAN);
    }
    for (let x = bx; x <= bx + 1; x++)
      for (let y = by + 1; y <= by + 3; y++)
        world.setBlock(x, y, fz, portalId);
    // Spilleren foran portalen, kiggende VÆK fra den (yaw = 0 → mod -Z) så man ser dimensionen
    return [bx + 0.5, by + 1.05, bz - 1.5, 0];
  }

  // ---- Dag/nat (dimensions-afhængig) ----
  updateSky(dt) {
    if (this.state === 'playing' && this.dim === 'overworld') {
      this.timeOfDay = (this.timeOfDay + dt / this.dayLength) % 1;
      // Recipe-oplåsning: scan spillerens items et par gange i sekundet (MC Java-stil)
      this.unlockTimer = (this.unlockTimer || 0) - dt;
      if (this.unlockTimer <= 0) { this.unlockTimer = 0.5; this.scanUnlocks(); }
    }
    let sunDir, day, fogNear, fogFar;
    if (this.dim === 'nether') {
      sunDir = [0, 1, 0]; day = 0.3; fogNear = 14; fogFar = 70;
    } else if (this.dim === 'end') {
      sunDir = [0, 1, 0]; day = 0.25; fogNear = 30; fogFar = 110;
    } else {
      const a = (this.timeOfDay - 0.25) * Math.PI * 2;
      sunDir = [Math.cos(a), Math.sin(a), 0.35];
      const l = Math.hypot(sunDir[0], sunDir[1], sunDir[2]);
      sunDir = [sunDir[0] / l, sunDir[1] / l, sunDir[2] / l];
      day = smoothstep(-0.12, 0.25, sunDir[1]);
      fogNear = this.renderDist * 16 * 0.5;
      fogFar = this.renderDist * 16 * 0.95;
    }
    this.sky = { sunDir, day, timeOfDay: this.timeOfDay, fogNear, fogFar };
  }

  // ---- Frame loop ----
  frame = (now) => {
    if (this.maxFrames && this.frameCount >= this.maxFrames) {
      document.title = 'MC2 done frames=' + this.frameCount + ' errors=' + window.__errors.length;
      return;
    }
    requestAnimationFrame(this.frame);
    let dt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (!isFinite(dt) || dt <= 0) dt = 0.016;
    dt = Math.min(dt, 0.1);
    this.elapsed += dt;
    this.frameCount++;
    if (dt > 0) this.fps = lerp(this.fps, 1 / dt, 0.05);

    this.update(dt);
    if (this.renderer && (this.world || (this.state === 'menu' && this.menuScene))) {
      try {
        if (!this.world && this.menuScene) {
          // Titel-skærm: render det langsomt roterende panorama
          this.menuScene.elapsed = this.elapsed;
          this.menuScene.player.yaw += dt * 0.035;
          // Stream + mesh menu-verdenens chunks (ellers ses kun himlen)
          this.menuWorld.update(
            this.menuScene.player.pos[0], this.menuScene.player.pos[2], 6, 8, dt);
          this.renderer.render(this.menuScene);
        } else {
          this.renderer.render(this);
        }
      } catch (e) {
        window.__errors.push('Render: ' + (e.stack || e.message));
        const el = document.getElementById('err');
        el.textContent = window.__errors.slice(-6).join('\n');
        el.style.display = 'block';
        this.renderer = null;
      }
    }
  };

  update(dt) {
    this.updateSky(dt);
    if (!this.world) return;
    if (this.travelCooldown > 0) this.travelCooldown -= dt;
    this.updateShield(dt);

    // Pending tasks (knap-udløsning m.m.)
    for (let i = this.pendingTasks.length - 1; i >= 0; i--) {
      const t = this.pendingTasks[i];
      t.time -= dt;
      if (t.time <= 0) { this.pendingTasks.splice(i, 1); t.fn(); }
    }

    if (this.state === 'playing' && this.player) {
      const input = this.readInput();
      if (this.eatCooldown > 0) this.eatCooldown -= dt;
      if (this.bowCooldown > 0) this.bowCooldown -= dt;
      if (this.splashCooldown > 0) this.splashCooldown -= dt;
      // Survival: sult, regenerering og udsultning
      if (!this.ridingBoat && !this.ridingMinecart && this.player.tickSurvival(dt, this.sprinting)) {
        this.ui.refreshHearts();
        this.ui.refreshHunger();
      }
      if (this.player.tickEffects(dt)) this.ui.refreshHearts();
      // Piletaster: se rundt (virker altid, også uden pointer lock)
      const lookSpeed = 2.2 * dt;
      if (this.keys['ArrowLeft']) this.player.yaw -= lookSpeed;
      if (this.keys['ArrowRight']) this.player.yaw += lookSpeed;
      if (this.keys['ArrowUp']) this.player.pitch = clamp(this.player.pitch + 1.6 * dt, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
      if (this.keys['ArrowDown']) this.player.pitch = clamp(this.player.pitch - 1.6 * dt, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
      // Free look uden pointer lock: når cursoren skubbes mod skærmkanten,
      // drejer kameraet videre i den retning (ellers ville man stoppe ved kanten).
      if (!this.locked) {
        const m = 70, w = window.innerWidth, h = window.innerHeight;
        const cx = this.cursor.x, cy = this.cursor.y;
        let ex = 0, ey = 0;
        if (cx < m) ex = -(m - cx) / m;
        else if (cx > w - m) ex = (cx - (w - m)) / m;
        if (cy < m) ey = -(m - cy) / m;
        else if (cy > h - m) ey = (cy - (h - m)) / m;
        if (ex !== 0 || ey !== 0) {
          const sp = 2.6 * dt;
          this.player.yaw += ex * sp;
          this.player.pitch = clamp(this.player.pitch - ey * sp, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
        }
      }
      this.sprinting = input.sprint && (input.forward || input.back || input.left || input.right);
      this.world.update(this.player.pos[0], this.player.pos[2], this.renderDist, 10, dt);
      if (!this.ridingBoat && !this.ridingMinecart) this.player.update(dt, input);
      if (this.player.didBounce) this.sfx.tone({ freq: 180, dur: 0.12, gain: 0.08, slideTo: 420 });

      if (this.player.walkDist > 1.9) {
        this.player.walkDist = 0;
        const below = this.world.getBlock(
          Math.floor(this.player.pos[0]),
          Math.floor(this.player.pos[1] - 0.2),
          Math.floor(this.player.pos[2]));
        if (below) this.sfx.step(materialOf(below, BLOCKS));
      }
      if ((this.player.inWater || this.player.inLava) && !this.wasInWater) this.sfx.splash();
      this.wasInWater = this.player.inWater || this.player.inLava;

      // Lava-skade
      if (!this.ridingBoat && !this.ridingMinecart && this.player.inLava && this.player.mode === 'survival' && !this.player.hasEffect('fire_resistance')) {
        this.lavaTimer += dt;
        if (this.lavaTimer > 0.5) { this.lavaTimer = 0; this.player.damage(2, 'lava'); }
      } else this.lavaTimer = 0;

      // Magma-blok skader lidt når man står på den i survival.
      const groundId = this.world.getBlock(
        Math.floor(this.player.pos[0]), Math.floor(this.player.pos[1] - 0.2), Math.floor(this.player.pos[2]));
      if (!this.ridingBoat && !this.ridingMinecart && groundId === B.MAGMA_BLOCK && this.player.onGround && this.player.mode === 'survival' && !this.player.hasEffect('fire_resistance')) {
        this.magmaTimer += dt;
        if (this.magmaTimer > 0.5) { this.magmaTimer = 0; this.player.damage(1, 'magma_block'); }
      } else this.magmaTimer = 0;

      if (this.mobs) { this.mobs.update(dt, this); this.tickEndCrystals(dt); }
      // Boss-helbredsbar for Ender-dragen
      if (this.ui.updateBossBar) {
        const dragon = this.mobs ? this.mobs.mobs.find(m => m.type === 'dragon' && !m.dead) : null;
        this.ui.updateBossBar(dragon || null);
      }
      this.updateTargeting(dt);
      this.updatePortal(dt);

      this.saveTimer += dt;
      if (this.saveTimer > 15) { this.saveTimer = 0; saveGame(this); }
    } else {
      this.world.update(this.player.pos[0], this.player.pos[2], this.renderDist, 5, dt);
    }

    // Piston-events flytter entities efter world/AI; kollision håndteres næste frame.
    if (this.world && this.player) this.applyPistonEvents();
    if (this.world && this.player) this.applyRedstoneEvents();
    // Ovne tikker i alle tilstande (også mens ovn-UI er åben)
    if (this.world && this.player) this.tickFurnaces(dt);
    if (this.world && this.player) this.tickBrews(dt);
    if (this.world && this.player) this.tickHoppers(dt);
    if (this.world && this.player) this.tickFarming(dt);
    if (this.world && this.player) this.tickCopper(dt);
    if (this.world && this.player) this.tickFrostWalker();
    if (this.world && this.player) this.tickWater(dt);
    if (this.world && this.player) this.tickIce(dt);
    if (this.world && this.player) this.updateProjectiles(dt);
    if (this.world && this.player) this.tickBoats(dt, this.state === 'playing' ? this.readInput() : {});
    if (this.world && this.player) this.tickMinecarts(dt, this.state === 'playing' ? this.readInput() : {});
    if (this.world && this.player) this.tickXpOrbs(dt);
    if (this.world && this.player) this.tickFishing();
    if (this.player) this.tickWeather(dt);

    if (this.renderer) this.renderer.updateParticles(dt, this.world);
    if (this.player) this.ui.setHandSwing(this.player.swing);

    // Vis/skjul hint om musestyring når pointer lock ikke er aktiv
    const showHint = this.state === 'playing' && !this.locked && !!this.player;
    if (showHint !== this._hintShown) {
      this._hintShown = showHint;
      this.ui.showLockHint(showHint);
      this.canvas.style.cursor = showHint ? 'none' : '';
    }

    this.effectUiTimer = (this.effectUiTimer || 0) + dt;
    if (this.effectUiTimer > 0.25) {
      this.effectUiTimer = 0;
      this.ui.refreshEffects();
    }

    this.debugTimer += dt;
    if (this.debugTimer > 0.25) {
      this.debugTimer = 0;
      this.updateDebugText();
    }
  }

  updateDebugText() {
    if (!this.ui.debugOn || !this.player) return;
    const p = this.player;
    const cx = Math.floor(p.pos[0] / CHUNK), cz = Math.floor(p.pos[2] / CHUNK);
    const biome = this.dim === 'overworld' ? this.world.gen.biomeAt(Math.floor(p.pos[0]), Math.floor(p.pos[2])) : this.dim;
    const hours = this.timeOfDay * 24;
    const hh = String(Math.floor(hours)).padStart(2, '0');
    const mm = String(Math.floor((hours % 1) * 60)).padStart(2, '0');
    const t = this.target;
    const lines = [
      `MC2  ${this.fps.toFixed(0)} fps`,
      `XYZ: ${p.pos[0].toFixed(2)} / ${p.pos[1].toFixed(2)} / ${p.pos[2].toFixed(2)}`,
      `Dim: ${this.dim}  Chunk: ${cx}, ${cz}  Biome: ${biome}`,
      `Mode: ${p.mode}${p.flying ? ' (flyver)' : ''}  Tid: ${hh}:${mm}`,
      `Seed: ${this.baseSeed}`,
      t ? `Kigger på: ${BLOCKS[t.id].name} (${t.x}, ${t.y}, ${t.z})` : 'Kigger på: -',
      this.targetMob ? `Mob: ${this.targetMob.def.name} (${this.targetMob.health} hp)` : '',
      `Chunks: ${this.world.chunks.size}  Mobs: ${this.mobs ? this.mobs.mobs.length : 0}  Partikler: ${this.renderer ? this.renderer.particles.length : 0}`,
    ];
    if (this.dim === 'overworld' && this.world.gen.villageCenter) {
      const v = this.world.gen.villageCenter(), s = this.world.gen.strongholdCenter();
      lines.push(`Village: ${v.x}, ${v.y}, ${v.z} · Stronghold: ${s.x}, ${s.y}, ${s.z}`);
    }
    this.ui.updateDebug(lines.filter(Boolean).join('\n'));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.game = new Game();
    window.MC2 = { Mob, MOB_TYPES, I, CREATIVE_ITEMS, BLOCKS, B };
  } catch (e) {
    window.__errors.push('Init: ' + (e.stack || e.message));
    const el = document.getElementById('err');
    el.textContent = window.__errors.join('\n');
    el.style.display = 'block';
  }
});
