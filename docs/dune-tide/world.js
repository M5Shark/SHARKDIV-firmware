// The map: route, terrain heights, sand/sea/reed shaders and all scenery.
import * as THREE from 'three';
import { tiles, TEX_GL } from './tex.js';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { XL, ZL, XH, ZH, QUAY, PROM, ROWS, KIDX, CITY_GL, CITY_GROUND, inCity, hard, street } from './layout.js';

export const HALF = 380, CELL = 1.6, NX = 951, NZ = 761, BOUND = 296, ZMAX = 790, XMAX = 1080, TRACK_HALF = 310;
const V = THREE.Vector3, C = THREE.Color;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
const wild = x => -140 + 11 * Math.sin(x * .021 + .5) + 5 * Math.sin(x * .053 + 1.3);
export const coast = x => x < 290 ? wild(x) : lerp(lerp(wild(x), -137 + 3 * Math.sin(x * .031), smooth(290, 350, x)), PROM - 1.5, smooth(QUAY - 8, QUAY + 3, x));

// ---------- route ----------
const pts = [[-40, 72], [40, 62], [118, 42], [180, 2], [205, -56], [188, -100]];
[[150, 13], [112, 4], [76, 13], [40, 2.5], [4, 10], [-32, 16], [-68, 3], [-104, 12]].forEach(([x, o]) => pts.push([x, coast(x) + o]));
pts.push([-160, -100], [-206, -48], [-176, 6], [-206, 66], [-178, 122], [-118, 136], [-78, 100]);
const LINK = [[196, -52], [232, -46], [270, -33], [310, -23], [345, -22], [374, -22]]; // the road that joins the rally stage to the city
// the mountain road: [x, z, height]
const PASS = [[640, 293, 1.7], [641, 325, 3], [628, 362, 8], [585, 388, 14], [525, 398, 21], [475, 418, 28], [462, 452, 33], [490, 478, 38], [550, 480, 45], [610, 492, 52], [628, 528, 57], [600, 560, 62], [540, 566, 68], [478, 572, 73], [430, 600, 77], [395, 640, 80], [345, 662, 80], [285, 650, 78], [243, 610, 75], [236, 560, 72], [262, 520, 68], [255, 478, 62], [210, 458, 56], [150, 468, 50], [95, 455, 43], [70, 415, 37], [92, 375, 31], [60, 340, 24], [0, 345, 18], [-55, 350, 13], [-95, 320, 9], [-105, 270, 6], [-118, 215, 5], [-122, 170, 4], [-118, 140, 3]];
export const LAKE = { x: 318, z: 588, r: 46, y: 69 }, PADS = [{ x: 384, z: 690, r: 19, y: 81 }, { x: 206, z: 492, r: 21, y: 58 }];
export const pass = []; // evenly spaced samples of it
export let route, RN, LAP, DS;
function makeRoute(P) { // evenly spaced samples with direction and curvature
  let len = 0; const acc = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); acc.push(len); }
  const n = Math.round(len / 1.5), ds = len / n, r = []; let k = 0; for (let i = 0; i < n; i++) { const s = i * ds; while (acc[k + 1] < s) k++; const a = P[k], b = P[(k + 1) % P.length], t = (s - acc[k]) / (acc[k + 1] - acc[k] || 1); r.push({ x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t) }); }
  const w = i => ((i % n) + n) % n; r.forEach((p, i) => { const a = r[w(i - 1)], b = r[w(i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; }); r.forEach((p, i) => { const a = r[w(i - 5)], b = r[w(i + 5)]; p.k = Math.asin(clamp(a.tx * b.tz - a.tz * b.tx, -1, 1)) / (10 * ds); }); return { r, n, len, ds };
}
function streets(c, R) { const P = []; for (let i = 0; i < c.length; i++) { const p = c[(i + c.length - 1) % c.length], q = c[i], n = c[(i + 1) % c.length], u = [p[0] - q[0], p[1] - q[1]], v = [n[0] - q[0], n[1] - q[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), A = [q[0] + u[0] / lu * R, q[1] + u[1] / lu * R], B = [q[0] + v[0] / lv * R, q[1] + v[1] / lv * R]; for (let t = 0; t <= 10; t++) { const f = t / 10; P.push([lerp(lerp(A[0], q[0], f), lerp(q[0], B[0], f), f), lerp(lerp(A[1], q[1], f), lerp(q[1], B[1], f), f)]); } } return P; }
export const ROUTES = {
  desert: makeRoute(new THREE.CatmullRomCurve3(pts.map(p => new V(p[0], 0, p[1])), true, 'catmullrom', .5).getSpacedPoints(1500).slice(0, 1500).map(p => [p.x, p.z])),
  city: makeRoute(streets([[570, -84], [848, -84], [848, 40], [640, 40], [640, 170], [500, 170], [436, 170], [436, -84]].filter(p => p[0] !== 500 && p[0] !== 570), 17))
};
{ const c = ROUTES.city, s = c.r.findIndex(p => p.tx > .99 && p.x > 520 && p.z < -80); c.r = [...c.r.slice(s), ...c.r.slice(0, s)]; }
export function setRoute(k) { const o = ROUTES[k]; route = o.r; RN = o.n; LAP = o.len; DS = o.ds; setRoute.id = k; }
setRoute('desert');
const wrapI = i => ((i % RN) + RN) % RN;
export const at = i => route[wrapI(i)];
export function nearest(x, z, from, span) {
  let best = 0, bd = 1e9; const a = from === undefined ? 0 : from - span, b = from === undefined ? RN : from + span;
  for (let i = a; i <= b; i++) { const p = at(i), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  return [best, Math.sqrt(bd)];
}
const idxNear = (x, z) => nearest(x, z)[0];
// crests that throw the car into the air
export const jumps = [idxNear(84, 52), idxNear(-190, 34), idxNear(-150, 132)];

// ---------- height field ----------
const NN = NX * NZ, H = new Float32Array(NN), R = new Float32Array(NN), DIST = new Float32Array(NN).fill(99), IDX = new Int32Array(NN).fill(-1), AO = new Float32Array(NN).fill(1);
const splat = (p, id) => {
  const ci = Math.round((p.x + HALF) / CELL), cj = Math.round((p.z + HALF) / CELL), r = 26;
  for (let j = cj - r; j <= cj + r; j++) for (let k = ci - r; k <= ci + r; k++) {
    if (j < 0 || k < 0 || j >= NZ || k >= NX) continue;
    const d = Math.hypot(k * CELL - HALF - p.x, j * CELL - HALF - p.z), q = j * NX + k;
    if (d < DIST[q]) { DIST[q] = d; IDX[q] = id; }
  }
};
route.forEach(splat); { const c = new THREE.CatmullRomCurve3(LINK.map(p => new V(p[0], 0, p[1]))); for (const p of c.getSpacedPoints(130)) splat(p, -1); }
{ const c = new THREE.CatmullRomCurve3(PASS.map(p => new V(p[0], p[2], p[1])), false, 'catmullrom', .5); c.arcLengthDivisions = 6000; const P = c.getSpacedPoints(Math.round(c.getLength() / 1.5)); P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); pass.push({ x: p.x, z: p.z, y: p.y, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l }); }); pass.forEach((p, i) => splat(p, -100 - i)); }
const roadTex = new THREE.DataTexture(new Uint16Array(NN * 4).fill(0), NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); roadTex.minFilter = roadTex.magFilter = THREE.LinearFilter;
const OASIS = [22, -22], ridge = (x, z) => { let s = 0, a = .55, wx = x + 40 * noise(x * .006 + 3, z * .006), wz = z + 40 * noise(x * .006, z * .006 + 8), f = .0088, p = 1; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(noise(wx * f + i * 17, wz * f + i * 9) * 2 - 1), q = n * n * p; s += q * a; p = Math.min(1, q * 1.7 + .15); a *= .43; f *= 2.05; } return s * 1.06; };
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = i * CELL - HALF, z = j * CELL - HALF, q = j * NX + i, cd = z - coast(x), d = DIST[q], port = smooth(QUAY - 4, QUAY, x);
  const cityX = smooth(296, 352, x) * smooth(1062, 1022, x), town = cityX * smooth(352, 306, z), flat = town * lerp(smooth(-119, PROM, z), smooth(PROM - 1.8, PROM - .2, z), port);
  let h;
  if (cd < 0) h = Math.max(cd * lerp(.098, 1.1, port), -9 + Math.max(cd, -170) * .002);
  else {
    const inland = smooth(22, 95, cd) * (1 - town), off = smooth(8, 36, d);
    const low = (noise(x * .0085 + 7, z * .0085) * .7 + noise(x * .021, z * .021 + 9) * .3) * 9;
    const wx = noise(x * .012 + 40, z * .012) * 1.6, rd = 1 - Math.abs(noise(x * .013 + wx, z * .021 + wx * .4 + 3) * 2 - 1);
    h = .95 * (1 - Math.exp(-cd * .074)) + inland * (low + rd * rd * 13 * off) + (1 - town) * smooth(275, 370, Math.max(-x, z, x - 765)) * 16;
    h += (noise(x * .11, z * .11) - .5) * .5 * smooth(6, 14, d) * smooth(10, 30, cd) * (1 - town);
    if (IDX[q] >= 0) for (const J of jumps) { let a = Math.abs(IDX[q] - J); a = Math.min(a, RN - a) * DS; if (a < 24) h += 1.75 * Math.exp(-((a / 5.6) ** 2)) * smooth(13, 6, d); }
    const o = Math.hypot(x - OASIS[0], (z - OASIS[1]) * 1.25); if (o < 60) h = lerp(lerp(-1.7, .75, smooth(7, 17, o)), h, smooth(20, 58, o));
  }
  { const e = Math.max(smooth(292, 378, -x), smooth(1040, 1130, x)) * smooth(20, 90, cd); if (e > 0) h += e * (18 + 62 * ridge(x, z)); }
  if (flat > 0) h = lerp(h, 1.7 + 9.5 * Math.exp(-(((x - 536) / 78) ** 2 + ((z - 178) / 62) ** 2)) * smooth(-10, 60, z), flat);
  H[q] = h; R[q] = Math.max(smooth(7.5, 3.2, d + (noise(x * .16, z * .16) - .5) * 3.2), inCity(x, z) && hard(x, z) ? 1 : 0);
}
{ // mountains south of the coast plain: valleys follow the road, ridges rise between its bends
  const at0 = (x, z) => H[Math.round((z + HALF) / CELL) * NX + Math.round((x + HALF) / CELL)], raw = pass.map(p => lerp(at0(p.x, p.z), p.y, smooth(288, 340, p.z))); pass.forEach((p, i) => { let s = 0, n = 0; for (let k = -14; k <= 14; k++) { const v = raw[i + k]; if (v !== undefined) { s += v; n++; } } p.y = i < 8 ? raw[i] : s / n; });
  const S = 12, gx = Math.ceil((NX - 1) * CELL / S) + 2, gz = Math.ceil(560 / S) + 2, Z0 = 284, B = new Float32Array(gx * gz), D = new Float32Array(gx * gz), smp = pass.filter((_, i) => i % 12 === 0);
  for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) { const x = i * S - HALF, z = j * S + Z0; let w = 0, s = 0, m = 1e9; for (const p of smp) { const d = (p.x - x) ** 2 + (p.z - z) ** 2, k = 1 / (d * d + 9e5); w += k; s += k * p.y; m = Math.min(m, d); } B[j * gx + i] = s / w; D[j * gx + i] = Math.sqrt(m); }
  const bi = (A, x, z) => { const u = (x + HALF) / S, v = (z - Z0) / S, i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * gx + i; return lerp(lerp(A[q], A[q + 1], f), lerp(A[q + gx], A[q + gx + 1], f), g); };
  for (let j = Math.ceil((Z0 + HALF) / CELL); j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, q = j * NX + i, d = Math.min(DIST[q], 99) < 40 ? DIST[q] : Math.max(40, bi(D, x, z)), m = smooth(300, 372, z), rg = ridge(x, z), edge = Math.max(smooth(690, 836, z), smooth(290, 380, -x), smooth(1030, 1130, x));
    let h = bi(B, x, z) + (rg - .30) * (10 + 88 * smooth(12, 120, d)) + edge * 45 * (.4 + rg) + (noise(x * .13, z * .13) - .5) * 2.6 * smooth(8, 26, d) + (noise(x * .37, z * .37) - .5) * .9 * smooth(9, 20, d);
    const l = Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.15); if (l < 90) h = lerp(LAKE.y - 5 + 5.4 * smooth(16, LAKE.r, l), h, smooth(LAKE.r - 2, 84, l)); for (const p of PADS) { const o = Math.hypot(x - p.x, z - p.z); if (o < p.r + 22) h = lerp(p.y, h, smooth(p.r, p.r + 22, o)); }
    H[q] = lerp(H[q], h, m); const id = -100 - IDX[q]; if (id >= 0) { const p = pass[id]; H[q] = lerp(H[q], p.y, smooth(24, 7, DIST[q]) * smooth(286, 300, z)); }
  }
  for (let q = 0; q < NN; q++) { roadTex.image.data[q * 4] = roadTex.image.data[q * 4 + 3] = THREE.DataUtils.toHalfFloat(60); const id = -100 - IDX[q]; if (id < 0) continue; const p = pass[id], x = (q % NX) * CELL - HALF, z = ((q / NX) | 0) * CELL - HALF, f = THREE.DataUtils.toHalfFloat; let u = 0, v = 1e9; for (const n of [id - 1, id]) { const a = pass[n], b = pass[n + 1]; if (!a || !b) continue; const ex = b.x - a.x, ez = b.z - a.z, L = Math.hypot(ex, ez), t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (L * L), 0, 1), dx = x - a.x - ex * t, dz = z - a.z - ez * t, d = Math.hypot(dx, dz); if (d < Math.abs(v)) { v = d * Math.sign(ex * dz - ez * dx || 1); u = (n + t - id) * 1.5; } } roadTex.image.data[q * 4 + 3] = f(Math.abs(v)); roadTex.image.data[q * 4] = f(v); roadTex.image.data[q * 4 + 1] = f(Math.cos((id * 1.5 + u) * 6.2832 / 9)); roadTex.image.data[q * 4 + 2] = f(z < 300 && x < 300 ? smooth(262, 296, z) : 1); if (z > 288) R[q] = smooth(7.2, 5, DIST[q]); } roadTex.needsUpdate = true;
}
export const lakeAt = (x, z) => Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.15) < 62 ? LAKE.y : 0;
function sampler(A) {
  return (x, z) => {
    const u = clamp((x + HALF) / CELL, 0, NX - 1.001), v = clamp((z + HALF) / CELL, 0, NZ - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * NX + i;
    return (A[q] * (1 - f) + A[q + 1] * f) * (1 - g) + (A[q + NX] * (1 - f) + A[q + NX + 1] * f) * g;
  };
}
export const distAt = sampler(DIST), merge = mergeGeometries; // buckets of mountain obstacles, so only the nearby ones are tested
const bins = new Map(), bin = (x, z, m) => { const k = Math.floor(x / 10) * 4096 + Math.floor(z / 10); return bins.get(k) || (m ? bins.set(k, { c: [], b: [] }).get(k) : null); };
export const binAt = (x, z) => bin(x, z); const spread = (o, r, k) => { for (let i = Math.floor((o.x - r) / 10); i <= Math.floor((o.x + r) / 10); i++) for (let j = Math.floor((o.z - r) / 10); j <= Math.floor((o.z + r) / 10); j++) bin(i * 10 + 5, j * 10 + 5, 1)[k].push(o); };
export const addCircle = (x, z, r) => spread({ x, z, r }, r + 1, 'c'), addBox = b => spread(b, Math.hypot(b.hx, b.hz) + 1, 'b');
export const binAll = () => { for (const c of circles) spread(c, c.r + 1, 'c'); for (const b of boxes) spread(b, Math.hypot(b.hx, b.hz) + 1, 'b'); }; // everything solid, once the scenery is up
const terra = sampler(H); export const road = sampler(R);
export const plates = []; // ramps and decks: a sloped rectangle that sits on top of the terrain
export function height(x, z) { let h = terra(x, z); if (x > 345 && z < 300) for (const p of plates) { const u = x - p.x, v = z - p.z; if (u < -p.hx || u > p.hx || v < -p.hz || v > p.hz) continue; const y = lerp(p.y0, p.y1, p.ax ? (v / p.hz + 1) / 2 : (u / p.hx + 1) / 2); if (y > h) h = y; } return h; }
export function shade(list) { // soft contact shade around buildings
  const O = new Float32Array(NN); for (const b of list) for (let j = Math.floor((b.z - b.hz + HALF) / CELL); j <= (b.z + b.hz + HALF) / CELL; j++) for (let i = Math.floor((b.x - b.hx + HALF) / CELL); i <= (b.x + b.hx + HALF) / CELL; i++) O[j * NX + i] = 1;
  const T = new Float32Array(NN), r = 3; for (const [A, B, s] of [[O, T, 1], [T, O, NX]]) for (let j = r; j < NZ - r; j++) for (let i = 440; i < NX - r; i++) { let v = 0; for (let k = -r; k <= r; k++) v += A[j * NX + i + k * s]; B[j * NX + i] = v / (2 * r + 1); } for (let q = 0; q < NN; q++) AO[q] = 1 - .62 * O[q];
}
export function normalAt(x, z, out = new V()) { const e = .9; return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); }

const mapData = new Uint16Array(NN * 4), half = THREE.DataUtils.toHalfFloat;
const mapTex = new THREE.DataTexture(mapData, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType);
mapTex.minFilter = mapTex.magFilter = THREE.LinearFilter;
export function bakeSun(s) { // soft long dune shadows, ray-marched through the height field
  const hl = Math.hypot(s.x, s.z), dx = s.x / hl, dz = s.z / hl, rise = s.y / hl;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const q = j * NX + i, x = i * CELL - HALF, z = j * CELL - HALF; let occ = -9;
    if (H[q] > -.5 && !inCity(x, z)) for (let t = 2.5; t < (z > 290 || x < -270 || x > 1010 ? 190 : 60); t *= 1.18) occ = Math.max(occ, (terra(x + dx * t, z + dz * t) - H[q] - rise * t) / (t * .07 + .25));
    mapData[q * 4] = half(H[q]); mapData[q * 4 + 1] = half(R[q]); mapData[q * 4 + 2] = half(1 - smooth(-.7, .9, occ)); mapData[q * 4 + 3] = half(AO[q]);
  }
  mapTex.needsUpdate = true;
}

// ---------- shared shader bits ----------
export const U = {
  uMap: { value: mapTex }, uTex: { value: tiles }, uTracks: { value: null }, uTracks2: { value: null }, uLamps: { value: 0 }, uCarP: { value: new V() }, uCut: { value: 1 }, uRoad: { value: roadTex }, uSky: { value: new C(.5, .7, .9) }, uKind: { value: (() => { const t = new THREE.DataTexture(new Uint8Array(ROWS.flatMap(r => [...r].flatMap(k => [KIDX[k], 0, 0, 255]))), 9, 6, THREE.RGBAFormat); t.needsUpdate = true; return t; })() }, uField: { value: null }, uT: { value: 0 }, uLevel: { value: 0 },
  uSun: { value: new V(0, 1, 0) }, uSunCol: { value: new C(1, 1, 1) }, uAmb: { value: new C(.3, .3, .3) }, uNight: { value: 0 },
  uCar: { value: new THREE.Vector4() }, uCarDir: { value: new THREE.Vector2(1, 0) }, uCentre: { value: new THREE.Vector2() }, uSeaTint: { value: new C(1, 1, 1) }, uGlint: { value: 1 }, uTexel: { value: .08 }
};
export const GL = /* glsl */`
uniform sampler2D uMap,uTracks,uTracks2,uField;uniform vec3 uSky;uniform float uCut;uniform float uT,uLevel,uNight,uGlint,uTexel;uniform vec3 uSun,uSunCol,uAmb,uSeaTint;uniform vec4 uCar;uniform vec2 uCarDir,uCentre;
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
#define SUNC (uSunCol*min(1.1,uSun.y*1.38))
vec4 mapAt(vec2 w){return texture2D(uMap,((w+${HALF}.)/${CELL}+.5)/vec2(${NX}.,${NZ}.));}
vec4 fieldAt(vec2 w){vec2 d=abs(w-uCentre);float e=1.-smoothstep(54.,63.,max(d.x,d.y));return texture2D(uField,w/128.)*e;}
float townMask(vec2 w){return smoothstep(352.,366.,w.x)*smoothstep(1012.,1006.,w.x)*smoothstep(-107.,-103.,w.y)*smoothstep(302.,298.,w.y);}
float cloud(vec2 w){return 1.-.26*smoothstep(.52,.72,fbm(w*.011+vec2(uT*.018,uT*.007)));}
float lamp(vec2 w){vec2 d=w-uCar.xy;float l=length(d),a=dot(d/max(l,.01),uCarDir);return uNight*smoothstep(.8,.97,a)*smoothstep(44.,3.,l)*smoothstep(1.,3.,l);}
float swash(vec2 w){return uLevel+.13*sin(uT*.75+vn(w*.035)*7.)+.05*sin(uT*1.7+w.x*.11);}
` + TEX_GL + CITY_GL;
export const withU = o => Object.assign(o, U);

export const MOUNTAIN = /* glsl */`
float rk(vec3 p){return vn(vec2(p.x*.9+p.z*.55,p.y*1.3))*.5+vn(vec2(p.z*.9-p.x*.55,p.y*1.3+9.))*.5;}
void mountain(vec2 w,float y,vec3 n,float mt,inout vec3 c,inout vec2 mg){
  float sl=1.-n.y,a=fbm(w*.045),b=vn(w*.9)*.6+vn(w*3.7)*.4;vec3 p=vec3(w.x,y,w.y);
  float band=fbm(vec2(y*.42+a*3.,w.x*.012+w.y*.01));float r1=rk(p*.55),r2=rk(p*1.9+3.);float rw=smoothstep(.27,.43,sl+(r2-.5)*.10),sn=smoothstep(64.,80.,y+(a-.5)*26.+(b-.5)*7.+n.z*-7.)*smoothstep(.46,.26,sl+(r2-.5)*.12);vec3 tR=vec3(1.);if(rw>.01&&sn<.99){tR=wallT(p,n,.115,ROCK);tR*=mix(vec3(1.),wallT(p+40.,n,.023,ROCK),.75);}
  vec3 rock=mix(vec3(.30,.165,.095),vec3(.56,.36,.215),smoothstep(.25,.7,band));rock=mix(rock,vec3(.40,.365,.33),smoothstep(22.,62.,y+a*20.)*.85);rock=mix(rock,vec3(dot(rock,vec3(.34))),.35)*(.80+.30*r1)*mix(vec3(1.),tR,.95);rock*=.90+.17*smoothstep(-.3,.8,sin(y*2.1+a*16.+r2*2.2));
  vec3 scree=mix(vec3(.50,.37,.24),vec3(.40,.34,.28),smoothstep(20.,60.,y))*(.92+.14*b);bool gd=rw<.99&&sn<.99;if(gd)scree*=tx2(w,.22,GRAVEL);
  vec3 gr=mix(vec3(.120,.215,.034),vec3(.255,.330,.066),smoothstep(.2,.8,vn(w*.035)*.6+vn(w*.12)*.4))*(.92+.16*b);float gm=smoothstep(.42,.28,sl+(b-.5)*.10)*smoothstep(.16,.36,fbm(w*.022+4.)+.25*smoothstep(4.,18.,y))*smoothstep(74.,61.,y+(a-.5)*22.);if(gd&&gm>.01)gr*=mix(vec3(1.),tx2(w,.74,GRASS)*(.72+.56*fbm(w*.55)),.60);
  vec3 o=mix(scree,gr,gm);o=mix(o,rock,rw);
  o=mix(o,vec3(.84,.875,.94)*(sn>.01?mix(vec3(1.),tx2(w,.14,SNOW),.9):vec3(1.)),sn);
  c=mix(c,o,mt);float e=.35,k=(1.-sn*.85)*(.35+smoothstep(.1,.3,sl)*1.1)*mt;mg=vec2(rk(vec3(w.x+e,y,w.y)*1.3)-rk(p*1.3),rk(vec3(w.x,y,w.y+e)*1.3)-rk(p*1.3))/e*k*.55;}
void passRoad(vec2 w,float y,inout vec3 c,inout float cm,inout float gloss){
  vec4 q=texture2D(uRoad,((w+${HALF}.)/${CELL}+.5)/vec2(${NX}.,${NZ}.));float d=q.a<3.?abs(q.r):q.a;if(d>12.||w.y<295.&&w.x>300.&&w.y<296.)return;float n=fbm(w*.4),g=vn(w*11.);
  vec3 sh=mix(vec3(.50,.40,.28),vec3(.40,.35,.29),smoothstep(10.,60.,y))*tx(w,.3,GRAVEL);c=mix(c,sh,smoothstep(9.,6.2,d+vn(w*.8)*2.)*.8*q.b);
  vec3 as=mix(vec3(.10,.096,.095),vec3(.155,.145,.135),n)*mix(vec3(1.),tx(w,.62,ASPH),.42)*(.93+.14*vn(w*.9));as*=.96+.10*vn(w*2.3);as*=1.-.10*exp(-pow(d-2.7,2.)*1.6);
  float wr=.55+.45*smoothstep(.2,.55,vn(w*1.7));as=mix(as,vec3(.82,.78,.70),wr*(ln(d-4.55,.07)));as=mix(as,vec3(.80,.52,.11),wr*ln(q.r,.075)*step(d,2.)*step(-.1,q.g));
  as=mix(as,vec3(.80,.84,.90),.85*smoothstep(66.,80.,y)*smoothstep(3.7,5.6,d+(fbm(w*.45)-.5)*3.4));
  float m=aa(d-5.1-.25*vn(w*2.))*q.b;c=mix(c,as,m);cm=max(cm,m);gloss=max(gloss,m*.8);}
`;
// ---------- sand ----------
export function makeGround(scene) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = s => {
    withU(s.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vG=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vG;uniform sampler2D uRoad;\n' + GL + CITY_GROUND + MOUNTAIN + `
      vec2 trk(vec2 w){return w.x<345.?texture2D(uTracks,clamp(w/${TRACK_HALF * 2}.+.5,0.,1.)).rg:texture2D(uTracks2,clamp((w-vec2(690.,95.))/690.+.5,0.,1.)).rg;}
      float trH(vec2 w){vec2 t=trk(w);return t.g*.085-t.r*.15;}
      float rip(vec2 w){float n=vn(w*.13)*5.;return sin(w.x*1.1+w.y*3.1+n*1.7+vn(w*.7)*2.);}`)
      .replace('#include <color_fragment>', `
      vec2 w=vW.xz;gX=dFdx(vW);gY=dFdy(vW);vec4 M=mapAt(w);float cdep=swash(w)-vW.y;vec2 tk=trk(w);
      bool town=townMask(w)>.999||w.y>352.;float rd=M.g,wet=0.,gloss=0.,cm=0.;vec3 sand=vec3(.93,.70,.38);if(!town){
      float big=fbm(w*.018),fine=vn(w*7.)*.5+vn(w*19.)*.5,streak=vn(vec2(w.x*.05+w.y*.02,w.y*.55));
      sand=mix(vec3(.66,.385,.135),vec3(.84,.545,.215),smoothstep(.3,.68,big));
      sand=mix(sand,vec3(.52,.28,.095),smoothstep(.55,.9,1.-vG.y)*.8+.16*smoothstep(.55,.8,vn(w*.045+9.)));
      vec3 pale=mix(vec3(.93,.70,.36),vec3(1.,.80,.46),streak);
      sand=mix(sand,pale,rd*.82);
      wet=smoothstep(-.42,.02,cdep);sand=mix(sand,vec3(.56,.27,.095),wet*.85);
      sand*=mix(vec3(1.),tx2(w,.21,SAND),mix(.62,.38,rd)*(1.-.5*wet))*(.98+.04*fine);}
      cm=cityGround(w,sand,gloss);rd=mix(rd,1.,cm);sand*=1.-tk.r*mix(.24,.62,cm);sand*=1.+tk.g*.06*(1.-cm);
      float mt=max(smoothstep(300.,350.,w.y),max(smoothstep(300.,345.,-w.x),smoothstep(1030.,1070.,w.x))*smoothstep(-100.,-60.,w.y));vec2 mg=vec2(0.);if(mt>.001)mountain(w,vW.y,normalize(vG),mt,sand,mg);if(w.y>255.)passRoad(w,vW.y,sand,cm,gloss);
      diffuseColor.rgb=sand*M.a;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      if(cm<.999){float e=uTexel;vec2 g=vec2(trH(w+vec2(e,0.))-trH(w-vec2(e,0.)),trH(w+vec2(0.,e))-trH(w-vec2(0.,e)))/(2.*e);
      float ra=.05*(1.-rd)*(1.-wet)*smoothstep(.35,.7,vn(w*.03+4.));float r0=rip(w);
      if(mt<.99)g+=ra*vec2(rip(w+vec2(.08,0.))-r0,rip(w+vec2(0.,.08))-r0)/.08*.5;
      normal=normalize((viewMatrix*vec4(normalize(normalize(vG)-vec3(g.x,0.,g.y)*.95*(1.-cm)*(1.-mt)-vec3(mg.x,0.,mg.y)*(1.-cm)),0.)).xyz);}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {float dd=fieldAt(w+uSun.xz/uSun.y*1.3).r;float sh=mix(M.b,1.,uNight*.8)*cloud(w)*(1.-.5*(1.-exp(-dd*.9)));
      reflectedLight.directDiffuse*=sh;reflectedLight.directDiffuse+=diffuseColor.rgb*(lamp(w)*vec3(1.5,1.25,.8)*(1.+gloss*1.5)+lampPool(w)*(.95+gloss*1.7));
      vec3 rv=reflect(normalize(vW-cameraPosition),vec3(0.,1.,0.));reflectedLight.directDiffuse+=gloss*uSky*.035*(.6+.8*vn(w*.8))+gloss*uSunCol*.05*pow(max(0.,dot(rv,uSun)),24.);}`);
  };
  const K = 95, idx = [];
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i; idx.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2); }
  const index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  for (let cj = 0; cj < (NZ - 1) / K; cj++) for (let ci = 0; ci < (NX - 1) / K; ci++) {
    const P = new Float32Array((K + 1) ** 2 * 3), Q = new Float32Array((K + 1) ** 2 * 3), n = new V(); let o = 0;
    for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++, o += 3) {
      const gi = ci * K + i, gj = cj * K + j, x = gi * CELL - HALF, z = gj * CELL - HALF, g = (a, b) => H[clamp(b, 0, NZ - 1) * NX + clamp(a, 0, NX - 1)];
      n.set(g(gi - 1, gj) - g(gi + 1, gj), 2 * CELL, g(gi, gj - 1) - g(gi, gj + 1)).normalize();
      P[o] = x; P[o + 1] = g(gi, gj); P[o + 2] = z; Q[o] = n.x; Q[o + 1] = n.y; Q[o + 2] = n.z;
    }
    const geo = new THREE.BufferGeometry(); geo.setIndex(index); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m);
  }
}

// ---------- sea ----------
export function makeSea(scene) {
  const g = mergeGeometries([new THREE.PlaneGeometry(5200, 2505, 1, 1).rotateX(-Math.PI / 2).translate(380, 0, -1347.5), new THREE.PlaneGeometry(44, 38).rotateX(-Math.PI / 2).translate(OASIS[0], 0, OASIS[1])]);
  const mat = new THREE.ShaderMaterial({
    uniforms: withU({}), transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW;void main(){vW=position;vW.y=.1;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader: GL + `varying vec3 vW;
    float thread(vec2 p){p+=(vec2(vn(p*.8),vn(p*.8+5.))-.5)*1.6;float a=abs(vn(p)*2.-1.),b=abs(vn(p*1.7+9.)*2.-1.);return min(a,b*1.15);}
    float web(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 r=o+vec2(hs(i+o),hs(i+o+17.3))*.9-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
    void main(){vec2 w=vW.xz;float far=smoothstep(170.,620.,length(vW-cameraPosition));vec2 warp=vec2(vn(w*.09+uT*.12),vn(w*.09-uT*.1+7.))-.5;
      float h=mapAt(w).r,dep=swash(w)-h;if(dep<0.)discard;
      float d=dep+warp.x*.9*smoothstep(.4,2.,dep);
      vec3 c=mix(vec3(.50,.43,.20),vec3(.36,.52,.31),smoothstep(.0,.55,d));
      c=mix(c,vec3(.23,.50,.35),smoothstep(.4,1.5,d));c=mix(c,vec3(.125,.33,.29),smoothstep(1.5,3.1,d));
      c=mix(c,vec3(.095,.165,.205),smoothstep(2.8,4.4,d));c=mix(c,vec3(.032,.115,.16),smoothstep(4.2,6.6,d));
      float st=fbm(vec2(w.x*.028+w.y*.03,w.y*.11-w.x*.045)+warp*.7+uT*.02);c*=.80+.42*st;
      float sw=sin(w.y*.34+w.x*.09+warp.y*5.+uT*.9)*.5+.5;c*=.95+.1*sw*smoothstep(1.,3.,d);
      float ca=pow(1.-smoothstep(.0,.34,thread(w*.42+warp*2.+uT*.07)),2.)*smoothstep(.35,.7,vn(w*.16+uT*.08));c+=vec3(.05,.065,.035)*ca*smoothstep(.2,.9,d)*(1.-smoothstep(1.6,3.2,d));
      vec3 lit=(SUNC*.34*cloud(w)+uAmb*.42)*uSeaTint;c*=lit;
      // sparkle dashes
      vec2 gc=w*vec2(1.5,2.6)+warp*2.;vec2 gi=floor(gc),gf=fract(gc)-.5;float r=hs(gi);
      float tw=pow(max(0.,sin(uT*(1.2+r*2.6)+r*61.)),10.);float patchy=smoothstep(.46,.7,fbm(w*.035+vec2(3.,uT*.01)));
      float gl=step(.76,r)*tw*patchy*smoothstep(.42,.2,abs(gf.x))*smoothstep(.26,.1,abs(gf.y));
      c+=(1.-far)*uSunCol*gl*.5*uGlint*smoothstep(.35,1.2,d);
      // surf: torn lace rolling in, a broken line at the edge, wakes behind cars
      float cd=dep/.098;float roll=fract(cd*.05+uT*.075+vn(w*.03)*.9);float band=smoothstep(.62,.9,roll)*smoothstep(1.,.93,roll)*(1.-smoothstep(9.,21.,cd));
      float patch2=smoothstep(.43,.62,vn(w*.05+vec2(uT*.03,2.)));float lace=1.-smoothstep(.05,.2,thread(w*.8+warp*2.));lace*=smoothstep(.34,.62,vn(w*.5+warp*2.+uT*.1));
      float foam=band*patch2*lace*1.25;
      float en=vn(w*2.6+warp*4.)*.6+vn(w*7.)*.4;float pondk=step(-90.,w.y);foam*=1.-pondk;float edge=smoothstep(.055,.02,dep+en*.035-.012)*smoothstep(.38,.6,vn(w*vec2(.3,.5)+uT*.05))*smoothstep(.22,.5,en);foam=max(foam,edge*.9*(1.-pondk*.75));
      float wk=fieldAt(w).a;float wl=smoothstep(.75-min(wk,1.)*.72,.95-min(wk,1.)*.6,fbm(w*1.4+warp*2.)*.75+.35*(1.-smoothstep(.0,.3,web(w*1.3+warp*2.))));foam=max(foam,wl*smoothstep(.02,.22,wk));
      vec3 fc=vec3(1.,.95,.84)*(SUNC*.29+uAmb*.4);
      vec3 V=normalize(vW-cameraPosition);vec2 rp=vec2(vn(w*1.1+uT*.7)-vn(w*1.1+vec2(.6,0.)+uT*.7),vn(w*1.1+uT*.7)-vn(w*1.1+vec2(0.,.6)+uT*.7))*.34+vec2(vn(w*3.3-uT)-vn(w*3.3+vec2(.4,0.)-uT),0.)*.2;
      rp*=1.-far;foam*=1.-far;vec3 N=normalize(vec3(rp.x,1.,rp.y)),RR=reflect(V,N);float fr=.03+.6*pow(1.-max(0.,dot(-V,N)),4.);c+=uSky*fr*.55*smoothstep(.2,2.,d);c+=(1.-far)*uSunCol*pow(max(0.,dot(RR,uSun)),420.)*.34*uGlint*smoothstep(.35,.75,vn(w*.21+uT*.1))*smoothstep(.3,1.5,d);c+=lampPool(vec2(w.x,-94.))*.10*smoothstep(-150.,-108.,w.y);c+=vec3(1.4,1.2,.8)*lamp(w)*.16;
      float a=smoothstep(.0,.42,dep)*.93+.03;a=mix(a,1.,clamp(foam,0.,1.));c=mix(c,fc,clamp(foam,0.,1.)*.93);
      // dust shades the water too
      gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
    }` });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 1; m.frustumCulled = false; scene.add(m);
  const l = mat.clone(); l.uniforms = mat.uniforms; l.vertexShader = mat.vertexShader.replace('vW.y=.1', `vW.y=${LAKE.y}.1`); l.fragmentShader = mat.fragmentShader.replace('float h=mapAt(w).r', `if(length((w-vec2(${LAKE.x}.,${LAKE.z}.))*vec2(1.,1.15))>${LAKE.r + 7}.)discard;float h=mapAt(w).r-${LAKE.y}.`).replace('float st=fbm(', 'c=mix(vec3(.21,.27,.22),vec3(.035,.15,.165),smoothstep(.0,1.5,d));c=mix(c,vec3(.010,.065,.095),smoothstep(1.2,4.2,d));float st=fbm('); const k = new THREE.Mesh(new THREE.PlaneGeometry(124, 112).rotateX(-Math.PI / 2).translate(LAKE.x, 0, LAKE.z), l); k.renderOrder = 1; k.frustumCulled = false; scene.add(k); return m;
}

// ---------- reeds ----------
export class Reeds {
  constructor(scene, density) {
    const r = rng(11), spots = [];
    const patch = (x, z, len, wid, ang, dens, gap) => {
      const n = Math.round(len * wid * dens * density), c = Math.cos(ang), s = Math.sin(ang);
      for (let i = 0; i < n; i++) {
        const u = (r() + r() - 1) * len / 2 * 1.2, v = (r() + r() + r() - 1.5) * wid * .75 + Math.sin(u * .3 + x) * wid * .35, X = x + u * c - v * s, Z = z + u * s + v * c, d = nearest1(X, Z);
        if (d < gap || Z - coast(X) < 4 || noise(X * .22, Z * .22) < .27) continue; spots.push([X, Z, .75 + r() * .7]);
      }
    };
    const nearest1 = (x, z) => DIST[clamp(Math.round((z + HALF) / CELL), 0, NZ - 1) * NX + clamp(Math.round((x + HALF) / CELL), 0, NX - 1)];
    for (let i = 0; i < 34; i++) { const x = -250 + i * 15.2 + r() * 8, o = 8 + r() * 24, sl = (coast(x + 4) - coast(x - 4)) / 8; patch(x, coast(x) + o, 9 + r() * 17, 1.6 + r() * 2, Math.atan(sl), 4.2, r() < .4 ? 0 : 3.6); }
    for (let i = 0; i < 26; i++) { const p = at((r() * RN) | 0), side = r() < .5 ? -1 : 1, o = 8 + r() * 9; patch(p.x - p.tz * side * o, p.z + p.tx * side * o, 5 + r() * 9, 1.6 + r() * 2.4, Math.atan2(p.tz, p.tx) + r() - .5, 3.6, 4.2); }
    patch(-14, 53, 6, 3, .4, 4.5, 5);
    // one tuft = a fan of curved tapering blades
    const P = [], K = [], Cc = [], rr = rng(5), seg = 3;
    for (let b = 0; b < 19; b++) {
      const a = rr() * 6.283, lean = .12 + rr() * .48, len = .75 + rr() * .8, w = .05 + rr() * .045, ox = (rr() - .5) * .5, oz = (rr() - .5) * .5, px = -Math.sin(a), pz = Math.cos(a), tone = .75 + rr() * .5;
      const q = t => { const l = lean * t * t * len; return [ox + Math.cos(a) * l, len * t * (1 - lean * .3 * t), oz + Math.sin(a) * l]; };
      for (let s = 0; s < seg; s++) {
        const t0 = s / seg, t1 = (s + 1) / seg, A = q(t0), B = q(t1), w0 = w * (1 - t0 * .9), w1 = w * (1 - t1 * .95);
        const v = [[A[0] - px * w0, A[1], A[2] - pz * w0, t0], [A[0] + px * w0, A[1], A[2] + pz * w0, t0], [B[0] - px * w1, B[1], B[2] - pz * w1, t1], [B[0] + px * w1, B[1], B[2] + pz * w1, t1]];
        for (const i of s < seg - 1 ? [0, 1, 2, 2, 1, 3] : [0, 1, 2]) { P.push(v[i][0], v[i][1], v[i][2]); K.push(v[i][3]); const t = v[i][3]; Cc.push(lerp(.24, 1.02, t) * tone, lerp(.115, .68, t) * tone, lerp(.03, .27, t) * tone); }
      }
    }
    const base = new THREE.BufferGeometry(); base.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); base.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); base.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
    base.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const bend = s => {
      s.uniforms.uT = U.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float k;attribute vec2 bend;uniform float uT;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        {vec2 o=instanceMatrix[3].xz;float g=sin(uT*1.7+o.x*.23+o.y*.17)*.5+sin(uT*3.9+o.x*.9)*.16;vec2 b=vec2(.20,.10)*(.7+g)*(1.-min(1.,length(bend)))+bend;
        mat3 im=mat3(instanceMatrix);float s2=dot(im[0],im[0]);vec3 lb=vec3(b.x,0.,b.y)*im/s2;float kk=k*k*.6+k*.4;float bl=min(1.,length(bend));
        transformed.xz+=lb.xz*kk*1.15;transformed.y*=1.-bl*.86;}`);
    };
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); mat.onBeforeCompile = bend;
    const dm = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); dm.onBeforeCompile = bend;
    this.cells = new Map(); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new V(0, 1, 0);
    for (const s of spots) { const key = Math.floor(s[0] / 40) + ',' + Math.floor(s[1] / 40); if (!this.cells.has(key)) this.cells.set(key, { s: [] }); this.cells.get(key).s.push(s); }
    for (const c of this.cells.values()) {
      const n = c.s.length, g = new THREE.InstancedBufferGeometry(); for (const a in base.attributes) g.setAttribute(a, base.attributes[a]);
      c.bend = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); c.bend.setUsage(THREE.DynamicDrawUsage); g.setAttribute('bend', c.bend); c.press = new Float32Array(n * 2);
      const m = new THREE.InstancedMesh(g, mat, n); m.customDepthMaterial = dm;
      c.s.forEach((s, i) => { M.compose(new V(s[0], height(s[0], s[1]) - .06, s[1]), q.setFromAxisAngle(Y, r() * 6.28), new V(s[2], s[2] * (.85 + r() * .4), s[2])); m.setMatrixAt(i, M); });
      m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.boundingSphere.radius += 2; scene.add(m); c.hot = 0;
    }
    this.count = spots.length;
  }
  // cars push tufts over; they lie flat, then slowly stand again
  update(cars, dt) {
    const rec = Math.exp(-dt * .11);
    for (const [key, c] of this.cells) {
      const [kx, kz] = key.split(',').map(Number), bx = kx * 40 + 20, bz = kz * 40 + 20; let near = false;
      for (const k of cars) if (Math.abs(k.x - bx) < 24 && Math.abs(k.z - bz) < 24) near = true;
      if (near) c.hot = 25; if (c.hot <= 0) continue; c.hot -= dt;
      const p = c.press, b = c.bend.array, f = 1 - Math.exp(-dt * 14);
      for (let i = 0; i < c.s.length; i++) {
        const s = c.s[i]; p[i * 2] *= rec; p[i * 2 + 1] *= rec;
        if (near) for (const k of cars) {
          const dx = s[0] - k.x, dz = s[1] - k.z; if (dx * dx + dz * dz > 12 || k.air > .8) continue;
          const u = dx * k.cx + dz * k.cz, v = -dx * k.cz + dz * k.cx;
          if (Math.abs(u) < 2.5 && Math.abs(v) < 1.25) { const sp = Math.min(1, k.speed / 5 + .4); p[i * 2] = (k.vx / (k.speed + .1) * .8 - k.cz * v * .35) * sp; p[i * 2 + 1] = (k.vz / (k.speed + .1) * .8 + k.cx * v * .35) * sp; k.inReeds = .12; }
        }
        b[i * 2] += (p[i * 2] - b[i * 2]) * f; b[i * 2 + 1] += (p[i * 2 + 1] - b[i * 2 + 1]) * f;
      }
      c.bend.needsUpdate = true;
    }
  }
  reset() { for (const c of this.cells.values()) { c.press.fill(0); c.hot = 1; } }
}

// ---------- modelling kit: coloured primitives merged into one mesh ----------
export class Kit {
  constructor() { this.g = []; }
  add(geo, col, pos = [0, 0, 0], rot = [0, 0, 0], jit = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V(1, 1, 1)));
    g.computeVertexNormals(); const c = new C(col); if (jit) c.multiplyScalar(1 + (Math.random() - .5) * jit); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); for (const k in g.attributes) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); this.g.push(g); return this;
  }
  box(w, h, d, col, pos, rot, jit) { return this.add(new THREE.BoxGeometry(w, h, d), col, pos, rot, jit); }
  cyl(r0, r1, h, n, col, pos, rot, jit) { return this.add(new THREE.CylinderGeometry(r0, r1, h, n), col, pos, rot, jit); }
  beam(a, b, t, col, jit) { const A = new V(...a), B = new V(...b), d = B.clone().sub(A), g = new THREE.BoxGeometry(t, d.length(), t), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.clone().normalize()); g.applyQuaternion(q); return this.add(g, col, A.add(B).multiplyScalar(.5).toArray(), [0, 0, 0], jit); }
  geo() { return mergeGeometries(this.g); }
  mesh(mat = propMat) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = true; return m; }
}
export const propMat = new THREE.MeshLambertMaterial({ vertexColors: true });

// ---------- scenery ----------
export const circles = [], boxes = [], debris = [];
const wood = [0x6b4a33, 0x7a563c, 0x5c3f2c, 0x86634a], rust = 0x8a4a2a;
export function place(scene, m, x, z, a = 0, sink = 0) { m.position.set(x, height(x, z) - sink, z); m.rotation.y = -a; scene.add(m); return m; }
export function loose(scene, geo, x, z, y, r, mass, kind, a = 0, mat = propMat) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.position.set(x, height(x, z) + y, z); m.rotation.y = a; m.updateMatrix(); m.matrixAutoUpdate = false; scene.add(m);
  const d = { m, x, z, r, mass, kind, home: m.position.clone(), hq: m.quaternion.clone(), v: new V(), w: new V(), live: false, rest: y, t: 0, down: false }; debris.push(d); return d;
}
export const beam = { mesh: null, lampMat: null };
export let wires = null;
export const people = [];

export function makeScenery(scene) {
  const r = rng(77), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  const distR = (x, z) => nearest(x, z)[1];
  let n = 0; // desert plants
  const ag = new Kit();
  for (let i = 0; i < 13; i++) { const a = i * 2.4, l = .55 + (i % 4) * .17, t = .35 + (i % 3) * .28, g = new THREE.ConeGeometry(.075, l, 3).translate(0, l / 2, 0).rotateZ(-t).rotateY(a); ag.add(g, i % 3 ? 0x3d4a22 : 0x5d6a30); }
  const agN = 520, agave = new THREE.InstancedMesh(ag.geo(), propMat, agN);
  while (n < agN) { const x = (r() * 2 - 1) * 285, z = coast(x) + 45 + r() * 380; if (z > 290 || distR(x, z) < 7 || noise(x * .03 + 50, z * .03) < .45) continue; const s = .6 + r() * 1.1; agave.setMatrixAt(n++, M.compose(new V(x, height(x, z) - .04, z), q.setFromEuler(new THREE.Euler(0, r() * 6.3, 0)), new V(s, s * (1 + r() * .6), s))); }
  agave.castShadow = true; scene.add(agave);

  // the shack by the start
  const k = new Kit(), pick = () => wood[(r() * 4) | 0];
  for (let x = -3; x < 3; x += .3) { k.box(.28, 2.7 + r() * .1, .08, pick(), [x + .15, 1.35, -2.5], [0, 0, 0], .2); if (Math.abs(x + .9) > .5) k.box(.28, 2.7, .08, pick(), [x + .15, 1.35, 2.5], [0, 0, 0], .2); else k.box(.28, .9, .08, pick(), [x + .15, .45, 2.5]); }
  for (let z = -2.5; z < 2.5; z += .3) { k.box(.08, 2.7 + r() * .1, .28, pick(), [-3, 1.35, z + .15], [0, 0, 0], .2); if (Math.abs(z - .1) > .55) k.box(.08, 4.1, .28, pick(), [3, 2.05, z + .15], [0, 0, 0], .2); else k.box(.08, 1.9, .28, pick(), [3, 3.15, z + .15]); }
  for (let x = -3.4; x < 3; x += .22) k.box(.13, .07, 5.7, r() < .2 ? 0x9a6a4a : 0xb79c80, [x, 2.86 + (x + 3) * .035, 0], [0, 0, .035], .16); k.box(6.5, .04, 5.65, 0x8d735c, [-.15, 2.88, 0], [0, 0, .035]);
  for (let z = -2.7; z < 2.8; z += .22) k.box(2.3, .06, .13, 0xb59a7e, [4.15, 2.55, z], [0, 0, -.16], .16); k.box(2.3, .03, 5.5, 0x8d735c, [4.15, 2.53, 0], [0, 0, -.16]);
  for (const z of [-2.5, 0, 2.5]) k.box(.14, 2.5, .14, 0x5c3f2c, [5.1, 1.2, z]); k.box(2.2, .14, 5.4, 0x6b4a33, [4.1, .1, 0]);
  k.box(.12, 1, 3, 0xd9c9a6, [3.12, 3.35, 0]); k.box(.6, .9, .6, 0x4c6a6e, [3.9, .55, -1.8]); k.cyl(.3, .3, .8, 10, rust, [4.4, .5, 1.7]);
  const shack = place(scene, k.mesh(), -30, 50, .12, .05); boxes.push({ x: -29.2, z: 50.1, hx: 4.4, hz: 2.8, c: Math.cos(.12), s: Math.sin(.12) });

  // start truss
  const s0 = at(0), ang = Math.atan2(s0.tz, s0.tx), t = new Kit(), W = 9.2, HH = 6.4, TC = 0x7a4326;
  for (const sd of [-1, 1]) { for (const a of [-.4, .4]) for (const b of [-.4, .4]) t.beam([a, -.6, sd * W + b], [a, HH + .8, sd * W + b], .1, TC); for (let y = 0; y < HH; y += .8) { t.beam([-.4, y, sd * W - .4], [.4, y + .8, sd * W - .4], .055, TC); t.beam([-.4, y, sd * W + .4], [.4, y + .8, sd * W + .4], .055, TC); t.beam([-.4, y, sd * W - .4], [-.4, y + .8, sd * W + .4], .055, TC); t.beam([.4, y + .8, sd * W - .4], [.4, y, sd * W + .4], .055, TC); } circles.push({ x: s0.x - s0.tz * sd * W, z: s0.z + s0.tx * sd * W, r: .7 }); }
  for (const a of [-.4, .4]) for (const y of [HH, HH + .8]) t.beam([a, y, -W], [a, y, W], .1, TC); for (let z = -W; z < W - .1; z += .92) { t.beam([-.4, HH, z], [-.4, HH + .8, z + .92], .055, TC); t.beam([.4, HH + .8, z], [.4, HH, z + .92], .055, TC); t.beam([-.4, HH + .8, z], [.4, HH + .8, z + .92], .055, TC); }
  const truss = place(scene, t.mesh(), s0.x, s0.z, ang);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#c8371e'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#fff3d8'; c.font = '900 italic 84px Saira, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DUNE & TIDE BATTLE', 512, 68);
  const bt = new THREE.CanvasTexture(cv); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8; const ban = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.6), new THREE.MeshLambertMaterial({ map: bt, side: THREE.DoubleSide })); ban.position.set(.5, HH - .5, 0); ban.rotation.y = Math.PI / 2; ban.castShadow = true; truss.add(ban);
  // painted start line
  const ln = document.createElement('canvas'); ln.width = 32; ln.height = 256; const lc = ln.getContext('2d'); for (let y = 0; y < 16; y++) for (let x = 0; x < 2; x++) { lc.fillStyle = (x + y) % 2 ? '#fff6e0' : '#3a2a1c'; lc.globalAlpha = .75; lc.fillRect(x * 16, y * 16, 16, 16); }
  const lt = new THREE.CanvasTexture(ln); lt.colorSpace = THREE.SRGBColorSpace; const lg = new THREE.PlaneGeometry(1.5, 12, 2, 24).rotateX(-Math.PI / 2), lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) { const lx = lp.getX(i), lz = lp.getZ(i), X = s0.x + lx * s0.tx - lz * s0.tz, Z = s0.z + lx * s0.tz + lz * s0.tx; lp.setXYZ(i, X, height(X, Z) + .05, Z); } const lm = new THREE.Mesh(lg, new THREE.MeshLambertMaterial({ map: lt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); lm.receiveShadow = true; scene.add(lm);

  // power line with sagging wires
  const lines = [], pole = new Kit().cyl(.09, .15, 9, 7, 0x4a3223, [0, 4, 0]).box(.12, .14, 2.6, 0x4a3223, [0, 7.9, 0]).box(.1, .12, 1.8, 0x4a3223, [0, 7.2, 0]).geo(); const poles = [];
  for (let i = 0; i < 15; i++) { const x = -262 + i * 38, z = 18 + Math.sin(i * .7) * 9 - i * 1.5; let zz = z; while (distR(x, zz) < 9 || road(x, zz) > .05) zz += 4; poles.push([x, zz]); circles.push({ x, z: zz, r: .32 }); const m = new THREE.Mesh(pole, propMat); m.castShadow = true; m.position.set(x, height(x, zz), zz); m.rotation.y = r() * .2; m.rotation.z = (r() - .5) * .08; scene.add(m); }
  for (let i = 0; i < 14; i++) for (const [y, o] of [[8, -1.2], [8, 1.2], [7.3, -.8], [7.3, .8]]) { const [a, b] = [poles[i], poles[i + 1]], ya = height(...a) + y, yb = height(...b) + y; for (let s = 0; s < 14; s++) for (const u of [s / 14, (s + 1) / 14]) lines.push(lerp(a[0], b[0], u), lerp(ya, yb, u) - 4 * u * (1 - u) * 1.5, lerp(a[1], b[1], u) + o); }
  const lgw = new THREE.BufferGeometry(); lgw.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); const wl = new THREE.LineSegments(lgw, new THREE.LineBasicMaterial({ color: 0x3a281b })); wl.castShadow = true; scene.add(wl);

  // breakable fences; each post remembers its wires
  const post = new Kit().box(.13, 1.5, .13, 0x4e3626, [0, .1, 0]).geo(), wp = []; wires = { segs: [] };
  const fence = (P) => { let prev = null; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(L / 2.8)); for (let j = i ? 1 : 0; j <= m; j++) { const x = lerp(a[0], b[0], j / m), z = lerp(a[1], b[1], j / m), d = loose(scene, post, x, z, .55, .25, .05, 'wood', r()); d.wires = []; if (prev) for (const y of [.35, .7, 1.05]) { const id = wp.length / 3; for (let s = 0; s < 4; s++) for (const u of [s / 4, (s + 1) / 4]) wp.push(lerp(prev.x, x, u), lerp(height(prev.x, prev.z), height(x, z), u) + y - .22 * u * (1 - u) * 2, lerp(prev.z, z, u)); prev.wires.push([id, 8]); d.wires.push([id, 8]); } prev = d; } } };
  fence([[-39, 59], [-41, 42], [-24, 40], [-18, 44]]); fence([[-20, 58], [-14, 57.5]]); fence([[24, 80], [52, 76]]); fence([[-222, -30], [-226, -62]]); fence([[246, -62], [240, -90]]); fence([[-196, 88], [-203, 104], [-200, 120]]); fence([[-130, 150], [-104, 148]]);
  const wg = new THREE.BufferGeometry(); wires.attr = new THREE.Float32BufferAttribute(wp, 3); wires.home = Float32Array.from(wp); wg.setAttribute('position', wires.attr); const wm = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x3b2a1e })); wm.castShadow = true; wm.frustumCulled = false; scene.add(wm);

  // marker flags on bends, tyres, barrels, crates, cones
  const flag = c => new Kit().cyl(.03, .04, 2, 5, 0x3d2c20, [0, .3, 0]).box(.75, .42, .03, c, [.38, 1.05, 0]).geo(), fr = flag(0xc8371e), fw = flag(0xf4ead2);
  for (let i = 6; i < RN; i += 14) { const p = at(i); if (Math.abs(p.k) < .012) continue; const sd = p.k > 0 ? -1 : 1, x = p.x - p.tz * sd * 7.6, z = p.z + p.tx * sd * 7.6; if (z - coast(x) < -4) continue; loose(scene, i % 28 < 14 ? fr : fw, x, z, .7, .25, .03, 'flag', r() * .6 - .3); }
  const tyre = new THREE.TorusGeometry(.34, .15, 7, 14).rotateX(Math.PI / 2), tc = new Float32Array(tyre.attributes.position.count * 3).fill(.022); tyre.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  const barrel = new Kit().cyl(.36, .36, 1, 12, 0xb5452a, [0, 0, 0]).cyl(.375, .375, .06, 12, 0x7a2d1a, [0, .2, 0]).cyl(.375, .375, .06, 12, 0x7a2d1a, [0, -.2, 0]).cyl(.33, .33, .02, 12, 0x54281a, [0, .5, 0]).geo();
  const crate = new Kit().box(.8, .8, .8, 0xa9794a, [0, 0, 0]).box(.86, .1, .86, 0x7d5632, [0, .33, 0]).box(.86, .1, .86, 0x7d5632, [0, -.33, 0]).geo();
  const cone = new Kit().cyl(.06, .3, .8, 10, 0xf2601f, [0, .08, 0]).cyl(.15, .215, .2, 10, 0xfff3d8, [0, .14, 0]).box(.62, .05, .62, 0xc94a18, [0, -.29, 0]).geo();
  const rows = (i, sd, off, geo, y, rr, mass, kind, cnt, gap) => { for (let j = 0; j < cnt; j++) { const p = at(i + Math.round(j * gap / DS)); loose(scene, geo, p.x - p.tz * sd * off, p.z + p.tx * sd * off, y, rr, mass, kind, r() * 6); } };
  rows(-6, 1, 8, tyre, .14, .5, .12, 'tyre', 9, 1.6); rows(-6, 1, 8, tyre, .44, .5, .12, 'tyre', 9, 1.6); rows(4, -1, 8, tyre, .14, .5, .12, 'tyre', 6, 1.6);
  rows(jumps[0] - 12, 1, 6.5, barrel, .5, .45, .16, 'barrel', 4, 3); rows(jumps[1] - 10, -1, 6.4, crate, .4, .5, .12, 'crate', 4, 2.6); rows(jumps[2] - 10, 1, 6.4, barrel, .5, .45, .16, 'barrel', 4, 3);
  for (const J of jumps) for (const sd of [-1, 1]) rows(J - 5, sd, 5.4, cone, .32, .3, .02, 'cone', 3, 2);
  rows(idxNear(76, coast(76) + 13), -1, 6.5, crate, .4, .5, .12, 'crate', 5, 1.5); rows(idxNear(-206, 66), 1, 8, tyre, .14, .5, .12, 'tyre', 8, 1.5);

  // shipwreck in the shallows
  const sh = new Kit(), rib = [[-9, 1.3, 2.6], [-6, 2.6, 2.3], [-1, 3, 2.1], [4, 2.8, 2.2], [7.5, 1.7, 2.7], [10, .15, 3.4]]; const quad = (a, b, c, d, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); sh.add(g, col, [0, 0, 0], [0, 0, 0], .25); };
  for (let i = 0; i < 5; i++) { const [x0, w0, h0] = rib[i], [x1, w1, h1] = rib[i + 1]; for (const s of [-1, 1]) for (let l = 0; l < 3; l++) { const f = [.35, .75, .95, 1], y0 = h0 * l / 3, y1 = h1 * l / 3, y2 = h1 * (l + 1) / 3, y3 = h0 * (l + 1) / 3, A = [x0, y0, s * w0 * f[l]], B = [x1, y1, s * w1 * f[l]], Cc = [x1, y2, s * w1 * f[l + 1]], D = [x0, y3, s * w0 * f[l + 1]]; if (i === 2 && l === 2 && s > 0) continue; const col = l === 2 ? 0xb9a184 : l ? 0x8f5636 : 0x6e3a24; quad(A, B, Cc, D, col); quad(D, Cc, B, A, 0x4a2a1c); } if (i !== 2) { quad([x0, h0 * .8, w0], [x1, h1 * .8, w1], [x1, h1 * .8, -w1], [x0, h0 * .8, -w0], 0x7d5a3e); } }
  sh.box(3.4, 2.4, 3, 0xc4b295, [-4.4, 3.2, 0]).box(3.8, .16, 3.5, 0x8a4a2a, [-4.4, 4.45, 0]).box(.05, .7, 2.2, 0x1d2324, [-2.68, 3.7, 0]).cyl(.5, .55, 1.6, 10, 0x8a4a2a, [-5, 5.2, 0]).beam([2, 2, 0], [2.6, 8.6, .5], .16, 0x5c3a26).beam([2.3, 5, .2], [6.6, 6.7, .5], .1, 0x5c3a26);
  const wx = -30, wz = coast(wx) - 7, wreck = sh.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); place(scene, wreck, wx, wz, .35, .5); wreck.rotation.x = .26; for (const o of [-6, -2, 2, 6]) circles.push({ x: wx + o * Math.cos(.35), z: wz + o * Math.sin(.35), r: 3 });

  // lighthouse
  const lh = new Kit(), lx = 236, lz = coast(236) + 15; for (let i = 0; i < 6; i++) lh.cyl(2.3 - (i + 1) * .19, 2.3 - i * .19, 2.6, 16, i % 2 ? 0xc8371e : 0xf6ecd8, [0, 1.3 + i * 2.6, 0]); lh.cyl(1.8, 1.8, .25, 16, 0x3b2a20, [0, 15.7, 0]).cyl(1.3, 1.6, .8, 12, 0xc8371e, [0, 18.3, 0]).cyl(.05, .9, .8, 12, 0xc8371e, [0, 19, 0]).box(1, 2, .3, 0x4a3223, [0, 1, 2.25]); for (let i = 0; i < 8; i++) lh.box(.08, 1.9, .08, 0x3b2a20, [Math.cos(i * .785) * 1.1, 16.8, Math.sin(i * .785) * 1.1]);
  const L = place(scene, lh.mesh(), lx, lz); circles.push({ x: lx, z: lz, r: 2.5 });
  beam.lampMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0 }); const bulb = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1.5, 10), beam.lampMat); bulb.position.y = 16.7; L.add(bulb);
  const bg = new THREE.ConeGeometry(7, 70, 20, 1, true).translate(0, -35, 0).rotateZ(Math.PI / 2 + .1); beam.mesh = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { o: { value: 0 } }, vertexShader: 'varying float d;void main(){d=length(position)/70.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float d;uniform float o;void main(){gl_FragColor=vec4(1.,.85,.5,1.)*o*pow(1.-min(d,1.),1.6)*.35;}' })); beam.mesh.position.y = 16.7; L.add(beam.mesh);

  // small camp: tents and a parked van for the crowd
  const tent = new Kit(); { const g = new THREE.CylinderGeometry(.02, 2.2, 2.2, 4, 1).rotateY(.785); tent.add(g, 0xe9dcc0, [0, 1.1, 0]).box(.1, 2.6, .1, 0x4a3223, [0, 1.3, 0]).box(.9, .4, .03, 0xc8371e, [.45, 2.4, 0]); }
  const tg = tent.geo(); for (const [x, z] of [[8, 92], [15, 95], [-150, 154], [-141, 157], [96, 74]]) { const m = new THREE.Mesh(tg, propMat); m.castShadow = m.receiveShadow = true; place(scene, m, x, z, r()); circles.push({ x, z, r: 1.8 }); }
  // spectators
  const pg = new Kit().box(.34, .55, .24, 0xffffff, [0, .95, 0]).box(.3, .7, .2, 0x3c342c, [0, .35, 0]).add(new THREE.IcosahedronGeometry(.17, 1), 0x8a5a3c, [0, 1.4, 0]).cyl(.02, .24, .1, 8, 0xe9d9b0, [0, 1.53, 0]).box(.1, .5, .12, 0xffffff, [.24, 1.2, 0]).box(.1, .5, .12, 0xffffff, [-.24, 1.2, 0]).geo();
  const spots = []; for (let i = 0; i < 16; i++) spots.push([4 + i * .5, 1, 10.5]); for (let i = 0; i < 12; i++) spots.push([jumps[0] + 2 + i * .6, 1, 10.5]); for (let i = 0; i < 12; i++) spots.push([jumps[2] - 2 + i * .7, -1, 11]);
  const pm = new THREE.InstancedMesh(pg, propMat, spots.length), cols = [0xd8432a, 0xf0e2c2, 0x2f6f73, 0xe39a35, 0x86503a, 0x5b7d8c]; spots.forEach(([i, sd, o], j) => { const p = at(Math.round(i)), oo = o + r() * 2.2, x = p.x - p.tz * sd * oo + r(), z = p.z + p.tx * sd * oo + r(); people.push({ x, z, x0: x, z0: z, a: Math.atan2(p.tx * sd, p.tz * sd) + r() * .6, ph: r() * 6.3, s: .92 + r() * .2 }); pm.setColorAt(j, new C(cols[(r() * 6) | 0])); }); pm.castShadow = true; pm.frustumCulled = false; people.mesh = pm; scene.add(pm);
}
export function snapWires(d) { for (const [i, n] of d.wires || []) for (let j = 0; j < n; j++) wires.attr.setY(i + j, -50); wires.attr.needsUpdate = true; }
export function resetProps() { wires.attr.array.set(wires.home); wires.attr.needsUpdate = true; for (const d of debris) { d.m.position.copy(d.home); d.m.quaternion.copy(d.hq); d.m.updateMatrix(); d.live = d.down = false; d.x = d.home.x; d.z = d.home.z; } for (const p of people) { p.x = p.x0; p.z = p.z0; } }
