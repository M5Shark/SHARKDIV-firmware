// Picture finishing: HDR render, glow around bright things, gentle miniature blur, film-like highlights, colour grade.
import * as THREE from 'three';
export const SKY = `uniform vec3 zen,hor,sunD,sunC;uniform float nite,st;
      float h3(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
      float n3(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h3(i),h3(i+vec2(1,0)),f.x),mix(h3(i+vec2(0,1)),h3(i+vec2(1,1)),f.x),f.y);}
      float f3(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
      vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(hor,zen,pow(min(1.,y*1.7),.55));float s=max(0.,dot(d,sunD));c+=sunC*(.10*pow(s,8.)+.35*pow(s,90.)+5.*smoothstep(.99955,.9998,s));
        if(d.y>.015){vec2 q=d.xz/(d.y+.12)*1.5;float k=f3(q*vec2(1.,1.5)+st*.006),m=smoothstep(.50,.78,k)*smoothstep(.015,.16,d.y);float l=f3(q*vec2(1.,1.5)+sunD.xz*.16+st*.006);c=mix(c,mix(hor*.72,hor+sunC*.20,clamp(.55+(k-l)*2.6,0.,1.)),m*.34*(1.-nite*.6));
          vec2 g=floor(d.xz/(d.y+.25)*170.);c+=nite*step(.9965,h3(g))*h3(g+7.)*1.3*(1.-m)*smoothstep(.05,.3,d.y);}
        return c;}`;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(ren, levels = 5, samples = 4) {
    this.ren = ren; this.n = levels; const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(4, 4) }); this.d = []; this.up = []; for (let i = 0; i < levels; i++) { this.d.push(new THREE.WebGLRenderTarget(4, 4, o)); this.up.push(new THREE.WebGLRenderTarget(4, 4, o)); }
    const m = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.down = m(`varying vec2 u;uniform sampler2D t;uniform vec2 p;uniform float first,th;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.)/16.;vec3 s=min(texture2D(t,u+vec2(x,y)*p).rgb,vec3(8.));c+=s*w;}if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th+.7,l);}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, p: { value: new THREE.Vector2() }, first: { value: 0 }, th: { value: 1.05 } });
    this.upm = m(`varying vec2 u;uniform sampler2D t,b;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.)/16.;c+=texture2D(t,u+vec2(x,y)*p).rgb*w;}gl_FragColor=vec4(c*.8+texture2D(b,u).rgb,1.);}`, { t: { value: null }, b: { value: null }, p: { value: new THREE.Vector2() } });
    this.fin = m(`varying vec2 u;uniform sampler2D t,b;uniform vec2 p;uniform float glow,tilt,night,time,speed;uniform vec3 lift,gain;uniform sampler2D dz;uniform mat4 inv;uniform vec3 eye;uniform float haze,aoK,rayK;uniform sampler2D ao;uniform vec3 ray;${SKY}
      float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 c=u-.5;float r=tilt*smoothstep(.24,.56,abs(c.y+.02));vec3 a=texture2D(t,u).rgb;
        if(r>.02){vec3 s=a;float n=1.;for(int i=0;i<12;i++){float g=float(i)*2.4,d=sqrt((float(i)+.5)/12.);s+=min(texture2D(t,u+vec2(cos(g),sin(g))*d*p*r*5.).rgb,vec3(4.));n++;}a=s/n;}
        if(speed>.01){float m=speed*smoothstep(.10,.62,length(c*vec2(1.,1.15)));if(m>.02){vec3 s=a;float j=h(u*531.+time);for(int i=1;i<9;i++)s+=min(texture2D(t,u-c*m*.075*(float(i)-j)/8.).rgb,vec3(6.));a=s/9.;}}
        if(aoK>0.){vec2 e=p*1.0;float k=(texture2D(ao,u+vec2(e.x,e.y)).r+texture2D(ao,u+vec2(-e.x,e.y)).r+texture2D(ao,u+vec2(e.x,-e.y)).r+texture2D(ao,u-e).r)*.25;a*=mix(1.,mix(k,1.,.12),aoK*smoothstep(2.2,.9,max(a.r,max(a.g,a.b))));}
        vec2 q=c*speed*.0045*dot(c,c)*4.;if(speed>.01){a.r=mix(a.r,texture2D(t,u-q).r,.8);a.b=mix(a.b,texture2D(t,u+q).b,.8);}
        if(haze>0.){float z=texture2D(dz,u).r;vec4 k=inv*vec4(vec3(u,z)*2.-1.,1.);vec3 r=k.xyz/k.w-eye;float D=length(r);r/=D;if(z<1.){float f=1.-exp(-max(0.,D-40.)*haze*(1.+.8*exp(-max(0.,eye.y+r.y*D)*.03)));vec3 fc=hor+sunC*.12*pow(max(0.,dot(r,sunD)),6.);a=mix(a,fc,min(.94,f));}}
        if(rayK>.003){vec2 e=(ray.xy-u);float s=0.,w=1.,W=0.,j=h(u*213.+time);for(int i=0;i<18;i++){vec2 q=u+e*(float(i)+j)/18.*.9;s+=step(1.,texture2D(dz,q).r)*step(0.,q.y)*step(q.y,1.)*w;W+=w;w*=.965;}float fo=exp(-dot(e,e)*2.6);a+=sunC*s/W*fo*rayK*.20;}
        a+=texture2D(b,u).rgb*glow;a=a*gain+lift*(1.-min(a,vec3(1.)));
        float l=dot(a,vec3(.2126,.7152,.0722));a=mix(vec3(l),a,1.08);
        vec3 x=max(a,0.);a=mix(x,.72+.28*(1.-exp(-(x-.72)/.34)),step(.72,x));
        a=mix(a,a*a*(3.-2.*a),.16);a*=1.-.34*smoothstep(.30,.95,length(c*vec2(1.05,1.15)));
        gl_FragColor=vec4(a,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(h(u*917.+time)-.5)*.018;}`, { t: { value: null }, b: { value: null }, p: { value: new THREE.Vector2() }, glow: { value: .2 }, tilt: { value: 1 }, dz: { value: this.rt.depthTexture }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, haze: { value: 0 }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, nite: { value: 0 }, st: { value: 0 }, night: { value: 0 }, time: { value: 0 }, speed: { value: 0 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) } });
    // soft contact shadows worked out from the depth picture, at half size
    this.ao = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false }); this.soft = samples > 2;
    this.aom = m(`varying vec2 u;uniform sampler2D dz;uniform mat4 ip;uniform vec2 px;uniform float pr;vec3 P(vec2 q){vec4 k=ip*vec4(vec3(q,texture2D(dz,q).r)*2.-1.,1.);return k.xyz/k.w;}
      void main(){float z=texture2D(dz,u).r;if(z>=1.){gl_FragColor=vec4(1.);return;}vec3 p=P(u);if(-p.z>120.){gl_FragColor=vec4(1.);return;}
        vec3 a=P(u+vec2(px.x,0.))-p,b=p-P(u-vec2(px.x,0.)),c=P(u+vec2(0.,px.y))-p,d=p-P(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
        float ph=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,o=0.;float asp=px.x/px.y;
        for(int i=0;i<12;i++){float f=(float(i)+.6)/12.,R=i%2==0?.75:2.4,g=float(i)*2.4+ph,s=min(R*pr*.5/-p.z,.16)*f;vec3 v=P(u+vec2(cos(g)*asp,sin(g))*s)-p;float l=dot(v,v);o+=max(0.,dot(v,n)/sqrt(l+.0004)-.10-.0012*-p.z)*max(0.,1.-l/(R*R*1.6));}
        gl_FragColor=vec4(mix(1.,clamp(1.-o/12.*2.3,0.,1.),smoothstep(120.,60.,-p.z)));}`, { dz: { value: this.rt.depthTexture }, ip: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, pr: { value: 1 } });
    this.fin.uniforms.ao = { value: this.ao.texture }; this.fin.uniforms.aoK = { value: this.soft ? 1 : 0 }; this.fin.uniforms.ray = { value: new THREE.Vector3(0, 0, 0) }; this.fin.uniforms.rayK = { value: 0 }; this.sv = new THREE.Vector3();
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q);
  }
  size(w, h) { this.rt.setSize(w, h); this.ao.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); for (let i = 0; i < this.n; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.d[i].setSize(w, h); this.up[i].setSize(w, h); } }
  pass(m, to) { this.q.material = m; this.ren.setRenderTarget(to); this.ren.render(this.s, cam); }
  render(scene, camera, t, speed) {
    { const F = this.fin.uniforms; F.st.value = t; F.eye.value.copy(camera.position); F.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); }
    const R = this.ren, D = this.down.uniforms, P = this.upm.uniforms, F = this.fin.uniforms; R.setRenderTarget(this.rt); R.clear(); R.render(scene, camera); let src = this.rt; const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
    for (let i = 0; i < this.n; i++) { D.t.value = src.texture; D.p.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.pass(this.down, this.d[i]); src = this.d[i]; }
    for (let i = this.n - 2; i >= 0; i--) { P.t.value = src.texture; P.p.value.set(1 / src.width, 1 / src.height); P.b.value = this.d[i].texture; this.pass(this.upm, this.up[i]); src = this.up[i]; }
    if (this.soft) { const A = this.aom.uniforms; A.ip.value.copy(camera.projectionMatrixInverse); A.px.value.set(1 / this.rt.width, 1 / this.rt.height); A.pr.value = camera.projectionMatrix.elements[5]; this.pass(this.aom, this.ao); }
    { const v = this.sv.copy(F.sunD.value).multiplyScalar(1000).add(camera.position).applyMatrix4(camera.matrixWorldInverse), f = v.z < 0; v.applyMatrix4(camera.projectionMatrix); const X = v.x * .5 + .5, Y = v.y * .5 + .5, o = Math.max(0, Math.abs(v.x) - 1, Math.abs(v.y) - 1); F.rayK.value = f && F.ray.value.z > 0 && F.nite.value < .5 ? Math.max(0, 1 - o * 1.1) : 0; F.ray.value.x = X; F.ray.value.y = Y; }
    F.t.value = this.rt.texture; F.b.value = src.texture; F.p.value.set(1 / this.rt.width, 1 / this.rt.height).multiplyScalar(this.rt.height / 900); F.time.value = t % 10; F.speed.value = speed; this.pass(this.fin, null); R.shadowMap.autoUpdate = sh;
  }
}

export function envFrom(ren, F) { // what the paintwork reflects: the same sky, plus ground and a warm street glow at night
  const pm = new THREE.PMREMGenerator(ren), sc = new THREE.Scene(), u = {}; for (const k of ['zen', 'hor', 'sunD', 'sunC', 'nite', 'st']) u[k] = F[k]; const m = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;${SKY}void main(){vec3 r=normalize(d);vec3 g=mix(vec3(.46,.34,.21)*(sunC*.20+hor*.35),hor*.55,.25);vec3 c=mix(g,sky(vec3(r.x,abs(r.y),r.z)),smoothstep(-.05,.03,r.y));float a=atan(r.z,r.x);c+=nite*vec3(1.,.6,.25)*(1.6*smoothstep(.93,1.,sin(a*9.))*smoothstep(.0,.1,r.y)*smoothstep(.45,.2,r.y)+.10);gl_FragColor=vec4(min(c,vec3(9.)),1.);}` })); sc.add(m); const t = pm.fromScene(sc, .012, .1, 200).texture; m.geometry.dispose(); m.material.dispose(); return t;
}
