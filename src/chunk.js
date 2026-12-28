// chunk.js — chunk-data + mesh-generering (ren data, ingen WebGL — kan testes headless)

import { BLOCKS, B, isWaterBlock, waterSurfaceHeight } from './blocks.js';
import { tileUV } from './textures.js';

export const CHUNK = 16;
export const WORLD_H = 64;
export const SEA_LEVEL = 28;

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.blocks = new Uint16Array(CHUNK * CHUNK * WORLD_H);
    this.light = new Uint8Array(CHUNK * CHUNK * WORLD_H);      // skylight (kolonne)
    this.blockLight = new Uint8Array(CHUNK * CHUNK * WORLD_H); // blok-lys (BFS fra lyskilder)
    this.generated = false;
    this.dirty = true;
    this.meshData = null;
    this.glMesh = null;
    this.lootContainers = new Map(); // genereret loot: world posKey -> slots
  }
  static idx(x, y, z) { return x + CHUNK * z + CHUNK * CHUNK * y; }
  get(x, y, z) {
    if (y < 0 || y >= WORLD_H) return 0;
    return this.blocks[Chunk.idx(x, y, z)];
  }
  set(x, y, z, id) {
    if (y < 0 || y >= WORLD_H) return;
    this.blocks[Chunk.idx(x, y, z)] = id;
  }
  getLight(x, y, z) {
    if (y < 0) return 0;
    if (y >= WORLD_H) return 15;
    return this.light[Chunk.idx(x, y, z)];
  }
  setLight(x, y, z, v) {
    if (y < 0 || y >= WORLD_H) return;
    this.light[Chunk.idx(x, y, z)] = v;
  }
  getBlockLight(x, y, z) {
    if (y < 0 || y >= WORLD_H) return 0;
    return this.blockLight[Chunk.idx(x, y, z)];
  }
  setBlockLight(x, y, z, v) {
    if (y < 0 || y >= WORLD_H) return;
    this.blockLight[Chunk.idx(x, y, z)] = v;
  }
}

// ---- Face-tabel: 4 hjørner i CCW-rækkefølge set udefra ----
export const FACES = [
  { n: [1, 0, 0], shade: 0.72, tile: 'side', corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], uvs: [[0, 1], [0, 0], [1, 0], [1, 1]] },
  { n: [-1, 0, 0], shade: 0.72, tile: 'side', corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], uvs: [[0, 1], [0, 0], [1, 0], [1, 1]] },
  { n: [0, 1, 0], shade: 1.00, tile: 'top', corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [0, -1, 0], shade: 0.50, tile: 'bottom', corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [0, 0, 1], shade: 0.86, tile: 'side', corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], uvs: [[0, 1], [0, 0], [1, 0], [1, 1]] },
  { n: [0, 0, -1], shade: 0.86, tile: 'side', corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], uvs: [[0, 1], [0, 0], [1, 0], [1, 1]] },
];
const AO_FACTOR = [0.55, 0.72, 0.86, 1.0];

// Vertex-format: pos(3), uv(2), light, sky, block, em = 9 floats
export const VERTEX_FLOATS = 9;

let _tileCache = null;
function blockTiles(tileIndex) {
  if (_tileCache) return _tileCache;
  _tileCache = BLOCKS.map((def) => {
    if (!def) return null;
    return {
      top: tileIndex[def.tiles.top] ?? 0,
      bottom: tileIndex[def.tiles.bottom] ?? 0,
      side: tileIndex[def.tiles.side] ?? 0,
    };
  });
  return _tileCache;
}

const PASSES = ['opaque', 'water', 'glass', 'lava', 'portal', 'endportal'];

export function generateMeshData(world, chunk, tileIndex) {
  const tiles = blockTiles(tileIndex);
  const neighbors = [];
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++)
      neighbors.push(world.getChunk(chunk.cx + dx, chunk.cz + dz));

  const neighborAt = (lx, lz) => {
    const cx = lx < 0 ? -1 : lx >= CHUNK ? 1 : 0;
    const cz = lz < 0 ? -1 : lz >= CHUNK ? 1 : 0;
    return neighbors[(cz + 1) * 3 + (cx + 1)];
  };
  const localIdx = (lx, y, lz) => {
    const cx = lx < 0 ? -1 : lx >= CHUNK ? 1 : 0;
    const cz = lz < 0 ? -1 : lz >= CHUNK ? 1 : 0;
    return (lx - cx * CHUNK) + CHUNK * (lz - cz * CHUNK) + CHUNK * CHUNK * y;
  };
  const getB = (lx, y, lz) => {
    if (y < 0 || y >= WORLD_H) return 0;
    const c = neighborAt(lx, lz);
    if (!c || !c.generated) return 0;
    return c.blocks[localIdx(lx, y, lz)];
  };
  const getL = (lx, y, lz) => {
    if (y < 0) return 0;
    if (y >= WORLD_H) return 15;
    const c = neighborAt(lx, lz);
    if (!c || !c.generated) return 15;
    return c.light[localIdx(lx, y, lz)];
  };
  const getBL = (lx, y, lz) => {
    if (y < 0 || y >= WORLD_H) return 0;
    const c = neighborAt(lx, lz);
    if (!c || !c.generated) return 0;
    return c.blockLight[localIdx(lx, y, lz)];
  };

  const bufs = {};
  for (const p of PASSES) bufs[p] = { v: [], i: [] };

  const pushQuad = (buf, corners, uvs, uv, light, sky, block, em, aos) => {
    const base = buf.v.length / VERTEX_FLOATS;
    for (let ci = 0; ci < 4; ci++) {
      const c = corners[ci];
      buf.v.push(
        c[0], c[1], c[2],
        uv.u0 + (uv.u1 - uv.u0) * uvs[ci][0],
        uv.v0 + (uv.v1 - uv.v0) * uvs[ci][1],
        light[ci], sky, block, em
      );
    }
    if (aos && aos[0] + aos[2] > aos[1] + aos[3]) {
      buf.i.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
    } else {
      buf.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };

  for (let y = 0; y < WORLD_H; y++) {
    for (let z = 0; z < CHUNK; z++) {
      for (let x = 0; x < CHUNK; x++) {
        const id = chunk.blocks[Chunk.idx(x, y, z)];
        if (id === 0) continue;
        const def = BLOCKS[id];
        const bt = tiles[id];
        const buf = bufs[def.pass] || bufs.opaque;
        const em = def.emissive ? 1 : 0;

        if (def.renderType === 'water') {
          const height = waterSurfaceHeight(id);
          for (let fi = 0; fi < 6; fi++) {
            const f = FACES[fi];
            const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
            const nid = getB(nx, ny, nz);
            const ndef = BLOCKS[nid];
            if (ndef?.opaque || (f.n[1] !== 0 && isWaterBlock(nid))) continue;
            let bottom = 0;
            if (f.n[1] === 0) {
              const neighborHeight = isWaterBlock(nid) ? waterSurfaceHeight(nid) : 0;
              if (neighborHeight >= height) continue;
              bottom = neighborHeight;
            }
            const corners = f.corners.map(c => [x + c[0], y + (c[1] ? height : bottom), z + c[2]]);
            const sky = getL(nx, ny, nz) / 15;
            const block = getBL(nx, ny, nz) / 15;
            const light = [f.shade, f.shade, f.shade, f.shade];
            pushQuad(buf, corners, f.uvs, tileUV(bt[f.tile]), light, sky, block, em, null);
          }
          continue;
        }

        if (def.renderType === 'post') {
          // Tynd centreret søjle (fakkel m.m.) — 6 sider, ingen AO
          const uv = tileUV(bt.side);
          const sky = em ? 1 : getL(x, y, z) / 15;
          const block = em ? 1 : getBL(x, y, z) / 15;
          const lo = 0.375, hi = 0.625;
          for (let fi = 0; fi < 6; fi++) {
            const f = FACES[fi];
            const corners = f.corners.map(c => [
              x + (c[0] ? hi : lo),
              y + c[1],
              z + (c[2] ? hi : lo),
            ]);
            const shade = em ? 1.0 : f.shade;
            pushQuad(buf, corners, f.uvs, uv, [shade, shade, shade, shade], sky, block, em, null);
          }
          continue;
        }

        if (def.renderType === 'cross' || def.renderType === 'crop') {
          // To diagonale kvadrater (begge veje). Crops bruger samme geometri,
          // men cropHeight lader planten vokse fra 0,3 til 1,0 blok.
          const uv = tileUV(bt.side);
          const sky = em ? 1 : getL(x, y, z) / 15;
          const block = em ? 1 : getBL(x, y, z) / 15;
          const light = [0.95, 0.95, 0.95, 0.95];
          const uvs = [[0, 1], [0, 0], [1, 0], [1, 1]];
          const ch = def.renderType === 'crop' ? (def.cropHeight || 1) : 1;
          const q1 = [[x + 0.15, y, z + 0.15], [x + 0.15, y + ch, z + 0.15], [x + 0.85, y + ch, z + 0.85], [x + 0.85, y, z + 0.85]];
          const q2 = [[x + 0.85, y, z + 0.15], [x + 0.85, y + ch, z + 0.15], [x + 0.15, y + ch, z + 0.85], [x + 0.15, y, z + 0.85]];
          pushQuad(buf, q1, uvs, uv, light, sky, block, em, null);
          pushQuad(buf, [q1[0], q1[3], q1[2], q1[1]], uvs, uv, light, sky, block, em, null); // bagside
          pushQuad(buf, q2, uvs, uv, light, sky, block, em, null);
          pushQuad(buf, [q2[0], q2[3], q2[2], q2[1]], uvs, uv, light, sky, block, em, null);
          continue;
        }

        if (def.renderType === 'rail') {
          const sky = getL(x, y, z) / 15;
          const block = getBL(x, y, z) / 15;
          const light = [1, 1, 1, 1];
          const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
          const metalUV = tileUV(bt.side), woodUV = tileUV(tiles[B.PLANKS].side);
          const quad = (x0, z0, x1, z1, yy, uv) => {
            const q = [[x + x0, yy, z + z0], [x + x1, yy, z + z0], [x + x1, yy, z + z1], [x + x0, yy, z + z1]];
            pushQuad(buf, q, uvs, uv, light, sky, block, em, null);
          };
          for (const offset of [0.125, 0.4375, 0.75]) {
            if (id === B.RAIL_X) quad(offset, 0.125, offset + 0.125, 0.875, y + 0.0625, woodUV);
            else quad(0.125, offset, 0.875, offset + 0.125, y + 0.0625, woodUV);
          }
          if (id === B.RAIL_X) {
            quad(0, 0.375, 1, 0.475, y + 0.125, metalUV);
            quad(0, 0.525, 1, 0.625, y + 0.125, metalUV);
          } else {
            quad(0.375, 0, 0.475, 1, y + 0.125, metalUV);
            quad(0.525, 0, 0.625, 1, y + 0.125, metalUV);
          }
          continue;
        }

        if (def.renderType === 'wire') {
          // Redstone-støv: center + arme kun mod forbundne naboer
          const uv = tileUV(bt.side);
          const yy = y + 0.0625;
          const sky = getL(x, y, z) / 15;
          const block = getBL(x, y, z) / 15;
          const light = [1, 1, 1, 1];
          const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
          const isConn = (id) => {
            if (!id) return false;
            if (id === B.REDSTONE_WIRE || id === B.REDSTONE_BLOCK) return true;
            const d = BLOCKS[id];
            return d.renderType === 'post' || d.renderType === 'cross' ||
              id === B.REDSTONE_LAMP || id === B.REDSTONE_LAMP_LIT;
          };
          const connE = isConn(getB(x + 1, y, z)), connW = isConn(getB(x - 1, y, z));
          const connS = isConn(getB(x, y, z + 1)), connN = isConn(getB(x, y, z - 1));
          const quad = (x0, z0, x1, z1) => {
            const q = [[x + x0, yy, z + z0], [x + x1, yy, z + z0], [x + x1, yy, z + z1], [x + x0, yy, z + z1]];
            pushQuad(buf, q, uvs, uv, light, sky, block, em, null);
            pushQuad(buf, [q[0], q[3], q[2], q[1]], uvs, uv, light, sky, block, em, null);
          };
          quad(0.375, 0.375, 0.625, 0.625);           // center
          if (connE) quad(0.625, 0.375, 1, 0.625);    // øst
          if (connW) quad(0, 0.375, 0.375, 0.625);    // vest
          if (connS) quad(0.375, 0.625, 0.625, 1);    // syd
          if (connN) quad(0.375, 0, 0.625, 0.375);    // nord
          // Ingen forbindelser: vis små arme alle veje så det kan ses
          if (!connE && !connW && !connS && !connN) {
            quad(0.625, 0.375, 0.875, 0.625);
            quad(0.125, 0.375, 0.375, 0.625);
            quad(0.375, 0.625, 0.625, 0.875);
            quad(0.375, 0.125, 0.625, 0.375);
          }
          continue;
        }

        // Almindelig kube
        for (let fi = 0; fi < 6; fi++) {
          const f = FACES[fi];
          const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
          const nid = getB(nx, ny, nz);
          if (nid !== 0) {
            const ndef = BLOCKS[nid];
            if (ndef.opaque) continue;
            if (nid === id && def.pass !== 'opaque') continue; // vand-vand, glas-glas, portal-portal
          }
          const uv = tileUV(bt[f.tile]);
          const axis = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
          const bAxis = (axis + 1) % 3, cAxis = (axis + 2) % 3;
          const sky = em ? 1 : getL(nx, ny, nz) / 15;
          const block = em ? 1 : getBL(nx, ny, nz) / 15;

          const aos = [3, 3, 3, 3];
          const isTransparentPass = def.pass !== 'opaque';
          if (!isTransparentPass && !em) {
            for (let ci = 0; ci < 4; ci++) {
              const corner = f.corners[ci];
              const t1 = [0, 0, 0], t2 = [0, 0, 0];
              t1[bAxis] = corner[bAxis] === 1 ? 1 : -1;
              t2[cAxis] = corner[cAxis] === 1 ? 1 : -1;
              const s1 = solidAt(nx + t1[0], ny + t1[1], nz + t1[2]);
              const s2 = solidAt(nx + t2[0], ny + t2[1], nz + t2[2]);
              const cc = solidAt(nx + t1[0] + t2[0], ny + t1[1] + t2[1], nz + t1[2] + t2[2]);
              aos[ci] = (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
            }
          }
          function solidAt(lx, ly, lz) {
            const bid = getB(lx, ly, lz);
            return bid !== 0 && BLOCKS[bid].aoSolid ? 1 : 0;
          }

          const corners = f.corners.map(c => [x + c[0], y + c[1], z + c[2]]);
          const light = f.corners.map((c, ci) => em ? 1.0 : f.shade * AO_FACTOR[aos[ci]]);
          pushQuad(buf, corners, f.uvs, uv, light, sky, block, em, aos);
        }
      }
    }
  }

  const result = {};
  for (const p of PASSES) {
    const b = bufs[p];
    if (b.i.length) result[p] = { verts: new Float32Array(b.v), idx: new Uint32Array(b.i) };
  }
  return Object.keys(result).length ? result : null;
}
