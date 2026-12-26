// tests.js — selv-tests der kan køre headless (?test=1). Ingen WebGL-krav.

import { Perlin, makeRNG } from './noise.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Inventory } from './inventory.js';
import { generateMeshData, CHUNK, WORLD_H, Chunk } from './chunk.js';
import { buildAtlas } from './textures.js';
import { BLOCKS, B } from './blocks.js';
import { vec3 } from './math.js';
import { MobManager, Mob, rayAABB } from './mobs.js';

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
    assert(mesh.opaque.verts.length % 8 === 0, 'vertex-stride skal være 8 floats');
    assert(mesh.opaque.idx.length / 6 === mesh.opaque.verts.length / 8 / 4, 'hver quad: 4 verts + 6 indices');
    for (let i = 0; i < mesh.opaque.verts.length; i++) {
      assert(isFinite(mesh.opaque.verts[i]), 'non-finite vertex ved ' + i);
    }
    // Alle indices inden for vertex-antal
    const vcount = mesh.opaque.verts.length / 8;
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

  return results;
}
