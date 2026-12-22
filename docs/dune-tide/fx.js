// Moving sand: a small fluid field for dust and wakes, permanent tyre ruts, spray sprites, gulls.
import * as THREE from 'three';
import { U, GL, withU, height, TRACK_HALF, ROUTES, coast, rng, clamp } from './world.js';
const V = THREE.Vector3, S = 128;
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

export class Field { // RGBA: dust, velocity x, velocity z, foam. The window follows the camera and wraps around.
  constructor(ren, size) {
    this.ren = ren; this.EM = 16; const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, generateMipmaps: false };
    this.a = new THREE.WebGLRenderTarget(size, size, o); this.b = new THREE.WebGLRenderTarget(size, size, o);
    this.seg = Array.from({ length: this.EM }, () => new THREE.Vector4(0, 0, 0, 0)); this.vel = Array.from({ length: this.EM }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { p: { value: null }, c: { value: new THREE.Vector2() }, o: { value: new THREE.Vector2() }, dt: { value: 0 }, t: { value: 0 }, px: { value: 1 / size }, seg: { value: this.seg }, vel: { value: this.vel }, clr: { value: 1 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D p;uniform vec2 c,o;uniform float dt,t,px,clr;uniform vec4 seg[${this.EM}],vel[${this.EM}];
      float h(vec2 q){q=fract(q*vec2(.1031,.103));q+=dot(q,q.yx+33.33);return fract((q.x+q.y)*q.x*7.13);}
      float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      vec2 curl(vec2 q){float e=.12;return vec2(n(q+vec2(0,e))-n(q-vec2(0,e)),n(q-vec2(e,0))-n(q+vec2(e,0)))/(2.*e);}
      void main(){vec2 w=c+mod(u*${S}.-c+${S / 2}.,${S}.)-${S / 2}.,wo=o+mod(u*${S}.-o+${S / 2}.,${S}.)-${S / 2}.;
        if(clr>.5||distance(w,wo)>1.){gl_FragColor=vec4(0.);return;}
        vec4 q=texture2D(p,u);vec2 v=q.gb+vec2(1.5,.75)+curl(w*.16+t*.10)*1.5+curl(w*.55-t*.2)*.55;
        vec2 b=u-v*dt/${S}.;q=texture2D(p,b);vec4 f=texture2D(p,u-q.gb*dt*.25/${S}.);
        vec4 m=(texture2D(p,b+vec2(px,0.))+texture2D(p,b-vec2(px,0.))+texture2D(p,b+vec2(0.,px))+texture2D(p,b-vec2(0.,px)))*.25;
        q=mix(q,m,min(.5,dt*(1.6+4.*min(q.r,1.))));float foam=mix(f.a,m.a,.02);
        q.r*=exp(-dt*.30);q.r=max(0.,q.r-dt*.012);q.gb*=exp(-dt*1.5);foam=max(0.,foam*exp(-dt*.42)-dt*.02);
        for(int i=0;i<${this.EM};i++){if(vel[i].z+vel[i].w<=0.)continue;vec2 a=seg[i].xy,d=seg[i].zw-a,r=w-a;float k=clamp(dot(r,d)/max(dot(d,d),1e-4),0.,1.);vec2 e=r-d*k;float g=exp(-dot(e,e)*3.4);
          q.r+=g*vel[i].z;q.gb=mix(q.gb,vel[i].xy+e*2.6,g*.5);foam+=exp(-dot(e,e)*2.2)*vel[i].w;}
        q.r=min(q.r,4.);gl_FragColor=vec4(q.rgb,min(foam,1.6));}` });
    this.scene = new THREE.Scene(); const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); m.frustumCulled = false; this.scene.add(m); this.n = 0;
  }
  emit(x0, z0, x1, z1, vx, vz, dust, foam) { if (this.n >= this.EM) return; this.seg[this.n].set(x0, z0, x1, z1); this.vel[this.n++].set(vx, vz, dust, foam); }
  clear() { this.mat.uniforms.clr.value = 1; }
  step(dt, cx, cz, t) {
    const u = this.mat.uniforms; for (let i = this.n; i < this.EM; i++) this.vel[i].set(0, 0, 0, 0);
    u.o.value.copy(u.c.value); u.c.value.set(cx, cz); u.dt.value = dt; u.t.value = t; u.p.value = this.a.texture;
    this.ren.setRenderTarget(this.b); this.ren.render(this.scene, quadCam); this.ren.setRenderTarget(null);
    [this.a, this.b] = [this.b, this.a]; u.clr.value = 0; this.n = 0; U.uField.value = this.a.texture; U.uCentre.value.set(cx, cz);
  }
}

export function makeDust(scene) { // a soft sheet floating just above the sand, shaded by the density slope
  const g = new THREE.PlaneGeometry(S - 2, S - 2, 160, 160).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: withU({}), transparent: true, depthWrite: false,
    vertexShader: GL + 'varying vec2 w;void main(){vec2 c=floor(uCentre/.8)*.8;w=position.xz+c;float d=fieldAt(w).r;gl_Position=projectionMatrix*viewMatrix*vec4(w.x,max(mapAt(w).r,-.1)+mix(.10,.28,uCut)+mix(.30,.75,uCut)*(1.-exp(-d*.8)),w.y,1.);}',
    fragmentShader: GL + `varying vec2 w;void main(){vec4 f=fieldAt(w);if(f.r<.004)discard;float e=.42;
      vec2 g=vec2(fieldAt(w+vec2(e,0.)).r-fieldAt(w-vec2(e,0.)).r,fieldAt(w+vec2(0.,e)).r-fieldAt(w-vec2(0.,e)).r)/(2.*e);
      vec2 q=w-vec2(1.5,.75)*uT;float n=fbm(q*.75+f.gb*.25)*.62+vn(q*2.6)*.24+.12;
      float d=f.r*(.35+1.3*n);float a=1.-exp(-d*1.55);if(uCut<.5){a*=.34*smoothstep(4.,18.,distance(cameraPosition.xz,w))*mix(.35,1.,smoothstep(1.5,4.5,distance(w,uCar.xy)));}
      vec2 s=normalize(uSun.xz);float l=dot(-g,s)/(1.+f.r*.8);
      float li=clamp(.80+l*.55+(n-.5)*.42,.30,1.25);
      vec3 c=mix(vec3(.93,.68,.34),vec3(.80,.76,.70),townMask(w));c=mix(c,vec3(.92,.95,1.),smoothstep(62.,74.,mapAt(w).r));c=c*(SUNC*.285*li*cloud(w)+uAmb*.36)+vec3(1.3,1.,.6)*lamp(w)*.5+lampPool(w)*.34;
      gl_FragColor=vec4(c,min(a,.94));
      #include <colorspace_fragment>
    }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); return m;
}

export class Tracks { // ruts are stamped once into a map-sized texture and stay for the whole race
  constructor(ren, size, o = { x: 0, z: 0, h: TRACK_HALF, key: 'uTracks' }) {
    this.o = o; this.ren = ren; this.rt = new THREE.WebGLRenderTarget(size, size, { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false });
    U[o.key].value = this.rt.texture; if (!o.x) U.uTexel.value = TRACK_HALF * 2 / size; this.MAX = 6000; this.n = 0;
    const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array(this.MAX * 18); this.Q = new Float32Array(this.MAX * 12); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('q', new THREE.BufferAttribute(this.Q, 2)); g.attributes.position.usage = g.attributes.q.usage = THREE.DynamicDrawUsage;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;void main(){float a=abs(v.x);gl_FragColor=vec4(smoothstep(.62,.3,a)*v.y,smoothstep(.4,.66,a)*smoothstep(1.,.72,a)*v.y,0.,1.);}' }));
    m.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(m); this.ren.autoClear = false; this.reset();
  }
  add(x0, z0, x1, z1, w, k, join) { // join = the edge the previous piece ended on, so bends have no seams
    if (this.n >= this.MAX) this.flush(); x0 -= this.o.x; x1 -= this.o.x; z0 -= this.o.z; z1 -= this.o.z; let dx = x1 - x0, dz = z1 - z0; const l = Math.hypot(dx, dz) || 1; dx *= w / l; dz *= w / l; const f = 1 / this.o.h, o = this.n * 18, q = this.n * 12, P = this.P, Q = this.Q;
    const A = join?.[0] || [(x0 - dz) * f, (z0 + dx) * f], B = join?.[1] || [(x0 + dz) * f, (z0 - dx) * f], C = [(x1 - dz) * f, (z1 + dx) * f], D = [(x1 + dz) * f, (z1 - dx) * f];
    [A, B, C, C, B, D].forEach((p, i) => { P[o + i * 3] = p[0]; P[o + i * 3 + 1] = p[1]; Q[q + i * 2] = p === A || p === C ? -1 : 1; Q[q + i * 2 + 1] = k; }); this.n++; return [C, D];
  }
  flush() { if (!this.n) return; const a = this.g.attributes; for (const [at, s] of [[a.position, 18], [a.q, 12]]) { at.clearUpdateRanges(); at.addUpdateRange(0, this.n * s); at.needsUpdate = true; } this.g.setDrawRange(0, this.n * 6); this.ren.setRenderTarget(this.rt); this.ren.render(this.scene, quadCam); this.ren.setRenderTarget(null); this.n = 0; }
  reset() { // start with old ruts already worn into the road
    const c = new THREE.Color(), a = this.ren.getClearAlpha(); this.ren.getClearColor(c); this.ren.setRenderTarget(this.rt); this.ren.setClearColor(0, 0); this.ren.clear(); this.ren.setRenderTarget(null); this.ren.setClearColor(c, a);
    if (this.o.x) return; const { r: P, n: RN } = ROUTES.desert, at = i => P[i % RN], r = rng(3); for (let j = 0; j < 13; j++) { const o = (r() + r() - 1) * 4.6, ph = r() * 9, k = .16 + r() * .3; let p = null, J = {}; for (let i = 0; i <= RN; i += 2) { const s = at(i), oo = o + Math.sin(i * .031 + ph) * 1.1, x = s.x - s.tz * oo, z = s.z + s.tx * oo; if (p && z - coast(x) > 7 && Math.sin(i * .05 + ph * 3) > -.75) for (const q of [-.72, .72]) J[q] = this.add(p[0] - p[3] * q, p[1] + p[2] * q, x - s.tz * q, z + s.tx * q, .3, k * Math.min(1, (Math.sin(i * .05 + ph * 3) + .75) * 4), J[q]); else J = {}; p = [x, z, s.tx, s.tz]; } } this.flush();
  }
}

export class Puffs { // billboards: grit near the wheels, water drops, landing bursts, confetti
  constructor(scene, n) {
    this.N = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ l: 0 }));
    const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.A.usage = this.B.usage = THREE.DynamicDrawUsage; g.setAttribute('a', this.A); g.setAttribute('b', this.B); this.g = g;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: withU({}), transparent: true, depthWrite: false, vertexShader: 'uniform float uCut;uniform vec4 uCar;attribute vec4 a,b;varying vec4 c;varying vec2 u;varying float s;void main(){c=b;u=position.xy;s=a.w;vec4 p=viewMatrix*vec4(a.xyz,1.);if(uCut<.5&&a.w>.2){float ds=distance(a.xz,uCar.xy);c.a*=.42*smoothstep(4.,13.,-p.z)*mix(.3,1.,smoothstep(1.5,4.,ds));}p.xy+=position.xy*a.w*(uCut<.5&&a.w<.2?.38:1.);gl_Position=projectionMatrix*p;}',
      fragmentShader: GL + 'varying vec4 c;varying vec2 u;varying float s;void main(){float r=length(u);if(r>1.)discard;float n=vn(u*2.3+c.a*7.+s*3.);float soft=s>.2?smoothstep(1.,.1,r)*(.35+.9*n):1.;gl_FragColor=vec4(c.rgb*mix(SUNC*.29*(.82+.3*u.y)+uAmb*.36,vec3(1.),step(1.5,c.r)),c.a*soft);\n#include <colorspace_fragment>\n}' }));
    m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
  }
  add(x, y, z, vx, vy, vz, size, grow, life, col, alpha, grav = 0) { const p = this.p[this.i = (this.i + 1) % this.N]; Object.assign(p, { x, y, z, vx, vy, vz, s: size, g: grow, l: life, L: life, c: col, a: alpha, q: grav }); }
  update(dt) {
    let n = 0; const A = this.A.array, B = this.B.array;
    for (const p of this.p) { if (p.l <= 0) continue; p.l -= dt; const d = Math.exp(-dt * (p.q ? .6 : 2)); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.q * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.g * dt; if (p.l <= 0 || p.q && p.y < Math.max(height(p.x, p.z), 0) - .05) { p.l = 0; continue; } const t = p.l / p.L; A[n * 4] = p.x; A[n * 4 + 1] = p.y; A[n * 4 + 2] = p.z; A[n * 4 + 3] = p.s; B[n * 4] = p.c[0]; B[n * 4 + 1] = p.c[1]; B[n * 4 + 2] = p.c[2]; B[n * 4 + 3] = p.a * Math.min(1, t * 1.6) * Math.min(1, (1 - t) * 12 + .2); n++; }
    this.g.instanceCount = n; this.A.needsUpdate = this.B.needsUpdate = true;
  }
}
export const SAND = [.93, .68, .34], FOAM = [1, .96, .88];

export class Gulls { // small flocks rest near the surf and scatter when a car comes
  constructor(scene) {
    const r = rng(21), w = new THREE.MeshLambertMaterial({ color: 0xfffaf0, side: THREE.DoubleSide }), g = new THREE.MeshLambertMaterial({ color: 0x6b6258, side: THREE.DoubleSide }), body = new THREE.SphereGeometry(.16, 7, 5).scale(2, .8, .8);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([.16, 0, 0, -.16, 0, 0, .1, 0, .5, .1, 0, .5, -.16, 0, 0, -.1, 0, .45], 3)); wg.computeVertexNormals(); const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute([.1, 0, .5, -.1, 0, .45, -.18, 0, .95], 3)); tg.computeVertexNormals();
    this.b = []; for (const cx of [130, 92, 52, 14, -52, -92, -128, 415, 530, 655, 800]) for (let i = 0; i < 5; i++) { const o = new THREE.Group(), b = new THREE.Mesh(body, w); b.castShadow = true; o.add(b); const wings = [1, -1].map(s => { const h = new THREE.Group(); h.scale.z = s; for (const [q, m] of [[wg, w], [tg, g]]) { const k = new THREE.Mesh(q, m); k.castShadow = true; h.add(k); } o.add(h); return h; }); const x = cx + r() * 9 - 4.5, z = coast(x) + 4 + r() * 9; o.position.set(x, height(x, z) + .2, z); o.rotation.y = r() * 6; o.scale.setScalar(1.15); scene.add(o); this.b.push({ o, wings, x, z, st: 0, t: r() * 9, a: r() * 6, v: 0, y: 0 }); }
  }
  update(dt, cars) {
    let scared = 0; for (const b of this.b) {
      b.t += dt; const p = b.o.position;
      if (b.st === 0) { for (const h of b.wings) h.rotation.x = -1.35 * h.scale.z; b.o.rotation.y += Math.sin(b.t * .7 + b.a) > .97 ? dt * 2 : 0; for (const c of cars) if (Math.hypot(c.x - p.x, c.z - p.z) < 13 && c.speed > 3) { b.st = 1; b.t = 0; b.a = Math.atan2(p.z - c.z, p.x - c.x) + (Math.random() - .5); b.v = 7; scared++; } }
      else { const back = b.t > 9, tx = b.x - p.x, tz = b.z - p.z, d = Math.hypot(tx, tz), want = back ? Math.atan2(tz, tx) : b.a + dt * .5; let da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a)); b.a += clamp(da, -1.6 * dt, 1.6 * dt); p.x += Math.cos(b.a) * b.v * dt; p.z += Math.sin(b.a) * b.v * dt; const ty = Math.max(height(p.x, p.z), 0) + (back ? clamp(d * .3, .2, 7) : 6.5); p.y += clamp(ty - p.y, -3 * dt, 4.5 * dt); b.o.rotation.y = -b.a; b.v += ((back && d < 5 ? 3.4 : 8) - b.v) * dt; const f = Math.sin(b.t * (p.y > ty - .4 ? 7 : 15) + b.x) * .6; for (const h of b.wings) h.rotation.x = -f * h.scale.z; if (back && d < 1.2) { b.st = 0; p.y = height(p.x, p.z) + .2; } if (b.t > 40) { p.set(b.x, height(b.x, b.z) + .2, b.z); b.st = 0; } }
    } return scared;
  }
}
