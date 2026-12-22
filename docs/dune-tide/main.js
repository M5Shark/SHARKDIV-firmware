// Dune & Tide: game loop, lobby, battles, free drive, camera, input, sound and HUD.
import * as THREE from 'three';
import * as W from './world.js';
import { city, setEnv, makeCity, Traffic, Walkers, Coins, cityStep } from './city.js';
import { XL, XH, ZL, ZH, ROWS, PROM, QUAY, hard, street } from './layout.js';
import { Post, envFrom } from './post.js';
import { makeMountains } from './mountains.js';
import { Field, Tracks, Puffs, Gulls, makeDust, SAND, FOAM } from './fx.js';
import { Car, collide } from './car.js';
import { CARS, GUNS, EXTRAS, SUPERS, BOSS, PARTS, PAINTS, gunOf, newBuild, stats, buildModel, gunModel, extraGeo, metalMaterial } from './garage.js';
import { Rocks } from './rocks.js';
import { Air } from './air.js';
import { Arena, rival, LOOT } from './arena.js';
const { U, clamp, lerp, smooth, at, height, coast } = W, $ = i => document.getElementById(i), V = THREE.Vector3;
const touch = matchMedia('(pointer:coarse)').matches, CREW = touch ? 11 : 15;
let save = {}; try { save = JSON.parse(localStorage.getItem('dune-tide') || '{}'); } catch {}
const keep = () => { try { localStorage.setItem('dune-tide', JSON.stringify(save)); } catch {} };
save.cash ??= 0; save.coins ??= []; save.jobs ??= 0; save.tod ??= 'day'; const COINS = 48;
if (!(save.v >= 4)) { save.v = 4; save.cam = 3; save.car = 'rally'; save.cash += 500; for (const k of ['best', 'bestCity', 'ghost', 'ghostCity', 'mode', 'track']) delete save[k]; } // pocket money for a first purchase
save.garage ??= { rally: newBuild() }; save.guns ??= ['mg']; save.extras ??= ['mines']; save.wins ??= 0; save.games ??= 0; save.wrecks ??= 0; if (!save.garage[save.car]) save.car = 'rally';

await document.fonts?.load('italic 900 40px Saira').catch(() => {});
const ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.toneMapping = THREE.NoToneMapping; ren.setClearColor(0x1c3a44);
let pr = Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 5, 900);
const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 2048 : 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target, hemi);
const spot = new THREE.SpotLight(0xffe2b0, 0, 48, .42, .7, 1.1); scene.add(spot, spot.target);

W.makeGround(scene); W.makeSea(scene); W.makeScenery(scene); makeCity(scene);
const traffic = new Traffic(scene, touch ? 26 : 44), walkers = new Walkers(scene, touch ? 90 : 170), coins = new Coins(scene, save.coins), post = new Post(ren, touch ? 4 : 6, touch ? 2 : 4);
const dome = makeMountains(scene, post.fin.uniforms, touch ? .5 : 1), paved = (x, z) => z > 286 && x < 1010 && !(x > 366 && z < 300) ? W.road(x, z) > .4 : x > 345 && hard(x, z);
const reeds = new W.Reeds(scene, touch ? .6 : 1), big = ren.capabilities.maxTextureSize >= 16384 && !touch;
const tracks = new Tracks(ren, big ? 8192 : 4096), tracks2 = new Tracks(ren, touch ? 2048 : 4096, { x: 690, z: 95, h: 345, key: 'uTracks2' }), field = new Field(ren, touch ? 640 : 1024), puffs = new Puffs(scene, touch ? 700 : 1500), gulls = new Gulls(scene); makeDust(scene);

const TOD = {
  day: { dir: [-.36, .72, -.60], sun: [4.0, 3.72, 3.12], amb: [.70, .70, .76], tint: [1, 1, 1], night: 0, glint: 1, lamps: 0, sky: [.50, .72, .92], zen: [.095, .29, .68], hor: [.66, .83, .95], glow: [1.25, 1.1, .85], haze: .00062, env: .62, post: [.12, 0, .002, .006, 1.13, 1.12, 1.11] },
  sunset: { dir: [-.80, .40, -.46], sun: [6.2, 3.75, 1.75], amb: [.72, .50, .66], tint: [.72, .72, .95], night: 0, glint: 1.5, lamps: .4, sky: [1.05, .56, .40], zen: [.17, .19, .42], hor: [1.05, .50, .24], glow: [1.7, .78, .30], haze: .00085, env: .60, post: [.17, .014, .003, .014, 1.24, 1.17, 1.10] },
  night: { dir: [.44, .66, -.6], sun: [.32, .48, .88], amb: [.11, .16, .34], tint: [.9, 1, 1.1], night: 1, glint: .9, lamps: 1, sky: [.05, .085, .17], zen: [.006, .012, .036], hor: [.035, .055, .12], glow: [.20, .25, .38], haze: .0007, env: 1.1, post: [.24, .004, .007, .018, 1, 1, 1.06] }
};
let env = null; function setTod(k) {
  const t = TOD[k]; save.tod = k; keep(); U.uSun.value.set(...t.dir).normalize(); U.uSunCol.value.setRGB(...t.sun); U.uAmb.value.setRGB(...t.amb); U.uSeaTint.value.setRGB(...t.tint); U.uNight.value = t.night; U.uGlint.value = t.glint;
  const m = Math.max(...t.sun); sun.color.setRGB(...t.sun.map(v => v / m)); sun.intensity = m; const a = Math.max(...t.amb); hemi.color.setRGB(...t.amb.map(v => v / a)); hemi.groundColor.setRGB(t.amb[0] / a, t.amb[1] / a * .72, t.amb[2] / a * .42); hemi.intensity = a;
  spot.intensity = t.night * 60; W.beam.mesh.material.uniforms.o.value = k === 'day' ? 0 : k === 'night' ? 1 : .55; W.beam.lampMat.color.setHex(k === 'day' ? 0xe9dcb8 : 0xfff3c8); W.bakeSun(U.uSun.value);
  const L = t.lamps, F = post.fin.uniforms; U.uLamps.value = L; U.uSky.value.setRGB(...t.sky); city.lampM.color.setRGB(.5 + L * 3.4, .46 + L * 2.5, .38 + L * 1.3); city.bulbs.color.setScalar(.6 + L * 2.4); city.bulbs2.color.setScalar(.75 + L * 2.6); city.signMat.emissiveIntensity = city.gantrySign.emissiveIntensity = .03 + L * .95; F.glow.value = t.post[0]; F.lift.value.setRGB(...t.post.slice(1, 4)); F.gain.value.setRGB(...t.post.slice(4));
  F.zen.value.setRGB(...t.zen); F.hor.value.setRGB(...t.hor); F.sunC.value.setRGB(...t.glow); F.sunD.value.copy(U.uSun.value); F.nite.value = t.night; const old = env; env = envFrom(ren, F); setEnv(env, t.env); old?.dispose();
}

// ---------- cars ----------
const cars = Array.from({ length: CREW + 1 }, () => new Car(scene)); let me = cars[0]; const blob = [], boss = new Car(scene); boss.equip('boss', { ...newBuild(), engine: 3, armour: 0, tyres: 2, gun: 'minigun', extra: 'rockets' }); Object.assign(boss, { name: BOSS.name, boss: true, alive: false }); boss.g.visible = false; const all = () => boss.g.visible ? [...cars, boss] : cars; me.name = 'You'; W.binAll();
{ const g = new THREE.PlaneGeometry(9, 6).rotateX(-Math.PI / 2).translate(5.6, 0, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { n: U.uNight }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float n;void main(){float w=abs(u.y-.5)/(.12+u.x*.38);gl_FragColor=vec4(1.,.78,.42,1.)*n*.42*smoothstep(1.,.1,w)*smoothstep(1.,.1,u.x)*smoothstep(0.,.1,u.x);}' }); for (const c of cars) { const b = new THREE.Mesh(g, m); b.position.y = .35; b.renderOrder = 2; c.g.add(b); blob.push(b); } }
// ---------- sound (all real recordings, see sfx/CREDITS.md) ----------
const snd = { ctx: null, b: {}, loops: {} };
async function audio() {
  if (snd.ctx) { snd.ctx.resume(); return; } const C = snd.ctx = new (window.AudioContext || webkitAudioContext)(); snd.out = C.createGain(); snd.out.gain.value = save.mute ? 0 : .8; const lim = C.createDynamicsCompressor(); snd.out.connect(lim).connect(C.destination);
  await Promise.all('engine gravel skid smash crack hit splash count crowd horn waves gulls traffic squeal beep coins till glass gun rocket boom shotgun cannon ping siren wrench flame zap truck clang whoosh plane slide thud stone scrape'.split(' ').map(async n => { try { snd.b[n] = await C.decodeAudioData(await (await fetch(`sfx/${n}.mp3`)).arrayBuffer()); } catch {} }));
  const loop = (k, n, f) => { if (!snd.b[n]) return; const s = C.createBufferSource(), g = C.createGain(), q = C.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; s.buffer = snd.b[n]; s.loop = true; g.gain.value = 0; s.connect(q).connect(g).connect(snd.out); s.start(0, Math.random()); snd.loops[k] = { s, g: g.gain, r: s.playbackRate, q: q.frequency }; };
  loop('eng', 'engine', 2600); loop('eng2', 'engine', 900); loop('riv', 'engine', 1500); loop('gravel', 'gravel', 5000); loop('waves', 'waves', 9000); loop('gulls', 'gulls', 9000); loop('traffic', 'traffic', 6000);
}
function play(n, vol = 1, rate = 1) { if (!snd.b[n] || snd.ctx.state !== 'running') return; const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = snd.b[n]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(snd.out); s.start(); return s; }
const mute = v => { save.mute = v; keep(); if (snd.ctx) snd.out.gain.setTargetAtTime(v ? 0 : .8, snd.ctx.currentTime, .05); };
let rpm = 0;
function mixSound(dt) {
  const L = snd.loops, now = snd.ctx?.currentTime; if (!L.eng) return; const set = (k, g, r) => { L[k].g.setTargetAtTime(g, now, .06); if (r) L[k].r.setTargetAtTime(r, now, .04); };
  const live = me.alive !== false && LIVE.has(G.st), a = Math.abs(me.vf), gears = [0, 8, 14.5, 21, 27.5, 48]; let i = 1; while (a > gears[i] && i < 5) i++; const f = .26 + .72 * (me.rev || 0), want = clamp(f + (me.in.gas && a < 2 ? .35 : 0) + (me.spinup || 0) * .35 + me.slip * .2 - (me.shiftT > 0 ? .22 : 0), .2, 1.2); rpm += (want - rpm) * Math.min(1, dt * (me.shiftT > 0 ? 22 : 10)); const q = live ? 1 : 0;
  set('eng', q * (.20 + .26 * me.in.gas), .7 + rpm * 1.55); set('eng2', q * .38, .36 + rpm * .8); L.eng.q.setTargetAtTime(900 + rpm * 2600 + (me.boosting ? 2500 : 0), now, .05);
  let nd = 1e9, nr = null; for (const c of all()) if (c !== me && c.g.visible && c.alive) { const d = Math.hypot(c.x - cx, c.z - cz); if (d < nd) { nd = d; nr = c; } } set('riv', nr && G.st !== 'pause' && G.st !== 'menu' ? .34 * smooth(48, 4, nd) : 0, nr ? .75 + nr.speed / 26 : 1);
  const town = smooth(330, 400, cx) * smooth(1060, 1000, cx) * smooth(-150, -90, cz) * smooth(420, 300, cz); set('traffic', (G.free || G.st === 'menu' ? .34 : 0) * town * (U.uNight.value ? .6 : 1)); set('gravel', live && me.ground && me.depth < .1 ? (paved(me.x, me.z) ? .10 : .42) * smooth(1, 24, me.speed) * (1 + me.slip) : 0, .7 + me.speed / 60); const sh = Math.max(0, cz - coast(cx)); set('waves', .06 + .5 * smooth(120, 5, sh)); set('gulls', .22 * smooth(90, 5, sh) * (1 - U.uNight.value));
}

// ---------- game state ----------
const LIVE = new Set(['count', 'battle', 'free']);
const G = window.__game = { rk: 0, st: 'menu', t: 0, time: 0, drift: 0, cars, W, field, tracks, free: false }; let cx = 0, cz = 0, shake = 0, T = 0, msgT = 0;
const say = (h, s = '', t = 1.6) => { $('say').innerHTML = `${h}<small>${s}</small>`; $('say').style.opacity = 1; msgT = t; };
const body = document.body;
const arena = new Arena({ scene, puffs, boss, field, play, say, cam: () => cam, toRoad: c => toRoad(c), shake: v => shake = Math.max(shake, Math.min(1.4, v)) }); let rivals = [];
const rocks = arena.rocks = new Rocks({ scene, puffs, noise: (...a) => arena.noise(...a), cam: () => cam, shake: v => shake = Math.max(shake, Math.min(1, v)), say, hurt: (c, n) => { if (G.st === 'battle') arena.hurt(c, n, null, 'rocks'); } }), air = new Air(scene, touch ? 350 : 900);
W.setRoute('city'); for (const b of city.barriers) b.m.visible = false;
const myBuild = () => save.garage[save.car];
function resetWorld() { rocks.clear(); tracks.reset(); tracks2.reset(); field.clear(); W.resetProps(); reeds.reset(); for (const b of city.barriers) b.m.visible = false; }
const STAGE = [560, -86, .06]; // the lobby is on the promenade, everyone parks behind you
function menu() {
  G.st = 'menu'; G.free = false; job = null; me.name = 'You'; body.className = 'menu' + (touch ? ' touch' : ''); resetWorld(); arena.clear(); arena.cars = []; marks(); const level = Math.min(2.6, save.wins * .22 + (Object.keys(save.garage).length - 1) * .3 + myBuild().engine * .2), taken = new Set(['You']); rivals = Array.from({ length: CREW }, (_, i) => rival(i, level, taken));
  look = null; fit(); me.put(...STAGE); rivals.forEach((q, i) => { const c = cars[i + 1]; c.name = q.name; c.equip(q.kind, q.b, q.num); c.g.visible = true; const row = Math.floor(i / 3), col = i % 3; c.put(STAGE[0] - 10.5 - row * 7.2, STAGE[1] - 5.2 + col * 5.2, STAGE[2] + (col - 1) * -.16); c.alive = true; }); for (const c of cars) { arena.fresh(c); c.g.visible = true; } snap = true; turn = 0; paintMenu(); cx = me.x; cz = me.z;
}
function fit() { const k = look?.kind || save.car, b = { ...(save.garage[k] || newBuild()), ...(look?.gun ? { gun: look.gun } : {}), ...(look?.extra ? { extra: look.extra } : {}) }; me.equip(k, b, 7); me.sync(); }
function start(free) {
  look = null; fit(); me.alive = true; job = null; $('paid').classList.remove('go2'); $('say').style.opacity = 0; resetWorld(); Object.assign(G, { t: 0, time: 0, drift: 0, free: !!free, beeps: 0, endT: 0, over: false, eye: null, mute: 0, bounty: 0, slow: 0 }); body.className = 'play ' + (free ? 'free' : 'battle') + (touch ? ' touch' : ''); for (const i of ['cash', 'coinN', 'jobbox']) $(i).hidden = !free; snap = true;
  if (free) { G.st = 'free'; for (const c of cars) c.g.visible = c === me; arena.clear(); me.put(380, -19, 0); arena.fresh(me); me.boost = 1; G.streak = 0; offer(); say('Free drive', 'Deliver parcels for cash. Weapons are locked here.', 3); }
  else { G.st = 'count'; for (const c of cars) c.g.visible = true; arena.begin(cars, me, 1); play('count', .7); }
  cx = me.x; cz = me.z;
}
const PRIZE = [0, 1200, 800, 600, 450, 350, 280, 230, 190, 160, 140, 120, 110, 100, 90, 80, 70];
function finish() { // called once: you won, or your car is gone
  if (G.over) return; G.over = true; G.endT = 0; const won = me.alive, place = won ? 1 : me.place; me.place = place; arena.over = won; G.paid = [PRIZE[place] || 60, me.kills * 150, Math.round(me.dealt * .6), G.bounty || 0]; save.cash += G.paid.reduce((a, b) => a + b); if (won) { G.slow = 1.5; play('whoosh', .5); } save.games++; save.wrecks += me.kills; if (won) save.wins++; keep();
  if (won) { say('Last car standing', '', 3); play('horn', .5); play('crowd', .7); for (let i = 0; i < 110; i++) puffs.add(me.x + (Math.random() - .5) * 9, me.y + 5 + Math.random() * 4, me.z + (Math.random() - .5) * 9, (Math.random() - .5) * 8, 3 + Math.random() * 4, (Math.random() - .5) * 8, .13, 0, 4, [[.8, .1, .03], [1, .8, .3], [.1, .45, .45], [1, 1, .9]][i % 4], 1, 3); } else say('Wrecked', me.last && arena.t - me.lastT < 7 ? `${me.last.name} got you` : arena.outside(me) ? 'The zone got you' : '', 2.6);
}
const th = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), usd = n => '$' + Math.round(n).toLocaleString('en');
function results() { const [a, b, c, d] = G.paid; $('board').innerHTML = `<h2>${me.place === 1 ? 'You won the battle' : `${th(me.place)} of ${cars.length}`}</h2><table><tr><td>Finishing ${th(me.place)}</td><td>${usd(a)}</td></tr><tr><td>${me.kills} ${me.kills === 1 ? 'car' : 'cars'} wrecked</td><td>${usd(b)}</td></tr><tr><td>${Math.round(me.dealt)} damage dealt</td><td>${usd(c)}</td></tr>${d ? `<tr><td>${BOSS.name} wrecked</td><td>${usd(d)}</td></tr>` : ''}<tr class="me"><td>Earned</td><td>${usd(a + b + c + d)}</td></tr></table><p>You have ${usd(save.cash)} to spend in the garage.</p>`; body.classList.add('over'); $('home').textContent = 'Back to the garage'; $('again').textContent = 'Next battle'; $('home').focus(); }
function pause(v) { if (v && LIVE.has(G.st) && !G.over) { G.was = G.st; G.st = 'pause'; $('board').innerHTML = '<h2>Paused</h2>'; body.classList.add('over', 'paused'); $('again').textContent = 'Restart'; $('home').textContent = 'Leave to the garage'; } else if (!v && G.st === 'pause') { G.st = G.was; body.classList.remove('over', 'paused'); } }
// nearest piece of road or street, facing the way the car already points
function toRoad(c) {
  let b = null; const cand = (x, z, a) => { const d = Math.hypot(x - c.x, z - c.z); if (!b || d < b[0]) b = [d, x, z, a]; }, side = (a, h) => Math.cos(a - h) >= 0 ? h : h + Math.PI;
  const D = W.ROUTES.desert.r; for (let i = 0; i < D.length; i += 3) cand(D[i].x, D[i].z, side(c.a, Math.atan2(D[i].tz, D[i].tx)));
  for (let i = 0; i < 10; i++) { const h = side(c.a, Math.PI / 2), z = clamp(c.z, -84, 290); cand(XL[i] - Math.sin(h) * XH[i] * .5, z, h); } for (let j = 0; j < 7; j++) { const h = side(c.a, 0), x = clamp(c.x, j === 1 ? 336 : 372, 1000); cand(x, ZL[j] + Math.cos(h) * ZH[j] * .5, h); }
  for (let i = 0; i < W.pass.length; i += 3) { const p = W.pass[i]; cand(p.x, p.z, side(c.a, Math.atan2(p.tz, p.tx))); }
  c.put(b[1], b[2], b[3]); field.clear();
}
function respawn(c) { if (c.alive === false) return; if (!G.free && c === me) { if (arena.t - (G.resT ?? -99) < 8) return say('', 'Recovery is still loading', 1); G.resT = arena.t; } toRoad(c); }

// ---------- input ----------
const key = {}, code = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'h', ShiftLeft: 'b', ShiftRight: 'b', KeyF: 'f', KeyJ: 'f', KeyE: 'x', KeyK: 'x', KeyQ: 'x' };
addEventListener('keydown', e => { const k = code[e.code], ui = body.classList.contains('menu') || body.classList.contains('over'); if (k && !ui) { key[k] = 1; e.preventDefault(); } if (e.repeat) return; if (ui) { if (e.code === 'Escape' && G.st === 'pause') pause(false); return; } if (e.code === 'KeyR' && LIVE.has(G.st)) respawn(me); if (e.code === 'KeyC') setView((save.cam + 1) % 4); if (e.code === 'KeyM') mute(!save.mute); if (e.code === 'KeyH') body.classList.toggle('clean'); if (e.code === 'Escape' || e.code === 'KeyP') pause(G.st !== 'pause'); });
addEventListener('keyup', e => { const k = code[e.code]; if (k) key[k] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; pause(true); });
for (const [n, v] of [['pointerdown', 1], ['pointerup', 0], ['pointercancel', 0]]) addEventListener(n, e => { if (touch || e.pointerType !== 'mouse') return; if (v && (e.target.closest?.('button') || !body.classList.contains('play') || body.classList.contains('over'))) return; if (e.button === 0) key.m = v; if (e.button === 2) key.n = v; }); $('c').addEventListener('contextmenu', e => e.preventDefault());
let ts = 0; const stick = $('stick'); { let id = null, x0 = 0; const mv = e => { if (e.pointerId !== id) return; ts = clamp((e.clientX - x0) / 46, -1, 1); stick.firstElementChild.style.transform = `translateX(${ts * 38}px)`; }; $('pad').addEventListener('pointerdown', e => { id = e.pointerId; x0 = e.clientX; stick.style.left = e.clientX - 60 + 'px'; stick.style.top = e.clientY - 34 + 'px'; $('pad').setPointerCapture(id); mv(e); }); $('pad').addEventListener('pointermove', mv); for (const n of ['pointerup', 'pointercancel']) $('pad').addEventListener(n, () => { id = null; ts = 0; stick.firstElementChild.style.transform = ''; }); for (const [i, k] of [['tb', 'b'], ['th', 'h'], ['td', 'd'], ['tx', 'x']]) { const b = $(i); b.addEventListener('pointerdown', e => { key[k] = 1; b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => key[k] = 0); } }
let padBtn = {};
function control() {
  const I = me.in, p = [...(navigator.getGamepads?.() || [])].find(Boolean); I.steer = (key.r ? 1 : 0) - (key.l ? 1 : 0) || ts; I.gas = key.u || touch && !key.d ? 1 : 0; I.brake = key.d ? 1 : 0; I.hb = !!key.h; I.boost = !!key.b; me.trig = !!(key.f || key.m) || touch && me.locked; me.trig2 = !!(key.x || key.n);
  if (p) { const x = p.axes[0]; if (Math.abs(x) > .14) I.steer = clamp(x * 1.1, -1, 1); I.gas = Math.max(I.gas, p.buttons[7]?.value || 0); I.brake = Math.max(I.brake, p.buttons[6]?.value || 0); I.hb ||= p.buttons[0]?.pressed; I.boost ||= p.buttons[2]?.pressed; me.trig ||= !!p.buttons[5]?.pressed; me.trig2 ||= !!p.buttons[4]?.pressed; const b = p.buttons[3]?.pressed; if (b && !padBtn.y) respawn(me); padBtn.y = b; }
}

// ---------- effects per car ----------
function effects(c, dt) {
  const DUST = c.y > 66 ? SNOW : SAND;
  const s = c.speed, slip = Math.max(c.slip, (c.skid || 0) * .95), k = Math.min(2, dt * 60), near = Math.hypot(c.x - cx, c.z - cz) < 60, wet = smooth(.55, .15, height(c.x, c.z)), inSea = c.depth > .04, R = Math.random;
  [[1.32, .76], [1.32, -.76], [-1.3, .76], [-1.3, -.76]].forEach(([u, v], i) => {
    const x = c.x + c.cx * u - c.cz * v, z = c.z + c.cz * u + c.cx * v, p = c.wp[i]; if (c.air > .06 || !p || Math.hypot(p[0] - x, p[1] - z) > 4) { c.wp[i] = [x, z, x, z, null]; return; }
    const pav = paved(x, z), T2 = x > 345 ? tracks2 : tracks, skid = pav ? slip > .20 || c.in.hb && s > 5 || c.boosting && s < 22 : true;
    if (Math.hypot(x - p[0], z - p[1]) > .28) { p[4] = c.depth < .3 && skid ? T2.add(p[0], p[1], x, z, pav ? .24 : .3, clamp((pav ? .3 : .5) + .25 * (1 - c.rd) + slip * .5, 0, 1), p[4]) : null; p[0] = x; p[1] = z; }
    if (i > 1 && near) {
      const dust = inSea ? 0 : pav ? Math.min(1, s / 12) * (Math.max(0, slip - .13) * 1.0 + (c.in.gas && s < 7 ? .10 : 0)) * k : (1 - wet * .92) * Math.min(1, s / 13) * (.25 + (1 - c.rd) * .12 + slip * .95 + (c.in.gas && s < 9 ? .22 : 0) + (c.boosting ? .2 : 0)) * k, foam = inSea ? Math.min(1, s / 12) * .15 * k : 0; if (s > 1.2 && dust + foam > .004) field.emit(p[2], p[3], x, z, c.vx * .30 - c.cz * v * 1.2, c.vz * .30 + c.cx * v * 1.2, dust, foam);
      p[2] = x; p[3] = z; const y = c.y + .15;
      if (inSea && s > 4) for (let n = 0; n < 2; n++) if (R() < s / 22 * k) puffs.add(x, W.lakeAt(x, z) + .15, z, c.vx * .35 - c.cz * v * (3 + R() * 4), 2 + R() * s * .16, c.vz * .35 + c.cx * v * (3 + R() * 4), .05 + R() * .11, .05, .8, FOAM, .95, 13);
      if (inSea && s > 7 && R() < .5 * k) puffs.add(x, W.lakeAt(x, z) + .3, z, c.vx * .3 - c.cz * v * 2, 1.4, c.vz * .3 + c.cx * v * 2, .35, 1.8, .6, FOAM, .34);
      if (!inSea && s > 5 && R() < (pav ? slip * 1.5 : .16 + slip * 1.1) * k * (1 - wet * .8)) puffs.add(x, y, z, c.vx * .22 + (R() - .5) * 2, .8 + R() * (1 + slip * 2.5), c.vz * .22 + (R() - .5) * 2, .3 + R() * .3, 1.7 + slip * 2.4, .8 + R() * (.5 + slip), pav ? SMOKE : DUST, .30 + slip * .32);
      if (!inSea && !pav && slip > .25 && R() < slip * 1.6 * k) puffs.add(x, y, z, c.vx * .5 + (R() - .5) * 5, 2 + R() * 3.4, c.vz * .5 + (R() - .5) * 5, .035 + R() * .05, 0, .8, c.y > 66 ? DUST : [.7, .45, .18], .95, 14);
      if (c.boosting) puffs.add(c.x - c.cx * 2.3 - c.cz * .5, c.y + .38, c.z - c.cz * 2.3 + c.cx * .5, c.vx * .75, .3, c.vz * .75, .17, .5, .16, [3.4, 1.5, .4], .9);
    }
  });
  if (inSea && !c.sea && s > 9 && near) { play('splash', c === me ? .55 : .2, .95 + R() * .2); for (let n = 0; n < 26; n++) puffs.add(c.x + c.cx * 1.8, W.lakeAt(c.x, c.z) + .2, c.z + c.cz * 1.8, c.vx * .5 + (R() - .5) * 9, 2 + R() * 5, c.vz * .5 + (R() - .5) * 9, .07 + R() * .13, .1, 1, FOAM, .95, 13); } c.sea = inSea || c.sea && height(c.x, c.z) < .35;
  const e = c.ev; if (e.land && near) { for (let n = 0; n < 18; n++) { const a = R() * 6.28; puffs.add(c.x + Math.cos(a), c.y + .2, c.z + Math.sin(a), Math.cos(a) * 5 + c.vx * .3, 1 + R(), Math.sin(a) * 5 + c.vz * .3, .5, 2.6, .8 + R() * .4, DUST, .4 * e.land); } if (c === me) { shake = Math.max(shake, e.land * .5); play('hit', .3 * e.land, .6); if (G.free && e.airtime > .6) { pay(Math.round(e.airtime * 40), 'Stunt jump'); say(`${e.airtime.toFixed(1)} s air`, '', 1); } } }
  if (e.shift && c === me && c.in.gas) { play('hit', .05, 2.1); if (c.boosting || c.gear > 2) for (let n = 0; n < 5; n++) puffs.add(c.x - c.cx * 2.3 - c.cz * .5, c.y + .36, c.z - c.cz * 2.3 + c.cx * .5, c.vx * .85 - c.cx * 2, .3, c.vz * .85 - c.cz * 2, .09 + R() * .07, .5, .12, [3.2, 1.3, .35], .9); }
  if (e.crash && c === me && e.crash > .35 && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(Math.round(30 * e.crash));
  if (e.crash && near) { play('hit', .7 * e.crash * (c === me ? 1 : .4), .85 + R() * .3); if (c === me) shake = Math.max(shake, e.crash * .8); for (let n = 0; n < 10; n++) puffs.add(c.x + c.cx, c.y + .5, c.z + c.cz, (R() - .5) * 7, 2 + R() * 2, (R() - .5) * 7, .3, 1.6, .7, DUST, .45); }
  if (e.smash && near) for (const d of e.smash) { play(d.kind === 'wood' || d.kind === 'flag' ? 'crack' : d.kind === 'tyre' || d.kind === 'cone' ? 'hit' : 'smash', c === me ? .55 : .2, .9 + R() * .3); if (c === me) shake = Math.max(shake, .18); } c.ev = {};
}
const SNOW = [.92, .95, 1];
const SMOKE = [.82, .78, .73], dq = new THREE.Quaternion(), ax = new V();
function propsStep(dt) {
  for (const d of W.debris) { if (d.t > 0) d.t -= dt; if (!d.live) continue; const p = d.m.position; d.v.y -= 17 * dt; p.addScaledVector(d.v, dt); const w = d.w.length(); if (w > .01) d.m.quaternion.premultiply(dq.setFromAxisAngle(ax.copy(d.w).divideScalar(w), w * dt)); const h = height(p.x, p.z), g = (h < 0 ? -.05 : h) + Math.min(d.rest, .32); d.m.updateMatrix(); if (p.y < g) { p.y = g; d.v.y = Math.abs(d.v.y) > 1.6 ? -d.v.y * .38 : 0; const f = Math.exp(-dt * (d.kind === 'tyre' ? 1.6 : 4)); d.v.x *= f; d.v.z *= f; d.w.multiplyScalar(Math.exp(-dt * 4)); if (d.v.lengthSq() < .05 && w < .4) d.live = false; d.m.updateMatrix(); } }
}
const mm = new THREE.Matrix4(), mq = new THREE.Quaternion(), Y = new V(0, 1, 0), mp = new V(), ms = new V(); let cheer = 0;
function crowd(dt) { W.people.mesh.visible = !!G.free; if (!G.free) return; let c0 = false; W.people.forEach((p, i) => { let hop = 0; for (const c of cars) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (d < 26) hop = 1; if (d < 24 && c === me && c.speed > 14) c0 = true; if (d < 5.5) { p.x += dx / d * dt * 11; p.z += dz / d * dt * 11; } } p.x += (p.x0 - p.x) * dt * .7; p.z += (p.z0 - p.z) * dt * .7; mm.compose(mp.set(p.x, height(p.x, p.z) + (hop ? Math.abs(Math.sin(T * 7 + p.ph)) * .32 : 0), p.z), mq.setFromAxisAngle(Y, p.a + Math.PI), ms.setScalar(p.s * 1.1)); W.people.mesh.setMatrixAt(i, mm); }); W.people.mesh.instanceMatrix.needsUpdate = true; cheer -= dt; if (c0 && cheer < 0 && G.free) { play('crowd', .35); cheer = 9; } }

// ---------- the open city: traffic, delivery jobs, cash ----------
let job = null; const mark = (() => {
  const g = new THREE.Group(), u = { c: { value: new THREE.Color() }, t: U.uT }, M = (f, s = THREE.DoubleSide) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: s, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform vec3 c;uniform float t;void main(){${f}}` });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 9, 40, 1, true).translate(0, 4.5, 0), M('float a=pow(1.-v.y,2.2)*(.55+.45*sin(v.y*26.-t*5.));gl_FragColor=vec4(c*a*1.3,1.);')), ring = new THREE.Mesh(new THREE.RingGeometry(3.9, 4.8, 44).rotateX(-Math.PI / 2).translate(0, .16, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9, depthWrite: false })), s = new THREE.Shape(); s.moveTo(1.5, 0); s.lineTo(-.7, .95); s.lineTo(-.25, 0); s.lineTo(-.7, -.95);
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, transparent: true })); tube.renderOrder = 5; ring.renderOrder = 2; arrow.renderOrder = 9; g.add(tube, ring); g.visible = arrow.visible = false; scene.add(g, arrow); return { g, u, ring, arrow };
})();
const goal = () => job ? job.on ? job.b : job.a : null;
function marks() { const p = goal(), on = !!p && G.free && G.st !== 'menu'; mark.g.visible = mark.arrow.visible = on; if (!on) return; mark.u.c.value.set(job.on ? 0x1fc9bb : 0xff5a2c); mark.ring.material.color.set(job.on ? 0x5ff0e2 : 0xff8a4c); mark.arrow.material.color.copy(mark.ring.material.color); mark.g.position.set(p[1], height(p[1], p[2]), p[2]); const a = Math.atan2(p[2] - me.z, p[1] - me.x), d = Math.hypot(p[1] - me.x, p[2] - me.z); mark.arrow.visible = d > 16; mark.arrow.scale.setScalar(back ? .42 : 1); mark.arrow.position.set(me.x + (back ? Math.cos(ca) * 2 : Math.cos(a) * 4.6), me.y + (back ? 2.35 : 1.6), me.z + (back ? Math.sin(ca) * 2 : Math.sin(a) * 4.6)); mark.arrow.quaternion.setFromAxisAngle(Y, -a); if (back) mark.arrow.quaternion.premultiply(dq.setFromAxisAngle(ax.set(-Math.sin(ca), 0, Math.cos(ca)), .85)); }
function pay(n, why) { save.cash += n; keep(); const e = $('paid'); e.textContent = `${why} +$${n}`; e.classList.remove('go2'); void e.offsetWidth; e.classList.add('go2'); }
const passI = p => { let b = 0, bd = 1e9; W.pass.forEach((q, i) => { const d = (q.x - p[1]) ** 2 + (q.z - p[2]) ** 2; if (d < bd) { bd = d; b = i; } }); return b * 1.5; };
function trip(a, b) { const l = (p, x, z) => Math.abs(p[1] - x) + Math.abs(p[2] - z), A = a[2] > 300, B = b[2] > 300, N = W.pass.length * 1.5; if (!A && !B) return l(a, b[1], b[2]); if (A && B) return Math.abs(passI(a) - passI(b)) + 40; const m = passI(A ? a : b), o = A ? b : a; return Math.min(m + l(o, 640, 293), N - m + l(o, -118, 140)); }
function offer() { const P = city.places, far = (p, lo, hi) => { const d = Math.hypot(p[1] - me.x, p[2] - me.z); return d > lo && d < hi; }, near = P.filter(p => far(p, 45, 260) && p !== job?.b), pick = a => a[Math.floor(Math.random() * a.length)], a = pick(near.length ? near : P), b = pick(P.filter(p => Math.hypot(p[1] - a[1], p[2] - a[2]) > 170)); job = { a, b, on: false, t: 0 }; }
function freeStep(dt) {
  if (!job) return offer(); const p = goal(), d = Math.hypot(p[1] - me.x, p[2] - me.z); if (job.on) { job.t -= dt; if (job.t <= 0) { G.streak = 0; say('Too late', 'The customer gave up. New job on the map.', 2.6); play('beep', .5, .7); offer(); return; } }
  if (d > 6.2 || Math.abs(me.y - height(p[1], p[2])) > 3) return;
  if (!job.on) { const L = trip(p, job.b); job.on = true; job.L = L; job.t = job.T = Math.round(14 + L / 15.5); say('Parcel on board', `Take it to ${job.b[0]} in ${job.t} seconds`, 2.6); play('till', .45, 1.25); }
  else { G.streak = (G.streak || 0) + 1; save.jobs++; const n = Math.round((40 + job.L * .35 + job.t * 5) * (1 + Math.min(5, G.streak - 1) * .2)); pay(n, G.streak > 1 ? `Delivery, ${G.streak} in a row` : 'Delivery'); say('Delivered', `$${n}, with ${Math.ceil(job.t)} s to spare`, 2.4); play('till', .8); me.boost = 1; for (let i = 0; i < 46; i++) puffs.add(me.x, me.y + 2, me.z, (Math.random() - .5) * 12, 4 + Math.random() * 5, (Math.random() - .5) * 12, .13, 0, 2.6, [[.8, .1, .03], [1, .8, .3], [.1, .45, .45], [1, 1, .9]][i % 4], 1, 7); offer(); }
}
function hitTraffic(c) {
  for (const o of traffic.L) {
    const dx = o.x - c.x, dz = o.z - c.z; if (dx * dx + dz * dz > (o.len + 4) ** 2 || c.y > o.y + (o.type === 3 ? 2.6 : 1.3)) continue; let hit = 0; const n = o.type === 3 ? 5 : 2;
    for (const i of [1.1, -1.1]) for (let k = 0; k < n; k++) { const j = lerp(-o.len + 1, o.len - 1, k / (n - 1)), ex = o.x + o.cx * j - c.x - c.cx * i, ez = o.z + o.cz * j - c.z - c.cz * i, d = Math.hypot(ex, ez) || .01, R = o.type === 3 ? 2 : 1.85; if (d > R) continue; const nx = ex / d, nz = ez / d; c.x -= nx * (R - d); c.z -= nz * (R - d); const rv = (o.vx - c.vx) * nx + (o.vz - c.vz) * nz; if (rv < 0) { const m = o.type === 3 ? .25 : .5; c.vx += nx * rv * 1.25 * (1 - m); c.vz += nz * rv * 1.25 * (1 - m); if (-rv > 3.5) { o.vx -= nx * rv * 1.25 * m; o.vz -= nz * rv * 1.25 * m; o.w += (nx * o.cz - nz * o.cx) * rv * .10 * Math.sign(j) * m * 2; if (!o.dead) { o.dead = true; o.free = 1.5; } } else if (!o.dead) o.v = 0; hit = Math.max(hit, -rv); } }
    if (hit > 3.5) { const q = Math.min(1, hit / 16); c.ev.crash = Math.max(c.ev.crash || 0, q); if (hit > 9 && (G.gl || 0) < T) { play('glass', .5 * q, .9 + Math.random() * .2); G.gl = T + .6; } }
  }
}

// ---------- one simulation step ----------
function sim(dt) {
  T += dt; const st = G.st, war = st === 'battle' || st === 'count', act = st === 'menu' ? [] : G.free ? [me] : all().filter(c => c.g.visible && c.root.visible);
  if (st === 'count') { G.t += dt; const n = 3 - Math.floor(G.t); if (n !== G.beeps && n > 0) { G.beeps = n; say(n, `Dropped near ${arena.where}. ${cars.length} cars, one winner.`, .95); } if (G.t >= 3) { G.st = 'battle'; say('Fight', touch ? 'Your gun fires by itself' : 'Hold F or the left mouse button to fire', save.games < 3 ? 2.6 : .9); } }
  for (const c of act) { if (c.alive === false) { c.in.gas = c.in.brake = c.in.steer = 0; continue; } if (c === me && G.bot) G.bot(c, dt); else if (c === me && !G.auto) control(); else arena.drive(c, dt); if (st === 'count') { c.in.gas = 0; c.in.brake = 1; c.in.steer = 0; c.trig = c.trig2 = false; c.vx = c.vz = 0; } }
  if (st !== 'count') { const n = Math.max(1, Math.ceil(dt * 120 - .01)), near = act.filter(c => c === me || Math.hypot(c.x - cx, c.z - cz) < 110); for (const c of act) if (!near.includes(c)) { const m = Math.ceil(dt * 50); for (let i = 0; i < m; i++) c.step(dt / m); } for (let s = 0; s < n; s++) { for (const c of near) c.step(dt / n); if (!s || near.length > 1) pairs(s ? near : act); if (G.free) hitTraffic(me); } }
  if (st === 'free') traffic.update(dt, act, me.x, me.z, c => { const d = Math.hypot(c.x - me.x, c.z - me.z); if (d < 60) play('beep', .32 * (1 - d / 60), .85 + (c.col % 7) * .05); });
  walkers.m.visible = st === 'free'; if (cx > 300) { if (st === 'free') walkers.update(dt, act, T, cx, cz); cityStep(T, dt, puffs, cx, cz, FOAM); } if (st === 'free') freeStep(dt);
  if (cx < 320 && cz < 290 && Math.random() < dt * 5) { const x = cx + (Math.random() - .5) * 90, z = cz + (Math.random() - .5) * 60; if (height(x, z) > .8) field.emit(x, z, x + 5, z + 2.4, 9, 4, .22, 0); }
  if (war) { G.time += dt; if (st === 'battle') arena.step(dt); if (!G.over && (!me.alive || st === 'battle' && arena.left() === 1)) finish(); }
  for (const c of act) if (c.depth > 2.3 && c.alive !== false) { if (c === me) { say('Too deep', 'Back to the road', 1.5); play('splash', .5, .8); } if (war) arena.hurt(c, 12, null, 'sea'); if (c.alive !== false) toRoad(c); }
  if (LIVE.has(st) && me.alive !== false) { // drifting fills the boost tank
    if (me.slip > .26 && me.speed > 8) { G.drift += me.speed * me.slip * dt * 9; G.dt = .7; me.boost = Math.min(1, me.boost + me.slip * dt * .30); if ((G.sk = (G.sk || 0) - dt) < 0 && me.depth < .1) { play(paved(me.x, me.z) ? 'squeal' : 'skid', .16 + me.slip * .25, .85 + Math.random() * .2); G.sk = .75; } } else if (G.drift && (G.dt = (G.dt || 0) - dt) < 0) { if (G.free && G.drift > 300) pay(Math.round(G.drift / 25), 'Drift'); G.drift = 0; }
    if (G.free) me.boost = Math.min(1, me.boost + dt * .03);
  }
  if (G.over) { G.endT += dt; if (G.endT > 3.4 && !body.classList.contains('over')) results(); }
  for (const c of act) { if (G.free) arena.mark(c); effects(c, dt); } if (G.free || st === 'menu') arena.scrap.step(dt); reeds.update(act, dt); gulls.update(dt, act); propsStep(dt); crowd(dt); if (st !== 'menu') rocks.step(dt, act, seen(), st === 'battle' || G.free); puffs.update(dt);
}
function pairs(L) { for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], v = collide(a, b); if (v > .35 && v < 4 && (a === me || b === me) && me.speed > 7 && (G.sc || 0) < T) { G.sc = T + .45; play('scrape', .22, .85 + Math.random() * .3); for (let n = 0; n < 12; n++) puffs.add((a.x + b.x) / 2, a.y + .6, (a.z + b.z) / 2, me.vx * .6 + (Math.random() - .5) * 7, 1 + Math.random() * 3, me.vz * .6 + (Math.random() - .5) * 7, .035, 0, .4, [3.4, 2.1, .8], 1, 12); } if (v > 2.5) { a.ev.crash = b.ev.crash = Math.min(1, v / 14); if ((a.ramT ?? -9) + .35 < T || (b.ramT ?? -9) + .35 < T) { a.ramT = b.ramT = T; if (a.alive && b.alive) arena.ram(a, b, v); } } } }
// what the player feels
let pain = 0, painA = 0, tick2 = 0; arena.hitMe = (n, by) => { pain = Math.min(1, pain + .12 + n * .022); if (by) painA = Math.atan2(by.z - me.z, by.x - me.x); shake = Math.max(shake, Math.min(.5, n * .02)); }; arena.hitThem = () => { tick2 = .14; }; arena.killed = c => { if (c.boss) { G.bounty = 700; say(`${c.name} is down`, '$700 bounty. It dropped a super weapon', 2.6); } else say('', `You wrecked ${c.name}`, 1.6); play('till', .5, 1.2); };
const seen = () => me.alive !== false ? me : me.last?.alive ? me.last : (G.spec?.alive ? G.spec : G.spec = cars.find(c => c.alive) || me);

// ---------- camera ----------
const VIEWS = [[54, 1], [44, .74], [60, 1.42], [54, 1]], NAMES = ['From above', 'Close', 'Wide', 'Behind the car'], setView = v => { save.cam = v; keep(); snap = true; if (G.st !== 'menu') say('', NAMES[v], 1.1); };
let sway = 0, push = 0, heave = 0, snap = true, ca = 0, cd = 8, cy = 1, fov = 58, back = false;
// low camera behind the car: the one that shows off the mountains
function chase(dt, f) {
  const k = r => snap ? 1 : 1 - Math.exp(-dt * r), F = f.speed > 4 && f.vf > 0 ? Math.atan2(f.vz, f.vx) : f.a, w = x => Math.atan2(Math.sin(x), Math.cos(x)), fast = clamp(f.speed / 34, 0, 1.3), tall = innerHeight > innerWidth; ca += w(F + w(f.a - F) * .30 - ca) * k(4.4); shake *= Math.exp(-dt * 6); const on = f === me && G.st !== 'pause'; sway += ((on ? clamp(f.gy * -.0022, -.05, .05) : 0) - sway) * k(5); push += ((on ? clamp(f.gx * .030, -.62, .42) + (f.boosting ? .5 : 0) : 0) - push) * k(4); heave += ((on ? f.bounce * .55 : 0) - heave) * k(16); const rough = on && f.ground ? (1 - f.rd) * .10 * clamp(f.speed / 26, 0, 1) + (f.boosting ? .05 : 0) : 0;
  let want = (tall ? 8.6 : 6.6) + fast * 1.1 + push; const dx = Math.cos(ca), dz = Math.sin(ca); if (f.z < 300) for (let t = 2.6; t < want + .6; t += .5) { const x = f.x - dx * t, z = f.z - dz * t; if (W.boxes.some(b => { if (b.top !== undefined && f.y + 2.4 > b.top) return false; const u = x - b.x, v = z - b.z; return Math.abs(u * b.c + v * b.s) < b.hx + .3 && Math.abs(-u * b.s + v * b.c) < b.hz + .3; })) { want = Math.max(2.8, t - .6); break; } } cd += (want - cd) * k(want < cd ? 14 : 3); cy += (f.y - cy) * k(f.air > .1 ? 7 : 13);
  const x = f.x - dx * cd, z = f.z - dz * cd, up = cy + 1.72 + cd * .15 + Math.max(0, (f.tall || 2.15) - 2.15) * .7, y = Math.max(up, Math.max(height(x, z), W.lakeAt(x, z)) + .8), s = shake * .22 + rough * .16; fov += (56 + fast * 13 + (f.boosting ? 6 : 0) - fov) * k(4); cam.fov = tall ? fov + 8 : fov; cam.position.set(x + Math.sin(T * 61) * s, y + heave + Math.sin(T * 47) * s, z + Math.cos(T * 53) * s); const g = 5, gy = clamp(height(f.x + dx * 12, f.z + dz * 12) - f.y, -4, 4) * .22; cam.lookAt(f.x + dx * g, cy + 1.25 + gy + heave * .5, f.z + dz * g); cam.rotateZ(sway); cam.near = .35; cam.far = 3800; cam.updateProjectionMatrix(); snap = false;
  const m = 1 - Math.exp(-dt * 9); cx += (f.x + dx * 16 - cx) * m; cz += (f.z + dz * 16 - cz) * m; light(f, f.x + dx * 40, cy, f.z + dz * 40, 58);
}
let turn = 0, spinV = 0, look = null; // lobby: the camera walks round the car, drag to turn it
function hero(dt, f) {
  const wide = innerWidth > innerHeight, big = f.half / 2.15; if (!drag) { turn += spinV * dt; spinV *= Math.exp(-dt * 2.5); } snap = false; const a = f.a + .66 + turn + Math.sin(T * .22) * .10, d = (wide ? 7.6 : Math.max(8.2, 5.7 * innerHeight / innerWidth)) * big, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; cam.position.set(x, f.y + 1.75, z); const rx = Math.sin(a), rz = -Math.cos(a), o = wide ? -.62 * Math.min(1.25, innerWidth / innerHeight / 1.6) * big : 0;
  cam.fov = 46; cam.lookAt(f.x + rx * o, f.y + (wide ? .95 : -d * .10), f.z + rz * o); cam.near = .3; cam.far = 3800; cam.updateProjectionMatrix(); cx = f.x; cz = f.z; light(f, f.x - 6, f.y, f.z, 26); }
let drag = null; { const c = $('c'); c.addEventListener('pointerdown', e => { if (G.st === 'menu') { drag = e.clientX; c.setPointerCapture(e.pointerId); } }); c.addEventListener('pointermove', e => { if (drag === null) return; const d = (e.clientX - drag) * .009; turn += d; spinV = d * 30; drag = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => drag = null); }
const tan = Math.tan(14 * Math.PI / 180); let zoom = 1, pitch = 54, lx = 0, lz = 0;
function camera(dt) {
  back = save.cam === 3 || G.st === 'menu'; dome.visible = back; dome.near(cx, cz); if (back || G.eye) dome.fly(T, U.uLamps.value); U.uCut.value = back ? 0 : 1; { const F = post.fin.uniforms; F.tilt.value = back ? 0 : 1; F.haze.value = back ? TOD[save.tod].haze : 0; F.ray.value.z = back ? 1 : 0; } if (G.eye) { const [x, y, z, a, b, c] = G.eye; dome.visible = true; U.uCut.value = 0; post.fin.uniforms.tilt.value = 0; post.fin.uniforms.haze.value = TOD[save.tod].haze; cam.fov = G.fov || 40; cam.position.set(x, y, z); cam.lookAt(a, b, c); cam.near = .2; cam.far = 3800; cam.updateProjectionMatrix(); cx = a; cz = c; return light(me, a, b, c, G.sr || 14); } if (back) return G.st === 'menu' ? hero(dt, me) : chase(dt, seen()); cam.fov = 28;
  const f = seen(), a = innerWidth / innerHeight, menuV = G.st === 'menu', v = VIEWS[menuV ? 0 : save.cam], k = 1 - Math.exp(-dt * 3.2), fast = clamp(f.speed / 34, 0, 1.2);
  lx += (f.vx * (a > 1 ? .62 : .32) - lx) * (1 - Math.exp(-dt * 1.9)); lz += (f.vz * .5 - lz) * (1 - Math.exp(-dt * 1.9)); const m = 1 - Math.exp(-dt * 9); cx += (f.x + lx - cx) * m; cz += (f.z + lz - cz) * m;
  zoom += ((menuV ? .82 : v[1] * (.94 + fast * .16)) - zoom) * k; pitch += (v[0] - pitch) * k; const cov = Math.max(42, 34 / a) * zoom, d = cov / 2 / tan, p = pitch * Math.PI / 180, gh = Math.max(height(f.x, f.z), 0), y = cy = snap || Math.abs(gh - cy) > 30 ? gh - .2 * Math.min(gh, 8) + 1 : cy + (gh - .2 * Math.min(gh, 8) + 1 - cy) * (1 - Math.exp(-dt * 14)); snap = false; shake *= Math.exp(-dt * 6);
  const sx = Math.sin(T * 61) * shake * .5, sz = Math.cos(T * 53) * shake * .5, ox = menuV && a > 1 ? -cov * a * .16 : 0, oz = menuV ? a > 1 ? 2 : cov * .22 : 0; cam.position.set(cx + ox + sx, y + Math.sin(p) * d, cz + oz + Math.cos(p) * d + sz); cam.lookAt(cx + ox + sx, y, cz + oz + sz); cam.near = d * .3; cam.far = d * 3.5; cam.updateProjectionMatrix();
  light(f, cx + ox, y, cz + oz - 4, Math.max(cov * a * .62, cov * .8) + 9);
}
function light(f, lx, ly, lz, r) {
  const S = sun.shadow.camera, tx = 2 * r / sun.shadow.mapSize.x; if (Math.abs(S.right - r) > 2) { S.left = S.bottom = -r; S.right = S.top = r; S.near = 10; S.far = 460; S.updateProjectionMatrix(); }
  const D = U.uSun.value, e1 = new V(D.z, 0, -D.x).normalize(), e2 = new V().crossVectors(D, e1), c = new V(lx, ly, lz), q1 = Math.round(c.dot(e1) / tx) * tx, q2 = Math.round(c.dot(e2) / tx) * tx, q3 = c.dot(D); c.set(0, 0, 0).addScaledVector(e1, q1).addScaledVector(e2, q2).addScaledVector(D, q3); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(D, 200);
  spot.position.set(f.x + f.cx * 1.5, f.y + 1.3, f.z + f.cz * 1.5); spot.target.position.set(f.x + f.cx * 14, f.y + .2, f.z + f.cz * 14); U.uCarP.value.set(f.x, f.y + .7, f.z); U.uCar.value.set(f.x, f.z, f.speed, 0); U.uCarDir.value.set(f.cx, f.cz); blob.forEach((b, i) => b.visible = cars[i] !== f && cars[i].alive !== false && G.st !== 'menu' && U.uNight.value > 0);
}

// ---------- HUD ----------
const map = $('map').getContext('2d'); let world = null; $('map').width = 320; $('map').height = 224;
function drawWorld() { // the whole coast at 1 px per metre, for the moving map in the open city
  const c = document.createElement('canvas'); c.width = 1460; c.height = 1160; const g = c.getContext('2d'); g.fillStyle = '#d3a45f'; g.fillRect(0, 0, 1460, 1160); { const w = 365, h = 290, m = document.createElement('canvas'); m.width = w; m.height = h; const q = m.getContext('2d'), I = q.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i * 4 - 318, z = j * 4 - 318, y = height(x, z), s = clamp((height(x + 4, z + 4) - y) * .09, -.42, .42), a = z > 300 || x < -290 || x > 1040 ? smooth(3, 10, y) : 0, L = W.lakeAt(x, z) && y < W.LAKE.y, o = (i + j * w) * 4, sn = smooth(66, 84, y), v = L ? [58, 128, 138] : [lerp(112, 232, sn), lerp(142, 236, sn), lerp(66, 240, sn)]; for (let k = 0; k < 3; k++) I.data[o + k] = v[k] * (L ? 1 : .92 + s); I.data[o + 3] = 255 * a; } q.putImageData(I, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(m, 0, 0, 1460, 1160); } g.translate(320, 320); g.fillStyle = '#2c6f78'; g.beginPath(); g.moveTo(-320, -320); for (let x = -320; x <= 1100; x += 4) g.lineTo(x, coast(x)); g.lineTo(1100, -320); g.fill(); g.fillStyle = '#b98f5e'; g.fillRect(366, PROM, 640, 400 - PROM - 100);
  const col = { O: '#cf9f6c', H: '#e6cda0', Z: '#ecd9b0', A: '#c9a27a', T: '#8fa3a3', G: '#7f9446', S: '#d9b27c', C: '#9b8c78', P: '#a59a86', W: '#a59a86' }; ROWS.forEach((r, j) => [...r].forEach((k, i) => { g.fillStyle = col[k]; g.fillRect(XL[i] + XH[i] + 2, ZL[j] + ZH[j] + 2, XL[i + 1] - XL[i] - XH[i] - XH[i + 1] - 4, ZL[j + 1] - ZL[j] - ZH[j] - ZH[j + 1] - 4); })); g.fillStyle = '#9a734e'; g.fillRect(599, -212, 14, 112); g.fillRect(582, -240, 48, 28);
  g.fillStyle = '#4a3d34'; XL.forEach((x, i) => g.fillRect(x - XH[i], -92, XH[i] * 2, 386)); ZL.forEach((z, j) => g.fillRect(366, z - ZH[j], 640, ZH[j] * 2)); g.strokeStyle = '#f7e2b4'; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); for (const p of W.ROUTES.desert.r) g.lineTo(p.x, p.z); g.closePath(); g.stroke(); g.beginPath(); for (const p of [[196, -52], [232, -46], [270, -33], [310, -23], [370, -22]]) g.lineTo(...p); g.stroke(); g.strokeStyle = '#4a3d34'; g.lineWidth = 10; g.beginPath(); for (const p of W.pass) g.lineTo(p.x, p.z); g.stroke(); return c;
}
function drawMap() {
  const s = 2, f = seen(), war = !G.free; map.setTransform(1, 0, 0, 1, 0, 0); map.clearRect(0, 0, 320, 224); const dot = (x, z, r, c) => { map.beginPath(); map.arc(x, z, r, 0, 7); map.fillStyle = c; map.fill(); map.lineWidth = r > 3.5 ? 1.6 : 1; map.strokeStyle = '#2a1a0e'; map.stroke(); };
  world ||= drawWorld(); const k = war ? .40 : .62, X = x => 80 + (x - f.x) * k, Z = z => 56 + (z - f.z) * k; map.save(); map.beginPath(); map.roundRect(0, 0, 320, 224, 18); map.clip(); map.fillStyle = '#d3a45f'; map.fillRect(0, 0, 320, 224); const w = 160 / k, h = 112 / k; map.drawImage(world, f.x - w / 2 + 320, f.z - h / 2 + 320, w, h, 0, 0, 320, 224); map.scale(s, s);
  if (G.free) { for (const c of coins.L) if (!save.coins.includes(c.i)) dot(X(c.x), Z(c.z), 2.4, '#ffc93a'); if (job) { const p = goal(), x = X(p[1]), z = Z(p[2]); dot(clamp(x, 7, 153), clamp(z, 7, 105), 5, job.on ? '#35d6c8' : '#ff5a3c'); } }
  else if (arena.zone) {
    const q = arena.zone; map.beginPath(); map.rect(0, 0, 160, 112); map.arc(X(q.x), Z(q.z), q.r * k, 0, 7, true); map.fillStyle = '#c8301899'; map.fill('evenodd'); map.beginPath(); map.arc(X(q.x), Z(q.z), q.r * k, 0, 7); map.lineWidth = 2; map.strokeStyle = '#ff5a3c'; map.stroke(); if (q.n) { map.beginPath(); map.arc(X(q.n.x), Z(q.n.z), Math.max(2, q.n.r * k), 0, 7); map.lineWidth = 1.6; map.strokeStyle = '#ffffff'; map.stroke(); const d = Math.hypot(q.n.x - f.x, q.n.z - f.z); if (d > q.n.r) { map.setLineDash([4, 3]); map.beginPath(); map.moveTo(80, 56); map.lineTo(X(q.n.x), Z(q.n.z)); map.lineWidth = 1.2; map.stroke(); map.setLineDash([]); } }
    for (const c of arena.crates) dot(X(c.x), Z(c.z), 2.2, '#' + LOOT[c.k][1].toString(16).padStart(6, '0')); { const D = arena.drop, k2 = D && D.st !== 'land' ? D : arena.crates.find(c => c.k === 'super'); if (k2) { const x = clamp(X(k2.x), 8, 152), z = clamp(Z(k2.z), 8, 104); dot(x, z, 5 + Math.sin(T * 6), '#ffd23a'); } if (boss.g.visible && boss.alive) dot(clamp(X(boss.x), 8, 152), clamp(Z(boss.z), 8, 104), 6, '#8c1c10'); } for (const c of cars) if (c !== f && c.alive && (c.kick > 0 || Math.hypot(c.x - f.x, c.z - f.z) < 60)) dot(X(c.x), Z(c.z), 3.6, '#ff3a22');
  }
  map.translate(80, 56); map.rotate(f.a); map.beginPath(); map.moveTo(7, 0); map.lineTo(-5, 4.5); map.lineTo(-2.5, 0); map.lineTo(-5, -4.5); map.closePath(); map.fillStyle = '#fff6e0'; map.fill(); map.lineWidth = 1.6; map.strokeStyle = '#2a1a0e'; map.stroke(); map.restore();
}
let hudT = 0; const txt = (i, v) => { const e = $(i); if (e.textContent !== v) e.textContent = v; }, HOW = { mg: 'machine gun', rocks: 'falling rock', shotgun: 'shotgun', minigun: 'minigun', cannon: 'cannon', mines: 'mine', rockets: 'rocket', shock: 'shock', ram: 'ram', flame: 'flames', laser: 'laser', quad: 'quad cannon', boss: 'blast', zone: 'zone', sea: 'sea' }, lv = new V(); let feedKey = '';
function hud(dt) {
  if (msgT > 0 && (msgT -= dt) <= 0) $('say').style.opacity = 0; if (G.st === 'menu') return; $('boost').style.transform = `scaleX(${me.boost})`; $('boostbox').classList.toggle('on', me.boosting);
  if (!G.free) { // where the gun is pointing, and where the hits come from
    pain = Math.max(0, pain - dt * 1.3); tick2 -= dt; $('hurt').style.opacity = Math.max(pain * .85, me.alive && arena.outside(me) ? .45 + .2 * Math.sin(T * 6) : 0); const o = me.alive && me.target?.alive ? me.target : null, L = $('lock'); if (o) { lv.set(o.x, o.y + .8, o.z).project(cam); const d = Math.hypot(o.x - me.x, o.z - me.z); if (lv.z < 1) { L.style.transform = `translate(${(lv.x * .5 + .5) * innerWidth}px,${(-lv.y * .5 + .5) * innerHeight}px) scale(${clamp(26 / d, .55, 1.5)})`; L.className = me.locked ? tick2 > 0 ? 'on hit' : 'on' : ''; L.hidden = false; } else L.hidden = true; } else L.hidden = true;
    const D = $('dir'); D.style.opacity = pain > .1 ? Math.min(1, pain * 2) : 0; if (pain > .1) D.style.transform = `rotate(${(painA - (back ? ca : -Math.PI / 2)) * 57.3}deg)`; }
  if ((hudT -= dt) > 0) return; hudT = .06; txt('spd', String(Math.round(me.speed * 3.6)));
  if (G.free) { const p = goal(); txt('cash', usd(save.cash)); txt('coinN', `${save.coins.length} of ${COINS} coins`); txt('jobT', job ? (job.on ? 'Deliver to ' : 'Pick up at ') + p[0] : ''); txt('jobD', job ? `${Math.round(Math.hypot(p[1] - me.x, p[2] - me.z))} m` : ''); txt('jobC', job?.on ? `${Math.ceil(job.t)} s` : ''); $('jobC').classList.toggle('low', !!job?.on && job.t < 8); }
  else { const z = arena.zone; txt('left', String(arena.left())); txt('kills', `${me.kills} wrecked`); txt('zoneT', !me.alive ? `Watching ${seen().name}` : arena.outside(me) ? 'Outside the zone' : !z.n ? 'Final zone' : z.ph === 'hold' ? `Zone closes in ${Math.ceil(z.t)} s` : `Zone closing, ${Math.ceil(z.t)} s`); $('zoneT').classList.toggle('low', me.alive && (arena.outside(me) || z.ph === 'shrink')); $('hp').style.transform = `scaleX(${clamp(me.hp / me.hpMax, 0, 1)})`; $('hp').parentNode.classList.toggle('low', me.hp < me.hpMax * .3); $('sh').style.transform = `scaleX(${me.sh / 100})`; txt('hpN', String(Math.ceil(me.hp))); txt('shN', me.sh > 0 ? `+${Math.ceil(me.sh)}` : ''); txt('gunN', me.sup ? `${gunOf(me).name} ${Math.ceil(me.supT)} s` : gunOf(me).name); $('gunN').parentNode.classList.toggle('sup', !!me.sup); { const b = boss.g.visible && boss.alive; $('bossbox').hidden = !b; if (b) $('bossHp').style.transform = `scaleX(${clamp(boss.hp / boss.hpMax, 0, 1)})`; } txt('exN', EXTRAS[me.b.extra].name); txt('exA', String(me.ammo)); txt('tx', `${{ mines: 'Mine', rockets: 'Rocket', shock: 'Shock' }[me.b.extra]} ${me.ammo}`); $('pow').hidden = !(me.power > 0); txt('pow', `Double damage ${Math.ceil(me.power)} s`);
    const F = arena.feed.filter(q => arena.t - q.t < 7), id = F.map(q => q.b).join(); if (id !== feedKey) { feedKey = id; $('feed').innerHTML = F.map(q => `<li${q.me ? ' class="me"' : ''}>${q.a ? `<b>${q.a}</b> ` : ''}<i>${HOW[q.how] || q.how}</i> <b>${q.b}</b></li>`).join(''); } }
  drawMap();
}

// ---------- the lobby ----------
let tab = 'cars'; const pics = {}, own = { cars: k => !!save.garage[k], gun: k => save.guns.includes(k), extra: k => save.extras.includes(k) }, hex = c => '#' + c.toString(16).padStart(6, '0');
function snapshots() { // small pictures of every car and weapon for the cards, taken with the game's own models
  const S = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1.6, .1, 60), k = new THREE.DirectionalLight(0xfff2dc, 3.4), W2 = 320, H2 = 200, cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const g = cv.getContext('2d'); k.position.set(3, 6, 4); S.add(k, new THREE.HemisphereLight(0xffffff, 0xb59a78, 1.7)); const old = ren.getClearColor(new THREE.Color()); const cut0 = U.uCut.value; U.uCut.value = 0; ren.setPixelRatio(1); ren.setSize(W2, H2, false); ren.setRenderTarget(null); ren.setClearColor(0xf1dfba);
  const shot = (id, o, at, r) => { S.add(o); c.position.set(at[0] + r * .72, at[1] + r * .34, at[2] + r * .78); c.lookAt(...at); ren.clear(); ren.render(S, c); g.drawImage(ren.domElement, 0, 0); pics[id] = cv.toDataURL('image/webp', .86); S.remove(o); }, mesh = q => { const m = new THREE.Mesh(q, metalMaterial()); return m; };
  Object.keys(CARS).forEach((id, i) => { const m = buildModel(id, { ...newBuild(), paint: [0, 1, 5, 2, 4, 3][i] }, 7); shot(id, m.root, [0, m.tall * .36, 0], m.half * 3.9); }); for (const id in GUNS) shot(id, gunModel(id).g, [id === 'cannon' ? .62 : .42, .24, 0], id === 'cannon' ? 4.5 : 3.5); for (const id in EXTRAS) shot(id, mesh(extraGeo(id)), [0, id === 'shock' ? .55 : id === 'mines' ? .16 : 0, 0], id === 'shock' ? 3.9 : 3.1);
  ren.setClearColor(old); U.uCut.value = cut0;
}
const bar = (n, v) => `<div class="bar"><span>${n}</span><i><b style="width:${Math.round(clamp(v, .04, 1) * 100)}%"></b></i></div>`;
function paintMenu() {
  $('wallet').textContent = usd(save.cash); const k = look?.kind || save.car, C = CARS[k], b = save.garage[k] || newBuild(), q = stats(k, b), mine = own.cars(k); $('carname').textContent = C.name; $('carnote').textContent = mine ? C.about : `${C.about}. Not yours yet.`; $('bars').innerHTML = bar('Health', q.hp / 310) + bar('Speed', (q.pace - .75) / .52) + bar('Pull', (q.grunt - .6) / 1.05) + bar('Grip', (q.gripK - .6) / .95);
  document.querySelectorAll('[data-tab]').forEach(e => e.setAttribute('aria-selected', e.dataset.tab === tab)); const card = (type, id, D, on, sub) => { const have = own[type](id), p = D.price; return `<div class="card${on ? ' on' : ''}${(type === 'cars' ? look?.kind : look?.[type]) === id ? ' look' : ''}"><button data-${type}="${id}" aria-pressed="${on}"><img src="${pics[id] || ''}" alt=""><b>${D.name}</b><span>${sub}</span></button>${have ? `<em>${on ? 'Fitted' : 'Yours'}</em>` : `<button class="buy" data-buy="${type}:${id}"${save.cash < p ? ' disabled' : ''}>${usd(p)}</button>`}</div>`; }; let h = '';
  if (tab === 'cars') h = `<div class="grid">${Object.entries(CARS).map(([id, D]) => card('cars', id, D, id === save.car, D.about)).join('')}</div>`;
  if (tab === 'guns') h = `<h3>Roof gun</h3><div class="grid">${Object.entries(GUNS).map(([id, D]) => card('gun', id, D, id === myBuild().gun, D.about)).join('')}</div><h3>Second weapon</h3><div class="grid">${Object.entries(EXTRAS).map(([id, D]) => card('extra', id, D, id === myBuild().extra, D.about)).join('')}</div>`;
  if (tab === 'parts') h = `<p class="note">Parts for the ${CARS[save.car].name}. You can see them on the car.</p>` + Object.entries(PARTS).map(([id, P]) => { const l = myBuild()[id], c = P.cost[l]; return `<div class="part"><div><b>${P.name}</b><span>${P.about}</span><i class="pips">${[0, 1, 2].map(i => `<u${i < l ? ' class="f"' : ''}></u>`).join('')}</i></div>${c ? `<button class="buy" data-part="${id}"${save.cash < c ? ' disabled' : ''}>${usd(c)}</button>` : '<em>Maxed</em>'}</div>`; }).join('');
  if (tab === 'paint') h = `<p class="note">Paint is free.</p><div class="paints">${PAINTS.map(([n, c, c2], i) => `<button data-paint="${i}" aria-pressed="${i === myBuild().paint}"><i style="background:linear-gradient(115deg,${hex(c)} 0 62%,${hex(save.car === 'rally' ? c2 : c)} 62%)"></i>${n}</button>`).join('')}</div>`;
  if (tab === 'set') { const row = (n, a) => `<div class="row"><b>${n}</b>${a.map(([d, v, t, on]) => `<button data-${d}="${v}" aria-pressed="${on}">${t}</button>`).join('')}</div>`; h = row('Light', [['tod', 'day', 'Day', save.tod === 'day'], ['tod', 'sunset', 'Sunset', save.tod === 'sunset'], ['tod', 'night', 'Night', save.tod === 'night']]) + row('View', [['view', 3, 'Behind the car', save.cam === 3], ['view', 0, 'From above', save.cam !== 3]]) + row('Sound', [['snd', 1, 'On', !save.mute], ['snd', 0, 'Off', !!save.mute]]) + `<p class="note tkeys">Your gun fires by itself when it has a target. Drive with the stick. Drift, boost and the second weapon have buttons.</p><p class="keys"><kbd>WASD</kbd> or arrows drive<br><kbd>F</kbd> or left mouse fires, the gun aims itself<br><kbd>E</kbd> or right mouse uses the second weapon<br><kbd>Space</kbd> drift, <kbd>Shift</kbd> boost, <kbd>R</kbd> back to a road<br><kbd>C</kbd> camera, <kbd>M</kbd> sound, <kbd>Esc</kbd> pause</p><p class="note">${save.games} battles, ${save.wins} won, ${save.wrecks} cars wrecked.</p>`; }
  $('shop').innerHTML = h; $('go').textContent = 'Battle'; $('crew').textContent = `${CREW} rivals are parked behind you`;
}
function buy(cost, f) { if (save.cash < cost) return; save.cash -= cost; f(); keep(); audio().then(() => { play('wrench', .7); play('till', .35); }).catch(() => {}); look = null; fit(); paintMenu(); }
$('menu').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (d.tab) { tab = d.tab; if (look) { look = null; fit(); } paintMenu(); $('shop').scrollTop = $('shop').scrollLeft = 0; return; }
  if (d.buy) { const [t, id] = d.buy.split(':'); if (t === 'cars') return buy(CARS[id].price, () => { save.garage[id] = newBuild(); save.car = id; }); return buy((t === 'gun' ? GUNS : EXTRAS)[id].price, () => { save[t + 's'].push(id); myBuild()[t] = id; }); } if (d.part) return buy(PARTS[d.part].cost[myBuild()[d.part]], () => myBuild()[d.part]++);
  if (d.cars) { if (own.cars(d.cars)) { save.car = d.cars; look = null; } else look = { kind: d.cars }; fit(); } for (const t of ['gun', 'extra']) if (d[t]) { if (own[t](d[t])) { myBuild()[t] = d[t]; look = null; } else look = { [t]: d[t] }; fit(); }
  if (d.paint) { myBuild().paint = +d.paint; fit(); } if (d.tod && d.tod !== save.tod) setTod(d.tod); if (d.view) save.cam = +d.view; if (d.snd) mute(d.snd === '0'); if (Object.keys(d).length) { keep(); const y = $('shop').scrollTop, x = $('shop').scrollLeft; paintMenu(); $('shop').scrollTop = y; $('shop').scrollLeft = x; }
});
const launch = async free => { $('go').disabled = $('cruise').disabled = true; try { await Promise.race([audio(), new Promise(r => setTimeout(r, 4000))]); } catch {} $('go').disabled = $('cruise').disabled = false; document.activeElement?.blur(); start(free); };
$('go').onclick = () => launch(false); $('cruise').onclick = () => launch(true); $('again').onclick = () => { const f = G.free; $('again').blur(); if (!f) menu(); start(f); }; $('resume').onclick = () => { pause(false); $('resume').blur(); }; $('home').onclick = menu; $('pausebtn').onclick = () => pause(true); $('cambtn').onclick = () => setView((save.cam + 1) % 4);

// ---------- loop ----------
function size() { ren.setPixelRatio(pr); ren.setSize(innerWidth, innerHeight, false); const v = ren.getDrawingBufferSize(new THREE.Vector2()); post.size(v.x, v.y); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', size);
let last = 0, slow = 0, cnt = 0, was = null, adapt = true; // lower the resolution on slow machines, but take it back if it did not help (a capped frame rate looks the same)
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; let k = 1; if (G.slow > 0 && G.st !== 'pause') { G.slow -= raw; k = .24; } tick(clamp(raw, .001, .05) * k);
  if (raw < .2 && adapt) { slow += raw; if (++cnt === 90) { const avg = slow / cnt; if (was && avg > was.avg * .92) { pr = was.pr; adapt = false; size(); } else if (avg > 1 / 42 && pr > .8) { was = { avg, pr }; pr = Math.max(.75, pr * .8); size(); } else was = null; cnt = slow = 0; } }
}
function tick(dt, draw = true) {
  if (G.st !== 'pause') { U.uT.value += dt; sim(dt); tracks.flush(); tracks2.flush(); field.step(dt, cx, cz, U.uT.value); }
  for (const c of all()) if (c.g.visible) c.sync(); camera(G.st === 'pause' ? 0 : dt); W.beam.mesh.rotation.y = U.uT.value * .5; arena.draw(G.st === 'pause' ? 0 : dt); hud(dt); mixSound(dt);
  traffic.draw(G.free); coins.update(T, me, G.free, k => { play('coins', .8); pay(50, `Coin ${save.coins.length} of ${COINS}`); for (let i = 0; i < 18; i++) puffs.add(k.x, k.y, k.z, (Math.random() - .5) * 8, 2 + Math.random() * 4, (Math.random() - .5) * 8, .09, 0, .8, [2.6, 1.7, .3], 1, 9); keep(); }); marks();
  air.update(G.st === 'pause' ? 0 : dt, cam, cy, cz, back || !!G.eye, post.rt.height);
  if (draw) post.render(scene, cam, U.uT.value, LIVE.has(G.st) && me.alive !== false ? clamp((me.speed - 22) / 16, 0, 1) + (me.boosting ? .5 : 0) : 0);
}
Object.assign(G, { rocks, air, tick, start, menu, setTod, save, ren, cam, scene, me: () => me, key, reeds, traffic, walkers, coins, post, city, boss, job: () => job, goal: () => goal(), toRoad, arena, paintMenu, seen, puffs });
size(); setTod(TOD[save.tod] ? save.tod : 'day'); snapshots(); size(); menu(); await new Promise(r => setTimeout(r)); $('load').remove(); try { sessionStorage.removeItem('dtTry'); } catch {} requestAnimationFrame(t => { last = t; frame(t); });
