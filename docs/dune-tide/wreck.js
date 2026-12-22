// Battle damage: dents and bullet holes on each car, and the doors, bonnets, bumpers and wheels that come off.
import * as THREE from 'three';
import { height, clamp } from './world.js';
import { carMat } from './city.js';
import { Shell, wheel, PAINT, BLACK, RUBBER, CHROME, ALLOY } from './models.js';
const V = THREE.Vector3, V4 = THREE.Vector4, R = Math.random, DENTS = 6, HOLES = 14, SPARK = [3.2, 2.2, .9];

export const damageUniforms = (o) => ({ uDent: { value: Array.from({ length: DENTS }, () => new V4()) }, uHole: { value: Array.from({ length: HOLES }, () => new V4()) }, uGone: { value: new V4() }, uBox: { value: new V(o.L / 2, o.pan[3], o.W) }, uDmg: { value: 0 }, uBurn: { value: 0 } });
export function mend(c) { // a car straight from the garage
  const u = c.dmg; if (!u) return; for (const v of [...u.uDent.value, ...u.uHole.value]) v.set(0, 0, 0, 0); u.uGone.value.set(0, 0, 0, 0); u.uDmg.value = u.uBurn.value = 0; c.nd = c.nh = 0; c.wheels.forEach(w => w.h.visible = true); for (const p of c.discs || []) p.visible = true;
  c.shed = [[.80, 'front'], [.64, 'door'], [.48, 'hood'], [.34, 'rear'], [.20, 'door']];
}
// world position to the car's own coordinates
const local = (c, x, y, z) => { const k = c.size || 1, dx = x - c.x, dz = z - c.z; return [(dx * c.cx + dz * c.cz) / k, (y - c.y) / k, (-dx * c.cz + dz * c.cx) / k]; };
export function dent(c, x, y, z, s) {
  const u = c.dmg; if (!u) return; const b = u.uBox.value, p = local(c, x, y, z), l = Math.max(Math.abs(p[0]) / b.x, Math.abs(p[2]) / b.z, .01), px = clamp(p[0] / l, -b.x, b.x), pz = clamp(p[2] / l, -b.z, b.z), D = u.uDent.value;
  for (const d of D) if (d.w > 0 && Math.hypot(d.x - px, d.z - pz) < .5) { d.w = Math.min(.30, d.w + s * .5); return; } D[c.nd++ % DENTS].set(px, clamp(p[1], .4, .95), pz, Math.min(.26, s));
}
export function hole(c, x, y, z, dx, dy, dz) { // where a bullet enters the bodywork
  const u = c.dmg; if (!u) return; const b = u.uBox.value, k = c.size || 1, p = local(c, x, y, z), d = [dx * c.cx + dz * c.cz, dy * k, -dx * c.cz + dz * c.cx], H = [b.x, .42, b.z], O = [p[0], p[1] - .78, p[2]]; let t = -1e9, ax = 0;
  for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-4) continue; const q = (-Math.sign(d[i]) * H[i] - O[i]) / d[i]; if (q > t) { t = q; ax = i; } } const j = () => (R() - .5) * .34, q = [O[0] + d[0] * t, O[1] + d[1] * t + .78, O[2] + d[2] * t]; if (ax !== 0) q[0] += j(); if (ax !== 1) q[1] += j() * .6; if (ax !== 2) q[2] += j();
  u.uHole.value[c.nh++ % HOLES].set(clamp(q[0], -b.x, b.x), clamp(q[1], .42, 1.2), clamp(q[2], -b.z, b.z), [1, 2, 2][ax] === 1 ? 1 : ax === 1 ? 3 : 2);
}

const GEO = {}, geo = (k, f) => GEO[k] ||= (() => { const S = new Shell(); f(S); return S.geo(); })(), mats = new Map();
const shapes = {
  door: () => geo('door', S => { S.soft(1.0, .52, .07, .03, 0xffffff, PAINT, 0, 0, 0).box(.92, .44, .02, 0x15130f, RUBBER, 0, 0, -.042).box(.16, .03, .03, 0xb9bcc0, CHROME, -.34, .16, .045).box(.5, .06, .05, 0x3a332a, RUBBER, 0, -.05, -.06); for (const s of [-1, 1]) S.bar([s * .44, .25, 0], [s * .30, .52, -.05], .018, 0x141414, BLACK); S.bar([-.30, .52, -.05], [.30, .52, -.05], .018, 0x141414, BLACK); }),
  hood: () => geo('hood', S => { S.soft(1.0, .05, 1.28, .022, 0xffffff, PAINT, 0, 0, 0).box(.86, .02, 1.12, 0x1a1815, RUBBER, 0, -.034, 0); for (const z of [-.3, .3]) S.box(.9, .03, .06, 0x2a2622, BLACK, 0, -.05, z); }),
  bumper: () => geo('bumper', S => S.soft(.16, .19, 1.56, .05, 0x1b1a18, BLACK, 0, 0, 0).box(.05, .035, 1.5, 0x9c9fa3, CHROME, .07, .04, 0).box(.012, .105, .46, 0xefece2, [0, .4, 0], .085, -.03, 0)),
  wheel: () => geo('wheel', S => wheel(S, 0, 0, 0, .36, .24, 6, 0x6d6f71, ALLOY)),
  plate: () => geo('plate', S => S.box(.42, .02, .30, 0xffffff, PAINT, 0, 0, 0, 0, 0, .2).box(.22, .02, .26, 0x4a4c4f, [.7, .5, 0], .28, .03, 0, 0, .3, -.3)),
  bolt: () => geo('bolt', S => S.bar([-.18, 0, 0], [.2, .04, .03], .022, 0x55585c, [.8, .4, 0]).box(.12, .05, .1, 0x55585c, [.8, .4, 0], .2, .03, 0))
};
const shapeMat = col => { if (!mats.has(col)) mats.set(col, carMat([50, 50, 50, -9], col, { solid: 1 })); return mats.get(col); };

export class Scrap { // loose parts tumbling over the ground
  constructor(scene, puffs, noise, n = 44) { this.puffs = puffs; this.noise = noise; this.i = 0; this.q = new THREE.Quaternion(); this.ax = new V(); this.L = Array.from({ length: n }, () => { const m = new THREE.Mesh(shapes.bolt(), shapeMat(0xffffff)); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return { m, v: new V(), w: new V(), l: 0, on: false }; }); }
  clear() { for (const p of this.L) { p.m.visible = false; p.l = 0; } }
  throw(kind, x, y, z, vx, vy, vz, col = 0xffffff, a = 0, s = 1) { const p = this.L[this.i = (this.i + 1) % this.L.length]; p.m.geometry = shapes[kind](); p.m.material = shapeMat(col); p.m.visible = true; p.m.scale.setScalar(s); p.m.position.set(x, y, z); p.m.rotation.set(0, -a, 0); p.v.set(vx, vy, vz); p.w.set(R() - .5, R() - .5, R() - .5).multiplyScalar(kind === 'wheel' ? 9 : 14); p.l = 30; p.on = true; p.k = kind; p.r = kind === 'wheel' ? .30 : .06; p.hit = 0; }
  // take one part off a car; side is +1 right, -1 left
  off(c, part, side = 1) {
    const u = c.dmg; if (!u) return; const g = u.uGone.value, b = u.uBox.value, k = c.size || 1, col = c.colour ?? 0xffffff, at = (lx, ly, lz) => [c.x + (c.cx * lx - c.cz * lz) * k, c.y + ly * k, c.z + (c.cz * lx + c.cx * lz) * k], go = (n, p, out, up, a = c.a) => this.throw(n, ...p, c.vx * .75 + out[0] * (3 + R() * 3), up + R() * 2.5, c.vz * .75 + out[1] * (3 + R() * 3), col, a, k), S = [-c.cz * side, c.cx * side];
    if (part === 'door') { if ((side > 0 ? g.y : g.z) > .5) { side = -side; S[0] *= -1; S[1] *= -1; } if ((side > 0 ? g.y : g.z) > .5) return; side > 0 ? g.y = 1 : g.z = 1; for (const p of c.discs || []) if (Math.sign(p.position.z) === side) p.visible = false; go('door', at(.2, .7, b.z * side), S, 2.5, c.a + (side < 0 ? Math.PI : 0)); }
    else if (part === 'hood') { if (g.x) return; g.x = 1; go('hood', at(b.x * .6, b.y + .15, 0), [-c.cx * .5, -c.cz * .5], 6.5); }
    else if (part === 'front') { if (g.w === 1 || g.w === 3) return; g.w += 1; go('bumper', at(b.x, .5, 0), [c.cx, c.cz], 2.2); }
    else if (part === 'rear') { if (g.w >= 2) return; g.w += 2; go('bumper', at(-b.x, .5, 0), [-c.cx, -c.cz], 2.2, c.a + Math.PI); }
    else if (part === 'wheel') { const w = c.wheels[side]; if (!w?.h.visible) return; w.h.visible = false; const p = w.h.position, s = Math.sign(p.z); go('wheel', at(p.x, .5, p.z), [-c.cz * s, c.cx * s], 5); }
    for (let i = 0; i < 3; i++) this.throw(R() < .5 ? 'plate' : 'bolt', c.x + (R() - .5), c.y + .8, c.z + (R() - .5), c.vx * .6 + (R() - .5) * 8, 3 + R() * 4, c.vz * .6 + (R() - .5) * 8, col, R() * 6, .7 + R() * .5); this.noise('clang', c.x, c.z, .32, 1.1 + R() * .4);
  }
  shed(c, by) { // parts come loose as the health drops
    const h = c.hp / c.hpMax, u = c.dmg; if (!u) return; u.uDmg.value = Math.max(u.uDmg.value, clamp(1 - h, 0, 1)); while (c.shed?.length && h < c.shed[0][0]) { const [, p] = c.shed.shift(), s = by ? Math.sign(-(by.x - c.x) * c.cz + (by.z - c.z) * c.cx) || 1 : R() < .5 ? 1 : -1; this.off(c, p, s); }
  }
  blow(c) { for (const p of ['front', 'hood', 'rear']) this.off(c, p); this.off(c, 'door', 1); this.off(c, 'door', -1); const n = R() < .5 ? 2 : 3; for (const i of [0, 1, 2, 3].sort(() => R() - .5).slice(0, n)) this.off(c, 'wheel', i); if (c.dmg) { c.dmg.uDmg.value = 1; c.dmg.uBurn.value = 2; } }
  step(dt) {
    for (const p of this.L) { if (p.l <= 0) continue; p.l -= dt; if (p.l <= 0) { p.m.visible = false; continue; } if (!p.on) continue; const m = p.m.position; p.v.y -= 18 * dt; m.addScaledVector(p.v, dt); const w = p.w.length(); if (w > .01) p.m.quaternion.premultiply(this.q.setFromAxisAngle(this.ax.copy(p.w).divideScalar(w), w * dt)); const g = Math.max(height(m.x, m.z), -.1) + p.r;
      if (m.y < g) { const v = -p.v.y; m.y = g; p.v.y = v > 1.8 ? v * (p.k === 'wheel' ? .55 : .32) : 0; const f = v > 1.8 ? .72 : Math.exp(-dt * (p.k === 'wheel' ? 1.2 : 5)); p.v.x *= f; p.v.z *= f; if (v > 1.8) { if (p.hit++ < 2 && p.k !== 'bolt') { for (let i = 0; i < 4; i++) this.puffs.add(m.x, m.y, m.z, p.v.x * .5 + (R() - .5) * 5, 1 + R() * 3, p.v.z * .5 + (R() - .5) * 5, .035, 0, .35, SPARK, 1, 12); if (p.k !== 'plate') this.noise('hit', m.x, m.z, .16, 1.5 + R() * .4); } p.w.multiplyScalar(.7); }
        else { p.w.multiplyScalar(Math.exp(-dt * 6)); p.flat = this.q.set(0, p.m.quaternion.y, 0, p.m.quaternion.w); if (this.q.lengthSq() > .01) p.m.quaternion.slerp(this.q.normalize(), 1 - Math.exp(-dt * 7)); if (p.v.lengthSq() < .06) p.on = false; } } }
  }
}
