// renderer.js — WebGL2 renderer: chunks, sky (sol/måne/stjerner), skyer, vand, glas,
// partikler, blok-highlight, crack-overlay og hånden med valgt blok.

import { mat4, vec3, clamp, lerp, smoothstep } from './math.js';
import { createProgram, createTexture } from './glutil.js';
import { CHUNK, WORLD_H, FACES } from './chunk.js';
import { BLOCKS } from './blocks.js';
import { tileUV, ATLAS_COLS } from './textures.js';
import { makeRNG } from './noise.js';

const CHUNK_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;
layout(location=2) in float aLight;
layout(location=3) in float aSky;
layout(location=4) in float aEm;
layout(location=5) in float aBlock;
uniform mat4 uViewProj;
uniform vec3 uOffset;
out vec2 vUV; out float vLight; out float vSky; out float vEm; out float vBlock; out vec3 vWorld;
void main() {
  vec3 w = aPos + uOffset;
  vWorld = w;
  gl_Position = uViewProj * vec4(w, 1.0);
  vUV = aUV; vLight = aLight; vSky = aSky; vEm = aEm; vBlock = aBlock;
}`;

const CHUNK_FS = `#version 300 es
precision highp float;
in vec2 vUV; in float vLight; in float vSky; in float vEm; in float vBlock; in vec3 vWorld;
uniform sampler2D uAtlas;
uniform float uDay;
uniform vec3 uFogColor;
uniform float uFogNear, uFogFar;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uWave;     // bølge-hastighed (0 = ingen animation)
uniform vec3 uTint;
uniform float uTintAmt;
uniform float uAlpha;
out vec4 outColor;
void main() {
  vec2 uv = vUV;
  if (uWave > 0.001) {
    uv.x += sin(uTime * 1.6 * uWave + vWorld.x * 0.8 + vWorld.z * 0.5) * 0.0035 * uWave;
    uv.y += cos(uTime * 1.3 * uWave + vWorld.z * 0.7 + vWorld.x * 0.4) * 0.0028 * uWave;
  }
  vec4 tex = texture(uAtlas, uv);
  if (uAlpha > 0.99 && tex.a < 0.5) discard;  // alpha-test kun i opaque-pass
  float sun = mix(0.20, 1.0, uDay);
  float br = vLight * (max(vSky * sun, vBlock) + 0.04);
  br = mix(br, 1.0, vEm);
  vec3 col = tex.rgb * br;
  col = mix(col, uTint, uTintAmt);
  float dist = length(vWorld - uCamPos);
  float fog = smoothstep(uFogNear, uFogFar, dist);
  col = mix(col, uFogColor, fog);
  outColor = vec4(col, uAlpha * tex.a);
}`;

const SKY_VS = `#version 300 es
layout(location=0) in vec2 aPos;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
out vec3 vDir;
void main() {
  vec4 p = uInvViewProj * vec4(aPos, 1.0, 1.0);
  vDir = p.xyz / p.w - uCamPos;
  gl_Position = vec4(aPos, 0.99999, 1.0);
}`;

const SKY_FS = `#version 300 es
precision highp float;
in vec3 vDir;
uniform vec3 uSunDir;
uniform float uDay;
uniform float uTime;
uniform float uDim;   // 0=overworld, 1=nether, 2=end
out vec4 outColor;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -1.0, 1.0);

  if (uDim > 0.5 && uDim < 1.5) {
    // Nether: mørkerød tåge-gradient, ingen sol/stjerner
    vec3 top = vec3(0.04, 0.008, 0.008);
    vec3 hor = vec3(0.30, 0.05, 0.03);
    float t = pow(clamp(h, 0.0, 1.0), 0.6);
    vec3 col = mix(hor, top, t);
    if (h < 0.0) col = hor * 0.65;
    outColor = vec4(col, 1.0);
    return;
  }
  if (uDim > 1.5) {
    // End: næsten sort med svage stjerner
    vec3 col = mix(vec3(0.035, 0.035, 0.055), vec3(0.004, 0.004, 0.010), clamp(h, 0.0, 1.0));
    if (h > 0.02) {
      vec3 sp = floor(d * 220.0);
      float r = hash(sp);
      float star = step(0.9975, r);
      col += vec3(star * 0.5 * smoothstep(0.02, 0.25, h));
    }
    outColor = vec4(col, 1.0);
    return;
  }

  vec3 dayZen = vec3(0.30, 0.52, 0.95), dayHor = vec3(0.72, 0.84, 1.0);
  vec3 nightZen = vec3(0.008, 0.010, 0.035), nightHor = vec3(0.025, 0.035, 0.09);
  vec3 setHor = vec3(0.95, 0.42, 0.14);
  float day = uDay;
  vec3 zen = mix(nightZen, dayZen, day);
  vec3 hor = mix(nightHor, dayHor, day);
  float sunH = uSunDir.y;
  float sunset = exp(-abs(sunH) * 6.0) * smoothstep(-0.30, 0.10, sunH + 0.15);
  hor = mix(hor, setHor, clamp(sunset, 0.0, 1.0) * 0.85);
  zen = mix(zen, setHor * 0.6, clamp(sunset, 0.0, 1.0) * 0.35);
  float t = pow(clamp(h, 0.0, 1.0), 0.55);
  vec3 col = mix(hor, zen, t);
  if (h < 0.0) col = mix(hor, hor * 0.55, clamp(-h * 3.0, 0.0, 1.0));
  // Sol
  float sd = dot(d, uSunDir);
  col += vec3(1.0, 0.95, 0.80) * smoothstep(0.9973, 0.9990, sd) * 1.3;
  col += vec3(1.0, 0.88, 0.65) * pow(max(sd, 0.0), 300.0) * 0.35;
  // Måne
  float md = dot(d, -uSunDir);
  float moon = smoothstep(0.9974, 0.9990, md) * (1.0 - day);
  col += vec3(0.85, 0.90, 1.0) * moon * 0.85;
  col += vec3(0.4, 0.45, 0.6) * pow(max(md, 0.0), 200.0) * (1.0 - day) * 0.25;
  // Stjerner
  if (day < 0.7 && h > 0.02) {
    vec3 sp = floor(d * 220.0);
    float r = hash(sp);
    float star = step(0.9972, r);
    float tw = 0.65 + 0.35 * sin(uTime * 2.5 + r * 100.0);
    col += vec3(star * tw * (1.0 - day) * smoothstep(0.02, 0.25, h));
  }
  outColor = vec4(col, 1.0);
}`;

const LINE_VS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uViewProj;
uniform mat4 uModel;
void main() { gl_Position = uViewProj * uModel * vec4(aPos, 1.0); }`;

const LINE_FS = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() { outColor = uColor; }`;

const PART_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aTile;
layout(location=2) in float aSize;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uScale;
out vec2 vTile; out float vDist;
void main() {
  gl_Position = uViewProj * vec4(aPos, 1.0);
  float d = length(aPos - uCamPos);
  gl_PointSize = clamp(aSize * uScale / max(d, 0.2), 1.0, 48.0);
  vTile = aTile;
  vDist = d;
}`;

const PART_FS = `#version 300 es
precision highp float;
in vec2 vTile; in float vDist;
uniform sampler2D uAtlas;
uniform float uTileSize;
uniform vec3 uFogColor;
uniform float uFogNear, uFogFar;
uniform float uBrightness;
out vec4 outColor;
void main() {
  vec2 uv = vTile + gl_PointCoord * uTileSize;
  vec4 t = texture(uAtlas, uv);
  if (t.a < 0.5) discard;
  float fog = smoothstep(uFogNear, uFogFar, vDist);
  vec3 c = mix(t.rgb * uBrightness, uFogColor, fog);
  outColor = vec4(c, 1.0);
}`;

const CUBE_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;
layout(location=2) in float aShade;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec2 vUV; out float vShade; out vec3 vWorld;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  gl_Position = uViewProj * w;
  vUV = aUV; vShade = aShade;
}`;

const CUBE_FS = `#version 300 es
precision highp float;
in vec2 vUV; in float vShade; in vec3 vWorld;
uniform sampler2D uAtlas;
uniform float uBrightness;
uniform float uAlpha;
uniform float uHurt;
uniform vec3 uFogColor;
uniform float uFogNear, uFogFar;
uniform vec3 uCamPos;
uniform float uFogEnabled;
out vec4 outColor;
void main() {
  vec4 t = texture(uAtlas, vUV);
  if (t.a < 0.1) discard;
  vec3 c = t.rgb * vShade * uBrightness;
  c = mix(c, vec3(0.85, 0.15, 0.15), uHurt);
  if (uFogEnabled > 0.5) {
    float fog = smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos));
    c = mix(c, uFogColor, fog);
  }
  outColor = vec4(c, t.a * uAlpha);
}`;

const CLOUD_VS = `#version 300 es
layout(location=0) in vec2 aXZ;
uniform mat4 uViewProj;
uniform vec3 uOrigin;
out vec2 vWorldXZ; out vec3 vWorld;
void main() {
  vec3 w = vec3(uOrigin.x + aXZ.x, uOrigin.y, uOrigin.z + aXZ.y);
  vWorld = w; vWorldXZ = w.xz;
  gl_Position = uViewProj * vec4(w, 1.0);
}`;

const CLOUD_FS = `#version 300 es
precision highp float;
in vec2 vWorldXZ; in vec3 vWorld;
uniform sampler2D uCloud;
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uFogColor;
uniform vec3 uCamPos;
uniform float uFogNear, uFogFar;
uniform float uAlpha;
out vec4 outColor;
void main() {
  vec2 uv = vWorldXZ * 0.011 + vec2(uTime * 0.004, uTime * 0.0018);
  float a = texture(uCloud, uv).a;
  if (a < 0.03) discard;
  float d = length(vWorld - uCamPos);
  float fog = smoothstep(uFogNear, uFogFar, d);
  vec3 c = mix(uColor, uFogColor, fog * 0.85);
  outColor = vec4(c, a * uAlpha * (1.0 - fog * 0.6));
}`;

// ---- CPU-spejl af skyens horisontfarve (til tåge) ----
export function skyHorizonColor(sunDirY, day, dim = 0) {
  if (dim === 1) return [0.30, 0.05, 0.03];       // nether
  if (dim === 2) return [0.035, 0.035, 0.055];    // end
  const nightHor = [0.025, 0.035, 0.09], dayHor = [0.72, 0.84, 1.0], setHor = [0.95, 0.42, 0.14];
  let hor = [0, 1, 2].map(i => lerp(nightHor[i], dayHor[i], day));
  const sunset = Math.exp(-Math.abs(sunDirY) * 6) * smoothstep(-0.30, 0.10, sunDirY + 0.15);
  const k = clamp(sunset, 0, 1) * 0.85;
  hor = [0, 1, 2].map(i => lerp(hor[i], setHor[i], k));
  return hor;
}

function makeCloudCanvas() {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const rng = makeRNG(4242);
  ctx.clearRect(0, 0, S, S);
  // Bløde hvide klatter der også wrapper over kanter (tegn 9 forskudte kopier)
  for (let i = 0; i < 15; i++) {
    const x = rng() * S, y = rng() * S, r = 5 + rng() * 11;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const g = ctx.createRadialGradient(x + ox * S, y + oy * S, 0, x + ox * S, y + oy * S, r);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + ox * S, y + oy * S, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return cv;
}

// Bygger enheds-kube (centreret om origo) med givne tiles; attributter: pos(3), uv(2), shade(1)
// faceTiles: valgfri array med 6 tile-indeks (FACES-rækkefølge: +X,-X,+Y,-Y,+Z,-Z) der overrider pr. face
function buildCubeData(tiles, faceTiles) {
  const verts = [], idx = [];
  for (let fi = 0; fi < FACES.length; fi++) {
    const f = FACES[fi];
    const tileIdx = (faceTiles && faceTiles[fi] !== undefined) ? faceTiles[fi] : (tiles[f.tile] ?? tiles.side);
    const uv = tileUV(tileIdx);
    const base = verts.length / 6;
    for (let ci = 0; ci < 4; ci++) {
      const c = f.corners[ci];
      verts.push(
        c[0] - 0.5, c[1] - 0.5, c[2] - 0.5,
        uv.u0 + (uv.u1 - uv.u0) * f.uvs[ci][0],
        uv.v0 + (uv.v1 - uv.v0) * f.uvs[ci][1],
        f.shade
      );
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
}

// Frustum-planer fra view-proj (column-major)
function extractFrustum(m) {
  const planes = [];
  const row = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]];
  const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
  const add = (a, b, sign) => {
    const p = [a[0] + sign * b[0], a[1] + sign * b[1], a[2] + sign * b[2], a[3] + sign * b[3]];
    const l = Math.hypot(p[0], p[1], p[2]) || 1;
    planes.push([p[0] / l, p[1] / l, p[2] / l, p[3] / l]);
  };
  add(r3, r0, 1); add(r3, r0, -1);   // left, right
  add(r3, r1, 1); add(r3, r1, -1);   // bottom, top
  add(r3, r2, 1); add(r3, r2, -1);   // near, far
  return planes;
}

function aabbInFrustum(planes, min, max) {
  for (const p of planes) {
    const px = p[0] >= 0 ? max[0] : min[0];
    const py = p[1] >= 0 ? max[1] : min[1];
    const pz = p[2] >= 0 ? max[2] : min[2];
    if (p[0] * px + p[1] * py + p[2] * pz + p[3] < 0) return false;
  }
  return true;
}

export class Renderer {
  constructor(canvas, atlas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) throw new Error('WebGL2 understøttes ikke i denne browser');
    this.gl = gl;
    this.atlas = atlas;
    this.atlasTex = createTexture(gl, atlas.canvas, { nearest: true });
    this.cloudTex = createTexture(gl, makeCloudCanvas(), { nearest: false, repeat: true });

    this.chunkProg = createProgram(gl, CHUNK_VS, CHUNK_FS, 'chunk');
    this.skyProg = createProgram(gl, SKY_VS, SKY_FS, 'sky');
    this.lineProg = createProgram(gl, LINE_VS, LINE_FS, 'line');
    this.partProg = createProgram(gl, PART_VS, PART_FS, 'part');
    this.cubeProg = createProgram(gl, CUBE_VS, CUBE_FS, 'cube');
    this.cloudProg = createProgram(gl, CLOUD_VS, CLOUD_FS, 'cloud');

    // Statisk geometri
    this.skyVao = this.makeVao(new Float32Array([-1, -1, 3, -1, -1, 3]), 2);
    this.cloudVao = this.makeVao(new Float32Array([
      -300, -300, 300, -300, 300, 300,
      -300, -300, 300, 300, -300, 300,
    ]), 2);
    // Highlight: 12 kanter af enhedskube
    const e = [];
    const c = [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
               [-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]];
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [a, b] of edges) e.push(...c[a], ...c[b]);
    this.lineVao = this.makeVao(new Float32Array(e), 3);
    this.lineCount = e.length / 3;

    // Partikel-buffer (dynamisk)
    this.partVao = gl.createVertexArray();
    gl.bindVertexArray(this.partVao);
    this.partVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partVbo);
    gl.bufferData(gl.ARRAY_BUFFER, 6 * 4 * 512, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    gl.bindVertexArray(null);

    // Cube-meshes cache: blockId -> {vao, count}; crack stages; hand
    this.cubeCache = new Map();
    this.crackMeshes = null;

    this.particles = [];
    this.viewProj = mat4.create();
    this.invViewProj = mat4.create();
    this.proj = mat4.create();
    this.view = mat4.create();
    this.fov = 75 * Math.PI / 180;
    this.thirdPerson = false;

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
  }

  makeVao(data, components) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, components, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return vao;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(this.canvas.clientWidth * dpr);
    const h = Math.floor(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  // ---- Chunk GL-upload ----
  uploadChunk(chunk) {
    const gl = this.gl;
    this.disposeChunk(chunk);
    const m = chunk.meshData;
    const gm = {};
    if (m) {
      for (const kind of ['opaque', 'water', 'glass', 'lava', 'portal', 'endportal']) {
        const d = m[kind];
        if (!d) continue;
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, d.verts, gl.STATIC_DRAW);
        const ibo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.idx, gl.STATIC_DRAW);
        const STRIDE = 36; // 9 floats
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, STRIDE, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, STRIDE, 20);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, STRIDE, 24);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, STRIDE, 28);
        gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, STRIDE, 32);
        gm[kind] = { vao, count: d.idx.length, vbo, ibo };
      }
    }
    gl.bindVertexArray(null);
    chunk.glMesh = gm;
    chunk.needsUpload = false;
  }

  disposeChunk(chunk) {
    const gl = this.gl;
    if (!chunk.glMesh) return;
    for (const kind of Object.keys(chunk.glMesh)) {
      const m = chunk.glMesh[kind];
      gl.deleteVertexArray(m.vao);
      gl.deleteBuffer(m.vbo);
      gl.deleteBuffer(m.ibo);
    }
    chunk.glMesh = null;
  }

  // ---- Kube-mesh til hånd/crack (cachet pr. blok) ----
  getCubeMesh(key, tiles) {
    if (this.cubeCache.has(key)) return this.cubeCache.get(key);
    const gl = this.gl;
    const data = buildCubeData(tiles);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.verts, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.idx, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    gl.bindVertexArray(null);
    const mesh = { vao, count: data.idx.length };
    this.cubeCache.set(key, mesh);
    return mesh;
  }

  getBlockCube(blockId) {
    const def = BLOCKS[blockId];
    const ti = this.atlas.tileIndex;
    return this.getCubeMesh('block' + blockId, {
      top: ti[def.tiles.top], side: ti[def.tiles.side], bottom: ti[def.tiles.bottom],
    });
  }

  getCrackMesh(stage) {
    const ti = this.atlas.tileIndex;
    const t = ti['crack' + stage];
    return this.getCubeMesh('crack' + stage, { top: t, side: t, bottom: t });
  }

  // Mob-del mesh (cachet pr. type+del)
  getMobMesh(mobType, partIndex, part) {
    const key = 'mob:' + mobType + ':' + partIndex;
    if (this.cubeCache.has(key)) return this.cubeCache.get(key);
    const ti = this.atlas.tileIndex;
    const t = ti[part.tile] ?? 0;
    let faceTiles = null;
    if (part.faceTile) {
      faceTiles = [t, t, t, t, t, ti[part.faceTile] ?? t]; // front = -Z = index 5
    }
    const data = buildCubeData({ top: t, side: t, bottom: t }, faceTiles);
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.verts, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.idx, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    gl.bindVertexArray(null);
    const mesh = { vao, count: data.idx.length };
    this.cubeCache.set(key, mesh);
    return mesh;
  }

  // ---- Partikler ----
  spawnTileParticles(x, y, z, tileIdx, count = 14, spread = 0.5) {
    const uv = tileUV(tileIdx);
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 500) break;
      this.particles.push({
        pos: [x + (Math.random() - 0.5) * spread * 2, y + (Math.random() - 0.5) * spread * 2, z + (Math.random() - 0.5) * spread * 2],
        vel: [(Math.random() - 0.5) * 3.5, Math.random() * 3.5 + 1, (Math.random() - 0.5) * 3.5],
        life: 0.5 + Math.random() * 0.7,
        maxLife: 1.2,
        u: uv.u0, v: uv.v0,
        size: 0.10 + Math.random() * 0.08,
      });
    }
  }

  spawnBreakParticles(wx, wy, wz, blockId, count = 14) {
    const def = BLOCKS[blockId];
    const tileIdx = this.atlas.tileIndex[def.tiles.side] ?? 0;
    this.spawnTileParticles(wx + 0.5, wy + 0.5, wz + 0.5, tileIdx, count, 0.5);
  }

  updateParticles(dt, world) {
    const ps = this.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps.splice(i, 1); continue; }
      p.vel[1] -= 18 * dt;
      p.pos[0] += p.vel[0] * dt;
      p.pos[1] += p.vel[1] * dt;
      p.pos[2] += p.vel[2] * dt;
      // Simpel ground-kollision
      const bx = Math.floor(p.pos[0]), by = Math.floor(p.pos[1]), bz = Math.floor(p.pos[2]);
      const id = world.getBlock(bx, by, bz);
      if (id && BLOCKS[id].solid) {
        p.pos[1] = by + 1.001;
        p.vel[1] = 0;
        p.vel[0] *= 0.6; p.vel[2] *= 0.6;
      }
    }
  }

  // ---- Hoved-render ----
  render(game) {
    const gl = this.gl;
    const { world, player } = game;
    this.resize();
    const W = this.canvas.width, H = this.canvas.height;
    const aspect = W / H;

    // Frigiv aflæssede chunks
    while (world.unloadedQueue.length) this.disposeChunk(world.unloadedQueue.pop());

    // Kamera
    const eye = player.getEye();
    const dir = player.getLookDir();
    let camPos = [eye[0], eye[1], eye[2]];
    let lookDir = [dir[0], dir[1], dir[2]];
    if (this.thirdPerson) {
      const back = [-dir[0], -dir[1], -dir[2]];
      const hit = world.raycast(eye, back, 4.2);
      const dist = hit ? Math.max(0.5, hit.t - 0.25) : 4.2;
      camPos = [eye[0] + back[0] * dist, eye[1] + back[1] * dist, eye[2] + back[2] * dist];
    }
    const fov = this.fov + (game.sprinting ? 0.12 : 0);
    mat4.perspective(this.proj, fov, aspect, 0.08, 1200);
    mat4.lookAt(this.view, camPos, [camPos[0] + lookDir[0], camPos[1] + lookDir[1], camPos[2] + lookDir[2]], [0, 1, 0]);
    mat4.multiply(this.viewProj, this.proj, this.view);
    mat4.invert(this.invViewProj, this.viewProj);
    const frustum = extractFrustum(this.viewProj);

    // Sky-parametre fra spillet
    const { sunDir, day, timeOfDay, fogNear, fogFar } = game.sky;
    const dimNum = game.dim === 'nether' ? 1 : game.dim === 'end' ? 2 : 0;
    const fogColor = skyHorizonColor(sunDir[1], day, dimNum);

    gl.clearColor(fogColor[0], fogColor[1], fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // --- Sky ---
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    const sp = this.skyProg;
    gl.useProgram(sp.prog);
    gl.uniformMatrix4fv(sp.uniforms.uInvViewProj, false, this.invViewProj);
    gl.uniform3fv(sp.uniforms.uCamPos, camPos);
    gl.uniform3fv(sp.uniforms.uSunDir, sunDir);
    gl.uniform1f(sp.uniforms.uDay, day);
    gl.uniform1f(sp.uniforms.uTime, game.elapsed);
    gl.uniform1f(sp.uniforms.uDim, dimNum);
    gl.bindVertexArray(this.skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);

    // --- Chunks (opaque) ---
    const cp = this.chunkProg;
    gl.useProgram(cp.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(cp.uniforms.uAtlas, 0);
    gl.uniformMatrix4fv(cp.uniforms.uViewProj, false, this.viewProj);
    gl.uniform1f(cp.uniforms.uDay, day);
    gl.uniform3fv(cp.uniforms.uFogColor, fogColor);
    gl.uniform1f(cp.uniforms.uFogNear, fogNear);
    gl.uniform1f(cp.uniforms.uFogFar, fogFar);
    gl.uniform3fv(cp.uniforms.uCamPos, camPos);
    gl.uniform1f(cp.uniforms.uTime, game.elapsed);
    gl.uniform1f(cp.uniforms.uWave, 0);
    gl.uniform3f(cp.uniforms.uTint, 0, 0, 0);
    gl.uniform1f(cp.uniforms.uTintAmt, 0);
    gl.uniform1f(cp.uniforms.uAlpha, 1);

    const pcx = Math.floor(player.pos[0] / CHUNK), pcz = Math.floor(player.pos[2] / CHUNK);
    const rd = game.renderDist;
    const visible = [];
    for (const chunk of world.chunks.values()) {
      if (Math.abs(chunk.cx - pcx) > rd || Math.abs(chunk.cz - pcz) > rd) continue;
      if (chunk.needsUpload) this.uploadChunk(chunk);
      if (!chunk.glMesh) continue;
      const min = [chunk.cx * CHUNK, 0, chunk.cz * CHUNK];
      const max = [chunk.cx * CHUNK + CHUNK, WORLD_H, chunk.cz * CHUNK + CHUNK];
      if (!aabbInFrustum(frustum, min, max)) continue;
      visible.push(chunk);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    for (const chunk of visible) {
      const m = chunk.glMesh.opaque;
      if (!m) continue;
      gl.uniform3f(cp.uniforms.uOffset, chunk.cx * CHUNK, 0, chunk.cz * CHUNK);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }

    // --- Mobs ---
    if (game.mobs && game.mobs.mobs.length) {
      const cup = this.cubeProg;
      gl.useProgram(cup.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform1i(cup.uniforms.uAtlas, 0);
      gl.uniformMatrix4fv(cup.uniforms.uViewProj, false, this.viewProj);
      gl.uniform1f(cup.uniforms.uFogEnabled, 1);
      gl.uniform3fv(cup.uniforms.uFogColor, fogColor);
      gl.uniform1f(cup.uniforms.uFogNear, fogNear);
      gl.uniform1f(cup.uniforms.uFogFar, fogFar);
      gl.uniform3fv(cup.uniforms.uCamPos, camPos);
      gl.uniform1f(cup.uniforms.uAlpha, 1);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      const maxD2 = (rd * 16 + 24) * (rd * 16 + 24);
      for (const mob of game.mobs.mobs) {
        const ddx = mob.pos[0] - camPos[0], ddz = mob.pos[2] - camPos[2];
        if (ddx * ddx + ddz * ddz > maxD2) continue;
        // Lys på mob'ens position (samme formel som chunk-shaderen)
        const lx = Math.floor(mob.pos[0]), ly = Math.floor(mob.pos[1] + mob.def.height * 0.5), lz = Math.floor(mob.pos[2]);
        const sky = world.getLight(lx, ly, lz) / 15;
        const bl = world.getBlockLight(lx, ly, lz) / 15;
        const sun = 0.20 + 0.80 * day;
        const br = Math.max(0.10, Math.max(sky * sun, bl) + 0.04);
        gl.uniform1f(cup.uniforms.uBrightness, br);
        gl.uniform1f(cup.uniforms.uHurt, mob.hurtTime > 0 ? 0.55 : 0);
        const base = mat4.create();
        mat4.translate(base, base, mob.pos[0], mob.pos[1], mob.pos[2]);
        mat4.rotateY(base, base, mob.yaw);
        for (let pi = 0; pi < mob.def.parts.length; pi++) {
          const part = mob.def.parts[pi];
          const mesh = this.getMobMesh(mob.type, pi, part);
          const m = mat4.create();
          mat4.copy(m, base);
          if (part.leg !== undefined || part.arm) {
            // Rotér om pivot (hofte/skulder = øverste kant af kassen)
            const pivY = part.off[1] + part.size[1] / 2;
            let rot;
            if (part.leg !== undefined) rot = Math.sin(mob.walkPhase + (part.leg ? Math.PI : 0)) * 0.55 * mob.moveAmount;
            else rot = (part.armAngle ?? 1.25) + Math.sin(mob.walkPhase * 0.7) * 0.08;
            mat4.translate(m, m, part.off[0], pivY, part.off[2]);
            mat4.rotateX(m, m, rot);
            mat4.translate(m, m, 0, part.off[1] - pivY, 0);
          } else {
            mat4.translate(m, m, part.off[0], part.off[1], part.off[2]);
          }
          mat4.scale(m, m, part.size[0], part.size[1], part.size[2]);
          gl.uniformMatrix4fv(cup.uniforms.uModel, false, m);
          gl.bindVertexArray(mesh.vao);
          gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
        }
      }
      gl.uniform1f(cup.uniforms.uHurt, 0);
      gl.uniform1f(cup.uniforms.uFogEnabled, 0);
    }

    // --- Skyer (kun i overworld) ---
    if (dimNum === 0) {
    const clp = this.cloudProg;
    gl.useProgram(clp.prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.cloudTex);
    gl.uniform1i(clp.uniforms.uCloud, 1);
    gl.uniformMatrix4fv(clp.uniforms.uViewProj, false, this.viewProj);
    gl.uniform3f(clp.uniforms.uOrigin, Math.round(camPos[0] / 32) * 32, 74, Math.round(camPos[2] / 32) * 32);
    gl.uniform1f(clp.uniforms.uTime, game.elapsed);
    const cloudCol = [lerp(0.25, 1.0, day), lerp(0.28, 1.0, day), lerp(0.35, 1.0, day)];
    gl.uniform3fv(clp.uniforms.uColor, cloudCol);
    gl.uniform3fv(clp.uniforms.uFogColor, fogColor);
    gl.uniform3fv(clp.uniforms.uCamPos, camPos);
    gl.uniform1f(clp.uniforms.uFogNear, fogNear);
    gl.uniform1f(clp.uniforms.uFogFar, fogFar);
    gl.uniform1f(clp.uniforms.uAlpha, 0.75);
    gl.bindVertexArray(this.cloudVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.CULL_FACE);
    }

    // --- Transparente passes (vand, glas, lava, portaler) ---
    gl.useProgram(cp.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);   // så vand/glas også ses indefra
    const passConfigs = [
      { name: 'water', wave: 1, tint: [0.10, 0.25, 0.55], tintAmt: 0.28, alpha: 0.78 },
      { name: 'glass', wave: 0, tint: [0, 0, 0], tintAmt: 0, alpha: 0.45 },
      { name: 'lava', wave: 0.5, tint: [1.0, 0.45, 0.1], tintAmt: 0.20, alpha: 0.96 },
      { name: 'portal', wave: 2.2, tint: [0.55, 0.2, 0.9], tintAmt: 0.30, alpha: 0.85 },
      { name: 'endportal', wave: 1.5, tint: [0.2, 0.9, 0.8], tintAmt: 0.30, alpha: 0.85 },
    ];
    for (const cfg of passConfigs) {
      gl.uniform1f(cp.uniforms.uWave, cfg.wave);
      gl.uniform3fv(cp.uniforms.uTint, cfg.tint);
      gl.uniform1f(cp.uniforms.uTintAmt, cfg.tintAmt);
      gl.uniform1f(cp.uniforms.uAlpha, cfg.alpha);
      for (const chunk of visible) {
        const m = chunk.glMesh[cfg.name];
        if (!m) continue;
        gl.uniform3f(cp.uniforms.uOffset, chunk.cx * CHUNK, 0, chunk.cz * CHUNK);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
      }
    }
    gl.uniform1f(cp.uniforms.uWave, 0);
    gl.uniform1f(cp.uniforms.uTintAmt, 0);
    gl.uniform1f(cp.uniforms.uAlpha, 1);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);

    // --- Partikler ---
    if (this.particles.length) {
      const pp = this.partProg;
      gl.useProgram(pp.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform1i(pp.uniforms.uAtlas, 0);
      gl.uniformMatrix4fv(pp.uniforms.uViewProj, false, this.viewProj);
      gl.uniform3fv(pp.uniforms.uCamPos, camPos);
      gl.uniform1f(pp.uniforms.uScale, H / (2 * Math.tan(fov / 2)));
      gl.uniform1f(pp.uniforms.uTileSize, 1 / ATLAS_COLS);
      gl.uniform3fv(pp.uniforms.uFogColor, fogColor);
      gl.uniform1f(pp.uniforms.uFogNear, fogNear);
      gl.uniform1f(pp.uniforms.uFogFar, fogFar);
      gl.uniform1f(pp.uniforms.uBrightness, 0.55 + 0.45 * day);
      const data = new Float32Array(this.particles.length * 6);
      this.particles.forEach((p, i) => {
        data[i * 6] = p.pos[0]; data[i * 6 + 1] = p.pos[1]; data[i * 6 + 2] = p.pos[2];
        data[i * 6 + 3] = p.u; data[i * 6 + 4] = p.v; data[i * 6 + 5] = p.size;
      });
      gl.bindVertexArray(this.partVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.partVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.drawArrays(gl.POINTS, 0, this.particles.length);
    }

    // --- Blok-highlight + crack-overlay ---
    if (game.targetMob) {
      const mob = game.targetMob;
      const a = mob.aabb();
      const lp = this.lineProg;
      gl.useProgram(lp.prog);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniformMatrix4fv(lp.uniforms.uViewProj, false, this.viewProj);
      const model = mat4.create();
      mat4.translate(model, model,
        (a.min[0] + a.max[0]) / 2, (a.min[1] + a.max[1]) / 2, (a.min[2] + a.max[2]) / 2);
      mat4.scale(model, model,
        (a.max[0] - a.min[0]) + 0.12, (a.max[1] - a.min[1]) + 0.12, (a.max[2] - a.min[2]) + 0.12);
      gl.uniformMatrix4fv(lp.uniforms.uModel, false, model);
      gl.uniform4f(lp.uniforms.uColor, 0.7, 0.1, 0.1, 0.6);
      gl.bindVertexArray(this.lineVao);
      gl.drawArrays(gl.LINES, 0, this.lineCount);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    if (game.target) {
      const t = game.target;
      const lp = this.lineProg;
      gl.useProgram(lp.prog);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniformMatrix4fv(lp.uniforms.uViewProj, false, this.viewProj);
      const model = mat4.create();
      mat4.translate(model, model, t.x + 0.5, t.y + 0.5, t.z + 0.5);
      mat4.scale(model, model, 1.004, 1.004, 1.004);
      gl.uniformMatrix4fv(lp.uniforms.uModel, false, model);
      gl.uniform4f(lp.uniforms.uColor, 0, 0, 0, 0.45);
      gl.bindVertexArray(this.lineVao);
      gl.drawArrays(gl.LINES, 0, this.lineCount);

      if (game.breakProgress > 0.02 && player.mode === 'survival') {
        const stage = Math.min(3, Math.floor(game.breakProgress * 4));
        const mesh = this.getCrackMesh(stage);
        const cup = this.cubeProg;
        gl.useProgram(cup.prog);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
        gl.uniform1i(cup.uniforms.uAtlas, 0);
        gl.uniformMatrix4fv(cup.uniforms.uViewProj, false, this.viewProj);
        gl.uniformMatrix4fv(cup.uniforms.uModel, false, model);
        gl.uniform1f(cup.uniforms.uBrightness, 0.9);
        gl.uniform1f(cup.uniforms.uAlpha, 0.85);
        gl.uniform1f(cup.uniforms.uFogEnabled, 0);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // --- Hånd med valgt blok (items vises som 2D-ikon i HUD, se ui.js) ---
    const item = game.inventory.selectedItem();
    if (item && item.id < 100 && BLOCKS[item.id] && !this.thirdPerson && game.state === 'playing') {
      const cup = this.cubeProg;
      const mesh = this.getBlockCube(item.id);
      gl.useProgram(cup.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform1i(cup.uniforms.uAtlas, 0);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const a = aspect;
      const ortho = mat4.create();
      mat4.ortho(ortho, -a, a, -1, 1, 0.01, 10);
      gl.uniformMatrix4fv(cup.uniforms.uViewProj, false, ortho);
      const s = Math.sin(player.swing * Math.PI);
      const model = mat4.create();
      mat4.translate(model, model, 0.60 * a / 1.4, -0.40 + s * 0.10, -1.5);
      mat4.rotateX(model, model, 0.38);
      mat4.rotateY(model, model, -0.68 + s * 0.30);
      mat4.rotateZ(model, model, 0.10 + s * 0.55);
      mat4.scale(model, model, 0.25, 0.25, 0.25);
      gl.uniformMatrix4fv(cup.uniforms.uModel, false, model);
      gl.uniform1f(cup.uniforms.uBrightness, 0.55 + 0.45 * day);
      gl.uniform1f(cup.uniforms.uAlpha, 1);
      gl.uniform1f(cup.uniforms.uFogEnabled, 0);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    }

    gl.bindVertexArray(null);
  }
}
