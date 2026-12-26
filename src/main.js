// main.js — samler alt: game loop, input, blok-interaktion, dag/nat-cyklus, save/load

import { vec3, clamp, smoothstep, lerp } from './math.js';
import { buildAtlas } from './textures.js';
import { BLOCKS, B } from './blocks.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Inventory } from './inventory.js';
import { Renderer } from './renderer.js';
import { UI } from './ui.js';
import { Sfx, materialOf } from './audio.js';
import { saveGame, loadGame, clearSave } from './save.js';
import { generateMeshData, CHUNK } from './chunk.js';
import { runTests } from './tests.js';
import { MobManager, Mob, MOB_TYPES } from './mobs.js';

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
    this.params = new URLSearchParams(location.search);

    this.state = 'menu';          // menu | playing | inventory
    this.locked = false;
    this.keys = {};
    this.elapsed = 0;
    this.lastNow = performance.now();
    this.frameCount = 0;
    this.maxFrames = this.params.has('frames') ? parseInt(this.params.get('frames'), 10) : 0;
    this.fps = 60;
    this.timeOfDay = 0.30;
    this.dayLength = 600;         // 10 minutter pr. døgn
    this.renderDist = 8;
    this.target = null;
    this.breakProgress = 0;
    this.breakTargetKey = null;
    this.mouseLeft = false;
    this.mouseRight = false;
    this.lastBreakTime = 0;
    this.lastPlaceTime = 0;
    this.sprinting = false;
    this.saveTimer = 0;
    this.debugTimer = 0;
    this.pendingSave = null;
    this.world = null;
    this.player = null;
    this.inventory = null;
    this.sky = { sunDir: [0, 1, 0], day: 1, timeOfDay: 0.3, fogNear: 60, fogFar: 120 };

    // Renderer er valgfri (så logik-tests kan køre uden WebGL)
    try {
      this.renderer = new Renderer(this.canvas, this.atlas);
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

    // Findes der et save?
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

    // Autotest-hooks (bruges af headless screenshots/tests)
    if (this.params.has('test')) {
      this.runSelfTests();   // synkront: færdig før load-event (headless screenshot)
    } else if (this.params.has('play')) {
      this.autoStart();
    }

    window.addEventListener('beforeunload', () => { if (this.world) saveGame(this); });
    requestAnimationFrame(this.frame);
  }

  // ---- Verden opstart ----
  createWorld(seed, edits) {
    this.world = new World(seed);
    this.world.tileIndex = this.atlas.tileIndex;
    if (edits) this.world.loadEdits(edits);
    this.player = new Player(this.world);
    this.player.onHurt = () => { this.sfx.hurt(); this.ui.refreshHearts(); };
    this.player.onDeath = () => {
      this.player.respawn();
      this.ui.refreshHearts();
      this.ui.toastMsg('Du døde! Genoplivet ved spawn.');
    };
    this.target = null;
    this.targetMob = null;
    this.lastMobAttack = 0;
    this.breakProgress = 0;
    this.mouseLeft = false;
    this.mouseRight = false;
    this.mobs = new MobManager(this.world);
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
    this.createWorld(save.seed, save.edits);
    this.inventory = new Inventory((save.player && save.player.mode) || 'creative');
    this.inventory.deserialize(save.inventory);
    this.player.deserialize(save.player);
    this.player.mode = this.inventory.mode;
    this.renderDist = save.renderDist || 8;
    this.timeOfDay = save.timeOfDay ?? 0.3;
    this.pregenerate();
    this.enterPlaying();
    this.ui.toastMsg('Verden indlæst ✔');
  }

  enterPlaying() {
    this.state = 'playing';
    this.keys = {};
    this.ui.showMenu(false);
    this.ui.showHud(true);
    this.ui.refreshHotbar();
    this.ui.refreshHearts();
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
      this.player.flying = true;   // hold kameraet stille til screenshots
      this.player.mode = 'creative';
    }
    if (this.params.has('time')) this.timeOfDay = parseFloat(this.params.get('time'));
    this.ui.showMenu(false);
    this.ui.showHud(true);
    this.ui.refreshHotbar();
    // Render én frame med det samme, så selv et tidligt screenshot viser verden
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
    if (this.world) {           // pause → fortsæt
      this.enterPlaying();
      return;
    }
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

  // ---- Input ----
  requestLock() {
    if (this.params.has('play') || this.params.has('test')) return; // headless
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => this.ui.toastMsg('Klik på skærmen for at styre kameraet'));
    } catch (e) {
      this.ui.toastMsg('Klik på skærmen for at styre kameraet');
    }
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { this.keys[e.code] = true; return; }
      this.keys[e.code] = true;
      if (e.code === 'F3') { e.preventDefault(); this.ui.toggleDebug(); }
      else if (e.code === 'KeyE') { this.toggleInventory(); }
      else if (e.code === 'KeyF' && this.state === 'playing' && this.player && this.player.mode === 'creative') {
        this.player.flying = !this.player.flying;
        this.player.vel[1] = 0;
        this.ui.toastMsg(this.player.flying ? 'Flyvning: TIL' : 'Flyvning: FRA');
      }
      else if (e.code === 'KeyV') { if (this.renderer) this.renderer.thirdPerson = !this.renderer.thirdPerson; }
      else if (e.code === 'Escape' && this.state === 'inventory') { this.toggleInventory(); }
      else if (/^Digit[1-9]$/.test(e.code) && this.inventory) {
        this.inventory.selected = parseInt(e.code.slice(5), 10) - 1;
        this.ui.refreshHotbar();
        const it = this.inventory.selectedItem();
        if (it) this.ui.showSelName(BLOCKS[it.id].name);
      }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouseLeft = false; this.mouseRight = false; });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing') return;
      if (!this.locked && !this.params.has('play')) { this.requestLock(); return; }
      if (e.button === 0) {
        this.mouseLeft = true;
        // Øjeblikkelig reaktion ved klik
        if (this.targetMob && this.elapsed - this.lastMobAttack > 0.35) {
          this.lastMobAttack = this.elapsed;
          this.attackMob(this.targetMob, this.player.getLookDir());
        } else if (this.player.mode === 'creative' && this.target && !this.targetMob && this.elapsed - this.lastBreakTime > 0.18) {
          this.lastBreakTime = this.elapsed;
          this.breakBlock(this.target);
        }
      } else if (e.button === 2) {
        this.mouseRight = true;
        this.placeBlock();
        this.lastPlaceTime = this.elapsed;
      } else if (e.button === 1) {
        e.preventDefault();
        if (this.target && this.player.mode === 'creative') {  // middle-click: pick block
          this.inventory.hotbar[this.inventory.selected] = { id: this.target.id, count: Infinity };
          this.ui.refreshHotbar();
          this.ui.showSelName(BLOCKS[this.target.id].name);
        }
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseLeft = false;
      if (e.button === 2) this.mouseRight = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('mousemove', (e) => {
      if (this.locked && this.state === 'playing' && this.player) {
        const sens = 0.0022;
        this.player.yaw += e.movementX * sens;
        this.player.pitch = clamp(this.player.pitch - e.movementY * sens, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      if (this.state !== 'playing' || !this.inventory) return;
      e.preventDefault();
      const dir = e.deltaY > 0 ? 1 : -1;
      this.inventory.selected = (this.inventory.selected + dir + 9) % 9;
      this.ui.refreshHotbar();
      const it = this.inventory.selectedItem();
      if (it) this.ui.showSelName(BLOCKS[it.id].name);
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked && this.state === 'playing' && !this.params.has('play')) this.pause();
    });
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'menu';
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
      if (document.pointerLockElement) document.exitPointerLock();
      this.ui.openInventory();
    } else if (this.state === 'inventory') {
      this.ui.closeInventory();
      this.state = 'playing';
      this.ui.showHud(true);
      this.requestLock();
    }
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

  // ---- Blok-interaktion ----
  breakBlock(hit) {
    const id = this.world.getBlock(hit.x, hit.y, hit.z);
    if (!id || BLOCKS[id].hardness === Infinity) return;
    this.world.setBlock(hit.x, hit.y, hit.z, 0);
    if (this.renderer) this.renderer.spawnBreakParticles(hit.x, hit.y, hit.z, id, 16);
    this.sfx.breakBlock(materialOf(id, BLOCKS));
    if (this.player.mode === 'survival') {
      const drop = BLOCKS[id].drop;
      if (drop) {
        this.inventory.addItem(drop, 1);
        this.sfx.pickup();
        this.ui.refreshHotbar();
      }
    }
    this.player.swing = 1;
  }

  placeBlock() {
    const hit = this.target;
    if (!hit || !this.inventory || this.targetMob) return;
    const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
    if (py < 0 || py >= 64) return;
    const existing = this.world.getBlock(px, py, pz);
    if (existing !== 0 && !BLOCKS[existing].liquid) return;
    const item = this.inventory.selectedItem();
    if (!item) return;
    const def = BLOCKS[item.id];
    if (!def || !def.placeable) return;
    // Placer ikke inde i spilleren
    if (def.solid) {
      const a = this.player.aabb();
      if (a.max[0] > px && a.min[0] < px + 1 &&
          a.max[1] > py && a.min[1] < py + 1 &&
          a.max[2] > pz && a.min[2] < pz + 1) return;
    }
    if (this.world.setBlock(px, py, pz, item.id)) {
      this.inventory.consumeSelected();
      this.sfx.place();
      this.player.swing = 1;
      this.ui.refreshHotbar();
    }
  }

  attackMob(mob, dir) {
    const dmg = this.player.mode === 'creative' ? 10 : 2;
    mob.damage(dmg, this, dir);
    this.player.swing = 1;
    this.sfx.dig('stone');
  }

  onMobDeath(mob) {
    if (this.renderer) {
      const tileIdx = this.atlas.tileIndex[mob.def.parts[0].tile] ?? 0;
      this.renderer.spawnTileParticles(
        mob.pos[0], mob.pos[1] + mob.def.height * 0.5, mob.pos[2], tileIdx, 22, mob.def.width * 0.6);
    }
    this.sfx.breakBlock('leaves');
  }

  updateTargeting(dt) {
    const eye = this.player.getEye();
    const dir = this.player.getLookDir();
    const hit = this.world.raycast(eye, dir, 5.5);
    this.target = hit;
    const mobHit = this.mobs ? this.mobs.raycastMobs(eye, dir, 5.5) : null;
    this.targetMob = (mobHit && (!hit || mobHit.t < hit.t)) ? mobHit.mob : null;

    // Hold højre museknap for at placere flere
    if (this.mouseRight && this.elapsed - this.lastPlaceTime > 0.22) {
      this.lastPlaceTime = this.elapsed;
      this.placeBlock();
    }

    if (this.mouseLeft && this.state === 'playing') {
      // Angrib mob først (hvis den er nærmere end blokken)
      if (this.targetMob) {
        if (this.elapsed - this.lastMobAttack > 0.35) {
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
          this.breakProgress += dt / def.hardness;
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

  // ---- Dag/nat ----
  updateSky(dt) {
    if (this.state === 'playing') {
      this.timeOfDay = (this.timeOfDay + dt / this.dayLength) % 1;
    }
    const a = (this.timeOfDay - 0.25) * Math.PI * 2;
    let sunDir = [Math.cos(a), Math.sin(a), 0.35];
    const l = Math.hypot(sunDir[0], sunDir[1], sunDir[2]);
    sunDir = [sunDir[0] / l, sunDir[1] / l, sunDir[2] / l];
    const day = smoothstep(-0.12, 0.25, sunDir[1]);
    this.sky = {
      sunDir, day,
      timeOfDay: this.timeOfDay,
      fogNear: this.renderDist * 16 * 0.5,
      fogFar: this.renderDist * 16 * 0.95,
    };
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
    if (this.renderer && this.world) {
      try {
        this.renderer.render(this);
      } catch (e) {
        window.__errors.push('Render: ' + (e.stack || e.message));
        const el = document.getElementById('err');
        el.textContent = window.__errors.slice(-6).join('\n');
        el.style.display = 'block';
        this.renderer = null; // stop gentagne fejl
      }
    }
  };

  update(dt) {
    this.updateSky(dt);
    if (!this.world) return;

    if (this.state === 'playing' && this.player) {
      const input = this.readInput();
      this.sprinting = input.sprint && (input.forward || input.back || input.left || input.right);
      this.world.update(this.player.pos[0], this.player.pos[2], this.renderDist, 10);
      this.player.update(dt, input);

      // Footsteps
      if (this.player.walkDist > 1.9) {
        this.player.walkDist = 0;
        const below = this.world.getBlock(
          Math.floor(this.player.pos[0]),
          Math.floor(this.player.pos[1] - 0.2),
          Math.floor(this.player.pos[2]));
        if (below) this.sfx.step(materialOf(below, BLOCKS));
      }
      // Splash når man hopper i vand
      if (this.player.inWater && !this.wasInWater) this.sfx.splash();
      this.wasInWater = this.player.inWater;

      // Mobs
      if (this.mobs) this.mobs.update(dt, this);

      this.updateTargeting(dt);

      // Autosave
      this.saveTimer += dt;
      if (this.saveTimer > 15) { this.saveTimer = 0; saveGame(this); }
    } else {
      // Stream stadig verden i baggrunden så den er klar
      this.world.update(this.player.pos[0], this.player.pos[2], this.renderDist, 5);
    }

    if (this.renderer) this.renderer.updateParticles(dt, this.world);

    // Debug-tekst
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
    const biome = this.world.gen.biomeAt(Math.floor(p.pos[0]), Math.floor(p.pos[2]));
    const hours = this.timeOfDay * 24;
    const hh = String(Math.floor(hours)).padStart(2, '0');
    const mm = String(Math.floor((hours % 1) * 60)).padStart(2, '0');
    const t = this.target;
    const lines = [
      `MC2  ${this.fps.toFixed(0)} fps`,
      `XYZ: ${p.pos[0].toFixed(2)} / ${p.pos[1].toFixed(2)} / ${p.pos[2].toFixed(2)}`,
      `Chunk: ${cx}, ${cz}   Biome: ${biome}`,
      `Mode: ${p.mode}${p.flying ? ' (flyver)' : ''}  Tid: ${hh}:${mm}`,
      `Seed: ${this.world.seed}`,
      t ? `Kigger på: ${BLOCKS[t.id].name} (${t.x}, ${t.y}, ${t.z})` : 'Kigger på: -',
      this.targetMob ? `Mob: ${this.targetMob.def.name} (${this.targetMob.health} hp)` : '',
      `Chunks: ${this.world.chunks.size}  Mobs: ${this.mobs ? this.mobs.mobs.length : 0}  Partikler: ${this.renderer ? this.renderer.particles.length : 0}`,
    ];
    this.ui.updateDebug(lines.filter(Boolean).join('\n'));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.game = new Game();
    // Debug/test-hook
    window.MC2 = { Mob, MOB_TYPES };
  } catch (e) {
    window.__errors.push('Init: ' + (e.stack || e.message));
    const el = document.getElementById('err');
    el.textContent = window.__errors.join('\n');
    el.style.display = 'block';
  }
});
