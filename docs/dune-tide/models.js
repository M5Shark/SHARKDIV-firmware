// Car bodies: smooth lofted sheet metal, real window openings, alloy wheels, lamps, grilles and trim.
// Every vertex carries a surface type: metalness, roughness, and a tag (1 paint, 2 headlamp, 3 tail lamp).
import * as THREE from 'three';
const V = THREE.Vector3, C = THREE.Color, sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const PAINT = [0, .26, 1], GLASS = [.86, .06, 0], CHROME = [1, .16, 0], BLACK = [0, .55, 0], RUBBER = [0, .92, 0], ALLOY = [.9, .3, 0], LAMP = [.2, .12, 2], TAIL = [.1, .2, 3];
const curve = (P, soft = .07) => { const f = x => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return mix(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return P[P.length - 1][1]; }; return x => (f(x - soft) + 2 * f(x - soft / 2) + 2 * f(x) + 2 * f(x + soft / 2) + f(x + soft)) / 8; };

export class Shell {
  constructor() { this.P = []; this.N = []; this.C = []; this.M = []; }
  v(p, n, c, m) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c.r, c.g, c.b); this.M.push(m[0], m[1], m[2]); }
  grid(G, pick) { // smooth skin over a grid of points; pick(i, j) gives [colour, surface]
    const I = G.length, J = G[0].length, nr = G.map((row, i) => row.map((_, j) => { const a = G[Math.max(0, i - 1)][j], b = G[Math.min(I - 1, i + 1)][j], c = G[i][Math.max(0, j - 1)], d = G[i][Math.min(J - 1, j + 1)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map(v => v / l); }));
    for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - 1; j++) { const k = pick(i, j); if (!k) continue; const c = new C(k[0]); for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) this.v(G[a][b], nr[a][b], c, k[1]); } return this;
  }
  cap(S, sx, col, m) { const c = new C(col), n = [sx, 0, 0], J = S.length; for (let j = 0; j < (J - 1) / 2; j++) { const a = S[j], b = S[j + 1], d = S[J - 1 - j], e = S[J - 2 - j], T = sx > 0 ? [a, d, b, b, d, e] : [a, b, d, b, e, d]; for (const p of T) this.v(p, n, c, m); } return this; }
  add(g, col, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(1, 1, 1))); const p = g.attributes.position, n = g.attributes.normal, c = new C(col); for (let i = 0; i < p.count; i++) this.v([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], c, m); return this; }
  box(w, h, d, col, m, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), col, m, x, y, z, rx, ry, rz); }
  // rounded block: soft edges that catch the light
  soft(w, h, d, e, col, m, x, y, z, rx, ry, rz) { const g = new THREE.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, v = new V(), c = new V(), H = [w / 2 - e, h / 2 - e, d / 2 - e]; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)].map((t, k) => { const s = [w, h, d][k] / 2, f = Math.round(t / s * 3); return Math.abs(f) === 3 ? Math.sign(f) * s : Math.abs(f) === 2 ? Math.sign(f) * (s - e * .3) : Math.abs(f) === 1 ? Math.sign(f) * (s - e) : 0; }); v.set(...q); c.set(Math.max(-H[0], Math.min(H[0], v.x)), Math.max(-H[1], Math.min(H[1], v.y)), Math.max(-H[2], Math.min(H[2], v.z))); v.sub(c).normalize(); p.setXYZ(i, c.x + v.x * e, c.y + v.y * e, c.z + v.z * e); n.setXYZ(i, v.x, v.y, v.z); } return this.add(g, col, m, x, y, z, rx, ry, rz); }
  cyl(a, b, h, n, col, m, x, y, z, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(a, b, h, n), col, m, x, y, z, rx, ry, rz); }
  bar(a, b, t, col, m) { const A = new V(...a), B = new V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(t, t, d.length(), 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize())); A.add(B).multiplyScalar(.5); return this.add(g, col, m, A.x, A.y, A.z); }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.P], ['normal', this.N], ['color', this.C], ['mr', this.M]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; }
}

// one wheel, axle along z, outer face at +z and -z alike
export function wheel(S, x, y, z, r, w = .23, spokes = 5, rim = 0xc9ccd0, style = ALLOY) {
  const t = [[r * .68, -w / 2 + .01], [r * .9, -w / 2], [r * .97, -w / 2 + .025], [r, -w / 2 + .06], [r, w / 2 - .06], [r * .97, w / 2 - .025], [r * .9, w / 2], [r * .68, w / 2 - .01]].map(p => new THREE.Vector2(...p));
  S.add(new THREE.LatheGeometry(t, 26), 0x14130f, RUBBER, x, y, z, Math.PI / 2, 0, 0); for (const s of [-1, 1]) {
    S.add(new THREE.TorusGeometry(r * .67, .018, 6, 26), rim, style, x, y, z + s * (w / 2 - .012)); S.cyl(r * .66, r * .66, .01, 22, 0x0d0d0c, BLACK, x, y, z + s * (w / 2 - .075), Math.PI / 2, 0, 0); S.cyl(r * .42, r * .42, .012, 18, 0x8b8a86, [.9, .42, 0], x, y, z + s * (w / 2 - .066), Math.PI / 2, 0, 0);
    for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; S.box(r * .60, r * (spokes > 6 ? .09 : .17), .035, rim, style, x + Math.cos(a) * r * .36, y + Math.sin(a) * r * .36, z + s * (w / 2 - .035), 0, 0, a); } S.cyl(r * .13, r * .15, .05, 10, rim, style, x, y, z + s * (w / 2 - .028), Math.PI / 2, 0, 0);
  } return S;
}

// spec: L length, W half width, sill, r wheel radius, w [front, rear] axle x, hood [[x, y]..] deck line, roof [[x, y]..] roof line,
// win [[a, b]..] side windows, rf / rr where windscreen / rear screen begin
export function body(S, o) {
  const { L, W, r } = o, h2 = L / 2, ra = r + (o.arch ?? .065), hood = curve(o.hood, .05), roof = curve(o.roof, o.soft ?? .06), P = o.paint ?? 0xffffff, sill = o.sill, X = [];
  const wide = x => W * (1 - (o.nose ?? .15) * sm(h2 - .85, h2, x) ** 1.6 - (o.tail ?? .10) * sm(h2 - .6, h2, -x) ** 1.8);
  for (let i = 0; i <= 44; i++) X.push(-h2 + L * i / 44); for (const w of o.w) for (const k of [1, .985, .94, .86, .74, .58, .38, .18, 0]) X.push(w - ra * k, w + ra * k); for (const [a, b] of o.win) X.push(a, b); X.push(o.rf, o.rr, h2 - .03, h2 - .008, -h2 + .03, -h2 + .008); X.sort((a, b) => a - b); const xs = X.filter((x, i) => !i || x - X[i - 1] > .006);
  const VR = [0, .08, .2, .36, .52, .6, .74, .88, 1], BZ = [.945, .985, 1, 1.002, 1, .984, .974, .96, .94];
  const sec = x => { const e = sm(h2 - .10, h2, Math.abs(x)), w = wide(x) * (1 - .035 * e), yt = hood(x) - .035 * e; let yb = sill + (o.lift ?? .06) * sm(h2 - .7, h2, Math.abs(x)); for (const a of o.w) { const d = Math.abs(x - a); if (d < ra) yb = Math.max(yb, r + Math.sqrt(ra * ra - d * d)); }
    let fl = 0; for (const a of o.w) fl += (o.flare ?? .035) * sm(ra + .30, ra - .02, Math.abs(x - a)); const H = [], ys = yt - .075; VR.forEach((v, i) => H.push([x, mix(yb, ys, v), w * BZ[i] + fl * sm(.98, .5, v)])); H.push([x, yt - .028, w * .918], [x, yt - .004, w * .875]); for (const f of [.7, .5, .3, .12, 0]) H.push([x, yt + (o.crown ?? .035) * (1 - (f / .875) ** 2), w * f]); return [...H, ...H.slice(0, -1).reverse().map(p => [p[0], p[1], -p[2]])]; };
  const G = xs.map(sec); S.grid(G, (i, j) => { const jj = Math.min(j, G[0].length - 2 - j); return jj < 1 ? [0x1a1917, BLACK] : [P, PAINT]; }); S.cap(G[0], -1, P, PAINT).cap(G[G.length - 1], 1, P, PAINT);
  S.box(L - .3, .34, (W - .17) * 2, 0x0b0b0a, RUBBER, 0, sill + .2, 0); for (const w of o.w) { S.box(ra * 2.1, r * 1.1, (W - .30) * 2, 0x080807, RUBBER, w, r * 1.35, 0); for (const s of [1, -1]) S.add(new THREE.TorusGeometry(ra, o.lip ?? .022, 6, 22, Math.PI), o.trim ?? P, o.trim !== undefined ? BLACK : PAINT, w, r, s * (W + (o.flare ?? .035) - .012)); }
  // cabin
  if (o.roof) {
    const a = o.roof[0][0], b = o.roof[o.roof.length - 1][0], gx = [...xs.filter(x => x > a + .012 && x < b - .012), a, b, o.rf - .04, o.rr + .04].sort((p, q) => p - q), top = Math.max(...o.roof.map(p => p[1])), rw = W * (o.rw ?? .70), base = x => hood(x) - .012, zAt = (x, y) => mix(wide(x) * .892, rw, Math.min(1, (y - base(x)) / (top - base(x)))) - .10 * sm(b - .5, b, x);
    const cs = x => { const y0 = base(x), y1 = Math.max(roof(x), y0 + .004), H = []; for (const v of [0, .1, .45, .86, .96]) { const y = mix(y0, y1, v); H.push([x, y, zAt(x, y)]); } const z = zAt(x, y1); for (const [f, d] of [[.955, .004], [.86, 0], [.6, 0], [.3, 0], [0, 0]]) H.push([x, y1 - d + .035 * (1 - f * f) * sm(0, .3, y1 - y0), z * f]); return [...H, ...H.slice(0, -1).reverse().map(p => [p[0], p[1], -p[2]])]; };
    const K = gx.map(cs), J = K[0].length; S.grid(K, (i, j) => { const x = (gx[i] + gx[i + 1]) / 2, jj = Math.min(j, J - 2 - j), scr = x > o.rf || x < o.rr; if (jj < 4) return jj > 0 && jj < 3 && o.win.some(([p, q]) => x > p && x < q) ? [0x6d787e, GLASS] : [jj === 0 ? 0x161614 : P, jj === 0 ? BLACK : PAINT]; if (scr && jj > 5 && !(x < o.rr && o.noback)) return [0x6d787e, GLASS]; return [o.roofCol ?? P, PAINT]; });
    for (const s of [1, -1]) { const x = o.mirror ?? o.rf + .42; S.soft(.15, .125, .19, .05, P, PAINT, x, hood(x) + .09, s * (wide(x) * .9 + .10), 0, s * -.15, 0).box(.012, .08, .13, 0xb9c3c8, CHROME, x - .074, hood(x) + .09, s * (wide(x) * .9 + .10), 0, s * -.15, 0); }
    if (o.wipers !== false) for (const z of [-.42, .12]) { const x = b - .10; S.bar([x, hood(x) + .035, z], [x - .30, roof(x - .30) + .035, z + .42], .008, 0x0c0c0c, BLACK); }
  }
  return S;
}
// lamps, grille, bumpers, plates, handles
export function trim(S, o) {
  const h = o.L / 2, W = o.W, yl = o.ly ?? .64, zf = W * (1 - (o.nose ?? .15)) * .97, zr = W * (1 - (o.tail ?? .1)) * .97, bm = o.bump ?? 0x1b1a18, lw = o.lw ?? .36;
  for (const s of [1, -1]) {
    S.box(.05, .165, lw + .04, 0x101010, BLACK, h - .012, yl, s * (zf - lw / 2 - .02)).box(.05, .13, lw, 0xe9edf0, LAMP, h, yl, s * (zf - lw / 2 - .02)).box(.052, .13, .09, 0xe08a22, [0, .2, 0], h - .002, yl, s * (zf - .055)).cyl(.055, .055, .03, 14, 0xf6f8fa, CHROME, h + .018, yl, s * (zf - lw / 2 - .05), 0, 0, Math.PI / 2);
    S.box(.05, .17, .40, 0x101010, BLACK, -h + .012, yl + .06, s * (zr - .22)).box(.05, .13, .36, 0x8d0f0a, TAIL, -h, yl + .06, s * (zr - .22)).box(.052, .05, .10, 0xe6e2d8, [0, .2, 0], -h - .001, yl + .06, s * (zr - .36)).cyl(.035, .035, .16, 10, 0x9b9a96, CHROME, -h - .02, o.sill + .03, s * (o.exh ?? .5), 0, 0, Math.PI / 2);
    for (const x of o.han ?? []) S.box(.16, .025, .03, o.hc ?? 0xb9bcc0, CHROME, x, o.hy ?? .80, s * (W * .985 + .008)); S.box((o.w[0] - o.w[1]) - o.r * 2 - .2, .05, .02, 0x171614, BLACK, (o.w[0] + o.w[1]) / 2, o.sill + .2, s * (W + .004));
  }
  const gw = zf * 2 - lw * 2 - .16; S.box(.04, .15, gw, 0x0c0c0c, BLACK, h - .008, yl, 0); for (let i = 0; i < 4; i++) S.box(.02, .012, gw - .04, 0xa9acb0, CHROME, h + .014, yl - .054 + i * .036, 0); S.cyl(.045, .045, .02, 16, 0xd9dbde, CHROME, h + .024, yl, 0, 0, 0, Math.PI / 2);
  S.soft(.17, .19, zf * 2 + .07, .05, bm, BLACK, h - .008, o.sill + .15, 0).box(.05, .035, zf * 2 + .02, 0x9c9fa3, CHROME, h + .068, o.sill + .19, 0).soft(.17, .20, zr * 2 + .07, .05, bm, BLACK, -h + .008, o.sill + .17, 0).box(.05, .035, zr * 2 + .02, 0x9c9fa3, CHROME, -h - .068, o.sill + .215, 0);
  S.box(.012, .105, .46, 0xefece2, [0, .4, 0], h + .082, o.sill + .115, 0).box(.012, .105, .46, 0xe9c23a, [0, .4, 0], -h - .082, o.sill + .115, 0); for (const z of [-.13, -.04, .05, .14]) for (const s of [1, -1]) S.box(.014, .055, .045, 0x161616, BLACK, s * (h + .083), o.sill + .115, z); return S;
}
export const RALLY = { L: 4.3, W: .84, sill: .27, r: .36, arch: .055, w: [1.32, -1.3], flare: .062, nose: .10, tail: .06, crown: .03, lip: .026, hood: [[-2.15, .87], [-1.5, .93], [-1.3, .935], [.9, .93], [1.2, .90], [2.0, .80], [2.15, .765]], roof: [[-1.62, .935], [-1.02, 1.36], [-.5, 1.405], [.12, 1.385], [.95, .935]], rf: .12, rr: -1.02, win: [[-1.22, -.98], [-.90, -.27], [-.19, .56]], pan: [-.23, .72, -.92, .9], ly: .635 };
export const SPEC = {
  sedan: { L: 4.55, W: .88, sill: .26, r: .33, w: [1.38, -1.32], hood: [[-2.27, .93], [-1.6, 1.0], [1.05, .985], [1.35, .95], [2.05, .82], [2.27, .72]], roof: [[-1.95, 1.0], [-1.25, 1.36], [-.6, 1.445], [.1, 1.42], [1.2, .975]], rf: .12, rr: -1.18, win: [[-1.42, -1.16], [-1.08, -.38], [-.30, .74]], pan: [-.34, .82, -1.13, .97], han: [-.62, .16], hy: .845, spokes: 5 },
  van: { L: 5.2, W: .98, sill: .32, r: .36, w: [1.72, -1.55], hood: [[-2.6, 1.12], [1.5, 1.12], [1.8, 1.08], [2.45, .95], [2.6, .84]], roof: [[-2.58, 1.12], [-2.54, 1.98], [-2.3, 2.12], [.9, 2.1], [1.25, 2.02], [2.02, 1.09]], soft: .03, rf: 1.22, rr: -2.53, rw: .84, noback: 1, win: [[.62, 1.62]], pan: [.5, 1.68, -.9, 1.1], han: [.62, -.8], hy: .98, ly: .74, spokes: 8, nose: .12, tail: .03 },
  bus: { L: 9.3, W: 1.2, sill: .38, r: .46, w: [3.0, -2.7], hood: [[-4.65, 1.42], [4.3, 1.42], [4.65, 1.36]], roof: [[-4.63, 1.42], [-4.58, 2.72], [-4.3, 2.9], [4.15, 2.9], [4.35, 2.8], [4.62, 1.42]], soft: .03, rf: 4.3, rr: -4.57, rw: .93, win: [[-4.2, -2.75], [-2.65, -1.2], [-1.1, .35], [.45, 1.9], [2.0, 3.2], [3.3, 4.2]], pan: [3.25, 4.25, 1.95, 1.4], ly: .82, lw: .3, nose: .05, tail: .03, mirror: 4.45, wipers: false, spokes: 8 },
  hatch: { L: 3.95, W: .85, sill: .25, r: .32, w: [1.24, -1.22], hood: [[-1.97, .96], [-1.4, .99], [1.0, .97], [1.25, .94], [1.8, .80], [1.97, .70]], roof: [[-1.94, .98], [-1.62, 1.36], [-1.2, 1.47], [.05, 1.45], [1.12, .96]], rf: .08, rr: -1.55, win: [[-1.45, -1.1], [-1.0, -.32], [-.24, .7]], pan: [-.28, .78, -1.04, .95], han: [-.56, .18], hy: .84, spokes: 7, nose: .19 },
  suv: { L: 4.7, W: .96, sill: .38, r: .40, w: [1.45, -1.4], hood: [[-2.35, 1.12], [1.05, 1.13], [1.35, 1.10], [2.15, .98], [2.35, .86]], roof: [[-2.28, 1.12], [-2.05, 1.58], [-1.7, 1.74], [.0, 1.73], [.3, 1.70], [1.22, 1.11]], rf: .3, rr: -1.98, rw: .75, win: [[-1.86, -1.36], [-1.26, -.48], [-.40, .82]], pan: [-.44, .90, -1.31, 1.09], han: [-.75, .12], hy: .97, ly: .80, trim: 0x1b1a18, spokes: 6, flare: .05 },
  pickup: { L: 5.2, W: .95, sill: .40, r: .40, w: [1.62, -1.55], hood: [[-2.6, 1.06], [1.3, 1.10], [1.6, 1.07], [2.4, .96], [2.6, .85]], roof: [[-.72, 1.09], [-.60, 1.66], [-.35, 1.75], [.55, 1.73], [.75, 1.68], [1.5, 1.08]], soft: .04, rf: .7, rr: -.6, rw: .76, win: [[-.45, .12], [.20, 1.1]], pan: [.16, 1.16, -.62, 1.06], han: [.36], hy: .96, ly: .78, trim: 0x1b1a18, spokes: 6, flare: .05 },
  coupe: { L: 4.45, W: .90, sill: .21, r: .34, w: [1.36, -1.3], hood: [[-2.22, .94], [-1.6, .965], [-1.0, .93], [.95, .875], [1.3, .85], [2.05, .70], [2.22, .60]], roof: [[-2.0, .955], [-1.1, 1.2], [-.45, 1.265], [.05, 1.245], [1.12, .87]], rf: .06, rr: -1.0, win: [[-1.05, -.62], [-.54, .66]], pan: [-.58, .78, -9, .87], han: [-.36], hy: .76, ly: .57, spokes: 5, flare: .06, nose: .22 }
};
export const KINDS = ['sedan', 'van', 'taxi', 'bus', 'hatch', 'suv', 'pickup', 'coupe'];
let done = null;
export function fleet() {
  if (done) return done; const geos = [], pans = [], len = [];
  for (const k of KINDS) {
    const o = SPEC[k === 'taxi' ? 'sedan' : k], S = new Shell(); body(S, o); trim(S, o); for (const x of o.w) for (const s of [1, -1]) wheel(S, x, o.r, s * (o.W - .115), o.r, k === 'bus' ? .3 : .22, o.spokes, k === 'van' || k === 'bus' ? 0x8f9294 : 0xc4c7ca);
    if (k === 'taxi') { S.box(.26, .15, .62, 0xfff1c4, LAMP, -.35, 1.56, 0).box(.32, .03, .68, 0x161616, BLACK, -.35, 1.49, 0); for (const s of [1, -1]) for (let i = 0; i < 14; i++) for (const q of [0, 1]) if ((i + q) % 2) S.box(.105, .05, .012, 0x141414, BLACK, -.95 + i * .105, .70 + q * .05, s * .889); }
    if (k === 'suv') for (const s of [1, -1]) S.bar([-1.7, 1.80, s * .60], [.1, 1.80, s * .60], .022, 0x9a9da0, CHROME);
    if (k === 'pickup') { S.box(1.72, .02, 1.44, 0x1c1b19, RUBBER, -1.62, 1.112, 0); for (const s of [1, -1]) S.box(1.86, .10, .07, 0x1b1a18, BLACK, -1.62, 1.14, s * .80); S.box(.07, .10, 1.66, 0x1b1a18, BLACK, -2.54, 1.14, 0).box(.7, .34, .5, 0x9a7146, RUBBER, -1.2, 1.28, .35).box(.5, .28, .5, 0xb0885a, RUBBER, -1.95, 1.25, -.3); S.bar([-.86, 1.1, -.72], [-.86, 1.72, -.6], .03, 0x141414, BLACK).bar([-.86, 1.1, .72], [-.86, 1.72, .6], .03, 0x141414, BLACK).bar([-.86, 1.72, -.6], [-.86, 1.72, .6], .03, 0x141414, BLACK); }
    if (k === 'bus') { for (const s of [1, -1]) S.box(8.7, .16, .012, 0x1f7a80, [0, .3, 0], 0, 1.02, s * 1.206); S.box(1.9, .22, 1.5, 0xd7d3c8, BLACK, -2.2, 3.02, 0).box(1.4, .2, 1.3, 0xd7d3c8, BLACK, 1.6, 3.01, 0).box(.03, .24, 1.5, 0xffb03a, LAMP, 4.52, 2.66, 0); }
    if (k === 'van') S.box(1.2, .02, .9, 0xbdbab0, BLACK, -.6, 2.15, 0); geos.push(S.geo()); pans.push(o.pan); len.push(o.L / 2);
  } return done = { geos, pans, len };
}
