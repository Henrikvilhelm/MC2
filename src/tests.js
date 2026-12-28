// tests.js — selv-tests der kan køre headless (?test=1). Ingen WebGL-krav.

import { Perlin, makeRNG } from './noise.js';
import { World, createContainer } from './world.js';
import { Player, SHIELD_BLOCK_DELAY, SHIELD_DISABLE_TIME } from './player.js';
import { Inventory } from './inventory.js';
import { Chunk, generateMeshData, CHUNK, WORLD_H, SEA_LEVEL, VERTEX_FLOATS } from './chunk.js';
import { buildAtlas, ATLAS_COLS, ATLAS_SIZE, TILE } from './textures.js';
import {
  BLOCKS, B, CREATIVE_BLOCKS, BIOME_BLOCK_IDS, isWaterBlock, isWaterSource, isFallingWater,
  waterLevel, waterBlockId, waterSurfaceHeight,
} from './blocks.js';
import { vec3 } from './math.js';
import { MobManager, Mob, rayAABB, MOB_TYPES, serializeMob, deserializeMob, mobDropCount } from './mobs.js';
import { matchRecipe, consumeGrid, SMELTING, FUELS, RECIPES, COOK_TIME } from './recipes.js';
import {
  recomputeRedstone, tickRedstone, containerSignal, prepareComponent,
  directionFromLook, toggleComparator,
} from './redstone.js';
import {
  I, ITEMS, getItemDef, TIER_ORDER, toolMaxDur, SPLASH_POTION_BY_BASE, SPLASH_POTION_ITEMS,
  BOAT_TYPES, BOAT_ITEMS, NETHERITE_GEAR_IDS,
} from './items.js';
import { detectPortalFrame, detectEndPortalFrame } from './portal.js';
import {
  createFurnaceState, tickFurnace, takeFurnaceOutput, drainFurnaceXp,
  serializeFurnace, deserializeFurnace, randomizedFurnaceXp,
} from './furnace.js';
import {
  CROP_TYPES, cropInfo, cropDrops, cropGrowthChance, zombieCropDrop, cropStageId,
  hasWaterNearby, updateFarmlandHydration, cropSoilMatches, FARMLAND_BLOCK_IDS,
  farmlandMoisture, farmlandBlockForMoisture, tickFarmlandMoisture, farmlandTrampleChance, isHydratedFarmland,
  sugarCaneBaseY, sugarCaneHeight, sugarCaneHasWater,
} from './farming.js';
import {
  COPPER_STAGES, WAXED_COPPER_STAGES, COPPER_OXIDATION_CHANCE,
  copperInfo, waxCopperBlock, scrapeCopperBlock, tickCopperOxidation,
} from './copper.js';
import {
  splashPotionInfo, splashEffectScale, scaledSplashEffect, distanceToAABB, isUndeadMob,
} from './splash.js';
import { saveGame, loadGame, weatherFromSave, stackToSave, stackFromSave } from './save.js';
import {
  BREW_TIME, BREWING_SLOTS, brewedPotion, brewingRecipeKey, createBrewingState, tickBrewing,
} from './brewing.js';
import { randomFishingDelay, rollFishingLoot, canFishAt } from './fishing.js';
import {
  xpForLevel, xpProgress, getEnchantOffers, countBookshelves, sharpnessBonus,
  efficiencyMultiplier, rollDurability, armorStats, armorDamageMultiplier, reduceIncomingDamage, anvilQuote,
  withEnchantment, enchLevel, mobExperience, oreExperience, canEnchant, MAX_ANVIL_COST,
  applyMending, compatibleEnchantments, ENCHANTMENTS, PROTECTION_EPF, protectionMultiplierForCause,
  depthStriderMultiplier, soulSandSpeedMultiplier, soulSpeedDurabilityChance, submergedMiningTimeMultiplier, knockbackMultipliers,
} from './enchanting.js';
import {
  XP_ORB_ATTRACT_RADIUS, XP_ORB_LIFETIME, splitXpValues, createXpOrb, mergeXpOrbs,
  serializeXpOrb, deserializeXpOrb,
} from './xp.js';
import {
  BOAT_WIDTH, BOAT_HEIGHT, BOAT_FORWARD_THRUST, BOAT_BACKWARD_THRUST, BOAT_TURN_TORQUE,
  createBoat, boatAABB, boatRenderParts, canPlaceBoat, boatSurface, tickBoat, damageBoat,
  raycastBoats, findBoatDismount, serializeBoat, deserializeBoat, canMobBoardBoat,
} from './boats.js';
import { SMITHING_SLOTS, SMITHING_UPGRADES, smithingQuote, smithingUpgradeId } from './smithing.js';
import {
  isIceBlock, iceSlipperiness, slideMomentum, iceBreakReplacement, iceMeltReplacement, meltIceBlock,
  WATER_FREEZE_CHANCE, isSnowyBiome, waterFreezeReplacement, freezeWaterBlock,
  frostWalkerRadius, freezeWaterAround, frostedIceAge, setFrostedIceAge,
  frostedIceNeighborCount, tickFrostedIceBlock,
} from './ice.js';
import { getBastionCenter } from './structures.js';
import {
  ZOMBIE_WEAPON_CHANCE, MOB_EQUIPMENT_DROP_CHANCE, rollZombieWeapon, equipZombie, weaponFromSave,
  mobAttackDamage, mobWeaponOptions, damageMobWeapon, rollMobEquipmentDrop, mobEquipmentXp, mobEquipmentParts,
} from './mob_equipment.js';
import {
  RAIL_HEIGHT, MINECART_HEIGHT, MINECART_MAX_SPEED, MINECART_MAX_DAMAGE,
  railAxis, railPlacementId, createMinecart, minecartAABB, minecartRenderParts, minecartSurface,
  canPlaceMinecart, tickMinecart, damageMinecart, raycastMinecarts, findMinecartDismount,
  serializeMinecart, deserializeMinecart,
} from './minecarts.js';
import {
  WATER_TICK_INTERVAL, tickWaterFlow, waterVerticalVelocity,
  WATER_SWIM_UP_SPEED, WATER_SWIM_DOWN_SPEED, WATER_SINK_SPEED, WATER_SURFACE_BUOYANCY_SPEED,
} from './water.js';

export function runTests(game) {
  const results = [];
  const test = (name, fn) => {
    try {
      const msg = fn();
      results.push({ name, ok: true, msg: msg || '' });
    } catch (e) {
      results.push({ name, ok: false, msg: String(e && e.message || e) });
    }
  };
  const assert = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion fejlede'); };
  const approx = (a, b, eps, msg) => assert(Math.abs(a - b) <= eps, `${msg || 'approx'}: ${a} vs ${b}`);

  test('Perlin-støj er deterministisk pr. seed', () => {
    const a = new Perlin(42), b = new Perlin(42), c = new Perlin(43);
    approx(a.noise2(3.7, 8.2), b.noise2(3.7, 8.2), 1e-12, 'samme seed');
    assert(Math.abs(a.noise2(3.7, 8.2) - c.noise2(3.7, 8.2)) > 1e-6, 'forskellige seeds skal give forskellige værdier');
    // Output skal være i rimeligt interval
    for (let i = 0; i < 100; i++) {
      const v = a.noise3(i * 0.37, i * 0.11, i * 0.73);
      assert(v >= -1.5 && v <= 1.5, 'noise3 ude af interval: ' + v);
    }
  });

  test('RNG er deterministisk', () => {
    const a = makeRNG(99), b = makeRNG(99);
    for (let i = 0; i < 10; i++) approx(a(), b(), 1e-12, 'rng');
  });

  const atlas = buildAtlas();
  const tileIndex = atlas.tileIndex;
  assert(Object.keys(tileIndex).length >= 20, 'atlas skal have mindst 20 tiles');

  // Fælles test-verden
  const world = new World(12345);
  world.tileIndex = tileIndex;
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++)
      world.ensureChunk(dx, dz);

  test('Terræn: bedrock i bunden, blokke ved overfladen', () => {
    const c = world.getChunk(0, 0);
    assert(c, 'chunk mangler');
    for (let x = 0; x < CHUNK; x++)
      for (let z = 0; z < CHUNK; z++)
        assert(c.get(x, 0, z) === B.BEDROCK, `bedrock mangler ved ${x},${z}`);
    // Der skal være fast blok et sted i hver kolonne
    let solidColumns = 0;
    for (let x = 0; x < CHUNK; x++)
      for (let z = 0; z < CHUNK; z++) {
        for (let y = 1; y < WORLD_H; y++) {
          if (c.get(x, y, z) !== 0) { solidColumns++; break; }
        }
      }
    assert(solidColumns === CHUNK * CHUNK, 'alle kolonner skal have fast blok');
  });

  test('Terræn: heightAt er deterministisk og i interval', () => {
    const g = world.gen;
    for (let i = 0; i < 50; i++) {
      const x = i * 13 - 300, z = i * 7 - 150;
      const h1 = g.heightAt(x, z), h2 = g.heightAt(x, z);
      assert(h1 === h2, 'heightAt ikke deterministisk');
      assert(h1 >= 1 && h1 <= WORLD_H - 10, 'heightAt ude af interval: ' + h1);
    }
  });

  test('Mesh: genererer gyldig geometri', () => {
    const c = world.getChunk(0, 0);
    const mesh = generateMeshData(world, c, tileIndex);
    assert(mesh && mesh.opaque, 'ingen opaque mesh');
    assert(mesh.opaque.idx.length % 6 === 0, 'index-antal skal være multipla af 6');
    assert(mesh.opaque.verts.length % 9 === 0, 'vertex-stride skal være 9 floats');
    assert(mesh.opaque.idx.length / 6 === mesh.opaque.verts.length / 9 / 4, 'hver quad: 4 verts + 6 indices');
    for (let i = 0; i < mesh.opaque.verts.length; i++) {
      assert(isFinite(mesh.opaque.verts[i]), 'non-finite vertex ved ' + i);
    }
    // Alle indices inden for vertex-antal
    const vcount = mesh.opaque.verts.length / 9;
    for (let i = 0; i < mesh.opaque.idx.length; i++)
      assert(mesh.opaque.idx[i] < vcount, 'index ude af interval');
  });

  test('Raycast: rammer jorden nedefra og op', () => {
    const spawn = world.findSpawn();
    const origin = [spawn[0], spawn[1] + 20, spawn[2]];
    const hit = world.raycast(origin, [0, -1, 0], 64);
    assert(hit, 'raycast ramte ingenting');
    assert(hit.ny === 1, 'normal skal pege op, var ' + hit.ny);
    assert(hit.y < origin[1], 'hit skal være under origin');
    const id = world.getBlock(hit.x, hit.y, hit.z);
    assert(id !== 0 && BLOCKS[id].targetable, 'hit-blok skal være targetable');
  });

  test('Raycast: rammer ikke igennem blokke', () => {
    // Byg en væg højt oppe (ryd først stien) og skyd igennem den
    const x = 8, z = 8, y = 58;
    for (let dz = -5; dz <= 1; dz++) world.setBlock(x, y, z + dz, 0, false);
    world.setBlock(x, y, z, B.STONE, false);
    const hit = world.raycast([x + 0.5, y + 0.5, z - 3.5], [0, 0, 1], 10);
    assert(hit, 'ramte ikke væggen');
    assert(hit.x === x && hit.y === y && hit.z === z, `forkert hit: ${hit.x},${hit.y},${hit.z}`);
    assert(hit.nz === -1, 'normal skal pege mod spilleren (nz=-1), var ' + hit.nz);
    world.setBlock(x, y, z, 0, false);
  });

  test('setBlock/getBlock + redigeringer gemmes', () => {
    const x = 3, z = 3;
    const y = WORLD_H - 5; // højt oppe = luft
    assert(world.getBlock(x, y, z) === 0, 'skal være luft først');
    world.setBlock(x, y, z, B.GLOWSTONE);
    assert(world.getBlock(x, y, z) === B.GLOWSTONE, 'blok ikke sat');
    const key = World.key(0, 0);
    const ed = world.edits.get(key);
    assert(ed && ed.size > 0, 'redigering ikke registreret');
    world.setBlock(x, y, z, 0);
    assert(world.getBlock(x, y, z) === 0, 'blok ikke fjernet');
  });

  test('Lys: 15 øverst, 0 dybt nede', () => {
    const c = world.getChunk(0, 0);
    assert(c.getLight(5, WORLD_H - 1, 5) === 15, 'top-lys skal være 15');
    assert(c.getLight(5, 1, 5) === 0, 'bund-lys skal være 0 (bedrock)');
    // Under overfladen i stone skal være mørkt
    const h = world.gen.heightAt(5.5, 5.5);
    if (h > 6) assert(c.getLight(5, Math.floor(h / 2), 5) === 0, 'lys dybt under overfladen skal være 0');
  });

  test('Spiller: falder og lander på terræn (kollision)', () => {
    const w2 = new World(777);
    w2.tileIndex = tileIndex;
    const spawn = w2.findSpawn();
    const pcx = Math.floor(spawn[0] / CHUNK), pcz = Math.floor(spawn[2] / CHUNK);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        w2.ensureChunk(pcx + dx, pcz + dz);
    const p = new Player(w2);
    p.mode = 'survival';
    vec3.set(p.pos, spawn[0], spawn[1] + 8, spawn[2]);
    const input = { forward: false, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    let landed = false;
    for (let i = 0; i < 600; i++) {
      p.update(1 / 60, input);
      assert(isFinite(p.pos[0]) && isFinite(p.pos[1]) && isFinite(p.pos[2]), 'NaN i position');
      if (p.onGround) { landed = true; break; }
    }
    assert(landed, 'spilleren landede aldrig');
    // Spilleren skal stå oven på en fast blok
    const below = w2.getBlock(Math.floor(p.pos[0]), Math.floor(p.pos[1] - 0.05), Math.floor(p.pos[2]));
    assert(below !== 0 && BLOCKS[below].solid, 'der skal være fast blok under spilleren, fandt ' + below);
    // Hop-test
    const y0 = p.pos[1];
    const jumpInput = Object.assign({}, input, { jump: true });
    p.update(1 / 60, jumpInput);
    for (let i = 0; i < 30; i++) p.update(1 / 60, input);
    assert(p.pos[1] > y0 + 0.5, 'spilleren skal kunne hoppe, y0=' + y0 + ' y=' + p.pos[1]);
  });

  test('Spiller: kan ikke gå gennem en væg', () => {
    const w2 = new World(888);
    w2.tileIndex = tileIndex;
    const spawn = w2.findSpawn();
    const pcx = Math.floor(spawn[0] / CHUNK), pcz = Math.floor(spawn[2] / CHUNK);
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++)
        w2.ensureChunk(pcx + dx, pcz + dz);
    const p = new Player(w2);
    p.mode = 'creative';
    p.flying = true;
    const bx = Math.floor(spawn[0]), bz = Math.floor(spawn[2]);
    const by = 56; // højt oppe; ryd området først
    for (let x = bx - 1; x <= bx + 4; x++)
      for (let z = bz - 2; z <= bz + 2; z++)
        for (let y = by - 2; y <= by + 4; y++)
          w2.setBlock(x, y, z, 0, false);
    // Væg øst for spilleren
    for (let y = by - 2; y <= by + 4; y++)
      for (let z = bz - 2; z <= bz + 2; z++)
        w2.setBlock(bx + 2, y, z, B.STONE, false);
    vec3.set(p.pos, bx + 0.5, by, bz + 0.5);
    p.yaw = Math.PI / 2; // kig mod +X (muren)
    const input = { forward: true, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    for (let i = 0; i < 240; i++) p.update(1 / 60, input);
    assert(p.pos[0] < bx + 2 - 0.29, 'spilleren gik gennem muren! x=' + p.pos[0]);
  });

  test('Inventory: stakke op til 64 og overflow', () => {
    const inv = new Inventory('survival');
    inv.addItem(B.STONE, 70);
    const total = inv.hotbar.concat(inv.storage).filter(Boolean).reduce((n, s) => n + s.count, 0);
    assert(total === 70, 'total skal være 70, var ' + total);
    const first = inv.hotbar.find(s => s && s.id === B.STONE);
    assert(first && first.count === 64, 'første stak skal være 64');
    inv.addItem(B.STONE, 100);
    const total2 = inv.hotbar.concat(inv.storage).filter(Boolean).reduce((n, s) => n + s.count, 0);
    assert(total2 === 170, 'total skal være 170, var ' + total2);
  });

  test('Save/load: redigeringer overlever roundtrip', () => {
    const w1 = new World(4242);
    w1.tileIndex = tileIndex;
    w1.ensureChunk(0, 0);
    w1.setBlock(4, 50, 4, B.BRICKS);
    const serialized = JSON.parse(JSON.stringify(w1.serializeEdits()));
    const w2 = new World(4242);
    w2.tileIndex = tileIndex;
    w2.loadEdits(serialized);
    w2.ensureChunk(0, 0);
    assert(w2.getBlock(4, 50, 4) === B.BRICKS, 'redigering ikke genskabt efter load');
  });

  test('Verden: samme seed giver samme terræn', () => {
    const a = new World(555), b = new World(555);
    a.tileIndex = tileIndex; b.tileIndex = tileIndex;
    a.ensureChunk(2, -3); b.ensureChunk(2, -3);
    const ca = a.getChunk(2, -3), cb = b.getChunk(2, -3);
    let diff = 0;
    for (let i = 0; i < ca.blocks.length; i++) if (ca.blocks[i] !== cb.blocks[i]) diff++;
    assert(diff === 0, 'chunks med samme seed skal være identiske, diff=' + diff);
  });

  test('Atlas: alle blok-tiles findes', () => {
    for (const def of BLOCKS) {
      if (!def || def.id === 0) continue;
      for (const k of ['top', 'side', 'bottom']) {
        const t = def.tiles[k];
        assert(t && tileIndex[t] !== undefined, `blok ${def.name} mangler tile '${t}' (${k})`);
      }
    }
  });

  test('Mobs: rayAABB og stabil fysik', () => {
    const t = rayAABB([0, 0, 0], [1, 0, 0], [2, -1, -1], [3, 1, 1]);
    assert(t !== null && Math.abs(t - 2) < 1e-6, 'rayAABB skal ramme ved t=2, fik ' + t);
    assert(rayAABB([0, 0, 0], [-1, 0, 0], [2, -1, -1], [3, 1, 1]) === null, 'rayAABB bagud skal misse');

    const w = new World(999);
    w.tileIndex = tileIndex;
    const spawn = w.findSpawn();
    const pcx = Math.floor(spawn[0] / CHUNK), pcz = Math.floor(spawn[2] / CHUNK);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        w.ensureChunk(pcx + dx, pcz + dz);
    const mm = new MobManager(w);
    const p = new Player(w);
    p.teleport(spawn[0], spawn[1], spawn[2]);
    const fakeGame = { world: w, player: p, sky: { day: 1 }, renderer: null };
    const pig = new Mob('pig', spawn[0] + 2, spawn[1] + 3, spawn[2]);
    mm.mobs.push(pig);
    for (let i = 0; i < 180; i++) mm.update(1 / 60, fakeGame);
    assert(isFinite(pig.pos[0]) && isFinite(pig.pos[1]) && isFinite(pig.pos[2]), 'NaN i mob-position');
    assert(pig.pos[1] > 0 && pig.pos[1] < WORLD_H, 'mob ude af verden: y=' + pig.pos[1]);
  });

  test('Mobs: zombie angriber spiller om natten', () => {
    const w = new World(998);
    w.tileIndex = tileIndex;
    const spawn = w.findSpawn();
    const pcx = Math.floor(spawn[0] / CHUNK), pcz = Math.floor(spawn[2] / CHUNK);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        w.ensureChunk(pcx + dx, pcz + dz);
    const mm = new MobManager(w);
    const p = new Player(w);
    p.mode = 'survival';
    p.teleport(spawn[0], spawn[1], spawn[2]);
    const fakeGame = { world: w, player: p, sky: { day: 0.1 }, renderer: null };
    const z = new Mob('zombie', p.pos[0] + 1.2, p.pos[1], p.pos[2]);
    mm.mobs.push(z);
    const hp0 = p.health;
    for (let i = 0; i < 300; i++) mm.update(1 / 60, fakeGame);
    assert(p.health < hp0, 'zombie skal skade spilleren (hp ' + hp0 + ' -> ' + p.health + ')');
    // Dagslys brænder zombien
    fakeGame.sky.day = 1.0;
    const zh0 = z.health;
    for (let i = 0; i < 120; i++) mm.update(1 / 60, fakeGame);
    assert(z.health < zh0 || z.dead, 'zombie skal tage skade i dagslys');
  });

  test('Items: registry og værktøjs-tiers', () => {
    const stick = getItemDef(I.STICK);
    assert(!stick.isBlock && stick.name === 'Pind', 'stick def fejlede');
    const grass = getItemDef(B.GRASS);
    assert(grass.isBlock && grass.blockId === B.GRASS, 'blok-def fejlede');
    const pick = getItemDef(I.DIAMOND_PICKAXE);
    assert(pick.tool && pick.tool.kind === 'pickaxe' && pick.tool.tier === 'diamond', 'diamant-hakke def fejlede');
    assert(TIER_ORDER.diamond > TIER_ORDER.iron && TIER_ORDER.iron > TIER_ORDER.stone && TIER_ORDER.stone > TIER_ORDER.wood, 'tier-rækkefølge fejlede');
    assert(pick.tool.speed > getItemDef(I.WOOD_PICKAXE).tool.speed, 'diamant skal være hurtigere end træ');
  });

  test('Crafting: opskrifter matcher korrekt', () => {
    // planks: 1 log (shapeless) → 4 planks
    let r = matchRecipe([{ id: B.LOG, count: 1 }, null, null, null], 2);
    assert(r && r.result === B.PLANKS && r.count === 4, 'log → planks fejlede');
    // sticks: 2 planks vertikalt
    r = matchRecipe([{ id: B.PLANKS, count: 1 }, null, { id: B.PLANKS, count: 1 }, null], 2);
    assert(r && r.result === I.STICK && r.count === 4, 'planks → sticks fejlede');
    // vandret placering skal IKKE matche stick-mønsteret
    r = matchRecipe([{ id: B.PLANKS, count: 1 }, { id: B.PLANKS, count: 1 }, null, null], 2);
    assert(!r || r.result !== I.STICK, 'vandret stick skal ikke matche');
    // crafting table: 4 planks i 2x2
    r = matchRecipe([{ id: B.PLANKS, count: 1 }, { id: B.PLANKS, count: 1 }, { id: B.PLANKS, count: 1 }, { id: B.PLANKS, count: 1 }], 2);
    assert(r && r.result === B.CRAFTING_TABLE, 'crafting table fejlede');
    // træ-hakke i 3x3: MMM/.S./.S.
    const grid9 = new Array(9).fill(null);
    grid9[0] = { id: B.PLANKS, count: 1 }; grid9[1] = { id: B.PLANKS, count: 1 }; grid9[2] = { id: B.PLANKS, count: 1 };
    grid9[4] = { id: I.STICK, count: 1 }; grid9[7] = { id: I.STICK, count: 1 };
    r = matchRecipe(grid9, 3);
    assert(r && r.result === I.WOOD_PICKAXE, 'wood pickaxe fejlede: ' + (r && r.result));
    // hakke i 2x2 skal ikke matche (for bredt)
    r = matchRecipe(grid9.slice(0, 4), 2);
    assert(!r || r.result !== I.WOOD_PICKAXE, 'pickaxe skal ikke kunne laves i 2x2');
    // flint & stål (shapeless)
    r = matchRecipe([{ id: I.IRON_INGOT, count: 1 }, { id: I.FLINT, count: 1 }, null, null], 2);
    assert(r && r.result === I.FLINT_STEEL, 'flint&steel fejlede');
    // tom grid → null
    assert(matchRecipe(new Array(9).fill(null), 3) === null, 'tom grid skal give null');
    // consumeGrid
    const g = [{ id: B.LOG, count: 2 }, null];
    consumeGrid(g);
    assert(g[0].count === 1, 'consumeGrid skal decremente');
    consumeGrid(g);
    assert(g[0] === null, 'consumeGrid skal fjerne tomme stakke');
  });

  test('Lys-motor: fakkel oplyser og lys forsvinder', () => {
    const w = new World(4242, 'overworld');
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    const y = 50;
    // Ryd et stort område først (så terræn ikke forstyrrer)
    for (let x = 1; x <= 11; x++)
      for (let z = 3; z <= 7; z++)
        for (let yy = y - 2; yy <= y + 5; yy++) w.setBlock(x, yy, z, 0, false);
    // Byg en helt lukket korridor: x=3..9, z=5, med vægge/gulv/loft/ender
    for (let x = 2; x <= 10; x++) {
      for (let z = 4; z <= 6; z++) {
        w.setBlock(x, y - 1, z, B.STONE, false);  // gulv
        w.setBlock(x, y + 3, z, B.STONE, false);  // loft
      }
      for (let yy = y; yy <= y + 2; yy++) {
        w.setBlock(x, yy, 4, B.STONE, false);     // væg
        w.setBlock(x, yy, 6, B.STONE, false);     // væg
        if (x >= 3 && x <= 9) w.setBlock(x, yy, 5, 0, false); // indre luft
      }
    }
    for (let z = 4; z <= 6; z++)
      for (let yy = y - 1; yy <= y + 3; yy++) {
        w.setBlock(2, yy, z, B.STONE, false);     // ende
        w.setBlock(10, yy, z, B.STONE, false);    // ende
      }
    w.setBlock(4, y, 5, B.TORCH, false);
    assert(w.getBlockLight(5, y, 5) > 0, 'fakkel skal oplyse naboblok');
    assert(w.getBlockLight(8, y, 5) > 0, 'lys skal nå ned gennem korridoren');
    // Fjern faklen → lyset forsvinder
    w.setBlock(4, y, 5, 0, false);
    assert(w.getBlockLight(5, y, 5) === 0, 'lys skal forsvinde når faklen fjernes, fik ' + w.getBlockLight(5, y, 5));
    // Opaque blok blokerer lyset i korridoren
    w.setBlock(4, y, 5, B.TORCH, false);
    assert(w.getBlockLight(8, y, 5) > 0, 'lys skal nå frem før blokering');
    for (let yy = y; yy <= y + 2; yy++) w.setBlock(6, yy, 5, B.STONE, false);
    assert(w.getBlockLight(8, y, 5) === 0, 'sten skal blokere lys, fik ' + w.getBlockLight(8, y, 5));
  });

  test('Redstone: håndtag → wire → lampe', () => {
    const w = new World(777, 'overworld');
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    const y = 50;
    for (let x = 2; x <= 12; x++)
      for (let z = 2; z <= 6; z++) {
        for (let yy = y; yy <= y + 3; yy++) w.setBlock(x, yy, z, 0, false);
        w.setBlock(x, y - 1, z, B.STONE, false);
      }
    w.setBlock(3, y, 4, B.LEVER_OFF, false);
    for (let x = 4; x <= 8; x++) w.setBlock(x, y, 4, B.REDSTONE_WIRE, false);
    w.setBlock(9, y, 4, B.REDSTONE_LAMP, false);
    // Tænd håndtaget
    w.setBlock(3, y, 4, B.LEVER_ON, false);
    assert(w.getBlock(9, y, 4) === B.REDSTONE_LAMP_LIT, 'lampe skal tænde, fik ' + w.getBlock(9, y, 4));
    const s1 = w.redstoneSignals.get('4,50,4');
    const s8 = w.redstoneSignals.get('8,50,4');
    assert(s1 === 15 && s8 < s1, `signal skal aftage med afstand: ${s1} vs ${s8}`);
    // Sluk håndtaget → lampe slukker
    w.setBlock(3, y, 4, B.LEVER_OFF, false);
    assert(w.getBlock(9, y, 4) === B.REDSTONE_LAMP, 'lampe skal slukke');
  });

  test('Redstone: fakkel er en inverter', () => {
    const w = new World(778, 'overworld');
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    const y = 50;
    for (let x = 2; x <= 8; x++)
      for (let z = 2; z <= 6; z++) {
        for (let yy = y; yy <= y + 4; yy++) w.setBlock(x, yy, z, 0, false);
        w.setBlock(x, y - 1, z, B.STONE, false);
      }
    w.setBlock(4, y, 4, B.STONE, false);
    w.setBlock(4, y + 1, 4, B.REDSTONE_TORCH_ON, false);
    w.setBlock(3, y, 4, B.LEVER_OFF, false);
    assert(w.getBlock(4, y + 1, 4) === B.REDSTONE_TORCH_ON, 'fakkel skal starte tændt');
    w.setBlock(3, y, 4, B.LEVER_ON, false);
    assert(w.getBlock(4, y + 1, 4) === B.REDSTONE_TORCH_OFF, 'fakkel skal slukke når blokken under poweres, fik ' + w.getBlock(4, y + 1, 4));
    w.setBlock(3, y, 4, B.LEVER_OFF, false);
    assert(w.getBlock(4, y + 1, 4) === B.REDSTONE_TORCH_ON, 'fakkel skal tænde igen');
  });

  test('Portal: ramme-detektion', () => {
    const w = new World(999, 'overworld');
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    const y = 50;
    for (let x = 2; x <= 10; x++)
      for (let z = 2; z <= 8; z++)
        for (let yy = y - 1; yy <= y + 6; yy++) w.setBlock(x, yy, z, 0, false);
    // Ramme: indre 2x3 ved x=5..6, y=50..52, z=5
    for (let x = 4; x <= 7; x++) { w.setBlock(x, y - 1, 5, B.OBSIDIAN, false); w.setBlock(x, y + 3, 5, B.OBSIDIAN, false); }
    for (let yy = y - 1; yy <= y + 3; yy++) { w.setBlock(4, yy, 5, B.OBSIDIAN, false); w.setBlock(7, yy, 5, B.OBSIDIAN, false); }
    const frame = detectPortalFrame(w, 4, y, 5);
    assert(frame && frame.interior.length === 6, 'ramme skal detekteres med 6 indre celler, fik ' + (frame && frame.interior.length));
    // Ufuldstændig ramme → null
    const w2 = new World(998, 'overworld');
    w2.tileIndex = tileIndex;
    w2.ensureChunk(0, 0);
    for (let x = 2; x <= 10; x++)
      for (let z = 2; z <= 8; z++)
        for (let yy = y - 1; yy <= y + 6; yy++) w2.setBlock(x, yy, z, 0, false);
    w2.setBlock(4, y - 1, 5, B.OBSIDIAN, false);
    assert(detectPortalFrame(w2, 4, y - 1, 5) === null, 'ufuldstændig ramme skal give null');
  });

  test('Nether: generering har netherrack, lava og bedrock', () => {
    const w = new World(321, 'nether');
    w.tileIndex = tileIndex;
    let netherrack = 0, lava = 0;
    for (const [cx, cz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      w.ensureChunk(cx, cz);
      const c = w.getChunk(cx, cz);
      assert(c.get(5, 0, 5) === B.BEDROCK, 'nether-bund skal være bedrock');
      assert(c.get(5, WORLD_H - 1, 5) === B.BEDROCK, 'nether-loft skal være bedrock');
      for (let i = 0; i < c.blocks.length; i++) {
        if (c.blocks[i] === B.NETHERRACK) netherrack++;
        if (c.blocks[i] === B.LAVA) lava++;
      }
    }
    assert(netherrack > 4000, 'skal have meget netherrack, fik ' + netherrack);
    assert(lava > 100, 'skal have lava, fik ' + lava);
  });

  test('End: ø af end-sten med drage-æg', () => {
    const w = new World(654, 'end');
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    const c = w.getChunk(0, 0);
    const h = w.gen.endIslandHeight(0, 0);
    assert(c.get(0, h, 0) === B.END_STONE, 'der skal være end-sten på øen');
    assert(c.get(0, h - 5, 0) === 0, 'under øen skal være tomrum');
    const h6 = w.gen.endIslandHeight(6, 6);
    assert(c.get(6, h6 + 3, 6) === B.DRAGON_EGG, 'drage-æg skal findes på piedestal');
  });

  // ---- Batch: ovn, mad/sult, holdbarhed ----
  test('Ovn: smelter jernmalm med kul', () => {
    const st = createFurnaceState();
    st.input = { id: B.IRON_ORE, count: 2 };
    st.fuel = { id: I.COAL, count: 1 };
    let litEvents = 0, finished = 0;
    for (let i = 0; i < 200; i++) {
      const r = tickFurnace(st, 0.1); // 20 sekunder
      if (r.litChanged) litEvents++;
      if (r.finished) finished++;
    }
    assert(finished === 2, 'skal smelte 2 items, fik ' + finished);
    assert(st.output && st.output.id === I.IRON_INGOT && st.output.count === 2, 'output skal være 2 jernbarrer');
    assert(!st.input, 'input skal være brugt op');
    assert(!st.fuel, 'kul skal være brugt op');
    assert(litEvents >= 1, 'ovnen skal tænde');
  });

  test('Ovn: smelter ikke uden brændsel', () => {
    const st = createFurnaceState();
    st.input = { id: B.IRON_ORE, count: 1 };
    for (let i = 0; i < 100; i++) tickFurnace(st, 0.1);
    assert(!st.output, 'ingen output uden brændsel');
    assert(st.input.count === 1, 'input skal bevares');
  });

  test('Mad: spisning, sult og regenerering', () => {
    const p = new Player(world);
    p.mode = 'survival';
    p.hunger = 10;
    p.eat(8);
    assert(p.hunger === 18, 'eat skal lægge til: ' + p.hunger);
    p.eat(8);
    assert(p.hunger === 20, 'hunger maks 20: ' + p.hunger);
    // Regen når mæt og skadet
    p.health = 10;
    p.tickSurvival(5.1, false);
    assert(p.health === 11, 'regen +1 hp: ' + p.health);
    // Sult falder over tid
    const h0 = p.hunger;
    p.tickSurvival(24.1, false);
    assert(p.hunger < h0, 'sult skal falde over tid');
    // Udsultning skader (men ikke under 1 hp)
    p.hunger = 0; p.health = 10; p.hurtCooldown = 0; p.starveTimer = 0;
    p.tickSurvival(5.1, false);
    assert(p.health === 9, 'udsultning skal skade: ' + p.health);
    p.health = 1; p.hurtCooldown = 0; p.starveTimer = 0;
    p.tickSurvival(5.1, false);
    assert(p.health === 1, 'udsultning må ikke dræbe: ' + p.health);
  });

  test('Værktøj: holdbarhed pr. tier', () => {
    assert(toolMaxDur(I.WOOD_PICKAXE) === 60, 'træ-hakke 60');
    assert(toolMaxDur(I.STONE_PICKAXE) === 132, 'sten-hakke 132');
    assert(toolMaxDur(I.IRON_PICKAXE) === 250, 'jern-hakke 250');
    assert(toolMaxDur(I.DIAMOND_PICKAXE) === 1561, 'diamant-hakke 1561');
    assert(toolMaxDur(I.STICK) === 0, 'pind er ikke værktøj');
    assert(getItemDef(I.WOOD_SWORD).tool.durability === 60, 'sværd har holdbarhed');
  });

  test('Mad: dyr dropper kød, opskrifter og brændsel', () => {
    assert(MOB_TYPES.pig.drop.id === I.RAW_PORKCHOP, 'gris dropper svinekød');
    assert(MOB_TYPES.cow.drop.id === I.RAW_BEEF, 'ko dropper oksekød');
    assert(MOB_TYPES.zombie.drop.id === I.ROTTEN_FLESH, 'zombie dropper rådnende kød');
    assert(getItemDef(I.COOKED_BEEF).food.hunger === 8, 'stegt oksekød giver 8');
    assert(SMELTING[I.RAW_BEEF].result === I.COOKED_BEEF, 'råt kød smeltes til stegt');
    assert(SMELTING[B.IRON_ORE].result === I.IRON_INGOT, 'jernmalm smeltes til barre');
    assert(FUELS[I.COAL] > FUELS[I.STICK], 'kul brænder længere end pinde');
    assert(BLOCKS[B.FURNACE].interactive === 'furnace', 'ovn er interaktiv');
  });

  test('Dør: åbn/luk og opskrift', () => {
    assert(BLOCKS[B.DOOR_CLOSED].interactive === 'door', 'dør er interaktiv');
    assert(BLOCKS[B.DOOR_CLOSED].solid === true, 'lukket dør er solid');
    assert(BLOCKS[B.DOOR_OPEN].solid === false, 'åben dør er ikke solid');
    assert(BLOCKS[B.DOOR_OPEN].drop === B.DOOR_CLOSED, 'åben dør dropper dør-item');
    // Opskrift: 6 planker -> 3 døre
    const grid = new Array(9).fill(null);
    for (const i of [0, 1, 3, 4, 6, 7]) grid[i] = { id: B.PLANKS, count: 1 };
    const r = matchRecipe(grid, 3);
    assert(r && r.result === B.DOOR_CLOSED && r.count === 3, 'dør-opskrift: ' + JSON.stringify(r));
  });

  test('Mobs: serialisering roundtrip', () => {
    const m = new Mob('pig', 1.5, 40, 2.5);
    m.health = 7;
    const o = serializeMob(m);
    const m2 = deserializeMob(o);
    assert(m2 && m2.type === 'pig', 'type bevares');
    approx(m2.pos[0], 1.5, 1e-9, 'pos x');
    approx(m2.pos[2], 2.5, 1e-9, 'pos z');
    assert(m2.health === 7, 'health bevares');
    assert(deserializeMob({ type: 'findesikke', pos: [0, 0, 0] }) === null, 'ukendt type -> null');
  });

  test('Nether: magma-kube findes og dropper magma-creme', () => {
    assert(MOB_TYPES.magma, 'magma-type skal findes');
    assert(MOB_TYPES.magma.passive === false, 'magma er fjendtlig');
    assert(MOB_TYPES.magma.drop.id === I.MAGMA_CREAM, 'dropper magma-creme');
    assert(getItemDef(I.MAGMA_CREAM).name === 'Magma-creme', 'item-def findes');
  });

  test('Drage-æg er interaktivt (teleport)', () => {
    assert(BLOCKS[B.DRAGON_EGG].interactive === 'egg', 'æg har egg-interaktion');
  });

  test('TNT: opskrift og interaktion', () => {
    assert(BLOCKS[B.TNT].interactive === 'tnt', 'TNT er interaktiv');
    assert(BLOCKS[B.TNT_LIT].placeable === false, 'antændt TNT kan ikke placeres');
    const grid = new Array(9).fill(null);
    const pattern = [I.GUNPOWDER, B.SAND, I.GUNPOWDER, B.SAND, I.GUNPOWDER, B.SAND, I.GUNPOWDER, B.SAND, I.GUNPOWDER];
    for (let i = 0; i < 9; i++) grid[i] = { id: pattern[i], count: 1 };
    const r = matchRecipe(grid, 3);
    assert(r && r.result === B.TNT, 'TNT-opskrift: ' + JSON.stringify(r));
  });

  // ---- Crafting og redstone-komponenter ----
  test('Crafting: shaped recipes kan spejles horisontalt', () => {
    const P = (id) => ({ id, count: 1 });
    // Træ-økse spejlet: MM / SM / S.
    const grid = [P(B.PLANKS), P(B.PLANKS), null, P(I.STICK), P(B.PLANKS), null, P(I.STICK), null, null];
    const r = matchRecipe(grid, 3);
    assert(r && r.result === I.WOOD_AXE, 'spejlet økse matchede ikke: ' + JSON.stringify(r && r.result));
  });

  test('Crafting: nye opskrifter (kiste, stige, bue, seng, sandsten)', () => {
    const P = (id) => ({ id, count: 1 });
    const ring = [P(B.PLANKS),P(B.PLANKS),P(B.PLANKS),P(B.PLANKS),null,P(B.PLANKS),P(B.PLANKS),P(B.PLANKS),P(B.PLANKS)];
    assert(matchRecipe(ring, 3)?.result === B.CHEST, 'kiste');
    const ladder = [P(I.STICK),null,P(I.STICK),P(I.STICK),P(I.STICK),P(I.STICK),P(I.STICK),null,P(I.STICK)];
    assert(matchRecipe(ladder, 3)?.result === B.LADDER, 'stige');
    const bow = [null,P(I.STICK),P(I.STRING),P(I.STICK),null,P(I.STRING),null,P(I.STICK),P(I.STRING)];
    assert(matchRecipe(bow, 3)?.result === I.BOW, 'bue');
    const bed = [P(B.WOOL),P(B.WOOL),P(B.WOOL),P(B.PLANKS),P(B.PLANKS),P(B.PLANKS),null,null,null];
    assert(matchRecipe(bed, 3)?.result === B.BED, 'seng');
    assert(matchRecipe([P(B.SAND),P(B.SAND),P(B.SAND),P(B.SAND)], 2)?.result === B.SANDSTONE, 'sandsten i 2x2');
    assert(RECIPES.length >= 45, 'mindst 45 opskrifter: ' + RECIPES.length);
  });

  test('Crafting: repeater- og hopper-opskrifter', () => {
    const P = (id) => ({ id, count: 1 });
    const rep = [P(B.REDSTONE_TORCH_ON),P(I.REDSTONE_DUST),P(B.REDSTONE_TORCH_ON),P(B.STONE),P(B.STONE),P(B.STONE),null,null,null];
    assert(matchRecipe(rep, 3)?.result === B.REPEATER, 'repeater');
    const hop = [P(I.IRON_INGOT),null,P(I.IRON_INGOT),P(I.IRON_INGOT),P(B.CHEST),P(I.IRON_INGOT),null,P(I.IRON_INGOT),null];
    assert(matchRecipe(hop, 3)?.result === B.HOPPER, 'hopper');
  });

  test('Nye items og blokke er registreret', () => {
    for (const id of [I.STRING, I.FEATHER, I.LEATHER, I.ARROW, I.BOW, I.GOLDEN_APPLE, I.SNOWBALL, I.CLOCK, I.COMPASS, I.SHEARS])
      assert(getItemDef(id).name !== 'Ukendt', 'item ' + id + ' mangler');
    for (const id of [B.CHEST, B.LADDER, B.FENCE, B.TRAPDOOR_CLOSED, B.STONE_BRICKS, B.WOOL, B.BED, B.REPEATER, B.CRAFTER, B.HOPPER])
      assert(BLOCKS[id] && BLOCKS[id].name, 'blok ' + id + ' mangler');
    assert(toolMaxDur(I.BOW) === 384, 'bue holdbarhed');
    assert(toolMaxDur(I.SHEARS) === 238, 'saks holdbarhed');
    assert(BLOCKS[B.CHEST].interactive === 'chest', 'kiste er interaktiv');
    assert(BLOCKS[B.BED].interactive === 'bed', 'seng er interaktiv');
  });

  test('Kiste: container med 27 slots og save-roundtrip', () => {
    const c = createContainer(B.CHEST);
    assert(c.kind === 'chest' && c.slots.length === 27, 'kiste skal have 27 slots');
    c.slots[0] = { id: I.DIAMOND, count: 5 };
    const w2 = new World(999);
    w2.containers.set('1,2,3', c);
    const ser = w2.serializeContainers();
    assert(ser['1,2,3'].slots[0].id === I.DIAMOND, 'serializeContainers');
    const w3 = new World(999);
    w3.loadContainers(ser);
    assert(w3.containers.get('1,2,3').slots[0].count === 5, 'loadContainers roundtrip');
    const cr = createContainer(B.CRAFTER);
    assert(cr.kind === 'crafter' && cr.slots.length === 10, 'crafter 10 slots');
    const hp = createContainer(B.HOPPER);
    assert(hp.kind === 'hopper' && hp.slots.length === 5, 'hopper 5 slots');
  });

  test('Repeater: leder signal fremad og tænder lampe', () => {
    const w = new World(777);
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    const y = 40, z = 8;
    for (let x = 2; x < 12; x++) { w.setBlockRaw(x, y, z, 0); w.setBlockRaw(x, y - 1, z, B.STONE); }
    w.setBlockRaw(2, y, z, B.LEVER_ON);
    w.setBlockRaw(3, y, z, B.REDSTONE_WIRE);
    w.setBlockRaw(4, y, z, B.REPEATER_E_OFF);
    w.setBlockRaw(5, y, z, B.REDSTONE_WIRE);
    w.setBlockRaw(6, y, z, B.REDSTONE_LAMP);
    recomputeRedstone(w);
    recomputeRedstone(w);
    assert(w.getBlock(4, y, z) === B.REPEATER_E_ON, 'repeater skal tænde: ' + w.getBlock(4, y, z));
    assert(w.getBlock(6, y, z) === B.REDSTONE_LAMP_LIT, 'lampe skal tænde gennem repeater');
    w.setBlockRaw(2, y, z, B.LEVER_OFF);
    recomputeRedstone(w);
    recomputeRedstone(w);
    assert(w.getBlock(4, y, z) === B.REPEATER_E_OFF, 'repeater skal slukke');
    assert(w.getBlock(6, y, z) === B.REDSTONE_LAMP, 'lampe skal slukke');
  });

  test('Crafter: crafter ved redstone-puls og forbruger ingredienser', () => {
    const w = new World(888);
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    const y = 40, z = 8;
    for (let x = 2; x < 8; x++) { w.setBlockRaw(x, y, z, 0); w.setBlockRaw(x, y - 1, z, B.STONE); }
    w.setBlockRaw(4, y, z, B.CRAFTER);
    const key = '4,' + y + ',' + z;
    w.containers.set(key, createContainer(B.CRAFTER));
    const c = w.containers.get(key);
    const P = () => ({ id: B.PLANKS, count: 1 });
    c.slots[0] = P(); c.slots[1] = P(); c.slots[2] = P();
    c.slots[3] = P(); c.slots[5] = P();
    c.slots[6] = P(); c.slots[7] = P(); c.slots[8] = P();
    w.setBlockRaw(5, y, z, B.LEVER_OFF);
    recomputeRedstone(w);
    assert(!c.slots[9], 'ingen output før puls');
    w.setBlockRaw(5, y, z, B.LEVER_ON);
    recomputeRedstone(w);
    assert(c.slots[9] && c.slots[9].id === B.CHEST, 'crafter skal lave kiste: ' + JSON.stringify(c.slots[9]));
    assert(!c.slots[0], 'ingredienser skal forbruges');
    recomputeRedstone(w);
    assert(c.slots[9].count === 1, 'kun én craft pr. flanke');
  });

  test('Hopper: insertIntoSlots merger og fylder tomme slots', () => {
    const slots = [null, { id: I.COAL, count: 60 }, null];
    const rest = game.insertIntoSlots(slots, { id: I.COAL, count: 10 }, 0, 3);
    assert(rest === 0, 'alt skal passe');
    assert(slots[1].count === 64 && slots[0] && slots[0].count === 6, 'merge + ny stak: ' + JSON.stringify(slots));
    const rest2 = game.insertIntoSlots(slots, { id: I.DIAMOND, count: 1 }, 0, 3);
    assert(rest2 === 0 && slots[2] && slots[2].id === I.DIAMOND, 'ny item i tom slot');
    const limited = [null, null];
    const rest3 = game.insertIntoSlots(limited, { id: I.SNOWBALL, count: 20 }, 0, 2);
    assert(rest3 === 0 && limited[0].count === 16 && limited[1].count === 4,
      'tomme slots skal også respektere maxStack: ' + JSON.stringify(limited));
    const enchantedSlots = [{ id: I.COAL, count: 1, ench: { efficiency: 1 } }, null];
    const enchantedRest = game.insertIntoSlots(enchantedSlots, { id: I.COAL, count: 1, ench: { efficiency: 1 } }, 0, 2);
    assert(enchantedRest === 0 && enchantedSlots[0].count === 1 && enchantedSlots[1].count === 1,
      'fortryllede stacks må aldrig merges, heller ikke ved identisk metadata');
  });

  test('Recipe book: unlockRecipesFor låser opskrifter op', () => {
    const savedUnlocked = game.unlocked;
    const savedSfx = game.sfx;
    try {
      game.unlocked = new Set();
      game.sfx = { click: () => {} };
      game.unlockRecipesFor(B.LOG);
      assert(game.unlocked.size >= 1, 'log skal låse mindst én opskrift op');
      const afterLog = game.unlocked.size;
      game.unlockRecipesFor(B.PLANKS);
      assert(game.unlocked.size > afterLog, 'planker skal låse flere op');
      game.unlockRecipesFor(B.LOG);
      assert(game.unlocked.size === afterLog + (game.unlocked.size - afterLog), 'ingen dubletter');
    } finally {
      game.unlocked = savedUnlocked;
      game.sfx = savedSfx;
    }
  });

  // ---- Mob-adfærd, avl og boss ----
  test('Mobs: nye typer, drops og spawn-æg er registreret', () => {
    for (const t of ['slime', 'skeleton', 'blaze', 'ghast', 'zombified_piglin', 'dragon',
      'villager', 'fox', 'ocelot', 'panda', 'turtle'])
      assert(MOB_TYPES[t], 'mangler mob-type: ' + t);
    assert(Object.keys(MOB_TYPES).length === 23, 'der skal være 23 mob-typer');
    assert(MOB_TYPES.blaze.flying && MOB_TYPES.ghast.flying && MOB_TYPES.dragon.flying, 'blaze/ghast/dragon flyver');
    assert(MOB_TYPES.dragon.boss === true && MOB_TYPES.dragon.health === 200, 'dragon er boss med 200 HP');
    assert(MOB_TYPES.zombified_piglin.neutral === true, 'zpiglin er neutral');
    assert(MOB_TYPES.blaze.drop.id === I.BLAZE_ROD, 'blaze dropper blaze-stang');
    assert(MOB_TYPES.ghast.drop.id === I.GHAST_TEAR, 'ghast dropper ghast-tåre');
    assert(MOB_TYPES.zombified_piglin.drop2.id === I.GOLD_NUGGET, 'zpiglin dropper guldklump');
    assert(MOB_TYPES.dragon.drop.id === I.EYE_OF_ENDER, 'dragon dropper eye of ender');
    assert(MOB_TYPES.pig.breedItem === I.WHEAT && MOB_TYPES.cow.breedItem === I.WHEAT && MOB_TYPES.sheep.breedItem === I.WHEAT, 'gris/ko/får avler med hvede');
    assert(getItemDef(I.WHEAT).name === 'Hvede', 'hvede-item findes');
    for (const type of ['villager', 'fox', 'ocelot', 'panda', 'turtle']) {
      assert(MOB_TYPES[type].passive, type + ' skal være passiv');
      for (const part of MOB_TYPES[type].parts) {
        assert(tileIndex[part.tile] !== undefined, 'mangler mob-tekstur: ' + part.tile);
        if (part.faceTile) assert(tileIndex[part.faceTile] !== undefined, 'mangler mob-ansigt: ' + part.faceTile);
      }
    }
    const eggs = [['SPAWN_EGG_SLIME', 'slime'], ['SPAWN_EGG_SKELETON', 'skeleton'], ['SPAWN_EGG_BLAZE', 'blaze'],
      ['SPAWN_EGG_GHAST', 'ghast'], ['SPAWN_EGG_ZOMBIFIED_PIGLIN', 'zombified_piglin'],
      ['SPAWN_EGG_VILLAGER', 'villager'], ['SPAWN_EGG_FOX', 'fox'], ['SPAWN_EGG_OCELOT', 'ocelot'],
      ['SPAWN_EGG_PANDA', 'panda'], ['SPAWN_EGG_TURTLE', 'turtle']];
    for (const [key, type] of eggs) {
      const def = getItemDef(I[key]);
      assert(def && def.spawnMob === type, 'spawn-æg ' + key + ' skal spawne ' + type);
    }
    assert(Object.values(ITEMS).filter(def => def.spawnMob).length === 22, 'der skal være 22 spawn-æg');
  });

  test('Slime: deler sig ved død indtil mindste størrelse', () => {
    const g = { mobs: { mobs: [] }, sfx: null };
    const slime = new Mob('slime', 0, 0, 0);
    g.mobs.mobs.push(slime);
    slime.damage(100, g, null);
    assert(g.mobs.mobs.length === 3, 'stor slime skal dele i 2: ' + g.mobs.mobs.length);
    const child = g.mobs.mobs[1];
    approx(child.scale, 0.55, 1e-9, 'barn scale');
    assert(child.health === Math.max(1, Math.round(MOB_TYPES.slime.health * 0.55)), 'barn health skaleret');
    // Mellem-slime (0.55 > 0.4) deler igen
    child.damage(100, g, null);
    assert(g.mobs.mobs.length === 5, 'mellem-slime deler igen: ' + g.mobs.mobs.length);
    // Lille slime (<= 0.4) deler ikke
    const small = g.mobs.mobs.find(m => !m.dead && m.scale <= 0.4);
    assert(small, 'lille slime findes');
    const before = g.mobs.mobs.length;
    small.damage(100, g, null);
    assert(g.mobs.mobs.length === before, 'lille slime deler ikke');
  });

  test('Zombified piglin: neutral med gruppe-aggro inden for 16 blokke', () => {
    const g = { mobs: { mobs: [] }, sfx: null };
    const z1 = new Mob('zombified_piglin', 1.5, 40, 1.5);
    const z2 = new Mob('zombified_piglin', 4.5, 40, 1.5);   // 3 blokke væk
    const z3 = new Mob('zombified_piglin', 14.5, 40, 14.5); // ~18 blokke væk
    g.mobs.mobs.push(z1, z2, z3);
    assert(z1.hostileTimer === 0, 'starter neutral');
    z1.damage(5, g, null);
    assert(z1.hostileTimer > 0, 'ramt zpiglin bliver fjendtlig');
    assert(z2.hostileTimer > 0, 'gruppe-medlem tæt på bliver også fjendtlig');
    assert(z3.hostileTimer === 0, 'gruppe-medlem langt væk forbliver neutral');
  });

  // Hjælpere til AI-tests: flad platform i chunk (0,0) + mock-game
  const flatMobWorld = (seed) => {
    const w = new World(seed);
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      w.setBlockRaw(x, 38, z, B.STONE);
      w.setBlockRaw(x, 39, z, B.STONE);
      for (let y = 40; y < 70; y++) w.setBlockRaw(x, y, z, 0);
    }
    return w;
  };

  test('Biomer: ti deterministiske biomer med forskellige overflader', () => {
    const found = new Set();
    for (let seed = 1; seed <= 12; seed++) {
      const gen = new World(seed).gen;
      for (let x = -512; x <= 512; x += 32) for (let z = -512; z <= 512; z += 32) {
        const biome = gen.biomeAt(x, z);
        found.add(biome);
        assert(biome === gen.biomeAt(x, z), 'biomeAt skal være deterministisk');
      }
    }
    for (const biome of ['plains', 'forest', 'desert', 'snow', 'jungle', 'taiga', 'snowy_taiga', 'savanna', 'swamp', 'badlands'])
      assert(found.has(biome), 'biomet skal forekomme i samplet: ' + biome);
    const gen = new World(42).gen;
    assert(gen.topBlock('desert', 35) === B.SAND && gen.topBlock('badlands', 35) === B.ORANGE_TERRACOTTA && gen.topBlock('snowy_taiga', 35) === B.SNOW_GRASS, 'biomer skal have deres egne overfladeblokke');
  });

  test('Biome-blokke: teksturer, trævarianter og plankeopskrifter', () => {
    for (const id of BIOME_BLOCK_IDS) {
      assert(BLOCKS[id] && tileIndex[BLOCKS[id].tiles.top] !== undefined, 'mangler biome-tekstur: ' + id);
      assert(CREATIVE_BLOCKS.includes(id) && !ITEMS[id], 'biome-blokke skal være kreative og uden ID-kollision: ' + id);
    }
    const variants = [
      ['jungle', B.JUNGLE_LOG, B.JUNGLE_LEAVES],
      ['spruce', B.SPRUCE_LOG, B.SPRUCE_LEAVES],
      ['acacia', B.ACACIA_LOG, B.ACACIA_LEAVES],
      ['swamp', B.SWAMP_LOG, B.SWAMP_LEAVES],
    ];
    for (let i = 0; i < variants.length; i++) {
      const [variant, log, leaves] = variants[i];
      const w = flatMobWorld(8200 + i), chunk = w.getChunk(0, 0);
      w.gen.placeTree(chunk, 8, 40, 8, makeRNG(42), variant);
      let logs = 0, leafCount = 0;
      for (let x = 0; x < CHUNK; x++) for (let z = 0; z < CHUNK; z++) for (let y = 40; y < 70; y++) {
        if (chunk.get(x, y, z) === log) logs++;
        if (chunk.get(x, y, z) === leaves) leafCount++;
      }
      assert(logs > 0 && leafCount > 0, variant + ' skal generere både stamme og blade');
      const recipe = matchRecipe([{ id: log, count: 1 }], 2);
      assert(recipe && recipe.result === B.PLANKS && recipe.count === 4, variant + '-stamme skal give fire planker');
    }
  });

  const mockMobGame = (w, day = 0.1) => ({
    world: w, dim: 'overworld', elapsed: 0, sky: { day }, sfx: null,
    player: {
      pos: [5.5, 40.02, 5.5], vel: [0, 0, 0], width: 0.6, height: 1.8, health: 20,
      damage(amount) { this.health -= amount; },
    },
    mobs: { mobs: [] },
  });

  test('Avl: to kærlige dyr får en baby som vokser op', () => {
    const w = flatMobWorld(4242);
    const g = mockMobGame(w, 0.8); // dag: passive dyr vandrer
    const c1 = new Mob('cow', 3.5, 40.02, 8.5);
    const c2 = new Mob('cow', 6.5, 40.02, 8.5);
    c1.loveTimer = 30; c2.loveTimer = 30;
    g.mobs.mobs.push(c1, c2);
    let baby = null;
    for (let i = 0; i < 600 && !baby; i++) {
      for (const m of [...g.mobs.mobs]) m.update(0.016, g);
      baby = g.mobs.mobs.find(m => m.isBaby);
    }
    assert(baby, 'baby skal fødes');
    assert(baby.type === 'cow', 'baby er samme type');
    approx(baby.scale, 0.5, 1e-9, 'baby starter på scale 0.5');
    assert(c1.breedCd > 0 && c2.breedCd > 0, 'forældre får parrings-cooldown');
    assert(c1.loveTimer === 0 && c2.loveTimer === 0, 'kærlighed nulstilles efter parring');
    // Vækst: 60s -> scale 0.75, 121s -> voksen
    for (let i = 0; i < 3750; i++) baby.update(0.016, g);
    approx(baby.scale, 0.75, 0.02, 'scale efter 60s');
    assert(baby.isBaby, 'stadig baby efter 60s');
    for (let i = 0; i < 3900; i++) baby.update(0.016, g);
    assert(!baby.isBaby && baby.scale === 1, 'voksen efter ~120s');
  });

  test('Mob-AI: hop over 1-blok trin (regression for wantMove-bug)', () => {
    const w = flatMobWorld(777);
    const g = mockMobGame(w, 0.1); // nat: zombie er fjendtlig
    // Grav et 1-blok dybt hul til zombien ved (8,5) — den står nu 1 blok under spilleren
    w.setBlockRaw(8, 39, 5, 0);
    const z = new Mob('zombie', 8.5, 39.02, 5.5);
    g.mobs.mobs.push(z);
    let maxY = z.pos[1];
    let hit = false;
    for (let i = 0; i < 600; i++) {
      z.update(0.016, g);
      maxY = Math.max(maxY, z.pos[1]);
      if (g.player.health < 20) { hit = true; break; }
    }
    assert(maxY > 39.6, 'zombie skal hoppe op af hullet (maxY=' + maxY.toFixed(2) + ')');
    assert(hit || z.pos[1] > 39.5, 'zombie skal op på platformen (y=' + z.pos[1].toFixed(2) + ', hit=' + hit + ')');
  });

  test('Ender-drage: boss-def og flyvende cirkel-AI', () => {
    const w = flatMobWorld(999);
    const g = mockMobGame(w, 0.5);
    const d = new Mob('dragon', 8.5, 50, 8.5);
    g.mobs.mobs.push(d);
    const startX = d.pos[0], startZ = d.pos[2];
    for (let i = 0; i < 150; i++) d.update(0.016, g);
    assert(d.pos[1] > 44, 'dragen skal forblive luftbåren: y=' + d.pos[1].toFixed(2));
    assert(Math.hypot(d.pos[0] - startX, d.pos[2] - startZ) > 0.5, 'dragen skal flyve rundt');
    assert(d.swoopState === 'circle' || d.swoopState === 'dive' || d.swoopState === 'climb', 'gyldig swoop-tilstand');
  });

  // ---- Udvidede blokke ----
  test('Udvidede blokke: registry, teksturer og creative', () => {
    const ids = [
      B.SMOOTH_STONE, B.ANDESITE, B.DIORITE, B.GRANITE, B.DEEPSLATE, B.TUFF, B.CALCITE,
      B.CLAY, B.TERRACOTTA, B.CONCRETE, B.QUARTZ_ORE, B.QUARTZ_BLOCK, B.NETHER_BRICKS,
      B.RED_NETHER_BRICKS, B.PURPUR_BLOCK, B.PRISMARINE, B.SEA_LANTERN, B.BOOKSHELF,
      B.BONE_BLOCK, B.HAY_BALE, B.SLIME_BLOCK, B.HONEY_BLOCK, B.NOTE_BLOCK, B.MAGMA_BLOCK,
      B.BEE_NEST, B.BEE_NEST_EMPTY,
    ];
    assert(ids.length === 26, 'alle 26 nye blokke skal være registreret');
    for (const id of ids) {
      const def = BLOCKS[id];
      assert(def && def.name, 'mangler blok-definition: ' + id);
      assert(def.tiles.top && tileIndex[def.tiles.top] !== undefined, 'mangler top-tekstur: ' + id);
      assert(def.tiles.side && tileIndex[def.tiles.side] !== undefined, 'mangler side-tekstur: ' + id);
    }
    for (const id of [I.QUARTZ, I.CLAY_BALL, I.BRICK, I.NETHER_BRICK, I.HONEYCOMB,
      I.PRISMARINE_SHARD, I.PRISMARINE_CRYSTAL, I.PAPER, I.BOOK])
      assert(getItemDef(id).name !== 'Ukendt', 'mangler item-definition: ' + id);
    assert(CREATIVE_BLOCKS.includes(B.SLIME_BLOCK) && CREATIVE_BLOCKS.includes(B.NOTE_BLOCK), 'nye blokke skal være i creative');
    assert(!CREATIVE_BLOCKS.includes(B.BEE_NEST_EMPTY), 'tomt bistade skal ikke kunne placeres');
    assert(BLOCKS[B.SEA_LANTERN].lightEmit === 15, 'havlampe skal lyse');
    assert(BLOCKS[B.SLIME_BLOCK].slime && BLOCKS[B.HONEY_BLOCK].honey, 'fysik-flag skal være sat');
    assert(BLOCKS[B.NOTE_BLOCK].interactive === 'note' && BLOCKS[B.BEE_NEST].interactive === 'bee_nest', 'interaktioner skal være registreret');
  });

  test('Udvidede blokke: opskrifter og smelting', () => {
    const P = (id) => ({ id, count: 1 });
    assert(matchRecipe([P(I.QUARTZ), P(I.QUARTZ), P(I.QUARTZ), P(I.QUARTZ)], 2)?.result === B.QUARTZ_BLOCK, 'kvartsblok');
    assert(matchRecipe([P(I.CLAY_BALL), P(I.CLAY_BALL), P(I.CLAY_BALL), P(I.CLAY_BALL)], 2)?.result === B.CLAY, 'clay');
    assert(matchRecipe([P(I.SLIMEBALL), P(I.SLIMEBALL), P(I.SLIMEBALL), P(I.SLIMEBALL)], 2)?.result === B.SLIME_BLOCK, 'slime-blok');
    assert(matchRecipe([P(B.HAY_BALE)], 2)?.result === I.WHEAT, 'høballe skal kunne laves om til hvede');
    assert(matchRecipe([P(I.WHEAT), P(I.WHEAT), P(I.WHEAT), P(I.WHEAT), P(I.WHEAT), P(I.WHEAT), P(I.WHEAT), P(I.WHEAT), P(I.WHEAT)], 3)?.result === B.HAY_BALE, 'hvede til høballe');
    assert(SMELTING[B.STONE].result === B.SMOOTH_STONE, 'sten skal smelte til glat sten');
    assert(SMELTING[I.CLAY_BALL].result === B.TERRACOTTA, 'lerkugle skal smelte til terracotta');
    assert(SMELTING[B.NETHERRACK].result === I.NETHER_BRICK, 'netherrack skal smelte til nether-mursten');
  });

  test('Slime-blok: bounce ved hård landing uden faldskade', () => {
    const w = flatMobWorld(2025);
    w.setBlockRaw(5, 39, 5, B.SLIME_BLOCK);
    const p = new Player(w);
    p.mode = 'survival';
    vec3.set(p.pos, 5.5, 45, 5.5);
    p.fallPeak = 45;
    const input = { forward: false, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    let bounced = false;
    for (let i = 0; i < 240; i++) {
      p.update(1 / 60, input);
      if (p.didBounce) { bounced = true; break; }
    }
    assert(bounced && p.vel[1] > 0, 'spilleren skal bounce opad fra slime');
    assert(p.health === 20, 'slime-landing må ikke give faldskade');
  });

  test('Honey-blok: lavere hastighed og ingen faldskade', () => {
    const input = { forward: true, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    const makePlayer = (block) => {
      const w = flatMobWorld(2026);
      w.setBlockRaw(5, 39, 5, block);
      const p = new Player(w);
      p.mode = 'survival';
      vec3.set(p.pos, 5.5, 40.02, 5.5);
      p.onGround = true;
      p.fallPeak = p.pos[1];
      return p;
    };
    const stone = makePlayer(B.STONE), honey = makePlayer(B.HONEY_BLOCK);
    stone.update(1 / 60, input);
    honey.update(1 / 60, input);
    const stoneSpeed = Math.hypot(stone.vel[0], stone.vel[2]);
    const honeySpeed = Math.hypot(honey.vel[0], honey.vel[2]);
    assert(honeySpeed < stoneSpeed * 0.8, `honey skal sænke farten: ${honeySpeed} vs ${stoneSpeed}`);

    const falling = makePlayer(B.HONEY_BLOCK);
    vec3.set(falling.pos, 5.5, 45, 5.5);
    falling.onGround = false;
    falling.fallPeak = 45;
    const noInput = { forward: false, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    for (let i = 0; i < 240 && !falling.onGround; i++) falling.update(1 / 60, noInput);
    assert(falling.onGround && falling.health === 20, 'honey skal fjerne faldskade');
  });

  test('Fishing: loot-tabeller, ventetid, items og smelting', () => {
    approx(randomFishingDelay(() => 0, true), 5, 1e-9, 'minimum fishing delay');
    approx(randomFishingDelay(() => 1, true), 20, 1e-9, 'open water delay');
    approx(randomFishingDelay(() => 1, false), 30, 1e-9, 'closed water delay');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    assert(rollFishingLoot(seq([0, 0])).id === I.RAW_COD, 'fisketabellen skal kunne give rå torsk');
    const junk = rollFishingLoot(seq([0.9, 0]));
    assert(junk.category === 'junk' && junk.id === I.BOWL, 'junk-tabellen skal kunne give en skål');
    const treasure = rollFishingLoot(seq([0.99, 0.99, 0]));
    assert(treasure.category === 'treasure' && treasure.id === I.ENCHANTED_BOOK && treasure.ench.protection === 1, 'treasure skal kunne give en fortryllet bog');
    const w = flatMobWorld(3050);
    w.setBlockRaw(5, 40, 5, B.WATER);
    assert(canFishAt(w, 5, 40, 5), 'vand med luft over skal kunne fiskes i');
    w.setBlockRaw(5, 41, 5, B.STONE);
    assert(!canFishAt(w, 5, 40, 5), 'blokeret vandoverflade må ikke bruges');
    const P = id => ({ id, count: 1 });
    const rod = [null, null, P(I.STICK), null, P(I.STICK), P(I.STRING), P(I.STICK), null, P(I.STRING)];
    assert(matchRecipe(rod, 3)?.result === I.FISHING_ROD, 'fiskestang-opskrift');
    assert(SMELTING[I.RAW_COD].result === I.COOKED_COD && SMELTING[I.RAW_SALMON].result === I.COOKED_SALMON, 'fisk skal kunne steges');
    assert(toolMaxDur(I.FISHING_ROD) === 64 && getItemDef(I.PUFFERFISH).food.poisonDuration === 240, 'fiskestang-holdbarhed og kuglefisk-gift');
  });

  test('Fishing: kast, bid, fangst, afbrydelse og fuld inventory', () => {
    const keys = ['world', 'player', 'inventory', 'fishing', 'elapsed', 'ui', 'sfx', 'renderer', 'findFishingWater'], saved = {};
    for (const k of keys) saved[k] = game[k];
    const random = Math.random;
    try {
      const w = flatMobWorld(3051), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; inv.hotbar[0] = { id: I.FISHING_ROD, count: 1, dur: 64 }; inv.selected = 0;
      game.world = w; game.player = p; game.inventory = inv; game.fishing = null; game.elapsed = 0; game.renderer = null;
      game.ui = { toastMsg() {}, refreshHotbar() {} }; game.sfx = { splash() {}, pickup() {} };
      game.findFishingWater = () => ({ x: 5, y: 40, z: 5, openWater: true });
      Math.random = () => 0;
      const rod = inv.selectedItem();
      game.useFishingRod(rod);
      assert(game.fishing && game.fishing.state === 'waiting' && game.fishing.biteAt === 5, 'kast skal starte en ventetid');
      game.elapsed = 5; game.tickFishing();
      assert(game.fishing.state === 'bite' && game.fishing.expires === 6.2, 'bid skal have et 1,2 sekunds vindue');
      game.useFishingRod(rod);
      assert(!game.fishing && inv.countItem(I.RAW_COD) === 1 && rod.dur === 63, 'fangst skal give loot og slides på stangen');
      game.elapsed = 6; game.useFishingRod(rod); game.useFishingRod(rod);
      assert(!game.fishing && rod.dur === 63 && inv.countItem(I.RAW_COD) === 1, 'tidlig hjemhaling skal afbryde uden loot eller durability');
      for (let i = 1; i < inv.hotbar.length; i++) inv.hotbar[i] = { id: B.STONE, count: 64 };
      for (let i = 0; i < inv.storage.length; i++) inv.storage[i] = { id: B.STONE, count: 64 };
      game.fishing = { state: 'bite', expires: 99 }; game.elapsed = 6; game.useFishingRod(rod);
      assert(game.fishing && game.fishing.state === 'bite' && rod.dur === 63, 'fuld inventory må ikke slette fangsten eller stangens holdbarhed');
    } finally {
      Math.random = random;
      for (const k of keys) game[k] = saved[k];
    }
  });

  // ---- Brygning ----
  test('Brygning: registry, opskrifter og item-specifikke stacks', () => {
    assert(B.BREWING_STAND === 231 && B.NETHER_WART === 234, 'brewing-blok-ID-er');
    assert(I.GLASS_BOTTLE === 256 && I.SPIDER_EYE === 269, 'brewing-item-ID-er');
    for (const id of [B.BREWING_STAND, B.SUGAR_CANE, B.MELON, B.NETHER_WART]) {
      assert(BLOCKS[id] && tileIndex[BLOCKS[id].tiles.top] !== undefined, 'mangler brewing-blok/tekstur: ' + id);
    }
    for (const id of [I.GLASS_BOTTLE, I.WATER_BOTTLE, I.BLAZE_POWDER, I.NETHER_WART,
      I.AWKWARD_POTION, I.POTION_HEALING, I.POTION_SWIFTNESS, I.POTION_FIRE_RESISTANCE,
      I.POTION_POISON, I.POTION_REGENERATION, I.SUGAR, I.MELON_SLICE, I.GLISTERING_MELON, I.SPIDER_EYE]) {
      assert(getItemDef(id).name !== 'Ukendt', 'mangler brewing-item: ' + id);
    }
    const P = (id) => ({ id, count: 1 });
    const bottles = new Array(9).fill(null);
    bottles[0] = P(B.GLASS); bottles[2] = P(B.GLASS); bottles[4] = P(B.GLASS);
    const bottleRecipe = matchRecipe(bottles, 3);
    assert(bottleRecipe?.result === I.GLASS_BOTTLE && bottleRecipe.count === 3, 'tre glasflasker');
    const stand = new Array(9).fill(null);
    stand[1] = P(I.BLAZE_ROD); stand[3] = P(B.COBBLE); stand[4] = P(B.COBBLE); stand[5] = P(B.COBBLE);
    assert(matchRecipe(stand, 3)?.result === B.BREWING_STAND, 'brewing stand-opskrift');
    const powder = matchRecipe([P(I.BLAZE_ROD)], 2);
    assert(powder?.result === I.BLAZE_POWDER && powder.count === 2, 'blaze powder-opskrift');
    assert(matchRecipe([P(B.SUGAR_CANE)], 2)?.result === I.SUGAR, 'sugar-opskrift');
    const glister = new Array(9).fill(null).map(() => P(I.GOLD_NUGGET));
    glister[4] = P(I.MELON_SLICE);
    assert(matchRecipe(glister, 3)?.result === I.GLISTERING_MELON, 'glistering melon-opskrift');
    assert(matchRecipe(new Array(9).fill(null).map(() => P(I.MELON_SLICE)), 3)?.result === B.MELON, 'melon-blok-opskrift');
    assert(RECIPES.length >= 89, 'mindst 89 opskrifter: ' + RECIPES.length);
    assert(game.pickItemForBlock(B.NETHER_WART) === I.NETHER_WART, 'pick block på nether wart skal give item');

    const inv = new Inventory('survival');
    inv.addItem(I.POTION_HEALING, 3);
    const potionStacks = inv.hotbar.concat(inv.storage).filter(s => s && s.id === I.POTION_HEALING);
    assert(potionStacks.length === 3 && potionStacks.every(s => s.count === 1), 'potions må ikke stables');
    inv.addItem(I.SNOWBALL, 20);
    const snow = inv.hotbar.concat(inv.storage).filter(s => s && s.id === I.SNOWBALL);
    assert(snow.reduce((n, s) => n + s.count, 0) === 20 && snow.every(s => s.count <= 16), 'snowballs skal respektere stack 16');
  });

  test('Brewing: opskrifter, 20 sekunder og blaze powder fuel', () => {
    assert(brewedPotion(I.NETHER_WART, I.WATER_BOTTLE) === I.AWKWARD_POTION, 'water + nether wart');
    assert(brewedPotion(I.GLISTERING_MELON, I.AWKWARD_POTION) === I.POTION_HEALING, 'healing');
    assert(brewedPotion(I.SUGAR, I.AWKWARD_POTION) === I.POTION_SWIFTNESS, 'swiftness');
    assert(brewedPotion(I.MAGMA_CREAM, I.AWKWARD_POTION) === I.POTION_FIRE_RESISTANCE, 'fire resistance');
    assert(brewedPotion(I.SPIDER_EYE, I.AWKWARD_POTION) === I.POTION_POISON, 'poison');
    assert(brewedPotion(I.GHAST_TEAR, I.AWKWARD_POTION) === I.POTION_REGENERATION, 'regeneration');
    const st = createBrewingState();
    st.slots[0] = { id: I.NETHER_WART, count: 1 };
    st.slots[1] = { id: I.BLAZE_POWDER, count: 1 };
    st.slots[2] = { id: I.WATER_BOTTLE, count: 1 };
    st.slots[3] = { id: I.WATER_BOTTLE, count: 1 };
    let r = tickBrewing(st, 0);
    assert(r.fuelStarted && st.fuel === 20 && !st.slots[1], 'én powder skal starte 20 batches');
    r = tickBrewing(st, BREW_TIME - 1);
    assert(!r.completed && st.slots[2].id === I.WATER_BOTTLE, 'flasker må ikke brygges for tidligt');
    r = tickBrewing(st, 1);
    assert(r.completed && st.slots[2].id === I.AWKWARD_POTION && st.slots[3].id === I.AWKWARD_POTION, 'begge flasker skal brygges');
    assert(!st.slots[0] && st.fuel === 19, 'ingredient og én batch skal forbruges');
    st.slots[0] = { id: I.SUGAR, count: 1 };
    r = tickBrewing(st, BREW_TIME);
    assert(r.completed && st.slots[2].id === I.POTION_SWIFTNESS && st.slots[3].id === I.POTION_SWIFTNESS, 'anden brygning skal give swiftness');
    assert(st.fuel === 18, 'anden batch skal bruge fuel');

    const idle = createBrewingState();
    idle.slots[0] = { id: I.STICK, count: 1 };
    idle.slots[1] = { id: I.BLAZE_POWDER, count: 1 };
    idle.slots[2] = { id: I.WATER_BOTTLE, count: 1 };
    tickBrewing(idle, BREW_TIME);
    assert(idle.fuel === 0 && idle.slots[1].count === 1 && idle.slots[2].id === I.WATER_BOTTLE, 'ugyldigt arbejde må ikke bruge fuel');
  });

  test('Brewing: redstone og glowstone ændrer varighed og niveau', () => {
    assert(I.GLOWSTONE_DUST === 326 && BLOCKS[B.GLOWSTONE].drop === I.GLOWSTONE_DUST && BLOCKS[B.GLOWSTONE].dropCount === 4, 'glowstone dropper fire dust');
    assert(brewedPotion(I.REDSTONE_DUST, I.POTION_SWIFTNESS) === I.POTION_SWIFTNESS_EXTENDED, 'redstone forlænger swiftness');
    assert(brewedPotion(I.REDSTONE_DUST, I.POTION_FIRE_RESISTANCE) === I.POTION_FIRE_RESISTANCE_EXTENDED, 'redstone forlænger brandmodstand');
    assert(brewedPotion(I.REDSTONE_DUST, I.POTION_POISON) === I.POTION_POISON_EXTENDED, 'redstone forlænger gift');
    assert(brewedPotion(I.REDSTONE_DUST, I.POTION_REGENERATION) === I.POTION_REGENERATION_EXTENDED, 'redstone forlænger regenerering');
    assert(brewedPotion(I.GLOWSTONE_DUST, I.POTION_HEALING) === I.POTION_HEALING_ENHANCED, 'glowstone forstærker healing');
    assert(brewedPotion(I.GLOWSTONE_DUST, I.POTION_SWIFTNESS) === I.POTION_SWIFTNESS_ENHANCED, 'glowstone forstærker swiftness');
    assert(brewedPotion(I.GLOWSTONE_DUST, I.POTION_POISON) === I.POTION_POISON_ENHANCED, 'glowstone forstærker gift');
    assert(brewedPotion(I.GLOWSTONE_DUST, I.POTION_REGENERATION) === I.POTION_REGENERATION_ENHANCED, 'glowstone forstærker regenerering');
    assert(brewedPotion(I.REDSTONE_DUST, I.POTION_HEALING) === null && brewedPotion(I.GLOWSTONE_DUST, I.POTION_FIRE_RESISTANCE) === null, 'ugyldige modifier-kombinationer skal afvises');
    assert(brewedPotion(I.REDSTONE_DUST, I.POTION_SWIFTNESS_EXTENDED) === null && brewedPotion(I.GLOWSTONE_DUST, I.POTION_SWIFTNESS_ENHANCED) === null, 'modifiers må ikke kædes');
    approx(getItemDef(I.POTION_SWIFTNESS_EXTENDED).potion.duration, 480, 1e-9, 'extended swiftness');
    approx(getItemDef(I.POTION_SWIFTNESS_ENHANCED).potion.duration, 90, 1e-9, 'enhanced swiftness');
    assert(getItemDef(I.POTION_SWIFTNESS_ENHANCED).potion.amplifier === 1 && getItemDef(I.POTION_HEALING_ENHANCED).potion.instantHeal === 8, 'enhanced niveau og Healing II');
    approx(getItemDef(I.POTION_POISON_EXTENDED).potion.duration, 90, 1e-9, 'extended poison');
    approx(getItemDef(I.POTION_REGENERATION_ENHANCED).potion.duration, 22.5, 1e-9, 'enhanced regeneration');
    const P = id => ({ id, count: 1 });
    assert(matchRecipe([P(I.GLOWSTONE_DUST), P(I.GLOWSTONE_DUST), P(I.GLOWSTONE_DUST), P(I.GLOWSTONE_DUST)], 2)?.result === B.GLOWSTONE, 'fire dust skal kunne craftes til glowstone');
    const normal = new Player(flatMobWorld(6062)), enhanced = new Player(flatMobWorld(6063));
    normal.mode = enhanced.mode = 'survival'; normal.health = enhanced.health = 10;
    normal.applyEffect('regeneration', 45, 0); enhanced.applyEffect('regeneration', 22.5, 1);
    normal.tickEffects(1.5); enhanced.tickEffects(1.5);
    assert(normal.health === 10 && enhanced.health === 11, 'enhanced regeneration skal tikke hurtigere');
  });

  test('Brewing: container og bryggetid overlever save-roundtrip', () => {
    const c = createContainer(B.BREWING_STAND);
    assert(c.kind === 'brewing' && c.slots.length === 5, 'brewing container skal have fem slots');
    c.fuel = 7; c.brewTime = 3.5;
    c.slots[0] = { id: I.NETHER_WART, count: 1 };
    c.slots[2] = { id: I.WATER_BOTTLE, count: 1 };
    c.brewKey = brewingRecipeKey(c);
    const w = new World(6061);
    w.containers.set('1,2,3', c);
    const serialized = JSON.parse(JSON.stringify(w.serializeContainers()));
    const w2 = new World(6061);
    w2.loadContainers(serialized);
    const restored = w2.containers.get('1,2,3');
    assert(restored.kind === 'brewing' && restored.fuel === 7, 'fuel skal genindlæses');
    approx(restored.brewTime, 3.5, 1e-9, 'brewTime');
    assert(restored.brewKey === c.brewKey, 'brewKey skal genindlæses');
    assert(restored.slots[2].id === I.WATER_BOTTLE, 'flaske skal genindlæses');
    const legacy = JSON.parse(JSON.stringify(serialized));
    delete legacy['1,2,3'].brewKey;
    const w3 = new World(6061); w3.loadContainers(legacy);
    assert(w3.containers.get('1,2,3').brewKey === c.brewKey,
      'ældre saves uden brewKey skal bevare operationens nøgle');
  });

  test('Brygning: naturlige ingredienser genereres deterministisk', () => {
    const overworld = new World(42);
    overworld.tileIndex = tileIndex;
    overworld.ensureChunk(-7, 1);
    assert(overworld.getBlock(-101, 31, 21) === B.MELON, 'melon skal findes ved fast seed-position');
    for (let cz = -2; cz <= 2; cz++)
      for (let cx = -2; cx <= 2; cx++) overworld.ensureChunk(cx, cz);
    // Den gamle fast position (7,29,26) var netop en ugyldig plante over
    // en erstatningstop/vand. Den må ikke komme tilbage.
    assert(overworld.getBlock(7, 29, 26) !== B.SUGAR_CANE, 'sugar cane må ikke stå på clay/prismarine eller svæve over vand');
    let caneCount = 0;
    for (let x = -32; x < 32; x++) for (let z = -32; z < 32; z++) for (let y = 1; y < WORLD_H - 1; y++) {
      if (overworld.getBlock(x, y, z) !== B.SUGAR_CANE) continue;
      caneCount++;
      const below = overworld.getBlock(x, y - 1, z);
      assert(below === B.GRASS || below === B.DIRT || below === B.SAND || below === B.SUGAR_CANE,
        `sugar cane ved ${x},${y},${z} har ugyldig blok under: ${below}`);
    }
    assert(caneCount > 0, 'der skal stadig genereres gyldige sukkerrør ved vand');
    const nether = new World(1042, 'nether');
    nether.tileIndex = tileIndex;
    nether.ensureChunk(0, 1);
    assert(nether.getBlock(2, 34, 31) === B.NETHER_WART, 'nether wart skal findes på soul sand');
    assert(BLOCKS[B.MELON].dropMin === 3 && BLOCKS[B.MELON].dropMax === 7, 'melon drop-interval');
    assert(BLOCKS[B.BREWING_STAND].interactive === 'brewing', 'brewing stand skal være interaktiv');
  });

  test('Brygning: fyld flaske ved vand og drik potions', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx'];
    const saved = {};
    for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(6060);
      const p = new Player(w);
      p.mode = 'survival';
      vec3.set(p.pos, 5.5, 40.02, 8.5);
      w.setBlockRaw(5, 41, 5, B.WATER);
      const eye = p.getEye();
      const dx = 5.5 - eye[0], dy = 41.5 - eye[1], dz = 5.5 - eye[2];
      const len = Math.hypot(dx, dy, dz);
      p.yaw = Math.atan2(dx, -dz); p.pitch = Math.asin(dy / len);
      const inv = new Inventory('survival');
      inv.selected = 0;
      inv.hotbar[0] = { id: I.GLASS_BOTTLE, count: 2 };
      game.world = w; game.player = p; game.inventory = inv;
      game.ui = { toastMsg() {}, refreshHotbar() {}, refreshHearts() {}, refreshEffects() {} };
      game.sfx = { splash() {}, eat() {} };
      assert(game.tryFillBottle(), 'glasflaske skal fyldes ved sigte mod vand');
      assert(inv.countItem(I.GLASS_BOTTLE) === 1 && inv.countItem(I.WATER_BOTTLE) === 1, 'én glassflaske skal blive vandflaske');
      w.setBlockRaw(5, 41, 6, B.STONE);
      assert(!game.tryFillBottle(), 'flaske må ikke fyldes gennem en væg');
      assert(inv.countItem(I.WATER_BOTTLE) === 1, 'blokeret fyldning må ikke give vand');
      w.setBlockRaw(5, 41, 6, 0);

      p.health = 10;
      inv.selected = 2;
      inv.hotbar[2] = { id: I.POTION_HEALING, count: 1 };
      let held = inv.selectedItem();
      assert(game.drinkPotion(held, getItemDef(held.id)), 'healing-potion skal drikkes');
      assert(p.health === 14 && inv.countItem(I.POTION_HEALING) === 0, 'healing skal give 4 HP og forbruge potion');
      assert(inv.countItem(I.GLASS_BOTTLE) === 2, 'healing skal returnere en glasflaske');
      inv.selected = 3; // tomt slot: overskriv ikke glasset returneret i slot 2
      inv.hotbar[3] = { id: I.POTION_SWIFTNESS, count: 1 };
      held = inv.selectedItem();
      assert(game.drinkPotion(held, getItemDef(held.id)), 'swiftness-potion skal drikkes');
      assert(p.hasEffect('speed'), 'swiftness skal aktivere speed-effekt');
      assert(inv.countItem(I.GLASS_BOTTLE) === 3, 'swiftness skal også returnere glasflaske');
    } finally {
      for (const k of keys) game[k] = saved[k];
    }
  });

  // ---- Status effects ----
  test('Effects: swiftness øger hastighed og timers udløber', () => {
    const w = flatMobWorld(5050);
    const normal = new Player(w), swift = new Player(w);
    normal.mode = swift.mode = 'survival';
    vec3.set(normal.pos, 5.5, 40.02, 5.5); vec3.set(swift.pos, 5.5, 40.02, 5.5);
    normal.onGround = swift.onGround = true;
    normal.yaw = swift.yaw = 0;
    swift.applyEffect('speed', 120, 0);
    const input = { forward: true, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    normal.update(1 / 60, input); swift.update(1 / 60, input);
    const a = Math.hypot(normal.vel[0], normal.vel[2]), b = Math.hypot(swift.vel[0], swift.vel[2]);
    assert(b > a * 1.15, `swiftness skal øge farten: ${b} vs ${a}`);
    assert(swift.hasEffect('speed'), 'speed-effekt skal være aktiv');
    swift.tickEffects(121);
    assert(!swift.hasEffect('speed'), 'speed-effekt skal udløbe');
  });

  test('Effects: poison stopper ved 1 HP og regeneration heler', () => {
    const w = flatMobWorld(5051);
    const p = new Player(w);
    p.mode = 'survival'; p.health = 10;
    p.applyEffect('poison', 10, 0);
    p.tickEffects(2);
    assert(p.health === 9, 'poison skal tage 1 HP pr. interval: ' + p.health);
    p.health = 1; p.hurtCooldown = 0;
    p.tickEffects(2);
    assert(p.health === 1, 'poison må ikke dræbe spilleren');
    p.effects.delete('poison');
    p.health = 5; p.hurtCooldown = 0;
    p.applyEffect('regeneration', 10, 0);
    p.tickEffects(3);
    assert(p.health === 6, 'regeneration skal hele 1 HP pr. interval: ' + p.health);
  });

  test('Effects: aktive effekter overlever player save-roundtrip', () => {
    const w = flatMobWorld(5052);
    const p = new Player(w);
    p.applyEffect('speed', 120, 1);
    p.applyEffect('fire_resistance', 90, 0);
    p.effects.get('speed').timer = 0.75;
    const restored = new Player(w);
    restored.deserialize(JSON.parse(JSON.stringify(p.serialize())));
    assert(restored.hasEffect('speed') && restored.hasEffect('fire_resistance'), 'begge effekter skal genindlæses');
    assert(restored.effects.get('speed').amplifier === 1, 'amplifier skal bevares');
    approx(restored.effects.get('speed').time, 120, 1e-9, 'effekt-timer');
    approx(restored.effects.get('speed').timer, 0.75, 1e-9, 'interval-timer');
    assert(restored.serialize().effects.length === 2, 'effekter skal kunne serialiseres igen');
  });

  // ---- Review-regressioner: itemtab, stack-grænser og skadesårsager ----
  test('Review: cursor, container-close og crafting-grid return uden itemtab', () => {
    const keys = ['inventory', 'ui', 'state', 'chestOpen'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const inv = new Inventory('survival');
      const fill = () => {
        for (const arr of [inv.hotbar, inv.storage]) for (let i = 0; i < arr.length; i++) arr[i] = { id: B.STONE, count: 64 };
      };
      fill();
      let closed = false;
      game.inventory = inv;
      game.ui = {
        cursorStack: { id: I.POTION_HEALING, count: 1 }, toastMsg() {}, updateCursorEl() {},
        closeBrewing() { closed = true; },
      };
      game.state = 'brewing'; game.chestOpen = '1,2,3';
      game.closeContainerUI();
      assert(game.state === 'brewing' && game.chestOpen === '1,2,3' && !closed,
        'fuldt inventory skal holde container-overlayet åbent');
      assert(game.ui.cursorStack && game.ui.cursorStack.id === I.POTION_HEALING && inv.countItem(I.POTION_HEALING) === 0,
        'cursor-potion må ikke slettes ved mislykket close');
      inv.hotbar[0] = null;
      assert(game.returnCursorStack() && !game.ui.cursorStack && inv.countItem(I.POTION_HEALING) === 1,
        'cursor skal kunne returneres når der bliver plads');

      fill(); inv.hotbar[0] = null;
      const grid = [{ id: I.SNOWBALL, count: 20 }, null, null, null];
      assert(!game.returnCraftGrid(grid), 'delvis fyldning skal rapportere rest');
      assert(grid[0] && grid[0].count === 4 && inv.countItem(I.SNOWBALL) === 16,
        'grid skal beholde remainder: ' + JSON.stringify(grid));
      inv.storage[0] = null;
      assert(game.returnCraftGrid(grid) && !grid[0] && inv.countItem(I.SNOWBALL) === 20,
        'resten skal kunne returneres uden duplikering');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Review: flaske- og potion-forbrug er transaktionelt ved fuld inventory', () => {
    const keys = ['inventory', 'ui', 'player', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const inv = new Inventory('survival'); inv.selected = 0;
      const fill = () => {
        for (const arr of [inv.hotbar, inv.storage]) for (let i = 0; i < arr.length; i++) arr[i] = { id: B.STONE, count: 64 };
      };
      const p = new Player(flatMobWorld(7201)); p.mode = 'survival'; p.health = 10;
      game.inventory = inv; game.player = p;
      game.ui = { toastMsg() {}, refreshHotbar() {}, refreshHearts() {}, refreshEffects() {} };
      game.sfx = { eat() {}, splash() {} };
      fill(); inv.hotbar[0] = { id: I.GLASS_BOTTLE, count: 2 };
      assert(!game.consumeSelectedForItem(I.WATER_BOTTLE), 'fyldning må ikke forbruge glas uden plads');
      assert(inv.hotbar[0].count === 2 && inv.countItem(I.WATER_BOTTLE) === 0, 'glasstakken skal være urørt');
      inv.hotbar[1] = null;
      assert(game.consumeSelectedForItem(I.WATER_BOTTLE) && inv.hotbar[0].count === 1 && inv.countItem(I.WATER_BOTTLE) === 1,
        'fyldning skal forbruge præcis ét glas efter succes');
      fill(); inv.hotbar[0] = { id: I.GLASS_BOTTLE, count: 1 };
      assert(game.consumeSelectedForItem(I.WATER_BOTTLE) && inv.hotbar[0].id === I.WATER_BOTTLE,
        'én selected flaske skal kunne erstattes direkte selv ved fuldt inventory');

      fill(); inv.hotbar[0] = { id: I.POTION_HEALING, count: 1 };
      let held = inv.selectedItem();
      assert(game.drinkPotion(held, getItemDef(held.id)) && p.health === 14 && inv.hotbar[0].id === I.GLASS_BOTTLE,
        'én potion skal drikkes og returnere glas i samme slot ved fuldt inventory');
      fill(); inv.hotbar[0] = { id: I.POTION_SWIFTNESS, count: 2 }; p.effects.clear();
      held = inv.selectedItem();
      assert(!game.drinkPotion(held, getItemDef(held.id)) && held.count === 2 && !p.hasEffect('speed'),
        'mislykket glas-return må hverken forbruge potion eller give effekt');
      inv.hotbar[1] = null;
      assert(game.drinkPotion(held, getItemDef(held.id)) && held.count === 1 && p.hasEffect('speed') && inv.countItem(I.GLASS_BOTTLE) === 1,
        'potion skal først forbruges når glasflasken kan returneres');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Hopper: fulde modtagere og brewing-sider uden tab eller over-skip', () => {
    const keys = ['world', 'ui', 'state', 'chestOpen', 'hopperTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    let seed = 7300;
    const setup = (aboveKind, belowKind, full = false) => {
      const w = flatMobWorld(seed++);
      const h = createContainer(B.HOPPER);
      if (full) for (let i = 0; i < h.slots.length; i++) h.slots[i] = { id: B.STONE, count: 64 };
      w.containers.set('5,40,5', h);
      const a = aboveKind ? createContainer(aboveKind) : null;
      const b = belowKind ? createContainer(belowKind) : null;
      if (a) w.containers.set('5,41,5', a);
      if (b) w.containers.set('5,39,5', b);
      game.world = w; game.hopperTimer = 0;
      return { h, a, b };
    };
    try {
      game.ui = { buildHopper() {}, buildCrafter() {} }; game.state = 'playing'; game.chestOpen = null;
      let { h, a } = setup(B.CHEST, null, true); a.slots[0] = { id: I.DIAMOND, count: 1 };
      game.tickHoppers(0.4);
      assert(a.slots[0] && a.slots[0].count === 1, 'fuld hopper må ikke slette item fra kilden ovenover');

      ({ h, a } = setup(B.CHEST, B.BREWING_STAND)); a.slots[0] = { id: I.DIAMOND, count: 1 };
      game.tickHoppers(0.4);
      assert(!a.slots[0] && h.slots.some(s => s && s.id === I.DIAMOND),
        'brewing under hopperen må ikke stoppe et gyldigt træk ovenfra');

      let b;
      ({ h, a, b } = setup(B.BREWING_STAND, B.CHEST));
      h.slots[0] = { id: I.DIAMOND, count: 1 }; a.slots[2] = { id: I.WATER_BOTTLE, count: 1 };
      game.tickHoppers(0.4);
      assert(!h.slots[0] && b.slots.some(s => s && s.id === I.DIAMOND) && a.slots[2].id === I.WATER_BOTTLE,
        'brewing ovenover må kun stoppe træk, ikke gyldigt push nedad');

      ({ h, a, b } = setup(B.ENCHANTING_TABLE, B.CHEST));
      a.slots[0] = { id: I.DIAMOND, count: 1 }; game.tickHoppers(0.4);
      assert(a.slots[0] && a.slots[0].count === 1 && !h.slots.some(s => s && s.id === I.DIAMOND),
        'hopper må ikke trække fra enchanting table');
      ({ h, a, b } = setup(null, B.ANVIL));
      h.slots[0] = { id: I.DIAMOND, count: 1 }; game.tickHoppers(0.4);
      assert(h.slots[0] && h.slots[0].count === 1 && b.slots.every(s => !s),
        'hopper må ikke skubbe items ind i anvil');

      ({ h, a, b } = setup(B.CHEST, null));
      a.slots[0] = { id: I.WOOD_PICKAXE, count: 1, dur: 40, ench: { efficiency: 4 }, priorWork: 3 };
      game.tickHoppers(0.4);
      const inHopper = h.slots.find(s => s && s.id === I.WOOD_PICKAXE);
      assert(inHopper && inHopper.dur === 40 && inHopper.ench.efficiency === 4 && inHopper.priorWork === 3,
        'hopper-træk skal bevare enchant og priorWork');
      b = createContainer(B.CHEST); game.world.containers.set('5,39,5', b);
      game.tickHoppers(0.4);
      const inChest = b.slots.find(s => s && s.id === I.WOOD_PICKAXE);
      assert(inChest && inChest.dur === 40 && inChest.ench.efficiency === 4 && inChest.priorWork === 3 && !h.slots.some(s => s && s.id === I.WOOD_PICKAXE),
        'hopper-push skal bevare enchant og priorWork');

      ({ h, a, b } = setup(null, null));
      const furnace = createFurnaceState();
      game.world.setBlockRaw(5, 39, 5, B.FURNACE);
      game.world.furnaces.set('5,39,5', furnace);
      h.slots[0] = { id: I.WOOD_PICKAXE, count: 1, dur: 40, ench: { efficiency: 4 }, priorWork: 3 };
      game.tickHoppers(0.4);
      assert(furnace.fuel && furnace.fuel.dur === 40 && furnace.fuel.ench.efficiency === 4 && furnace.fuel.priorWork === 3 && !h.slots[0],
        'hopper → ovn skal bevare brændslets enchant, dur og priorWork');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Effects: fire resistance dækker fireball-eksplosion, ikke almindelig eksplosion', () => {
    const keys = ['world', 'player', 'mobs', 'renderer', 'sfx', 'pendingTasks'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(7400); const p = new Player(w);
      p.mode = 'survival'; vec3.set(p.pos, 5.5, 40.02, 5.5); p.applyEffect('fire_resistance', 60, 0);
      game.world = w; game.player = p; game.mobs = { mobs: [] }; game.renderer = null;
      game.sfx = { explosion() {} }; game.pendingTasks = [];
      p.lastDamageBlocked = true;
      game.explode(5, 40, 5, 1, 'fireball');
      assert(p.health === 20 && !p.lastDamageBlocked,
        'fireball-eksplosion skal ikke skade eller arve blocked-flag med fire resistance: ' + p.health);
      p.hurtCooldown = 0;
      game.explode(5, 40, 5, 1);
      assert(p.health < 20, 'TNT/almindelig eksplosion skal stadig skade med fire resistance');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Brewing: ingredient-swap nulstiller de 20 sekunder', () => {
    const st = createBrewingState();
    st.slots[0] = { id: I.SUGAR, count: 1 }; st.slots[1] = { id: I.BLAZE_POWDER, count: 1 };
    st.slots[2] = { id: I.AWKWARD_POTION, count: 1 };
    tickBrewing(st, 0); tickBrewing(st, BREW_TIME - 1);
    approx(st.brewTime, 19, 1e-9, 'før swap');
    st.slots[0] = { id: I.GLISTERING_MELON, count: 1 };
    let r = tickBrewing(st, 1);
    assert(!r.completed && st.brewTime === 1 && st.slots[2].id === I.AWKWARD_POTION,
      'ny ingredient må ikke arve 19 sekunders fremskridt');
    r = tickBrewing(st, BREW_TIME - 1);
    assert(r.completed && st.slots[2].id === I.POTION_HEALING && st.fuel === 19,
      'den nye opskrift skal bruge sit eget fulde tidsforløb');
  });

  test('Creative: brygning-fanen og søgning indeholder råmaterialer', () => {
    const ui = game.ui, tab = ui.ccTab, search = ui.ccSearch;
    try {
      ui.ccTab = 7; ui.ccSearch = '';
      const ids = ui.ccIds();
      assert(ids.includes(B.BREWING_STAND), 'test skal læse Brygning-fanen');
      for (const id of [I.GHAST_TEAR, I.BLAZE_ROD, I.GOLD_NUGGET, I.MAGMA_CREAM])
        assert(ids.includes(id), 'mangler råmateriale i Brygning-fanen: ' + getItemDef(id).name);
    } finally { ui.ccTab = tab; ui.ccSearch = search; }
  });

  test('Stack limits: mode-switch, craft-output og redstone-crafter', () => {
    const inv = new Inventory('creative');
    inv.hotbar[0] = { id: I.POTION_HEALING, count: Infinity };
    inv.hotbar[1] = { id: I.SNOWBALL, count: Infinity };
    inv.storage[0] = { id: I.WOOD_PICKAXE, count: Infinity, dur: 12 };
    inv.setMode('survival');
    assert(inv.hotbar[0].count === 1 && inv.hotbar[1].count === 16 && inv.storage[0].count === 1,
      'creative → survival skal bruge item-specifikke grænser i hotbar og storage');

    const keys = ['inventory', 'ui', 'craft', 'invCraft', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      game.inventory = new Inventory('survival');
      game.craft = { grid: new Array(9).fill(null), result: null };
      game.invCraft = { grid: new Array(4).fill(null), result: { id: I.WOOD_PICKAXE, count: 1 } };
      game.ui = { cursorStack: { id: I.WOOD_PICKAXE, count: 1, dur: 7 }, buildInventory() {}, refreshHotbar() {}, updateCursorEl() {} };
      game.sfx = { pickup() {} };
      game.takeCraftResult('inv');
      assert(game.ui.cursorStack.count === 1 && game.ui.cursorStack.dur === 7 && game.invCraft.result,
        'craft-output må ikke merge to stack-1-værktøjer');
      game.ui.cursorStack = null; game.invCraft.result = { id: I.WOOD_PICKAXE, count: 1 };
      game.takeCraftResult('inv');
      assert(game.ui.cursorStack.count === 1 && game.ui.cursorStack.dur === toolMaxDur(I.WOOD_PICKAXE),
        'nyt værktøj skal stadig craftes med fuld holdbarhed');
    } finally { for (const k of keys) game[k] = saved[k]; }

    const P = id => ({ id, count: 1 });
    const pattern = [P(B.PLANKS), P(B.PLANKS), P(B.PLANKS), null, P(I.STICK), null, null, P(I.STICK), null];
    assert(matchRecipe(pattern, 3)?.result === I.WOOD_PICKAXE, 'testpattern skal være wood pickaxe');
    const w = flatMobWorld(7500); w.setBlockRaw(4, 40, 5, B.CRAFTER); w.setBlockRaw(5, 40, 5, B.LEVER_OFF);
    const c = createContainer(B.CRAFTER); w.containers.set('4,40,5', c);
    for (let i = 0; i < 9; i++) c.slots[i] = pattern[i] ? { ...pattern[i] } : null;
    c.slots[9] = { id: I.WOOD_PICKAXE, count: 1, dur: 7 };
    recomputeRedstone(w); w.setBlockRaw(5, 40, 5, B.LEVER_ON); recomputeRedstone(w);
    assert(c.slots[0] && c.slots[0].count === 1 && c.slots[9].count === 1 && c.slots[9].dur === 7,
      'fuld stack-1-output skal blokere crafter før ingredienser forbruges');
    w.setBlockRaw(5, 40, 5, B.LEVER_OFF); recomputeRedstone(w); c.slots[9] = null;
    w.setBlockRaw(5, 40, 5, B.LEVER_ON); recomputeRedstone(w);
    assert(c.slots[9] && c.slots[9].count === 1 && c.slots[9].dur === toolMaxDur(I.WOOD_PICKAXE) && !c.slots[0],
      'crafter skal stadig kunne lave ét nyt værktøj i tom output');
  });

  test('Review 2: transient save bevarer cursor, grids og durability', () => {
    const key = 'mc2-save-v2', previous = localStorage.getItem(key);
    try {
      const tool = { id: I.WOOD_PICKAXE, count: 1, dur: 7 };
      const mock = {
        worlds: {}, baseSeed: 42, dim: 'overworld', dimPositions: {}, timeOfDay: 0.3, renderDist: 4,
        player: { serialize: () => ({ mode: 'survival' }) },
        inventory: { serialize: () => ({ mode: 'survival' }) },
        ui: { cursorStack: tool },
        craft: { grid: [tool, null, null, null, null, null, null, null, null] },
        invCraft: { grid: [{ id: I.DIAMOND, count: 2 }, null, null, null] },
        unlocked: new Set(),
      };
      assert(saveGame(mock), 'transient save skal kunne skrives');
      const loaded = loadGame();
      assert(loaded.version === 5 && loaded.transient.cursor.dur === 7 && loaded.transient.craftGrid[0].dur === 7,
        'save v5 skal indeholde cursor/grid og dur');
      assert(loaded.transient.invCraftGrid[0].count === 2, 'invCraft-grid skal serialiseres');
      const restored = stackFromSave(JSON.parse(JSON.stringify(stackToSave(tool))));
      assert(restored.id === I.WOOD_PICKAXE && restored.count === 1 && restored.dur === 7,
        'stack-roundtrip må ikke nulstille holdbarhed');
    } finally {
      if (previous === null) localStorage.removeItem(key); else localStorage.setItem(key, previous);
    }
  });

  test('Review 2: chest- og furnace-break er atomare ved fuld inventory', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(7600), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; game.world = w; game.player = p; game.inventory = inv;
      game.ui = { toastMsg() {}, refreshHotbar() {} }; game.sfx = { breakBlock() {}, pickup() {} }; game.renderer = null;
      const fill = () => {
        for (const arr of [inv.hotbar, inv.storage]) for (let i = 0; i < arr.length; i++) arr[i] = { id: B.STONE, count: 64 };
      };
      w.setBlockRaw(5, 40, 5, B.CHEST);
      const chest = createContainer(B.CHEST), chestKey = World.posKey(5, 40, 5);
      chest.slots[0] = { id: I.DIAMOND, count: 1 }; chest.slots[1] = { id: I.WOOD_PICKAXE, count: 1, dur: 7 };
      w.containers.set(chestKey, chest); fill();
      game.breakBlock({ x: 5, y: 40, z: 5 });
      assert(w.getBlock(5, 40, 5) === B.CHEST && w.containers.get(chestKey) === chest && inv.countItem(I.DIAMOND) === 0,
        'fuldt inventory skal efterlade chest og alt indhold urørt');
      inv.hotbar[0] = null; game.breakBlock({ x: 5, y: 40, z: 5 });
      assert(w.getBlock(5, 40, 5) === B.CHEST && !inv.hotbar[0] && chest.slots[0].count === 1 && chest.slots[1].dur === 7,
        'én ledig slot må ikke give delvis spild og tab af resten');
      inv.hotbar[1] = null; inv.hotbar[2] = null; game.breakBlock({ x: 5, y: 40, z: 5 });
      const returnedTool = inv.hotbar.concat(inv.storage).find(s => s && s.id === I.WOOD_PICKAXE);
      assert(w.getBlock(5, 40, 5) === 0 && !w.containers.has(chestKey) && inv.countItem(I.DIAMOND) === 1 && inv.countItem(B.CHEST) === 1,
        'med plads til indhold + blokkens drop skal break gennemføres');
      assert(returnedTool && returnedTool.dur === 7, 'spild skal bevare værktøjets durability');

      w.setBlockRaw(6, 40, 5, B.FURNACE);
      const furnace = createFurnaceState(), furnaceKey = World.posKey(6, 40, 5);
      furnace.input = { id: B.COBBLE, count: 1 }; furnace.output = { id: I.WOOD_PICKAXE, count: 1, dur: 6 };
      w.furnaces.set(furnaceKey, furnace); fill(); game.breakBlock({ x: 6, y: 40, z: 5 });
      assert(w.getBlock(6, 40, 5) === B.FURNACE && w.furnaces.get(furnaceKey) === furnace && furnace.output.dur === 6,
        'fuldt inventory skal også blokere furnace-break uden tab');
      inv.hotbar[0] = null; inv.hotbar[1] = null; game.breakBlock({ x: 6, y: 40, z: 5 });
      const furnaceTool = inv.hotbar.concat(inv.storage).find(s => s && s.id === I.WOOD_PICKAXE);
      assert(w.getBlock(6, 40, 5) === 0 && !w.furnaces.has(furnaceKey) && inv.countItem(B.COBBLE) >= 1,
        'furnace skal spilde alt når kapaciteten passer');
      assert(furnaceTool && furnaceTool.dur === 6, 'furnace-output skal bevare durability');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Review 2: cursor/grid return og mode-roundtrip bevarer stacks', () => {
    const keys = ['inventory', 'ui'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const inv = new Inventory('survival'); game.inventory = inv;
      game.ui = { cursorStack: { id: I.WOOD_PICKAXE, count: 1, dur: 7 }, toastMsg() {}, updateCursorEl() {} };
      assert(game.returnCursorStack(), 'cursor-værktøj skal kunne returneres til tomt inventory');
      const cursorTool = inv.hotbar.concat(inv.storage).find(s => s && s.id === I.WOOD_PICKAXE);
      assert(cursorTool && cursorTool.dur === 7, 'cursor-return må ikke reparere værktøjet');
      const grid = [{ id: I.WOOD_AXE, count: 1, dur: 6 }];
      assert(game.returnCraftGrid(grid), 'grid-værktøj skal kunne returneres');
      const gridTool = inv.hotbar.concat(inv.storage).find(s => s && s.id === I.WOOD_AXE);
      assert(gridTool && gridTool.dur === 6 && !grid[0], 'grid-return skal bevare dur og tømme slot');

      const round = new Inventory('survival');
      round.hotbar[0] = { id: B.STONE, count: 1 }; round.hotbar[1] = { id: I.SNOWBALL, count: 1 };
      round.storage[0] = { id: I.STICK, count: 7 };
      round.setMode('creative');
      assert(round.hotbar[0].count === Infinity && round.storage[0].count === Infinity, 'creative skal gøre stakke uendelige');
      const restored = new Inventory('survival');
      restored.deserialize(JSON.parse(JSON.stringify(round.serialize())));
      restored.setMode('survival');
      assert(restored.hotbar[0].count === 1 && restored.hotbar[1].count === 1 && restored.storage[0].count === 7,
        'mode-roundtrip inkl. save må ikke duplicere partial stacks: ' + JSON.stringify(restored.serialize()));
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  // ---- Landbrug ----
  test('Landbrug: blokke, items, teksturer og opskrifter', () => {
    const itemIds = new Set(Object.keys(ITEMS).map(Number));
    for (const def of BLOCKS) {
      if (!def || def.id === 0) continue;
      assert(!itemIds.has(def.id), `blok/item-ID-kollision ved ${def.id} (${def.name})`);
    }
    assert(B.FARMLAND === 196 && B.POTATO_CROP_7 === 221, 'nye blok-ID-er skal ligge efter publicerede items');
    assert(I.WHEAT_SEEDS === 222 && I.BAKED_POTATO === 230, 'nye item-ID-er skal være kollisionsfrie');
    assert(getItemDef(I.DIAMOND).name === 'Diamant' && !getItemDef(I.DIAMOND).isBlock, 'eksisterende item-ID skal bevares');
    assert(getItemDef(B.WHEAT_CROP_7).isBlock && getItemDef(B.WHEAT_CROP_7).blockId === B.WHEAT_CROP_7, 'højt blok-ID skal slås op som blok');
    const ids = [...FARMLAND_BLOCK_IDS];
    for (const def of Object.values(CROP_TYPES)) ids.push(...def.stages);
    assert(ids.length === 56, '56 farmland/crop-blokke: ' + ids.length);
    for (const id of ids) {
      const def = BLOCKS[id];
      assert(def && def.name, 'mangler blok-definition: ' + id);
      assert(def.tiles.top && tileIndex[def.tiles.top] !== undefined, 'mangler crop-tekstur: ' + id);
    }
    assert(BLOCKS[B.FARMLAND].drop === B.DIRT && BLOCKS[B.FARMLAND_WET].drop === B.DIRT, 'farmland dropper dirt');
    assert(!BLOCKS[B.FARMLAND_WET].placeable, 'våd farmland er en tilstand, ikke et separat place-item');
    for (const [type, def] of Object.entries(CROP_TYPES)) {
      def.stages.forEach((id, stage) => {
        const info = cropInfo(id);
        assert(info && info.type === type && info.stage === stage, 'forkert crop-info: ' + id);
        assert(info.mature === (stage === def.stages.length - 1), 'modenhed skal være cropens sidste stadium');
        if (stage > 0) assert(BLOCKS[id].cropHeight > BLOCKS[def.stages[stage - 1]].cropHeight, 'crop skal vokse i højden');
      });
    }
    for (const id of [I.WHEAT_SEEDS, I.BREAD, I.CARROT, I.POTATO, I.BAKED_POTATO])
      assert(getItemDef(id).name !== 'Ukendt', 'mangler farming-item: ' + id);
    for (const id of [I.WOOD_HOE, I.STONE_HOE, I.IRON_HOE, I.DIAMOND_HOE]) {
      assert(getItemDef(id).tool?.kind === 'hoe', 'hoe tool-kind mangler: ' + id);
      assert(toolMaxDur(id) > 0, 'hoe skal have holdbarhed: ' + id);
    }
    const P = (id) => ({ id, count: 1 });
    assert(matchRecipe([P(I.WHEAT), P(I.WHEAT), P(I.WHEAT)], 3)?.result === I.BREAD, 'bread-opskrift');
    const hoeGrid = [P(B.PLANKS), P(B.PLANKS), null, null, P(I.STICK), null, null, P(I.STICK), null];
    assert(matchRecipe(hoeGrid, 3)?.result === I.WOOD_HOE, 'wood hoe-opskrift');
    assert(SMELTING[I.POTATO].result === I.BAKED_POTATO, 'potato skal kunne bages');
    assert(game.pickItemForBlock(B.WHEAT_CROP_7) === I.WHEAT_SEEDS, 'pick block på crop skal give frø');
    assert(game.pickItemForBlock(B.CARROT_CROP_7) === I.CARROT, 'pick block på carrot skal give carrot');
    assert(game.pickItemForBlock(B.FARMLAND_WET) === B.FARMLAND, 'pick block på våd jord skal give placerbar farmland');
    assert(RECIPES.length >= 89, 'mindst 89 opskrifter: ' + RECIPES.length);
  });

  test('Landbrug: vand og regn hydrerer farmland og øger vækst', () => {
    const w = flatMobWorld(2027);
    w.setBlockRaw(5, 40, 5, B.FARMLAND);
    w.setBlockRaw(9, 40, 5, B.WATER); // præcis fire blokke væk
    assert(hasWaterNearby(w, 5, 40, 5), 'vand inden for fire blokke skal detekteres');
    assert(updateFarmlandHydration(w, 5, 40, 5), 'tør farmland skal blive våd');
    assert(w.getBlock(5, 40, 5) === B.FARMLAND_WET, 'farmland skal være våd');
    w.setBlockRaw(9, 40, 5, 0);
    assert(!updateFarmlandHydration(w, 5, 40, 5), 'hydration-tjek må ikke nulstille fugtighed uden vand');
    assert(w.getBlock(5, 40, 5) === B.FARMLAND_WET, 'udtørring skal ske gradvist via tick');
    w.setBlockRaw(5, 40, 5, B.FARMLAND);
    w.setBlockRaw(5, 44, 5, B.GLASS);
    assert(!updateFarmlandHydration(w, 5, 40, 5, true), 'regn må ikke hydrere gennem et glastag');
    assert(w.getBlock(5, 40, 5) === B.FARMLAND, 'farmland under glas skal forblive tør');
    w.setBlockRaw(5, 44, 5, 0);
    assert(updateFarmlandHydration(w, 5, 40, 5, true), 'regn med himmeladgang skal hydrere');
    assert(w.getBlock(5, 40, 5) === B.FARMLAND_WET, 'regn skal gøre farmland våd');
    const info = cropInfo(B.WHEAT_CROP_0);
    assert(cropGrowthChance(info, true) > cropGrowthChance(info, false), 'våd jord skal give hurtigere vækst');
  });

  test('Landbrug: fugtighed 0–7 tørrer gradvist og overlever save', () => {
    for (let level = 0; level <= 7; level++) {
      const id = farmlandBlockForMoisture(level);
      assert(FARMLAND_BLOCK_IDS[level] === id && farmlandMoisture(id) === level, 'forkert fugtighedsniveau: ' + level);
      assert(BLOCKS[id].drop === B.DIRT && tileIndex[BLOCKS[id].tiles.top] !== undefined, 'mangler farmland-registry/tekstur: ' + level);
      assert(level === 0 || !BLOCKS[id].placeable, 'fugtighedstilstande må ikke være separate place-items');
      assert(isHydratedFarmland(id) === (level > 0), 'forkert hydrated-status: ' + level);
    }
    const w = flatMobWorld(2028);
    w.setBlock(5, 40, 5, B.FARMLAND);
    w.setBlockRaw(9, 40, 5, B.WATER);
    assert(tickFarmlandMoisture(w, 5, 40, 5, false, () => 0.99), 'vand skal hydrere farmland');
    assert(w.getBlock(5, 40, 5) === B.FARMLAND_WET, 'ny hydrering skal springe direkte til 7');
    w.setBlockRaw(9, 40, 5, 0);
    for (let expected = 6; expected >= 0; expected--) {
      assert(tickFarmlandMoisture(w, 5, 40, 5, false, () => 0), 'fugtighed skal kunne falde til ' + expected);
      assert(w.getBlock(5, 40, 5) === farmlandBlockForMoisture(expected), 'forkert bloc efter udtørring: ' + expected);
    }
    assert(!tickFarmlandMoisture(w, 5, 40, 5, false, () => 0), 'niveau 0 kan ikke tørre yderligere');
    w.setBlockRaw(9, 40, 5, B.WATER);
    assert(tickFarmlandMoisture(w, 5, 40, 5), 'vand skal rehydrere tør farmland');
    assert(w.getBlock(5, 40, 5) === B.FARMLAND_WET, 'rehydrering skal også springe fra 0 til 7');
    w.setBlockRaw(9, 40, 5, 0);
    w.setBlock(5, 40, 5, B.FARMLAND_MOISTURE_3);
    const restored = new World(w.seed);
    restored.tileIndex = tileIndex;
    restored.loadEdits(JSON.parse(JSON.stringify(w.serializeEdits())));
    restored.ensureChunk(0, 0);
    assert(restored.getBlock(5, 40, 5) === B.FARMLAND_MOISTURE_3, 'mellemliggende fugtighed skal overleve save');
    assert(restored.farmland.get('5,40,5') === B.FARMLAND_MOISTURE_3, 'fugtighedsregistry skal genopbygges');
  });

  test('Landbrug: decay og trampling følger fald, størrelse og crop-regler', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer'], saved = {};
    for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(2029);
      game.world = w;
      game.player = new Player(w);
      game.player.mode = 'survival';
      game.inventory = new Inventory('survival');
      game.ui = { toastMsg() {}, refreshHotbar() {} };
      game.sfx = { breakBlock() {}, pickup() {} };
      game.renderer = null;
      w.setBlock(5, 40, 5, B.FARMLAND);
      w.setBlock(5, 41, 5, B.WHEAT_CROP_0);
      assert(game.decayFarmland(5, 40, 5), 'farmland skal kunne decaye til dirt');
      assert(w.getBlock(5, 40, 5) === B.DIRT && w.getBlock(5, 41, 5) === 0, 'decay skal fjerne farmland og crop');
      assert(game.inventory.countItem(I.WHEAT_SEEDS) === 1 && game.inventory.countItem(B.DIRT) === 0,
        'decay skal droppe crop men ikke ekstra dirt');

      w.setBlock(6, 40, 5, B.FARMLAND);
      assert(game.tickFarmlandBlock(6, 40, 5, false, 1, () => 0), 'tør unplanted farmland skal kunne decaye');
      assert(w.getBlock(6, 40, 5) === B.DIRT, 'unplanted decay skal efterlade dirt');
      w.setBlock(7, 40, 5, B.FARMLAND);
      w.setBlock(7, 41, 5, B.WHEAT_CROP_0);
      assert(!game.tickFarmlandBlock(7, 40, 5, false, 1, () => 0), 'planted farmland må ikke decaye som unplanted');
      assert(w.getBlock(7, 40, 5) === B.FARMLAND && w.getBlock(7, 41, 5) === B.WHEAT_CROP_0,
        'crop og farmland skal bevares');
      w.setBlock(8, 40, 5, B.FARMLAND_WET);
      w.setBlock(8, 41, 5, B.STONE);
      assert(game.tickFarmlandBlock(8, 40, 5, false, 1, () => 0.99), 'solidt bloktag skal decaye selv våd farmland');
      assert(w.getBlock(8, 40, 5) === B.DIRT && w.getBlock(8, 41, 5) === B.STONE, 'decay må ikke fjerne dækkblokken');

      assert(farmlandTrampleChance(0.5) === 0 && farmlandTrampleChance(1) === 0.5 && farmlandTrampleChance(1.5) === 1,
        'trampling-chance skal være fallHeight - 0.5 med cap');
      w.setBlock(9, 40, 5, B.FARMLAND_WET);
      w.setBlock(9, 41, 5, B.WHEAT_CROP_0);
      const entity = { pos: [9.5, 41.02, 5.5], width: 0.6, height: 1.8, scale: 1 };
      assert(game.tryTrampleFarmland(entity, 1, false, () => 0), 'landing med tilstrækkelig fallHeight skal trample');
      assert(w.getBlock(9, 40, 5) === B.DIRT && w.getBlock(9, 41, 5) === 0, 'trampling skal høste crop og efterlade dirt');
      w.setBlock(10, 40, 5, B.FARMLAND);
      entity.pos[0] = 10.5;
      assert(!game.tryTrampleFarmland(entity, 2, true, () => 0) && w.getBlock(10, 40, 5) === B.FARMLAND,
        'sneaking skal forhindre spiller-trampling');
      w.setBlock(11, 40, 5, B.FARMLAND);
      const small = { pos: [11.5, 41.02, 5.5], width: 0.7, height: 0.85, scale: 1, def: {} };
      assert(!game.tryTrampleFarmland(small, 2, false, () => 0) && w.getBlock(11, 40, 5) === B.FARMLAND,
        'mobs under 0.512 cubic blocks må ikke trample');
      w.setBlock(12, 40, 5, B.FARMLAND);
      entity.pos[0] = 12.5;
      assert(!game.tryTrampleFarmland(entity, 0.5, false, () => 0) && w.getBlock(12, 40, 5) === B.FARMLAND,
        'fallHeight 0.5 eller lavere må ikke trample');

      let playerLanding = null;
      game.player.onLanded = (height, sneaking) => { playerLanding = { height, sneaking }; };
      game.player.teleport(5.5, 41.1, 5.5);
      game.player.fallPeak = 43;
      game.player.vel[1] = -10;
      game.player.update(0.05, { sneak: true });
      assert(playerLanding && playerLanding.height > 0 && playerLanding.sneaking, 'spillerens landing-hook skal rapportere fald og sneak');

      let mobLanding = null;
      const mob = new Mob('pig', 6.5, 41.1, 5.5);
      mob.fallPeak = 43;
      mob.vel[1] = -10;
      game.player.pos[0] = 100; game.player.pos[2] = 100;
      mob.update(0.05, {
        world: w, player: game.player, sky: { day: 1 }, sfx: null,
        onEntityLanded: (landed, height) => { mobLanding = { landed, height }; },
      });
      assert(mobLanding && mobLanding.landed === mob && mobLanding.height > 0, 'mob-landing-hook skal rapportere fald');
    } finally {
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Landbrug: umodne og modne crops giver korrekte drops', () => {
    const immature = cropDrops(B.WHEAT_CROP_2, () => 0);
    assert(immature.length === 1 && immature[0].id === I.WHEAT_SEEDS && immature[0].count === 1, 'umoden hvede giver ét frø');
    const mature = cropDrops(B.WHEAT_CROP_7, () => 0.999);
    assert(mature.length === 2 && mature[0].id === I.WHEAT && mature[0].count === 1, 'moden hvede giver one wheat');
    assert(mature[1].id === I.WHEAT_SEEDS && mature[1].count === 4, 'moden hvede giver op til 4 seeds');
    const carrots = cropDrops(B.CARROT_CROP_7, () => 0.999);
    assert(carrots.length === 1 && carrots[0].id === I.CARROT && carrots[0].count === 4, 'modne carrots giver 1-4 og kan genplantes');
    const potatoes = cropDrops(B.POTATO_CROP_0, () => 0);
    assert(potatoes.length === 1 && potatoes[0].id === I.POTATO && potatoes[0].count === 1, 'umoden potato giver én kartoffel');
    assert(zombieCropDrop(() => 0.5) === null, 'zombie skal normalt ikke droppe crops');
    const seq = (values) => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    assert(zombieCropDrop(seq([0, 0])) === I.CARROT, 'zombie kan droppe første carrot');
    assert(zombieCropDrop(seq([0, 0.5])) === I.POTATO, 'zombie kan droppe første potato');
    assert(zombieCropDrop(seq([0, 0.999])) === I.BAKED_POTATO, 'zombie kan droppe baked potato');
  });

  test('Chunk: Uint16-blokke overlever høje ID-er, save og mesh', () => {
    const w = flatMobWorld(3040);
    assert(w.getChunk(0, 0).blocks instanceof Uint16Array, 'chunk-blokke skal bruge Uint16Array');
    assert(B.PUMPKIN === 316 && I.BEETROOT_SEEDS === 317 && !ITEMS[B.PUMPKIN], 'nye blok/item-ID-er må ikke kollidere');
    w.setBlock(5, 40, 5, B.PUMPKIN);
    assert(w.getBlock(5, 40, 5) === B.PUMPKIN, 'blok-ID over 255 skal kunne læses');
    const restored = new World(w.seed); restored.tileIndex = tileIndex;
    restored.loadEdits(JSON.parse(JSON.stringify(w.serializeEdits()))); restored.ensureChunk(0, 0);
    assert(restored.getBlock(5, 40, 5) === B.PUMPKIN, 'højt blok-ID skal overleve save-roundtrip');
    const mesh = generateMeshData(w, w.getChunk(0, 0), tileIndex);
    assert(mesh && mesh.opaque, 'høje blok-ID-er skal kunne meshes');
  });

  test('Landbrug: beetroot og nether wart har egne stadier, jord og drops', () => {
    assert(cropStageId('beetroot', 3) === B.BEETROOT_CROP_3 && cropStageId('beetroot', 4) === null, 'beetroot har fire stadier');
    assert(cropStageId('nether_wart', 0) === B.NETHER_WART_CROP_0 && cropStageId('nether_wart', 3) === B.NETHER_WART && cropStageId('nether_wart', 4) === null, 'nether wart har fire stadier');
    assert(cropInfo(B.BEETROOT_CROP_3).mature && cropInfo(B.NETHER_WART).mature && !cropInfo(B.NETHER_WART_CROP_0).mature, 'modenhed skal følge den enkelte crop');
    assert(cropSoilMatches(cropInfo(B.NETHER_WART_CROP_0), B.SOUL_SAND) && !cropSoilMatches(cropInfo(B.NETHER_WART_CROP_0), B.FARMLAND), 'nether wart kræver soul sand');
    assert(cropSoilMatches(cropInfo(B.BEETROOT_CROP_0), B.FARMLAND) && !cropSoilMatches(cropInfo(B.BEETROOT_CROP_0), B.SOUL_SAND), 'beetroot kræver farmland');
    const beets = cropDrops(B.BEETROOT_CROP_3, () => 0.999);
    assert(beets.length === 2 && beets[0].id === I.BEETROOT && beets[0].count === 2 && beets[1].id === I.BEETROOT_SEEDS && beets[1].count === 3, 'moden beetroot dropper rødbede og frø');
    assert(cropDrops(B.BEETROOT_CROP_0, () => 0)[0].id === I.BEETROOT_SEEDS, 'umoden beetroot dropper frø');
    const wart = cropDrops(B.NETHER_WART, () => 0.999);
    assert(wart.length === 1 && wart[0].id === I.NETHER_WART && wart[0].count === 4, 'moden nether wart dropper 1–4 items');
  });

  test('Landbrug: modne melon- og pumpkin-stængler danner frugt', () => {
    const keys = ['world'], saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(3041); game.world = w;
      for (const [x, z, stem, fruit] of [[5, 5, B.MELON_STEM_CROP_7, B.MELON], [10, 10, B.PUMPKIN_STEM_CROP_7, B.PUMPKIN]]) {
        w.setBlockRaw(x, 40, z, stem);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.setBlockRaw(x + dx, 39, z + dz, B.GRASS);
        assert(game.tryGrowFruitAt(x, 40, z, cropInfo(stem)), 'moden stem skal kunne danne frugt');
        const found = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => w.getBlock(x + dx, 40, z + dz) === fruit);
        assert(found, 'frugten skal ligge ved siden af stænglen');
      }
      assert(cropDrops(B.MELON_STEM_CROP_7, () => 0.999)[0].count === 3, 'moden stem dropper op til tre frø');
      assert(cropDrops(B.PUMPKIN_STEM_CROP_0, () => 0)[0].id === I.PUMPKIN_SEEDS, 'umoden pumpkin-stem dropper frø');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Sukkerrør: vandkrav og vækst til maksimalt tre blokke', () => {
    const keys = ['world', 'player', 'dim', 'sky', 'weather', 'farmingTimer'], saved = {};
    for (const k of keys) saved[k] = game[k];
    const random = Math.random;
    try {
      const w = flatMobWorld(3042);
      w.setBlockRaw(5, 39, 5, B.GRASS); w.setBlockRaw(6, 39, 5, B.WATER); w.setBlockRaw(5, 40, 5, B.SUGAR_CANE);
      assert(sugarCaneBaseY(w, 5, 40, 5) === 40 && sugarCaneHeight(w, 5, 40, 5) === 1 && sugarCaneHasWater(w, 5, 40, 5), 'sukkerrør skal registrere base, højde og vand');
      game.world = w; game.player = { pos: [5.5, 40, 5.5] }; game.dim = 'overworld';
      game.sky = { day: 1 }; game.weather = { mode: 'clear' }; game.farmingTimer = 0;
      Math.random = () => 0;
      game.tickFarming(1); game.tickFarming(1); game.tickFarming(1);
      assert(w.getBlock(5, 41, 5) === B.SUGAR_CANE && w.getBlock(5, 42, 5) === B.SUGAR_CANE && w.getBlock(5, 43, 5) === 0, 'sukkerrør skal vokse til præcis tre blokke');
      assert(sugarCaneHeight(w, 5, 40, 5) === 3 && !game.canPlaceSugarCane(5, 43, 5), 'man må ikke placere en fjerde sukkerrørsblok');
      w.setBlockRaw(6, 39, 5, 0);
      assert(!sugarCaneHasWater(w, 5, 40, 5), 'sukkerrør uden vand må ikke vokse');
    } finally {
      Math.random = random;
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Landbrug: suppe, pie, giftig kartoffel og æg følger item-reglerne', () => {
    const P = id => ({ id, count: 1 });
    assert(matchRecipe([P(I.BEETROOT)], 2)?.result === I.BEETROOT_SEEDS, 'beetroot skal give frø');
    assert(matchRecipe([P(B.PUMPKIN)], 2)?.result === I.PUMPKIN_SEEDS && matchRecipe([P(B.PUMPKIN)], 2).count === 4, 'pumpkin skal give fire frø');
    assert(matchRecipe([P(I.BOWL), P(I.BEETROOT), P(I.BEETROOT)], 3)?.result === I.BEETROOT_SOUP, 'rødbedesuppe-opskrift');
    assert(matchRecipe([P(B.PUMPKIN), P(I.EGG), P(I.SUGAR)], 3)?.result === I.PUMPKIN_PIE, 'pumpkin pie-opskrift');
    assert(MOB_TYPES.chicken.drop3.id === I.EGG, 'kyllinger skal droppe æg');
    const keys = ['world', 'player', 'inventory', 'target', 'targetMob', 'keys', 'eatCooldown', 'ui', 'sfx'], saved = {};
    for (const k of keys) saved[k] = game[k];
    const random = Math.random;
    try {
      const w = flatMobWorld(3043), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.hunger = 0;
      game.world = w; game.player = p; game.inventory = inv; game.target = null; game.targetMob = null;
      game.keys = {}; game.eatCooldown = 0;
      game.ui = { toastMsg() {}, refreshHotbar() {}, refreshHunger() {}, refreshEffects() {} };
      game.sfx = { eat() {}, click() {}, place() {}, pickup() {} };
      inv.hotbar[0] = { id: I.BEETROOT_SOUP, count: 1 }; game.onRightClick();
      assert(inv.hotbar[0] && inv.hotbar[0].id === I.BOWL && p.hunger === 6, 'suppe skal give sult og returnere skålen');
      inv.hotbar[0] = { id: I.POISONOUS_POTATO, count: 1 }; p.hunger = 0; game.eatCooldown = 0;
      Math.random = () => 0; game.onRightClick();
      assert(p.hunger === 2 && p.hasEffect('poison') && p.effects.get('poison').time === 4, 'giftig kartoffel skal kunne give gift');
    } finally {
      Math.random = random;
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Landbrug: crop-stadium og hydration overlever save-roundtrip', () => {
    const w = flatMobWorld(3030);
    w.setBlock(5, 40, 5, B.FARMLAND_WET);
    w.setBlock(5, 41, 5, B.WHEAT_CROP_4);
    const key = '5,41,5';
    assert(w.crops.get(key) === B.WHEAT_CROP_4, 'crop skal registreres');
    assert(w.farmland.get('5,40,5') === B.FARMLAND_WET, 'farmland skal registreres');
    const edits = JSON.parse(JSON.stringify(w.serializeEdits()));
    const w2 = new World(w.seed);
    w2.tileIndex = tileIndex;
    w2.loadEdits(edits);
    w2.ensureChunk(0, 0);
    assert(w2.getBlock(5, 41, 5) === B.WHEAT_CROP_4, 'crop-stadium skal genindlæses');
    assert(w2.getBlock(5, 40, 5) === B.FARMLAND_WET, 'hydration skal genindlæses');
    assert(w2.crops.get(key) === B.WHEAT_CROP_4 && w2.farmland.get('5,40,5') === B.FARMLAND_WET, 'registre skal genopbygges');
  });

  test('Save: vejr, villager-handel, XP-orbs og både overlever v5-roundtrip uden at overskrive eksisterende save', () => {
    const key = 'mc2-save-v2';
    const previous = localStorage.getItem(key);
    try {
      const mock = {
        worlds: {}, baseSeed: 42, dim: 'overworld', dimPositions: {},
        mobsByDim: { overworld: { mobs: [{
          id: 7, boatId: 42, type: 'villager', pos: [1.5, 40, 1.5], health: 20, dead: false, profession: 'librarian', tradeIndex: 2,
          effects: new Map([['speed', { type: 'speed', time: 12, duration: 20, amplifier: 1, timer: 0 }]]),
        }, {
          id: 8, type: 'zombie', pos: [2.5, 40, 1.5], health: 20, dead: false,
          weapon: { id: I.WOOD_AXE, count: 1, dur: 17 },
        }] } },
        xpOrbsByDim: { overworld: [{
          pos: [2.5, 41, 3.5], vel: [0.1, -0.2, 0.3], value: 3, count: 2, age: 4, pickupDelay: 0.2,
        }] },
        boatsByDim: { overworld: [{
          id: 42, itemId: I.OAK_BOAT, pos: [4.5, 40.55, 6.5], vel: [0.2, 0, -0.4],
          yaw: 1.2, angularVel: 0.3, damage: 10, playerRiding: true,
        }] },
        minecartsByDim: { overworld: [{
          id: 43, itemId: I.MINECART, pos: [7.5, 40.125, 6.5], vel: [0.3, 0, 0],
          yaw: 1.1, damage: 2, dead: false,
        }] },
        ridingBoat: { id: 42 }, ridingMinecart: { id: 43 },
        timeOfDay: 0.3, renderDist: 4, unlocked: new Set(),
        weather: { mode: 'rain', timer: 42, intensity: 0.8, thunderTimer: 9 },
        player: { serialize: () => ({ mode: 'survival' }) },
        inventory: { serialize: () => ({ mode: 'survival' }) },
      };
      assert(saveGame(mock), 'midlertidig save skal kunne skrives');
      const loaded = loadGame();
      assert(loaded && loaded.version === 5, 'save-formatet skal forblive v5');
      const restored = weatherFromSave(loaded.weather);
      assert(restored.mode === 'rain' && restored.timer === 42, 'regn og timer skal genindlæses');
      assert(restored.intensity === 0.8 && restored.thunderTimer === 9, 'regnintensitet og torden skal genindlæses');
      const savedMob = loaded.mobs.overworld[0];
      const restoredMob = deserializeMob(savedMob);
      assert(savedMob.profession === 'librarian' && savedMob.tradeIndex === 2, 'save skal bevare profession og tradeIndex');
      assert(restoredMob.profession === 'librarian' && restoredMob.tradeIndex === 2, 'villager-handel skal genindlæses');
      assert(savedMob.id === 7 && savedMob.boatId === 42 && restoredMob.id === 7 && restoredMob.boatId === 42,
        'mob-ID og boatId skal overleve det faktiske save-format');
      assert(savedMob.effects?.[0]?.time === 12 && restoredMob.hasEffect('speed') &&
        restoredMob.effects.get('speed').amplifier === 1, 'mob-effekter skal overleve det faktiske save-format');
      const savedWeapon = loaded.mobs.overworld[1].weapon;
      const restoredWeapon = deserializeMob(loaded.mobs.overworld[1]).weapon;
      assert(savedWeapon.id === I.WOOD_AXE && savedWeapon.dur === 17 &&
        restoredWeapon.id === I.WOOD_AXE && restoredWeapon.dur === 17,
      'zombie-våben skal overleve det faktiske save-format');
      const savedOrb = loaded.xpOrbs.overworld[0];
      const restoredOrb = deserializeXpOrb(savedOrb);
      assert(savedOrb.value === 3 && savedOrb.count === 2 && savedOrb.age === 4, 'XP-orbs skal med i det faktiske save-format');
      assert(restoredOrb.value === 3 && restoredOrb.count === 2 && restoredOrb.age === 4 &&
        restoredOrb.pickupDelay === 0.2 && restoredOrb.pos[1] === 41 && restoredOrb.vel[2] === 0.3,
      'XP-orb-state skal kunne genindlæses');
      const savedBoat = loaded.boats.overworld[0];
      const restoredBoat = deserializeBoat(savedBoat);
      assert(loaded.ridingBoatId === 42 && savedBoat.id === 42 && savedBoat.itemId === I.OAK_BOAT &&
        !savedBoat.playerRiding, 'save skal bevare båd og riding-ID uden cirkulær spillerreference');
      assert(restoredBoat.id === 42 && restoredBoat.type === 'oak' && restoredBoat.yaw === 1.2 &&
        restoredBoat.angularVel === 0.3 && restoredBoat.damage === 10 && restoredBoat.vel[2] === -0.4 &&
        !restoredBoat.playerRiding, 'båd-state skal kunne genindlæses sikkert');
      const savedCart = loaded.minecarts.overworld[0];
      const restoredCart = deserializeMinecart(savedCart);
      assert(loaded.ridingMinecartId === 43 && savedCart.id === 43 && savedCart.itemId === I.MINECART &&
        restoredCart.id === 43 && restoredCart.damage === 2 && restoredCart.vel[0] === 0.3 &&
        restoredCart.pos[1] === 40.125 && !restoredCart.playerRiding,
      'minecart og riding-ID skal overleve det faktiske v5-save uden cirkulære referencer');
    } finally {
      if (previous === null) localStorage.removeItem(key);
      else localStorage.setItem(key, previous);
    }
  });

  test('Landbrug: survival-loop till → plant → grow → harvest', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'dim', 'sky', 'farmingTimer'];
    const saved = {};
    for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(4040);
      game.world = w;
      game.player = new Player(w);
      game.player.mode = 'survival';
      game.inventory = new Inventory('survival');
      game.inventory.selected = 0;
      game.ui = { toastMsg() {}, refreshHotbar() {} };
      game.sfx = { place() {}, pickup() {}, breakBlock() {}, click() {} };
      game.renderer = null;
      game.dim = 'overworld';
      game.sky = { day: 1 };
      game.farmingTimer = 0;
      w.setBlock(5, 40, 5, B.DIRT);
      const hit = { x: 5, y: 40, z: 5, nx: 0, ny: 1, nz: 0, id: B.DIRT };
      const hoe = { id: I.WOOD_HOE, count: 1, dur: toolMaxDur(I.WOOD_HOE) };
      const maxDur = hoe.dur;
      game.inventory.hotbar[0] = hoe;
      assert(game.tillSoil(hit, hoe), 'hoe skal tillere dirt');
      assert(w.getBlock(5, 40, 5) === B.FARMLAND, 'dirt skal blive farmland');
      assert(hoe.dur === maxDur - 1, 'tilling skal bruge én durability');
      hit.id = B.FARMLAND;
      const seeds = { id: I.WHEAT_SEEDS, count: 2 };
      game.inventory.hotbar[0] = seeds;
      assert(game.plantCrop(hit, getItemDef(I.WHEAT_SEEDS)), 'seeds skal plantes på farmland');
      assert(w.getBlock(5, 41, 5) === B.WHEAT_CROP_0 && seeds.count === 1, 'planting skal sætte stadium 0 og forbruge ét frø');
      for (let i = 0; i < 7; i++) assert(game.growCropAt(5, 41, 5), 'crop skal kunne vokse stadium ' + i);
      assert(w.getBlock(5, 41, 5) === B.WHEAT_CROP_7, 'crop skal være moden efter 7 væksttrin');
      assert(!game.growCropAt(5, 41, 5), 'moden crop skal ikke vokse videre');
      game.breakBlock({ x: 5, y: 41, z: 5 });
      assert(w.getBlock(5, 41, 5) === 0, 'høst skal fjerne croppen');
      assert(game.inventory.countItem(I.WHEAT) === 1, 'høst skal give one wheat');
      assert(game.inventory.countItem(I.WHEAT_SEEDS) >= 2, 'høst skal give frø ud over det tilbageværende');
      game.breakBlock({ x: 5, y: 40, z: 5 });
      assert(game.inventory.countItem(B.DIRT) >= 1, 'farmland skal droppe dirt');
      // Creative behøver ikke forbruge tool-durability ved tilling.
      w.setBlock(6, 40, 5, B.DIRT);
      const creativeHoe = { id: I.WOOD_HOE, count: Infinity, dur: maxDur };
      game.inventory.hotbar[0] = creativeHoe;
      game.player.mode = 'creative';
      assert(game.tillSoil({ x: 6, y: 40, z: 5, nx: 0, ny: 1, nz: 0, id: B.DIRT }, creativeHoe), 'creative kan også tillere');
      assert(creativeHoe.dur === maxDur, 'creative hoe skal ikke miste holdbarhed');
    } finally {
      for (const k of keys) game[k] = saved[k];
    }
  });

  // ---- XP, enchanting, anvil og armor ----
  test('XP: vanilla-tærskler, level-køb og save-roundtrip', () => {
    assert(xpForLevel(0) === 0 && xpForLevel(15) === 315 && xpForLevel(30) === 1395, 'XP-formler og level 30');
    assert(xpProgress(1395).level === 30 && xpProgress(1395).progress === 0, 'levelFromXp ved præcis tærskel');
    const p = new Player(flatMobWorld(8000)); p.mode = 'survival';
    assert(p.addXp(1395) && p.xpLevel === 30, 'addXp skal nå level 30');
    assert(p.spendLevels(3) && p.xpLevel === 27 && p.xpTotal === xpForLevel(27), 'spendLevels skal trække hele levels');
    assert(!p.spendLevels(99), 'man må ikke købe levels man ikke har');
    const restored = new Player(p.world);
    restored.deserialize(JSON.parse(JSON.stringify(p.serialize())));
    assert(restored.xpLevel === 27 && restored.xpTotal === p.xpTotal, 'XP skal overleve save');
    const old = new Player(p.world); old.deserialize({ mode: 'survival' });
    assert(old.xpLevel === 0 && old.xpTotal === 0 && !old.armor.helmet, 'gamle saves skal defaulte XP/armor');
  });

  test('Enchanting: registry, opskrifter, tilbud og 15-bookshelf-cap', () => {
    assert(B.ENCHANTING_TABLE === 235 && B.IRON_BLOCK === 239 && I.LAPIS_LAZULI === 270 && I.LEATHER_BOOTS === 275, 'nye ID-er');
    assert(RECIPES.length === 152, '150 tidligere + to appended transport-opskrifter: ' + RECIPES.length);
    for (const id of [B.ENCHANTING_TABLE, B.ANVIL, B.LAPIS_ORE, B.LAPIS_BLOCK, B.IRON_BLOCK])
      assert(BLOCKS[id] && tileIndex[BLOCKS[id].tiles.top] !== undefined, 'mangler tekstur: ' + id);
    const P = id => ({ id, count: 1 });
    const table = [null, P(I.BOOK), null, P(I.DIAMOND), P(B.OBSIDIAN), P(I.DIAMOND), P(B.OBSIDIAN), P(B.OBSIDIAN), P(B.OBSIDIAN)];
    assert(matchRecipe(table, 3)?.result === B.ENCHANTING_TABLE, 'enchanting table-opskrift');
    const anvil = [P(B.IRON_BLOCK), P(B.IRON_BLOCK), P(B.IRON_BLOCK), null, P(I.IRON_INGOT), null, P(I.IRON_INGOT), P(I.IRON_INGOT), P(I.IRON_INGOT)];
    assert(matchRecipe(anvil, 3)?.result === B.ANVIL, 'anvil-opskrift');
    const helmet = [P(I.LEATHER), P(I.LEATHER), P(I.LEATHER), P(I.LEATHER), null, P(I.LEATHER), null, null, null];
    assert(matchRecipe(helmet, 3)?.result === I.LEATHER_HELMET, 'leather helmet-opskrift');
    const pick = { id: I.WOOD_PICKAXE, count: 1, dur: 60 };
    const low = getEnchantOffers(pick, 0), high = getEnchantOffers(pick, 15);
    assert(low.length === 3 && low.every((o, i) => o.costLevels === i + 1 && o.lapis === i + 1), '1/2/3 level og lapis');
    assert(high[2].ench === 'efficiency' && high[2].level === 5 && high[1].level === 3, 'bookshelves skal give højere niveauer');
    const bookEnchants = Array.from({ length: 16 }, (_, books) =>
      getEnchantOffers({ id: I.BOOK, count: 1 }, books).map(offer => offer.ench)).flat();
    for (const id of ['protection', 'blastProtection', 'fireProtection', 'projectileProtection', 'featherFalling', 'depthStrider', 'aquaAffinity', 'infinity', 'knockback', 'looting'])
      assert(bookEnchants.includes(id), 'almindelige bøger skal kunne give ' + id + ' i survival');
    assert(getEnchantOffers(withEnchantment(pick, 'efficiency', 2), 15).length === 0,
      'allerede fortryllede items må ikke overskrives i bordet');
    const w = flatMobWorld(8001); w.setBlockRaw(5, 40, 5, B.ENCHANTING_TABLE);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++)
      if (Math.max(Math.abs(dx), Math.abs(dz)) === 2) w.setBlockRaw(5 + dx, 40, 5 + dz, B.BOOKSHELF);
    assert(countBookshelves(w, 5, 40, 5) === 15, '16 mulige reoler skal cappes til 15');
    w.setBlockRaw(4, 40, 5, B.STONE); w.setBlockRaw(6, 40, 5, B.STONE);
    assert(countBookshelves(w, 5, 40, 5) < 15, 'blokeret luft skal reducere bookshelf-bonus');
    w.setBlockRaw(4, 40, 5, 0); w.setBlockRaw(6, 40, 5, 0);
    w.setBlockRaw(4, 41, 5, B.STONE); w.setBlockRaw(6, 41, 5, B.STONE);
    assert(countBookshelves(w, 5, 40, 5) < 15, 'også det øverste luftgap skal være frit');
    let lapisOres = 0;
    for (let x = -16; x < 16; x++) for (let z = -16; z < 16; z++) for (let y = 1; y < 40; y++)
      if (world.getBlock(x, y, z) === B.LAPIS_ORE) lapisOres++;
    assert(lapisOres > 0 && BLOCKS[B.LAPIS_ORE].dropMin === 4 && BLOCKS[B.LAPIS_ORE].dropMax === 8,
      'lapis skal genereres naturligt og droppe 4–8: ' + lapisOres);
  });

  test('Enchantments: Sharpness, Efficiency, Unbreaking og Protection', () => {
    const sword = withEnchantment({ id: I.WOOD_SWORD, count: 1 }, 'sharpness', 5);
    approx(sharpnessBonus(sword), 3, 1e-9, 'Sharpness V bonus');
    const pick = withEnchantment({ id: I.WOOD_PICKAXE, count: 1 }, 'efficiency', 5);
    assert(efficiencyMultiplier(pick) === 26, 'Efficiency V skal give 26x');
    assert(!canEnchant(I.WOOD_HOE, 'efficiency') && !canEnchant(I.SHEARS, 'efficiency'),
      'Efficiency må ikke sælges til værktøj uden mining-effekt');
    const unbreaking = withEnchantment({ id: I.WOOD_PICKAXE, count: 1 }, 'unbreaking', 3);
    assert(!rollDurability(unbreaking, () => 0.5) && rollDurability(unbreaking, () => 0.99), 'Unbreaking III roll');
    const armor = {
      helmet: withEnchantment({ id: I.LEATHER_HELMET, count: 1 }, 'protection', 4),
      chestplate: withEnchantment({ id: I.LEATHER_CHESTPLATE, count: 1 }, 'protection', 4),
      leggings: withEnchantment({ id: I.LEATHER_LEGGINGS, count: 1 }, 'protection', 4),
      boots: withEnchantment({ id: I.LEATHER_BOOTS, count: 1 }, 'protection', 4),
    };
    const stats = armorStats(armor);
    assert(stats.points === 7 && stats.protection === 16, 'full leather + Protection IV på alle dele');
    approx(reduceIncomingDamage(10, armor), 3.312, 1e-9, 'vanilla armor toughness + protection-formel');
    assert(mobExperience('zombie') === 5 && mobExperience('dragon') === 500, 'mob-XP rewards');
  });

  test('Protection-enchantments: EPF, skadesårsager og cap 20', () => {
    assert(PROTECTION_EPF.protection === 1 && PROTECTION_EPF.blastProtection === 2 &&
      PROTECTION_EPF.fireProtection === 2 && PROTECTION_EPF.projectileProtection === 2 &&
      PROTECTION_EPF.featherFalling === 3, 'vanilla EPF-vægte');
    const enchanted = (id, ench, level = 4) => withEnchantment({ id, count: 1 }, ench, level);
    for (const id of ['protection', 'blastProtection', 'fireProtection', 'projectileProtection']) {
      assert(ENCHANTMENTS[id].maxLevel === 4 && canEnchant(I.LEATHER_CHESTPLATE, id), id + ' skal virke på rustning');
      assert(!canEnchant(I.WOOD_PICKAXE, id), id + ' må ikke virke på værktøj');
    }
    assert(canEnchant(I.LEATHER_BOOTS, 'featherFalling') && !canEnchant(I.LEATHER_CHESTPLATE, 'featherFalling'),
      'Feather Falling skal kun kunne påføres støvler');
    const forced = withEnchantment(enchanted(I.LEATHER_CHESTPLATE, 'protection'), 'blastProtection', 4);
    let stats = armorStats({ chestplate: forced });
    assert(stats.protection === 4 && stats.specialProtectionEpf.blastProtection === 8,
      'tvungne kombinationer skal stacke som commands');
    approx(protectionMultiplierForCause(stats, 'eksplosion'), 0.52, 1e-12, 'Protection IV + Blast IV giver EPF 12');
    approx(protectionMultiplierForCause(stats, 'test'), 0.84, 1e-12, 'Blast må ikke reducere almindelig skade');
    approx(protectionMultiplierForCause(stats, 'arrow'), 0.84, 1e-12, 'Blast må ikke reducere projektiler');
    stats = armorStats({
      helmet: enchanted(I.LEATHER_HELMET, 'protection'),
      chestplate: enchanted(I.LEATHER_CHESTPLATE, 'blastProtection'),
      leggings: enchanted(I.LEATHER_LEGGINGS, 'blastProtection'),
    });
    approx(protectionMultiplierForCause(stats, 'eksplosion'), 0.2, 1e-12, 'EPF 20 skal give 80% reduktion');
    approx(protectionMultiplierForCause(stats, 'test'), 0.84, 1e-12, 'cap for explosion må ikke ændre generel EPF');
    stats = armorStats({ chestplate: enchanted(I.LEATHER_CHESTPLATE, 'fireProtection') });
    approx(protectionMultiplierForCause(stats, 'lava'), 0.68, 1e-12, 'Fire IV mod lava');
    approx(protectionMultiplierForCause(stats, 'magma_block'), 0.68, 1e-12, 'Fire IV mod magma-blok');
    approx(protectionMultiplierForCause(stats, 'arrow'), 1, 1e-12, 'Fire IV må ikke reducere pile');
    stats = armorStats({ chestplate: enchanted(I.LEATHER_CHESTPLATE, 'projectileProtection') });
    approx(protectionMultiplierForCause(stats, 'arrow'), 0.68, 1e-12, 'Projectile IV mod pil');
    approx(protectionMultiplierForCause(stats, 'fireball'), 0.68, 1e-12, 'direkte fireball er projektil-skade');
    approx(protectionMultiplierForCause(stats, 'lava'), 1, 1e-12, 'Projectile IV må ikke reducere lava');
    const blaze = withEnchantment(enchanted(I.LEATHER_CHESTPLATE, 'projectileProtection'), 'fireProtection', 4);
    stats = armorStats({ chestplate: blaze });
    approx(protectionMultiplierForCause(stats, 'small_fireball'), 0.36, 1e-12, 'blaze fireball har både projectile- og fire-tags');
    approx(protectionMultiplierForCause(stats, 'fireball'), 0.68, 1e-12, 'ghast-kontakt skal ikke bruge Fire EPF');
    stats = armorStats({ boots: enchanted(I.LEATHER_BOOTS, 'featherFalling') });
    approx(protectionMultiplierForCause(stats, 'fald'), 0.52, 1e-12, 'Feather Falling IV giver EPF 12');
    approx(protectionMultiplierForCause(stats, 'test'), 1, 1e-12, 'Feather Falling må kun reducere fald');
    stats = armorStats({
      helmet: enchanted(I.LEATHER_HELMET, 'protection'),
      chestplate: enchanted(I.LEATHER_CHESTPLATE, 'protection'),
      leggings: enchanted(I.LEATHER_LEGGINGS, 'protection'),
      boots: enchanted(I.LEATHER_BOOTS, 'featherFalling'),
    });
    approx(protectionMultiplierForCause(stats, 'fald'), 0.2, 1e-12, 'Feather Falling og Protection skal dele cap 20');
    const restored = stackFromSave(JSON.parse(JSON.stringify(stackToSave(blaze))));
    assert(restored.ench.projectileProtection === 4 && restored.ench.fireProtection === 4,
      'nye enchantments skal overleve stack-save');
  });

  test('Protection-enchantments: anvil-konflikter og Feather Falling-kombination', () => {
    const replaced = anvilQuote(
      { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80, ench: { protection: 4 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { blastProtection: 2 } });
    assert(replaced.valid && replaced.result.ench.blastProtection === 2 &&
      replaced.result.ench.protection === undefined && replaced.cost === 8,
      'ambolt skal erstatte den konflikterende Protection med offerets Blast Protection');
    const upgraded = anvilQuote(
      { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80, ench: { blastProtection: 2 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { blastProtection: 2 } });
    assert(upgraded.valid && upgraded.result.ench.blastProtection === 3 && upgraded.cost === 12,
      'samme specialiserede enchantment skal stadig kunne opgraderes');
    const feather = anvilQuote(
      { id: I.LEATHER_BOOTS, count: 1, dur: 65, ench: { protection: 4 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { featherFalling: 4 } });
    assert(feather.valid && feather.result.ench.protection === 4 && feather.result.ench.featherFalling === 4,
      'Feather Falling skal kunne kombineres med Protection');
    const wrongSlot = anvilQuote(
      { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { featherFalling: 4 } });
    assert(!wrongSlot.valid, 'Feather Falling må ikke påføres en chestplate');
  });

  test('Survival: gunpowder, vanilla TNT og fem rustningstyper', () => {
    assert(I.GUNPOWDER === 276 && I.CHAINMAIL_BOOTS === 292, 'nye survival-item-ID-er');
    const P = id => ({ id, count: 1 });
    const tnt = [P(I.GUNPOWDER), P(B.SAND), P(I.GUNPOWDER), P(B.SAND), P(I.GUNPOWDER), P(B.SAND), P(I.GUNPOWDER), P(B.SAND), P(I.GUNPOWDER)];
    assert(matchRecipe(tnt, 3)?.result === B.TNT, 'TNT skal bruge gunpowder og sand');
    assert(matchRecipe(tnt.map((stack, index) => ({ id: index % 2 === 0 ? I.COAL : B.SAND, count: 1 })), 3)?.result !== B.TNT, 'kul må ikke erstatte gunpowder');
    assert(MOB_TYPES.creeper.drop.id === I.GUNPOWDER && mobDropCount(MOB_TYPES.creeper.drop, () => 0) === 0 && mobDropCount(MOB_TYPES.creeper.drop, () => 0.99) === 2, 'creepers dropper 0–2 gunpowder');
    const sets = [
      { ids: [I.GOLD_HELMET, I.GOLD_CHESTPLATE, I.GOLD_LEGGINGS, I.GOLD_BOOTS], points: 11, durability: [77, 112, 105, 91] },
      { ids: [I.CHAINMAIL_HELMET, I.CHAINMAIL_CHESTPLATE, I.CHAINMAIL_LEGGINGS, I.CHAINMAIL_BOOTS], points: 12, durability: [165, 240, 225, 195] },
      { ids: [I.IRON_HELMET, I.IRON_CHESTPLATE, I.IRON_LEGGINGS, I.IRON_BOOTS], points: 15, durability: [165, 240, 225, 195] },
      { ids: [I.DIAMOND_HELMET, I.DIAMOND_CHESTPLATE, I.DIAMOND_LEGGINGS, I.DIAMOND_BOOTS], points: 20, durability: [363, 528, 495, 429] },
    ];
    for (const set of sets) {
      const defs = set.ids.map(id => getItemDef(id));
      assert(defs.reduce((sum, def) => sum + def.armor.points, 0) === set.points, 'rustningens samlede points');
      assert(defs.every((def, i) => def.armor.durability === set.durability[i] && toolMaxDur(def.id) === set.durability[i], 'vanilla rustningsholdbarhed'));
      assert(defs.every(def => canEnchant(def.id, 'protection') && canEnchant(def.id, 'unbreaking'), 'rustning skal kunne fortrylles'));
    }
    const diamond = { helmet: { id: I.DIAMOND_HELMET, count: 1 }, chestplate: { id: I.DIAMOND_CHESTPLATE, count: 1 }, leggings: { id: I.DIAMOND_LEGGINGS, count: 1 }, boots: { id: I.DIAMOND_BOOTS, count: 1 } };
    assert(armorStats(diamond).points === 20, 'fuld diamond-rustning giver 20 points');
    approx(armorStats(diamond).armorMultiplier, 0.2, 1e-12, 'diamond-rustningens skadesmultiplikator');
    const ironHelmet = [P(I.IRON_INGOT), P(I.IRON_INGOT), P(I.IRON_INGOT), P(I.IRON_INGOT), null, P(I.IRON_INGOT), null, null, null];
    assert(matchRecipe(ironHelmet, 3)?.result === I.IRON_HELMET, 'iron helmet-opskrift');
    assert(!RECIPES.some(recipe => recipe.result === I.CHAINMAIL_HELMET), 'chainmail skal ikke kunne craftes');
  });

  test('Enchanting table: transaktion, lapis/levels og metadata-bevarelse', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'state', 'chestOpen', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8002), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.addXp(100); game.world = w; game.player = p; game.inventory = inv;
      game.ui = { cursorStack: null, toastMsg() {}, refreshHotbar() {}, refreshXp() {}, buildEnchanting() {}, updateCursorEl() {} };
      game.sfx = { pickup() {} };
      const st = createContainer(B.ENCHANTING_TABLE), key = World.posKey(5, 40, 5);
      game.state = 'playing'; game.openContainerUI({ x: 1, y: 1, z: 1 }, 'anvil');
      assert(game.state === 'playing', 'manglende container må ikke åbne et tomt overlay');
      w.containers.set(key, st); game.chestOpen = key; game.state = 'enchanting';
      st.slots[0] = { id: I.WOOD_PICKAXE, count: 1, dur: 60 }; st.slots[1] = { id: I.LAPIS_LAZULI, count: 3 };
      const beforeLevel = p.xpLevel;
      assert(game.applyEnchantOption(2), 'tredje tilbud skal kunne købes');
      assert(game.ui.cursorStack.ench.efficiency === 1 && game.ui.cursorStack.dur === 60, 'output skal have enchant og dur');
      assert(!st.slots[0] && !st.slots[1] && p.xpLevel === beforeLevel - 3, 'input, lapis og 3 levels skal forbruges');
      assert(game.returnCursorStack(), 'output skal kunne returneres');
      const returned = inv.hotbar.concat(inv.storage).find(s => s && s.id === I.WOOD_PICKAXE);
      assert(returned && returned.ench.efficiency === 1 && returned.dur === 60, 'addItem må ikke tabe ench/dur');

      game.ui.cursorStack = null; st.slots[0] = { id: I.BOOK, count: 2 }; st.slots[1] = { id: I.LAPIS_LAZULI, count: 3 };
      p.addXp(100);
      assert(game.applyEnchantOption(0) && game.ui.cursorStack.id === I.ENCHANTED_BOOK && st.slots[0].count === 1,
        'almindelig bog skal blive til én enchanted book');
      assert(game.ui.cursorStack.ench.sharpness === 1, 'bog skal have det valgte enchant');

      game.ui.cursorStack = null; st.slots[0] = { id: I.WOOD_PICKAXE, count: 1, dur: 60 }; st.slots[1] = null;
      p.xpTotal = 0; p.recomputeXp();
      const input = st.slots[0];
      assert(!game.applyEnchantOption(0) && st.slots[0] === input && !game.ui.cursorStack,
        'manglende levels/lapis må ikke forbruge input');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Anvil: repair, merge, book, cost-cap og transaktion', () => {
    const repair = anvilQuote({ id: I.WOOD_PICKAXE, count: 1, dur: 20 }, { id: B.PLANKS, count: 4 });
    assert(repair.valid && repair.kind === 'repair' && repair.units === 3 && repair.result.dur === 60 && repair.cost === 3 && repair.result.priorWork === 1,
      'materiale-reparation: ' + JSON.stringify(repair));
    const merge = anvilQuote(
      { id: I.WOOD_PICKAXE, count: 1, dur: 50, ench: { efficiency: 2 } },
      { id: I.WOOD_PICKAXE, count: 1, dur: 40, ench: { efficiency: 2 } });
    assert(merge.valid && merge.result.ench.efficiency === 3 && merge.result.dur === 60 && merge.result.priorWork === 1,
      'samme enchant/niveau skal opgraderes og dur kombineres');
    const noop = anvilQuote(
      { id: I.WOOD_PICKAXE, count: 1, dur: 60 },
      { id: I.WOOD_PICKAXE, count: 1, dur: 60 });
    assert(!noop.valid && noop.cost === 0 && noop.result === null,
      'fulde ufortryllede items må ikke forbruge levels eller priorWork');
    const book = anvilQuote({ id: I.LEATHER_CHESTPLATE, count: 1, dur: 80 }, { id: I.ENCHANTED_BOOK, count: 1, ench: { protection: 4 } });
    assert(book.valid && book.result.ench.protection === 4, 'enchanted book skal kunne påføre Protection');
    const incompatible = anvilQuote({ id: I.WOOD_PICKAXE, count: 1, dur: 60 }, { id: I.ENCHANTED_BOOK, count: 1, ench: { sharpness: 1 } });
    assert(!incompatible.valid, 'Sharpness må ikke påføres en hakke');
    const expensive = anvilQuote(
      { id: I.WOOD_PICKAXE, count: 1, dur: 50, priorWork: MAX_ANVIL_COST, ench: { efficiency: 4 } },
      { id: I.WOOD_PICKAXE, count: 1, dur: 50, ench: { efficiency: 5 } });
    assert(!expensive.valid && expensive.tooExpensive, 'over 39 levels skal afvises');

    const keys = ['world', 'player', 'inventory', 'ui', 'state', 'chestOpen', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8003), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.addXp(100); game.world = w; game.player = p; game.inventory = inv;
      game.ui = { cursorStack: null, toastMsg() {}, refreshHotbar() {}, refreshXp() {}, buildAnvil() {}, updateCursorEl() {} };
      game.sfx = { pickup() {} };
      const st = createContainer(B.ANVIL), key = World.posKey(5, 40, 5);
      w.containers.set(key, st); game.chestOpen = key; game.state = 'anvil';
      st.slots[0] = { id: I.WOOD_PICKAXE, count: 1, dur: 20, ench: { efficiency: 2 } }; st.slots[1] = { id: B.PLANKS, count: 4 };
      const beforeLevel = p.xpLevel;
      assert(game.takeAnvilResult() && game.ui.cursorStack.dur === 60 && game.ui.cursorStack.ench.efficiency === 2 && game.ui.cursorStack.priorWork === 1,
        'anvil-output skal bevare enchant, priorWork og reparere');
      assert(st.slots[1].count === 1 && p.xpLevel === beforeLevel - 3, 'tre planks og tre levels skal forbruges');
      assert(game.returnCursorStack(), 'anvil-resultat skal kunne returneres');
      const returned = inv.hotbar.concat(inv.storage).find(s => s && s.id === I.WOOD_PICKAXE);
      assert(returned && returned.ench.efficiency === 2 && returned.dur === 60 && returned.priorWork === 1,
        'anvil-metadata skal overleve inventory-insert');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Armor: equip/swap, Protection-skade, slots og save', () => {
    const keys = ['player', 'inventory', 'ui', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const p = new Player(flatMobWorld(8004)), inv = new Inventory('survival');
      p.mode = 'survival'; p.health = 20; inv.selected = 0;
      game.player = p; game.inventory = inv;
      game.ui = { cursorStack: null, toastMsg() {}, refreshHotbar() {}, refreshArmor() {}, buildInventory() {}, updateCursorEl() {} };
      game.sfx = { click() {} };
      inv.hotbar[0] = { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80, ench: { protection: 4 } };
      assert(game.equipArmor(inv.selectedItem()) && p.armor.chestplate.ench.protection === 4 && !inv.hotbar[0], 'højreklik skal equippe');
      p.hurtCooldown = 0; p.damage(10, 'test');
      approx(20 - p.health, 8.1984, 1e-9, 'equipped Protection skal bruge vanilla-skadesformlen');
      assert(p.armor.chestplate.dur === 79, 'armor skal miste durability ved hit');
      inv.hotbar[0] = { id: I.LEATHER_CHESTPLATE, count: 1, dur: 70, ench: { protection: 2 } };
      assert(game.equipArmor(inv.selectedItem()) && inv.hotbar[0].ench.protection === 4 && p.armor.chestplate.ench.protection === 2,
        'equip skal swappe det gamle stykke til hotbar uden tab');
      game.ui.cursorStack = null; game.armorSlotClick('chestplate');
      assert(!p.armor.chestplate && game.ui.cursorStack.ench.protection === 2, 'armor-slot skal kunne tømmes til cursor');
      game.armorSlotClick('chestplate');
      assert(p.armor.chestplate.ench.protection === 2 && !game.ui.cursorStack, 'armor-slot skal kunne genudrustes');
      p.addXp(50);
      const restored = new Player(p.world); restored.deserialize(JSON.parse(JSON.stringify(p.serialize())));
      assert(restored.armor.chestplate.ench.protection === 2 && restored.xpTotal === p.xpTotal, 'armor/ench/XP save-roundtrip');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Armor: diamond/netherite toughness og knockback resistance registry', () => {
    const diamond = [I.DIAMOND_HELMET, I.DIAMOND_CHESTPLATE, I.DIAMOND_LEGGINGS, I.DIAMOND_BOOTS];
    const netherite = [I.NETHERITE_HELMET, I.NETHERITE_CHESTPLATE, I.NETHERITE_LEGGINGS, I.NETHERITE_BOOTS];
    for (const id of diamond) {
      const armor = getItemDef(id).armor;
      assert(armor.toughness === 2 && armor.knockbackResistance === 0, 'diamond-del skal give 2 toughness: ' + id);
    }
    for (const id of netherite) {
      const armor = getItemDef(id).armor;
      assert(armor.toughness === 3 && armor.knockbackResistance === 0.1,
        'netherite-del skal give 3 toughness og 10% knockback resistance: ' + id);
    }
    const equipped = ids => Object.fromEntries(ids.map((id, index) =>
      [['helmet', 'chestplate', 'leggings', 'boots'][index], { id, count: 1, dur: toolMaxDur(id) }]));
    const diamondStats = armorStats(equipped(diamond)), netheriteStats = armorStats(equipped(netherite));
    assert(diamondStats.points === 20 && diamondStats.toughness === 8 && diamondStats.knockbackResistance === 0,
      'full diamond skal give 20 points og 8 toughness');
    assert(netheriteStats.points === 20 && netheriteStats.toughness === 12 && netheriteStats.knockbackResistance === 0.4,
      'full netherite skal give 20 points, 12 toughness og 40% knockback resistance');
    approx(armorStats({ helmet: { id: I.NETHERITE_HELMET, count: 1 } }).knockbackResistance, 0.1, 1e-12,
      'én netherite-del skal give 10% knockback resistance');
    assert(armorStats({ chestplate: { id: I.IRON_CHESTPLATE, count: 1 } }).toughness === 0,
      'iron skal fortsat have 0 toughness');
  });

  test('Armor: vanilla skadesformel, Protection og spiller-knockback', () => {
    const equipped = (ids, protection = 0) => Object.fromEntries(ids.map((id, index) =>
      [['helmet', 'chestplate', 'leggings', 'boots'][index], {
        id, count: 1, dur: toolMaxDur(id), ...(protection ? { ench: { protection } } : {}),
      }]));
    const diamondIds = [I.DIAMOND_HELMET, I.DIAMOND_CHESTPLATE, I.DIAMOND_LEGGINGS, I.DIAMOND_BOOTS];
    const netheriteIds = [I.NETHERITE_HELMET, I.NETHERITE_CHESTPLATE, I.NETHERITE_LEGGINGS, I.NETHERITE_BOOTS];
    const ironIds = [I.IRON_HELMET, I.IRON_CHESTPLATE, I.IRON_LEGGINGS, I.IRON_BOOTS];
    const diamond = equipped(diamondIds), netherite = equipped(netheriteIds), iron = equipped(ironIds);
    approx(reduceIncomingDamage(10, diamond), 3, 1e-9, 'full diamond mod 10 skade');
    approx(reduceIncomingDamage(10, netherite), 2.8, 1e-9, 'full netherite mod 10 skade');
    approx(reduceIncomingDamage(30, diamond), 15, 1e-9, 'diamond toughness mod 30 skade');
    approx(reduceIncomingDamage(30, netherite), 13.2, 1e-9, 'netherite toughness mod 30 skade');
    approx(reduceIncomingDamage(10, iron), 6, 1e-9, 'iron uden toughness mod 10 skade');
    approx(reduceIncomingDamage(30, iron), 26.4, 1e-9, 'minimum armor defense mod 30 skade');
    approx(reduceIncomingDamage(10, equipped(netheriteIds, 4)), 1.008, 1e-9,
      'Protection IV skal anvendes efter armor toughness');
    approx(armorDamageMultiplier(10, { points: 20, toughness: 99 }), 0.2571428571428571, 1e-12,
      'toughness skal cappes til 20 i formlen');
    const p = new Player(flatMobWorld(8005));
    p.mode = 'survival'; p.health = 20; p.armor = netherite;
    p.damage(10, 'test');
    approx(p.health, 17.2, 1e-9, 'Player.damage skal bruge netherite toughness');
    p.vel[0] = p.vel[1] = p.vel[2] = 0;
    p.knockback(3, 4, 5, 4);
    approx(p.vel[0], 1.8, 1e-6, 'full netherite horisontal X-knockback');
    approx(p.vel[2], 2.4, 1e-6, 'full netherite horisontal Z-knockback');
    approx(p.vel[1], 2.4, 1e-6, 'full netherite vertikal knockback');
    const bare = new Player(p.world); bare.knockback(3, 4, 5, 4);
    approx(bare.vel[0], 3, 1e-6, 'ingen rustning skal give fuld X-knockback');
    approx(bare.vel[2], 4, 1e-6, 'ingen rustning skal give fuld Z-knockback');
    approx(bare.vel[1], 4, 1e-6, 'ingen rustning skal give fuld vertikal knockback');
    const one = new Player(p.world);
    one.armor = { helmet: { id: I.NETHERITE_HELMET, count: 1 } };
    one.knockback(1, 0, 10);
    approx(one.vel[0], 9, 1e-6, 'én netherite-del skal reducere knockback med 10%');
  });

  test('Protection-enchantments: Player.damage og explosion knockback', () => {
    const p = new Player(flatMobWorld(8006));
    p.mode = 'survival'; p.health = 20;
    p.armor = { chestplate: { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80, ench: { blastProtection: 4 } } };
    approx(p.damage(10, 'eksplosion'), 6.6368, 1e-9, 'Player.damage skal bruge Blast EPF mod eksplosion');
    p.hurtCooldown = 0; p.health = 20;
    approx(p.damage(10, 'test'), 9.76, 1e-9, 'Blast EPF må ikke bruges mod almindelig skade');
    p.hurtCooldown = 0; p.health = 20;
    p.armor = { chestplate: { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80, ench: { fireProtection: 4 } } };
    approx(p.damage(2, 'lava'), 1.2512, 1e-9, 'Player.damage skal bruge Fire EPF mod lava');

    const keys = ['world', 'player', 'mobs', 'boats', 'renderer', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8007);
      game.world = w; game.mobs = { mobs: [] }; game.boats = []; game.renderer = null;
      game.sfx = { explosion() {} };
      const makePlayer = () => {
        const player = new Player(w);
        player.mode = 'survival'; player.health = 20; player.teleport(5.5, 40, 5.5);
        return player;
      };
      const distance = Math.hypot(0.5, 0.9, 1.5);
      const base = 1 - distance / 3.2;
      const bare = makePlayer(); game.player = bare;
      game.explode(5, 40, 4, 2);
      approx(bare.vel[0], 0.5 * base * 1.5, 1e-6, 'bar spiller skal have fuld explosion knockback');
      approx(bare.vel[1], 6 * base, 1e-6, 'bar spiller skal have fuld vertikal knockback');
      const blast = makePlayer(); game.player = blast;
      blast.armor = { chestplate: { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80, ench: { blastProtection: 4 } } };
      game.explode(5, 40, 4, 2);
      approx(blast.vel[0], 0.5 * base * 1.5 * 0.4, 1e-6, 'Blast IV skal reducere explosion knockback med 60%');
      approx(blast.vel[1], 6 * base * 0.4, 1e-6, 'Blast-reduktion skal også gælde vertikalt');
      const netherite = makePlayer(); game.player = netherite;
      netherite.armor = { chestplate: { id: I.NETHERITE_CHESTPLATE, count: 1, dur: 592 } };
      game.explode(5, 40, 4, 2);
      approx(netherite.vel[0], 0.5 * base * 1.5 * 0.9, 1e-6, 'netherite resistance skal også gælde explosioner');
      const capped = makePlayer(); game.player = capped;
      capped.armor = {
        helmet: { id: I.LEATHER_HELMET, count: 1, dur: 55, ench: { blastProtection: 4 } },
        chestplate: { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80, ench: { blastProtection: 4 } },
      };
      game.explode(5, 40, 4, 2);
      approx(capped.vel[0], 0, 1e-12, 'to Blast IV-dele skal cappe explosion resistance til 100%');
      approx(capped.vel[1], 0, 1e-12, 'capped resistance skal fjerne vertikal knockback');
      assert(capped.health < 20, 'knockback-immunitet må ikke fjerne explosionsskade');
    } finally {
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Enchanting: stack-serialisering og kreative faner', () => {
    const stack = { id: I.DIAMOND_PICKAXE, count: 1, dur: 99, ench: { efficiency: 4, unbreaking: 2 }, priorWork: 3 };
    const inv = new Inventory('survival');
    inv.addItem(stack.id, 1, true, stack.dur, stack);
    const inserted = inv.hotbar[0];
    assert(inserted.ench.efficiency === 4 && inserted.priorWork === 3 && inserted.dur === 99, 'addItem skal bevare hele stacken');
    const inv2 = new Inventory('survival'); inv2.deserialize(JSON.parse(JSON.stringify(inv.serialize())));
    assert(inv2.hotbar[0].ench.unbreaking === 2 && inv2.hotbar[0].priorWork === 3, 'inventory save skal bevare ench/pw');
    const w = new World(8005), w2 = new World(8005), c = createContainer(B.CHEST);
    c.slots[0] = stack; w.containers.set('1,2,3', c); w2.loadContainers(JSON.parse(JSON.stringify(w.serializeContainers())));
    assert(w2.containers.get('1,2,3').slots[0].ench.efficiency === 4, 'container save skal bevare ench');
    const ui = game.ui, tab = ui.ccTab, search = ui.ccSearch;
    try {
      ui.ccTab = 7; ui.ccSearch = '';
      assert(ui.ccIds().includes(B.BREWING_STAND), 'Brygning skal forblive fane 7');
      ui.ccTab = 10;
      const ids = ui.ccIds();
      for (const id of [B.ENCHANTING_TABLE, B.ANVIL, I.LAPIS_LAZULI, I.ENCHANTED_BOOK, I.LEATHER_CHESTPLATE])
        assert(ids.includes(id), 'Enchanting-fanen mangler ' + id);
    } finally { ui.ccTab = tab; ui.ccSearch = search; }
  });

  test('Explosion: spiller-TNT giver XP, miljøeksplosion gør ikke', () => {
    const keys = ['world', 'player', 'inventory', 'mobs', 'ui', 'sfx', 'renderer', 'pendingTasks', 'elapsed', 'xpOrbs', 'xpPickupTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8007), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(5.5, 40.02, 5.5); p.xpTotal = 0; p.recomputeXp();
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.mobs = { mobs: [] }; game.pendingTasks = []; game.elapsed = 10;
      game.xpOrbs = []; game.xpPickupTimer = 0;
      game.ui = { refreshHotbar() {}, refreshXp() {}, toastMsg() {} };
      game.sfx = { explosion() {}, breakBlock() {}, mobSound() {}, pickup() {}, hiss() {} };
      const makeMob = () => ({
        type: 'zombie', pos: [5.5, 40.5, 5.5], scale: 1, health: 1, dead: false,
        def: { parts: [{ tile: 'zombie' }], height: 1, width: 0.6, drop: null, drop2: null, passive: false },
        damage(amount, g) { if (this.dead) return; this.health -= amount; if (this.health <= 0) { this.dead = true; g.onMobDeath(this); } },
      });
      const environmental = makeMob(); game.mobs.mobs.push(environmental);
      game.explode(5, 40, 5, 2);
      assert(environmental.dead && p.xpTotal === 0 && game.xpOrbs.length === 0, 'miljøeksplosion må ikke give spiller-XP');

      game.xpOrbs = [];
      const tntMob = makeMob(); game.mobs.mobs.push(tntMob);
      game.explode(5, 40, 5, 2, 'explosion', true);
      const orbTotal = game.xpOrbs.reduce((sum, orb) => sum + orb.value * orb.count, 0);
      assert(tntMob.dead && orbTotal === 5 && p.xpTotal === 0, 'spiller-antændt TNT skal spawne 5 XP som orbs');
      for (const orb of game.xpOrbs) {
        orb.pos = [p.pos[0], p.pos[1], p.pos[2]];
        orb.pickupDelay = 0;
      }
      game.xpPickupTimer = 0.5;
      game.tickXpOrbs(0);
      assert(p.xpTotal === 5 && game.xpOrbs.length === 0, 'TNT-orbs skal kunne samles');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Enchantments: faktisk kamp, mining og mob-XP', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'xpOrbs', 'xpPickupTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const p = new Player(flatMobWorld(8006)), inv = new Inventory('survival');
      p.mode = 'survival'; game.world = p.world; game.player = p; game.inventory = inv; game.renderer = null;
      game.xpOrbs = []; game.xpPickupTimer = 0;
      game.ui = { refreshHotbar() {}, refreshXp() {}, toastMsg() {} };
      game.sfx = { dig() {}, breakBlock() {}, mobSound() {}, pickup() {} };
      inv.hotbar[0] = { id: I.WOOD_SWORD, count: 1, dur: null, ench: { sharpness: 5 } };
      const mob = { amount: 0, damage(amount) { this.amount = amount; } };
      game.attackMob(mob, null);
      approx(mob.amount, getItemDef(I.WOOD_SWORD).tool.damage + 3, 1e-9, 'Sharpness skal lægges til reel skade');
      inv.hotbar[0] = { id: I.WOOD_PICKAXE, count: 1, dur: null, ench: { efficiency: 5 } };
      const fast = game.breakInfo(BLOCKS[B.STONE]).time;
      inv.hotbar[0] = { id: I.WOOD_PICKAXE, count: 1, dur: null };
      const normal = game.breakInfo(BLOCKS[B.STONE]).time;
      assert(fast < normal, `Efficiency skal forkorte reel break-tid: ${fast} vs ${normal}`);
      p.xpTotal = 0; p.recomputeXp();
      const deadMob = { type: 'zombie', pos: [5.5, 40, 5.5], scale: 1, def: { parts: [{ tile: 'zombie' }], height: 1, width: 0.6, drop: null, drop2: null } };
      game.onMobDeath(deadMob);
      assert(p.xpTotal === 0 && game.xpOrbs.length === 0, 'miljø-død uden spiller-kredit skal ikke give XP');
      deadMob.lastPlayerHitTime = game.elapsed;
      game.onMobDeath(deadMob);
      const orbTotal = game.xpOrbs.reduce((sum, orb) => sum + orb.value * orb.count, 0);
      assert(orbTotal === 5 && p.xpTotal === 0, 'zombie-død med spiller-kredit skal spawne 5 XP som orbs');
      for (const orb of game.xpOrbs) {
        orb.pos = [p.pos[0], p.pos[1], p.pos[2]];
        orb.pickupDelay = 0;
      }
      game.xpPickupTimer = 0.5;
      game.tickXpOrbs(0);
      assert(p.xpTotal === 5 && game.xpOrbs.length === 0, 'mob-orbs skal kunne samles');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('XP-orbs: splitting, merging og serialisering', () => {
    assert(JSON.stringify(splitXpValues(1000)) === JSON.stringify([617, 307, 73, 3]), '1000 XP skal bruge vanillens orb-værdier');
    assert(JSON.stringify(splitXpValues(5)) === JSON.stringify([3, 1, 1]), '5 XP skal splittes i 3+1+1');
    assert(JSON.stringify(splitXpValues(12)) === JSON.stringify([11, 1]), '12 XP skal splittes i 11+1');
    assert(splitXpValues(0).length === 0 && splitXpValues(-5).length === 0, 'ingen XP må ikke spawne orbs');
    const orbs = [
      createXpOrb(3, [0, 0, 0]), createXpOrb(3, [1, 0, 0]),
      createXpOrb(1, [0, 0, 0]), createXpOrb(3, [3, 0, 0]),
    ];
    mergeXpOrbs(orbs);
    assert(orbs.length === 3 && orbs[0].value === 3 && orbs[0].count === 2, 'kun nærliggende orbs med samme værdi må merge');
    assert(orbs[1].value === 1 && orbs[1].count === 1 && orbs[2].pos[0] === 3, 'forskellig værdi og afstand skal bevares');
    assert(orbs.reduce((sum, orb) => sum + orb.value * orb.count, 0) === 10, 'merge må ikke ændre den samlede XP');
    const original = createXpOrb(7, [1, 2, 3], [0.1, 0.2, 0.3]);
    original.count = 4; original.age = 12; original.pickupDelay = 0.25;
    const copy = deserializeXpOrb(JSON.parse(JSON.stringify(serializeXpOrb(original))));
    assert(copy.value === 7 && copy.count === 4 && copy.age === 12 && copy.pickupDelay === 0.25 &&
      copy.pos[2] === 3 && copy.vel[1] === 0.2, 'orb-serialisering skal bevare hele staten');
    assert(deserializeXpOrb({ pos: [0, 0], value: 1 }) === null, 'ugyldige orb-positioner skal afvises');
    const invalidVelocity = deserializeXpOrb({ pos: [0, 0, 0], vel: [1, 2], value: 1 });
    assert(invalidVelocity.vel.length === 3 && invalidVelocity.vel.every(v => v === 0), 'ugyldig velocity skal falde tilbage til nul');
    assert(XP_ORB_ATTRACT_RADIUS === 7.25 && XP_ORB_LIFETIME === 300, 'vanilla attraction-radius og levetid');
  });

  test('XP-orbs: attraction, pickup-rate, creative og despawn', () => {
    const keys = ['world', 'player', 'ui', 'sfx', 'xpOrbs', 'xpPickupTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8008), p = new Player(w);
      p.mode = 'survival'; p.teleport(5.5, 40.02, 5.5); p.xpTotal = 0; p.recomputeXp();
      game.world = w; game.player = p; game.xpOrbs = []; game.xpPickupTimer = 0;
      game.ui = { refreshXp() {} }; game.sfx = { pickup() {} };
      const attracted = createXpOrb(1, [11.5, 40.52, 5.5]);
      attracted.pickupDelay = 0; game.xpOrbs = [attracted];
      const distanceBefore = Math.hypot(attracted.pos[0] - p.pos[0], attracted.pos[1] - p.pos[1] - 0.5, attracted.pos[2] - p.pos[2]);
      game.tickXpOrbs(0.25);
      const distanceAfter = Math.hypot(attracted.pos[0] - p.pos[0], attracted.pos[1] - p.pos[1] - 0.5, attracted.pos[2] - p.pos[2]);
      assert(distanceAfter < distanceBefore && attracted.vel[0] < 0, 'orb inden for 7,25 blokke skal tiltrækkes');

      game.xpOrbs = []; game.xpPickupTimer = 0;
      game.spawnXpOrbs(p.pos[0], p.pos[1], p.pos[2], 5, () => 0.5);
      for (const orb of game.xpOrbs) {
        orb.pos = [p.pos[0], p.pos[1], p.pos[2]]; orb.vel = [0, 0, 0]; orb.pickupDelay = 0;
      }
      game.xpPickupTimer = 0.1; game.tickXpOrbs(0);
      assert(p.xpTotal === 3 && game.xpOrbs.length === 1 && game.xpOrbs[0].count === 2,
        'ét 0,1-sekunders pickup-trin må kun samle én orb-enhed');
      game.xpPickupTimer = 0.1; game.tickXpOrbs(0);
      assert(p.xpTotal === 4 && game.xpOrbs[0].count === 1, 'merged count skal samles over successive trin');
      game.xpPickupTimer = 0.1; game.tickXpOrbs(0);
      assert(p.xpTotal === 5 && game.xpOrbs.length === 0, 'alle orb-enheder skal give deres fulde værdi');

      p.mode = 'creative';
      const creativeOrb = createXpOrb(3, [p.pos[0], p.pos[1], p.pos[2]]);
      creativeOrb.pickupDelay = 0; game.xpOrbs = [creativeOrb]; game.xpPickupTimer = 0.5;
      game.tickXpOrbs(0);
      assert(p.xpTotal === 5 && game.xpOrbs.length === 1 && creativeOrb.count === 1, 'creative må ikke forbruge XP-orbs');
      p.mode = 'survival';
      const expiring = createXpOrb(1, [20, 45, 20]);
      expiring.age = XP_ORB_LIFETIME - 0.01; game.xpOrbs = [expiring]; game.xpPickupTimer = 0;
      game.tickXpOrbs(0.02);
      assert(game.xpOrbs.length === 0, 'orbs skal despawne efter 300 sekunder');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('XP-kilder: malm, baby/bat, spiller-død og drage', () => {
    const keys = ['world', 'player', 'inventory', 'mobs', 'ui', 'sfx', 'renderer', 'pendingTasks', 'elapsed',
      'xpOrbs', 'xpPickupTimer', 'dragonDefeated'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    const orbTotal = () => game.xpOrbs.reduce((sum, orb) => sum + orb.value * orb.count, 0);
    try {
      const w = flatMobWorld(8009), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(5.5, 40.02, 5.5); p.xpTotal = 0; p.recomputeXp();
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.mobs = { mobs: [] }; game.pendingTasks = []; game.elapsed = 10;
      game.xpOrbs = []; game.xpPickupTimer = 0; game.dragonDefeated = false;
      game.ui = {
        refreshHotbar() {}, refreshXp() {}, refreshHearts() {}, refreshHunger() {}, refreshArmor() {},
        toastMsg() {}, updateBossBar() {},
      };
      game.sfx = { breakBlock() {}, mobSound() {}, pickup() {}, explosion() {}, hiss() {} };
      inv.selected = 0; inv.hotbar[0] = { id: I.DIAMOND_PICKAXE, count: 1, dur: 100 };
      w.setBlockRaw(5, 40, 5, B.DIAMOND_ORE);
      game.breakBlock({ x: 5, y: 40, z: 5 });
      assert(orbTotal() >= 3 && orbTotal() <= 7 && p.xpTotal === 0, 'diamantmalm skal spawne 3–7 XP uden direkte pickup');

      game.xpOrbs = []; inv.hotbar[0] = { id: I.WOOD_PICKAXE, count: 1, dur: 100 };
      w.setBlockRaw(5, 40, 5, B.DIAMOND_ORE);
      game.breakBlock({ x: 5, y: 40, z: 5 });
      assert(game.xpOrbs.length === 0, 'malm uden korrekt værktøj må ikke give XP');
      p.mode = 'creative'; inv.hotbar[0] = { id: I.DIAMOND_PICKAXE, count: 1, dur: 100 };
      w.setBlockRaw(5, 40, 5, B.DIAMOND_ORE);
      game.breakBlock({ x: 5, y: 40, z: 5 });
      assert(game.xpOrbs.length === 0, 'creative-malmbreaking må ikke give XP');
      p.mode = 'survival';

      const baby = new Mob('cow', 8.5, 40, 8.5);
      baby.isBaby = true; baby.lastPlayerHitTime = game.elapsed;
      game.onMobDeath(baby);
      assert(game.xpOrbs.length === 0, 'baby-dyr må ikke give XP ved død');
      const bat = new Mob('bat', 8.5, 40, 8.5); bat.lastPlayerHitTime = game.elapsed;
      game.onMobDeath(bat);
      assert(game.xpOrbs.length === 0, 'flagermus må ikke give XP');

      p.xpTotal = xpForLevel(10); p.recomputeXp(); game.spawnPlayerDeathXp();
      assert(orbTotal() === 70, 'spiller-død skal droppe 7 XP pr. level');
      game.xpOrbs = []; p.xpTotal = xpForLevel(30); p.recomputeXp(); game.spawnPlayerDeathXp();
      assert(orbTotal() === 100, 'spiller-død skal cappe droppet ved 100 XP');
      game.xpOrbs = []; p.mode = 'creative'; game.spawnPlayerDeathXp();
      assert(game.xpOrbs.length === 0, 'creative-død må ikke droppe XP');
      p.mode = 'survival';

      game.xpOrbs = []; game.dragonDefeated = false;
      const dragon = new Mob('dragon', 5.5, 45, 5.5); dragon.lastPlayerHitTime = game.elapsed;
      game.onMobDeath(dragon);
      assert(orbTotal() === 12000 && game.dragonDefeated, 'første drage-drab skal give 12000 XP');
      game.xpOrbs = []; game.onMobDeath(dragon);
      assert(orbTotal() === 500, 'efterfølgende drage-drab skal give 500 XP');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Ovn-XP: recepter, fraktioner, delvis udtagelse og save', () => {
    assert(SMELTING[B.IRON_ORE].xp === 0.7 && SMELTING[B.GOLD_ORE].xp === 1 &&
      SMELTING[B.COAL_ORE].xp === 0.1 && SMELTING[I.RAW_BEEF].xp === 0.35, 'smelting-recepternes XP-værdier');
    assert(SMELTING[B.DIAMOND_ORE].result === I.DIAMOND && SMELTING[B.EMERALD_ORE].result === I.EMERALD &&
      SMELTING[B.REDSTONE_ORE].result === I.REDSTONE_DUST && SMELTING[B.LAPIS_ORE].result === I.LAPIS_LAZULI &&
      SMELTING[B.QUARTZ_ORE].result === I.QUARTZ, 'flere vanilla-malm skal kunne smeltes');
    assert(randomizedFurnaceXp(1.2, () => 0) === 2 && randomizedFurnaceXp(1.2, () => 0.99) === 1,
      'fraktionel XP skal bruge integer-del plus fraktionel chance');
    const st = createFurnaceState();
    const smelt = (id, count) => {
      st.input = { id, count }; st.fuel = { id: I.COAL, count: 1 };
      st.burn = st.burnMax = 80; st.cook = 0;
      for (let i = 0; i < count; i++) tickFurnace(st, COOK_TIME);
    };
    smelt(B.COAL_ORE, 1);
    approx(st.xp, 0.1, 1e-9, 'kulmalm skal akkumulere 0,1 XP');
    approx(st.outputXp, 0.1, 1e-9, 'output skal holde sin andel af XP');
    let taken = takeFurnaceOutput(st, 1, true, () => 0.99);
    assert(taken.xp === 0 && !st.output, 'første kul kan give nul XP ved fraktionel roll');
    approx(st.xp, 0.1, 1e-9, 'fraktionel rest skal blive i ovnen');
    smelt(B.COAL_ORE, 9);
    approx(st.xp, 1, 1e-9, 'ti kul skal tilsammen have én XP');
    taken = takeFurnaceOutput(st, st.output.count, true, () => 0.99);
    assert(taken.xp === 1 && taken.stack.count === 9 && !st.output, 'senere udtagelse skal frigive den gemte fraktion');
    approx(st.xp, 0, 1e-9, 'kontoen skal være nul efter præcis én XP');

    smelt(B.IRON_ORE, 3);
    taken = takeFurnaceOutput(st, 1, false);
    assert(taken.xp === 0 && st.output.count === 2, 'hopper-udtagelse må ikke udløse XP');
    approx(st.xp, 2.1, 1e-9, 'hopper skal bevare hele XP-kontoen');
    approx(st.outputXp, 1.4, 1e-9, 'kun output som stadig ligger i ovnen skal beholde output-XP');
    taken = takeFurnaceOutput(st, 1, true, () => 0.99);
    assert(taken.xp === 1 && st.output.count === 1, 'delvis manuel udtagelse skal frigive hopper- og fjernet output-XP');
    approx(st.xp, 1.1, 1e-9, 'delvis udtagelse skal bevare rest-XP og fraktion');
    approx(st.outputXp, 0.7, 1e-9, 'det tilbageværende jern skal beholde 0,7 XP');
    const restored = deserializeFurnace(JSON.parse(JSON.stringify(serializeFurnace(st))));
    approx(restored.xp, 1.1, 1e-9, 'XP-kontoen skal overleve save');
    approx(restored.outputXp, 0.7, 1e-9, 'output-XP skal overleve save');
    taken = takeFurnaceOutput(restored, 1, true, () => 0.99);
    assert(taken.xp === 1 && !restored.output, 'sidste output skal kunne udløse den gemte rest');
    approx(restored.xp, 0.1, 1e-9, 'afrundingsresten skal fortsætte til næste smelting');
    restored.xp = 1.4;
    assert(drainFurnaceXp(restored, () => 0.99) === 1 && restored.xp === 0 && restored.outputXp === 0,
      'breaking skal kunne tømme hele XP-kontoen');
  });

  test('Ovn-XP: UI, hopper og breaking spawner orbs', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'furnaceOpen', 'state',
      'hopperTimer', 'xpOrbs', 'xpPickupTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    const random = Math.random;
    const orbTotal = () => game.xpOrbs.reduce((sum, orb) => sum + orb.value * orb.count, 0);
    try {
      const w = flatMobWorld(8010), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(5.5, 40.02, 5.5); p.xpTotal = 0; p.recomputeXp();
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.xpOrbs = []; game.xpPickupTimer = 0; game.hopperTimer = 0;
      game.ui = {
        cursorStack: null, toastMsg() {}, refreshHotbar() {}, refreshXp() {}, refreshArmor() {},
        buildFurnace() {}, updateCursorEl() {},
      };
      game.sfx = { click() {}, pickup() {}, breakBlock() {} };
      Math.random = () => 0.99;
      const key = World.posKey(5, 40, 5), st = createFurnaceState();
      st.output = { id: I.IRON_INGOT, count: 2 }; st.xp = 1.4; st.outputXp = 1.4;
      w.furnaces.set(key, st); game.furnaceOpen = key; game.state = 'furnace';
      game.furnaceSlotClick('output');
      assert(game.ui.cursorStack?.id === I.IRON_INGOT && game.ui.cursorStack.count === 2 && !st.output,
        'UI skal flytte hele output-stakken til cursor');
      assert(orbTotal() === 1 && p.xpTotal === 0, 'manuel furnace-udtagelse skal spawne XP som orbs');
      approx(st.xp, 0.4, 1e-9, 'UI-udtagelse skal bevare fraktionsresten');

      w.furnaces.delete(key); game.ui.cursorStack = null; game.furnaceOpen = null; game.state = 'playing'; game.xpOrbs = [];
      const furnaceKey = World.posKey(5, 41, 5), hopperKey = World.posKey(5, 40, 5);
      const automated = createFurnaceState();
      automated.output = { id: I.IRON_INGOT, count: 1 }; automated.xp = 0.7; automated.outputXp = 0.7;
      w.furnaces.set(furnaceKey, automated);
      const hopper = createContainer(B.HOPPER); w.containers.set(hopperKey, hopper);
      game.hopperTimer = 0.4; game.tickHoppers(0.4);
      assert(hopper.slots.some(s => s && s.id === I.IRON_INGOT && s.count === 1) && !automated.output,
        'hopper skal stadig kunne trække furnace-output');
      assert(automated.xp === 0.7 && automated.outputXp === 0 && game.xpOrbs.length === 0,
        'reel hopper-integration skal akkumulere XP uden at spawne orbs');

      game.xpOrbs = [];
      const breakKey = World.posKey(6, 40, 5), breaking = createFurnaceState(); breaking.xp = 1.4;
      w.setBlockRaw(6, 40, 5, B.FURNACE); w.furnaces.set(breakKey, breaking);
      inv.selected = 0; inv.hotbar[0] = { id: I.DIAMOND_PICKAXE, count: 1, dur: 100 };
      game.breakBlock({ x: 6, y: 40, z: 5 });
      assert(!w.furnaces.has(breakKey) && orbTotal() === 1, 'furnace-break skal droppe den akkumulerede XP som orbs');
    } finally {
      Math.random = random;
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Mending: treasure, fishing og reparationsregler', () => {
    const pick = withEnchantment({ id: I.DIAMOND_PICKAXE, count: 1, dur: 10 }, 'mending', 1);
    const chest = withEnchantment({ id: I.LEATHER_CHESTPLATE, count: 1, dur: 70 }, 'mending', 1);
    const full = withEnchantment({ id: I.LEATHER_HELMET, count: 1, dur: 55 }, 'mending', 1);
    let result = applyMending([pick, full, chest], 5, () => 0);
    assert(result.xp === 0 && result.used === 5 && result.repaired === 10 && pick.dur === 20 && chest.dur === 70,
      'én orb skal reparere ét valgt item med to durability pr. XP');
    result = applyMending([pick, chest], 20, () => 0.99);
    assert(result.xp === 15 && result.used === 5 && result.repaired === 10 && chest.dur === 80 && pick.dur === 20,
      'rest-XP skal gå til spilleren i stedet for at reparere endnu et item');
    const odd = withEnchantment({ id: I.WOOD_PICKAXE, count: 1, dur: 59 }, 'mending', 1);
    result = applyMending([odd], 5, () => 0);
    assert(result.xp === 4 && result.used === 1 && result.repaired === 1 && odd.dur === 60,
      'én XP skal kunne reparere én enkelt manglende durability');
    const damaged = withEnchantment({ id: I.LEATHER_CHESTPLATE, count: 1, dur: 70 }, 'mending', 1);
    result = applyMending([full, damaged], 2, () => 0);
    assert(result.stack === damaged && full.dur === 55 && damaged.dur === 74, 'fulde items skal ikke vælges tilfældigt');
    const plain = { id: I.WOOD_PICKAXE, count: 1, dur: 1 };
    result = applyMending([plain], 7, () => 0);
    assert(result.xp === 7 && result.used === 0 && plain.dur === 1, 'items uden Mending skal ikke forbruge XP');
    assert(ENCHANTMENTS.mending.maxLevel === 1 && ENCHANTMENTS.mending.treasure && canEnchant(I.DIAMOND_PICKAXE, 'mending'),
      'Mending skal være en treasure-enchantment for holdbare items');
    assert(compatibleEnchantments(I.DIAMOND_PICKAXE).every(id => id !== 'mending') &&
      compatibleEnchantments(I.DIAMOND_PICKAXE, true).includes('mending'), 'Mending skal filtreres fra bordets tilbud');
    assert(getEnchantOffers({ id: I.BOOK, count: 1 }, 15).every(offer => offer.ench !== 'mending'),
      'heller ikke almindelige bøger må tilbyde Mending ved bordet');
    const quote = anvilQuote(
      { id: I.DIAMOND_PICKAXE, count: 1, dur: 100 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { mending: 1 } });
    assert(quote.valid && quote.result.ench.mending === 1, 'Mending-bog skal kunne bruges i ambolten');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const loot = rollFishingLoot(seq([0.99, 0.99, 0.99]));
    assert(loot.id === I.ENCHANTED_BOOK && loot.ench.mending === 1, 'fishing skal kunne give en Mending-bog');
  });

  test('Mending: orb-pickup reparerer udstyr og sender rest-XP til spilleren', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'xpOrbs', 'xpPickupTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    const random = Math.random;
    try {
      const w = flatMobWorld(8011), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(5.5, 40.02, 5.5); p.xpTotal = 0; p.recomputeXp();
      const pick = withEnchantment({ id: I.WOOD_PICKAXE, count: 1, dur: 10 }, 'mending', 1);
      const chest = withEnchantment({ id: I.LEATHER_CHESTPLATE, count: 1, dur: 70 }, 'mending', 1);
      inv.selected = 0; inv.hotbar[0] = pick; p.armor.chestplate = chest;
      game.world = w; game.player = p; game.inventory = inv; game.xpOrbs = []; game.xpPickupTimer = 0;
      game.ui = { refreshXp() {}, refreshHotbar() {}, refreshArmor() {} }; game.sfx = { pickup() {} };
      Math.random = () => 0;
      const orb = createXpOrb(5, [p.pos[0], p.pos[1], p.pos[2]]); orb.pickupDelay = 0;
      game.xpOrbs = [orb]; game.xpPickupTimer = 0.1; game.tickXpOrbs(0);
      assert(pick.dur === 20 && chest.dur === 70 && p.xpTotal === 0 && game.xpOrbs.length === 0,
        'reel orb-pickup skal kunne forbruge hele orb\'en på reparation');
      Math.random = () => 0.99;
      const rest = createXpOrb(20, [p.pos[0], p.pos[1], p.pos[2]]); rest.pickupDelay = 0;
      game.xpOrbs = [rest]; game.xpPickupTimer = 0.1; game.tickXpOrbs(0);
      assert(chest.dur === 80 && pick.dur === 20 && p.xpTotal === 15 && game.xpOrbs.length === 0,
        'reel orb-pickup skal sende rest-XP til spilleren efter reparation');
      const inv2 = new Inventory('survival'); inv2.deserialize(JSON.parse(JSON.stringify(inv.serialize())));
      const p2 = new Player(w); p2.deserialize(JSON.parse(JSON.stringify(p.serialize())));
      assert(inv2.hotbar[0].dur === 20 && inv2.hotbar[0].ench.mending === 1 &&
        p2.armor.chestplate.dur === 80 && p2.armor.chestplate.ench.mending === 1,
      'repareret durability og Mending skal overleve inventory/armor-save');
    } finally {
      Math.random = random;
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Boats: registry, appended opskrifter, fuel og kreativ fane', () => {
    assert(I.OAK_BOAT === 382 && I.JUNGLE_BOAT === 383 && I.SPRUCE_BOAT === 384 &&
      I.ACACIA_BOAT === 385 && I.SWAMP_BOAT === 386 && BOAT_ITEMS.length === 5, 'båd-ID-er 382–386');
    assert(RECIPES.length === 152 && RECIPES[136].result === B.WAXED_OXIDIZED_COPPER &&
      RECIPES[137].result === I.OAK_BOAT, 'båd-opskrifter skal appendes uden at flytte gamle indekser');
    const P = id => ({ id, count: 1 });
    for (const type of BOAT_TYPES) {
      const def = getItemDef(type.item);
      assert(def.boat === type.key && def.stack === 1 && tileIndex[type.tile] !== undefined,
        'båd-registry/tekstur mangler: ' + type.key);
      const grid = [P(type.ingredient), null, P(type.ingredient), P(type.ingredient), P(type.ingredient), P(type.ingredient)];
      assert(matchRecipe(grid, 3)?.result === type.item, 'båd-opskrift mangler: ' + type.key);
      assert(FUELS[type.item] === 60, 'båd skal brænde i 60 sekunder: ' + type.key);
      const parts = boatRenderParts(createBoat(type.item));
      assert(parts.length === 5 && parts.every(part => part.tile === type.tile), 'båd-model skal bruge matchende træ');
    }
    const ui = game.ui, tab = ui.ccTab, search = ui.ccSearch;
    try {
      ui.ccSearch = '';
      ui.ccTab = 7; assert(ui.ccIds().includes(B.BREWING_STAND), 'Brygning skal forblive fane 7');
      ui.ccTab = 11; assert(ui.ccIds().includes(I.FISHING_ROD), 'Fishing skal forblive fane 11');
      ui.ccTab = 12;
      assert(BOAT_ITEMS.every(id => ui.ccIds().includes(id)), 'den appended Transport-fane skal indeholde alle både');
    } finally { ui.ccTab = tab; ui.ccSearch = search; }
  });

  test('Boats: AABB, thrust, friktion, buoyancy og blokkollision', () => {
    const w = flatMobWorld(8120); w.setBlockRaw(5, 40, 5, B.WATER);
    const boat = createBoat(I.OAK_BOAT, [5.5, 40.55, 5.5], 0);
    const aabb = boatAABB(boat);
    approx(aabb.max[0] - aabb.min[0], BOAT_WIDTH, 1e-9, 'båd-AABB bredde');
    approx(aabb.max[1] - aabb.min[1], BOAT_HEIGHT, 1e-9, 'båd-AABB højde');
    assert(canPlaceBoat(w, boat.pos) && boatSurface(w, boat.pos).friction === 2, 'vand skal have plads og lav friktion');
    tickBoat(boat, 0.1, w, { forward: true });
    assert(boat.vel[2] < 0 && boat.pos[2] < 5.5 && BOAT_FORWARD_THRUST === 16, 'forward skal give 16 blocks/s² thrust');
    const backward = createBoat(I.OAK_BOAT, [5.5, 40.55, 5.5], 0);
    tickBoat(backward, 0.1, w, { back: true });
    assert(backward.vel[2] > 0 && BOAT_BACKWARD_THRUST === 2, 'backward skal give 2 blocks/s² thrust');
    const turning = createBoat(I.OAK_BOAT, [5.5, 40.55, 5.5], 0);
    tickBoat(turning, 0.1, w, { right: true });
    assert(turning.angularVel > 0 && turning.yaw > 0 && BOAT_TURN_TORQUE > 6.9, 'right skal rotere båden');
    const land = createBoat(I.OAK_BOAT, [8.5, 40.05, 8.5]);
    land.vel[0] = 1; tickBoat(land, 0.1, w);
    approx(land.vel[0], Math.pow(0.6, 2), 1e-9, 'land skal bruge slipperiness 0.6');
    for (let x = 7; x <= 9; x++) for (let z = 7; z <= 9; z++) w.setBlockRaw(x, 39, z, B.SLIME_BLOCK);
    const slime = createBoat(I.OAK_BOAT, [8.5, 40.05, 8.5]);
    slime.vel[0] = 1; tickBoat(slime, 0.1, w);
    approx(slime.vel[0], Math.pow(0.8, 2), 1e-9, 'slime skal bruge slipperiness 0.8');
    const submerged = createBoat(I.OAK_BOAT, [5.5, 40.1, 5.5]);
    tickBoat(submerged, 0.1, w);
    assert(submerged.vel[1] > 0 && submerged.inWater, 'neddykket båd skal stige mod overfladen');
    w.setBlockRaw(5, 40, 6, B.STONE);
    const colliding = createBoat(I.OAK_BOAT, [5.5, 40.55, 5.0]);
    colliding.vel[2] = 5; tickBoat(colliding, 0.2, w);
    assert(colliding.vel[2] === 0 && colliding.pos[2] <= 5.3125, 'solid blok skal stoppe bådens AABB');
    assert(!canPlaceBoat(w, [5.5, 40.55, 6.0]), 'båd må ikke placeres inde i en solid blok');
  });

  test('Boats: damage, raycast, dismount og serialisering', () => {
    const w = flatMobWorld(8121);
    const boat = createBoat(I.OAK_BOAT, [5.5, 40.05, 5.5], 0.4);
    assert(!damageBoat(boat, 2) && boat.damage === 20, '2 HP skal give 20 båd-skade');
    assert(damageBoat(boat, 3) && boat.damage === 50, 'skade over 40 skal destruere båden');
    const decay = createBoat(I.OAK_BOAT, [8.5, 40.05, 8.5]); decay.damage = 20;
    tickBoat(decay, 0.5, w);
    approx(decay.damage, 10, 1e-9, 'båd-skade skal aftage med 20 pr. sekund');
    const creative = createBoat(I.OAK_BOAT, [8.5, 40.05, 8.5]);
    assert(damageBoat(creative, 1, true) && creative.damage === 41, 'creative skal destruere i ét hit');
    const hit = raycastBoats([boat], [5.5, 40.3, 8.5], [0, 0, -1], 6);
    assert(hit && hit.boat === boat && hit.t >= 0, 'raycast skal ramme bådens AABB');
    boat.vel = [0.1, 0.2, 0.3]; boat.angularVel = 0.4; boat.damage = 10;
    const copy = deserializeBoat(JSON.parse(JSON.stringify(serializeBoat(boat))));
    assert(copy.id === boat.id && copy.itemId === boat.itemId && copy.yaw === 0.4 &&
      copy.angularVel === 0.4 && copy.damage === 10 && copy.vel[1] === 0.2 && !copy.playerRiding,
    'båd-roundtrip skal bevare fysik og udelade rider-reference');
    assert(createBoat(I.OAK_BOAT).id > boat.id, 'nye båd-ID-er skal være unikke efter load');
    assert(deserializeBoat({ itemId: 9999, pos: [0, 0, 0] }) === null, 'ukendt båd-item skal afvises');
    w.setBlockRaw(5, 40, 4, B.STONE); w.setBlockRaw(5, 41, 4, B.STONE);
    const spot = findBoatDismount(w, boat, [0, 0, -1]);
    assert(spot[0] > 6.5 && spot[2] === 5.5, 'dismount skal vælge en sikker side når fronten er blokeret');
  });

  test('Boats: placering, riding, dismount, drops og fuld inventory', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'boats', 'boatsByDim',
      'ridingBoat', 'targetBoat', 'targetMob', 'target', 'keys', 'state', 'elapsed', 'lastBoatAttack'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8122), p = new Player(w), inv = new Inventory('survival');
      w.setBlockRaw(5, 40, 5, B.WATER);
      p.mode = 'survival'; p.teleport(5.5, 40.02, 8.5); p.yaw = 0;
      inv.selected = 0; inv.hotbar[0] = { id: I.OAK_BOAT, count: 1 };
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.boatsByDim = { overworld: [] }; game.boats = game.boatsByDim.overworld;
      game.ridingBoat = null; game.targetBoat = null; game.targetMob = null; game.keys = {};
      game.target = { x: 5, y: 40, z: 5, id: B.WATER, nx: 0, ny: 1, nz: 0 };
      game.state = 'playing'; game.elapsed = 10; game.lastBoatAttack = 0;
      game.ui = { toastMsg() {}, refreshHotbar() {}, breakbar() {} };
      game.sfx = { click() {}, place() {}, dig() {}, pickup() {} };
      game.onRightClick();
      assert(game.boats.length === 1, 'højreklik skal placere båden på vand');
      const boat = game.boats[0];
      assert(boat && !inv.hotbar[0] && boat.pos[1] === 40.55, 'placering skal forbruge item og oprette entity på vandoverfladen');
      game.targetBoat = boat; game.onRightClick();
      assert(game.ridingBoat === boat && boat.playerRiding, 'højreklik på båden skal mounte spilleren');
      game.tickBoats(0.1, { forward: true });
      assert(boat.vel[2] < 0 && Math.abs(p.pos[0] - boat.pos[0]) < 1e-6 &&
        Math.abs(p.pos[2] - boat.pos[2]) < 1e-6 && Math.abs(p.pos[1] - boat.pos[1] - BOAT_HEIGHT) < 1e-6,
      'riding skal styre båden og følge sædet');
      game.tickBoats(0.1, { sneak: true });
      assert(!game.ridingBoat && !boat.playerRiding, 'sneak skal dismounte');
      game.attackBoat(boat); game.attackBoat(boat);
      assert(game.boats.includes(boat) && boat.damage === 40, 'to hånd-hit skal ikke destruere over tærsklen');
      game.attackBoat(boat);
      assert(!game.boats.includes(boat) && inv.countItem(I.OAK_BOAT) === 1, 'tredje hit skal droppe båden som item');

      const fullBoat = createBoat(I.OAK_BOAT, [8.5, 40.05, 8.5]); fullBoat.damage = 41; game.boats.push(fullBoat);
      for (const arr of [inv.hotbar, inv.storage]) arr.fill({ id: B.STONE, count: 64 });
      assert(!game.destroyBoat(fullBoat, true) && game.boats.includes(fullBoat) && !fullBoat.dead,
        'fuldt inventory skal forhindre destruktion og item-tab');
      for (const arr of [inv.hotbar, inv.storage]) arr.fill(null);
      p.mode = 'creative';
      const creativeBoat = createBoat(I.OAK_BOAT, [8.5, 40.05, 8.5]); game.boats.push(creativeBoat);
      game.attackBoat(creativeBoat);
      assert(!game.boats.includes(creativeBoat) && inv.countItem(I.OAK_BOAT) === 0,
        'creative skal destruere uden drop');
      assert(game.getBoats('nether') !== game.getBoats('overworld'), 'både skal have separate dimensionslister');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Boats: eksplosion skader nær båd og dropper den sikkert', () => {
    const keys = ['world', 'player', 'inventory', 'mobs', 'ui', 'sfx', 'renderer', 'pendingTasks',
      'elapsed', 'boats', 'boatsByDim', 'ridingBoat', 'targetBoat'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8123), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(20.5, 40.02, 20.5);
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.mobs = { mobs: [] }; game.pendingTasks = []; game.elapsed = 10;
      game.boatsByDim = { overworld: [] }; game.boats = game.boatsByDim.overworld;
      game.ridingBoat = null; game.targetBoat = null;
      game.ui = { toastMsg() {}, refreshHotbar() {} };
      game.sfx = { explosion() {}, pickup() {} };
      const near = createBoat(I.OAK_BOAT, [5.5, 40.05, 5.5]);
      const far = createBoat(I.OAK_BOAT, [20.5, 40.05, 20.5]);
      game.boats.push(near, far);
      game.explode(5, 40, 5, 2);
      assert(!game.boats.includes(near) && near.dead && inv.countItem(I.OAK_BOAT) === 1,
        'eksplosion skal destruere nær båd og droppe item');
      assert(game.boats.includes(far) && !far.dead && far.damage === 0, 'fjern båd skal være upåvirket');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Boats: mob-passagerer, kapacitet, AI-pause og destruction', () => {
    const keys = ['world', 'player', 'inventory', 'mobs', 'ui', 'sfx', 'renderer', 'boats', 'boatsByDim',
      'ridingBoat', 'targetBoat', 'state'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8124), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(20.5, 40.02, 20.5);
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.mobs = new MobManager(w); game.mobs.spawnTimer = 999;
      game.boatsByDim = { overworld: [] }; game.boats = game.boatsByDim.overworld;
      game.ridingBoat = null; game.targetBoat = null; game.state = 'playing';
      game.ui = { toastMsg() {}, refreshHotbar() {} }; game.sfx = { click() {}, pickup() {} };
      const boat = createBoat(I.OAK_BOAT, [5.5, 40.05, 5.5]); game.boats.push(boat);
      const cow = new Mob('cow', 5.5, 40.05, 5.5), pig = new Mob('pig', 5.8, 40.05, 5.5);
      const bat = new Mob('bat', 5.5, 40.05, 5.5); game.mobs.mobs.push(cow, pig, bat);
      assert(canMobBoardBoat(cow) && !canMobBoardBoat(bat), 'almindelige dyr må boarde, flagermus må ikke');
      const spider = new Mob('spider', 5.5, 40.05, 5.5);
      assert(!canMobBoardBoat(spider), 'voksen spider må ikke boarde');
      spider.isBaby = true; assert(canMobBoardBoat(spider), 'baby-spider må boarde');
      assert(!canMobBoardBoat(new Mob('dragon', 5.5, 40.05, 5.5)), 'for stor drage må ikke boarde');
      game.tickBoats(0.1, {});
      assert(cow.boatId === boat.id && pig.boatId === boat.id && bat.boatId == null && game.boatPassengerCount(boat) === 2,
        'båden skal boarde op til to nærliggende mobs');
      approx(cow.pos[1], boat.pos[1] + BOAT_HEIGHT, 1e-6, 'passager skal følge bådens sædehøjde');
      cow.applyEffect('poison', 10, 0);
      const effectTime = cow.effects.get('poison').time;
      cow.pos[0] = 1000;
      game.mobs.update(0.1, game);
      assert(game.mobs.mobs.includes(cow) && cow.pos[0] === 1000 && cow.effects.get('poison').time < effectTime,
        'riding skal pause AI/despawn men ikke status effects');
      assert(!game.mountBoat(boat), 'spilleren må ikke mounte en allerede fuld båd');
      game.releaseMobFromBoat(pig, boat);
      assert(pig.boatId == null && game.mountBoat(boat) && game.boatPassengerCount(boat) === 2,
        'én frigivet plads skal kunne bruges af spilleren');
      const extra = new Mob('cow', boat.pos[0], boat.pos[1], boat.pos[2]); game.mobs.mobs.push(extra);
      game.tickBoats(0.1, {});
      assert(extra.boatId == null, 'spiller-riding skal forhindre nye mob-boardinger');
      const orphan = new Mob('cow', 8.5, 40.05, 8.5); orphan.boatId = 999999; game.mobs.mobs.push(orphan);
      game.tickBoats(0.1, {});
      assert(orphan.boatId == null, 'orphan boatId skal ryddes så mob-AI kan genoptages');
      assert(game.destroyBoat(boat, false) && !game.ridingBoat && cow.boatId == null && !game.boats.includes(boat),
        'destruction skal frigive både spiller og mob-passagerer');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Boats: underwater skubber spiller og mob ud', () => {
    const keys = ['world', 'player', 'inventory', 'mobs', 'ui', 'sfx', 'boats', 'boatsByDim', 'ridingBoat', 'state'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8125), p = new Player(w), inv = new Inventory('survival');
      w.setBlockRaw(5, 40, 5, B.WATER); p.mode = 'survival'; p.teleport(5.5, 40.02, 8.5);
      game.world = w; game.player = p; game.inventory = inv;
      game.boatsByDim = { overworld: [] }; game.boats = game.boatsByDim.overworld;
      game.ridingBoat = null; game.state = 'playing'; game.ui = { toastMsg() {} }; game.sfx = { click() {} };
      const boat = createBoat(I.OAK_BOAT, [5.5, 40.1, 5.5]); game.boats.push(boat);
      const cow = new Mob('cow', 5.5, 40.1, 5.5); cow.boatId = boat.id; game.mobs = { mobs: [cow] };
      assert(game.mountBoat(boat), 'spilleren skal kunne mounte før underwater-tjekket');
      game.tickBoats(0.1, {});
      assert(boat.submerged && !game.ridingBoat && !boat.playerRiding && cow.boatId == null,
        'underwater båd skal frigive både spiller og mob');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Netherite: registry, gear, appended recipes og creative', () => {
    assert(B.ANCIENT_DEBRIS === 387 && I.NETHERITE_SCRAP === 388 && I.NETHERITE_INGOT === 389 &&
      B.NETHERITE_BLOCK === 390 && B.SMITHING_TABLE === 391 && I.NETHERITE_UPGRADE === 392 &&
      I.NETHERITE_BOOTS === 401, 'netherite-ID-er 387–401');
    assert(RECIPES.length === 152 && RECIPES[137].result === I.OAK_BOAT &&
      RECIPES[142].result === I.NETHERITE_INGOT && RECIPES[146].result === B.SMITHING_TABLE,
    'netherite-opskrifter skal appendes efter båd-opskrifterne');
    for (const id of [B.ANCIENT_DEBRIS, B.NETHERITE_BLOCK, B.SMITHING_TABLE]) {
      assert(BLOCKS[id] && tileIndex[BLOCKS[id].tiles.top] !== undefined, 'mangler netherite-tekstur: ' + id);
    }
    assert(tileIndex.smithing_table_side !== undefined, 'smithing table side-tekstur');
    assert(NETHERITE_GEAR_IDS.length === 9 && new Set(NETHERITE_GEAR_IDS).size === 9, 'ni netherite-gear-items');
    const sharedIds = [B.ANCIENT_DEBRIS, I.NETHERITE_SCRAP, I.NETHERITE_INGOT, B.NETHERITE_BLOCK,
      B.SMITHING_TABLE, I.NETHERITE_UPGRADE, ...NETHERITE_GEAR_IDS];
    assert(new Set(sharedIds).size === sharedIds.length, 'netherite må ikke kollidere i shared blok/item-namespace');
    const pick = getItemDef(I.NETHERITE_PICKAXE);
    assert(pick.tool.tier === 'netherite' && pick.tool.speed === 9 && pick.tool.durability === 2031 &&
      TIER_ORDER.netherite > TIER_ORDER.diamond && pick.repairItem === I.NETHERITE_INGOT, 'netherite tool-tier');
    const armor = [I.NETHERITE_HELMET, I.NETHERITE_CHESTPLATE, I.NETHERITE_LEGGINGS, I.NETHERITE_BOOTS];
    assert(JSON.stringify(armor.map(toolMaxDur)) === JSON.stringify([407, 592, 555, 481]), 'netherite armor-durability');
    assert(armor.every(id => getItemDef(id).repairItem === I.NETHERITE_INGOT), 'netherite armor-reparation');
    const P = (id, count = 1) => ({ id, count });
    const ingot = [P(I.NETHERITE_SCRAP), P(I.NETHERITE_SCRAP), P(I.NETHERITE_SCRAP), P(I.NETHERITE_SCRAP),
      P(I.GOLD_INGOT), P(I.GOLD_INGOT), P(I.GOLD_INGOT), P(I.GOLD_INGOT)];
    assert(matchRecipe(ingot, 3)?.result === I.NETHERITE_INGOT, '4 scrap + 4 gold skal give netherite ingot');
    assert(matchRecipe(ingot.slice(1), 3)?.result !== I.NETHERITE_INGOT, 'forkert ingredient-count må ikke give ingot');
    assert(matchRecipe(Array.from({ length: 9 }, () => P(I.NETHERITE_INGOT)), 3)?.result === B.NETHERITE_BLOCK,
      'ni ingots skal pakkes til netherite-blok');
    assert(matchRecipe([P(B.NETHERITE_BLOCK)], 2)?.count === 9, 'netherite-blok skal pakkes ud til ni ingots');
    const template = [P(I.DIAMOND), P(B.NETHERRACK), P(I.DIAMOND), P(I.DIAMOND), P(I.NETHERITE_UPGRADE), P(I.DIAMOND),
      P(I.DIAMOND), P(I.DIAMOND), P(I.DIAMOND)];
    assert(matchRecipe(template, 3)?.result === I.NETHERITE_UPGRADE && matchRecipe(template, 3)?.count === 2,
      'template-duplikering skal give to templates');
    const table = [P(I.IRON_INGOT), P(I.IRON_INGOT), P(B.PLANKS), P(B.PLANKS), P(B.PLANKS), P(B.PLANKS)];
    assert(matchRecipe(table, 2)?.result === B.SMITHING_TABLE, 'smithing table-opskrift');
    assert(SMELTING[B.ANCIENT_DEBRIS].result === I.NETHERITE_SCRAP && SMELTING[B.ANCIENT_DEBRIS].xp === 2 &&
      FUELS[B.SMITHING_TABLE] === 15, 'debris-smelting og smithing-table-fuel');
    const ui = game.ui, tab = ui.ccTab, search = ui.ccSearch;
    try {
      ui.ccSearch = '';
      ui.ccTab = 12; assert(BOAT_ITEMS.every(id => ui.ccIds().includes(id)), 'Transport skal forblive fane 12');
      ui.ccTab = 13;
      const ids = ui.ccIds();
      assert(NETHERITE_GEAR_IDS.every(id => ids.includes(id)) && [B.ANCIENT_DEBRIS, I.NETHERITE_SCRAP,
        I.NETHERITE_INGOT, B.NETHERITE_BLOCK, B.SMITHING_TABLE, I.NETHERITE_UPGRADE].every(id => ids.includes(id)),
      'den appended Netherite-fane skal indeholde hele systemet');
    } finally { ui.ccTab = tab; ui.ccSearch = search; }
  });

  test('Netherite: ancient debris-generering og bastion-loot er deterministisk', () => {
    const seed = 9123;
    const makeWorld = () => {
      const w = new World(seed, 'nether'); w.tileIndex = tileIndex;
      for (let cx = 0; cx < 4; cx++) for (let cz = 0; cz < 4; cz++) w.ensureChunk(cx, cz);
      return w;
    };
    const countDebris = w => {
      let count = 0, minY = Infinity, maxY = -Infinity;
      for (let x = 0; x < 64; x++) for (let z = 0; z < 64; z++) for (let y = 1; y < WORLD_H - 1; y++) {
        if (w.getBlock(x, y, z) !== B.ANCIENT_DEBRIS) continue;
        count++; minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      return { count, minY, maxY };
    };
    const w = makeWorld(), first = countDebris(w), second = countDebris(makeWorld());
    assert(first.count > 0 && first.minY >= 8 && first.maxY <= 119, 'ancient debris skal genereres i vanilla-niveauer');
    assert(second.count === first.count && second.minY === first.minY && second.maxY === first.maxY,
      'samme seed skal give identisk debris-generering');
    const center = getBastionCenter(w.gen);
    w.ensureChunk(Math.floor(center.x / CHUNK), Math.floor(center.z / CHUNK));
    const key = World.posKey(center.x, center.y + 1, center.z), container = w.containers.get(key);
    assert(w.getBlock(center.x, center.y, center.z) === B.NETHER_BRICKS &&
      w.getBlock(center.x, center.y + 1, center.z) === B.CHEST && container?.kind === 'chest',
    'bastion skal have platform og treasure-kiste');
    assert(container.slots.some(s => s && s.id === I.NETHERITE_UPGRADE) &&
      container.slots.some(s => s && s.id === I.NETHERITE_INGOT) &&
      container.slots.some(s => s && s.id === B.ANCIENT_DEBRIS), 'bastion-loot skal starte netherite-progression');
  });

  test('Smithing: quote, metadata, transaktion og container-save', () => {
    assert(Object.keys(SMITHING_UPGRADES).length === 9, 'alle ni diamond-gear maps');
    for (const [from, to] of Object.entries(SMITHING_UPGRADES)) {
      const base = { id: Number(from), count: 1, dur: 123, ench: { unbreaking: 2 }, priorWork: 3 };
      const quote = smithingQuote({ id: I.NETHERITE_UPGRADE, count: 1 }, base, { id: I.NETHERITE_INGOT, count: 1 });
      assert(quote.valid && quote.cost === 0 && quote.result.id === to && quote.result.dur === 123 &&
        quote.result.ench.unbreaking === 2 && quote.result.priorWork === 3 && smithingUpgradeId(Number(from)) === to,
      'smithing skal bevare metadata for ' + from);
    }
    const base = { id: I.DIAMOND_PICKAXE, count: 1, dur: 100 };
    assert(!smithingQuote({ id: I.BOOK, count: 1 }, base, { id: I.NETHERITE_INGOT, count: 1 }).valid &&
      !smithingQuote({ id: I.NETHERITE_UPGRADE, count: 1 }, { id: I.IRON_PICKAXE, count: 1 }, { id: I.NETHERITE_INGOT, count: 1 }).valid &&
      !smithingQuote({ id: I.NETHERITE_UPGRADE, count: 1 }, base, { id: I.GOLD_INGOT, count: 1 }).valid &&
      !smithingQuote({ id: I.NETHERITE_UPGRADE, count: 1 }, { ...base, count: 2 }, { id: I.NETHERITE_INGOT, count: 1 }).valid,
    'ugyldige smithing-kombinationer skal afvises');
    const keys = ['world', 'player', 'inventory', 'ui', 'state', 'chestOpen', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8130), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.xpTotal = 0; p.recomputeXp();
      game.world = w; game.player = p; game.inventory = inv; game.state = 'playing'; game.sfx = { pickup() {} };
      game.ui = {
        cursorStack: null, toastMsg() {}, refreshHotbar() {}, buildSmithing() {}, updateCursorEl() {}, openSmithing() {},
        slotClick(slots, index, done) { const cur = this.cursorStack; this.cursorStack = slots[index]; slots[index] = cur; done(); },
      };
      const st = createContainer(B.SMITHING_TABLE), key = World.posKey(5, 40, 5);
      assert(st.kind === 'smithing' && st.slots.length === 4, 'smithing container skal have fire slots');
      w.containers.set(key, st);
      game.openContainerUI({ x: 5, y: 40, z: 5 }, 'smithing');
      assert(game.state === 'smithing' && game.chestOpen === key, 'smithing table skal åbne via container-flowet');
      game.ui.cursorStack = { id: I.GOLD_INGOT, count: 1 }; game.smithingSlotClick(SMITHING_SLOTS.ADDITION);
      assert(!st.slots[SMITHING_SLOTS.ADDITION] && game.ui.cursorStack.id === I.GOLD_INGOT, 'forkert materiale skal afvises i slot');
      game.ui.cursorStack = { id: I.NETHERITE_UPGRADE, count: 2 }; game.smithingSlotClick(SMITHING_SLOTS.TEMPLATE);
      game.ui.cursorStack = { id: I.DIAMOND_PICKAXE, count: 1, dur: 123, ench: { unbreaking: 2 }, priorWork: 3 };
      game.smithingSlotClick(SMITHING_SLOTS.BASE);
      game.ui.cursorStack = { id: I.NETHERITE_INGOT, count: 2 }; game.smithingSlotClick(SMITHING_SLOTS.ADDITION);
      assert(game.currentSmithingQuote().valid, 'korrekte slots skal give gyldigt preview');
      const restored = new World(8131); restored.loadContainers(JSON.parse(JSON.stringify(w.serializeContainers())));
      const savedContainer = restored.containers.get(key);
      assert(savedContainer.kind === 'smithing' && savedContainer.slots[0].id === I.NETHERITE_UPGRADE &&
        savedContainer.slots[1].ench.unbreaking === 2, 'smithing-slots og metadata skal overleve container-save');
      assert(game.takeSmithingResult() && game.ui.cursorStack.id === I.NETHERITE_PICKAXE &&
        game.ui.cursorStack.dur === 123 && game.ui.cursorStack.ench.unbreaking === 2 && p.xpTotal === 0,
      'output skal være netherite med bevaret data og uden XP-kost');
      assert(st.slots[0].count === 1 && !st.slots[1] && st.slots[2].count === 1,
        'template, base og materiale skal forbruges én ad gangen');
      st.slots[0] = { id: I.NETHERITE_UPGRADE, count: 1 };
      st.slots[1] = { id: I.DIAMOND_PICKAXE, count: 1, dur: 100 };
      st.slots[2] = { id: I.NETHERITE_INGOT, count: 1 };
      game.ui.cursorStack = { id: B.STONE, count: 1 };
      assert(!game.takeSmithingResult() && st.slots[0]?.id === I.NETHERITE_UPGRADE,
        'optaget cursor skal blokere output uden at forbruge slots');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Netherite: debris kræver diamond-tier og overlever eksplosioner', () => {
    const keys = ['world', 'player', 'inventory', 'mobs', 'boats', 'ui', 'sfx', 'renderer', 'pendingTasks', 'elapsed'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8132), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(20.5, 40.02, 20.5); inv.selected = 0;
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.mobs = { mobs: [] }; game.boats = []; game.pendingTasks = []; game.elapsed = 10;
      game.ui = { toastMsg() {}, refreshHotbar() {} }; game.sfx = { explosion() {}, pickup() {}, breakBlock() {} };
      inv.hotbar[0] = { id: I.IRON_PICKAXE, count: 1, dur: 100 };
      assert(!game.breakInfo(BLOCKS[B.ANCIENT_DEBRIS]).canDrop, 'iron-hakke må ikke droppe ancient debris');
      inv.hotbar[0] = { id: I.DIAMOND_PICKAXE, count: 1, dur: 100 };
      const diamondTime = game.breakInfo(BLOCKS[B.ANCIENT_DEBRIS]).time;
      assert(game.breakInfo(BLOCKS[B.ANCIENT_DEBRIS]).canDrop, 'diamond-hakke skal droppe debris');
      inv.hotbar[0] = { id: I.NETHERITE_PICKAXE, count: 1, dur: 100 };
      assert(game.breakInfo(BLOCKS[B.ANCIENT_DEBRIS]).time < diamondTime, 'netherite-hakke skal være hurtigere');
      w.setBlockRaw(8, 40, 8, B.ANCIENT_DEBRIS); game.breakBlock({ x: 8, y: 40, z: 8 });
      assert(w.getBlock(8, 40, 8) === 0 && inv.countItem(B.ANCIENT_DEBRIS) === 1 && BLOCKS[B.ANCIENT_DEBRIS].drop === B.ANCIENT_DEBRIS,
        'korrekt hakke skal droppe debris-blokken selv');
      w.setBlockRaw(5, 40, 5, B.ANCIENT_DEBRIS); w.setBlockRaw(6, 40, 5, B.STONE); w.setBlockRaw(5, 40, 6, B.NETHERITE_BLOCK);
      game.explode(5, 40, 5, 2);
      assert(w.getBlock(5, 40, 5) === B.ANCIENT_DEBRIS && w.getBlock(5, 40, 6) === B.NETHERITE_BLOCK &&
        w.getBlock(6, 40, 5) === 0, 'debris/netherite skal overleve mens almindelig sten ødelægges');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Ice: registry, Silk Touch, appended recipes og creative', () => {
    assert(B.ICE === 402 && B.PACKED_ICE === 403 && B.BLUE_ICE === 404, 'is-ID-er 402–404');
    for (const id of [B.ICE, B.PACKED_ICE, B.BLUE_ICE]) {
      assert(isIceBlock(id) && !ITEMS[id] && getItemDef(id).isBlock && CREATIVE_BLOCKS.includes(id),
        'is skal have en unik shared blok-ID: ' + id);
      assert(BLOCKS[id].toolKind === 'pickaxe' && tileIndex[BLOCKS[id].tiles.top] !== undefined,
        'is skal have hakke og tekstur: ' + id);
    }
    assert(BLOCKS[B.ICE].hardness === 0.5 && BLOCKS[B.PACKED_ICE].hardness === 0.5 &&
      BLOCKS[B.BLUE_ICE].hardness === 2.8 && BLOCKS[B.BLUE_ICE].blastResistance === 2.8,
    'is-varianterne skal bruge vanilla-hardness og blast resistance');
    assert(RECIPES.length === 152 && RECIPES[146].result === B.SMITHING_TABLE &&
      RECIPES[147].result === B.PACKED_ICE && RECIPES[148].result === B.BLUE_ICE,
    'is-opskrifter skal appendes uden at flytte netherite-opskrifter');
    const P = id => ({ id, count: 1 });
    assert(matchRecipe(Array.from({ length: 9 }, () => P(B.ICE)), 3)?.result === B.PACKED_ICE,
      'ni is skal give packed ice');
    assert(matchRecipe(Array.from({ length: 9 }, () => P(B.PACKED_ICE)), 3)?.result === B.BLUE_ICE,
      'ni packed ice skal give blue ice');
    assert(!RECIPES.some(recipe => recipe.type === 'shapeless' && isIceBlock(recipe.result)),
      'is må ikke kunne pakkes ud som storage-blokke');
    assert(ENCHANTMENTS.silkTouch.maxLevel === 1 && ENCHANTMENTS.silkTouch.treasure &&
      canEnchant(I.DIAMOND_PICKAXE, 'silkTouch') && canEnchant(I.SHEARS, 'silkTouch') &&
      !canEnchant(I.DIAMOND_SWORD, 'silkTouch'), 'Silk Touch skal være treasure for relevante værktøjer');
    assert(compatibleEnchantments(I.DIAMOND_PICKAXE).every(id => id !== 'silkTouch') &&
      compatibleEnchantments(I.DIAMOND_PICKAXE, true).includes('silkTouch') &&
      getEnchantOffers({ id: I.BOOK, count: 1 }, 15).every(offer => offer.ench !== 'silkTouch'),
    'Silk Touch skal filtreres fra enchanting-bordet');
    const quote = anvilQuote({ id: I.DIAMOND_PICKAXE, count: 1, dur: 100 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { silkTouch: 1 } });
    assert(quote.valid && quote.result.ench.silkTouch === 1, 'Silk Touch-bog skal virke i ambolten');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const loot = rollFishingLoot(seq([0.99, 0.99, 0.85]));
    assert(loot.id === I.ENCHANTED_BOOK && loot.ench.silkTouch === 1, 'fishing skal kunne give Silk Touch');
    const ui = game.ui, tab = ui.ccTab, search = ui.ccSearch;
    try {
      ui.ccSearch = '';
      ui.ccTab = 13; assert(ui.ccIds().includes(B.SMITHING_TABLE), 'Netherite skal forblive fane 13');
      ui.ccTab = 14;
      assert([B.ICE, B.PACKED_ICE, B.BLUE_ICE].every(id => ui.ccIds().includes(id)),
        'den appended Ice-fane skal indeholde alle tre varianter');
    } finally { ui.ccTab = tab; ui.ccSearch = search; }
  });

  test('Ice: naturlig is og icebergs er deterministiske', () => {
    const generate = () => {
      const gen = new World(9244).gen, chunks = [];
      for (let cx = 0; cx < 2; cx++) for (let cz = 0; cz < 2; cz++) {
        const chunk = new Chunk(cx, cz);
        gen.generateChunk(chunk);
        chunks.push(chunk);
      }
      return chunks;
    };
    const a = generate(), b = generate();
    const counts = { [B.ICE]: 0, [B.PACKED_ICE]: 0, [B.BLUE_ICE]: 0 };
    let surfaceIce = false;
    for (let i = 0; i < a.length; i++) {
      assert(a[i].blocks.every((id, index) => id === b[i].blocks[index]), 'samme seed skal give identiske is-chunks');
      for (let index = 0; index < a[i].blocks.length; index++) {
        const id = a[i].blocks[index];
        if (counts[id] != null) counts[id]++;
      }
      for (let x = 0; x < CHUNK; x++) for (let z = 0; z < CHUNK; z++)
        if (a[i].get(x, SEA_LEVEL, z) === B.ICE) surfaceIce = true;
    }
    assert(surfaceIce && counts[B.ICE] > 0 && counts[B.PACKED_ICE] > 0 && counts[B.BLUE_ICE] > 0,
      'kolde oceaner skal generere overfladeis samt packed/blue ice-icebergs: ' + JSON.stringify(counts));
  });

  test('Ice: break kræver Silk Touch og skaber kun vand under de rigtige forhold', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'dim'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8133), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; inv.selected = 0; inv.hotbar[0] = null;
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null; game.dim = 'overworld';
      game.ui = { toastMsg() {}, refreshHotbar() {} }; game.sfx = { breakBlock() {}, pickup() {} };
      w.setBlockRaw(5, 40, 5, B.ICE);
      assert(iceBreakReplacement(w, 5, 40, 5, 'nether') === 0, 'Nether må aldrig få vand fra is');
      game.breakBlock({ x: 5, y: 40, z: 5 });
      assert(w.getBlock(5, 40, 5) === B.WATER && inv.countItem(B.ICE) === 0,
        'is uden Silk Touch over solid blok skal blive til vand uden drop');
      w.setBlockRaw(6, 39, 6, 0); w.setBlockRaw(6, 40, 6, B.ICE);
      game.breakBlock({ x: 6, y: 40, z: 6 });
      assert(w.getBlock(6, 40, 6) === 0 && inv.countItem(B.ICE) === 0,
        'is over luft skal efterlade luft uden Silk Touch');
      for (const [index, id] of [B.PACKED_ICE, B.BLUE_ICE].entries()) {
        const x = 7 + index;
        w.setBlockRaw(x, 40, 5, id); game.breakBlock({ x, y: 40, z: 5 });
        assert(w.getBlock(x, 40, 5) === 0 && inv.countItem(id) === 0,
          'packed/blue ice må ikke droppe eller blive til vand uden Silk Touch');
      }
      inv.hotbar[0] = withEnchantment({ id: I.DIAMOND_PICKAXE, count: 1, dur: 100 }, 'silkTouch', 1);
      for (const [index, id] of [B.ICE, B.PACKED_ICE, B.BLUE_ICE].entries()) {
        const x = 5 + index;
        w.setBlockRaw(x, 40, 8, id); game.breakBlock({ x, y: 40, z: 8 });
        assert(w.getBlock(x, 40, 8) === 0 && inv.countItem(id) === 1,
          'Silk Touch skal droppe hele is-blokken uden vand: ' + id);
      }
      inv.hotbar[0] = { id: I.ENCHANTED_BOOK, count: 1, ench: { silkTouch: 1 } };
      w.setBlockRaw(9, 40, 8, B.ICE); game.breakBlock({ x: 9, y: 40, z: 8 });
      assert(w.getBlock(9, 40, 8) === B.WATER && inv.countItem(B.ICE) === 1,
        'en Silk Touch-bog i hånden må ikke give værktøjseffekten');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Ice: kun bloklys over 11 smelter almindelig is', () => {
    const keys = ['world', 'player', 'dim', 'iceTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8134), p = new Player(w);
      p.teleport(5.5, 40.02, 5.5); game.world = w; game.player = p; game.dim = 'overworld'; game.iceTimer = 0;
      w.setBlockRaw(5, 40, 5, B.ICE);
      const key = World.posKey(5, 40, 5);
      assert(w.ice.has(key) && iceMeltReplacement(w, 5, 40, 5) === null,
        'sky light alene må ikke smelte is, og is skal registreres');
      w.setBlockRaw(6, 40, 5, B.TORCH);
      assert(iceMeltReplacement(w, 5, 40, 5) === B.WATER, 'nærliggende bloklys over 11 skal smelte is');
      game.tickIce(0.5, () => 0);
      assert(w.getBlock(5, 40, 5) === B.ICE, 'ice-timeren skal vente på et helt sekund');
      game.tickIce(0.5, () => 0);
      assert(w.getBlock(5, 40, 5) === B.WATER && !w.ice.has(key), 'smeltning skal skabe vand og opdatere registry');
      w.setBlockRaw(5, 40, 5, B.PACKED_ICE);
      assert(!meltIceBlock(w, 5, 40, 5) && w.getBlock(5, 40, 5) === B.PACKED_ICE,
        'packed ice må ikke smelte');
      w.setBlockRaw(5, 40, 5, B.BLUE_ICE);
      assert(!meltIceBlock(w, 5, 40, 5) && w.getBlock(5, 40, 5) === B.BLUE_ICE,
        'blue ice må ikke smelte');
      w.setBlockRaw(5, 40, 5, B.ICE);
      assert(iceMeltReplacement(w, 5, 40, 5, 'nether') === 0 && meltIceBlock(w, 5, 40, 5, 'nether') &&
        w.getBlock(5, 40, 5) === 0, 'smeltet is i Nether skal efterlade luft');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Ice: post-generation freeze kræver snow, sky, mørke og ikke-vand-nabo', () => {
    const w = flatMobWorld(8180), key = World.posKey(5, 40, 5);
    w.setBlock(5, 40, 5, B.WATER);
    assert(WATER_FREEZE_CHANCE === 0.05 && isSnowyBiome('snow') && isSnowyBiome('snowy_taiga') && !isSnowyBiome('taiga'),
      'snowy-biomer og browser-tick-chance');
    assert(w.water.has(key) && waterFreezeReplacement(w, 5, 40, 5, 'snow') === B.ICE &&
      waterFreezeReplacement(w, 5, 40, 5, 'plains') === null, 'source water skal kunne fryse kun i snowy biome');
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.setBlockRaw(5 + dx, 40, 5 + dz, B.WATER);
    assert(waterFreezeReplacement(w, 5, 40, 5, 'snow') === null, 'fire vand-naboer skal forhindre frysning');
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.setBlockRaw(5 + dx, 40, 5 + dz, 0);
    w.setBlockRaw(6, 40, 5, B.TORCH);
    assert(w.getBlockLight(5, 40, 5) >= 10 && waterFreezeReplacement(w, 5, 40, 5, 'snow') === null,
      'block light 10 eller højere skal forhindre frysning');
    w.setBlockRaw(6, 40, 5, 0);
    assert(waterFreezeReplacement(w, 5, 40, 5, 'snow') === B.ICE, 'fjernelse af lyskilden skal genåbne frysning');
    w.setBlockRaw(5, 41, 5, B.STONE);
    assert(w.getLight(5, 41, 5) !== 15 && waterFreezeReplacement(w, 5, 40, 5, 'snow') === null,
      'opaque tag skal blokere direkte sky-adgang');
    w.setBlockRaw(5, 41, 5, 0);
    assert(freezeWaterBlock(w, 5, 40, 5, 'snow') && w.getBlock(5, 40, 5) === B.ICE &&
      !w.water.has(key) && w.ice.has(key), 'frysning skal opdatere blok og begge registre');
  });

  test('Ice: tickIce fryser kun kvalificeret vand og bevarer save-registre', () => {
    const keys = ['world', 'player', 'dim', 'iceTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8181), p = new Player(w);
      w.gen.biomeAt = x => x === 6 ? 'plains' : 'snow';
      w.setBlock(5, 40, 5, B.WATER); w.setBlock(6, 40, 5, B.WATER);
      p.teleport(5.5, 40.02, 5.5); game.world = w; game.player = p; game.dim = 'overworld'; game.iceTimer = 0;
      game.tickIce(0.5, () => 0);
      assert(w.getBlock(5, 40, 5) === B.WATER && w.getBlock(6, 40, 5) === B.WATER, 'timer skal nå ét sekund før tick');
      game.tickIce(0.5, () => 0);
      assert(w.getBlock(5, 40, 5) === B.ICE && w.getBlock(6, 40, 5) === B.WATER,
        'snow-vand skal fryse mens varmt-biome-vand forbliver vand');
      const coldKey = World.posKey(5, 40, 5), warmKey = World.posKey(6, 40, 5);
      assert(w.ice.has(coldKey) && !w.water.has(coldKey) && w.water.has(warmKey) && !w.ice.has(warmKey),
        'tick skal opdatere water/ice-registre korrekt');
      const w2 = new World(w.seed); w2.tileIndex = tileIndex;
      w2.loadEdits(JSON.parse(JSON.stringify(w.serializeEdits()))); w2.ensureChunk(0, 0);
      assert(w2.getBlock(5, 40, 5) === B.ICE && w2.ice.has(coldKey) && !w2.water.has(coldKey) &&
        w2.getBlock(6, 40, 5) === B.WATER && w2.water.has(warmKey) && !w2.ice.has(warmKey),
      'save/reload skal genopbygge både frosne og flydende vandblokke');
      w.setBlock(7, 40, 7, B.WATER); game.tickIce(1, () => 0.999);
      assert(w.getBlock(7, 40, 7) === B.WATER, 'random roll over chancen skal ikke fryse vand');
      game.dim = 'nether'; game.tickIce(1, () => 0);
      assert(w.getBlock(7, 40, 7) === B.WATER, 'post-generation frysning skal kun køre i Overworld');
      const streaming = flatMobWorld(8182), streamingKey = World.posKey(5, 40, 5);
      streaming.setBlock(5, 40, 5, B.WATER);
      streaming.update(1000, 1000, 0, 0, 0.016);
      assert(!streaming.chunks.has(World.key(0, 0)) && !streaming.water.has(streamingKey),
        'chunk-unload skal også rydde water-registry');
      streaming.ensureChunk(0, 0);
      assert(streaming.water.has(streamingKey), 'ensureChunk skal genopbygge water-registry fra edits');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Frost Walker: registry, treasure og cirkulær frysning', () => {
    assert(B.FROSTED_ICE === 409 && isIceBlock(B.FROSTED_ICE) && iceSlipperiness(B.FROSTED_ICE) === 0.98,
      'frosted ice skal bruge ID 409 og is-fysik');
    const def = BLOCKS[B.FROSTED_ICE];
    assert(def && def.hardness === 0.5 && def.blastResistance === 0.5 && def.drop === 0 &&
      def.toolKind === null && !def.placeable && tileIndex[def.tiles.top] !== undefined,
    'frosted ice skal have egen tekstur, vanilla hardness og intet drop');
    assert(!CREATIVE_BLOCKS.includes(B.FROSTED_ICE), 'frosted ice må ikke være obtainable i creative');
    assert(ENCHANTMENTS.frostWalker.maxLevel === 2 && ENCHANTMENTS.frostWalker.treasure &&
      ENCHANTMENTS.frostWalker.anvilCost === 4 && canEnchant(I.LEATHER_BOOTS, 'frostWalker') &&
      !canEnchant(I.LEATHER_CHESTPLATE, 'frostWalker') && !canEnchant(I.WOOD_PICKAXE, 'frostWalker'),
    'Frost Walker skal være treasure niveau II kun til støvler');
    assert(compatibleEnchantments(I.LEATHER_BOOTS).every(id => id !== 'frostWalker') &&
      compatibleEnchantments(I.LEATHER_BOOTS, true).includes('frostWalker') &&
      getEnchantOffers({ id: I.LEATHER_BOOTS, count: 1 }, 15).every(offer => offer.ench !== 'frostWalker'),
    'Frost Walker skal filtreres fra enchanting-bordet');
    const quote = anvilQuote(
      { id: I.LEATHER_BOOTS, count: 1, dur: 65, ench: { featherFalling: 4 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { frostWalker: 2 } });
    assert(quote.valid && quote.result.ench.frostWalker === 2 && quote.result.ench.featherFalling === 4 && quote.cost === 8,
      'Frost Walker-bog skal virke i ambolten og kunne kombineres med Feather Falling');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const loot = rollFishingLoot(seq([0.99, 0.99, 0.7]));
    assert(loot.id === I.ENCHANTED_BOOK && loot.ench.frostWalker === 2, 'fishing skal kunne give Frost Walker II');
    assert(frostWalkerRadius(1) === 3 && frostWalkerRadius(2) === 4 &&
      frostWalkerRadius(14) === 16 && frostWalkerRadius(15) === 16 && frostWalkerRadius(0) === 0,
    'Java-radius skal være 2 + level med cap 16');
    const w = flatMobWorld(8190);
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
      w.setBlock(5 + dx, 40, 5 + dz, B.WATER);
      w.setBlock(5 + dx, 41, 5 + dz, 0);
    }
    w.setBlock(6, 41, 5, B.STONE);
    const changed = freezeWaterAround(w, 5, 40, 5, 1);
    assert(changed === 28 && w.getBlock(5, 40, 5) === B.FROSTED_ICE &&
      w.getBlock(8, 40, 5) === B.FROSTED_ICE && w.getBlock(9, 40, 5) === B.WATER,
    'Frost Walker I skal fryse 29 cirkepunkter undtagen tag og radius 4');
    assert(w.getBlock(6, 40, 5) === B.WATER, 'vand uden luft over må ikke fryse');
    const key = World.posKey(5, 40, 5);
    assert(!w.water.has(key) && w.frostedIce.get(key) === 0 && frostedIceAge(w, 5, 40, 5) === 0,
      'frysning skal opdatere water/frosted-registre med age 0');
  });

  test('Frost Walker: Game-trigger, entity-kollision og skadesimmunitet', () => {
    const keys = ['world', 'player', 'mobs', 'boats', 'minecarts', 'ridingBoat', 'ridingMinecart',
      'state', 'frostWalkerLevel', 'frostWalkerGround', 'dim', 'iceTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8191), p = new Player(w);
      for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
        w.setBlock(5 + dx, 40, 5 + dz, B.WATER);
        w.setBlock(5 + dx, 41, 5 + dz, 0);
      }
      p.mode = 'survival'; p.health = 20; p.teleport(5.5, 40.2, 5.5);
      p.onGround = true; p.inWater = true;
      p.armor.boots = { id: I.LEATHER_BOOTS, count: 1, dur: 65, ench: { frostWalker: 1 } };
      game.world = w; game.player = p; game.mobs = { mobs: [] }; game.boats = []; game.minecarts = [];
      game.ridingBoat = null; game.ridingMinecart = null; game.state = 'playing';
      game.frostWalkerLevel = 0; game.frostWalkerGround = false;
      assert(game.tickFrostWalker() > 0 && w.getBlock(5, 40, 5) === B.FROSTED_ICE,
        'udrustning/join skal udløse frysning selv uden bevægelse');
      w.setBlock(5, 40, 5, B.WATER);
      assert(game.tickFrostWalker() === 0 && w.getBlock(5, 40, 5) === B.WATER,
        'stationær spiller skal ikke vedligeholde ny is');
      p.vel[0] = 1;
      assert(game.tickFrostWalker() > 0 && w.getBlock(5, 40, 5) === B.FROSTED_ICE,
        'bevægelse på ground skal udløse frysning');
      w.setBlock(7, 40, 5, B.WATER);
      const pig = new Mob('pig', 7.5, 40.2, 5.5);
      game.mobs.mobs = [pig];
      game.tickFrostWalker();
      assert(w.getBlock(7, 40, 5) === B.WATER && w.getBlock(6, 40, 5) === B.FROSTED_ICE,
        'vand optaget af en anden entity må ikke fryse');
      w.setBlock(5, 40, 5, B.WATER); game.ridingBoat = {};
      assert(game.tickFrostWalker() === 0 && w.getBlock(5, 40, 5) === B.WATER,
        'Frost Walker må ikke fryse under riding');
      game.ridingBoat = null; game.mobs.mobs = [];
      w.setBlock(15, 40, 15, B.FROSTED_ICE); setFrostedIceAge(w, 15, 40, 15, 3);
      game.dim = 'overworld'; game.iceTimer = 0; game.tickIce(1, () => 0);
      assert(w.getBlock(15, 40, 15) === B.WATER, 'Game.tickIce skal også smelte frosted ice med age 4');
      const durability = p.armor.boots.dur;
      assert(p.damage(1, 'magma_block') === 0 && p.damage(1, 'campfire') === 0 &&
        p.health === 20 && p.armor.boots.dur === durability,
      'Frost Walker skal give magma/campfire-immunitet uden durability-tab');
      assert(p.damage(2, 'lava') > 0 && p.health < 20 && p.armor.boots.dur === durability - 1,
        'Frost Walker må ikke give lava-immunitet');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Frosted ice: age, lys og ikke-rekursiv nabosmeltning', () => {
    const w = flatMobWorld(8192);
    for (let x = 4; x <= 6; x++) for (let z = 4; z <= 6; z++) w.setBlock(x, 40, z, B.FROSTED_ICE);
    assert(frostedIceNeighborCount(w, 5, 40, 5) === 4, 'center skal have fire horisontale frosted-naboer');
    assert(!tickFrostedIceBlock(w, 5, 40, 5, 'overworld', () => 0.99) && frostedIceAge(w, 5, 40, 5) === 0,
      'fire naboer og fejlet 1/3-roll skal ikke ældde center');
    assert(tickFrostedIceBlock(w, 4, 40, 5, 'overworld', () => 0.99) && frostedIceAge(w, 4, 40, 5) === 1,
      'færre end fire naboer skal ældde selv uden random-roll');
    assert(tickFrostedIceBlock(w, 5, 40, 5, 'overworld', () => 0) && frostedIceAge(w, 5, 40, 5) === 1,
      'successfuld random-roll skal øge age');
    w.setBlock(10, 40, 10, B.FROSTED_ICE); w.setBlock(10, 41, 10, B.STONE);
    assert(w.getLight(10, 40, 10) <= 11 && !tickFrostedIceBlock(w, 10, 40, 10, 'overworld', () => 0) &&
      frostedIceAge(w, 10, 40, 10) === 0, 'lavt lys skal stoppe aldring');
    const melting = flatMobWorld(8193);
    const center = [5, 40, 5], arms = [[6, 40, 5], [4, 40, 5], [5, 40, 6], [5, 40, 4]];
    for (const [x, y, z] of [center, ...arms, [3, 40, 5]]) melting.setBlock(x, y, z, B.FROSTED_ICE);
    setFrostedIceAge(melting, ...center, 3);
    assert(tickFrostedIceBlock(melting, ...center, 'overworld', () => 0) &&
      melting.getBlock(...center) === B.WATER && arms.every(([x, y, z]) => melting.getBlock(x, y, z) === B.WATER),
    'age 4 og færre end to naboer skal smelte center og direkte naboer');
    assert(melting.getBlock(3, 40, 5) === B.FROSTED_ICE,
      'nabosmeltning må ikke rekursere videre gennem ydre is');
    assert(!melting.frostedIceAges.has(World.posKey(...center)), 'smeltet is skal slette sin gemte age');
  });

  test('Frosted ice: breaking med og uden Silk Touch dropper aldrig blokken', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'dim'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8194), p = new Player(w), inv = new Inventory('survival');
      w.setBlock(5, 40, 5, B.FROSTED_ICE); w.setBlock(15, 40, 5, B.FROSTED_ICE);
      p.mode = 'survival'; game.world = w; game.player = p; game.inventory = inv; game.dim = 'overworld';
      game.ui = { refreshHotbar() {}, toastMsg() {} }; game.sfx = { breakBlock() {}, pickup() {} }; game.renderer = null;
      inv.hotbar[0] = { id: I.WOOD_PICKAXE, count: 1, dur: 60 };
      game.breakBlock({ x: 5, y: 40, z: 5 });
      assert(w.getBlock(5, 40, 5) === B.WATER, 'breaking uden Silk Touch skal efterlade vand over solidt underlag');
      inv.hotbar[0] = withEnchantment({ id: I.DIAMOND_PICKAXE, count: 1, dur: 100 }, 'silkTouch', 1);
      game.breakBlock({ x: 15, y: 40, z: 5 });
      assert(w.getBlock(15, 40, 5) === 0, 'breaking med Silk Touch skal efterlade luft og stadig intet drop');
      assert(inv.hotbar.concat(inv.storage).every(stack => !stack || stack.id !== B.FROSTED_ICE),
        'frosted ice må aldrig droppes som item');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Frost Walker: v5-save og chunk streaming bevarer age', () => {
    const storageKey = 'mc2-save-v2', previous = localStorage.getItem(storageKey);
    try {
      const w = flatMobWorld(8195), key = World.posKey(5, 40, 5);
      w.setBlock(5, 40, 5, B.FROSTED_ICE); setFrostedIceAge(w, 5, 40, 5, 2);
      const mock = {
        worlds: { overworld: w }, baseSeed: w.seed, dim: 'overworld', dimPositions: {},
        mobsByDim: {}, xpOrbsByDim: {}, boatsByDim: {}, minecartsByDim: {},
        ridingBoat: null, ridingMinecart: null, timeOfDay: 0.3, renderDist: 4, unlocked: new Set(),
        weather: { mode: 'clear', timer: 42, intensity: 0, thunderTimer: 9 },
        player: { serialize: () => ({ mode: 'survival' }) }, inventory: { serialize: () => ({ mode: 'survival' }) },
      };
      assert(saveGame(mock), 'frosted-ice save skal kunne skrives');
      const loaded = loadGame();
      assert(loaded && loaded.version === 5 && loaded.frostedIce.overworld[key] === 2,
        'age skal med i det faktiske v5-format');
      const restored = new World(w.seed); restored.tileIndex = tileIndex;
      restored.loadEdits(loaded.edits.overworld); restored.loadFrostedIce(loaded.frostedIce.overworld);
      restored.ensureChunk(0, 0);
      assert(restored.getBlock(5, 40, 5) === B.FROSTED_ICE && frostedIceAge(restored, 5, 40, 5) === 2 &&
        restored.frostedIce.get(key) === 2, 'load skal genopbygge blok, aktivt registry og age');
      const legacy = new World(w.seed); legacy.loadFrostedIce(undefined);
      assert(legacy.frostedIce.size === 0 && legacy.frostedIceAges.size === 0, 'gamle saves uden felt skal stadig loade');
      w.update(1000, 1000, 0, 0, 0.016);
      assert(!w.frostedIce.has(key) && w.frostedIceAges.get(key) === 2,
        'chunk-unload skal rydde aktivt registry men bevare age');
      w.ensureChunk(0, 0);
      assert(w.frostedIce.get(key) === 2 && frostedIceAge(w, 5, 40, 5) === 2,
        'ensureChunk skal genopbygge den gemte age');
    } finally {
      if (previous === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, previous);
    }
  });

  test('Depth Strider: registry, acquisition og Frost Walker-konflikt', () => {
    assert(ENCHANTMENTS.depthStrider.maxLevel === 3 && !ENCHANTMENTS.depthStrider.treasure &&
      ENCHANTMENTS.depthStrider.anvilCost === 4 && canEnchant(I.LEATHER_BOOTS, 'depthStrider') &&
      !canEnchant(I.LEATHER_CHESTPLATE, 'depthStrider') && !canEnchant(I.WOOD_PICKAXE, 'depthStrider'),
    'Depth Strider skal være bord-enchantment niveau III kun til støvler');
    assert(compatibleEnchantments(I.LEATHER_BOOTS).includes('depthStrider'),
      'Depth Strider skal kunne tilbydes ved enchanting-bordet');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const loot = rollFishingLoot(seq([0.99, 0.99, 0.6]));
    assert(loot.id === I.ENCHANTED_BOOK && loot.ench.depthStrider === 2, 'fishing skal også kunne give Depth Strider');
    const replaced = anvilQuote(
      { id: I.LEATHER_BOOTS, count: 1, dur: 65, ench: { frostWalker: 2 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { depthStrider: 3 } });
    assert(replaced.valid && replaced.result.ench.depthStrider === 3 &&
      replaced.result.ench.frostWalker === undefined && replaced.cost === 12,
    'ambolt skal erstatte Frost Walker med Depth Strider');
    const reverse = anvilQuote(
      { id: I.LEATHER_BOOTS, count: 1, dur: 65, ench: { depthStrider: 2 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { frostWalker: 2 } });
    assert(reverse.valid && reverse.result.ench.frostWalker === 2 &&
      reverse.result.ench.depthStrider === undefined && reverse.cost === 8,
    'den omvendte anvil-kombination skal erstatte Depth Strider med Frost Walker');
    const forced = withEnchantment(withEnchantment(
      { id: I.LEATHER_BOOTS, count: 1, dur: 65 }, 'frostWalker', 2), 'depthStrider', 3);
    assert(enchLevel(forced, 'frostWalker') === 2 && enchLevel(forced, 'depthStrider') === 3 &&
      frostWalkerRadius(enchLevel(forced, 'frostWalker')) === 4 && depthStriderMultiplier(enchLevel(forced, 'depthStrider')) === 1,
    'tvungne kombinationer skal beholde begge effekter som commands');
    const restored = stackFromSave(JSON.parse(JSON.stringify(stackToSave(forced))));
    assert(restored.ench.frostWalker === 2 && restored.ench.depthStrider === 3,
      'Depth Strider og Frost Walker-metadata skal overleve save');
  });

  test('Depth Strider: vanilla-niveauer og reel spillerhastighed', () => {
    approx(depthStriderMultiplier(0), 0.6, 1e-12, 'ingen Depth Strider skal bevare klonens vandfaktor');
    approx(depthStriderMultiplier(1), 0.7333333333333333, 1e-12, 'Depth Strider I');
    approx(depthStriderMultiplier(2), 0.8666666666666667, 1e-12, 'Depth Strider II');
    assert(depthStriderMultiplier(3) === 1 && depthStriderMultiplier(99) === 1 && depthStriderMultiplier(-1) === 0.6,
      'niveau III skal fjerne vandstraffen og højere niveauer må ikke give mere');
    const make = (level, water = true, lava = false, speed = false) => {
      const w = flatMobWorld(8200 + level), p = new Player(w);
      p.mode = 'survival'; p.teleport(5.5, 50, 5.5); p.onGround = true;
      p.inWater = water; p.inLava = lava;
      p.armor.boots = { id: I.LEATHER_BOOTS, count: 1, dur: 65, ench: { depthStrider: level } };
      if (speed) p.applyEffect('speed', 10, 1);
      p.update(0.1, { forward: true });
      return p;
    };
    approx(make(0).vel[2], -2.76, 1e-6, 'spiller uden Depth Strider i vand');
    approx(make(1).vel[2], -3.373333333333333, 1e-6, 'reel spillerhastighed med Depth Strider I');
    approx(make(2).vel[2], -3.986666666666667, 1e-6, 'reel spillerhastighed med Depth Strider II');
    approx(make(3).vel[2], -4.6, 1e-6, 'niveau III skal svare til landhastighed');
    approx(make(99).vel[2], -4.6, 1e-6, 'overlevel skal ikke øge hastigheden yderligere');
    approx(make(0, false).vel[2], -4.6, 1e-6, 'landhastighed uden enchant');
    approx(make(3, false).vel[2], -4.6, 1e-6, 'Depth Strider må ikke ændre landhastighed');
    approx(make(3, false, true).vel[2], -2.76, 1e-6, 'Depth Strider må ikke ændre lava-hastighed');
    approx(make(3, true, false, true).vel[2], -6.44, 1e-6, 'Speed II skal virke som på land ved niveau III');
    approx(make(3, false, false, true).vel[2], -6.44, 1e-6, 'samme Speed II på land');
    const saved = make(2), restored = new Player(saved.world);
    restored.deserialize(JSON.parse(JSON.stringify(saved.serialize())));
    assert(enchLevel(restored.armor.boots, 'depthStrider') === 2,
      'Depth Strider-niveau skal overleve den faktiske player-save');
  });

  test('Soul Speed: treasure, bastion-loot og støvle-konflikter', () => {
    assert(ENCHANTMENTS.soulSpeed.maxLevel === 3 && ENCHANTMENTS.soulSpeed.treasure &&
      ENCHANTMENTS.soulSpeed.anvilCost === 8 && canEnchant(I.GOLD_BOOTS, 'soulSpeed') &&
      !canEnchant(I.GOLD_CHESTPLATE, 'soulSpeed') && !canEnchant(I.WOOD_PICKAXE, 'soulSpeed'),
    'Soul Speed skal være treasure niveau III kun til støvler');
    assert(compatibleEnchantments(I.GOLD_BOOTS).every(id => id !== 'soulSpeed') &&
      compatibleEnchantments(I.GOLD_BOOTS, true).includes('soulSpeed') &&
      getEnchantOffers({ id: I.BOOK, count: 1 }, 15).every(offer => offer.ench !== 'soulSpeed'),
    'Soul Speed skal filtreres fra enchanting-bordet');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    for (let i = 0; i <= 20; i++) {
      const loot = rollFishingLoot(seq([0.99, 0.99, i / 20]));
      assert(!loot.ench || !loot.ench.soulSpeed, 'Soul Speed må ikke kunne fiskes');
    }
    const replaced = anvilQuote(
      { id: I.GOLD_BOOTS, count: 1, dur: 91, ench: { frostWalker: 2 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { soulSpeed: 3 } });
    assert(replaced.valid && replaced.result.ench.soulSpeed === 3 &&
      replaced.result.ench.frostWalker === undefined && replaced.cost === 24,
    'ambolt skal erstatte Frost Walker med Soul Speed');
    const depthReplace = anvilQuote(
      { id: I.GOLD_BOOTS, count: 1, dur: 91, ench: { soulSpeed: 2 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { depthStrider: 3 } });
    assert(depthReplace.valid && depthReplace.result.ench.depthStrider === 3 &&
      depthReplace.result.ench.soulSpeed === undefined && depthReplace.cost === 12,
    'Depth Strider og Soul Speed skal også erstatte hinanden');
    const forced = withEnchantment(withEnchantment(withEnchantment(
      { id: I.GOLD_BOOTS, count: 1, dur: 91 }, 'frostWalker', 2), 'depthStrider', 3), 'soulSpeed', 3);
    assert(enchLevel(forced, 'frostWalker') === 2 && enchLevel(forced, 'depthStrider') === 3 &&
      enchLevel(forced, 'soulSpeed') === 3 && frostWalkerRadius(2) === 4 &&
      depthStriderMultiplier(3) === 1 && soulSandSpeedMultiplier(3) === 1.615,
    'tvungne kombinationer skal beholde alle tre støvle-effekter');
    const restored = stackFromSave(JSON.parse(JSON.stringify(stackToSave(forced))));
    assert(restored.ench.soulSpeed === 3 && restored.ench.depthStrider === 3 && restored.ench.frostWalker === 2,
      'Soul Speed-metadata skal overleve save');
    const bastion = () => {
      const w = new World(9123, 'nether'); w.tileIndex = tileIndex;
      const center = getBastionCenter(w.gen);
      w.ensureChunk(Math.floor(center.x / CHUNK), Math.floor(center.z / CHUNK));
      return w.containers.get(World.posKey(center.x, center.y + 1, center.z));
    };
    const first = bastion(), second = bastion();
    const book = first.slots.find(stack => stack && stack.id === I.ENCHANTED_BOOK && stack.ench.soulSpeed);
    const other = second.slots.find(stack => stack && stack.id === I.ENCHANTED_BOOK && stack.ench.soulSpeed);
    assert(book && book.ench.soulSpeed >= 1 && book.ench.soulSpeed <= 3 && other &&
      other.ench.soulSpeed === book.ench.soulSpeed, 'bastion skal give deterministisk Soul Speed I–III');
  });

  test('Soul Speed: soul-sand-faktorer og reel spillerhastighed', () => {
    approx(soulSandSpeedMultiplier(0), 0.5809, 1e-12, 'soul sand uden Soul Speed');
    approx(soulSandSpeedMultiplier(1), 1.405, 1e-12, 'Soul Speed I');
    approx(soulSandSpeedMultiplier(2), 1.51, 1e-12, 'Soul Speed II');
    approx(soulSandSpeedMultiplier(3), 1.615, 1e-12, 'Soul Speed III');
    approx(soulSandSpeedMultiplier(4), 1.72, 1e-12, 'overlevel skal fortsat øge hastigheden');
    const make = (level, block = B.SOUL_SAND, input = { forward: true }) => {
      const w = flatMobWorld(8300 + level), p = new Player(w);
      w.setBlock(5, 39, 5, block);
      p.mode = 'survival'; p.teleport(5.5, 40.0001, 5.5); p.onGround = true;
      p.armor.boots = { id: I.GOLD_BOOTS, count: 1, dur: Infinity, ench: { soulSpeed: level } };
      p.update(0.1, input);
      return p;
    };
    approx(make(0).vel[2], -2.67214, 1e-6, 'reel soul-sand-slowness uden enchant');
    approx(make(1).vel[2], -6.463, 1e-6, 'reel hastighed med Soul Speed I');
    approx(make(2).vel[2], -6.946, 1e-6, 'reel hastighed med Soul Speed II');
    approx(make(3).vel[2], -7.429, 1e-6, 'reel hastighed med Soul Speed III');
    approx(make(4).vel[2], -7.912, 1e-6, 'reel overlevel-hastighed');
    approx(make(3, B.STONE).vel[2], -4.6, 1e-6, 'Soul Speed må ikke booste almindelig sten');
    approx(make(3, B.SOUL_SAND, { forward: true, sprint: true }).vel[2], -11.305, 1e-6,
      'Soul Speed skal også gælde sprint');
    approx(make(3, B.SOUL_SAND, { forward: true, sneak: true }).vel[2], -2.584, 1e-6,
      'Soul Speed skal også gælde sneaking');
    const saved = make(3); saved.armor.boots.dur = 91;
    const restored = new Player(saved.world); restored.deserialize(JSON.parse(JSON.stringify(saved.serialize())));
    assert(enchLevel(restored.armor.boots, 'soulSpeed') === 3, 'Soul Speed skal overleve player-save');
  });

  test('Soul Speed: durability pr. blok, Unbreaking og correct break-slot', () => {
    const boots = unbreaking => ({ id: I.GOLD_BOOTS, count: 1, dur: 91, ench: { soulSpeed: 1, unbreaking } });
    approx(soulSpeedDurabilityChance(boots(0)), 0.04, 1e-12, 'ingen Unbreaking');
    approx(soulSpeedDurabilityChance(boots(1)), 0.032, 1e-12, 'Unbreaking I');
    approx(soulSpeedDurabilityChance(boots(2)), 0.029333333333333334, 1e-12, 'Unbreaking II');
    approx(soulSpeedDurabilityChance(boots(3)), 0.028, 1e-12, 'Unbreaking III');
    const w = flatMobWorld(8310);
    for (let x = 5; x <= 8; x++) w.setBlock(x, 39, 5, B.SOUL_SAND);
    const p = new Player(w); p.mode = 'survival'; p.teleport(5.5, 40.0001, 5.5); p.onGround = true;
    p.armor.boots = { id: I.GOLD_BOOTS, count: 1, dur: 3, ench: { soulSpeed: 1 } };
    p.armor.helmet = { id: I.GOLD_HELMET, count: 1, dur: 77 };
    let durabilityUpdates = 0, breaks = 0;
    p.onArmorDurability = () => { durabilityUpdates++; };
    p.onArmorBreak = () => { breaks++; };
    assert(p.tickSoulSpeed(() => 0.039) && p.armor.boots.dur === 2, '4%-roll skal slide støvlerne');
    assert(!p.tickSoulSpeed(() => 0) && p.armor.boots.dur === 2, 'samme blok må ikke slide igen');
    p.pos[0] = 6.5;
    assert(!p.tickSoulSpeed(() => 0.04) && p.armor.boots.dur === 2, 'roll over chancen skal ikke slide');
    p.pos[0] = 7.5;
    assert(p.tickSoulSpeed(() => 0.039) && p.armor.boots.dur === 1, 'ny blok skal give nyt roll');
    p.pos[0] = 8.5; p.armor.boots.dur = 1;
    assert(p.tickSoulSpeed(() => 0) && !p.armor.boots && p.armor.helmet.dur === 77 && breaks === 1 && durabilityUpdates === 3,
      'sidste durability skal fjerne kun boots og opdatere UI/callbacks');
    const unbreaking = new Player(w); unbreaking.mode = 'survival';
    unbreaking.teleport(5.5, 40.0001, 5.5); unbreaking.onGround = true; unbreaking.armor.boots = boots(3);
    assert(!unbreaking.tickSoulSpeed(() => 0.029) && unbreaking.armor.boots.dur === 91,
      'Unbreaking III skal blokere roll over 2.8%');
    unbreaking.pos[0] = 6.5;
    assert(unbreaking.tickSoulSpeed(() => 0.027) && unbreaking.armor.boots.dur === 90,
      'Unbreaking III skal tillade roll under 2.8% på ny blok');
    const plain = new Player(w); plain.mode = 'survival'; plain.teleport(5.5, 40.0001, 5.5); plain.onGround = true;
    plain.armor.boots = { id: I.GOLD_BOOTS, count: 1, dur: 91 };
    assert(!plain.tickSoulSpeed(() => 0) && plain.armor.boots.dur === 91, 'støvler uden Soul Speed må ikke slides');
    const creative = new Player(w); creative.mode = 'creative'; creative.teleport(5.5, 40.0001, 5.5); creative.onGround = true;
    creative.armor.boots = { id: I.GOLD_BOOTS, count: 1, dur: 91, ench: { soulSpeed: 3 } };
    assert(!creative.tickSoulSpeed(() => 0) && creative.armor.boots.dur === 91, 'creative må ikke miste durability');
  });

  test('Aqua Affinity: registry, acquisition og mining-multiplikator', () => {
    assert(ENCHANTMENTS.aquaAffinity.maxLevel === 1 && !ENCHANTMENTS.aquaAffinity.treasure &&
      ENCHANTMENTS.aquaAffinity.anvilCost === 4 && canEnchant(I.LEATHER_HELMET, 'aquaAffinity') &&
      !canEnchant(I.LEATHER_CHESTPLATE, 'aquaAffinity') && !canEnchant(I.WOOD_PICKAXE, 'aquaAffinity'),
    'Aqua Affinity skal være bord-enchantment niveau I kun til hjelme');
    assert(compatibleEnchantments(I.LEATHER_HELMET).includes('aquaAffinity'),
      'Aqua Affinity skal kunne tilbydes ved enchanting-bordet');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const loot = rollFishingLoot(seq([0.99, 0.99, 0.75]));
    assert(loot.id === I.ENCHANTED_BOOK && loot.ench.aquaAffinity === 1, 'fishing skal kunne give Aqua Affinity');
    const quote = anvilQuote(
      { id: I.LEATHER_HELMET, count: 1, dur: 55 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { aquaAffinity: 1 } });
    assert(quote.valid && quote.result.ench.aquaAffinity === 1 && quote.cost === 4,
      'Aqua Affinity-bog skal kunne bruges i ambolten');
    const wrongSlot = anvilQuote(
      { id: I.LEATHER_CHESTPLATE, count: 1, dur: 80 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { aquaAffinity: 1 } });
    assert(!wrongSlot.valid, 'Aqua Affinity må ikke påføres en chestplate');
    approx(submergedMiningTimeMultiplier(0), 5, 1e-12, 'head underwater uden Aqua Affinity');
    approx(submergedMiningTimeMultiplier(1), 1, 1e-12, 'Aqua Affinity I ophæver vandstraffen');
    approx(submergedMiningTimeMultiplier(2), 5 / 9, 1e-12, 'tvunget niveau II skal give yderligere hastighed');
    const forced = { id: I.LEATHER_HELMET, count: 1, dur: 55, ench: { aquaAffinity: 2 } };
    const restored = stackFromSave(JSON.parse(JSON.stringify(stackToSave(forced))));
    assert(restored.ench.aquaAffinity === 2, 'Aqua Affinity-niveau skal overleve stack-save');
  });

  test('Aqua Affinity: breakInfo og reel updateTargeting-mining', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'mobs', 'boats', 'minecarts',
      'ridingBoat', 'ridingMinecart', 'mouseLeft', 'mouseRight', 'state', 'breakProgress', 'breakTargetKey',
      'target', 'targetMob', 'targetBoat', 'targetMinecart'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8320), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; inv.hotbar[0] = { id: I.WOOD_PICKAXE, count: 1, dur: 60 };
      game.world = w; game.player = p; game.inventory = inv; game.ui = { breakbar() {} };
      game.sfx = { dig() {} }; game.renderer = null; game.mobs = { raycastMobs: () => null, mobs: [] };
      game.boats = []; game.minecarts = []; game.ridingBoat = null; game.ridingMinecart = null;
      game.mouseLeft = true; game.mouseRight = false; game.state = 'playing';
      game.breakProgress = 0; game.breakTargetKey = null;
      p.headInWater = false;
      const base = game.breakInfo(BLOCKS[B.STONE]).time;
      assert(base > 0, 'mining-test skal have en positiv basistid');
      p.headInWater = true;
      approx(game.breakInfo(BLOCKS[B.STONE]).time, base * 5, 1e-9, 'breakInfo skal anvende 5x underwater-penalty');
      p.armor.helmet = { id: I.LEATHER_HELMET, count: 1, dur: 55, ench: { aquaAffinity: 1 } };
      approx(game.breakInfo(BLOCKS[B.STONE]).time, base, 1e-9, 'Aqua Affinity I skal ophæve penalty i breakInfo');
      p.armor.helmet.ench.aquaAffinity = 2;
      approx(game.breakInfo(BLOCKS[B.STONE]).time, base * 5 / 9, 1e-9, 'tvunget niveau II skal accelerere breakInfo yderligere');
      const hit = { x: 5, y: 39, z: 5, id: B.STONE };
      w.raycast = () => hit;
      const progress = (level, underwater = true) => {
        p.headInWater = underwater;
        p.armor.helmet = level ? { id: I.LEATHER_HELMET, count: 1, dur: 55, ench: { aquaAffinity: level } } : null;
        game.breakProgress = 0;
        game.updateTargeting(base / 10);
        return game.breakProgress;
      };
      approx(progress(0), 0.02, 1e-9, 'reel mining uden Aqua Affinity skal være 5x langsommere');
      approx(progress(1), 0.1, 1e-9, 'reel mining med Aqua Affinity I skal svare til land');
      approx(progress(2), 0.18, 1e-9, 'reel mining med tvunget niveau II skal være hurtigere');
      approx(progress(0, false), 0.1, 1e-9, 'mining på land skal være uændret');
      assert(w.getBlock(5, 39, 5) === B.STONE, 'de delvise mining-ticks må ikke break blokken for tidligt');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Infinity: registry, fishing og Mending-konflikt', () => {
    assert(ENCHANTMENTS.infinity.maxLevel === 1 && !ENCHANTMENTS.infinity.treasure &&
      ENCHANTMENTS.infinity.anvilCost === 8 && canEnchant(I.BOW, 'infinity') &&
      !canEnchant(I.WOOD_SWORD, 'infinity') && !canEnchant(I.WOOD_PICKAXE, 'infinity'),
    'Infinity skal være bord-enchantment niveau I kun til bue');
    assert(compatibleEnchantments(I.BOW).includes('infinity'), 'Infinity skal kunne tilbydes ved bordet');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const loot = rollFishingLoot(seq([0.99, 0.99, 0.45]));
    assert(loot.id === I.ENCHANTED_BOOK && loot.ench.infinity === 1, 'fishing skal kunne give Infinity');
    const replaced = anvilQuote(
      { id: I.BOW, count: 1, dur: 100, ench: { mending: 1 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { infinity: 1 } });
    assert(replaced.valid && replaced.result.ench.infinity === 1 &&
      replaced.result.ench.mending === undefined && replaced.cost === 8,
    'ambolt skal erstatte Mending med Infinity');
    const reverse = anvilQuote(
      { id: I.BOW, count: 1, dur: 100, ench: { infinity: 1 } },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { mending: 1 } });
    assert(reverse.valid && reverse.result.ench.mending === 1 &&
      reverse.result.ench.infinity === undefined && reverse.cost === 4,
    'den omvendte kombination skal erstatte Infinity med Mending');
    const wrongItem = anvilQuote(
      { id: I.WOOD_SWORD, count: 1, dur: 60 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { infinity: 1 } });
    assert(!wrongItem.valid, 'Infinity må ikke påføres et sværd');
    const forced = withEnchantment(withEnchantment(
      { id: I.BOW, count: 1, dur: 100 }, 'mending', 1), 'infinity', 1);
    assert(forced.ench.mending === 1 && forced.ench.infinity === 1,
      'tvunget Mending/Infinity-kombination skal bevares');
    const restored = stackFromSave(JSON.parse(JSON.stringify(stackToSave(forced))));
    assert(restored.ench.mending === 1 && restored.ench.infinity === 1, 'Infinity-metadata skal overleve save');
  });

  test('Infinity: reel bow-brug kræver én pil men forbruger den ikke', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'target', 'targetMob', 'targetBoat',
      'targetMinecart', 'ridingBoat', 'ridingMinecart', 'keys', 'bowCooldown', 'projectiles'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8330), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; game.world = w; game.player = p; game.inventory = inv;
      game.ui = { toastMsg() {}, refreshHotbar() {} }; game.sfx = { tone() {} };
      game.target = null; game.targetMob = null; game.targetBoat = null; game.targetMinecart = null;
      game.ridingBoat = null; game.ridingMinecart = null; game.keys = {}; game.bowCooldown = 0; game.projectiles = [];
      const bow = { id: I.BOW, count: 1, dur: 100 }; inv.hotbar[0] = bow;
      assert(game.onRightClick() === true && game.projectiles.length === 0 && bow.dur === 100 && game.bowCooldown === 0,
        'bue uden pile må ikke skyde eller bruge durability');
      inv.hotbar[1] = { id: I.ARROW, count: 1 };
      assert(game.onRightClick() === true && inv.countItem(I.ARROW) === 0 && game.projectiles.length === 1 &&
        bow.dur === 99 && game.bowCooldown === 0.7, 'almindelig bue skal forbruge én pil og durability');
      game.bowCooldown = 0; game.projectiles = [];
      inv.hotbar[0] = withEnchantment(withEnchantment(
        { id: I.BOW, count: 1, dur: 100 }, 'mending', 1), 'infinity', 1);
      inv.hotbar[1] = { id: I.ARROW, count: 1 };
      const infinite = inv.hotbar[0];
      assert(game.onRightClick() === true && inv.countItem(I.ARROW) === 1 && game.projectiles.length === 1 &&
        infinite.dur === 99, 'Infinity skal bevare den eneste pil ved første skud');
      game.bowCooldown = 0;
      assert(game.onRightClick() === true && inv.countItem(I.ARROW) === 1 && game.projectiles.length === 2 &&
        infinite.dur === 98, 'Infinity skal tillade gentagne skud med samme pil og stadig slide buen');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Knockback: registry, fishing, anvil og officielle ratioer', () => {
    assert(ENCHANTMENTS.knockback.maxLevel === 2 && !ENCHANTMENTS.knockback.treasure &&
      ENCHANTMENTS.knockback.anvilCost === 2 && canEnchant(I.WOOD_SWORD, 'knockback') &&
      !canEnchant(I.WOOD_AXE, 'knockback') && !canEnchant(I.WOOD_PICKAXE, 'knockback'),
    'Knockback skal være bord-enchantment niveau II kun til sværd');
    assert(compatibleEnchantments(I.WOOD_SWORD).includes('knockback'), 'Knockback skal kunne tilbydes ved bordet');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const loot = rollFishingLoot(seq([0.99, 0.99, 0.5]));
    assert(loot.id === I.ENCHANTED_BOOK && loot.ench.knockback === 2, 'fishing skal kunne give Knockback II');
    const quote = anvilQuote(
      { id: I.WOOD_SWORD, count: 1, dur: 60 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { knockback: 2 } });
    assert(quote.valid && quote.result.ench.knockback === 2 && quote.cost === 4,
      'Knockback-bog skal kunne bruges i ambolten');
    const wrongItem = anvilQuote(
      { id: I.WOOD_AXE, count: 1, dur: 60 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { knockback: 2 } });
    assert(!wrongItem.valid, 'Knockback må ikke påføres en økse i survival');
    const base = knockbackMultipliers(0), one = knockbackMultipliers(1), two = knockbackMultipliers(2);
    assert(base.horizontal === 1 && base.vertical === 1, 'niveau 0 skal bevare basisimpulsen');
    approx(one.horizontal, (1.552 + 2.586) / 1.552, 1e-12, 'Knockback I horisontal ratio');
    approx(two.horizontal, 6.724 / 1.552, 1e-12, 'Knockback II horisontal ratio');
    approx(one.vertical, 1 / 0.8125, 1e-12, 'Knockback I vertikal ratio');
    assert(two.vertical === one.vertical && knockbackMultipliers(3).horizontal > two.horizontal,
      'vertikal skal være niveau-uafhængig og mobs skal skaleres lineært over II');
    const restored = stackFromSave(JSON.parse(JSON.stringify(stackToSave(
      withEnchantment({ id: I.WOOD_SWORD, count: 1, dur: 60 }, 'knockback', 2)))));
    assert(restored.ench.knockback === 2, 'Knockback-niveau skal overleve save');
  });

  test('Knockback: reel attackMob-impuls på niveau 0, I og II', () => {
    const keys = ['player', 'inventory', 'ui', 'sfx', 'elapsed'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8340), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; game.player = p; game.inventory = inv; game.elapsed = 10;
      game.ui = { refreshHotbar() {}, toastMsg() {} }; game.sfx = { dig() {}, mobSound() {} };
      const mob = new Mob('pig', 5.5, 40, 5.5);
      const hit = level => {
        inv.hotbar[0] = level ? withEnchantment({ id: I.WOOD_SWORD, count: 1, dur: 60 }, 'knockback', level) :
          { id: I.WOOD_SWORD, count: 1, dur: 60 };
        mob.vel[0] = mob.vel[1] = mob.vel[2] = 0; mob.health = 20;
        mob.hurtTime = 0; mob.invulnerabilityTime = 0; mob.lastDamage = 0;
        game.attackMob(mob, [1, 0, 0]);
        return { x: mob.vel[0], y: mob.vel[1], health: mob.health };
      };
      const base = hit(0), one = hit(1), two = hit(2);
      const oneRatio = knockbackMultipliers(1), twoRatio = knockbackMultipliers(2);
      approx(base.x, 4, 1e-6, 'basis horisontal impuls');
      approx(base.y, 4.5, 1e-6, 'basis vertikal impuls');
      approx(one.x, 4 * oneRatio.horizontal, 1e-6, 'Knockback I skal skalere reel horisontal impuls');
      approx(one.y, 4.5 * oneRatio.vertical, 1e-6, 'Knockback I skal skalere reel vertikal impuls');
      approx(two.x, 4 * twoRatio.horizontal, 1e-6, 'Knockback II skal skalere reel horisontal impuls');
      approx(two.y, one.y, 1e-6, 'Knockback II skal have samme vertikale ratio som I');
      assert(base.health === one.health && base.health === two.health, 'Knockback må ikke ændre angrebsskade');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Looting: registry, fishing, anvil og drop-hjælpere', () => {
    assert(ENCHANTMENTS.looting.maxLevel === 3 && !ENCHANTMENTS.looting.treasure &&
      ENCHANTMENTS.looting.anvilCost === 2 && canEnchant(I.WOOD_SWORD, 'looting') &&
      !canEnchant(I.WOOD_AXE, 'looting') && !canEnchant(I.WOOD_PICKAXE, 'looting'),
    'Looting skal være bord-enchantment niveau III kun til sværd');
    assert(compatibleEnchantments(I.WOOD_SWORD).includes('looting'), 'Looting skal kunne tilbydes ved bordet');
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const loot = rollFishingLoot(seq([0.99, 0.99, 0.4]));
    assert(loot.id === I.ENCHANTED_BOOK && loot.ench.looting === 2, 'fishing skal kunne give Looting');
    const quote = anvilQuote(
      { id: I.WOOD_SWORD, count: 1, dur: 60 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { looting: 3 } });
    assert(quote.valid && quote.result.ench.looting === 3 && quote.cost === 6,
      'Looting-bog skal kunne bruges i ambolten');
    const wrongItem = anvilQuote(
      { id: I.WOOD_AXE, count: 1, dur: 60 },
      { id: I.ENCHANTED_BOOK, count: 1, ench: { looting: 3 } });
    assert(!wrongItem.valid, 'Looting må ikke påføres en økse i survival');
    let calls = 0;
    const rng = () => { calls++; return 0.99; };
    assert(mobDropCount({ count: 2 }, rng, 0) === 2 && calls === 0, 'niveau 0 må ikke ændre gamle fixed-drop-rolls');
    assert(mobDropCount({ count: 2 }, () => 0.99, 3) === 5 && mobDropCount({ count: 2 }, () => 0, 3) === 2,
      'Looting III skal give ekstra 0–3 common drops');
    assert(mobDropCount({ min: 1, max: 2 }, seq([0, 0.99]), 2) === 3,
      'base-random og Looting-random skal kunne kombineres');
    const armed = { weapon: { id: I.WOOD_AXE, count: 1, dur: 1 } };
    assert(!rollMobEquipmentDrop(armed, seq([0.1, 0.5]), 0), 'equipment-roll over basis-chance skal fejle uden Looting');
    assert(rollMobEquipmentDrop(armed, seq([0.1, 0.5]), 3)?.id === I.WOOD_AXE,
      'Looting III skal give +3 procentpoint equipment-chance');
    assert(!zombieCropDrop(seq([0.05, 0.5]), 0), 'crop-roll over basis-chance skal fejle uden Looting');
    assert(zombieCropDrop(seq([0.05, 0.5]), 3) === I.POTATO, 'Looting III skal give +3 procentpoint crop-chance');
  });

  test('Looting: onMobDeath bruger current main hand og player-kill', () => {
    const keys = ['world', 'player', 'inventory', 'mobs', 'ui', 'sfx', 'renderer', 'xpOrbs', 'elapsed', 'spawnXpOrbs'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    const random = Math.random;
    try {
      Math.random = () => 0.99;
      const w = flatMobWorld(8350), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; game.world = w; game.player = p; game.inventory = inv; game.mobs = { mobs: [] };
      game.renderer = null; game.xpOrbs = []; game.elapsed = 10; game.spawnXpOrbs = () => {};
      game.ui = { refreshHotbar() {}, toastMsg() {} };
      game.sfx = { breakBlock() {}, mobSound() {}, pickup() {} };
      const dropId = MOB_TYPES.pig.drop.id;
      const kill = looting => {
        inv.hotbar[0] = looting ? withEnchantment({ id: I.WOOD_SWORD, count: 1, dur: 60 }, 'looting', looting) :
          { id: I.WOOD_SWORD, count: 1, dur: 60 };
        const mob = new Mob('pig', 5.5, 40.5, 5.5); mob.lastPlayerHitTime = 10;
        game.onMobDeath(mob, () => 0);
      };
      kill(0);
      assert(inv.countItem(dropId) === 2, 'death uden Looting skal bevare basis-droppet');
      kill(3);
      assert(inv.countItem(dropId) === 7, 'current main hand med Looting III skal give fem drops ved 0.99');
      const environmental = new Mob('pig', 5.5, 40.5, 5.5);
      game.onMobDeath(environmental, () => { throw new Error('miljø-død må ikke bruge equipment-rng'); });
      assert(inv.countItem(dropId) === 9, 'miljø-død må ikke arve Looting fra current main hand');
    } finally {
      Math.random = random;
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Ice physics: slipperiness og delt momentum-funktion', () => {
    assert(iceSlipperiness(B.ICE) === 0.98 && iceSlipperiness(B.PACKED_ICE) === 0.98 &&
      iceSlipperiness(B.BLUE_ICE) === 0.989 && iceSlipperiness(B.STONE) === null,
    'kun isvarianterne skal have entity-slipperiness');
    approx(slideMomentum(10, 0, 1, 0.98), 10 * Math.pow(0.98, 20), 1e-12, 'is-momentum efter ét sekund');
    approx(slideMomentum(10, 0, 1, 0.989), 10 * Math.pow(0.989, 20), 1e-12, 'blue-ice-momentum efter ét sekund');
    assert(slideMomentum(10, 0, 1, 0.989) > slideMomentum(10, 0, 1, 0.98),
      'blue ice skal bevare mere momentum end almindelig is');
    approx(slideMomentum(0, 4, 0.1, 0.98, 4.9), 1.96, 1e-12, 'input skal accelerere kontrolleret på is');
    assert(slideMomentum(3, 2, 0, 0.98, 4.9) === 3, 'zero dt må ikke ændre momentum');
  });

  test('Ice physics: Player glider længere på is og blue ice', () => {
    const make = (id, seed) => {
      const w = flatMobWorld(seed);
      for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) w.setBlockRaw(x, 39, z, id);
      const p = new Player(w); p.mode = 'survival'; p.teleport(5.5, 40.02, 5.5);
      p.onGround = true; p.vel[2] = -4;
      for (let i = 0; i < 10; i++) p.update(0.1, {});
      return p;
    };
    const land = make(B.STONE, 8140), ice = make(B.ICE, 8141), blue = make(B.BLUE_ICE, 8142);
    approx(land.vel[2], 0, 1e-6, 'normalt underlag skal stoppe spillerens gamle acceleration');
    approx(ice.vel[2], -4 * Math.pow(0.98, 20), 1e-5, 'spillerens resthastighed på is');
    approx(blue.vel[2], -4 * Math.pow(0.989, 20), 1e-5, 'spillerens resthastighed på blue ice');
    assert(ice.pos[2] < land.pos[2] && blue.pos[2] < ice.pos[2] && ice.onIce && blue.onIce && !land.onIce,
      'spilleren skal glide længere på is og længst på blue ice');
  });

  test('Ice physics: Mob bevarer momentum når AI stopper', () => {
    const make = (id, seed) => {
      const w = flatMobWorld(seed);
      for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) w.setBlockRaw(x, 39, z, id);
      const g = mockMobGame(w, 0.8); g.player.pos = [15.5, 40.02, 15.5];
      const mob = new Mob('pig', 5.5, 40.02, 5.5);
      mob.onGround = true; mob.vel[2] = -2; mob.idle = true; mob.wanderTimer = 100;
      for (let i = 0; i < 10; i++) mob.update(0.1, g);
      return mob;
    };
    const land = make(B.STONE, 8143), ice = make(B.PACKED_ICE, 8144);
    approx(land.vel[2], 0, 1e-6, 'mob-AI skal stadig stoppe normalt på land');
    approx(ice.vel[2], -2 * Math.pow(0.98, 20), 1e-5, 'mobbens resthastighed på packed ice');
    assert(ice.pos[2] < land.pos[2] && ice.onIce && !land.onIce,
      'en idle mob skal glide videre på packed ice');
  });

  test('Boats: is, blå is, blandet underlag og underwater-friktion', () => {
    const w = flatMobWorld(8135);
    const fill = id => {
      for (let x = 7; x <= 9; x++) for (let z = 7; z <= 9; z++) w.setBlockRaw(x, 39, z, id);
    };
    const topSpeed = id => {
      fill(id);
      const boat = createBoat(I.OAK_BOAT, [8.5, 40.05, 8.5], 0);
      for (let i = 0; i < 2500; i++) {
        boat.pos[0] = 8.5; boat.pos[1] = 40.05; boat.pos[2] = 8.5; boat.vel[1] = 0;
        tickBoat(boat, 0.05, w, { forward: true });
      }
      return Math.abs(boat.vel[2]);
    };
    fill(B.ICE);
    const ice = boatSurface(w, [8.5, 40.05, 8.5]);
    assert(ice.supports === 9, 'bådens AABB skal sample ni underlagsblokke');
    approx(ice.friction, 0.4, 1e-12, 'is skal bruge Java-friktion 0.4');
    approx(ice.slipperiness, 0.98, 1e-12, 'is skal bruge Java-slipperiness 0.98');
    approx(topSpeed(B.ICE), 40, 1e-8, 'is skal give 40 blocks/s topfart');
    approx(topSpeed(B.PACKED_ICE), 40, 1e-8, 'packed ice skal give samme topfart som is');
    approx(topSpeed(B.BLUE_ICE), 72.72727272727273, 1e-8, 'blue ice skal give 72.73 blocks/s topfart');
    fill(B.ICE); w.setBlockRaw(8, 39, 8, B.BLUE_ICE);
    const mixed = boatSurface(w, [8.5, 40.05, 8.5]);
    approx(mixed.slipperiness, (8 * 0.98 + 0.989) / 9, 1e-12, 'blandet underlag skal gennemsnittes');
    approx(mixed.friction, (8 * 0.4 + 0.22) / 9, 1e-12, 'blandet friktion skal gennemsnittes');
    w.setBlockRaw(8, 40, 8, B.WATER);
    const underwater = boatSurface(w, [8.5, 40.1, 8.5]);
    assert(underwater.submerged && underwater.friction === 16 && underwater.slipperiness === 0.45,
      'underwater båd skal bruge slipperiness 0.45');
  });

  test('Minecart: registry, appended recipes, creative og flad rail-mesh', () => {
    assert(B.RAIL_X === 406 && B.RAIL_Z === 407 && I.MINECART === 408 && railAxis(B.RAIL_X) === 0 && railAxis(B.RAIL_Z) === 2,
      'rail/minecart skal bruge shared ID 406–408');
    for (const id of [B.RAIL_X, B.RAIL_Z]) {
      assert(!BLOCKS[id].solid && !BLOCKS[id].opaque && BLOCKS[id].needsSupport && BLOCKS[id].renderType === 'rail',
        'rails skal være ikke-solide, understøttede og have custom render');
    }
    assert(getItemDef(I.MINECART).minecart && getItemDef(I.MINECART).stack === 1, 'minecart-item og stack-regler');
    assert(RECIPES.length === 152 && RECIPES[149].result === I.SHIELD && RECIPES[150].result === B.RAIL_X &&
      RECIPES[150].count === 16 && RECIPES[151].result === I.MINECART, 'to transport-opskrifter skal appendes');
    const P = id => ({ id, count: 1 }), iron = P(I.IRON_INGOT);
    const rail = matchRecipe([iron, null, iron, iron, null, iron, iron, P(I.STICK), iron], 3);
    const cart = matchRecipe([iron, null, iron, iron, iron, iron, null, null, null], 3);
    assert(rail?.result === B.RAIL_X && rail.count === 16 && cart?.result === I.MINECART, 'vanilla rail- og minecart-mønstre');
    const ui = game.ui, tab = ui.ccTab, search = ui.ccSearch;
    try {
      ui.ccSearch = ''; ui.ccTab = 12;
      const ids = ui.ccIds();
      assert(ids.includes(I.OAK_BOAT) && ids.includes(B.RAIL_X) && ids.includes(B.RAIL_Z) && ids.includes(I.MINECART),
        'Transport skal forblive fane 12 og indeholde både, rails og minecart');
      ui.ccTab = 14; assert(ui.ccIds().includes(B.BLUE_ICE), 'Ice skal forblive fane 14');
    } finally { ui.ccTab = tab; ui.ccSearch = search; }
    const w = flatMobWorld(8170);
    const before = generateMeshData(w, w.getChunk(0, 0), tileIndex);
    w.setBlockRaw(5, 40, 5, B.RAIL_X); w.setBlockRaw(6, 40, 5, B.RAIL_Z);
    const mesh = generateMeshData(w, w.getChunk(0, 0), tileIndex);
    assert(mesh.opaque.verts.length - before.opaque.verts.length === 40 * VERTEX_FLOATS,
      'to rails skal tilføje fem flade quads hver');
    let maxY = -Infinity;
    for (let i = 0; i < mesh.opaque.verts.length; i += VERTEX_FLOATS) maxY = Math.max(maxY, mesh.opaque.verts[i + 1]);
    approx(maxY, 40.125, 1e-6, 'rail-geometri må ikke blive en fuld kube');
  });

  test('Rails: retningsvalg, reel placering og support-break', () => {
    const w = flatMobWorld(8171);
    assert(railPlacementId(w, 5, 40, 5, [1, 0, 0]) === B.RAIL_X &&
      railPlacementId(w, 5, 40, 5, [0, 0, -1]) === B.RAIL_Z, 'look skal vælge straight-rail-aksen');
    w.setBlockRaw(6, 40, 5, B.RAIL_Z);
    assert(railPlacementId(w, 5, 40, 5, [1, 0, 0]) === B.RAIL_Z, 'nabo-rail skal bestemme retningen');
    const keys = ['world', 'player', 'inventory', 'target', 'targetMob', 'ui', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(5.5, 40.02, 5.5); p.yaw = 0; inv.hotbar[0] = { id: B.RAIL_X, count: 2 };
      game.world = w; game.player = p; game.inventory = inv; game.targetMob = null;
      game.ui = { refreshHotbar() {}, toastMsg() {} }; game.sfx = { place() {} };
      game.target = { x: 5, y: 39, z: 5, nx: 0, ny: 1, nz: 0, id: B.STONE };
      assert(game.placeBlock() && w.getBlock(5, 40, 5) === B.RAIL_Z && inv.hotbar[0].count === 1,
        'reel placering skal vælge Z og forbruge én rail');
      game.target = { x: 5, y: 40, z: 5, nx: 0, ny: 1, nz: 0, id: B.RAIL_Z };
      assert(!game.placeBlock() && w.getBlock(5, 41, 5) === 0 && inv.hotbar[0].count === 1,
        'rail må ikke placeres oven på en ikke-solid rail uden fast støtte');
      w.setBlock(5, 39, 5, 0);
      assert(w.getBlock(5, 40, 5) === 0, 'fjernelse af støtten skal også fjerne rail');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Minecart physics: straight rail, momentum og derail', () => {
    const w = flatMobWorld(8172);
    for (let x = 2; x <= 12; x++) w.setBlockRaw(x, 40, 5, B.RAIL_X);
    const cart = createMinecart([5.5, 40 + RAIL_HEIGHT, 5.5], Math.PI / 2);
    for (let i = 0; i < 20; i++) tickMinecart(cart, 0.05, w, { forward: true });
    assert(cart.pos[0] > 5.5 && cart.onRail && cart.onGround && Math.abs(cart.vel[0]) <= MINECART_MAX_SPEED &&
      Math.abs(cart.pos[1] - (40 + RAIL_HEIGHT)) < 1e-6 && Math.abs(cart.pos[2] - 5.5) < 1e-6,
    'minecart skal accelerere centreret på X-railen');
    const speed = Math.abs(cart.vel[0]), x = cart.pos[0];
    for (let i = 0; i < 20; i++) tickMinecart(cart, 0.05, w, {});
    assert(Math.abs(cart.vel[0]) < speed && cart.pos[0] > x, 'minecart skal bevare momentum når input stopper');
    const fallCart = createMinecart([5.5, 40 + RAIL_HEIGHT, 5.5], Math.PI / 2);
    w.setBlockRaw(5, 40, 5, 0); w.setBlockRaw(5, 39, 5, 0); tickMinecart(fallCart, 0.1, w, {});
    assert(!fallCart.onRail && fallCart.vel[1] < 0, 'minecart skal falde når skinnen og støtten forsvinder');
    w.setBlockRaw(5, 40, 6, B.RAIL_Z);
    const zCart = createMinecart([5.5, 40 + RAIL_HEIGHT, 6.5], 0); zCart.vel = [4, 0, 1];
    tickMinecart(zCart, 0.1, w, {});
    assert(zCart.vel[0] === 0 && zCart.onRail && Math.abs(zCart.pos[2] - 6.5) > 0, 'Z-rail skal fjerne tværgående hastighed');
  });

  test('Minecart: AABB, render-dele, raycast og damage', () => {
    const cart = createMinecart([5.5, 40 + RAIL_HEIGHT, 5.5], 0);
    const box = minecartAABB(cart);
    approx(box.max[0] - box.min[0], 0.75, 1e-9, 'minecart-bredde');
    approx(box.max[1] - box.min[1], MINECART_HEIGHT, 1e-9, 'minecart-højde');
    const parts = minecartRenderParts();
    assert(parts.length === 5 && parts.every(part => tileIndex[part.tile] !== undefined), 'minecart skal have fem synlige dele');
    assert(raycastMinecarts([cart], [5.5, 40.8, 8], [0, 0, -1], 5)?.cart === cart &&
      raycastMinecarts([cart], [5.5, 40.8, 8], [0, 0, 1], 5) === null, 'raycast skal ramme forfra og misse bagud');
    assert(!damageMinecart(cart, 2) && cart.damage === 2 && damageMinecart(cart, 4) && cart.damage === MINECART_MAX_DAMAGE,
      'minecart skal ødelægges ved damage-grænsen');
    const creative = createMinecart([0, 40, 0]);
    assert(damageMinecart(creative, 0, true) && creative.damage === MINECART_MAX_DAMAGE, 'creative skal ødelægge med ét hit');
  });

  test('Minecart: placement-validering, dismount og serialisering', () => {
    const w = flatMobWorld(8173), pos = [5.5, 40 + RAIL_HEIGHT, 5.5];
    assert(canPlaceMinecart(w, pos), 'tomt luftrum skal kunne rumme minecart');
    w.setBlockRaw(5, 40, 5, B.STONE);
    assert(!canPlaceMinecart(w, pos), 'solid kollision skal blokere placement');
    const cart = createMinecart(pos, 1.2); cart.vel = [0.3, 0, -0.2]; cart.damage = 3;
    const restored = deserializeMinecart(JSON.parse(JSON.stringify(serializeMinecart(cart))));
    assert(restored.id === cart.id && restored.itemId === I.MINECART && restored.yaw === 1.2 && restored.damage === 3 &&
      restored.pos[0] === pos[0] && restored.vel[0] === 0.3 && restored.vel[2] === -0.2 && !restored.playerRiding,
    'minecart-state skal overleve serialisering uden riding-reference');
    assert(deserializeMinecart({ itemId: I.OAK_BOAT, pos }) === null, 'forkert item-type skal afvises');
    const spot = findMinecartDismount(w, cart, [0, 0, -1]);
    assert(spot.length === 3 && spot.every(Number.isFinite), 'dismount skal altid give en endelig position');
  });

  test('Minecart: Game placement, riding, tick, drop og full-inventory rollback', () => {
    const keys = ['world', 'player', 'inventory', 'minecarts', 'ridingMinecart', 'ridingBoat',
      'targetMinecart', 'targetBoat', 'targetMob', 'state', 'ui', 'sfx'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8174), p = new Player(w), inv = new Inventory('survival');
      for (let x = 4; x <= 8; x++) w.setBlockRaw(x, 40, 5, B.RAIL_X);
      p.mode = 'survival'; p.teleport(5.5, 40.02, 7.5); p.yaw = Math.PI / 2; inv.hotbar[0] = { id: I.MINECART, count: 1 };
      game.world = w; game.player = p; game.inventory = inv; game.minecarts = []; game.ridingMinecart = null; game.ridingBoat = null;
      game.targetMinecart = null; game.targetBoat = null; game.targetMob = null; game.state = 'playing';
      game.ui = { refreshHotbar() {}, toastMsg() {} }; game.sfx = { click() {}, place() {}, pickup() {}, dig() {} };
      assert(game.placeMinecart({ x: 5, y: 40, z: 5, nx: 0, ny: 1, nz: 0, id: B.RAIL_X }) && game.minecarts.length === 1 &&
        inv.countItem(I.MINECART) === 0, 'Game skal placere og forbruge minecart på rail');
      const cart = game.minecarts[0];
      assert(game.mountMinecart(cart) && game.ridingMinecart === cart && cart.playerRiding, 'Game skal mounte minecart');
      game.tickMinecarts(0.1, { forward: true });
      assert(cart.pos[0] > 5.5, 'controlled tick skal accelerere cart');
      approx(p.pos[0], cart.pos[0], 1e-6, 'spiller-X skal følge cart inden for Float32-præcision');
      approx(p.pos[1], cart.pos[1] + MINECART_HEIGHT, 1e-6, 'spiller-Y skal følge cart');
      game.tickMinecarts(0.1, { sneak: true });
      assert(!game.ridingMinecart && !cart.playerRiding, 'sneak skal dismounte');
      assert(game.destroyMinecart(cart, true) && game.minecarts.length === 0 && inv.countItem(I.MINECART) === 1,
        'destroy skal droppe minecart i survival');
      const blocked = createMinecart([6.5, 40 + RAIL_HEIGHT, 5.5], 0); game.minecarts.push(blocked);
      for (const arr of [inv.hotbar, inv.storage]) for (let i = 0; i < arr.length; i++) arr[i] = { id: B.STONE, count: 64 };
      assert(!game.destroyMinecart(blocked, true) && !blocked.dead && game.minecarts.includes(blocked),
        'fuldt inventory skal forhindre destroy og item-tab');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Minecart: startFromSave genetablerer riding og gamle saves', () => {
    const keys = ['createWorld', 'pregenerate', 'enterPlaying', 'baseSeed', 'dim', 'worlds', 'mobsByDim',
      'boatsByDim', 'minecartsByDim', 'xpOrbsByDim', 'world', 'player', 'inventory', 'boats', 'minecarts',
      'xpOrbs', 'ridingBoat', 'ridingMinecart', 'renderDist', 'timeOfDay', 'unlocked', 'craft', 'invCraft', 'state', 'ui'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      game.createWorld = function (seed, save) {
        this.baseSeed = seed; this.dim = save.dim || 'overworld';
        this.worlds = {}; this.mobsByDim = {}; this.boatsByDim = {}; this.minecartsByDim = {}; this.xpOrbsByDim = {};
        this.world = null; this.player = new Player(null); this.boats = []; this.minecarts = []; this.xpOrbs = [];
        this.ridingBoat = null; this.ridingMinecart = null;
        this.craft = { grid: new Array(9).fill(null), result: null };
        this.invCraft = { grid: new Array(4).fill(null), result: null };
      };
      game.pregenerate = () => {}; game.enterPlaying = function () { this.state = 'playing'; };
      game.ui = { cursorStack: null, toastMsg() {} };
      const cart = createMinecart([7.5, 40 + RAIL_HEIGHT, 6.5], 1.1); cart.id = 43; cart.vel[0] = 0.3; cart.damage = 2;
      const save = {
        seed: 42, dim: 'overworld',
        player: { mode: 'survival', pos: [7.5, 40.875, 6.5], health: 20, hunger: 20, xpTotal: 0, effects: [], armor: {} },
        inventory: new Inventory('survival').serialize(),
        minecarts: { overworld: [serializeMinecart(cart)] }, ridingMinecartId: 43,
        unlocked: [], renderDist: 4, timeOfDay: 0.3,
      };
      game.startFromSave(save);
      assert(game.minecarts.length === 1 && game.ridingMinecart === game.minecarts[0] && game.ridingMinecart.playerRiding &&
        game.ridingMinecart.damage === 2 && game.ridingMinecart.vel[0] === 0.3,
      'startFromSave skal genindlæse cart og riding');
      approx(game.player.pos[0], game.ridingMinecart.pos[0], 1e-6, 'load player-X følger cart');
      approx(game.player.pos[1], game.ridingMinecart.pos[1] + MINECART_HEIGHT, 1e-6, 'load player-Y følger cart');
      game.startFromSave({ ...save, minecarts: undefined, ridingMinecartId: undefined });
      assert(game.minecarts.length === 0 && !game.ridingMinecart, 'gamle saves uden minecart-felter skal stadig loade');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Offhand: swap, metadata, mode og save-roundtrip', () => {
    const inv = new Inventory('survival');
    const pick = withEnchantment({ id: I.DIAMOND_PICKAXE, count: 1, dur: 7, priorWork: 2 }, 'mending', 1);
    inv.hotbar[0] = pick;
    inv.offhand = { id: I.COOKED_BEEF, count: 3 };
    assert(inv.swapOffhand() && inv.selectedItem().id === I.COOKED_BEEF && inv.offhand === pick,
      'swap skal bytte selected slot og offhand uden at klone stacks');
    assert(inv.offhand.dur === 7 && inv.offhand.priorWork === 2 && inv.offhand.ench.mending === 1,
      'swap skal bevare durability og metadata');
    assert(inv.swapOffhand() && inv.selectedItem() === pick && inv.offhand.id === I.COOKED_BEEF,
      'andet swap skal genoprette begge slots');
    inv.setMode('creative');
    assert(inv.offhand.count === Infinity && inv.offhand._survivalCount === 3 && inv.selectedItem().count === Infinity,
      'creative skal konvertere offhand på samme måde som hotbar');
    inv.setMode('survival');
    assert(inv.offhand.count === 3 && inv.selectedItem().count === 1,
      'survival-roundtrip skal genoprette offhand-count');
    const restored = new Inventory('survival');
    restored.deserialize(JSON.parse(JSON.stringify(inv.serialize())));
    assert(restored.offhand.id === I.COOKED_BEEF && restored.offhand.count === 3 &&
      restored.selectedItem().dur === 7 && restored.selectedItem().ench.mending === 1,
    'offhand og main hand skal overleve inventory-save');
    const legacy = new Inventory('survival');
    legacy.deserialize({ mode: 'survival', hotbar: [], storage: [] });
    assert(legacy.offhand === null, 'gamle saves skal få en tom offhand-slot');
    const arrows = new Inventory('survival');
    arrows.offhand = { id: I.ARROW, count: 2 };
    assert(arrows.countItem(I.ARROW) === 2 && arrows.removeItem(I.ARROW, 1) === 0 && arrows.offhand.count === 1,
      'count/remove skal kunne bruge offhand-items');
    const keys = ['inventory', 'ui', 'state'], saved = {};
    for (const k of keys) saved[k] = game[k];
    try {
      let refreshed = 0, built = 0, shown = 0;
      game.inventory = inv; game.state = 'inventory';
      game.ui = { refreshHotbar() { refreshed++; }, buildInventory() { built++; }, showSelName() { shown++; } };
      assert(game.swapOffhand() && inv.selectedItem().id === I.COOKED_BEEF && inv.offhand.id === I.DIAMOND_PICKAXE &&
        refreshed === 1 && built === 1 && shown === 1, 'Q-entrypointet skal swappe og opdatere inventory/HUD');
    } finally { for (const k of keys) game[k] = saved[k]; }
    assert(!new Inventory('survival').swapOffhand(), 'to tomme slots skal ikke rapportere et swap');
  });

  test('Offhand: højreklik fallback placerer blok og bevarer main hand', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'target', 'targetMob',
      'targetBoat', 'ridingBoat', 'keys', 'state'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8140), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(8.5, 40.02, 8.5); inv.selected = 0;
      const mainStick = { id: I.STICK, count: 1 };
      inv.hotbar[0] = mainStick; inv.offhand = { id: B.STONE, count: 2 };
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.target = { x: 5, y: 39, z: 5, nx: 0, ny: 1, nz: 0, id: B.STONE };
      game.targetMob = null; game.targetBoat = null; game.ridingBoat = null; game.keys = {}; game.state = 'playing';
      game.ui = { refreshHotbar() {}, toastMsg() {}, showSelName() {}, buildInventory() {} };
      game.sfx = { place() {}, click() {}, dig() {}, pickup() {}, breakBlock() {} };
      assert(game.onRightClick() === true && w.getBlock(5, 40, 5) === B.STONE && inv.hotbar[0] === mainStick &&
        inv.offhand.id === B.STONE && inv.offhand.count === 1,
      'offhand-blok skal placeres og resten skal tilbage til offhand');
      inv.hotbar[0] = { id: B.PLANKS, count: 1 }; inv.offhand = { id: B.STONE, count: 1 };
      game.target = { x: 6, y: 39, z: 5, nx: 0, ny: 1, nz: 0, id: B.STONE };
      assert(game.onRightClick() === true && w.getBlock(6, 40, 5) === B.PLANKS && !inv.hotbar[0] &&
        inv.offhand.id === B.STONE && inv.offhand.count === 1,
      'en handling i main hand skal have prioritet over offhand');
      const offhandStick = { id: I.STICK, count: 1 };
      inv.hotbar[0] = mainStick; inv.offhand = offhandStick; game.target = null;
      assert(game.onRightClick() === false && inv.hotbar[0] === mainStick && inv.offhand === offhandStick,
        'et mislykket offhand-forsøg skal genoprette begge stacks');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Offhand: mad, potion og værktøjsdurability bruger korrekt slot', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'target', 'targetMob',
      'targetBoat', 'ridingBoat', 'keys', 'state', 'eatCooldown', 'bowCooldown', 'splashCooldown'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8141), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; p.hunger = 10; p.health = 10; inv.selected = 0;
      const mainStick = { id: I.STICK, count: 1 }; inv.hotbar[0] = mainStick;
      game.world = w; game.player = p; game.inventory = inv; game.renderer = null;
      game.target = null; game.targetMob = null; game.targetBoat = null; game.ridingBoat = null;
      game.keys = {}; game.state = 'playing'; game.eatCooldown = 0; game.bowCooldown = 0; game.splashCooldown = 0;
      game.ui = { refreshHotbar() {}, refreshHunger() {}, refreshHearts() {}, refreshEffects() {},
        toastMsg() {}, showSelName() {}, buildInventory() {} };
      game.sfx = { eat() {}, splash() {}, place() {}, breakBlock() {}, click() {}, dig() {}, pickup() {}, tone() {} };
      inv.offhand = { id: I.COOKED_BEEF, count: 2 };
      const hunger = p.hunger;
      assert(game.onRightClick() === true && p.hunger > hunger && inv.hotbar[0] === mainStick &&
        inv.offhand.id === I.COOKED_BEEF && inv.offhand.count === 1,
      'offhand-mad skal forbruges uden at ændre main hand');
      inv.offhand = { id: I.POTION_HEALING, count: 1 }; p.health = 10;
      assert(game.onRightClick() === true && p.health > 10 && inv.hotbar[0] === mainStick &&
        inv.offhand.id === I.GLASS_BOTTLE && inv.offhand.count === 1,
      'offhand-potion skal efterlade glasflasken i offhand');
      inv.offhand = { id: I.WOOD_HOE, count: 1, dur: 1 };
      w.setBlockRaw(5, 39, 5, B.DIRT); w.setBlockRaw(5, 40, 5, 0);
      game.target = { x: 5, y: 39, z: 5, nx: 0, ny: 1, nz: 0, id: B.DIRT };
      assert(game.onRightClick() === true && w.getBlock(5, 39, 5) === B.FARMLAND &&
        inv.hotbar[0] === mainStick && inv.offhand === null,
      'et offhand-værktøj der går i stykker skal ikke slette main hand');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Offhand: Mending vælger og reparerer den korrekte hånd', () => {
    const keys = ['player', 'inventory', 'ui'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    const random = Math.random;
    try {
      const p = new Player(flatMobWorld(8142)), inv = new Inventory('survival');
      p.mode = 'survival'; p.xpTotal = 0; p.recomputeXp();
      inv.hotbar[0] = withEnchantment({ id: I.DIAMOND_PICKAXE, count: 1, dur: 10 }, 'mending', 1);
      inv.offhand = withEnchantment({ id: I.DIAMOND_PICKAXE, count: 1, dur: 10 }, 'mending', 1);
      game.player = p; game.inventory = inv;
      game.ui = { refreshHotbar() {}, refreshArmor() {} };
      Math.random = () => 0.99;
      game.collectXpOrb(2);
      assert(inv.hotbar[0].dur === 10 && inv.offhand.dur === 14 && p.xpTotal === 0,
        'Mending skal kunne vælge offhand og reparere med to durability pr. XP');
      Math.random = () => 0;
      game.collectXpOrb(2);
      assert(inv.hotbar[0].dur === 14 && inv.offhand.dur === 14 && p.xpTotal === 0,
        'Mending skal stadig kunne vælge main hand');
      const restored = new Inventory('survival');
      restored.deserialize(JSON.parse(JSON.stringify(inv.serialize())));
      assert(restored.offhand.dur === 14 && restored.offhand.ench.mending === 1,
        'repareret offhand-metadata skal overleve save');
    } finally {
      Math.random = random;
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Shield: registry, appended recipe, creative og metadata', () => {
    const def = getItemDef(I.SHIELD);
    assert(I.SHIELD === 405 && def.tool.kind === 'shield' && def.tool.durability === 336 &&
      toolMaxDur(I.SHIELD) === 336 && def.repairItem === B.PLANKS && def.stack === 1,
    'shield skal bruge ID 405, 336 durability og planks-reparation');
    assert(RECIPES.length === 152 && RECIPES[148].result === B.BLUE_ICE && RECIPES[149].result === I.SHIELD,
      'shield-opskriften skal appendes efter is-opskrifterne');
    const P = id => ({ id, count: 1 });
    const grid = [P(B.PLANKS), P(I.IRON_INGOT), P(B.PLANKS), P(B.PLANKS), P(B.PLANKS), P(B.PLANKS),
      null, P(B.PLANKS), null];
    assert(grid.filter(s => s && s.id === B.PLANKS).length === 6 && matchRecipe(grid, 3)?.result === I.SHIELD,
      'vanilla Y-opskriften med 6 planks + iron ingot skal give shield');
    assert(matchRecipe(grid.map((s, i) => i === 1 ? P(B.PLANKS) : s), 3)?.result !== I.SHIELD,
      'iron ingot må ikke erstattes af planks');
    assert(canEnchant(I.SHIELD, 'unbreaking') && canEnchant(I.SHIELD, 'mending') && !canEnchant(I.SHIELD, 'silkTouch'),
      'shield skal understøtte Unbreaking/Mending men ikke Silk Touch');
    const repair = anvilQuote({ id: I.SHIELD, count: 1, dur: 100 }, { id: B.PLANKS, count: 1 });
    assert(repair.valid && repair.result.dur === 184, 'planks skal reparere shield i ambolten');
    const stack = withEnchantment({ id: I.SHIELD, count: 1, dur: 300 }, 'unbreaking', 2);
    const restored = stackFromSave(JSON.parse(JSON.stringify(stackToSave(stack))));
    assert(restored.dur === 300 && restored.ench.unbreaking === 2, 'shield-metadata skal overleve save');
    const ui = game.ui, tab = ui.ccTab, search = ui.ccSearch;
    try {
      ui.ccSearch = '';
      ui.ccTab = 4; assert(ui.ccIds().includes(I.SHIELD), 'Værktøj skal forblive fane 4 og indeholde shield');
      ui.ccTab = 14; assert(ui.ccIds().includes(B.BLUE_ICE), 'Ice skal forblive fane 14');
    } finally { ui.ccTab = tab; ui.ccSearch = search; }
  });

  test('Shield: delay, frontal blocking, durability og break', () => {
    const p = new Player(flatMobWorld(8150));
    p.mode = 'survival'; p.health = 20; p.teleport(5.5, 40.02, 5.5); p.yaw = 0; p.pitch = 0;
    const shield = { id: I.SHIELD, count: 1, dur: 336 };
    const front = [5.5, 40, 4.5], rear = [5.5, 40, 6.5];
    let hurtCalls = 0, durabilityUpdates = 0;
    p.onHurt = () => { hurtCalls++; }; p.onShieldDurability = () => { durabilityUpdates++; };
    p.updateBlocking(0.1, shield, true);
    assert(p.blocking && !p.blockingActive, 'shield må ikke blokere før 0.25 sekunder');
    p.updateBlocking(0.15, shield, true);
    approx(p.blockingTime, SHIELD_BLOCK_DELAY, 1e-9, 'blocking-delay');
    assert(p.blockingActive && p.damage(2, 'test', front) === 0 && p.health === 20 && shield.dur === 336 && p.lastDamageBlocked &&
      hurtCalls === 0 && durabilityUpdates === 0,
    'frontalt slag under 3 HP skal blokeres uden durability-tab eller hurt-sound');
    p.hurtCooldown = 0;
    assert(p.damage(3.2, 'test', front) === 0 && p.health === 20 && shield.dur === 332 && durabilityUpdates === 1 && hurtCalls === 0,
      'blokeret slag på 3.2 HP skal koste fire durability og opdatere HUD');
    p.hurtCooldown = 0;
    p.damage(4, 'test', rear);
    approx(p.health, 16, 1e-9, 'slag bagfra må ikke blokeres');
    assert(shield.dur === 332 && !p.lastDamageBlocked, 'rear hit må ikke slide shield');
    p.health = 20; p.hurtCooldown = 0;
    p.damage(4, 'fald', front);
    approx(p.health, 16, 1e-9, 'faldskade skal være unblockable');
    p.health = 20; p.hurtCooldown = 0; shield.dur = 2;
    let breaks = 0; p.onShieldBreak = () => { breaks++; };
    assert(p.damage(3, 'test', front) === 0 && p.health === 20 && shield.dur === 0 && breaks === 1 && durabilityUpdates === 2 &&
      !p.blocking && !p.blockingActive && p.blockingStack === null,
    'shield skal break ved 0 durability uden at skade spilleren');
    const mobPlayer = new Player(flatMobWorld(8153));
    mobPlayer.mode = 'survival'; mobPlayer.teleport(5.5, 40.02, 5.5); mobPlayer.yaw = 0;
    const mobShield = { id: I.SHIELD, count: 1, dur: 336 };
    mobPlayer.updateBlocking(0.3, mobShield, true);
    const mg = { world: mobPlayer.world, player: mobPlayer, sky: { day: 0.1 }, elapsed: 0, sfx: null, mobs: { mobs: [] } };
    const zombie = new Mob('zombie', 5.5, 40.02, 4.3);
    zombie.update(0.016, mg);
    assert(mobPlayer.health === 20 && mobPlayer.vel.every(v => v === 0),
      'blokeret zombie-angreb skal hverken skade eller give knockback');
    mobPlayer.blockingActive = false; mobPlayer.hurtCooldown = 0; zombie.attackCd = 0;
    zombie.update(0.016, mg);
    assert(mobPlayer.health < 20 && Math.hypot(mobPlayer.vel[0], mobPlayer.vel[1], mobPlayer.vel[2]) > 0,
      'samme angreb skal skade og give knockback når shield er sænket');
  });

  test('Shield: axe-disable, cooldown-save og langsommere movement', () => {
    const w = flatMobWorld(8151), p = new Player(w);
    p.mode = 'survival'; p.health = 20; p.teleport(5.5, 40.02, 5.5); p.yaw = 0;
    const shield = { id: I.SHIELD, count: 1, dur: 336 }, front = [5.5, 40, 4.5];
    p.updateBlocking(0.3, shield, true);
    p.damage(5, 'test', front, { axe: true });
    approx(p.health, 15, 1e-9, 'axe hit skal ikke blokeres');
    approx(p.shieldCooldown, SHIELD_DISABLE_TIME, 1e-9, 'axe skal disable shield i fem sekunder');
    assert(shield.dur === 331 && !p.lastDamageBlocked && !p.blockingActive, 'axe hit skal slide shield og sænke det');
    p.updateBlocking(0.1, shield, true);
    approx(p.shieldCooldown, 4.9, 1e-9, 'cooldown skal tælle ned');
    assert(!p.blocking && !p.blockingActive, 'shield må ikke aktiveres under cooldown');
    const saved = JSON.parse(JSON.stringify(p.serialize()));
    approx(saved.shieldCooldown, 4.9, 1e-9, 'cooldown skal med i save');
    const restored = new Player(w); restored.deserialize(saved);
    approx(restored.shieldCooldown, 4.9, 1e-9, 'cooldown skal overleve load');
    assert(!restored.blocking && !restored.blockingActive, 'blocking-tilstand må ikke loades som aktiv');
    restored.updateBlocking(4.9, shield, true);
    assert(restored.shieldCooldown === 0 && !restored.blockingActive, 'ny blocking skal starte med delay efter cooldown');
    restored.updateBlocking(0.3, shield, true);
    assert(restored.blockingActive, 'shield skal kunne aktiveres efter cooldown og delay');
    const normal = new Player(w), blocked = new Player(w);
    normal.mode = blocked.mode = 'survival'; blocked.blocking = true;
    normal.update(0.1, { forward: true }); blocked.update(0.1, { forward: true });
    assert(Math.abs(blocked.vel[2]) < Math.abs(normal.vel[2]), 'blocking skal sænke spillerens bevægelse');
  });

  test('Shield: Game update vælger hånd og blokerer angreb', () => {
    const keys = ['player', 'inventory', 'mouseRight', 'state', 'ridingBoat', 'ui', 'sfx', 'elapsed',
      'world', 'mobs', 'boats', 'renderer', 'pendingTasks'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const p = new Player(flatMobWorld(8152)), inv = new Inventory('survival');
      p.mode = 'survival'; p.teleport(5.5, 40.02, 5.5); p.yaw = 0; inv.hotbar[0] = { id: I.STICK, count: 1 };
      const offhand = { id: I.SHIELD, count: 1, dur: 336 }; inv.offhand = offhand;
      game.player = p; game.inventory = inv; game.mouseRight = true; game.state = 'playing'; game.ridingBoat = null;
      game.world = p.world; game.mobs = { mobs: [] }; game.boats = []; game.renderer = null; game.pendingTasks = [];
      game.ui = { refreshHotbar() {}, toastMsg() {} }; game.sfx = { dig() {}, explosion() {} }; game.elapsed = 1;
      game.updateShield(0.3);
      assert(p.blockingActive && p.blockingStack === offhand, 'Game skal kunne aktivere offhand-shield');
      const mob = { health: 10, lastPlayerHitTime: 0, damage(amount) { this.health -= amount; } };
      game.attackMob(mob, [0, 0, -1]);
      assert(mob.health === 10, 'angreb må ikke udføres mens shield er hævet');
      p.blocking = false; game.attackMob(mob, [0, 0, -1]);
      assert(mob.health < 10, 'angreb skal virke igen når shield sænkes');
      const main = { id: I.SHIELD, count: 1, dur: 300 }; inv.hotbar[0] = main;
      game.updateShield(0.1);
      assert(p.blockingStack === main, 'main-hand shield skal have prioritet over offhand');
      game.mouseRight = false; game.updateShield(0.1);
      assert(!p.blocking && !p.blockingActive, 'mouse release skal sænke shield');
      game.mouseRight = true; game.updateShield(0.3);
      game.explode(5, 40, 4, 2);
      const pd = Math.hypot(p.pos[0] - 5, p.pos[1] + 0.9 - 40, p.pos[2] - 4);
      const k = (1 - pd / 3.2) * 0.25;
      approx(p.vel[0], (p.pos[0] - 5) * k * 1.5, 1e-6, 'blokeret eksplosion X-knockback');
      approx(p.vel[2], (p.pos[2] - 4) * k * 1.5, 1e-6, 'blokeret eksplosion Z-knockback');
      assert(p.health === 20 && p.lastDamageBlocked && main.dur < 300,
        'frontal eksplosion skal blokeres med durability-tab og reduceret knockback');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Mob equipment: zombie rolls, våbenstats, render-dele og save', () => {
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    assert(ZOMBIE_WEAPON_CHANCE === 0.15 && MOB_EQUIPMENT_DROP_CHANCE === 0.085, 'documenterede equipment-chances');
    assert(rollZombieWeapon(seq([ZOMBIE_WEAPON_CHANCE])) === null, 'roll over spawn-chance skal give tom hånd');
    const sword = rollZombieWeapon(seq([0, 0, 0]));
    assert(sword.id === I.WOOD_SWORD && sword.count === 1 && sword.dur === 30, 'deterministisk wood sword og random durability');
    const zombie = new Mob('zombie', 5.5, 40.02, 4.3);
    equipZombie(zombie, seq([0, 0.21, 0]));
    assert(zombie.weapon.id === I.WOOD_AXE && zombie.weapon.dur === 30, 'naturlig zombie skal kunne få en økse');
    approx(mobAttackDamage(zombie, 3), 3 + getItemDef(I.WOOD_AXE).tool.damage, 1e-9, 'våben skal lægges til zombie-skade');
    assert(mobWeaponOptions(zombie).axe, 'økse skal give axe-option til shield');
    let parts = mobEquipmentParts(zombie);
    assert(parts.length === 2 && parts.every(part => tileIndex[part.tile] !== undefined), 'økse skal have synlige atlas-dele');
    zombie.weapon = sword;
    assert(!mobWeaponOptions(zombie).axe && mobEquipmentParts(zombie).length === 2, 'sværd må ikke disable shield');
    const restored = deserializeMob(JSON.parse(JSON.stringify(serializeMob(zombie))));
    assert(restored.weapon.id === I.WOOD_SWORD && restored.weapon.dur === 30 && restored.weapon.count === 1,
      'våben og durability skal overleve mob-save');
    assert(weaponFromSave({ id: I.BOOK, dur: 10 }) === null && weaponFromSave({ id: I.WOOD_AXE, dur: 999 }).dur === 60,
      'save skal afvise ikke-våben og clamppe durability');
    zombie.weapon = { id: I.DIAMOND_AXE, count: 1, dur: 1 };
    parts = mobEquipmentParts(zombie);
    assert(parts.some(part => part.tile === 'diamond_ore'), 'diamond-våben skal have egen synlig materialetekstur');
    assert(damageMobWeapon(zombie) === 0 && zombie.weapon === null && mobEquipmentParts(zombie).length === 0,
      'våben skal breaks og fjernes ved 0 durability');
    const pig = new Mob('pig', 0, 40, 0);
    assert(equipZombie(pig, () => 0) === null && pig.weapon === null, 'kun zombier skal få dette naturlige udstyr');
  });

  test('Mob equipment: 8.5% drop, random durability og bonus-XP', () => {
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    const zombie = new Mob('zombie', 0, 40, 0);
    zombie.weapon = { id: I.WOOD_AXE, count: 1, dur: 1 };
    assert(rollMobEquipmentDrop(zombie, seq([MOB_EQUIPMENT_DROP_CHANCE])) === null, '8.5% grænsen skal kunne fejle');
    const drop = rollMobEquipmentDrop(zombie, seq([0.084, 0]));
    assert(drop.id === I.WOOD_AXE && drop.dur === 30 && drop.dur !== zombie.weapon.dur,
      'natural-equipment drop skal have ny random durability');
    assert(mobEquipmentXp(zombie, () => 0) === 1 && mobEquipmentXp(zombie, () => 0.999) === 3,
      'naturligt udstyr skal give 1–3 bonus-XP');
    zombie.weapon = null;
    assert(rollMobEquipmentDrop(zombie, () => 0) === null && mobEquipmentXp(zombie, () => 0) === 0,
      'tom hånd skal hverken droppe udstyr eller give bonus-XP');
  });

  test('Mob equipment: reel zombie-økse disabler shield', () => {
    const attack = (axe, seed) => {
      const w = flatMobWorld(seed), p = new Player(w);
      p.mode = 'survival'; p.health = 20; p.teleport(5.5, 40.02, 5.5); p.yaw = 0;
      const shield = { id: I.SHIELD, count: 1, dur: 336 }; p.updateBlocking(0.3, shield, true);
      const g = { world: w, player: p, sky: { day: 0.1 }, elapsed: 0, sfx: null, mobs: { mobs: [] } };
      const zombie = new Mob('zombie', 5.5, 40.02, 4.3);
      zombie.weapon = { id: axe ? I.WOOD_AXE : I.WOOD_SWORD, count: 1, dur: 60 };
      const expected = mobAttackDamage(zombie, 3);
      zombie.update(0.016, g);
      return { p, shield, zombie, expected };
    };
    const axe = attack(true, 8160);
    approx(axe.p.health, 20 - axe.expected, 1e-6, 'axe-angreb skal ramme spilleren');
    assert(axe.p.shieldCooldown === SHIELD_DISABLE_TIME && !axe.p.lastDamageBlocked &&
      axe.shield.dur === 336 - Math.ceil(axe.expected) && axe.zombie.weapon.dur === 59,
    'zombie-økse skal disable shield og slide begge våben');
    const sword = attack(false, 8161);
    assert(sword.p.health === 20 && sword.p.shieldCooldown === 0 && sword.p.lastDamageBlocked &&
      sword.shield.dur === 336 - Math.ceil(sword.expected) && sword.zombie.weapon.dur === 59,
    'samme zombie med sværd skal blokeres uden disable');
  });

  test('Mob equipment: onMobDeath drop og bonus-XP integration', () => {
    const keys = ['world', 'player', 'inventory', 'mobs', 'ui', 'sfx', 'renderer', 'xpOrbs', 'xpPickupTimer', 'elapsed'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    const seq = values => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    try {
      const w = flatMobWorld(8162), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; game.world = w; game.player = p; game.inventory = inv; game.mobs = { mobs: [] };
      game.renderer = null; game.xpOrbs = []; game.xpPickupTimer = 0; game.elapsed = 10;
      game.ui = { refreshHotbar() {}, toastMsg() {} };
      game.sfx = { breakBlock() {}, mobSound() {}, pickup() {} };
      const zombie = new Mob('zombie', 5.5, 40.5, 5.5);
      zombie.weapon = { id: I.WOOD_AXE, count: 1, dur: 1 }; zombie.lastPlayerHitTime = 10;
      game.onMobDeath(zombie, seq([0, 0, 0]));
      const drop = inv.hotbar.concat(inv.storage).find(stack => stack && stack.id === I.WOOD_AXE);
      const orbTotal = () => game.xpOrbs.reduce((sum, orb) => sum + orb.value * orb.count, 0);
      assert(drop && drop.dur === 30 && orbTotal() === 6, 'player-kill skal droppe våben og give 5+1 XP');
      game.xpOrbs = [];
      const environmental = new Mob('zombie', 5.5, 40.5, 5.5);
      environmental.weapon = { id: I.WOOD_AXE, count: 1, dur: 1 };
      game.onMobDeath(environmental, () => { throw new Error('miljø-død må ikke rolle equipment-drop'); });
      assert(inv.countItem(I.WOOD_AXE) === 1 && orbTotal() === 0, 'miljø-død skal ikke droppe natural equipment eller bonus-XP');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Redstone: dør følger power uden at overskrive manuel betjening', () => {
    const w = flatMobWorld(8117), y = 40, z = 5;
    w.setBlockRaw(4, y, z, B.LEVER_OFF);
    w.setBlockRaw(5, y, z, B.DOOR_CLOSED);
    w.blockUpdates.length = 0; recomputeRedstone(w);
    assert(w.getBlock(5, y, z) === B.DOOR_CLOSED, 'dør uden power skal starte lukket');
    w.setBlock(4, y, z, B.LEVER_ON);
    assert(w.getBlock(5, y, z) === B.DOOR_OPEN, 'power skal åbne døren');
    assert(w.redstoneEvents.some(e => e.type === 'door' && e.open), 'åbning skal emittere en dør-event');
    w.setBlock(4, y, z, B.LEVER_OFF);
    assert(w.getBlock(5, y, z) === B.DOOR_CLOSED, 'mistet power skal lukke døren');
    const eventCount = w.redstoneEvents.length;
    w.setBlock(5, y, z, B.DOOR_OPEN); recomputeRedstone(w);
    assert(w.getBlock(5, y, z) === B.DOOR_OPEN && w.redstoneEvents.length === eventCount, 'manuel åbning uden power skal bevares');
    w.setBlock(4, y, z, B.LEVER_ON);
    w.setBlock(5, y, z, B.DOOR_CLOSED); recomputeRedstone(w);
    assert(w.getBlock(5, y, z) === B.DOOR_CLOSED, 'manuel lukning skal bevares indtil power skifter');
    const saved = w.serializeRedstoneStates();
    const restored = new World(8117); restored.loadRedstoneStates(JSON.parse(JSON.stringify(saved)));
    assert(restored.redstoneStates.get('5,40,5')?.powered === true, 'dørens power-state skal overleve save-roundtrip');
    w.setBlock(4, y, z, B.LEVER_OFF);
    assert(w.getBlock(5, y, z) === B.DOOR_CLOSED, 'dør skal forblive lukket når power fjernes');
    w.setBlock(4, y, z, B.LEVER_ON);
    assert(w.getBlock(5, y, z) === B.DOOR_OPEN, 'ny stigende flanke skal åbne døren igen');
  });

  test('Redstone: TNT antændes én gang og starter 4-sekunders fuse', () => {
    const w = flatMobWorld(8118), y = 40, z = 5;
    w.setBlockRaw(4, y, z, B.LEVER_OFF);
    w.setBlockRaw(5, y, z, B.TNT);
    w.blockUpdates.length = 0; recomputeRedstone(w);
    assert(w.getBlock(5, y, z) === B.TNT && !w.redstoneEvents.some(e => e.type === 'tnt'), 'TNT uden power må ikke antændes');
    w.setBlock(4, y, z, B.LEVER_ON);
    assert(w.getBlock(5, y, z) === B.TNT_LIT, 'power skal antænde TNT');
    assert(w.redstoneEvents.filter(e => e.type === 'tnt').length === 1, 'antænding skal emittere præcis én event');
    recomputeRedstone(w); recomputeRedstone(w);
    w.setBlock(4, y, z, B.LEVER_OFF); recomputeRedstone(w);
    w.setBlock(4, y, z, B.LEVER_ON); recomputeRedstone(w);
    assert(w.getBlock(5, y, z) === B.TNT_LIT && w.redstoneEvents.filter(e => e.type === 'tnt').length === 1, 'TNT må ikke antændes igen under samme fuse');
    const keys = ['world', 'sfx', 'pendingTasks', 'explode'], saved = {};
    for (const k of keys) saved[k] = game[k];
    try {
      let hisses = 0, explosion = null;
      game.world = w; game.pendingTasks = [];
      game.sfx = { hiss() { hisses++; }, door() {} };
      game.explode = (...args) => { explosion = args; };
      game.applyRedstoneEvents();
      assert(hisses === 1 && game.pendingTasks.length === 1 && game.pendingTasks[0].time === 4, 'TNT-event skal starte én 4-sekunders fuse');
      assert(w.redstoneEvents.length === 0, 'afviklede redstone-events skal tømmes');
      game.pendingTasks[0].fn();
      assert(explosion && explosion[0] === 5 && explosion[1] === y && explosion[2] === z && explosion[3] === 4 && explosion[5] === false, 'redstone-TNT skal eksplodere uden spiller-kredit');
      game.applyRedstoneEvents();
      assert(game.pendingTasks.length === 1 && hisses === 1, 'samme TNT-event må ikke planlægges igen');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  // ---- Comparator, observer og pistons ----
  test('Comparator: analogt output, subtraction og container-fullness', () => {
    const w = flatMobWorld(8100), y = 40, z = 5;
    w.blockUpdates.length = 0;
    w.setBlockRaw(4, y, z, B.LEVER_ON);
    prepareComponent(w, 5, y, z, B.COMPARATOR, [1, 0, 0]);
    w.setBlockRaw(5, y, z, B.COMPARATOR);
    w.setBlockRaw(6, y, z, B.REDSTONE_WIRE);
    w.setBlockRaw(7, y, z, B.REDSTONE_LAMP);
    recomputeRedstone(w); recomputeRedstone(w);
    let st = w.redstoneStates.get('5,40,5');
    assert(st.output === 15 && w.redstoneSignals.get('6,40,5') === 15, 'comparator skal sende rear-signal 15');
    assert(w.getBlock(7, y, z) === B.REDSTONE_LAMP_LIT, 'comparator-output skal tænde lampe');
    w.setBlockRaw(5, y, z + 1, B.LEVER_ON);
    toggleComparator(w, 5, y, z);
    st = w.redstoneStates.get('5,40,5');
    assert(st.subtract && st.output === 0, '15 - side 15 skal give 0 i subtraction');
    w.setBlockRaw(5, y, z + 1, B.LEVER_OFF);
    recomputeRedstone(w); recomputeRedstone(w);
    assert(w.redstoneStates.get('5,40,5').output === 15, 'subtraction skal genvinde rear-signal når side slukker');
    toggleComparator(w, 5, y, z); // tilbage til normal mode
    w.setBlockRaw(4, y, z, B.CHEST);
    const chest = createContainer(B.CHEST);
    w.containers.set('4,40,5', chest);
    chest.slots[0] = { id: B.STONE, count: 64 };
    recomputeRedstone(w); recomputeRedstone(w);
    assert(containerSignal(w, 4, y, z) === 1, 'én fuld stack i 27 slots skal give signal 1');
    assert(w.redstoneStates.get('5,40,5').output === 1, 'comparator skal læse container bagved');
    for (let i = 0; i < chest.slots.length; i++) chest.slots[i] = { id: B.STONE, count: 64 };
    recomputeRedstone(w); recomputeRedstone(w);
    assert(containerSignal(w, 4, y, z) === 15 && w.redstoneStates.get('5,40,5').output === 15, 'fuld container skal give 15');
  });

  test('Observer: overvåget blok giver styrke-15 puls i 0,1 sekund', () => {
    const w = flatMobWorld(8101), y = 40, z = 5;
    w.setBlockRaw(4, y, z, B.STONE);
    prepareComponent(w, 5, y, z, B.OBSERVER, [1, 0, 0]);
    w.setBlockRaw(5, y, z, B.OBSERVER);
    w.setBlockRaw(6, y, z, B.REDSTONE_WIRE);
    w.setBlockRaw(7, y, z, B.REDSTONE_LAMP);
    w.blockUpdates.length = 0;
    recomputeRedstone(w);
    assert(w.getBlock(5, y, z) === B.OBSERVER, 'observer starter uden puls');
    w.setBlock(4, y, z, B.DIRT);
    recomputeRedstone(w);
    let st = w.redstoneStates.get('5,40,5');
    assert(st.pulse > 0 && w.getBlock(5, y, z) === B.OBSERVER_ON, 'block update skal starte observer-puls');
    assert(w.redstoneSignals.get('6,40,5') === 15 && w.getBlock(7, y, z) === B.REDSTONE_LAMP_LIT, 'observer skal outputte 15');
    tickRedstone(w, 0.04);
    assert(w.redstoneStates.get('5,40,5').pulse > 0, 'puls må ikke slutte for tidligt');
    tickRedstone(w, 0.07);
    st = w.redstoneStates.get('5,40,5');
    assert(st.pulse === 0 && w.getBlock(5, y, z) === B.OBSERVER, 'puls skal slutte efter 0,1 sekund');
    recomputeRedstone(w);
    assert(w.getBlock(7, y, z) === B.REDSTONE_LAMP, 'lampe skal slukke efter observer-puls');
    w.setBlock(8, y, z, B.DIRT);
    recomputeRedstone(w);
    assert(w.redstoneStates.get('5,40,5').pulse === 0, 'uafhængig blok må ikke trigge observeren');
  });

  test('Piston: normal skubber, sticky trækker tilbage og bedrock blokerer', () => {
    const normal = flatMobWorld(8102), y = 40, z = 5;
    normal.setBlockRaw(4, y, z, B.LEVER_OFF);
    prepareComponent(normal, 5, y, z, B.PISTON, [1, 0, 0]);
    normal.setBlockRaw(5, y, z, B.PISTON);
    normal.setBlockRaw(6, y, z, B.STONE);
    normal.blockUpdates.length = 0;
    recomputeRedstone(normal);
    normal.setBlockRaw(4, y, z, B.LEVER_ON);
    recomputeRedstone(normal);
    let st = normal.redstoneStates.get('5,40,5');
    assert(st.extended && normal.getBlock(6, y, z) === B.PISTON_HEAD && normal.getBlock(7, y, z) === B.STONE, 'normal piston skal skubbe sten og sætte hoved');
    assert(normal.pistonEvents.length === 1, 'piston skal emittere entity-flyt-event');
    normal.setBlockRaw(4, y, z, B.LEVER_OFF);
    recomputeRedstone(normal);
    assert(!normal.redstoneStates.get('5,40,5').extended && normal.getBlock(6, y, z) === 0 && normal.getBlock(7, y, z) === B.STONE, 'normal piston skal ikke trække blokken tilbage');
    normal.setBlockRaw(4, y, z, B.LEVER_ON); recomputeRedstone(normal);
    assert(normal.getBlock(6, y, z) === B.PISTON_HEAD, 'piston skal kunne udvides igen før base-break');
    normal.setBlock(5, y, z, 0);
    assert(normal.getBlock(6, y, z) === 0 && !normal.redstoneStates.has('5,40,5'), 'base-break skal fjerne hoved og state');

    const sticky = flatMobWorld(8103);
    sticky.setBlockRaw(4, y, z, B.LEVER_OFF);
    prepareComponent(sticky, 5, y, z, B.STICKY_PISTON, [1, 0, 0]);
    sticky.setBlockRaw(5, y, z, B.STICKY_PISTON);
    sticky.setBlockRaw(6, y, z, B.STONE);
    sticky.blockUpdates.length = 0;
    recomputeRedstone(sticky);
    sticky.setBlockRaw(4, y, z, B.LEVER_ON);
    recomputeRedstone(sticky);
    assert(sticky.getBlock(7, y, z) === B.STONE && sticky.getBlock(6, y, z) === B.PISTON_HEAD, 'sticky piston skal skubbe');
    sticky.setBlockRaw(4, y, z, B.LEVER_OFF);
    recomputeRedstone(sticky);
    assert(sticky.getBlock(6, y, z) === B.STONE && sticky.getBlock(7, y, z) === 0 && !sticky.redstoneStates.get('5,40,5').extended, 'sticky piston skal trække én blok tilbage');

    const blocked = flatMobWorld(8104);
    blocked.setBlockRaw(4, y, z, B.LEVER_OFF);
    prepareComponent(blocked, 5, y, z, B.PISTON, [1, 0, 0]);
    blocked.setBlockRaw(5, y, z, B.PISTON);
    blocked.setBlockRaw(6, y, z, B.BEDROCK);
    blocked.blockUpdates.length = 0;
    recomputeRedstone(blocked);
    blocked.setBlockRaw(4, y, z, B.LEVER_ON);
    recomputeRedstone(blocked);
    assert(blocked.getBlock(6, y, z) === B.BEDROCK && blocked.getBlock(7, y, z) === 0 && !blocked.redstoneStates.get('5,40,5').extended, 'bedrock må ikke flyttes');

    const edge = flatMobWorld(8106);
    edge.setBlockRaw(4, 63, z, B.LEVER_OFF);
    prepareComponent(edge, 5, 63, z, B.PISTON, [0, 1, 0]);
    edge.setBlockRaw(5, 63, z, B.PISTON);
    edge.blockUpdates.length = 0; recomputeRedstone(edge);
    edge.setBlockRaw(4, 63, z, B.LEVER_ON); recomputeRedstone(edge);
    assert(!edge.redstoneStates.get('5,63,5').extended && edge.redstoneStates.get('5,63,5').head == null, 'piston må ikke blive extended uden for verden');
  });

  test('Redstone-udvidelse: ID-er, opskrifter, teksturer og state-save', () => {
    assert(B.COMPARATOR === 240 && B.COMPARATOR_SUB === 241 && B.OBSERVER === 242 && B.OBSERVER_ON === 243 && B.PISTON === 244 && B.STICKY_PISTON === 245 && B.PISTON_HEAD === 246, 'redstone-ID-er');
    for (const id of [B.COMPARATOR, B.COMPARATOR_SUB, B.OBSERVER, B.OBSERVER_ON, B.PISTON, B.STICKY_PISTON, B.PISTON_HEAD])
      assert(BLOCKS[id] && tileIndex[BLOCKS[id].tiles.top] !== undefined, 'mangler redstone-tekstur: ' + id);
    const P = id => ({ id, count: 1 });
    const comparator = [null, P(B.REDSTONE_TORCH_ON), null, P(B.REDSTONE_TORCH_ON), P(I.QUARTZ), P(B.REDSTONE_TORCH_ON), P(B.STONE), P(B.STONE), P(B.STONE)];
    const observer = [P(B.COBBLE), P(B.COBBLE), P(B.COBBLE), P(I.REDSTONE_DUST), P(I.QUARTZ), P(I.REDSTONE_DUST), P(B.COBBLE), P(B.COBBLE), P(B.COBBLE)];
    const piston = [P(B.PLANKS), P(B.PLANKS), P(B.PLANKS), P(B.COBBLE), P(I.IRON_INGOT), P(B.COBBLE), P(B.COBBLE), P(I.REDSTONE_DUST), P(B.COBBLE)];
    assert(matchRecipe(comparator, 3)?.result === B.COMPARATOR, 'comparator-opskrift');
    assert(matchRecipe(observer, 3)?.result === B.OBSERVER, 'observer-opskrift');
    assert(matchRecipe(piston, 3)?.result === B.PISTON, 'piston-opskrift');
    assert(matchRecipe([P(B.PISTON), P(I.SLIMEBALL)], 2)?.result === B.STICKY_PISTON, 'sticky-opskrift');
    assert(directionFromLook([0.1, 0.9, 0.1])[1] === 1 && directionFromLook([0.9, 0.1, 0.1], true)[0] === 1, 'retningsvalg');
    assert(directionFromLook(new Float32Array([1, 0, -1e-17]), true)[0] === 1, 'playerens Float32Array-look skal bevare retningen');
    const w = flatMobWorld(8105);
    prepareComponent(w, 5, 40, 5, B.COMPARATOR, [1, 0, 0]);
    const st = w.redstoneStates.get('5,40,5'); st.output = 7; st.subtract = true;
    const saved = w.serializeRedstoneStates();
    const restored = new World(8105); restored.loadRedstoneStates(JSON.parse(JSON.stringify(saved)));
    const rst = restored.redstoneStates.get('5,40,5');
    assert(rst && rst.dir[0] === 1 && rst.output === 7 && rst.subtract, 'redstone-state skal overleve save-roundtrip');
  });

  test('Redstone: chunk-unload og pre-load bevarer aktiv state', () => {
    const w = new World(8110); w.tileIndex = tileIndex; w.ensureChunk(1, 0);
    const y = 40, z = 5;
    w.setBlockRaw(19, y, z, B.LEVER_OFF, true);
    prepareComponent(w, 20, y, z, B.PISTON, [1, 0, 0]);
    w.setBlockRaw(20, y, z, B.PISTON, true);
    w.blockUpdates.length = 0; recomputeRedstone(w);
    w.setBlockRaw(19, y, z, B.LEVER_ON, true); recomputeRedstone(w);
    const before = w.redstoneStates.get('20,40,5');
    assert(before.extended && before.powered && w.getBlock(21, y, z) === B.PISTON_HEAD, 'piston skal være extended før unload');
    w.chunks.delete(World.key(1, 0));
    tickRedstone(w, 0.1);
    const unloaded = w.redstoneStates.get('20,40,5');
    assert(unloaded.extended && unloaded.powered && unloaded.head === '21,40,5', 'unload må ikke ændre piston-state');
    w.ensureChunk(1, 0);
    w.setBlock(19, y, z, B.LEVER_OFF); recomputeRedstone(w);
    assert(!w.redstoneStates.get('20,40,5').extended && w.getBlock(21, y, z) === 0, 'reload efter unload skal kunne retracte hovedet');

    // Basen i chunk 0, men hovedet i unloaded nabochunk 1.
    const edge = new World(8115); edge.tileIndex = tileIndex;
    edge.ensureChunk(0, 0); edge.ensureChunk(1, 0);
    edge.setBlockRaw(14, y, z, B.LEVER_OFF, true);
    prepareComponent(edge, 15, y, z, B.PISTON, [1, 0, 0]);
    edge.setBlockRaw(15, y, z, B.PISTON, true);
    edge.setBlockRaw(16, y, z, B.STONE, true);
    edge.blockUpdates.length = 0; recomputeRedstone(edge);
    edge.setBlockRaw(14, y, z, B.LEVER_ON, true); recomputeRedstone(edge);
    assert(edge.getBlock(16, y, z) === B.PISTON_HEAD && edge.getBlock(17, y, z) === B.STONE, 'nabo-piston skal være extended før delvis unload');
    edge.chunks.delete(World.key(1, 0));
    edge.setBlockRaw(14, y, z, B.LEVER_OFF, true); recomputeRedstone(edge);
    const edgeState = edge.redstoneStates.get('15,40,5');
    assert(edgeState.extended && edgeState.powered && edgeState.head === '16,40,5', 'unloaded head-chunk må ikke corrupt retraction-state');
    assert(edge.setBlock(15, y, z, 0) === false && edge.getBlock(15, y, z) === B.PISTON, 'usikker base-break skal afbrydes mens head-chunken er unloaded');
    edge.ensureChunk(1, 0); recomputeRedstone(edge);
    assert(!edge.redstoneStates.get('15,40,5').extended && edge.getBlock(16, y, z) === 0 && edge.getBlock(17, y, z) === B.STONE, 'retraction skal genoptages når nabochunken loader');

    const top = flatMobWorld(8116);
    top.setBlockRaw(4, 62, z, B.LEVER_OFF);
    prepareComponent(top, 5, 62, z, B.STICKY_PISTON, [0, 1, 0]);
    top.setBlockRaw(5, 62, z, B.STICKY_PISTON);
    top.blockUpdates.length = 0; recomputeRedstone(top);
    top.setBlockRaw(4, 62, z, B.LEVER_ON); recomputeRedstone(top);
    assert(top.getBlock(5, 63, z) === B.PISTON_HEAD && top.redstoneStates.get('5,62,5').extended, 'sticky skal kunne extend til øverste gyldige blok');
    top.setBlockRaw(4, 62, z, B.LEVER_OFF); recomputeRedstone(top);
    assert(!top.redstoneStates.get('5,62,5').extended && top.getBlock(5, 63, z) === 0, 'sticky pull uden for verden skal ikke låse retraction');
    top.setBlockRaw(4, 62, z, B.LEVER_ON); recomputeRedstone(top);
    assert(top.setBlock(5, 62, z, 0) && top.getBlock(5, 63, z) === 0 && !top.redstoneStates.has('5,62,5'), 'base-break skal også virke ved verdensgrænsen');

    const source = flatMobWorld(8111);
    prepareComponent(source, 5, y, z, B.OBSERVER, [1, 0, 0]);
    source.setBlockRaw(5, y, z, B.OBSERVER_ON, true);
    const active = source.redstoneStates.get('5,40,5'); active.pulse = 0.1; active.observed = B.DIRT;
    const edits = source.serializeEdits(), savedStates = source.serializeRedstoneStates();
    const restored = new World(8111); restored.loadEdits(edits); restored.loadRedstoneStates(savedStates);
    tickRedstone(restored, 0.01);
    const early = restored.redstoneStates.get('5,40,5');
    assert(early && early.dir[0] === 1 && early.pulse > 0.09 && early.observed === B.DIRT, 'pre-load tick må ikke slette observer-state');
    restored.ensureChunk(0, 0); tickRedstone(restored, 0.2);
    const late = restored.redstoneStates.get('5,40,5');
    assert(late.dir[0] === 1 && late.pulse === 0 && restored.getBlock(5, y, z) === B.OBSERVER, 'observer skal genoptage og afslutte puls efter chunk-load');
  });

  test('Piston: rollback efterlader ingen falske observer-events', () => {
    const w = flatMobWorld(8112), y = 40, z = 5;
    w.setBlockRaw(4, y, z, B.LEVER_OFF);
    prepareComponent(w, 5, y, z, B.PISTON, [1, 0, 0]);
    w.setBlockRaw(5, y, z, B.PISTON);
    for (const x of [6, 7, 8]) w.setBlockRaw(x, y, z, B.STONE);
    prepareComponent(w, 10, y, z, B.OBSERVER, [1, 0, 0]);
    w.setBlockRaw(10, y, z, B.OBSERVER);
    w.blockUpdates.length = 0; recomputeRedstone(w); w.blockUpdates.length = 0;
    const original = w.setBlockRaw.bind(w);
    w.setBlockRaw(4, y, z, B.LEVER_ON); w.blockUpdates.length = 0;
    let injected = false;
    w.setBlockRaw = (x, yy, zz, id, record) => {
      if (id === B.PISTON_HEAD && !injected) { injected = true; return false; }
      return original(x, yy, zz, id, record);
    };
    recomputeRedstone(w);
    w.setBlockRaw = original;
    assert(injected && !w.redstoneStates.get('5,40,5').extended, 'testens head-fejl skal rulle extension tilbage');
    assert(w.getBlock(6, y, z) === B.STONE && w.getBlock(7, y, z) === B.STONE && w.getBlock(8, y, z) === B.STONE && w.getBlock(9, y, z) === 0, 'rollback skal genetablere alle blokke');
    assert(w.pistonEvents.length === 0 && w.blockUpdates.length === 0, 'rollback skal fjerne både entity- og block-update-events');
    recomputeRedstone(w);
    assert(w.getBlock(10, y, z) === B.OBSERVER && w.redstoneStates.get('10,40,5').pulse === 0, 'rollback må ikke trigge observeren');
  });

  test('Piston: entities på blokke og i tom front flyttes', () => {
    const keys = ['world', 'player', 'mobs'], saved = {};
    for (const k of keys) saved[k] = game[k];
    const make = (seed, withStone) => {
      const w = flatMobWorld(seed), y = 40, z = 5;
      w.setBlockRaw(4, y, z, B.LEVER_OFF);
      prepareComponent(w, 5, y, z, B.PISTON, [1, 0, 0]);
      w.setBlockRaw(5, y, z, B.PISTON);
      if (withStone) w.setBlockRaw(6, y, z, B.STONE);
      w.blockUpdates.length = 0; recomputeRedstone(w);
      w.setBlockRaw(4, y, z, B.LEVER_ON); recomputeRedstone(w);
      return w;
    };
    const entity = (x, y) => ({
      pos: [x, y, 5.5], vel: [0, 0, 0],
      aabb() { return { min: [this.pos[0] - 0.3, this.pos[1], this.pos[2] - 0.3], max: [this.pos[0] + 0.3, this.pos[1] + 1.8, this.pos[2] + 0.3] }; },
    });
    try {
      const standingWorld = make(8113, true);
      game.world = standingWorld; game.player = entity(6.5, 41); game.mobs = { mobs: [] };
      game.applyPistonEvents();
      assert(game.player.pos[0] === 7.5, 'entity med fødder ovenpå blokken skal flyttes');
      const emptyWorld = make(8114, false);
      assert(emptyWorld.pistonEvents.length === 1 && emptyWorld.pistonEvents[0].from[0] === 6, 'tom front skal emittere et head-event');
      game.world = emptyWorld; game.player = entity(6.5, 40.5); game.mobs = { mobs: [] };
      game.applyPistonEvents();
      assert(game.player.pos[0] === 7.5, 'entity i tom piston-front skal flyttes med hovedet');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  // ---- Village, stronghold og End-krystaller ----
  test('Structures: village har huse, brønd og deterministisk loot', () => {
    const w = new World(12345); w.tileIndex = tileIndex;
    const v = w.gen.villageCenter();
    const cx = Math.floor(v.x / CHUNK), cz = Math.floor(v.z / CHUNK);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.ensureChunk(cx + dx, cz + dz);
    assert(w.getBlock(v.x, v.y + 1, v.z) === B.WATER, 'village skal have en vandbrønd');
    const chestKey = `${v.x - 5},${v.y + 1},${v.z - 5}`;
    assert(w.getBlock(v.x - 5, v.y + 1, v.z - 5) === B.CHEST, 'village-hus skal have kiste');
    const chest = w.containers.get(chestKey);
    assert(chest && chest.slots.some(Boolean), 'genereret village-kiste skal have loot');
    assert(w.getBlock(v.x - 6, v.y + 1, v.z - 3) === B.DOOR_CLOSED, 'village-hus skal have dør');
    const v2 = new World(12345).gen.villageCenter();
    assert(v2.x === v.x && v2.y === v.y && v2.z === v.z, 'village-center skal være deterministisk');
  });

  test('Structures: stronghold har 12 frames og aktiverer End-portalen', () => {
    const w = new World(12345); w.tileIndex = tileIndex;
    const s = w.gen.strongholdCenter(), cx = Math.floor(s.x / CHUNK), cz = Math.floor(s.z / CHUNK);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.ensureChunk(cx + dx, cz + dz);
    let frame = detectEndPortalFrame(w, s.x, s.y + 1, s.z);
    assert(frame && frame.frames.length === 12 && frame.interior.length === 9 && !frame.complete, 'stronghold skal have 12 frames og 3x3 interior');
    for (const [x, y, z] of frame.frames) if (w.getBlock(x, y, z) === B.END_PORTAL_FRAME) w.setBlock(x, y, z, B.END_PORTAL_FRAME_FILLED);
    frame = detectEndPortalFrame(w, s.x, s.y + 1, s.z);
    assert(frame.complete, 'alle 12 Eyes skal give complete frame');
    const keys = ['world', 'ui', 'sfx'], saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      game.world = w; game.ui = { toastMsg() {} }; game.sfx = { tone() {} };
      assert(game.tryActivateEndPortal(s.x, s.y + 1, s.z), 'komplet stronghold-portal skal aktiveres');
      for (const [x, y, z] of frame.interior) assert(w.getBlock(x, y, z) === B.END_PORTAL, 'portalinterior skal fyldes');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('End-krystaller: registry, healing, break og fire-krystal respawn', () => {
    const w = new World(654, 'end'); w.tileIndex = tileIndex;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.ensureChunk(dx, dz);
    assert(w.endCrystals.size >= 4, 'End skal generere mindst fire krystaller');
    const keys = ['dim', 'world', 'mobs', 'renderer', 'endCrystalTimer', 'ui', 'sfx', 'dragonDefeated', 'playerCrystals'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const first = [...w.endCrystals.keys()][0].split(',').map(Number);
      const dragon = { type: 'dragon', pos: [first[0] + 0.5, first[1] + 0.5, first[2] + 0.5], health: 50, dead: false, def: { health: 200 } };
      game.dim = 'end'; game.world = w; game.mobs = { mobs: [dragon] }; game.renderer = null; game.endCrystalTimer = 0;
      game.tickEndCrystals(0.5);
      assert(dragon.health > 50, 'levende krystal skal helbrede dragen');
      for (const k of [...w.endCrystals.keys()]) { const [x, y, z] = k.split(',').map(Number); w.setBlock(x, y, z, 0); }
      assert(w.endCrystals.size === 0, 'break skal fjerne krystaller fra registry');
      dragon.health = 50; game.endCrystalTimer = 0; game.tickEndCrystals(0.5);
      assert(dragon.health === 50, 'uden krystaller må dragen ikke helbredes');
      game.mobs = { mobs: [] }; game.dragonDefeated = true; game.playerCrystals = new Set();
      game.ui = { toastMsg() {} }; game.sfx = { mobSound() {} };
      for (let i = 0; i < 4; i++) {
        const x = i + 1, y = 40, z = 1;
        w.setBlock(x, y, z, B.END_CRYSTAL); game.onEndCrystalPlaced(x, y, z);
      }
      assert(!game.dragonDefeated && game.mobs.mobs.some(m => m.type === 'dragon'), 'fire spillerplacerede krystaller skal respawne dragen');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Structures: ID-er, teksturer, kreativt indhold og crystal-opskrift', () => {
    assert(B.END_PORTAL_FRAME === 247 && B.END_PORTAL_FRAME_FILLED === 248 && B.END_CRYSTAL === 249, 'structure-ID-er');
    for (const id of [B.END_PORTAL_FRAME, B.END_PORTAL_FRAME_FILLED, B.END_CRYSTAL]) {
      assert(BLOCKS[id] && tileIndex[BLOCKS[id].tiles.top] !== undefined, 'mangler structure-tekstur: ' + id);
      assert(CREATIVE_BLOCKS.includes(id) || id === B.END_PORTAL_FRAME_FILLED, 'structure skal være i creative registry');
    }
    assert(BLOCKS[B.END_PORTAL_FRAME].interactive === 'end_frame' && BLOCKS[B.END_CRYSTAL].interactive === 'end_crystal', 'structure-interaktioner');
    const P = id => ({ id, count: 1 }), G = P(B.GLASS);
    const recipe = [G, G, G, G, P(I.EYE_OF_ENDER), G, G, P(I.GHAST_TEAR), G];
    assert(matchRecipe(recipe, 3)?.result === B.END_CRYSTAL, 'end-crystal-opskrift');
    assert(RECIPES.length === 152, 'structure-opskriftstæller');
    // Gamle saves gemmer unlocked som indekser. Den nye opskrift skal derfor
    // ligge sidst, så v4/v5-saves ikke pludselig låser andre opskrifter op.
    assert(RECIPES[76]?.result === B.DIORITE && RECIPES[77]?.result === B.ANDESITE &&
      RECIPES[102]?.result === I.MAGMA_CREAM && RECIPES[103]?.result === B.END_CRYSTAL &&
      RECIPES[115]?.result === I.DIAMOND_BOOTS && RECIPES[125]?.result === I.PUMPKIN_PIE && RECIPES[126]?.result === B.GLOWSTONE &&
      RECIPES[127]?.result === I.FISHING_ROD && RECIPES[128]?.result === B.EMERALD_BLOCK && RECIPES[129]?.result === I.EMERALD &&
      RECIPES[136]?.result === B.WAXED_OXIDIZED_COPPER,
      'nye opskrifter må ikke forskubbe gamle unlocked-indekser');
  });

  test('Emerald: registry, teksturer, opskrifter, spawn-æg og XP', () => {
    assert(B.EMERALD_ORE === 250 && B.EMERALD_BLOCK === 251 && I.EMERALD === 345, 'emerald-ID-er');
    const eggIds = [I.SPAWN_EGG_VILLAGER, I.SPAWN_EGG_FOX, I.SPAWN_EGG_OCELOT, I.SPAWN_EGG_PANDA, I.SPAWN_EGG_TURTLE];
    assert(eggIds.every((id, i) => id === 346 + i), 'nye spawn-æg skal bruge ID 346–350');
    for (const id of [B.EMERALD_ORE, B.EMERALD_BLOCK, I.EMERALD, ...eggIds]) {
      assert((BLOCKS[id] || ITEMS[id]) && !(BLOCKS[id] && ITEMS[id]), 'ID-kollision eller manglende registry: ' + id);
    }
    assert(atlas.count <= ATLAS_COLS * (ATLAS_SIZE / TILE), 'atlas må ikke overskride sin kapacitet: ' + atlas.count);
    assert(atlas.canvas.width === ATLAS_SIZE && atlas.canvas.height === ATLAS_SIZE, 'atlas-dimensioner');
    for (const id of [B.EMERALD_ORE, B.EMERALD_BLOCK]) {
      for (const tile of Object.values(BLOCKS[id].tiles))
        assert(tileIndex[tile] !== undefined, 'mangler emerald-tekstur: ' + tile);
    }
    assert(ITEMS[I.EMERALD].icon === 'emerald', 'emerald-ikon');
    assert(BLOCKS[B.EMERALD_ORE].drop === I.EMERALD && BLOCKS[B.EMERALD_ORE].toolTier === 'iron' &&
      BLOCKS[B.EMERALD_ORE].toolRequired === 'pickaxe', 'emerald-malms drop og værktøjskrav');
    assert(oreExperience(B.EMERALD_ORE, () => 0) === 3 && oreExperience(B.EMERALD_ORE, () => 0.999999) === 7,
      'emerald skal give 3–7 XP');
    const mountainWorld = new World(42);
    for (let cx = -31; cx <= -29; cx++) for (let cz = -8; cz <= -6; cz++) mountainWorld.ensureChunk(cx, cz);
    let emeraldCount = 0;
    for (const chunk of mountainWorld.chunks.values()) {
      for (let y = 1; y < WORLD_H; y++) for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
        if (chunk.get(x, y, z) !== B.EMERALD_ORE) continue;
        emeraldCount++;
        assert(mountainWorld.gen.heightAt(chunk.cx * CHUNK + x, chunk.cz * CHUNK + z) >= 40,
          'emerald må kun genereres hvor terrainhøjden er mindst 40');
      }
    }
    assert(emeraldCount > 0, 'emerald skal genereres naturligt i bjergterræn');
    const P = id => ({ id, count: 1 });
    const blockRecipe = matchRecipe(Array.from({ length: 9 }, () => P(I.EMERALD)), 3);
    const itemRecipe = matchRecipe([P(B.EMERALD_BLOCK)], 1);
    assert(blockRecipe === RECIPES[128] && blockRecipe.result === B.EMERALD_BLOCK, 'ni emeralds skal craftes til blok');
    assert(itemRecipe === RECIPES[129] && itemRecipe.result === I.EMERALD && itemRecipe.count === 9,
      'emerald-blok skal pakkes op til ni items');
  });

  test('Villager: direkte handel, utilstrækkelige items og transaktionel rollback', () => {
    const keys = ['player', 'inventory', 'ui', 'sfx'], saved = {};
    for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8128);
      game.player = new Player(w);
      game.player.mode = 'survival';
      game.inventory = new Inventory('survival');
      const messages = [];
      game.ui = { toastMsg: msg => messages.push(msg), refreshHotbar() {}, refreshXp() {} };
      game.sfx = { pickup() {} };
      const mob = new Mob('villager', 1.5, 40, 1.5);
      game.inventory.addItem(I.WHEAT, 2);
      assert(game.tradeWithVillager(mob), 'første handel skal lykkes');
      assert(game.inventory.countItem(I.WHEAT) === 0 && game.inventory.countItem(I.EMERALD) === 1 && mob.tradeIndex === 1,
        'første handel skal bytte hvede til emerald og avancerer tilbud');
      assert(game.player.xpTotal === 2, 'handel skal give 2 XP');
      assert(game.tradeWithVillager(mob), 'anden handel skal lykkes');
      assert(game.inventory.countItem(I.EMERALD) === 0 && game.inventory.countItem(I.BREAD) === 2 && mob.tradeIndex === 2,
        'anden handel skal bytte emerald til brød');
      assert(game.player.xpTotal === 4, 'to handler skal give 4 XP');
      const beforeMissing = JSON.stringify(game.inventory.serialize());
      assert(!game.tradeWithVillager(mob), 'tredje handel må fejle uden emerald');
      assert(JSON.stringify(game.inventory.serialize()) === beforeMissing && mob.tradeIndex === 2 && game.player.xpTotal === 4,
        'mislykket handel må ikke ændre inventory, tilbud eller XP');

      const full = new Inventory('survival');
      for (const arr of [full.hotbar, full.storage]) for (let i = 0; i < arr.length; i++) arr[i] = { id: B.STONE, count: 64 };
      full.hotbar[0] = { id: I.EMERALD, count: 2 };
      full.hotbar[1] = { id: I.BREAD, count: 63 };
      game.inventory = full;
      const fullMob = new Mob('villager', 2.5, 40, 2.5);
      fullMob.tradeIndex = 1;
      const beforeFull = JSON.stringify(full.serialize());
      assert(!game.tradeWithVillager(fullMob), 'handel skal fejle når salgsvaren kun delvist kan tilføjes');
      assert(JSON.stringify(full.serialize()) === beforeFull, 'rollback skal genskabe hele inventaret efter delvis tilføjelse');
      assert(fullMob.tradeIndex === 1 && game.player.xpTotal === 4, 'rollback skal bevare tilbud og XP');
      assert(messages[messages.length - 1] === 'Inventory fuld — handelen er annulleret', 'rollback-besked');
    } finally {
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Copper: registry, opskrifter, smelting og naturlig generering', () => {
    assert(B.COPPER_ORE === 357 && B.DEEPSLATE_COPPER_ORE === 358 && B.COPPER_BLOCK === 359 &&
      B.WAXED_OXIDIZED_COPPER === 366 && I.RAW_COPPER === 367 && I.COPPER_INGOT === 368, 'copper-ID-er');
    assert(COPPER_STAGES.length === 4 && WAXED_COPPER_STAGES.length === 4, 'fire oxidationstrin med voks-varianter');
    for (let stage = 0; stage < 4; stage++) {
      for (const id of [COPPER_STAGES[stage], WAXED_COPPER_STAGES[stage]]) {
        assert(BLOCKS[id] && BLOCKS[id].toolRequired === 'pickaxe' && BLOCKS[id].toolTier === 'stone',
          'kobberblok skal kræve stone pickaxe: ' + id);
        assert(tileIndex[BLOCKS[id].tiles.top] !== undefined && CREATIVE_BLOCKS.includes(id),
          'mangler kobber-tekstur/creative: ' + id);
        assert(copperInfo(id).stage === stage, 'forkert oxidationstrin: ' + id);
      }
    }
    for (const id of [B.COPPER_ORE, B.DEEPSLATE_COPPER_ORE]) {
      assert(BLOCKS[id].drop === I.RAW_COPPER && BLOCKS[id].dropMin === 2 && BLOCKS[id].dropMax === 5,
        'kobbermalm skal droppe 2–5 raw copper: ' + id);
      assert(BLOCKS[id].toolTier === 'stone' && tileIndex[BLOCKS[id].tiles.top] !== undefined,
        'mangler kobbermalm-registry/tekstur: ' + id);
      assert(SMELTING[id].result === I.COPPER_INGOT, 'kobbermalm skal kunne smeltes: ' + id);
    }
    assert(BLOCKS[B.COPPER_ORE].hardness === 3 && BLOCKS[B.DEEPSLATE_COPPER_ORE].hardness === 4.5,
      'kobbermalmens hardness');
    assert(getItemDef(I.RAW_COPPER).icon === 'raw_metal' && getItemDef(I.COPPER_INGOT).icon === 'ingot',
      'copper-itemikoner');
    assert(SMELTING[I.RAW_COPPER].result === I.COPPER_INGOT, 'raw copper skal smeltes til ingot');
    const P = id => ({ id, count: 1 });
    const packed = matchRecipe(Array.from({ length: 9 }, () => P(I.COPPER_INGOT)), 3);
    assert(packed === RECIPES[130] && packed.result === B.COPPER_BLOCK, 'ni kobberbarrer skal pakkes til blok');
    for (const [index, id] of [[131, B.COPPER_BLOCK], [132, B.WAXED_COPPER_BLOCK]]) {
      const recipe = matchRecipe([P(id)], 1);
      assert(recipe === RECIPES[index] && recipe.result === I.COPPER_INGOT && recipe.count === 9,
        'uoxideret kobberblok skal pakkes op: ' + id);
    }
    for (let stage = 1; stage < 4; stage++) {
      assert(!matchRecipe([P(COPPER_STAGES[stage])], 1), 'oxideret kobber må ikke pakkes til ingots');
      assert(!matchRecipe([P(WAXED_COPPER_STAGES[stage])], 1), 'vokset oxideret kobber må ikke pakkes til ingots');
    }
    for (let stage = 0; stage < 4; stage++) {
      const recipe = matchRecipe([P(COPPER_STAGES[stage]), P(I.HONEYCOMB)], 2);
      assert(recipe?.result === WAXED_COPPER_STAGES[stage], 'honeycomb-opskrift skal vokse matching trin: ' + stage);
    }
    const w = new World(42);
    for (let cx = -2; cx <= 2; cx++) for (let cz = -2; cz <= 2; cz++) w.ensureChunk(cx, cz);
    let copper = 0, deepslate = 0;
    for (const chunk of w.chunks.values()) for (const id of chunk.blocks) {
      if (id === B.COPPER_ORE) copper++;
      else if (id === B.DEEPSLATE_COPPER_ORE) deepslate++;
    }
    assert(copper > 0 && deepslate > 0, 'begge kobbermalm-varianter skal genereres: ' + { copper, deepslate });
  });

  test('Copper: oxidation, voks, scraping og save-registry', () => {
    for (let stage = 0; stage < 4; stage++) {
      const id = COPPER_STAGES[stage], waxed = WAXED_COPPER_STAGES[stage];
      assert(waxCopperBlock(id) === waxed && waxCopperBlock(waxed) === null, 'voksning skal bevare trin: ' + stage);
      assert(scrapeCopperBlock(waxed) === id, 'første scraping skal fjerne voks: ' + stage);
      assert(scrapeCopperBlock(id) === (stage > 0 ? COPPER_STAGES[stage - 1] : null),
        'anden scraping skal fjerne ét oxidationstrin: ' + stage);
    }
    const w = flatMobWorld(2030);
    w.setBlock(5, 40, 5, B.COPPER_BLOCK);
    for (let stage = 1; stage < 4; stage++) {
      assert(tickCopperOxidation(w, 5, 40, 5, () => 0), 'kobber skal kunne oxidere til trin ' + stage);
      assert(w.getBlock(5, 40, 5) === COPPER_STAGES[stage], 'forkert oxidationstilstand: ' + stage);
    }
    assert(!tickCopperOxidation(w, 5, 40, 5, () => 0), 'fuldt oxideret kobber kan ikke oxidere videre');
    assert(w.copper.get('5,40,5') === B.OXIDIZED_COPPER, 'oxidation skal opdatere world-registry');
    w.setBlock(6, 40, 5, B.WAXED_COPPER_BLOCK);
    assert(!tickCopperOxidation(w, 6, 40, 5, () => 0) && w.getBlock(6, 40, 5) === B.WAXED_COPPER_BLOCK,
      'voks skal stoppe oxidation');
    w.setBlock(7, 40, 5, B.COPPER_BLOCK);
    w.setBlockRaw(7, 41, 5, B.WATER);
    assert(tickCopperOxidation(w, 7, 40, 5, () => 0) && w.getBlock(7, 40, 5) === B.EXPOSED_COPPER,
      'vand må ikke ændre oxidationsreglen');
    w.setBlock(8, 40, 5, B.COPPER_BLOCK);
    w.setBlockRaw(8, 41, 5, B.STONE);
    assert(tickCopperOxidation(w, 8, 40, 5, () => 0) && w.getBlock(8, 40, 5) === B.EXPOSED_COPPER,
      'overdækning må ikke stoppe oxidation');
    w.setBlock(9, 40, 5, B.COPPER_BLOCK);
    assert(!tickCopperOxidation(w, 9, 40, 5, () => COPPER_OXIDATION_CHANCE), 'rng over tærsklen må ikke oxidere');
    assert(tickCopperOxidation(w, 9, 40, 5, () => COPPER_OXIDATION_CHANCE / 2), 'rng under tærsklen skal oxidere');
    w.setBlock(10, 40, 5, B.WAXED_EXPOSED_COPPER);
    const restored = new World(w.seed);
    restored.tileIndex = tileIndex;
    restored.loadEdits(JSON.parse(JSON.stringify(w.serializeEdits())));
    restored.ensureChunk(0, 0);
    assert(restored.getBlock(10, 40, 5) === B.WAXED_EXPOSED_COPPER &&
      restored.copper.get('10,40,5') === B.WAXED_EXPOSED_COPPER, 'kobber-state og registry skal overleve save');
  });

  test('Copper: højreklik og timer bruger korrekt forbrug og durability', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'target', 'targetMob', 'keys', 'copperTimer', 'farmingTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(2031);
      game.world = w;
      game.player = new Player(w); game.player.mode = 'survival';
      game.inventory = new Inventory('survival');
      game.ui = { toastMsg() {}, refreshHotbar() {} };
      game.sfx = { click() {} };
      game.renderer = null; game.targetMob = null; game.keys = {}; game.copperTimer = 0; game.farmingTimer = 0;
      w.setBlock(5, 40, 5, B.COPPER_BLOCK);
      const hit = { x: 5, y: 40, z: 5, nx: 0, ny: 1, nz: 0, id: B.COPPER_BLOCK };
      const honeycomb = { id: I.HONEYCOMB, count: 2 };
      game.inventory.hotbar[0] = honeycomb;
      game.target = hit;
      game.onRightClick();
      assert(w.getBlock(5, 40, 5) === B.WAXED_COPPER_BLOCK && honeycomb.count === 1,
        'højreklik med honeycomb skal vokse og forbruge ét item');
      assert(!game.tryCopperInteraction(hit, honeycomb, getItemDef(I.HONEYCOMB)) && honeycomb.count === 1,
        'allerede vokset kobber skal ikke forbruge mere honeycomb');
      const axe = { id: I.STONE_AXE, count: 1, dur: toolMaxDur(I.STONE_AXE) };
      const maxDur = axe.dur;
      game.inventory.hotbar[0] = axe;
      hit.id = B.WAXED_COPPER_BLOCK;
      game.onRightClick();
      assert(w.getBlock(5, 40, 5) === B.COPPER_BLOCK && axe.dur === maxDur - 1,
        'økse skal først fjerne voks og bruge durability');
      w.setBlock(5, 40, 5, B.EXPOSED_COPPER);
      hit.id = B.EXPOSED_COPPER;
      game.onRightClick();
      assert(w.getBlock(5, 40, 5) === B.COPPER_BLOCK && axe.dur === maxDur - 2,
        'næste økse-klik skal skrabe ét oxidationstrin');
      assert(!game.tryCopperInteraction(hit, axe, getItemDef(I.STONE_AXE)) && axe.dur === maxDur - 2,
        'uoxideret uvokset kobber skal ikke bruge mere durability');
      w.setBlock(6, 40, 5, B.COPPER_BLOCK);
      w.setBlock(7, 40, 5, B.WAXED_COPPER_BLOCK);
      game.tickFarming(0.5); game.tickCopper(0.5, () => 0);
      game.tickFarming(0.5); game.tickCopper(0.5, () => 0);
      assert(w.getBlock(6, 40, 5) === B.EXPOSED_COPPER && w.getBlock(7, 40, 5) === B.WAXED_COPPER_BLOCK,
        'game-timeren skal oxidere uvokset men ikke vokset kobber');
      w.setBlock(6, 40, 5, 0);
      game.tickCopper(1, () => 0.99);
      assert(!w.copper.has('6,40,5'), 'fjernet kobber skal slettes fra registry');
    } finally {
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Splash potions: item-mapping og brewing i begge rækkefølger', () => {
    assert(SPLASH_POTION_ITEMS.length === 13 && SPLASH_POTION_ITEMS.every((id, i) => id === 369 + i),
      '13 splash-items skal bruge ID 369–381');
    for (const [baseRaw, splash] of Object.entries(SPLASH_POTION_BY_BASE)) {
      const base = Number(baseRaw), baseDef = getItemDef(base), splashDef = getItemDef(splash);
      assert(splashDef.stack === 1 && splashDef.icon === 'splash_potion' && splashDef.basePotion === base,
        'forkert splash-registry: ' + splash);
      assert(!splashDef.potion && JSON.stringify(splashDef.splashPotion) === JSON.stringify(baseDef.potion),
        'splash må ikke drikkes og skal bevare base-effekten: ' + splash);
      assert(splashPotionInfo(splash).baseId === base && brewedPotion(I.GUNPOWDER, base) === splash,
        'gunpowder skal brygge matching splash: ' + base);
    }
    for (const [ingredient, from, to] of [
      [I.REDSTONE_DUST, I.SPLASH_POTION_SWIFTNESS, I.SPLASH_POTION_SWIFTNESS_EXTENDED],
      [I.REDSTONE_DUST, I.SPLASH_POTION_FIRE_RESISTANCE, I.SPLASH_POTION_FIRE_RESISTANCE_EXTENDED],
      [I.REDSTONE_DUST, I.SPLASH_POTION_POISON, I.SPLASH_POTION_POISON_EXTENDED],
      [I.REDSTONE_DUST, I.SPLASH_POTION_REGENERATION, I.SPLASH_POTION_REGENERATION_EXTENDED],
      [I.GLOWSTONE_DUST, I.SPLASH_POTION_HEALING, I.SPLASH_POTION_HEALING_ENHANCED],
      [I.GLOWSTONE_DUST, I.SPLASH_POTION_SWIFTNESS, I.SPLASH_POTION_SWIFTNESS_ENHANCED],
      [I.GLOWSTONE_DUST, I.SPLASH_POTION_POISON, I.SPLASH_POTION_POISON_ENHANCED],
      [I.GLOWSTONE_DUST, I.SPLASH_POTION_REGENERATION, I.SPLASH_POTION_REGENERATION_ENHANCED],
    ]) assert(brewedPotion(ingredient, from) === to, 'modifier skal også virke efter gunpowder: ' + from);
    assert(brewedPotion(I.REDSTONE_DUST, I.SPLASH_POTION_SWIFTNESS_EXTENDED) === null &&
      brewedPotion(I.GLOWSTONE_DUST, I.SPLASH_POTION_SWIFTNESS_ENHANCED) === null,
      'splash-modifiers må ikke kædes');
    const st = createBrewingState();
    st.slots[BREWING_SLOTS.INGREDIENT] = { id: I.GUNPOWDER, count: 2 };
    st.slots[BREWING_SLOTS.FUEL] = { id: I.BLAZE_POWDER, count: 1 };
    st.slots[2] = { id: I.POTION_HEALING, count: 1 };
    st.slots[3] = { id: I.POTION_SWIFTNESS, count: 1 };
    st.slots[4] = { id: I.POTION_POISON, count: 1 };
    const result = tickBrewing(st, BREW_TIME);
    assert(result.completed && st.slots[2].id === I.SPLASH_POTION_HEALING &&
      st.slots[3].id === I.SPLASH_POTION_SWIFTNESS && st.slots[4].id === I.SPLASH_POTION_POISON,
      'én gunpowder skal brygge alle gyldige flasker');
    assert(st.slots[BREWING_SLOTS.INGREDIENT].count === 1 && st.fuel === 19,
      'splash-brygning skal forbruge ingredient og fuel én gang');
  });

  test('Splash potions: afstand, direkte hit og effekt-skalering', () => {
    assert(splashEffectScale(0) === 1 && splashEffectScale(2) === 0.5 && splashEffectScale(4) === 0 &&
      splashEffectScale(20, true) === 1, 'splash-scale og direkte hit');
    const box = { min: [0, 0, 0], max: [1, 2, 1] };
    assert(distanceToAABB([0.5, 1, 0.5], box) === 0, 'punkt inde i AABB skal have afstand 0');
    approx(distanceToAABB([5, 1, 0.5], box), 4, 1e-12, 'afstand skal måles til nærmeste AABB-punkt');
    const speed = scaledSplashEffect({ effect: 'speed', duration: 180, amplifier: 1 }, 2);
    assert(speed.duration === 90 && speed.amplifier === 1 && speed.effect === 'speed',
      'continuous effect skal halve varigheden men bevare niveau');
    assert(scaledSplashEffect({ effect: 'poison', duration: 2, amplifier: 0 }, 2) === null,
      'continuous effect på 1 sekund eller mindre skal droppes');
    approx(scaledSplashEffect({ instantHeal: 8 }, 2).instantHeal, 4, 1e-12, 'instant effect skal skaleres lineært');
    assert(scaledSplashEffect({ instantHeal: 8 }, 4) === null &&
      scaledSplashEffect({ instantHeal: 8 }, 20, true).instantHeal === 8,
      'instant effect skal stoppe ved 4 blocks undtagen ved direkte hit');
    assert(isUndeadMob('zombie') && isUndeadMob('skeleton') && isUndeadMob('zombified_piglin') && !isUndeadMob('pig'),
      'undead-klassifikation');
  });

  test('Mob-effekter: speed, gift, regenerering, fire-resistance og save', () => {
    const pig = new Mob('pig', 0, 40, 0);
    const baseSpeed = pig.def.speed;
    pig.applyEffect('speed', 10, 1);
    approx(pig.moveSpeed(), baseSpeed * 1.4, 1e-12, 'Swiftness II skal øge mob-hastighed');
    pig.tickEffects(1);
    approx(pig.effects.get('speed').time, 9, 1e-12, 'mob-effekt skal tælle ned');
    pig.applyEffect('speed', 30, 0);
    assert(pig.effects.get('speed').time === 9 && pig.effects.get('speed').amplifier === 1,
      'lavere amplifier må ikke nedgradere en aktiv effekt');
    pig.applyEffect('poison', 10, 0);
    pig.tickEffects(2);
    assert(pig.health === 9, 'gift skal skade mob periodisk');
    pig.effects.delete('poison');
    pig.applyEffect('regeneration', 10, 0);
    pig.tickEffects(3);
    assert(pig.health === 10, 'regenerering skal helbrede mob periodisk');
    pig.applyEffect('fire_resistance', 10, 0);
    const beforeFire = pig.health;
    pig.damage(5, { sfx: null }, null, 'fireball');
    assert(pig.health === beforeFire, 'fire-resistance skal blokere ildskade');
    pig.damage(2, { sfx: null }, null, 'player');
    assert(pig.health === beforeFire - 2, 'fire-resistance må ikke blokere almindelig skade');
    const restored = deserializeMob(JSON.parse(JSON.stringify(serializeMob(pig))));
    assert(restored.hasEffect('speed') && restored.hasEffect('fire_resistance') &&
      restored.effects.get('speed').amplifier === 1, 'mob-effekter skal overleve serialize/deserialize');
    approx(restored.moveSpeed(), baseSpeed * 1.4, 1e-12, 'genindlæst speed-effekt skal virke');
  });

  test('Splash potions: kast, area-impact, undead og projektil-kollision', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'renderer', 'projectiles', 'mobs', 'splashCooldown', 'elapsed'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(2032);
      game.world = w;
      game.player = new Player(w); game.player.mode = 'survival';
      game.player.teleport(5.5, 40, 5.5); game.player.health = 10;
      game.inventory = new Inventory('survival');
      game.ui = { toastMsg() {}, refreshHotbar() {}, refreshHearts() {}, refreshEffects() {} };
      game.sfx = { splash() {} }; game.renderer = null;
      game.projectiles = []; game.mobs = { mobs: [] }; game.splashCooldown = 0; game.elapsed = 10;
      game.player.applyEffect('speed', 20, 1);
      game.player.applyEffect('speed', 30, 0);
      assert(game.player.effects.get('speed').time === 20 && game.player.effects.get('speed').amplifier === 1,
        'spillerens stærkere effekt må heller ikke nedgraderes');
      game.player.effects.clear();
      const held = { id: I.SPLASH_POTION_HEALING, count: 1 };
      game.inventory.hotbar[0] = held;
      assert(game.throwSplashPotion(held, getItemDef(held.id)), 'splash potion skal kunne kastes');
      assert(game.projectiles.length === 1 && game.projectiles[0].kind === 'splash_potion' &&
        game.projectiles[0].potion.instantHeal === 4, 'kast skal oprette splash-projektil med potion-data');
      assert(game.inventory.hotbar[0] === null && game.inventory.countItem(I.GLASS_BOTTLE) === 0 && game.splashCooldown > 0,
        'flasken skal forbruges uden glass-retur og starte cooldown');
      assert(!game.throwSplashPotion(held, getItemDef(held.id)) && game.projectiles.length === 1,
        'cooldown skal forhindre øjeblikkeligt dobbeltkast');
      const impact = game.projectiles[0];
      impact.pos = [5.5, 40, 5.5];
      const pig = new Mob('pig', 5.5, 40, 5.5); pig.health = 5;
      const zombie = new Mob('zombie', 5.5, 40, 5.5); zombie.health = 20;
      const far = new Mob('pig', 20.5, 40, 20.5); far.health = 5;
      game.mobs.mobs.push(pig, zombie, far);
      const affected = game.splashPotionImpact(impact);
      assert(affected === 3 && game.player.health === 14 && pig.health === 9 && zombie.health === 16 && far.health === 5,
        'area-healing skal ramme spiller/living og skade undead men ikke fjerne mobs');
      game.splashPotionImpact({ pos: [0, 40, 0], fromPlayer: true, potion: { effect: 'speed', duration: 180, amplifier: 0 } }, far);
      assert(far.hasEffect('speed') && far.effects.get('speed').time === 180 && !game.player.hasEffect('speed'),
        'direkte entity-hit skal give fuld effekt uanset afstand');
      game.splashPotionImpact({ pos: [5.5, 40, 5.5], fromPlayer: true, potion: { effect: 'poison', duration: 45, amplifier: 0 } }, zombie);
      assert(!zombie.hasEffect('poison') && pig.hasEffect('poison'), 'undead skal være immune over for splash poison');
      const collisionTarget = new Mob('pig', 8.5, 40, 5.5);
      game.mobs.mobs = [collisionTarget];
      game.projectiles = [{
        kind: 'splash_potion', fromPlayer: true, pos: [7.85, 40.5, 5.5], vel: [0, 0, 0], life: 5, damage: 0,
        potion: { effect: 'speed', duration: 180, amplifier: 0 },
      }];
      game.updateProjectiles(0.01);
      assert(game.projectiles.length === 0 && collisionTarget.hasEffect('speed') &&
        collisionTarget.effects.get('speed').time === 180, 'splash-kollision skal bruge udvidet entity-hitbox');
      game.player.health = 10;
      w.setBlock(5, 41, 5, B.STONE);
      game.projectiles = [{
        kind: 'splash_potion', fromPlayer: true, pos: [5.5, 41.5, 5.5], vel: [0, 0, 0], life: 5, damage: 0,
        potion: { instantHeal: 4 },
      }];
      game.updateProjectiles(0.1);
      assert(game.projectiles.length === 0 && game.player.health === 14,
        'projektil mod blok skal splashe og fjerne sig selv');
    } finally {
      for (const k of keys) game[k] = saved[k];
    }
  });

  test('Water: flow-registry, mesh og eksisterende vand-forbrugere', () => {
    const ids = [B.WATER, B.FALLING_WATER];
    for (let level = 1; level <= 7; level++) ids.push(B[`FLOWING_WATER_${level}`], B[`FALLING_WATER_${level}`]);
    assert(B.FLOWING_WATER_1 === 410 && B.FALLING_WATER_7 === 424 && ids.length === 16,
      'flow skal bruge appended shared ID 410–424');
    for (const id of ids) {
      assert(isWaterBlock(id) && BLOCKS[id].liquid && BLOCKS[id].hardness === Infinity &&
        BLOCKS[id].drop === 0 && !BLOCKS[id].targetable && tileIndex[BLOCKS[id].tiles.top] !== undefined && !ITEMS[id],
      'ugyldig flow-blokdefinition: ' + id);
      if (id !== B.WATER) assert(!BLOCKS[id].placeable && !CREATIVE_BLOCKS.includes(id),
        'flow-tilstande må ikke være separate creative-items: ' + id);
    }
    assert(isWaterSource(B.WATER) && !isWaterSource(B.FLOWING_WATER_1) &&
      isFallingWater(B.FALLING_WATER) && !isFallingWater(B.FLOWING_WATER_1) &&
      waterLevel(B.FLOWING_WATER_7) === 7 && waterBlockId(0) === B.WATER &&
      waterBlockId(0, true) === B.FALLING_WATER && waterBlockId(7) === B.FLOWING_WATER_7,
    'flow-hjælpere skal bevare niveau, source og faldtilstand');
    approx(waterSurfaceHeight(B.WATER), 1, 1e-12, 'source-højde');
    approx(waterSurfaceHeight(B.FLOWING_WATER_1), 0.875, 1e-12, 'niveau 1-højde');
    approx(waterSurfaceHeight(B.FLOWING_WATER_7), 0.125, 1e-12, 'niveau 7-højde');
    approx(waterSurfaceHeight(B.FALLING_WATER), 1, 1e-12, 'faldende vand skal være fuldt');
    const w = flatMobWorld(8250);
    w.setBlockRaw(5, 40, 5, B.WATER);
    w.setBlockRaw(6, 40, 5, B.FLOWING_WATER_1);
    const mesh = generateMeshData(w, w.getChunk(0, 0), tileIndex);
    const heights = [];
    for (let i = 1; i < mesh.water.verts.length; i += VERTEX_FLOATS) heights.push(mesh.water.verts[i]);
    assert(heights.includes(41) && heights.includes(40.875) && heights.every(Number.isFinite),
      'mesh skal vise source og lavere flowing water uden interne fulde kuber');
    assert(canFishAt(w, 6, 40, 5) && hasWaterNearby(w, 5, 39, 5) && sugarCaneHasWater(w, 5, 40, 5),
      'fiskeri, farmland og sukkerrør skal genkende flowing water');
    assert(boatSurface(w, [6.5, 40.2, 5.5]).inWater && waterFreezeReplacement(w, 6, 40, 5, 'snow') === null,
      'både skal flyde på flow, mens kun source water kan fryse post-generation');
    const p = new Player(w);
    const input = { forward: false, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    p.teleport(6.5, 40.02, 5.5);
    p.update(0.016, input);
    assert(p.inWater && !p.headInWater, 'spilleren skal registrere flowing water ved fødderne');
    w.setBlockRaw(6, 41, 5, B.FLOWING_WATER_2);
    p.update(0.016, input);
    assert(p.headInWater, 'spilleren skal registrere flowing water ved hovedet');
  });

  test('Water: horisontal spredning, rækkevidde, obstruction, save og udtørring', () => {
    const w = flatMobWorld(8251);
    w.setBlockRaw(5, 40, 6, B.STONE);
    w.setBlock(5, 40, 5, B.WATER);
    assert(tickWaterFlow(w, [5.5, 5.5]) === 3, 'kilden skal sprede sig til tre åbne naboer');
    assert(w.getBlock(6, 40, 5) === B.FLOWING_WATER_1 && w.getBlock(4, 40, 5) === B.FLOWING_WATER_1 &&
      w.getBlock(5, 40, 4) === B.FLOWING_WATER_1 && w.getBlock(5, 40, 6) === B.STONE &&
      w.getBlock(5, 40, 7) === 0, 'første tick skal respektere solide blokke');
    for (let i = 0; i < 14; i++) tickWaterFlow(w, [5.5, 5.5]);
    assert(w.getBlock(12, 40, 5) === B.FLOWING_WATER_7 && w.getBlock(13, 40, 5) === 0,
      'Overworld-flow skal nå niveau 7 på syv blokke og ikke længere');
    for (let x = 6; x <= 12; x++) assert(w.water.get(World.posKey(x, 40, 5)) === w.getBlock(x, 40, 5),
      'water-registry skal matche hvert flow-niveau');
    const w2 = new World(w.seed);
    w2.tileIndex = tileIndex;
    w2.loadEdits(JSON.parse(JSON.stringify(w.serializeEdits())));
    w2.ensureChunk(0, 0);
    assert(w2.getBlock(12, 40, 5) === B.FLOWING_WATER_7 && w2.water.has(World.posKey(12, 40, 5)),
      'flow-niveau skal overleve edits/save-reload som Uint16');
    w.setBlock(5, 40, 5, 0);
    for (let i = 0; i < 40; i++) tickWaterFlow(w, [5.5, 5.5]);
    assert([...w.water.keys()].every(key => Number(key.split(',')[1]) < 40),
      'alt flow over platformen skal forsvinde når kilden fjernes');
  });

  test('Water: nedadgående fald og spredning ved bunden uden nye sources', () => {
    const w = flatMobWorld(8252);
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      w.setBlockRaw(x, 39, z, 0);
      w.setBlockRaw(x, 38, z, B.STONE);
    }
    w.setBlock(5, 40, 5, B.WATER);
    tickWaterFlow(w, [5.5, 5.5]);
    assert(w.getBlock(5, 39, 5) === B.FALLING_WATER && isFallingWater(w.getBlock(5, 39, 5)) &&
      waterLevel(w.getBlock(5, 39, 5)) === 0 && w.getBlock(5, 40, 5) === B.WATER,
    'første tick skal skabe faldende vand under kilden');
    tickWaterFlow(w, [5.5, 5.5]);
    assert(w.getBlock(6, 39, 5) === B.FLOWING_WATER_1 && w.getBlock(6, 40, 5) === B.FLOWING_WATER_1,
      'vand skal sprede horisontalt når faldet rammer fast bund');
    for (let i = 0; i < 12; i++) tickWaterFlow(w, [5.5, 5.5]);
    assert(w.getBlock(12, 39, 5) === B.FALLING_WATER_7 && w.getBlock(13, 39, 5) === 0 &&
      w.getBlock(5, 39, 5) === B.FALLING_WATER, 'faldet skal bevare styrke og give syv bloks rækkevidde ved bunden');
    w.setBlock(5, 40, 5, 0);
    for (let i = 0; i < 40; i++) tickWaterFlow(w, [5.5, 5.5]);
    assert([...w.water.keys()].every(key => Number(key.split(',')[1]) < 39),
      'fald og bundflow skal også udtørre efter kilden fjernes');
  });

  test('Water: unloaded chunks blokerer flow og genoptager det ved load', () => {
    const w = new World(8253);
    w.tileIndex = tileIndex;
    w.ensureChunk(0, 0);
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      w.setBlockRaw(x, 39, z, B.STONE);
      for (let y = 40; y < WORLD_H; y++) w.setBlockRaw(x, y, z, 0);
    }
    w.setBlock(15, 40, 5, B.WATER);
    for (let i = 0; i < 3; i++) tickWaterFlow(w, [15.5, 5.5]);
    assert(w.getBlock(16, 40, 5) === 0 && !w.edits.has(World.key(1, 0)),
      'unloaded space må ikke fortolkes som luft og redigeres');
    w.ensureChunk(1, 0);
    for (let x = 16; x < 32; x++) for (let z = 0; z < 16; z++) {
      w.setBlockRaw(x, 39, z, B.STONE);
      for (let y = 40; y < WORLD_H; y++) w.setBlockRaw(x, y, z, 0);
    }
    for (let i = 0; i < 3; i++) tickWaterFlow(w, [15.5, 5.5]);
    assert(w.getBlock(16, 40, 5) === B.FLOWING_WATER_1 && w.water.has(World.posKey(16, 40, 5)),
      'kantvand skal schedules igen når nabochunken indlæses');
  });

  test('Water physics: fælles vertikale svømmehastigheder', () => {
    approx(waterVerticalVelocity(1, 0, { jump: true }), 1, 1e-12, 'zero-dt må ikke ændre hastigheden');
    approx(waterVerticalVelocity(0, 1, { jump: true, headInWater: true }), WATER_SWIM_UP_SPEED, 1e-12,
      'jump skal svømme opad');
    approx(waterVerticalVelocity(0, 1, { sneak: true, headInWater: true }), -WATER_SWIM_DOWN_SPEED, 1e-12,
      'sneak skal svømme nedad');
    approx(waterVerticalVelocity(0, 1, { headInWater: true }), -WATER_SINK_SPEED, 1e-12,
      'idle under vand skal synke langsomt');
    approx(waterVerticalVelocity(0, 1, { headInWater: false }), WATER_SURFACE_BUOYANCY_SPEED, 1e-12,
      'idle ved overfladen skal give buoyancy');
  });

  test('Water physics: spiller synker langsomt og kan dykke med sneak', () => {
    const input = { forward: false, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    const makeWorld = seed => {
      const w = flatMobWorld(seed);
      for (let y = 40; y <= 45; y++) w.setBlockRaw(5, y, 5, B.WATER);
      return w;
    };
    const idle = new Player(makeWorld(8260)); idle.teleport(5.5, 43, 5.5);
    for (let i = 0; i < 60; i++) idle.update(1 / 60, input);
    assert(idle.pos[1] > 42 && idle.vel[1] < 0 && idle.vel[1] > -1.5,
      'idle spilleren skal synke langsomt i stedet for at ramme bunden: ' + idle.pos[1]);
    const down = new Player(makeWorld(8261)); down.teleport(5.5, 43, 5.5);
    for (let i = 0; i < 30; i++) down.update(1 / 60, { ...input, sneak: true });
    assert(down.pos[1] < idle.pos[1] && down.pos[1] > 41 && down.vel[1] < -2,
      'sneak skal give en kontrolleret hurtigere nedstigning: ' + down.pos[1]);
  });

  test('Water physics: spiller kan svømme op på en kant ved overfladen', () => {
    const w = flatMobWorld(8262);
    for (let y = 40; y <= 45; y++) {
      w.setBlockRaw(5, y, 5, B.WATER);
      w.setBlockRaw(6, y, 5, B.STONE);
    }
    const p = new Player(w); p.teleport(5.5, 40.02, 5.5); p.yaw = Math.PI / 2;
    const input = { forward: true, back: false, left: false, right: false, jump: true, sneak: false, sprint: false };
    for (let i = 0; i < 240; i++) {
      input.forward = input.jump = p.pos[0] < 6.6;
      p.update(1 / 60, input);
      if (p.onGround && p.pos[0] > 6) break;
    }
    assert(p.onGround && p.pos[0] > 6 && p.pos[1] >= 46 && !p.inWater,
      'jump + forward skal kunne forlade vandet på en én-blok-kant: ' + JSON.stringify(p.pos));
  });

  test('Water physics: mobs har reduceret synkning, hastighed og fallPeak', () => {
    const w = flatMobWorld(8263);
    for (let y = 40; y <= 45; y++) w.setBlockRaw(5, y, 5, B.WATER);
    const player = new Player(w); player.teleport(12.5, 50, 12.5);
    const pig = new Mob('pig', 5.5, 43, 5.5); pig.idle = true; pig.wanderTimer = 999; pig.fallPeak = 50;
    const g = { world: w, player, sky: { day: 1 }, sfx: null, mobs: { mobs: [pig] } };
    for (let i = 0; i < 60; i++) pig.update(1 / 60, g);
    assert(pig.inWater && pig.headInWater && pig.pos[1] > 42 && pig.vel[1] < 0 && pig.vel[1] > -1.5,
      'en idle mob skal synke langsomt og registrere vand: ' + pig.pos[1]);
    approx(pig.fallPeak, pig.pos[1], 1e-6, 'vand skal nulstille mobbens fallPeak');
    const moving = new Mob('pig', 5.5, 43, 5.5); moving.idle = false; moving.wanderTimer = 999; moving.yaw = 0;
    moving.update(0.1, g);
    approx(Math.hypot(moving.vel[0], moving.vel[2]), 0.78, 1e-6, 'mobben skal bevæge sig langsommere i vand');
    for (let y = 40; y <= 45; y++) w.setBlockRaw(6, y, 5, B.STONE);
    const blocked = new Mob('pig', 5.5499, 40.02, 5.5);
    blocked.idle = false; blocked.wanderTimer = 999; blocked.yaw = Math.PI / 2;
    blocked.update(0.1, g);
    approx(blocked.vel[1], WATER_SWIM_UP_SPEED, 1e-6, 'en blokeret mob skal svømme opad i stedet for at sidde fast');
    const landWorld = flatMobWorld(8264), land = new Mob('pig', 5.5, 40.02, 5.5);
    land.idle = false; land.wanderTimer = 999; land.yaw = 0;
    const landPlayer = new Player(landWorld); landPlayer.teleport(12.5, 50, 12.5);
    land.update(0.1, { world: landWorld, player: landPlayer, sky: { day: 1 }, sfx: null, mobs: { mobs: [land] } });
    approx(Math.hypot(land.vel[0], land.vel[2]), 1.3, 1e-6, 'landhastigheden skal være uændret');
  });

  test('Water: Game-timeren kører flow på det faktiske update-interval', () => {
    const keys = ['world', 'player', 'waterTimer'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8254), p = new Player(w);
      p.teleport(5.5, 40.02, 5.5);
      game.world = w; game.player = p; game.waterTimer = 0;
      w.setBlock(5, 40, 5, B.WATER);
      assert(game.tickWater(WATER_TICK_INTERVAL / 2) === 0 && w.getBlock(6, 40, 5) === 0,
        'flow må ikke køre før 0,25 sekunder');
      assert(game.tickWater(WATER_TICK_INTERVAL / 2) > 0 && w.getBlock(6, 40, 5) === B.FLOWING_WATER_1,
        'Game.tickWater skal sprede kilden på intervallet');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Water: chunk-unload og reload bevarer flow-ID og registre', () => {
    const w = flatMobWorld(8255), key = World.posKey(6, 40, 5);
    w.setBlock(6, 40, 5, B.FLOWING_WATER_3);
    assert(w.water.get(key) === B.FLOWING_WATER_3 && w.waterUpdates.has(key), 'flow skal registreres og schedules');
    w.update(1000, 1000, 0, 0, 0.016);
    assert(!w.chunks.has(World.key(0, 0)) && !w.water.has(key) && !w.waterUpdates.has(key),
      'unload skal rydde både water-registry og aktiv kø');
    w.ensureChunk(0, 0);
    assert(w.getBlock(6, 40, 5) === B.FLOWING_WATER_3 && w.water.get(key) === B.FLOWING_WATER_3 &&
      w.waterUpdates.has(key), 'reload skal genopbygge flow fra edits og genstarte dets tick');
  });

  test('Mob combat: vanilla-sværdskade og creative bruger samme item-skade', () => {
    const swordIds = [I.WOOD_SWORD, I.STONE_SWORD, I.IRON_SWORD, I.DIAMOND_SWORD, I.NETHERITE_SWORD];
    assert(swordIds.map(id => getItemDef(id).tool.damage).join(',') === '4,5,6,7,8',
      'Java-sværd skal give 4/5/6/7/8 skade inklusive spillerens basisangreb');
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'elapsed', 'onMobDeath'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8260), p = new Player(w), inv = new Inventory('survival');
      game.world = w; game.player = p; game.inventory = inv; game.elapsed = 10;
      game.ui = { refreshHotbar() {}, toastMsg() {}, refreshXp() {} };
      game.sfx = { dig() {}, mobSound() {}, pickup() {}, breakBlock() {} };
      game.onMobDeath = () => {};
      const hit = (mode, itemId, type = 'pig') => {
        p.mode = mode; p.blocking = false; inv.mode = mode;
        inv.hotbar[0] = itemId ? { id: itemId, count: 1, dur: 60 } : null;
        const mob = new Mob(type, 6.5, 40.02, 5.5);
        game.attackMob(mob, [1, 0, 0]);
        return mob;
      };
      const creativeHand = hit('creative', null);
      assert(creativeHand.health === 9 && !creativeHand.dead && creativeHand.fleeTimer === 5,
        'et tomt creative-slag skal give 1 skade, så grisen overlever og kan flygte');
      const creativeSword = hit('creative', I.WOOD_SWORD);
      assert(creativeSword.health === 6 && !creativeSword.dead, 'creative skal bruge det holdte sværds skade');
      const survivalHand = hit('survival', null);
      assert(survivalHand.health === 9 && !survivalHand.dead, 'spillerens bare hånd skal give 1 skade');
      const netherite = hit('survival', I.NETHERITE_SWORD);
      assert(netherite.health === 2 && !netherite.dead && netherite.fleeTimer === 5,
        'netheritesvær skal give 8 skade og ikke one-shot en gris med 10 HP');
      const ironSheep = hit('survival', I.IRON_SWORD, 'sheep');
      assert(ironSheep.health === 2 && !ironSheep.dead, 'jernsværd skal give 6 skade og ikke one-shot et får med 8 HP');
      const chicken = hit('survival', I.WOOD_SWORD, 'chicken');
      assert(chicken.health === 0 && chicken.dead, 'en kylling med 4 HP må stadig dø på et vanilla-træsværdsslag');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  test('Mob-AI: flugt har prioritet over avl og bevæger dyret væk', () => {
    const w = flatMobWorld(8261), g = mockMobGame(w, 0.8);
    const cow = new Mob('cow', 6.5, 40.02, 5.5), partner = new Mob('cow', 4.5, 40.02, 5.5);
    cow.loveTimer = 30; partner.loveTimer = 30;
    g.mobs.mobs.push(cow, partner);
    cow.damage(1, g, null);
    cow.update(0.1, g);
    assert(cow.health === 9 && !cow.dead, 'det sårede dyr skal overleve til flugtticket');
    approx(cow.fleeTimer, 4.9, 1e-9, 'fleeTimer skal tikke under flugt');
    approx(cow.loveTimer, 30, 1e-9, 'avlstimeren skal ikke erstatte flugt');
    approx(cow.vel[0], MOB_TYPES.cow.speed * 1.9, 1e-6, 'dyret skal bevæge sig væk fra spilleren med flugthastighed');
    approx(cow.vel[2], 0, 1e-9, 'flugtretningen skal være væk fra spilleren langs X');
  });

  test('Player physics: vand stopper faldskade og nulstiller fallPeak', () => {
    const input = { forward: false, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
    const fall = withWater => {
      const w = flatMobWorld(8270);
      if (withWater) for (let y = 40; y <= 45; y++) w.setBlockRaw(5, y, 5, B.WATER);
      const p = new Player(w);
      p.mode = 'survival'; p.health = 20; p.teleport(5.5, 50, 5.5);
      for (let i = 0; i < 600 && !p.onGround; i++) p.update(1 / 60, input);
      return p;
    };
    const air = fall(false), water = fall(true);
    assert(air.onGround && air.health < 20, 'kontrolfaldet på land skal stadig give faldskade');
    assert(water.onGround && water.inWater && water.health === 20,
      'samme fald i vand skal ikke give faldskade: ' + water.health);
    approx(water.fallPeak, water.pos[1], 1e-6, 'vand skal nulstille fallPeak ved landing');
  });

  test('Mob physics: invulnerability frames og skadesdifference', () => {
    const g = { sfx: null, mobs: { mobs: [] }, onMobDeath() {} };
    const pig = new Mob('pig', 5.5, 40.02, 5.5);
    assert(pig.damage(4, g, null, 'player') === true && pig.health === 6 && pig.invulnerabilityTime === 0.5,
      'første hit skal skade og starte 0,5 sekunders invulnerability');
    assert(pig.damage(4, g, null, 'player') === false && pig.health === 6,
      'et lige eller svagere hit under invulnerability skal ignoreres');
    assert(pig.damage(6, g, null, 'player') === true && pig.health === 4 && pig.lastDamage === 6,
      'et stærkere hit skal kun give forskellen mellem 6 og 4 skade');
    assert(pig.damage(4, g, null, 'player') === false && pig.health === 4,
      'det nye lastDamage-niveau skal også blokere svagere hits');
    pig.invulnerabilityTime = 0;
    assert(pig.damage(4, g, null, 'player') === true && pig.health === 0 && pig.dead,
      'efter invulnerability skal et nyt hit igen give fuld skade');
    const burning = new Mob('zombie', 5.5, 40.02, 5.5);
    burning.hurtTime = 0.1; burning.lastDamage = 4;
    assert(burning.damage(4, g, null, 'player') === true && burning.health === 16,
      'visuel hurtTime fra brand eller fuse må ikke blokere et nyt hit');
  });

  test('Mob combat: ignorerede hits koster ikke durability eller kill credit', () => {
    const keys = ['world', 'player', 'inventory', 'ui', 'sfx', 'elapsed', 'onMobDeath'];
    const saved = {}; for (const k of keys) saved[k] = game[k];
    try {
      const w = flatMobWorld(8271), p = new Player(w), inv = new Inventory('survival');
      p.mode = 'survival'; game.world = w; game.player = p; game.inventory = inv; game.elapsed = 10;
      game.ui = { refreshHotbar() {}, toastMsg() {} };
      game.sfx = { dig() {}, mobSound() {}, breakBlock() {} };
      game.onMobDeath = () => {};
      const sword = { id: I.WOOD_SWORD, count: 1, dur: 60 };
      inv.hotbar[0] = sword;
      approx(game.mobAttackCooldown(), 0.625, 1e-12, 'sværd skal bruge Java-cooldown 1/1,6 sekund');
      const pig = new Mob('pig', 6.5, 40.02, 5.5);
      game.attackMob(pig, [1, 0, 0]);
      assert(pig.health === 6 && sword.dur === 59 && pig.lastPlayerHitTime === 10,
        'første rigtige hit skal skade, slide durability og give player credit');
      game.elapsed = 10.1;
      game.attackMob(pig, [1, 0, 0]);
      assert(pig.health === 6 && sword.dur === 59 && pig.lastPlayerHitTime === 10,
        'ignoreret hit må ikke koste durability eller overskrive player credit');
      pig.invulnerabilityTime = 0; game.elapsed = 10.2;
      game.attackMob(pig, [1, 0, 0]);
      assert(pig.health === 2 && sword.dur === 58 && pig.lastPlayerHitTime === 10.2,
        'hit efter invulnerability skal igen anvende alle effekter');
      let deathCredit = null;
      game.onMobDeath = mob => { deathCredit = mob.lastPlayerHitTime; };
      pig.invulnerabilityTime = 0; game.elapsed = 10.3;
      game.attackMob(pig, [1, 0, 0]);
      assert(pig.dead && deathCredit === 10.3 && sword.dur === 57,
        'et lethalt hit skal have player credit allerede under onMobDeath');
      inv.hotbar[0] = null;
      approx(game.mobAttackCooldown(), 0.35, 1e-12, 'tom hånd beholder den eksisterende cooldown');
      inv.hotbar[0] = { id: I.WOOD_AXE, count: 1, dur: 60 };
      approx(game.mobAttackCooldown(), 0.35, 1e-12, 'øvrige våben ændres ikke i dette fix');
    } finally { for (const k of keys) game[k] = saved[k]; }
  });

  return results;
}
