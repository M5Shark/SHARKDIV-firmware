// The garage: which cars, weapons and parts exist, what they cost, what they do, and how they look bolted on.
import * as THREE from 'three';
import { carMat } from './city.js';
import { rallyShell, RALLY_LAMPS, plate } from './car.js';
import { damageUniforms } from './wreck.js';
import { Shell, body, trim, wheel, SPEC, RALLY, PAINT, BLACK, CHROME, RUBBER, ALLOY, LAMP } from './models.js';

// hp, top speed, pull, grip, turning, ram weight
export const CARS = {
  rally:  { name: 'Dune GT', price: 0, about: 'All-rounder', hp: 100, top: 1, pull: 1, grip: 1, turn: 1, mass: 1, spec: RALLY, roof: [-.42, 1.44], rear: [-1.62, 1.0], blow: [1.12, .92] },
  hatch:  { name: 'Pepper', price: 600, about: 'Small and nimble', hp: 85, top: 1.02, pull: 1.12, grip: 1.18, turn: 1.14, mass: .85, spec: SPEC.hatch, roof: [-.5, 1.49], rear: [-1.2, 1.50], blow: [1.25, .97] },
  pickup: { name: 'Mule', price: 1400, about: 'Tough, with a gun bed', hp: 135, top: .96, pull: 1.02, grip: .98, turn: .97, mass: 1.25, spec: SPEC.pickup, roof: [-1.35, 1.12, .62], rear: [-2.2, 1.14], blow: [1.75, 1.06] },
  coupe:  { name: 'Stiletto', price: 2600, about: 'Fastest thing here', hp: 88, top: 1.13, pull: 1.25, grip: 1.12, turn: 1.04, mass: .92, spec: SPEC.coupe, roof: [-.45, 1.30], rear: [-1.72, .99], blow: [1.35, .86] },
  suv:    { name: 'Bastion', price: 3800, about: 'Heavy and steady', hp: 165, top: .98, pull: 1.04, grip: 1.04, turn: .95, mass: 1.4, spec: SPEC.suv, roof: [-.55, 1.77], rear: [-1.55, 1.75], blow: [1.6, 1.09] },
  van:    { name: 'Hammer', price: 5200, about: 'A rolling fortress', hp: 210, top: .91, pull: .92, grip: .95, turn: .88, mass: 1.75, spec: SPEC.van, roof: [.15, 2.14], rear: [-1.6, 2.13], blow: [2.1, 1.02] }
};
// the boss truck: never for sale
export const BOSS = { name: 'The Hauler', hp: 400, top: .86, pull: 1, grip: 1.25, turn: .85, mass: 5, size: 1.5, spec: { ...SPEC.pickup, spokes: 8, pan: [.16, 1.16, -.62, 1.06] }, roof: [-1.45, 2.36], rear: [-2.15, 2.34], blow: [1.75, 1.06] };
export const carDef = k => CARS[k] || BOSS;
export const GUNS = {
  mg:      { name: 'Machine gun', price: 0, about: 'Steady fire at any range', dmg: 5.2, rate: 8.5, range: 78, spread: .020, snd: ['gun', .34, 1], stat: [.45, .7, .75] },
  shotgun: { name: 'Shotgun', price: 700, about: 'Brutal up close', dmg: 7, pellets: 7, rate: 1.35, range: 34, spread: .085, snd: ['shotgun', .6, 1], stat: [.85, .25, .3] },
  minigun: { name: 'Minigun', price: 1800, about: 'Spins up, then shreds', dmg: 3.9, rate: 18, range: 66, spread: .034, spin: .55, snd: ['gun', .24, 1.3], stat: [.75, 1, .6] },
  cannon:  { name: 'Cannon', price: 2600, about: 'Slow shells that explode', dmg: 46, rate: .85, range: 105, spread: .008, shell: 88, blast: 5, snd: ['cannon', .7, 1.1], stat: [1, .15, 1] }
};
// from air drops only, and only for a short while
export const SUPERS = {
  flame: { name: 'Flamethrower', dmg: 6.5, rate: 15, range: 24, spread: .10, flame: 1, snd: ['flame', .5, 1] },
  laser: { name: 'Laser', dmg: 13, rate: 7, range: 120, spread: .003, beam: [.5, 3.2, 4.6], snd: ['zap', .34, 1.25] },
  quad:  { name: 'Quad cannon', dmg: 36, rate: 3, range: 105, spread: .022, shell: 92, blast: 5, snd: ['cannon', .6, 1.35] }
}, SUPER_TIME = 16;
export const gunOf = c => c.sup ? SUPERS[c.sup] : GUNS[c.b.gun];
export const EXTRAS = {
  mines:   { name: 'Mines', price: 0, about: 'Drop them behind you', ammo: 4, dmg: 48, cool: .6 },
  rockets: { name: 'Rockets', price: 900, about: 'They follow the target', ammo: 4, dmg: 42, cool: .7 },
  shock:   { name: 'Shock ring', price: 1500, about: 'Throws back everyone near you', ammo: 3, dmg: 24, cool: 2.5 }
};
export const PARTS = {
  engine: { name: 'Engine', about: 'More speed and pull', cost: [250, 600, 1200] },
  armour: { name: 'Armour', about: '+15% health a level, harder rams', cost: [250, 600, 1200] },
  tyres:  { name: 'Tyres', about: 'More grip in the bends', cost: [200, 450, 900] },
  boost:  { name: 'Boost tank', about: 'Longer, faster refills', cost: [200, 450, 900] }
};
export const PAINTS = [['Salt', 0xf3ead8, 0x1d1a18], ['Brick', 0xc23a1f, 0xf6e9cc], ['Lagoon', 0x2c7f83, 0xf6b13c], ['Marigold', 0xeda12b, 0x27211c], ['Midnight', 0x1c2a44, 0xe2553d], ['Olive', 0x5d6b35, 0xe8dcb8], ['Rose', 0xd97b86, 0x3a1d2a], ['Carbon', 0x24262a, 0xf2b63c]];
export const newBuild = () => ({ engine: 0, armour: 0, tyres: 0, boost: 0, paint: 0, gun: 'mg', extra: 'mines' });
export function stats(kind, b) { const c = carDef(kind); return { hp: Math.round(c.hp * (1 + .15 * b.armour)), pace: c.top * (1 + .045 * b.engine), grunt: c.pull * (1 + .10 * b.engine), gripK: c.grip * (1 + .09 * b.tyres), turnK: c.turn * (1 + .025 * b.tyres), tank: 1 + .28 * b.boost, mass: c.mass * (1 + .10 * b.armour) }; }

const STEEL = [.75, .42, 0], DARK = 0x2b2c2e, GUNM = 0x3a3d41, cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
let metal = null; const metalMat = () => metal ||= carMat(RALLY.pan, 0xffffff, { solid: 1 });
const deck = (o, x) => { const H = o.hood; if (x <= H[0][0]) return H[0][1]; for (let i = 1; i < H.length; i++) if (x <= H[i][0]) return H[i - 1][1] + (H[i][1] - H[i - 1][1]) * (x - H[i - 1][0]) / (H[i][0] - H[i - 1][0]); return H[H.length - 1][1]; };

// everything welded to the body: base car, then the parts the driver paid for
function shell(kind, b) { return memo(`${kind}|${b.engine}|${b.armour}|${b.boost}|${b.extra}`, () => {
  const c = carDef(kind), o = c.spec, S = new Shell(), h = o.L / 2, W = o.W;
  { // what you see once a door or the bonnet is gone: seats, sills, engine
    const [a, d, , y] = o.pan; S.box(d - a + .5, y - .42, (W - .2) * 2, 0x0d0c0b, RUBBER, (a + d) / 2, (y + .34) / 2, 0); for (const s of [1, -1]) S.soft(.40, .16, .06, .02, 0x57402c, RUBBER, a + .34, .56, s * (W - .19)).soft(.13, y - .52, .06, .02, 0x6a4e35, RUBBER, a + .16, (y + .50) / 2, s * (W - .19), 0, 0, .12).box(.05, .05, .05, 0x9a9da0, CHROME, d - .2, .72, s * (W - .19));
    const x0 = d + .28, x1 = h - .22, xm = (x0 + x1) / 2, yl = deck(o, x1) - .10; S.box(x1 - x0, .06, 1.26, 0x100f0e, RUBBER, xm, yl - .12, 0).soft((x1 - x0) * .62, .16, .42, .03, 0x7b7f83, ALLOY, xm - .04, yl - .04, 0).box((x1 - x0) * .5, .05, .13, 0xa3281a, [.1, .4, 0], xm - .04, yl + .055, .12).box((x1 - x0) * .5, .05, .13, 0xa3281a, [.1, .4, 0], xm - .04, yl + .055, -.12).box(.22, .15, .17, 0x1b2a3a, BLACK, x0 + .14, yl - .02, .46).cyl(.11, .11, .10, 14, 0x2a2b2c, BLACK, x0 + .16, yl, -.44); S.bar([x0 + .1, yl + .03, -.3], [x1 - .06, yl, -.42], .026, 0x15130f, RUBBER).bar([x0 + .1, yl + .03, .3], [x1 - .06, yl, .36], .022, 0x15130f, RUBBER);
    S.box(.02, .24, W * 1.15, 0x5e6265, STEEL, h - .135, o.sill + .20, 0).box(.05, .05, W * 1.5, 0x8d9195, STEEL, h - .115, o.sill + .20, 0).box(.05, .05, W * 1.5, 0x55585c, STEEL, -h + .125, o.sill + .20, 0); for (let i = 0; i < 9; i++) S.box(.03, .22, .012, 0x1a1a1a, BLACK, h - .12, o.sill + .20, (i / 8 - .5) * W * 1.1); }
  if (kind === 'rally') rallyShell(S); else { body(S, o); trim(S, o); }
  if (kind === 'pickup') { S.box(1.72, .02, 1.44, 0x1c1b19, RUBBER, -1.62, 1.112, 0); for (const s of [1, -1]) S.box(1.86, .10, .07, 0x1b1a18, BLACK, -1.62, 1.14, s * .80); S.box(.07, .10, 1.66, 0x1b1a18, BLACK, -2.54, 1.14, 0).cyl(.30, .38, .62, 14, DARK, STEEL, -1.35, 1.40, 0); for (const s of [1, -1]) S.bar([-.86, 1.1, s * .72], [-.86, 1.86, s * .6], .035, 0x141414, BLACK); S.bar([-.86, 1.86, -.6], [-.86, 1.86, .6], .035, 0x141414, BLACK); }
  if (kind === 'boss') { // cargo box, plough, chimneys, warning stripes
    const Y = 0xe0a21c, K = 0x191816; S.soft(2.02, 1.18, 1.90, .05, 0x5a1d14, [.25, .5, 0], -1.52, 1.72, 0); for (let i = 0; i < 6; i++) for (const s of [1, -1]) S.box(.06, 1.14, .04, 0x33110c, STEEL, -2.42 + i * .36, 1.72, s * .965); for (const y of [1.18, 2.27]) for (const s of [1, -1]) S.box(2.06, .07, .07, DARK, STEEL, -1.52, y, s * .95); S.box(2.0, .04, 1.86, 0x2b2724, STEEL, -1.52, 2.32, 0);
    for (const s of [1, -1]) { S.box(.07, .74, 1.12, 0x6a6d70, STEEL, h + .42, .56, s * .50, 0, s * .42, -.16).box(.10, .10, 1.14, DARK, STEEL, h + .37, .92, s * .50, 0, s * .42, 0); for (let i = 0; i < 5; i++) S.box(.03, .20, .11, i % 2 ? K : Y, [0, .5, 0], h + .67 - i * .082, .64, s * (.10 + i * .20), 0, s * .42, -.16); S.bar([h - .3, .5, s * .5], [h + .36, .5, s * .5], .06, DARK, STEEL); S.cyl(.075, .085, 1.55, 14, 0xb9bcc0, CHROME, -.42, 1.85, s * .80).cyl(.095, .095, .5, 14, 0x3b3d40, STEEL, -.42, 1.5, s * .80); for (let i = 0; i < 4; i++) S.cyl(.001, .055, .26, 8, 0xa9adb1, CHROME, -2.2 + i * .45, 2.44, s * .86, s * .5, 0, 0); S.cyl(.14, .14, .62, 16, 0x6a6d70, STEEL, .0, .56, s * 1.02, 0, 0, Math.PI / 2); }
    for (let i = 0; i < 5; i++) S.cyl(.075, .06, .08, 14, 0xfff0c8, LAMP, .1, 1.86, (i - 2) * .26, 0, 0, -Math.PI / 2); S.box(.08, .06, 1.3, DARK, STEEL, .03, 1.79, 0); }
  if (kind === 'suv') for (const s of [1, -1]) S.bar([-1.7, 1.80, s * .60], [.1, 1.80, s * .60], .022, 0x9a9da0, CHROME);
  if (kind === 'coupe') { for (const s of [1, -1]) S.box(.16, .20, .03, 0x141311, BLACK, -1.98, 1.02, s * .6); S.soft(.30, .04, 1.62, .018, 0xffffff, PAINT, -2.02, 1.13, 0, 0, 0, .12); }
  const A = b.armour, zf = W * (1 - (o.nose ?? .15));
  if (A > 0) { const x = h + .17, y = o.sill + .06; for (const z of [-.62, -.22, .22, .62]) S.bar([x, y, z * zf], [x + .02, y + .52, z * zf], .032, DARK, STEEL); for (const q of [.02, .27, .52]) S.bar([x + .01, y + q, -zf * .92], [x + .01, y + q, zf * .92], .036, DARK, STEEL); for (const z of [-.5, .5]) S.box(.26, .07, .07, DARK, STEEL, x - .11, y + .14, z * zf); }
  if (A > 1) { const x0 = o.w[1] + o.r + .14, x1 = o.w[0] - o.r - .14, n = 3, w = (x1 - x0) / n; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const x = x0 + w * (i + .5); S.box(w - .035, .40, .035, 0x55585c, STEEL, x, o.sill + .30, s * (W + .055)); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.cyl(.016, .016, .02, 6, 0x8c9094, CHROME, x + u * (w / 2 - .06), o.sill + .30 + v * .15, s * (W + .078), Math.PI / 2, 0, 0); } S.box(.04, .34, W * 1.5, 0x55585c, STEEL, -h - .10, o.sill + .42, 0); }
  if (A > 2) { for (let i = 0; i < 6; i++) S.cyl(.001, .055, .30, 8, 0xa9adb1, CHROME, h + .33, o.sill + .33, (i / 5 - .5) * zf * 1.7, 0, 0, -Math.PI / 2); const a = o.roof[o.roof.length - 1], q = o.roof[o.roof.length - 2]; for (const z of [-.42, -.14, .14, .42]) S.bar([a[0] - .02, a[1] + .07, z * W * 1.5], [q[0], q[1] + .06, z * W * 1.36], .020, DARK, STEEL); for (const s of [1, -1]) for (const [u, v] of o.win) S.box(v - u + .02, .035, .02, DARK, STEEL, (u + v) / 2, deck(o, u) + .20, s * (W * .885)); }
  if (b.engine > 0) { const [x, y] = c.blow, l = b.engine, z = .13 + .03 * l; S.soft(.52, .10 + .06 * l, z * 2.2, .03, 0x8d9195, ALLOY, x, y + .05 + .02 * l, 0); for (let i = 0; i < l + 1; i++) S.box(.10, .05, z * 1.7, 0x111111, BLACK, x + .22 - i * .13, y + .13 + .05 * l, 0); if (l > 1) for (const s of [1, -1]) for (let i = 0; i < 3; i++) S.bar([x + .18 - i * .16, y + .05, s * z], [x + .10 - i * .16, y + .16, s * (z + .20)], .030, 0xb9bcc0, CHROME); if (l > 2) for (const s of [1, -1]) S.cyl(.055, .055, .95, 12, 0xc6c9cc, CHROME, o.w[1] + o.r + .62, o.sill + .06, s * (W + .11), 0, 0, Math.PI / 2 - .04); }
  if (b.boost > 0) { const n = b.boost, x = kind === 'pickup' ? -2.25 : -h - .20, y = kind === 'pickup' ? 1.34 : o.sill + .52; for (let i = 0; i < n; i++) S.cyl(.10, .10, .52, 14, 0x2f6fb0, [.4, .3, 0], x, y + (i > 1 ? .2 : 0), n === 1 ? 0 : i > 1 ? 0 : (i - .5) * .62, Math.PI / 2, 0, 0).cyl(.035, .05, .60, 10, 0xc9ccd0, CHROME, x, y + (i > 1 ? .2 : 0), n === 1 ? 0 : i > 1 ? 0 : (i - .5) * .62, Math.PI / 2, 0, 0); }
  const [rx, ry] = c.rear; // the second weapon sits behind the gun
  if (b.extra === 'mines') { S.box(.44, .05, .86, DARK, STEEL, rx, ry + .02, 0); for (let i = 0; i < 3; i++) S.cyl(.13, .15, .08, 14, 0x4a4f36, [.4, .6, 0], rx, ry + .09, (i - 1) * .29).cyl(.035, .035, .05, 8, 0xd8432a, [0, .4, 0], rx, ry + .15, (i - 1) * .29); }
  if (b.extra === 'rockets') for (const s of [1, -1]) { S.soft(.92, .26, .30, .03, 0x4d5638, [.3, .6, 0], rx + .1, ry + .20, s * .40); for (const u of [-1, 1]) for (const v of [-1, 1]) S.cyl(.048, .048, .02, 10, 0x0a0a0a, BLACK, rx + .565, ry + .20 + u * .06, s * .40 + v * .07, 0, 0, Math.PI / 2).cyl(.001, .038, .10, 10, 0xd8432a, [0, .4, 0], rx + .60, ry + .20 + u * .06, s * .40 + v * .07, 0, 0, -Math.PI / 2); S.box(.12, .12, .1, DARK, STEEL, rx, ry + .04, s * .40); }
  if (b.extra === 'shock') { S.cyl(.17, .22, .10, 16, DARK, STEEL, rx, ry + .05, 0).cyl(.05, .05, .42, 10, 0xb87333, [.9, .3, 0], rx, ry + .26, 0); for (let i = 0; i < 3; i++) S.add(new THREE.TorusGeometry(.18 - i * .035, .026, 8, 22), 0xc98a4a, [.95, .25, 0], rx, ry + .16 + i * .10, 0, Math.PI / 2, 0, 0); S.add(new THREE.SphereGeometry(.08, 12, 8), 0xe8f4ff, CHROME, rx, ry + .50, 0); }
  return S.geo(); }); }

const GUN = { // barrels point along +x, pivot at the origin; m = how far out the muzzle is
  mg: { m: 1.12, f: S => S.box(.56, .16, .15, GUNM, STEEL, .02, 0, 0).box(.22, .20, .16, 0x4d5638, [.3, .6, 0], -.02, -.02, .17).cyl(.028, .028, .80, 12, GUNM, STEEL, .66, .01, 0, 0, 0, Math.PI / 2).cyl(.046, .046, .34, 12, 0x2a2c2f, STEEL, .44, .01, 0, 0, 0, Math.PI / 2).cyl(.040, .040, .10, 10, 0x1c1d1f, STEEL, 1.07, .01, 0, 0, 0, Math.PI / 2).box(.03, .34, .30, 0x4d5257, STEEL, .26, .05, .20).box(.03, .34, .30, 0x4d5257, STEEL, .26, .05, -.20) },
  shotgun: { m: .86, f: S => { S.soft(.46, .20, .44, .03, GUNM, STEEL, 0, 0, 0); for (const z of [-.15, -.05, .05, .15]) S.cyl(.046, .046, .60, 12, 0x2b2d30, STEEL, .50, .01, z, 0, 0, Math.PI / 2).cyl(.036, .036, .01, 10, 0x050505, BLACK, .805, .01, z, 0, 0, Math.PI / 2); S.box(.05, .13, .44, 0x5a5e62, STEEL, .60, .01, 0).box(.20, .10, .30, 0xa3281a, [0, .4, 0], -.02, .14, 0); } },
  minigun: { m: 1.06, f: S => { S.cyl(.15, .15, .36, 16, GUNM, STEEL, -.02, 0, 0, 0, 0, Math.PI / 2).soft(.34, .30, .26, .04, 0x4d5638, [.3, .6, 0], -.10, -.02, .26); }, spin: S => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; S.cyl(.026, .026, .88, 10, 0x34373a, STEEL, .60, Math.cos(a) * .085, Math.sin(a) * .085, 0, 0, Math.PI / 2); } for (const x of [.30, .66, 1.0]) S.cyl(.125, .125, .035, 16, 0x55585c, STEEL, x, 0, 0, 0, 0, Math.PI / 2); } },
  cannon: { m: 1.62, f: S => S.soft(.62, .30, .40, .05, 0x4d5638, [.3, .55, 0], -.06, 0, 0).cyl(.070, .085, 1.30, 16, GUNM, STEEL, .86, .01, 0, 0, 0, -Math.PI / 2).cyl(.105, .105, .20, 14, 0x2a2c2f, STEEL, 1.50, .01, 0, 0, 0, Math.PI / 2).cyl(.055, .055, .01, 12, 0x050505, BLACK, 1.605, .01, 0, 0, 0, Math.PI / 2).cyl(.10, .10, .26, 14, 0x2a2c2f, STEEL, .40, .01, 0, 0, 0, Math.PI / 2) }
};
Object.assign(GUN, {
  flame: { m: 1.15, f: S => { S.cyl(.055, .07, .80, 14, 0x4a4c4f, STEEL, .60, .01, 0, 0, 0, -Math.PI / 2).cyl(.10, .06, .20, 14, 0x1c1d1f, STEEL, 1.05, .01, 0, 0, 0, -Math.PI / 2).box(.40, .18, .18, GUNM, STEEL, .02, 0, 0).cyl(.03, .03, .22, 8, 0xe0a21c, [0, .4, 0], .98, .12, 0, 0, 0, -1.2); for (const s of [1, -1]) S.cyl(.12, .12, .52, 16, 0xb8321c, [.2, .35, 0], -.30, .04, s * .20, 0, 0, Math.PI / 2).add(new THREE.SphereGeometry(.12, 14, 8), 0xb8321c, [.2, .35, 0], -.04, .04, s * .20).bar([-.1, .04, s * .16], [.3, .05, s * .05], .022, 0xb87333, [.9, .3, 0]); } },
  laser: { m: 1.35, f: S => { S.soft(.60, .24, .30, .05, 0xe6e2d8, [.1, .3, 0], -.02, 0, 0).cyl(.045, .06, 1.05, 14, 0x2b2d30, STEEL, .76, .01, 0, 0, 0, -Math.PI / 2); for (let i = 0; i < 5; i++) S.add(new THREE.TorusGeometry(.105 - i * .009, .020, 8, 20), 0x35b6d6, LAMP, .42 + i * .18, .01, 0, 0, Math.PI / 2, 0); S.add(new THREE.SphereGeometry(.055, 12, 8), 0x9af0ff, LAMP, 1.30, .01, 0).box(.30, .05, .20, 0x35b6d6, LAMP, -.06, .135, 0); } },
  quad: { m: 1.45, f: S => { S.soft(.66, .42, .56, .05, 0x4d5638, [.3, .55, 0], -.08, 0, 0); for (const y of [-.10, .12]) for (const z of [-.15, .15]) S.cyl(.055, .065, 1.15, 14, GUNM, STEEL, .80, y, z, 0, 0, -Math.PI / 2).cyl(.08, .08, .16, 14, 0x2a2c2f, STEEL, 1.36, y, z, 0, 0, Math.PI / 2).cyl(.042, .042, .01, 10, 0x050505, BLACK, 1.445, y, z, 0, 0, Math.PI / 2); S.box(.06, .40, .48, 0xe0a21c, [0, .5, 0], .62, .01, 0); } }
});
export function gunModel(id) {
  const base = memo('base', () => { const S = new Shell(); S.cyl(.24, .28, .07, 20, DARK, STEEL, 0, .035, 0).cyl(.10, .14, .20, 14, GUNM, STEEL, 0, .15, 0); for (const s of [1, -1]) S.box(.16, .20, .04, GUNM, STEEL, 0, .28, s * .115); return S.geo(); });
  const g = new THREE.Group(), pitch = new THREE.Group(), D = GUN[id], add = (geo, to) => { const m = new THREE.Mesh(geo, metalMat()); m.castShadow = m.receiveShadow = true; to.add(m); return m; }; add(base, g); pitch.position.y = .34; g.add(pitch); add(memo('g' + id, () => { const S = new Shell(); D.f(S); return S.geo(); }), pitch);
  const spin = D.spin ? add(memo('s' + id, () => { const S = new Shell(); D.spin(S); return S.geo(); }), pitch) : null; g.scale.setScalar(1.12); return { g, pitch, spin, muzzle: D.m };
}
export const extraGeo = id => memo('x' + id, () => { const S = new Shell(); if (id === 'mines') S.cyl(.42, .50, .20, 22, 0x4a4f36, [.4, .6, 0], 0, .10, 0).cyl(.13, .13, .10, 14, 0xd8432a, [0, .4, 0], 0, .24, 0); else if (id === 'rockets') { S.cyl(.10, .10, .86, 14, 0xe9e4d6, [.1, .4, 0], 0, 0, 0, 0, 0, Math.PI / 2).cyl(.001, .10, .26, 14, 0xd8432a, [0, .4, 0], .56, 0, 0, 0, 0, -Math.PI / 2); for (const a of [0, 1, 2, 3]) S.box(.22, .24, .02, 0x2b2d30, STEEL, -.36, Math.cos(a * 1.571) * .14, Math.sin(a * 1.571) * .14, a * 1.571, 0, 0); } else { S.cyl(.34, .44, .20, 20, DARK, STEEL, 0, .1, 0).cyl(.09, .09, .84, 12, 0xb87333, [.9, .3, 0], 0, .52, 0); for (let i = 0; i < 3; i++) S.add(new THREE.TorusGeometry(.36 - i * .07, .05, 10, 28), 0xc98a4a, [.95, .25, 0], 0, .32 + i * .20, 0, Math.PI / 2, 0, 0); S.add(new THREE.SphereGeometry(.16, 16, 12), 0xe8f4ff, CHROME, 0, 1.0, 0); } return S.geo(); });
export const metalMaterial = metalMat, burntMaterial = () => memo('burnt', () => new THREE.MeshLambertMaterial({ color: 0x1a1715 }));

export function buildModel(kind, b, num = 7, own = null) { // one finished car: { root, body, wheels, turret... }
  const c = carDef(kind), size = c.size || 1, o = c.spec, P = kind === 'boss' ? ['', 0x7a2114, 0x191816] : PAINTS[b.paint] || PAINTS[0], rally = kind === 'rally', root = new THREE.Group(), bodyG = new THREE.Group(), mk = (g, m, to) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; to.add(q); return q; };
  const livery = () => ({ uA: { value: new THREE.Color(P[1]) }, uB: { value: new THREE.Color(P[2]) }, uRf: { value: new THREE.Color(P[1]) } }), mkPaint = dmg => { const m = carMat(o.pan, rally ? 0xffffff : P[1], { solid: 1, ...(rally ? { livery: 1 } : {}), ...(dmg ? { dmg: 1 } : {}) }); m.userData.lv = { ...(rally ? livery() : {}), ...(dmg ? damageUniforms(o) : {}) }; return m; };
  let paint; if (own) { paint = own[kind] ||= mkPaint(true); if (rally) { const u = paint.userData.lv; u.uA.value.setHex(P[1]); u.uB.value.setHex(P[2]); u.uRf.value.setHex(P[1]); } else paint.color.setHex(P[1]); } else paint = memo(`p${kind}${b.paint}`, () => mkPaint(false));
  const discs = [];
  root.add(bodyG); mk(shell(kind, b), paint, bodyG).userData.keep = true; const ao = new THREE.Mesh(memo('ao' + kind, () => new THREE.PlaneGeometry(o.L + .8, o.W * 2 + 1).rotateX(-Math.PI / 2)), memo('aom', () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){vec2 q=max(abs(u)-vec2(.62,.42),0.)/vec2(.38,.58);gl_FragColor=vec4(.02,.018,.016,.62*pow(max(0.,1.-length(q)),1.6));}' }))); ao.position.y = .04; ao.renderOrder = 1.5; root.add(ao);
  let lampM = null, tailM = null; if (rally) { lampM = new THREE.MeshBasicMaterial({ color: 0xcfc6ae }); tailM = new THREE.MeshBasicMaterial({ color: 0x7a1508 }); const L = memo('lamps', RALLY_LAMPS); bodyG.add(new THREE.Mesh(L.head, lampM), new THREE.Mesh(L.tail, tailM)); const pm = memo('plate' + num, () => plate(num)), pl = memo('disc', () => new THREE.CircleGeometry(.215, 24)); if (b.armour < 2) for (const s of [1, -1]) { const m = new THREE.Mesh(pl, pm); m.position.set(.22, .70, .852 * s); m.rotation.x = -s * .05; if (s < 0) m.rotation.y = Math.PI; bodyG.add(m); discs.push(m); } }
  const big = b.tyres, ww = (kind === 'van' ? .26 : rally ? .25 : .22) + big * .035, wg = memo(`w${kind}${big}`, () => { const S = new Shell(); wheel(S, 0, 0, 0, o.r + big * .008, ww, rally ? 8 : o.spokes, big > 1 ? 0x2a2b2d : rally ? 0xe9e4d6 : 0xc4c7ca, rally && big < 2 ? [.1, .35, 0] : ALLOY); if (big) for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, R = o.r + big * .008; S.box(.045, .018 + big * .006, ww * .96, 0x0f0e0c, RUBBER, Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, a + Math.PI / 2); } return S.geo(); }), wheels = [];
  for (const x of o.w) for (const s of [1, -1]) { const q = new THREE.Group(), m = mk(wg, metalMat(), q); q.position.set(x, o.r, s * (rally ? .75 : o.W - .115)); root.add(q); wheels.push({ h: q, m, front: x > 0 }); }
  const T = gunModel(b.gun), [tx, ty, lift = 0] = c.roof; T.g.position.set(tx, ty + lift, 0); bodyG.add(T.g); root.scale.setScalar(size); return { root, body: bodyG, wheels, lampM, tailM, turret: T, paint, size, discs, colour: P[1], dmg: own ? paint.userData.lv : null, r: o.r, half: o.L / 2 * size, wide: o.W * size, tall: ((kind === 'boss' ? 2.4 : Math.max(...o.roof.map(p => p[1]))) + .75) * size, mount: [tx * size, (ty + lift + .38) * size] };
}
