// What floats in the air around the camera: snow on the summit, dust in the sun, blown sand by the desert road.
import * as THREE from 'three';
import { U, withU, rng } from './world.js';
export class Air {
  constructor(scene, n = 900) {
    const r = rng(77), p = new Float32Array(n * 3), q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([r() * 36, r() * 18, r() * 36], i * 3); q.set([r(), r()], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 2)); this.u = withU({ c: { value: new THREE.Vector3() }, snow: { value: 0 }, dust: { value: 0 }, px: { value: 900 } });
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: 'attribute vec2 q;uniform vec3 c;uniform float snow,dust,px,uT;varying float a;varying vec2 k;void main(){vec3 d=mix(vec3(uT*(.5+q.x),sin(uT*.4+q.y*40.)*.4,uT*(.3+q.y*.4)),vec3(uT*2.2+sin(uT*.9+q.x*50.)*.8,-uT*(1.6+q.y*1.3),uT*1.1+cos(uT*.7+q.y*50.)*.8),snow);vec3 w=mod(position+d-c,vec3(36.,18.,36.))-vec3(18.,9.,18.);vec4 v=viewMatrix*vec4(w+c,1.);gl_Position=projectionMatrix*v;float z=-v.z;float s=mix(.016+.020*q.x,.035+.045*q.x,snow);gl_PointSize=clamp(s*px*projectionMatrix[1][1]*.5/max(z,.3),1.,14.);a=smoothstep(.8,2.5,z)*smoothstep(17.,9.,length(w))*mix(dust*(.35+.65*q.y),snow,snow);k=q;}',
      fragmentShader: 'uniform vec3 uSunCol,uAmb;uniform float snow;varying float a;varying vec2 k;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.||a<.01)discard;gl_FragColor=vec4(mix(vec3(1.,.86,.62)*(uSunCol*.30+uAmb*.2),vec3(.95,.97,1.)*(uSunCol*.24+uAmb*.6),snow),a*smoothstep(1.,.25,r)*mix(.55,.9,snow));}' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  update(dt, cam, y, z, low, h) { const s = low && z > 300 && y > 58 ? Math.min(1, (y - 58) / 9) : 0, d = low ? z > 300 ? .35 : .75 : 0, k = 1 - Math.exp(-dt * 1.2), u = this.u; u.snow.value += (s - u.snow.value) * k; u.dust.value += (d - u.dust.value) * k; u.c.value.copy(cam.position); u.px.value = h; this.m.visible = low; }
}
