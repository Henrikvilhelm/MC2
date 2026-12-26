// chunk.js — chunk-data + mesh-generering (ren data, ingen WebGL — kan testes headless)

import { BLOCKS, B } from './blocks.js';
import { tileUV } from './textures.js';

export const CHUNK = 16;
export const WORLD_H = 64;
export const SEA_LEVEL = 28;

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.blocks = new Uint8Array(CHUNK * CHUNK * WORLD_H);
    this.light = new Uint8Array(CHUNK * CHUNK * WORLD_H);
    this.generated = false;
    this.dirty = true;       // skal meshes igen
    this.meshData = null;    // {opaque:{verts,idx}, water:{verts,idx}}
    this.glMesh = null;      // {opaque:{vao,count}, water:{vao,count}} (sættes af renderer)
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
}

// ---- Face-tabel: 4 hjørner i CCW-rækkefølge set udefra, med UV og tangent-akser til AO ----
// hjørne-koordinater er 0/1 relativt til blokkens min-hjørne
export const FACES = [
  { n: [1, 0, 0], shade: 0.72, tile: 'side', corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], uvs: [[0, 1], [0, 0], [1, 0], [1, 1]] },
  { n: [-1, 0, 0], shade: 0.72, tile: 'side', corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], uvs: [[0, 1], [0, 0], [1, 0], [1, 1]] },
  { n: [0, 1, 0], shade: 1.00, tile: 'top', corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [0, -1, 0], shade: 0.50, tile: 'bottom', corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [0, 0, 1], shade: 0.86, tile: 'side', corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], uvs: [[0, 1], [0, 0], [1, 0], [1, 1]] },
  { n: [0, 0, -1], shade: 0.86, tile: 'side', corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], uvs: [[0, 1], [0, 0], [1, 0], [1, 1]] },
];
const AO_FACTOR = [0.55, 0.72, 0.86, 1.0];

// Opløste tile-indeks pr. blok (lazy cache)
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

// Genererer mesh-data for en chunk. Kræver at alle 8 nabo-chunks findes (ellers bruges luft).
// Returnerer {opaque:{verts:Float32Array, idx:Uint32Array}, water:{...}} eller null hvis tom.
export function generateMeshData(world, chunk, tileIndex) {
  const tiles = blockTiles(tileIndex);
  const neighbors = [];
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++)
      neighbors.push(world.getChunk(chunk.cx + dx, chunk.cz + dz));

  const getB = (lx, y, lz) => {
    if (y < 0 || y >= WORLD_H) return 0;
    const cx = lx < 0 ? -1 : lx >= CHUNK ? 1 : 0;
    const cz = lz < 0 ? -1 : lz >= CHUNK ? 1 : 0;
    const c = neighbors[(cz + 1) * 3 + (cx + 1)];
    if (!c || !c.generated) return 0;
    return c.blocks[(lx - cx * CHUNK) + CHUNK * (lz - cz * CHUNK) + CHUNK * CHUNK * y];
  };
  const getL = (lx, y, lz) => {
    if (y < 0) return 0;
    if (y >= WORLD_H) return 15;
    const cx = lx < 0 ? -1 : lx >= CHUNK ? 1 : 0;
    const cz = lz < 0 ? -1 : lz >= CHUNK ? 1 : 0;
    const c = neighbors[(cz + 1) * 3 + (cx + 1)];
    if (!c || !c.generated) return 15;
    return c.light[(lx - cx * CHUNK) + CHUNK * (lz - cz * CHUNK) + CHUNK * CHUNK * y];
  };

  const oVerts = [], oIdx = [], wVerts = [], wIdx = [], gVerts = [], gIdx = [];

  for (let y = 0; y < WORLD_H; y++) {
    for (let z = 0; z < CHUNK; z++) {
      for (let x = 0; x < CHUNK; x++) {
        const id = chunk.blocks[Chunk.idx(x, y, z)];
        if (id === 0) continue;
        const def = BLOCKS[id];
        const isWater = def.liquid;
        const isGlass = !!def.transparent && !def.liquid;
        const verts = isWater ? wVerts : isGlass ? gVerts : oVerts;
        const indices = isWater ? wIdx : isGlass ? gIdx : oIdx;
        const bt = tiles[id];

        for (let fi = 0; fi < 6; fi++) {
          const f = FACES[fi];
          const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
          const nid = getB(nx, ny, nz);
          if (nid !== 0) {
            const ndef = BLOCKS[nid];
            if (ndef.opaque) continue;                       // skjult bag kompakt blok
            if (isWater && ndef.liquid) continue;            // vand mod vand
            if (id === nid && id === B.GLASS) continue;      // glas mod glas
          }
          const tileIdx = bt[f.tile];
          const uv = tileUV(tileIdx);
          const axis = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
          const bAxis = (axis + 1) % 3, cAxis = (axis + 2) % 3;
          const sky = def.emissive ? 1 : getL(nx, ny, nz) / 15;
          const em = def.emissive ? 1 : 0;

          // AO pr. hjørne
          const aos = [3, 3, 3, 3];
          if (!isWater && !isGlass && !def.emissive) {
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

          const base = verts.length / 8;
          for (let ci = 0; ci < 4; ci++) {
            const corner = f.corners[ci];
            const light = def.emissive ? 1.0 : f.shade * AO_FACTOR[aos[ci]];
            verts.push(
              x + corner[0], y + corner[1], z + corner[2],
              uv.u0 + (uv.u1 - uv.u0) * f.uvs[ci][0],
              uv.v0 + (uv.v1 - uv.v0) * f.uvs[ci][1],
              light, sky, em
            );
          }
          // Vælg diagonal der forbinder parret med lavest AO-sum (undgår anisotropi-artefakt)
          if (aos[0] + aos[2] > aos[1] + aos[3]) {
            indices.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
          } else {
            indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
      }
    }
  }

  const result = {};
  if (oIdx.length) result.opaque = { verts: new Float32Array(oVerts), idx: new Uint32Array(oIdx) };
  if (wIdx.length) result.water = { verts: new Float32Array(wVerts), idx: new Uint32Array(wIdx) };
  if (gIdx.length) result.glass = { verts: new Float32Array(gVerts), idx: new Uint32Array(gIdx) };
  return (oIdx.length || wIdx.length || gIdx.length) ? result : null;
}
