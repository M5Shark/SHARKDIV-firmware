// Rockfalls: boulders break loose above the mountain road, tumble down the real slope, hit cars, split, and are cleared away again.
import * as THREE from 'three';
import { height, normalAt, binAt, pass, lakeAt, clamp, rng } from './world.js';
import { mergeVertices } from './lib/BufferGeometryUtils.js';
import { patch } from './city.js';
import { dent } from './wreck.js';
const V = THREE.Vector3, R = Math.random, N = 48, DUSTY = [.62, .54, .44], SNOWY = [.92, .95, 1.0];

function boulder(seed) { // a broken block: a rough ball sliced by flat faces
  const r = rng(seed), g = mergeVertices((o => { o.deleteAttribute('uv'); o.deleteAttribute('normal'); return o; })(new THREE.IcosahedronGeometry(1, 7)), 1e-3), P = g.attributes.position, cuts = Array.from({ length: 11 }, () => { const v = new V(r() - .5, r() - .5, r() - .5).normalize(); return [v, .60 + r() * .28]; }), st = [1 + (r() - .5) * .35, .82 + r() * .2, 1 + (r() - .5) * .35], v = new V(), f = [r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let l = 1; for (const [n, d] of cuts) { const k = v.dot(n); if (k > .01) l = Math.min(l, d / k); } l += .030 * Math.sin(v.x * 9 + f[0]) * Math.sin(v.y * 8 + f[1]) + .022 * Math.sin(v.z * 17 + f[2]) * Math.sin(v.x * 15 + f[1]); v.multiplyScalar(l); P.setXYZ(i, v.x * st[0], v.y * st[1], v.z * st[2]); }
  g.computeVertexNormals(); const nn = g.attributes.normal, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const k = .80 + .28 * clamp(nn.getY(i) * .5 + .5, 0, 1); c.set([k, k * .97, k * .92], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
export class Rocks {
  constructor(o) { // o: scene, puffs, field, noise(name,x,z,vol,rate), hurt(car,n), shake(v), say(a,b,t), cam()
    Object.assign(this, o); const mat = patch(new THREE.MeshStandardMaterial({ color: 0xb39c84, roughness: .96, metalness: 0, vertexColors: true }), { rock: 2 });
    this.I = [11, 27, 58].map(s => { const m = new THREE.InstancedMesh(boulder(s), mat, N / 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; o.scene.add(m); const P = m.geometry.attributes.position, H = []; for (let i = 0; i < 64; i++) { const y = 1 - (i + .5) / 32, a = i * 2.39996, q = Math.sqrt(1 - y * y), dx = Math.cos(a) * q, dz = Math.sin(a) * q; let b = 0, bd = -9; for (let j = 0; j < P.count; j++) { const d = P.getX(j) * dx + P.getY(j) * y + P.getZ(j) * dz; if (d > bd) { bd = d; b = j; } } H.push([P.getX(b), P.getY(b), P.getZ(b)]); } m.userData.H = H; return m; });
    this.L = Array.from({ length: N }, (_, i) => ({ k: i % 3, p: new V(), v: new V(), w: new V(), q: new THREE.Quaternion(), r: 0, l: 0 })); this.wait = 6; this.M = new THREE.Matrix4(); this.S = new V(); this.dq = new THREE.Quaternion(); this.ax = new V(); this.n = new V(); this.queue = []; this.count = 0;
    // places on the pass with a steep slope above the road
    this.sites = []; for (let i = 8; i < pass.length - 8; i += 3) { const p = pass[i]; let best = null; for (const s of [-1, 1]) for (const d of [18, 22, 27, 33, 40, 48]) { const x = p.x - p.tz * s * d, z = p.z + p.tx * s * d, up = height(x, z) - p.y; if (up < Math.max(5.5, d * .23) || z < 306) continue; let ok = true; for (let t = 7; t < d; t += 2) { const h = height(p.x - p.tz * s * t, p.z + p.tx * s * t) - p.y; if (h < -1 || h > up + 1) ok = false; } if (ok && (!best || up / (d + 12) > best.k)) best = { x, z, g: up / d, k: up / (d + 12), up, d }; } if (best) this.sites.push({ i, road: p, ...best }); }
  }
  foot(k) { // how far the lowest corner is below the middle, and where it is
    const { x, y, z, w } = k.q, a = 2 * (x * y + w * z), b = 1 - 2 * (x * x + z * z), c = 2 * (y * z - w * x); let m = 9, f = null; for (const h of this.I[k.k].userData.H) { const v = a * h[0] + b * h[1] + c * h[2]; if (v < m) { m = v; f = h; } } this.fx = ((1 - 2 * (y * y + z * z)) * f[0] + 2 * (x * y - w * z) * f[1] + 2 * (x * z + w * y) * f[2]) * k.r; this.fz = (2 * (x * z - w * y) * f[0] + 2 * (y * z + w * x) * f[1] + (1 - 2 * (x * x + y * y)) * f[2]) * k.r; return -m * k.r; }
  clear() { for (const k of this.L) k.l = 0; this.queue.length = 0; this.wait = 5; this.draw(); }
  add(x, y, z, r, vx, vy, vz) { let k = this.L.find(k => k.l <= 0) || this.L.reduce((a, b) => (b.still || 0) > (a.still || 0) ? b : a); Object.assign(k, { r, l: 40, still: 0, hit: 0, on: true, cd: 0, dust: 0 }); k.p.set(x, y, z); k.v.set(vx, vy, vz); k.w.set(R() - .5, R() - .5, R() - .5).multiplyScalar(5); k.q.set(R() - .5, R() - .5, R() - .5, R() - .5).normalize(); this.count++; return k; }
  fall(s, big = 1) { // one slide: a warning trickle first, then the large blocks
    const dx = s.road.x - s.x, dz = s.road.z - s.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, n = 7 + Math.round(R() * 5 * big), put = (t, r) => this.queue.push({ t, f: () => { const o = (R() - .5) * 15, b = R() * 4, x = s.x - uz * o - ux * b, z = s.z + ux * o - uz * b, sp = 7 + R() * 4 + s.d * .06; this.add(x, height(x, z) + r + .3, z, r, ux * sp + (R() - .5) * 2, 1 + R() * 2, uz * sp + (R() - .5) * 2); this.burst(x, height(x, z) + .3, z, 3, r); } });
    for (let i = 0; i < 6; i++) put(R() * .7, .13 + R() * .16); for (let i = 0; i < n; i++) put(.55 + i * .13 + R() * .25, i < 2 ? .95 + R() * .45 * big : .30 + R() * R() * .75); this.noise('slide', s.x, s.z, 1.5, .92 + R() * .16, 60); this.last = s;
  }
  burst(x, y, z, n, s) { const c = y > 66 ? SNOWY : DUSTY; for (let i = 0; i < n; i++) this.puffs.add(x + (R() - .5) * s, y, z + (R() - .5) * s, (R() - .5) * 4 * s, .8 + R() * 2, (R() - .5) * 4 * s, .35 + s * .45, 1.7 + s, .9 + R() * .8, c, .42); }
  chips(x, y, z, n, s) { for (let i = 0; i < n; i++) this.puffs.add(x, y, z, (R() - .5) * 11 * s, 2 + R() * 5, (R() - .5) * 11 * s, .035 + R() * .06, 0, .9, [.34, .29, .23], 1, 15); }
  split(k, vx = 0, vz = 0) { const { p, v, r } = k; k.l = 0; const n = 3 + (R() * 2 | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R(), q = r * (.38 + R() * .18); this.add(p.x + Math.cos(a) * r * .55, p.y + q * .5, p.z + Math.sin(a) * r * .55, q, v.x * .6 + vx + Math.cos(a) * 4, 2 + R() * 3.5, v.z * .6 + vz + Math.sin(a) * 4); } this.burst(p.x, p.y, p.z, 8, r); this.chips(p.x, p.y, p.z, 16, 1); this.noise('thud', p.x, p.z, .9, .9 + R() * .2); }
  blast(x, y, z, s) { // explosions shake rocks loose and throw the ones nearby
    for (const k of this.L) { if (k.l <= 0) continue; const dx = k.p.x - x, dy = k.p.y - y, dz = k.p.z - z, d = Math.hypot(dx, dy, dz); if (d > 7 * s + k.r) continue; if (k.r > .6 && d < 4 * s) { this.split(k, dx / d * 5, dz / d * 5); continue; } const f = 9 * s / (1 + d) / Math.max(.35, k.r); k.v.x += dx / d * f; k.v.y += 2 + f * .5; k.v.z += dz / d * f; k.on = true; k.still = 0; }
    if (z < 306 || this.wait > 900) return; let b = null, bd = 48; for (const q of this.sites) { const d = Math.hypot(q.road.x - x, q.road.z - z); if (d < bd) { bd = d; b = q; } } if (b && s > .8 && this.queue.length < 4 && R() < .5) this.fall(b, .7);
  }
  near(x, z, r) { for (const k of this.L) if (k.l > 0 && k.r > .28 && (k.p.x - x) ** 2 + (k.p.z - z) ** 2 < (k.r + r) ** 2) return true; return false; }
  auto(dt, me, live) { // slides start a little way ahead of whoever is being watched
    if (!live || me.z < 296 || (this.wait -= dt) > 0) return; const sp = Math.max(8, me.speed), hx = me.speed > 4 ? me.vx / me.speed : me.cx, hz = me.speed > 4 ? me.vz / me.speed : me.cz; let b = null, bs = 1e9; const want = clamp(sp * 2.9, 30, 84);
    for (const s of this.sites) { const dx = s.road.x - me.x, dz = s.road.z - me.z, d = Math.hypot(dx, dz); if (d < 16 || d > 110 || (dx * hx + dz * hz) / d < .35 || s === this.last) continue; const q = Math.abs(d - want) + R() * 14; if (q < bs) { bs = q; b = s; } }
    if (!b) { this.wait = 1.2; return; } this.wait = 13 + R() * 13; this.fall(b); this.say?.('Rockfall', 'Rocks are coming down onto the road', 1.7); this.shake(.35);
  }
  step(dt, cars, me, live) {
    this.auto(dt, me, live); for (const q of this.queue) if ((q.t -= dt) <= 0) q.f(); this.queue = this.queue.filter(q => q.t > 0); let moving = 0; const sub = 2, h = dt / sub, c0 = this.cam().position;
    for (const k of this.L) {
      if (k.l <= 0) continue; k.l -= dt; k.cd -= dt; const { p, v, w, r } = k;
      if (k.on) { moving++; for (let s = 0; s < sub; s++) {
        v.y -= 17 * h; p.addScaledVector(v, h); const g = height(p.x, p.z), wl = lakeAt(p.x, p.z); if (wl && p.y < wl - .5) { k.l = 0; for (let i = 0; i < 22; i++) this.puffs.add(p.x, wl, p.z, (R() - .5) * 7, 3 + R() * 6, (R() - .5) * 7, .06 + R() * .12, .1, 1, [1, .97, .9], .95, 13); break; }
        const m = binAt(p.x, p.z); if (m) for (const c of m.c) { if (r > .55 && c.r < 1.1) { const q = Math.hypot(p.x - c.x, p.z - c.z); if (q < r + c.r && k.cd <= 0) { k.cd = .25; v.multiplyScalar(.86); v.x += (R() - .5) * 3; v.z += (R() - .5) * 3; this.noise('crack', p.x, p.z, .6, .8 + R() * .2, 30); this.chips(p.x, p.y + .5, p.z, 8, .8); } continue; } const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || .01, q = r + c.r - d; if (q > 0 && p.y < g + 5) { const nx = dx / d, nz = dz / d, u = v.x * nx + v.z * nz; p.x += nx * q; p.z += nz * q; if (u < 0) { v.x -= nx * u * 1.35; v.z -= nz * u * 1.35; } } }
        const ft = p.y < g + r * 1.3 ? this.foot(k) - r * .07 : 0; if (ft && p.y < g + ft) { // touch the slope: bounce, scrape and start to roll
          const n = normalAt(p.x, p.z, this.n), u = v.dot(n); p.y = g + ft; if (u < 0) { const e = u < -2.2 ? .30 : 0; v.addScaledVector(n, -u * (1 + e)); if (u < -4.5 && k.cd <= 0) { k.cd = .16; k.hit++; const f = clamp(-u / 14, .1, 1); this.noise(r > .5 ? 'thud' : 'stone', p.x, p.z, f * (.35 + r * .6), (r > .5 ? .72 : 1.05) + R() * .2); this.burst(p.x, g + .15, p.z, r > .5 ? 4 : 1, r); this.chips(p.x, g + .1, p.z, r > .5 ? 5 : 2, .7); if (r > .6) this.shake(f * r * .55 / (1 + Math.hypot(p.x - c0.x, p.z - c0.z) * .05)); if (r > .8 && u < -10 && R() < .45) { this.split(k); break; } } }
          const sl = v.lengthSq() < 9, fr = Math.exp(-h * ((n.y > .985 ? 1.5 : n.y > .955 ? .6 : .16) + (n.y > .93 && sl ? 2.8 : 0) + (k.l < 27 ? 2.5 : 0))); v.x *= fr; v.z *= fr; const rx = v.z / r, rz = -v.x / r, b = 1 - Math.exp(-h * 9); w.x += (rx - w.x) * b; w.z += (rz - w.z) * b; w.y *= 1 - b * .5; { const q = (v.lengthSq() < .8 ? 16 : 11) * h / (r + .2); w.x -= this.fz / r * q; w.z += this.fx / r * q; w.multiplyScalar(Math.exp(-h * (sl && n.y > .9 ? 4.5 : .6))); } k.dust -= h; const sp = v.length(); if (sp > 4 && k.dust < 0 && r > .3) { k.dust = .07; this.burst(p.x, g + .1, p.z, 1, r * .8); }
          if (sp < .55 && n.y > .80) { k.still += h * (w.length() < .45 ? 1 : .22); if (k.still > .5) { k.on = false; v.set(0, 0, 0); w.set(0, 0, 0); } } else k.still = 0;
        }
        const wl2 = w.length(); if (wl2 > .01) k.q.premultiply(this.dq.setFromAxisAngle(this.ax.copy(w).divideScalar(wl2), wl2 * h));
      } } else k.still += dt;
      if (k.l <= 0) continue; if (!k.on && k.still > 9 && k.l > 1.6) k.l = 1.6; // cleared away: sinks into the ground
      for (const c of cars) { if (c.g && !c.g.visible || Math.abs(c.x - p.x) > 5 || Math.abs(c.z - p.z) > 5 || p.y - r > c.y + (c.tall || 1.6) || p.y + r < c.y) continue; this.touch(k, c); if (k.l <= 0) break; }
    }
    this.moving = moving; this.draw();
  }
  touch(k, c) {
    const { p, v, r } = k, lx = (p.x - c.x) * c.cx + (p.z - c.z) * c.cz, lz = -(p.x - c.x) * c.cz + (p.z - c.z) * c.cx, L = c.half || 2.1, W = (c.rad || .92), qx = clamp(lx, -L, L), qz = clamp(lz, -W, W); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez); if (d > r) return; if (d < .02) { ex = lx < 0 ? -1 : 1; ez = 0; d = 1; }
    const nx = (ex * c.cx - ez * c.cz) / d, nz = (ex * c.cz + ez * c.cx) / d, m = 3.2 * r ** 3, mc = c.mass || 1, a = m / (m + mc), pen = Math.min(.5, r - Math.min(d, r)), rv = (v.x - c.vx) * nx + (v.z - c.vz) * nz; p.x += nx * pen * (1 - a); p.z += nz * pen * (1 - a); c.x -= nx * pen * a; c.z -= nz * pen * a;
    if (r < .30) { if (rv < 0) { v.x += c.vx * .4 - nx * rv; v.z += c.vz * .4 - nz * rv; v.y += 2; k.on = true; k.still = 0; } return; }
    const top = p.y - r * .4 > c.y + 1.0 && v.y < -3, j = Math.min(0, rv) * 1.25; if (rv < -.4) { c.vx += nx * j * a; c.vz += nz * j * a; v.x -= nx * j * (1 - a); v.z -= nz * j * (1 - a); v.y += Math.min(3, -rv * .12); k.on = true; k.still = 0; const sd = nx * -c.cz + nz * c.cx; c.w += -sd * j * a * qx * .10; c.rv += sd * j * a * .22; c.pv -= (nx * c.cx + nz * c.cz) * j * a * .12; }
    const f = Math.max(-rv, top ? -v.y : 0); if (top) { c.bv -= 3; v.y = Math.abs(v.y) * .35; }
    if (f > 4 && k.cd <= 0) { k.cd = .3; const q = clamp(f / 16, .15, 1.2) * Math.min(1.3, r + .25); dent(c, p.x, p.y, p.z, .05 + q * .17); c.ev.crash = Math.max(c.ev.crash || 0, q); this.noise('thud', p.x, p.z, q, .95 + R() * .2); this.chips(p.x - nx * r, p.y, p.z - nz * r, 10, 1); this.burst(p.x, p.y, p.z, 3, r); this.hurt(c, f * 1.5 * Math.min(1.3, r) + (top ? 9 : 0)); if (r > .7 && f > 15) this.split(k, c.vx * .4, c.vz * .4); }
  }
  draw() { const n = [0, 0, 0]; for (const k of this.L) { if (k.l <= 0) continue; const f = Math.min(1, k.l / 1.6); this.S.setScalar(k.r); this.ax.copy(k.p); this.ax.y -= (1 - f) * k.r * 2.2; this.I[k.k].setMatrixAt(n[k.k]++, this.M.compose(this.ax, k.q, this.S)); } this.I.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; }); }
}
