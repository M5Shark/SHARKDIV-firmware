// The driving physics, plus the bodywork of the starter car.
import * as THREE from 'three';
import { Kit, height, road, normalAt, clamp, lerp, smooth, at, nearest, RN, DS, LAP, coast, debris, snapWires, BOUND, XMAX, ZMAX, lakeAt, binAt, U } from './world.js';
import { carMat } from './city.js';
import { Shell, body, RALLY, PAINT, BLACK, CHROME, RUBBER, ALLOY } from './models.js';
import { CARS, buildModel, gunModel, stats } from './garage.js';
import { mend } from './wreck.js';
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

const SHIFT = [0, .20, .36, .54, .74, 9], AX = 1.32, WB = 2.64, IZ = 1.9; // gear change points, axle distance, wheelbase, resistance to turning
const NONE = { c: [], b: [] }, nT = new V(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion();
export class Car {
  constructor(scene) { this.g = new THREE.Group(); scene.add(this.g); this.n = new V(0, 1, 0); this.wp = [0, 1, 2, 3].map(() => null); this.in = { gas: 0, brake: 0, steer: 0, hb: false, boost: false }; this.reset(0, 0); }
  equip(kind, b, num = 7) { // fit a car body, its parts and its weapons
    if (this.root) { this.g.remove(this.root); } const m = buildModel(kind, b, num, this.mats ||= {}); this.g.add(m.root); Object.assign(this, m, stats(kind, b)); this.kind = kind; this.b = b; this.hpMax = this.hp; this.ho = Math.max(1.1, this.half - .9); this.rad = kind === 'boss' ? 1.45 : .92; const h = Math.min(1.7, this.ho); this.pts = kind === 'boss' ? [2.7, .9, -.9, -2.7] : [h, -h]; mend(this); this.sup = null; this.ty = this.tp = this.tspin = 0; return this;
  }
  arm(id) { // swap the roof gun, for as long as a super weapon lasts
    const o = this.turret; this.body.remove(o.g); const T = gunModel(id); T.g.position.copy(o.g.position); T.g.traverse(q => { if (q.isMesh) q.castShadow = true; }); this.body.add(T.g); this.turret = T; this.tspin = 0; }
  reset(prog, lane) { const i = Math.round(prog / DS), p = at(i); this.x = p.x - p.tz * lane; this.z = p.z + p.tx * lane; this.a = Math.atan2(p.tz, p.tx); this.idx = i; this.prog = prog; this.vx = this.vz = this.vy = this.w = 0; this.y = height(this.x, this.z); this.cx = Math.cos(this.a); this.cz = Math.sin(this.a); this.speed = this.vf = this.vl = this.steer = this.air = this.roll = this.pitch = this.rv = this.pv = this.spin = this.bounce = this.bv = this.gx = this.gy = this.del = this.skid = this.climb0 = this.shiftT = this.lock = this.spinup = 0; this.gear = 1; this.rev = 0; this.wq = [0, 0, 0, 0]; this.boost = .35; this.boosting = false; this.stuck = 0; this.off = 0; this.inReeds = 0; this.slip = 0; this.depth = 0; this.wp.fill(null); this.n.copy(normalAt(this.x, this.z)); this.ev = {}; this.lane = lane; this.sync(); }
  put(x, z, a) { const b = this.boost; this.reset(this.prog || 0, 0); this.x = x; this.z = z; this.a = a; this.y = height(x, z); this.cx = Math.cos(a); this.cz = Math.sin(a); this.boost = b; this.n.copy(normalAt(x, z)); this.sync(); }
  step(dt) {
    const I = this.in, ev = this.ev; this.cx = Math.cos(this.a); this.cz = Math.sin(this.a);
    let vf = this.vx * this.cx + this.vz * this.cz, vl = -this.vx * this.cz + this.vz * this.cx;
    const rd = road(this.x, this.z), h = height(this.x, this.z), dep = this.depth = Math.max(0, .02 + (this.z > 500 ? lakeAt(this.x, this.z) : 0) - h), ground = this.y - h < .14; const av = Math.abs(vf);
    this.steer += clamp(I.steer - this.steer, -dt * 7, dt * 7); if (this.inReeds > 0) this.inReeds -= dt;
    this.boosting = I.boost && this.boost > 0 && vf > 3; if (this.boosting) this.boost = Math.max(0, this.boost - dt * .30 / (this.tank || 1));
    // tyres: each axle has a load, a slip angle and a limited amount of grip shared between pulling, braking and turning
    this.lock = this.spinup = 0; let ax = 0, ay = 0;
    if (ground) {
      const top = lerp(26.5, 32, rd) * (this.pace || 1) * (this.boosting ? 1.3 : 1) * (this.stall > 0 ? .35 : 1) * (this.inReeds > 0 ? .9 : 1) * (1 - Math.min(.55, dep * .55));
      // gearbox: every change cuts the drive for a moment
      const G = this.gear, u = Math.max(0, vf) / top; if (this.shiftT > 0) this.shiftT -= dt; else if (G < 5 && u > SHIFT[G] && I.gas > 0) { this.gear++; this.shiftT = .13; ev.shift = 1; } else if (G > 1 && u < SHIFT[G - 1] * .72) { this.gear--; this.shiftT = .05; }
      const rev = clamp(u / SHIFT[this.gear], 0, 1.05), pull = (this.boosting ? 23 : 14.8) * (this.grunt || 1) * (1 - u ** 2 * .82) * (.90 + .20 * Math.sin(rev * 2.6)) * (this.shiftT > 0 ? .30 : 1);
      const wet = dep > .05 ? .72 : 1, MU = lerp(14.5, 21, rd) * (this.gripK || 1) * wet * (this.y > 66 ? .86 : 1), shift = clamp(this.gx * .010, -.17, .17), Lf = .5 - shift, Lr = .5 + shift;
      let drive = 0, brake = 0; if (I.gas > 0) drive = vf < top ? pull * I.gas : -(vf - top) * 1.6; else drive = -vf * .55;
      if (I.brake > 0) { if (vf > .8) brake = Math.min(26 * I.brake, vf / dt); else drive = vf > -8 ? -10 * I.brake : 0; }
      const capF = MU * Lf, capR = MU * Lr * (I.hb ? .52 : 1); let xF = drive * .42 - brake * .62, xR = drive * .58 - brake * .38 - (I.hb && av > .5 ? Math.sign(vf) * 5.5 : 0);
      if (Math.abs(xF) > capF * .96) { if (brake) this.lock = 1; xF = Math.sign(xF) * capF * .93; } if (Math.abs(xR) > capR * .96) { if (drive > 0) this.spinup = clamp(xR / capR - .9, 0, 1); xR = Math.sign(xR) * capR * .93; }
      const yF = Math.max(capF * .42, Math.sqrt(capF * capF - xF * xF)), yR = Math.max(capR * .38, Math.sqrt(capR * capR - xR * xR));
      // the wheels turn less at speed, and lean into a slide by themselves like a loose steering wheel
      const beta = av > 3 ? Math.atan2(vl, av) : 0, dMax = Math.min(.60, WB * MU * 1.05 / (av * av + 1) + .13) * (this.turnK || 1), del = this.del = clamp(this.steer * dMax + clamp(beta * .62, -.5, .5) * smooth(.06, .20, Math.abs(beta)), -.72, .72), sg = Math.sign(vf) || 1;
      const tyre = (a, m) => -m * Math.sin(1.45 * Math.atan(a * 9.5)) , aF = Math.atan2(vl + this.w * AX, Math.max(av, 2.5)) - del * sg, aR = Math.atan2(vl - this.w * AX, Math.max(av, 2.5)), fF = tyre(aF, yF), fR = tyre(aR, yR), slow = smooth(6, 2, av);
      ax = xF * Math.cos(del) + xR - fF * Math.sin(del) * .55; ay = fF + fR; const w0 = vf * Math.tan(del) / WB; this.w += (fF - fR) * AX / IZ * dt; this.w += -this.w * Math.min(1, dt * .9); this.w += (w0 - this.w) * slow * Math.min(1, dt * 16);
      vf += ax * dt; vl += ay * dt; vl *= Math.exp(-dt * (slow * 9 + .25)); if (brake && vf < .05) vf = 0; if (dep > .05) vf *= Math.exp(-dt * Math.min(1.1, dep) * 1.3); vf -= vf * av * .00035 * dt; this.skid = clamp(Math.max(Math.abs(aR) - .13, Math.abs(aF) - .20) * 2.4 + this.lock * .28 + this.spinup * .5, 0, 1); this.rev = rev;
    } else { this.w += (this.steer * .9 - this.w) * dt * 1.2; this.skid = 0; }
    { const k = Math.min(1, dt * 12); this.gx += (ax - this.gx) * k; this.gy += (ay - this.gy) * k; }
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
    // the body leans on soft springs: the real forces of turning, braking and pulling, plus every bump under the wheels
    const la = -this.gy * -.0072, lo = this.gx * .0052 * (this.boosting ? 1.25 : 1), bump = ground ? (Math.sin(this.x * 3.1 + this.z * 2.3) + .6 * Math.sin(this.x * 7.3 - this.z * 5.9)) * Math.min(1, av / 14) * (1 - rd * .72) : 0, jolt = ground ? clamp(climb - this.climb0, -3, 3) : 0; this.climb0 = ground ? climb : 0; this.bv -= jolt * .42; this.pv += jolt * .10;
    this.rv += (-(this.roll - la) * 78 - this.rv * 7.5 + bump * 5) * dt; this.roll = clamp(this.roll + this.rv * dt, -.30, .30); this.pv += (-(this.pitch - lo) * 74 - this.pv * 7.2 + bump * 2) * dt; this.pitch = clamp(this.pitch + this.pv * dt, -.20, .22); this.bv += (-this.bounce * 150 - this.bv * 9.5 + bump * 7) * dt; this.bounce = clamp(this.bounce + this.bv * dt, -.17, .16); this.spin -= (I.hb && ground ? vf * .10 : this.lock ? vf * .35 : vf + this.spinup * 16) / .36 * dt;
  }
  bump(nx, nz, pen, k) { this.x += nx * pen; this.z += nz * pen; const v = this.vx * nx + this.vz * nz; if (v < 0) { this.vx -= nx * v * (1 + k); this.vz -= nz * v * (1 + k); const sd = nx * -this.cz + nz * this.cx; this.w += sd * v * .06; this.rv -= sd * v * .16; this.pv += (nx * this.cx + nz * this.cz) * v * .10; this.bv += Math.min(2, -v * .10); if (-v > 2) { this.ev.crash = Math.max(this.ev.crash || 0, Math.min(1.5, -v / 14)); if (-v > 6) this.ev.at = [this.x - nx * 2, this.z - nz * 2, -v]; } } }
  hits() {
    for (const o of [this.ho || 1.25, -(this.ho || 1.25)]) {
      const px = this.x + this.cx * o, pz = this.z + this.cz * o, R = this.rad || .92;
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
    const sz = this.size || 1, n0 = this.n; this.wheels.forEach((w, i) => { w.h.rotation.y = w.front ? -this.del : 0; w.m.rotation.z = this.spin; const p = w.h.position, dx = (this.cx * p.x - this.cz * p.z) * sz, dz = (this.cz * p.x + this.cx * p.z) * sz, q = this.air > .05 ? -.12 : clamp((height(this.x + dx, this.z + dz) - this.y + (n0.x * dx + n0.z * dz) / Math.max(.4, n0.y)) / sz, -.11, .13); this.wq[i] += (q - this.wq[i]) * .45; p.y = this.r + this.wq[i]; });
    const T = this.turret; T.g.rotation.y = -this.ty; T.pitch.rotation.z = this.tp; T.pitch.position.x = -(this.kick || 0) * .10; if (T.spin) T.spin.rotation.x = this.tspin; if (!this.lampM) return;
    const n = U.uNight.value; this.lampM.color.setRGB(.62 + n * 2.6, .60 + n * 2.3, .52 + n * 1.6); const br = this.in.brake > 0 || this.in.hb; this.tailM.color.setRGB(br ? 1 : .25 + n * .3, br ? .1 : .015, .01);
  }
}
export function collide(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > (a.half + b.half + 1.8) ** 2 || Math.abs(a.y - b.y) > 1.3) return 0; let hit = 0;
  const rr = a.rad + b.rad - .09, ma = 2 * b.mass / (a.mass + b.mass), mb = 2 - ma; for (const i of a.pts) for (const j of b.pts) { const ex = b.x + b.cx * j - a.x - a.cx * i, ez = b.z + b.cz * j - a.z - a.cz * i, d = Math.hypot(ex, ez) || .01; if (d > rr) continue; const nx = ex / d, nz = ez / d, p = rr - d, pa = p * ma / 2, pb = p * mb / 2; a.x -= nx * pa; a.z -= nz * pa; b.x += nx * pb; b.z += nz * pb; const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const k = -rv * .62; a.vx -= nx * k * ma; a.vz -= nz * k * ma; b.vx += nx * k * mb; b.vz += nz * k * mb; a.w += (nx * a.cz - nz * a.cx) * rv * .075 * i * ma; b.w -= (nx * b.cz - nz * b.cx) * rv * .075 * j * mb; { const sa = -nx * a.cz + nz * a.cx, sb = -nx * b.cz + nz * b.cx; a.rv -= sa * rv * .13 * ma; b.rv += sb * rv * .13 * mb; a.pv += (nx * a.cx + nz * a.cz) * rv * .07 * ma; b.pv -= (nx * b.cx + nz * b.cz) * rv * .07 * mb; } hit = Math.max(hit, -rv); } } return hit;
}
