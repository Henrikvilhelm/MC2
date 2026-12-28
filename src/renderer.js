// renderer.js — WebGL2 renderer: chunks, sky (sol/måne/stjerner), skyer, vand, glas,
// partikler, blok-highlight, crack-overlay og hånden med valgt blok.

import { mat4, vec3, clamp, lerp, smoothstep } from './math.js';
import { createProgram, createTexture } from './glutil.js';
import { CHUNK, WORLD_H, FACES } from './chunk.js';
import { BLOCKS } from './blocks.js';
import { getItemDef, drawItemIcon } from './items.js';
import { tileUV, ATLAS_COLS } from './textures.js';
import { makeRNG } from './noise.js';
import { boatRenderParts } from './boats.js';
import { mobEquipmentParts } from './mob_equipment.js';
import { minecartRenderParts } from './minecarts.js';

// ---- Vibrant Visuals: post-processing shaders ----
const QUAD_VS = `#version 300 es
layout(location=0) in vec2 aPos;
out vec2 vUV;
void main() { vUV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uScene;
uniform vec2 uTexel;
uniform float uThreshold;
out vec4 outColor;
void main() {
  vec3 c = texture(uScene, vUV + uTexel * vec2(-0.5, -0.5)).rgb
         + texture(uScene, vUV + uTexel * vec2( 0.5, -0.5)).rgb
         + texture(uScene, vUV + uTexel * vec2(-0.5,  0.5)).rgb
         + texture(uScene, vUV + uTexel * vec2( 0.5,  0.5)).rgb;
  c *= 0.25;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  float knee = smoothstep(uThreshold, uThreshold + 0.28, luma);
  outColor = vec4(c * knee, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 outColor;
void main() {
  vec3 c = texture(uTex, vUV).rgb * 0.227027;
  c += texture(uTex, vUV + uDir * 1.3846).rgb * 0.316216;
  c += texture(uTex, vUV - uDir * 1.3846).rgb * 0.316216;
  c += texture(uTex, vUV + uDir * 3.2308).rgb * 0.070270;
  c += texture(uTex, vUV - uDir * 3.2308).rgb * 0.070270;
  outColor = vec4(c, 1.0);
}`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uBright;
uniform vec2 uSunUV;
uniform float uSunVisible;
uniform vec3 uSunColor;
uniform float uBloomAmt;
uniform float uShaftAmt;
out vec4 outColor;
void main() {
  vec3 col = texture(uScene, vUV).rgb;
  col += texture(uBloom, vUV).rgb * uBloomAmt;
  // Solstråler: radial blur mod solens skærmposition fra bright-pass
  if (uSunVisible > 0.5) {
    vec2 delta = vUV - uSunUV;
    float dist = length(delta);
    vec2 stepv = delta / 24.0;
    vec2 uv = vUV;
    float decay = 1.0;
    vec3 shafts = vec3(0.0);
    for (int i = 0; i < 24; i++) {
      uv -= stepv;
      decay *= 0.955;
      shafts += texture(uBright, clamp(uv, vec2(0.001), vec2(0.999))).rgb * decay;
    }
    shafts /= 24.0;
    float mask = smoothstep(1.1, 0.05, dist);
    col += shafts * uSunColor * uShaftAmt * mask;
  }
  // Farvegradering: mætning + kontrast
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(luma), col, 1.16);
  col = (col - 0.5) * 1.05 + 0.5;
  // Vignette
  vec2 q = vUV - 0.5;
  float vig = 1.0 - 0.22 * pow(clamp(length(q) * 1.35, 0.0, 1.0), 2.4);
  col *= vig;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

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
uniform float uVibrant;  // 1 = Vibrant Visuals (vand-specular m.m.)
uniform vec3 uSunDir;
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
  // Vibrant Visuals: sol-glimt og himmel-refleksion på vand/lava/portaler
  if (uVibrant > 0.5 && uWave > 0.001) {
    vec3 viewDir = normalize(uCamPos - vWorld);
    vec3 n = normalize(vec3(
      sin(uTime * 1.6 * uWave + vWorld.x * 0.8 + vWorld.z * 0.5) * 0.10 * uWave,
      1.0,
      cos(uTime * 1.3 * uWave + vWorld.z * 0.7 + vWorld.x * 0.4) * 0.10 * uWave));
    vec3 hv = normalize(uSunDir + viewDir);
    float spec = pow(max(dot(n, hv), 0.0), 64.0);
    float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
    col += vec3(1.0, 0.95, 0.80) * spec * 0.85 * uDay;
    col = mix(col, uFogColor * 1.15 + vec3(0.06), fres * 0.30);
  }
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

    // Vibrant Visuals: post-processing
    this.vibrant = false;
    this.brightProg = createProgram(gl, QUAD_VS, BRIGHT_FS, 'bright');
    this.blurProg = createProgram(gl, QUAD_VS, BLUR_FS, 'blur');
    this.compProg = createProgram(gl, QUAD_VS, COMPOSITE_FS, 'composite');
    this.quadVao = this.makeVao(new Float32Array([-1, -1, 3, -1, -1, 3]), 2);
    this.sceneTarget = null; this.brightTarget = null; this.blurA = null; this.blurB = null;
    this._postW = 0; this._postH = 0;
    this._lastCam = null;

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
  // Upload cube-data (6 floats/vertex: pos3, uv2, shade1) som mesh
  makeCubeMesh(data) {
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
    return { vao, count: data.idx.length };
  }

  // Spiller-arm: ærme + hud (to kuber med atlas-tiles)
  getArmMeshes() {
    if (this._armMeshes) return this._armMeshes;
    const ti = this.atlas.tileIndex;
    const sleeve = ti['arm_sleeve'] ?? 0;
    const skin = ti['arm_skin'] ?? 0;
    this._armMeshes = {
      sleeve: this.makeCubeMesh(buildCubeData({ top: sleeve, side: sleeve, bottom: sleeve })),
      skin: this.makeCubeMesh(buildCubeData({ top: skin, side: skin, bottom: skin })),
    };
    return this._armMeshes;
  }

  // Item-ikon som tekstureret quad til hånden (cache pr. item-id)
  getItemQuad(itemId) {
    if (!this._itemQuads) this._itemQuads = new Map();
    if (this._itemQuads.has(itemId)) return this._itemQuads.get(itemId);
    const gl = this.gl;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    drawItemIcon(cv, getItemDef(itemId));
    const tex = createTexture(gl, cv, { nearest: true });
    // Quad i XY-planet, vendt mod +Z; UV så ikonet står rigtigt (canvas top = v0)
    const verts = new Float32Array([
      -0.5, -0.5, 0, 0, 1, 1,
       0.5, -0.5, 0, 1, 1, 1,
       0.5,  0.5, 0, 1, 0, 1,
      -0.5,  0.5, 0, 0, 0, 1,
    ]);
    const idx = new Uint16Array([0, 1, 2, 0, 2, 3]);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    gl.bindVertexArray(null);
    const quad = { tex, vao, count: 6 };
    this._itemQuads.set(itemId, quad);
    return quad;
  }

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
  // ---- Vibrant Visuals: render-wrapper med post-processing ----
  render(game) {
    if (!this.vibrant) { this.renderScene(game); return; }
    this.resize();
    this.ensurePostTargets();
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneTarget.fbo);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.renderScene(game);
    this.postProcess(game);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  ensurePostTargets() {
    const gl = this.gl;
    const W = this.canvas.width, H = this.canvas.height;
    if (this.sceneTarget && this._postW === W && this._postH === H) return;
    this._postW = W; this._postH = H;
    const del = (t) => {
      if (!t) return;
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
      if (t.rb) gl.deleteRenderbuffer(t.rb);
    };
    del(this.sceneTarget); del(this.brightTarget); del(this.blurA); del(this.blurB);
    const mkTex = (w, h, depth) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      let rb = null;
      if (depth) {
        rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fbo, tex, rb, w, h };
    };
    this.sceneTarget = mkTex(W, H, true);
    const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1);
    this.brightTarget = mkTex(hw, hh, false);
    this.blurA = mkTex(hw, hh, false);
    this.blurB = mkTex(hw, hh, false);
  }

  postProcess(game) {
    const gl = this.gl;
    const W = this.canvas.width, H = this.canvas.height;
    const cam = this._lastCam;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(this.quadVao);

    // 1) Bright-pass + downsample til halv opløsning
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.brightTarget.fbo);
    gl.viewport(0, 0, this.brightTarget.w, this.brightTarget.h);
    let p = this.brightProg;
    gl.useProgram(p.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTarget.tex);
    gl.uniform1i(p.uniforms.uScene, 0);
    gl.uniform2f(p.uniforms.uTexel, 1 / W, 1 / H);
    gl.uniform1f(p.uniforms.uThreshold, 0.72);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2) Separerbar Gaussian blur (2 iterationer for bred bloom)
    p = this.blurProg;
    gl.useProgram(p.prog);
    gl.uniform1i(p.uniforms.uTex, 0);
    const blurPass = (src, dst, dx, dy) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform2f(p.uniforms.uDir, dx / src.w, dy / src.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    blurPass(this.brightTarget, this.blurA, 1, 0);
    blurPass(this.blurA, this.blurB, 0, 1);
    blurPass(this.blurB, this.blurA, 2.5, 0);
    blurPass(this.blurA, this.blurB, 0, 2.5);

    // 3) Composite til skærmen: scene + bloom + solstråler + gradering
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    p = this.compProg;
    gl.useProgram(p.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTarget.tex);
    gl.uniform1i(p.uniforms.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.blurB.tex);
    gl.uniform1i(p.uniforms.uBloom, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.brightTarget.tex);
    gl.uniform1i(p.uniforms.uBright, 2);

    // Solens skærmposition (projicér camPos + sunDir * 500)
    let sunUV = [0.5, 0.5], sunVisible = 0;
    if (cam) {
      const { camPos, sunDir, day, dimNum } = cam;
      const sx = camPos[0] + sunDir[0] * 500, sy = camPos[1] + sunDir[1] * 500, sz = camPos[2] + sunDir[2] * 500;
      const m = this.viewProj;
      const cx = m[0] * sx + m[4] * sy + m[8] * sz + m[12];
      const cy = m[1] * sx + m[5] * sy + m[9] * sz + m[13];
      const cw = m[3] * sx + m[7] * sy + m[11] * sz + m[15];
      if (cw > 0) {
        const nx = cx / cw, ny = cy / cw;
        sunUV = [nx * 0.5 + 0.5, ny * 0.5 + 0.5];
        if (dimNum === 0 && day > 0.04 && sunDir[1] > -0.03 &&
            nx > -1.5 && nx < 1.5 && ny > -1.5 && ny < 1.5) sunVisible = 1;
      }
    }
    gl.uniform2f(p.uniforms.uSunUV, sunUV[0], sunUV[1]);
    gl.uniform1f(p.uniforms.uSunVisible, sunVisible);
    gl.uniform3f(p.uniforms.uSunColor, 1.0, 0.85, 0.60);
    gl.uniform1f(p.uniforms.uBloomAmt, 0.55);
    gl.uniform1f(p.uniforms.uShaftAmt, 0.55);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  }

  renderScene(game) {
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
    this._lastCam = { camPos, sunDir, day, dimNum };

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
    gl.uniform1f(cp.uniforms.uVibrant, this.vibrant ? 1 : 0);
    gl.uniform3fv(cp.uniforms.uSunDir, sunDir);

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
        if (mob.scale && mob.scale !== 1) mat4.scale(base, base, mob.scale, mob.scale, mob.scale);
        const parts = mob.def.parts.concat(mobEquipmentParts(mob));
        for (let pi = 0; pi < parts.length; pi++) {
          const part = parts[pi];
          const equipmentIndex = pi - mob.def.parts.length;
          const meshType = equipmentIndex >= 0 ? mob.type + '_weapon_' + mob.weapon.id : mob.type;
          const mesh = this.getMobMesh(meshType, equipmentIndex >= 0 ? equipmentIndex : pi, part);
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

    if (game.boats && game.boats.length) {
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
      for (const boat of game.boats) {
        if (boat.dead) continue;
        const lx = Math.floor(boat.pos[0]), ly = Math.floor(boat.pos[1] + 0.3), lz = Math.floor(boat.pos[2]);
        const sky = world.getLight(lx, ly, lz) / 15;
        const blockLight = world.getBlockLight(lx, ly, lz) / 15;
        const brightness = Math.max(0.10, Math.max(sky * (0.20 + 0.80 * day), blockLight) + 0.04);
        gl.uniform1f(cup.uniforms.uBrightness, brightness);
        gl.uniform1f(cup.uniforms.uHurt, boat.damage > 0 ? 0.25 : 0);
        const base = mat4.create();
        mat4.translate(base, base, boat.pos[0], boat.pos[1], boat.pos[2]);
        mat4.rotateY(base, base, boat.yaw);
        const parts = boatRenderParts(boat);
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i];
          const mesh = this.getMobMesh('boat_' + boat.type, i, part);
          const m = mat4.create();
          mat4.copy(m, base);
          mat4.translate(m, m, part.off[0], part.off[1], part.off[2]);
          mat4.scale(m, m, part.size[0], part.size[1], part.size[2]);
          gl.uniformMatrix4fv(cup.uniforms.uModel, false, m);
          gl.bindVertexArray(mesh.vao);
          gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
        }
      }
      gl.uniform1f(cup.uniforms.uHurt, 0);
      gl.uniform1f(cup.uniforms.uFogEnabled, 0);
    }

    if (game.minecarts && game.minecarts.length) {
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
      const parts = minecartRenderParts();
      for (const cart of game.minecarts) {
        if (cart.dead) continue;
        const lx = Math.floor(cart.pos[0]), ly = Math.floor(cart.pos[1] + 0.4), lz = Math.floor(cart.pos[2]);
        const sky = world.getLight(lx, ly, lz) / 15;
        const blockLight = world.getBlockLight(lx, ly, lz) / 15;
        const brightness = Math.max(0.10, Math.max(sky * (0.20 + 0.80 * day), blockLight) + 0.04);
        gl.uniform1f(cup.uniforms.uBrightness, brightness);
        gl.uniform1f(cup.uniforms.uHurt, cart.damage > 0 ? 0.25 : 0);
        const base = mat4.create();
        mat4.translate(base, base, cart.pos[0], cart.pos[1], cart.pos[2]);
        mat4.rotateY(base, base, cart.yaw);
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i];
          const mesh = this.getMobMesh('minecart', i, part);
          const m = mat4.create();
          mat4.copy(m, base);
          mat4.translate(m, m, part.off[0], part.off[1], part.off[2]);
          mat4.scale(m, m, part.size[0], part.size[1], part.size[2]);
          gl.uniformMatrix4fv(cup.uniforms.uModel, false, m);
          gl.bindVertexArray(mesh.vao);
          gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
        }
      }
      gl.uniform1f(cup.uniforms.uHurt, 0);
      gl.uniform1f(cup.uniforms.uFogEnabled, 0);
    }

    // --- Projektiler (pile, ildkugler og splash potions) ---
    if (game.projectiles && game.projectiles.length) {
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
      for (const p of game.projectiles) {
        const isFire = p.kind === 'fireball' || p.kind === 'small_fireball';
        const isSplash = p.kind === 'splash_potion';
        const mesh = this.getMobMesh(isSplash ? 'proj_splash' : (isFire ? 'proj_fire' : 'proj_arrow'), 0, {
          tile: isSplash ? 'splash_potion' : (isFire ? 'glowstone' : 'planks'),
        });
        const speed = Math.hypot(p.vel[0], p.vel[1], p.vel[2]) || 1;
        const yaw = Math.atan2(p.vel[0], p.vel[2]);
        const pitch = Math.asin(Math.max(-1, Math.min(1, p.vel[1] / speed)));
        const m = mat4.create();
        mat4.translate(m, m, p.pos[0], p.pos[1], p.pos[2]);
        mat4.rotateY(m, m, yaw);
        mat4.rotateX(m, m, -pitch);
        if (isSplash) mat4.scale(m, m, 0.25, 0.25, 0.25);
        else if (p.kind === 'small_fireball') mat4.scale(m, m, 0.2, 0.2, 0.2);
        else if (isFire) mat4.scale(m, m, 0.35, 0.35, 0.35);
        else mat4.scale(m, m, 0.06, 0.06, 0.7);
        gl.uniform1f(cup.uniforms.uBrightness, isFire ? 1.6 : (isSplash ? 1.25 : 0.9));
        gl.uniform1f(cup.uniforms.uHurt, 0);
        gl.uniformMatrix4fv(cup.uniforms.uModel, false, m);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.uniform1f(cup.uniforms.uFogEnabled, 0);
    }

    if (game.xpOrbs && game.xpOrbs.length) {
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
      const mesh = this.getMobMesh('xp_orb', 0, { tile: 'xp_orb' });
      for (const orb of game.xpOrbs) {
        const m = mat4.create();
        mat4.translate(m, m, orb.pos[0], orb.pos[1], orb.pos[2]);
        mat4.rotateY(m, m, game.elapsed * 2 + orb.id);
        const size = 0.16 + Math.min(0.28, Math.log10(orb.value + 1) * 0.07);
        mat4.scale(m, m, size, size, size);
        gl.uniform1f(cup.uniforms.uBrightness, 1.4);
        gl.uniform1f(cup.uniforms.uHurt, 0);
        gl.uniformMatrix4fv(cup.uniforms.uModel, false, m);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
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

    // --- Hånd: arm ved ingenting/items, større blok uden arm ved blokke ---
    const item = game.inventory.selectedItem();
    if (!this.thirdPerson && game.state === 'playing') {
      const cup = this.cubeProg;
      gl.useProgram(cup.prog);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const a = aspect;
      const ortho = mat4.create();
      mat4.ortho(ortho, -a, a, -1, 1, 0.01, 10);
      gl.uniformMatrix4fv(cup.uniforms.uViewProj, false, ortho);
      gl.uniform1f(cup.uniforms.uBrightness, 0.55 + 0.45 * day);
      gl.uniform1f(cup.uniforms.uAlpha, 1);
      gl.uniform1f(cup.uniforms.uFogEnabled, 0);
      gl.uniform1f(cup.uniforms.uHurt, 0);
      const s = Math.sin(player.swing * Math.PI);
      const heldDef = item ? getItemDef(item.id) : null;
      const isBlock = !!(item && heldDef && heldDef.isBlock && BLOCKS[item.id] && item.id !== 0);

      if (isBlock) {
        // BLOK: ingen arm — blokken vises STØRRE end før
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
        gl.uniform1i(cup.uniforms.uAtlas, 0);
        const mesh = this.getBlockCube(item.id);
        const model = mat4.create();
        mat4.translate(model, model, 0.58 * a / 1.4, -0.38 + s * 0.12, -1.5);
        mat4.rotateX(model, model, 0.32);
        mat4.rotateY(model, model, -0.62 + s * 0.35);
        mat4.rotateZ(model, model, 0.08 + s * 0.5);
        mat4.scale(model, model, 0.42, 0.42, 0.42);
        gl.uniformMatrix4fv(cup.uniforms.uModel, false, model);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      } else {
        // ARM (når man holder ingenting eller et item/tool)
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
        gl.uniform1i(cup.uniforms.uAtlas, 0);
        const arm = this.getArmMeshes();
        // Arm-rod: nederst til højre; hånden peger op mod venstre; swing ved mining
        const root = mat4.create();
        mat4.translate(root, root, 0.50 * a / 1.4, -0.88 + s * 0.12, -1.4);
        mat4.rotateZ(root, root, 0.38 + s * 0.25);
        mat4.rotateX(root, root, -0.25 + s * 0.85);
        mat4.rotateY(root, root, 0.25);
        // Ærme (nederste del — går ud af skærmen forneden)
        let m = mat4.create();
        mat4.copy(m, root);
        mat4.translate(m, m, 0, -0.20, 0);
        mat4.scale(m, m, 0.27, 0.40, 0.27);
        gl.uniformMatrix4fv(cup.uniforms.uModel, false, m);
        gl.bindVertexArray(arm.sleeve.vao);
        gl.drawElements(gl.TRIANGLES, arm.sleeve.count, gl.UNSIGNED_SHORT, 0);
        // Hud (underarm + hånd øverst)
        m = mat4.create();
        mat4.copy(m, root);
        mat4.translate(m, m, 0, 0.23, 0);
        mat4.scale(m, m, 0.25, 0.46, 0.25);
        gl.uniformMatrix4fv(cup.uniforms.uModel, false, m);
        gl.bindVertexArray(arm.skin.vao);
        gl.drawElements(gl.TRIANGLES, arm.skin.count, gl.UNSIGNED_SHORT, 0);
        // Item/tool i hånden (over næven)
        if (item && heldDef && !heldDef.isBlock) {
          const q = this.getItemQuad(item.id);
          gl.bindTexture(gl.TEXTURE_2D, q.tex);
          m = mat4.create();
          mat4.copy(m, root);
          mat4.translate(m, m, 0, 0.62, 0.08);
          mat4.rotateX(m, m, 0.25);
          mat4.rotateZ(m, m, -0.35);
          mat4.scale(m, m, 0.60, 0.60, 0.60);
          gl.uniformMatrix4fv(cup.uniforms.uModel, false, m);
          gl.bindVertexArray(q.vao);
          gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_SHORT, 0);
          gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
        }
      }
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    }

    gl.bindVertexArray(null);
  }
}
