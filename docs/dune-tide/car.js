// The driving physics, plus the bodywork of the starter car.
import * as THREE from 'three';
import { Kit, height, road, normalAt, clamp, lerp, smooth, at, nearest, RN, DS, LAP, coast, debris, snapWires, BOUND, XMAX, ZMAX, lakeAt, binAt, U } from './world.js';
import { carMat } from './city.js';
import { Shell, body, RALLY, PAINT, BLACK, CHROME, RUBBER, ALLOY } from './models.js';
import { CARS, buildModel, stats } from './garage.js';
const V = THREE.Vector3, UP = new V(0, 1, 0);

export function plate(num, dark) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = dark ? '#211b17' : '#fff8e6'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = dark ? '#fff3d8' : '#1d1a18'; g.font = '900 italic 78px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 61, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshLambertMaterial({ map: t, emissive: 0x4a4a4a, emissiveMap: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
}
export function rallyShell(S) {
  const D = 0x141311, h = 2.15; body(S, RALLY);
  for (const s of [1, -1]) { // lamps, bumpers, mud flaps, mirrors, pins
    S.box(.04, .17, .42, D, BLACK, h - .006, .635, s * .53).cyl(.078, .078, .03, 20, 0xb9bcc0, CHROME, h + .012, .635, s * .63, 0, 0, Math.PI / 2).cyl(.066, .066, .03, 20, 0xb9bcc0, CHROME, h + .012, .635, s * .43, 0, 0, Math.PI / 2).box(.05, .12, .09, 0xe08a22, [0, .2, 0], h - .012, .635, s * .755);
    S.box(.045, .19, .46, D, BLACK, -h + .004, .70, s * .50).box(.02, .32, .32, 0xa3281a, RUBBER, -1.78, .25, s * .75).box(.02, .3, .3, D, RUBBER, .86, .25, s * .75).cyl(.022, .022, .03, 8, 0xc9ccd0, CHROME, 1.95, .835, s * .42).box(.15, .024, .03, 0x24221f, BLACK, -.12, .795, s * .838).cyl(.045, .045, .2, 12, 0x8f8e8a, CHROME, -h - .03, .30, s * .42, 0, 0, Math.PI / 2);
  }
  S.box(.04, .15, .62, 0x0b0b0b, BLACK, h - .004, .635, 0); for (let i = 0; i < 5; i++) S.box(.02, .010, .60, 0x55585a, CHROME, h + .018, .58 + i * .028, 0);
  S.soft(.20, .21, 1.60, .06, 0x1b1a18, BLACK, h - .02, .41, 0).soft(.20, .20, 1.64, .06, 0x1b1a18, BLACK, -h + .02, .46, 0).box(.03, .17, .56, 0x191816, BLACK, -h + .006, .70, 0).box(.012, .11, .48, 0xefece2, [0, .4, 0], -h - .012, .70, 0).box(.012, .11, .48, 0xefece2, [0, .4, 0], h + .082, .41, 0).box(.5, .02, 1.2, 0x9a9c9e, ALLOY, 1.95, .24, 0, 0, 0, .22);
  for (const z of [-.5, .5]) S.bar([h + .10, .36, z], [h + .11, .74, z], .022, 0x23211e, BLACK); S.bar([h + .11, .74, -.62], [h + .11, .74, .62], .024, 0x23211e, BLACK);
  S.soft(.46, .08, .48, .035, D, BLACK, 1.12, .94, 0, 0, 0, -.09).box(.05, .028, .40, 0x050505, BLACK, 1.345, .948, 0); // bonnet and roof scoops
  for (const s of [1, -1]) S.box(.20, .20, .03, D, BLACK, -1.93, 1.0, s * .66, 0, 0, .12); S.soft(.32, .045, 1.56, .02, 0xffffff, PAINT, -1.98, 1.115, 0, 0, 0, .13).box(.03, .05, 1.52, D, BLACK, -2.13, 1.10, 0); S.bar([-1.05, 1.36, -.42], [-1.28, 2.05, -.42], .006, D, BLACK);
  for (const z of [-.05, .05]) S.bar([-.95, .95, z ? z * 11 : 0], [-.75, 1.34, z * 10], .02, 0xc9c6bd, BLACK); // roll cage behind the glass
  for (const z of [-.45, -.155, .155, .45]) S.cyl(.105, .07, .11, 20, 0x181715, [0, .35, 0], h + .155, .80, z, 0, 0, -Math.PI / 2).add(new THREE.TorusGeometry(.1, .012, 6, 22), 0xc6c9cc, CHROME, h + .21, .80, z, 0, Math.PI / 2, 0);
}
export function RALLY_LAMPS() { const h = 2.15, lk = new Kit(), tk = new Kit(); for (const z of [-.63, .63, -.43, .43]) lk.cyl(.056, .056, .02, 18, 0xffffff, [h + .026, .635, z], [0, 0, -Math.PI / 2]); for (const z of [-.45, -.155, .155, .45]) lk.cyl(.088, .088, .02, 20, 0xffffff, [h + .215, .80, z], [0, 0, -Math.PI / 2]); for (const z of [-.5, .5]) tk.box(.03, .13, .24, 0xffffff, [-h - .012, .70, z + Math.sign(z) * .08]); return { head: lk.geo(), tail: tk.geo() }; }

const NONE = { c: [], b: [] }, nT = new V(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion();
export class Car {
  constructor(scene) { this.g = new THREE.Group(); scene.add(this.g); this.n = new V(0, 1, 0); this.wp = [0, 1, 2, 3].map(() => null); this.in = { gas: 0, brake: 0, steer: 0, hb: false, boost: false }; this.reset(0, 0); }
  equip(kind, b, num = 7) { // fit a car body, its parts and its weapons
    if (this.root) { this.g.remove(this.root); } const m = buildModel(kind, b, num); this.g.add(m.root); Object.assign(this, m, stats(kind, b)); this.kind = kind; this.b = b; this.hpMax = this.hp; this.ho = Math.max(1.1, this.half - .9); this.ty = this.tp = this.tspin = 0; return this;
  }
  reset(prog, lane) { const i = Math.round(prog / DS), p = at(i); this.x = p.x - p.tz * lane; this.z = p.z + p.tx * lane; this.a = Math.atan2(p.tz, p.tx); this.idx = i; this.prog = prog; this.vx = this.vz = this.vy = this.w = 0; this.y = height(this.x, this.z); this.cx = Math.cos(this.a); this.cz = Math.sin(this.a); this.speed = this.vf = this.vl = this.steer = this.air = this.roll = this.pitch = this.rv = this.pv = this.spin = this.bounce = this.bv = 0; this.boost = .35; this.boosting = false; this.stuck = 0; this.off = 0; this.inReeds = 0; this.slip = 0; this.depth = 0; this.wp.fill(null); this.n.copy(normalAt(this.x, this.z)); this.ev = {}; this.lane = lane; this.sync(); }
  put(x, z, a) { const b = this.boost; this.reset(this.prog || 0, 0); this.x = x; this.z = z; this.a = a; this.y = height(x, z); this.cx = Math.cos(a); this.cz = Math.sin(a); this.boost = b; this.n.copy(normalAt(x, z)); this.sync(); }
  step(dt) {
    const I = this.in, ev = this.ev; this.cx = Math.cos(this.a); this.cz = Math.sin(this.a);
    let vf = this.vx * this.cx + this.vz * this.cz, vl = -this.vx * this.cz + this.vz * this.cx;
    const rd = road(this.x, this.z), h = height(this.x, this.z), dep = this.depth = Math.max(0, .02 + (this.z > 500 ? lakeAt(this.x, this.z) : 0) - h), ground = this.y - h < .14; const av = Math.abs(vf);
    this.steer += clamp(I.steer - this.steer, -dt * 7, dt * 7); if (this.inReeds > 0) this.inReeds -= dt;
    this.boosting = I.boost && this.boost > 0 && vf > 3; if (this.boosting) this.boost = Math.max(0, this.boost - dt * .30 / (this.tank || 1));
    if (ground) {
      const top = lerp(26.5, 32, rd) * (this.pace || 1) * (this.boosting ? 1.3 : 1) * (this.stall > 0 ? .35 : 1) * (this.inReeds > 0 ? .9 : 1) * (1 - Math.min(.55, dep * .55)), acc = (this.boosting ? 23 : 14.5) * (this.grunt || 1);
      if (I.gas > 0) vf += (vf < top ? acc * I.gas * (1 - (Math.max(0, vf) / top) ** 2 * .82) : -(vf - top) * 1.6) * dt; else vf *= Math.exp(-dt * .55);
      if (I.brake > 0) { if (vf > .8) vf = Math.max(0, vf - 25 * I.brake * dt); else vf = Math.max(-8, vf - 10 * I.brake * dt); }
      if (dep > .05) vf *= Math.exp(-dt * Math.min(1.1, dep) * 1.3);
      const grip = I.hb ? 1.05 : lerp(2.35, 3.3, rd) * (I.brake ? .8 : 1) * (this.gripK || 1), before = Math.abs(vl); vl *= Math.exp(-grip * dt); vf += (before - Math.abs(vl)) * .42 * I.gas * Math.sign(vf || 1); if (I.hb) vf *= Math.exp(-dt * .5);
      const turn = this.steer * 2.75 * (this.turnK || 1) * smooth(0, 6.5, av) / (1 + av / 48) * Math.sign(vf) * (I.hb ? 1.5 : 1); this.w += (turn - this.w) * (1 - Math.exp(-dt * 7));
    } else { this.w += (this.steer * .9 - this.w) * dt * 1.2; }
    this.vf = vf; this.vl = vl; this.vx = this.cx * vf - this.cz * vl; this.vz = this.cz * vf + this.cx * vl;
    const e = .8, gx = (height(this.x + e, this.z) - height(this.x - e, this.z)) / (2 * e), gz = (height(this.x, this.z + e) - height(this.x, this.z - e)) / (2 * e);
    if (ground) { const k = 7.5 + 15 * smooth(.62, 1.15, Math.hypot(gx, gz)); this.vx -= gx * k * dt; this.vz -= gz * k * dt; }
    this.a += this.w * dt; const ox = this.x, oz = this.z; this.x += this.vx * dt; this.z += this.vz * dt;
    // ride the terrain; crests throw the car
    let hn = height(this.x, this.z); const cty = ox > 345 && this.z < 300; if (cty && hn - this.y > .6) { this.x = ox; this.z = oz; if (this.speed > 4) ev.crash = Math.min(1.2, this.speed / 18); this.vx *= -.3; this.vz *= -.3; hn = h; } const climb = cty ? (hn - h) / dt : gx * this.vx + gz * this.vz; this.vy -= 19 * dt; this.y += this.vy * dt;
    if (this.y <= hn) { const imp = climb - this.vy; if (this.air > .22 && imp > 2) { ev.land = Math.min(1.6, imp / 9); ev.airtime = this.air; this.bv -= Math.min(5, imp * .45); } this.y = hn; this.vy = climb; this.air = 0; } else if (this.y - hn > .14) this.air += dt;
    // limits
    if (this.x < -BOUND || this.x > XMAX) { this.x = clamp(this.x, -BOUND, XMAX); this.vx *= -.3; } if (this.z > ZMAX) { this.z = ZMAX; this.vz *= -.3; }
    this.speed = Math.hypot(this.vx, this.vz); this.slip = this.speed > 5 && ground ? Math.atan2(Math.abs(vl), Math.abs(vf)) : 0; this.rd = rd; this.ground = ground;
    this.hits(dt);
    // attitude: suspension springs on top of the ground normal
    if (ground) normalAt(this.x, this.z, nT); else nT.set(this.cx * .06, 1, this.cz * .06).normalize(); this.n.lerp(nT, 1 - Math.exp(-dt * (ground ? 11 : 1.8))).normalize();
    const la = this.w * vf * .0062, lo = (I.gas * (vf < 24 ? 1 : .3) - I.brake * 1.3) * .035 * (this.boosting ? 1.8 : 1), bump = ground ? Math.sin(this.x * 3.1 + this.z * 2.3) * Math.min(1, av / 14) * (1 - rd * .55) : 0;
    this.rv += (-(this.roll - la) * 120 - this.rv * 11 + bump * 5) * dt; this.roll += this.rv * dt; this.pv += (-(this.pitch - lo) * 110 - this.pv * 10) * dt; this.pitch += this.pv * dt; this.bv += (-this.bounce * 190 - this.bv * 13 + bump * 6) * dt; this.bounce = clamp(this.bounce + this.bv * dt, -.17, .16); this.spin -= (I.hb && ground ? vf * .15 : vf + (I.gas ? Math.max(0, 9 - av) : 0)) / .36 * dt;
  }
  bump(nx, nz, pen, k) { this.x += nx * pen; this.z += nz * pen; const v = this.vx * nx + this.vz * nz; if (v < 0) { this.vx -= nx * v * (1 + k); this.vz -= nz * v * (1 + k); this.w += (nx * -this.cz + nz * this.cx) * v * .06; if (-v > 2) this.ev.crash = Math.max(this.ev.crash || 0, Math.min(1.5, -v / 14)); } }
  hits() {
    for (const o of [this.ho || 1.25, -(this.ho || 1.25)]) {
      const px = this.x + this.cx * o, pz = this.z + this.cz * o, R = .92;
      const near = binAt(px, pz) || NONE; for (const c of near.c) { const dx = px - c.x, dz = pz - c.z, r = R + c.r; if (Math.abs(dx) > r || Math.abs(dz) > r) continue; const d = Math.hypot(dx, dz) || .01; if (d < r) this.bump(dx / d, dz / d, r - d, .35); }
      for (const b of near.b) { if (b.top !== undefined && this.y > b.top - .95) continue; const dx = px - b.x, dz = pz - b.z, u = dx * b.c + dz * b.s, v = -dx * b.s + dz * b.c, cu = clamp(u, -b.hx, b.hx), cv = clamp(v, -b.hz, b.hz); let eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev); if (d > R) continue; if (d < .001) { eu = u > 0 ? 1 : -1; ev = 0; d = 1; this.bump(eu * b.c, eu * b.s, .2, .3); continue; } this.bump((eu * b.c - ev * b.s) / d, (eu * b.s + ev * b.c) / d, R - d, .35); }
      for (const d of debris) {
        const dx = d.m.position.x - px, dz = d.m.position.z - pz, r = R + d.r; if (Math.abs(dx) > r || Math.abs(dz) > r || dx * dx + dz * dz > r * r || this.y > d.m.position.y + 1 || this.speed < 1 || d.t > 0 || !d.m.visible) continue;
        const l = Math.hypot(dx, dz) || 1; d.v.set(this.vx * .95 + dx / l * 3, 2.5 + this.speed * .13 + Math.random() * 2, this.vz * .95 + dz / l * 3); d.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(4 + this.speed * .5); if (d.kind === 'car') { d.v.multiplyScalar(.6); d.v.y = 1 + this.speed * .06; d.w.set(0, (Math.random() - .5) * this.speed * .3, 0); } d.t = .25; if (!d.down) { d.down = true; snapWires(d); (this.ev.smash ||= []).push(d); } d.live = true; this.vx *= 1 - d.mass; this.vz *= 1 - d.mass;
      }
    }
  }
  route() { // progress only counts near the route, so the infield is not a short cut
    const [i, d] = nearest(this.x, this.z, this.idx, 14); this.off = d; if (d < 24) { this.prog += (i - this.idx) * DS; this.idx = i; } const p = at(this.idx); this.dir = this.cx * p.tx + this.cz * p.tz; return d;
  }
  sync() { if (!this.root) return;
    const g = this.g; g.position.set(this.x, this.y, this.z); qA.setFromUnitVectors(UP, this.n); qB.setFromAxisAngle(UP, -this.a); g.quaternion.copy(qA).multiply(qB); this.body.rotation.set(this.roll, 0, this.pitch); this.body.position.y = this.bounce + .03;
    this.wheels.forEach((w, i) => { w.h.rotation.y = w.front ? -this.steer * .5 : 0; w.m.rotation.z = this.spin; w.h.position.y = this.r + (this.air > .05 ? -.09 : clamp(-this.bounce * .25, -.03, .03)); });
    const T = this.turret; T.g.rotation.y = -this.ty; T.pitch.rotation.z = this.tp; T.pitch.position.x = -(this.kick || 0) * .10; if (T.spin) T.spin.rotation.x = this.tspin; if (!this.lampM) return;
    const n = U.uNight.value; this.lampM.color.setRGB(.62 + n * 2.6, .60 + n * 2.3, .52 + n * 1.6); const br = this.in.brake > 0 || this.in.hb; this.tailM.color.setRGB(br ? 1 : .25 + n * .3, br ? .1 : .015, .01);
  }
}
export function collide(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 34 || Math.abs(a.y - b.y) > 1.3) return 0; let hit = 0;
  const ao = Math.min(1.7, a.ho), bo = Math.min(1.7, b.ho), ma = 2 * b.mass / (a.mass + b.mass), mb = 2 - ma; for (const i of [ao, -ao]) for (const j of [bo, -bo]) { const ex = b.x + b.cx * j - a.x - a.cx * i, ez = b.z + b.cz * j - a.z - a.cz * i, d = Math.hypot(ex, ez) || .01; if (d > 1.75) continue; const nx = ex / d, nz = ez / d, p = (1.75 - d) / 2; a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p; const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const k = -rv * .62; a.vx -= nx * k * ma; a.vz -= nz * k * ma; b.vx += nx * k * mb; b.vz += nz * k * mb; a.w += (nx * a.cz - nz * a.cx) * rv * .02 * i; b.w -= (nx * b.cz - nz * b.cx) * rv * .02 * j; hit = Math.max(hit, -rv); } } return hit;
}
