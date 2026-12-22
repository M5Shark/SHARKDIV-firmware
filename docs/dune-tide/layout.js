// City plan: street lines, block kinds, and the shader that paints asphalt, markings, pavements and yards.
export const XL = [372, 436, 500, 572, 640, 712, 780, 848, 924, 1000], XH = [6, 8, 6, 9, 8, 6, 9, 8, 6, 6];   // north-south streets: centre x, half width
export const ZL = [-84, -22, 40, 104, 170, 236, 290], ZH = [10, 6, 8, 9, 8, 6, 6];                          // west-east streets: centre z, half width
export const WALK = 3.5, QUAY = 854, PROM = -104;
// O old town, H hotel, Z plaza, A flats, T towers, G park, S market hall, C car park, P port, W warehouses
export const ROWS = ['OHHZHHHPP', 'OOATTAAPP', 'OOATGGAPP', 'OSATGGAWW', 'AAAAAACWW', 'ACAACAAWW'];
export const KIDX = { O: 0, H: 1, Z: 2, A: 3, T: 4, G: 5, S: 6, C: 7, P: 8, W: 9 };
export const kind = (i, j) => ROWS[j]?.[i];
export const inCity = (x, z) => x > 362 && x < 1010 && z > PROM && z < 300;
export function street(x, z) { // signed distance to the nearest street edge, and which streets are nearest
  let dx = 1e3, dz = 1e3, i = 0, j = 0; for (let k = 0; k < XL.length; k++) { const d = Math.abs(x - XL[k]) - XH[k]; if (d < dx) { dx = d; i = k; } } for (let k = 0; k < ZL.length; k++) { const d = Math.abs(z - ZL[k]) - ZH[k]; if (d < dz) { dz = d; j = k; } } return { dx, dz, i, j, d: Math.min(dx, dz) };
}
export function hard(x, z) { // paved surface?
  if (!inCity(x, z)) return false; const s = street(x, z); if (s.d < WALK) return true; let i = 0, j = 0; while (i < 8 && x > XL[i + 1]) i++; while (j < 5 && z > ZL[j + 1]) j++; return kind(i, j) !== 'G';
}
export const block = (i, j) => ({ x0: XL[i] + XH[i] + WALK, x1: XL[i + 1] - XH[i + 1] - WALK, z0: ZL[j] + ZH[j] + WALK, z1: ZL[j + 1] - ZH[j + 1] - WALK });
export const LAMP = 28;
const arr = a => `float[${a.length}](${a.map(v => v.toFixed(1)).join()})`;
export const CITY_GL = /* glsl */`
const float XL[${XL.length}]=${arr(XL)};const float XH[${XL.length}]=${arr(XH)};const float ZL[${ZL.length}]=${arr(ZL)};const float ZH[${ZL.length}]=${arr(ZH)};
uniform float uLamps;uniform vec3 uCarP;
vec3 lampPool(vec2 w){if(uLamps<=0.)return vec3(0.);if(w.y<-101.&&w.y>-242.&&abs(w.x-606.)<34.){float px=abs(w.x-606.)-5.,pz=mod(w.y+116.,14.)-7.;float k=w.y>-212.?exp(-(px*px*.05+pz*pz*.022)):.55*exp(-max(0.,abs(w.x-606.)-22.)*.2);return uLamps*vec3(1.,.62,.28)*k*.75;}if(w.x<350.||w.x>1024.||w.y<-112.||w.y>312.)return vec3(0.);
  float ox=1e3,oz=1e3;for(int i=0;i<${XL.length};i++){float o=abs(w.x-XL[i])-XH[i]-.8;if(abs(o)<abs(ox))ox=o;}for(int i=0;i<${ZL.length};i++){float o=abs(w.y-ZL[i])-ZH[i]-.8;if(abs(o)<abs(oz))oz=o;}
  float az=mod(w.y,${LAMP}.)-${LAMP / 2}.,ax=mod(w.x,${LAMP}.)-${LAMP / 2}.;
  float q=exp(-(ox*ox+az*az)*.015)+exp(-(oz*oz+ax*ax)*.015);return uLamps*vec3(1.,.60,.25)*(.86*(1.-exp(-q*1.05))+.05);}
`;
export const CITY_GROUND = /* glsl */`
uniform sampler2D uKind;
float aa(float d){return clamp(.5-d/max(fwidth(d),1e-4),0.,1.);}
float ln(float x,float h){return aa(abs(x)-h);}
// returns 1 inside the paved city; also gives how smooth the surface is
float cityGround(vec2 w,inout vec3 c,inout float gloss){
  float bx=max(max(${XL[0] - XH[0] - WALK}-w.x,w.x-${XL[9] + XH[9] + WALK}),max(${PROM}.-w.y,w.y-${ZL[6] + ZH[6] + WALK}));
  float link=max(max(334.-w.x,w.x-370.),abs(w.y+22.)-6.);if(bx>.5&&link>.5)return 0.;
  float dx=1e3,dz=1e3,cx=0.,cz=0.,hx=6.,hz=6.;int bi=0,bj=0;
  for(int i=0;i<${XL.length};i++){float d=abs(w.x-XL[i])-XH[i];if(d<dx){dx=d;cx=w.x-XL[i];hx=XH[i];}if(w.x>XL[i])bi=i;}
  for(int i=0;i<${ZL.length};i++){float d=abs(w.y-ZL[i])-ZH[i];if(d<dz){dz=d;cz=w.y-ZL[i];hz=ZH[i];}if(w.y>ZL[i])bj=i;}
  if(bx>.5){dx=1e3;dz=link<0.?abs(w.y+22.)-6.:dz;}
  float d=min(dx,dz);float n=fbm(w*.35),g=vn(w*11.),big=vn(w*.06);
  // asphalt: bleached, patched, cracked, sand in the gutters
  vec3 as=mix(vec3(.105,.098,.095),vec3(.165,.150,.135),n*.8+big*.35)*mix(vec3(1.),tx(w,.62,ASPH),.42)*(.93+.14*vn(w*.9));
  vec2 pc=floor(w/vec2(7.,5.));float pt=step(.86,hs(pc))*aa(max(abs(fract(w.x/7.)-.5)-.32,abs(fract(w.y/5.)-.5)-.3)*5.);as*=1.-.26*pt;
  bool vx=dx<0.&&dz>0.,hr=dz<0.&&dx>0.;
  if(vx||hr){float off=vx?cx:cz,hw=vx?hx:hz,al=vx?w.y:w.x,to=vx?dz:dx,side=vx?cx*cz:-cx*cz;
    float worn=.62+.38*smoothstep(.25,.6,vn(w*1.9));float far=step(5.6,to);vec3 wh=vec3(.80,.76,.68),ye=vec3(.80,.50,.10);
    float wear=exp(-pow(abs(abs(off)-hw*.5)-.8,2.)*3.);as*=1.-.10*wear;
    if(hw>7.){as=mix(as,ye,worn*far*(ln(off-.2,.07)+ln(off+.2,.07)));as=mix(as,wh,worn*far*ln(abs(off)-hw*.52,.07)*step(fract(al/7.),.42));}
    else as=mix(as,wh,worn*far*ln(off,.07)*step(fract(al/6.),.45));
    as=mix(as,wh,worn*.8*far*ln(abs(off)-hw+.5,.06));
    float zb=aa(abs(to-2.3)-1.35)*aa(abs(fract(off/1.15)-.5)*1.15-.29);as=mix(as,wh,worn*zb);
    as=mix(as,wh,worn*aa(abs(to-4.7)-.22)*step(0.,side));}
  else if(d<0.){float mh=length(vec2(cx,cz)-vec2(1.9,-1.4));as=mix(as,vec3(.07),aa(mh-.42));as=mix(as,vec3(.19,.17,.15),ln(mh-.36,.03));}
  as=mix(as,c*.92,.62*smoothstep(-1.9,.1,d+.9*fbm(w*1.3)-.5)*smoothstep(.40,.62,vn(w*.14+3.)*.7+.3*vn(w*3.1))+.10*smoothstep(.5,.8,big));
  // pavement
  vec2 tl=abs(fract(w/1.2)-.5);float jt=1.-.20*aa((.5-max(tl.x,tl.y))*1.2-.02);
  vec3 pv=mix(vec3(.50,.43,.34),vec3(.60,.52,.41),hs(floor(w/1.2))*.6+n*.4)*jt*tx2(w,.26,CONC);
  if(w.y<-93.8){float wv=sin(w.x*.62+sin(w.y*1.35)*1.5);pv=mix(vec3(.70,.63,.52),vec3(.20,.24,.25),aa(-wv*.8+.05))*tx(w,.26,CONC);}
  else{vec3 kb=vec3(.70,.64,.54);pv=mix(pv,kb*(.9+.1*g),aa(d-.30));pv*=1.-.45*ln(d-.02,.05);}
  // yards by block kind
  float k=floor(texelFetch(uKind,ivec2(clamp(bi,0,8),clamp(bj,0,5)),0).r*255.+.5);vec3 yd=pv;float yg=0.;
  vec2 bc=vec2((XL[min(bi,8)]+XL[min(bi,8)+1])*.5,(ZL[min(bj,5)]+ZL[min(bj,5)+1])*.5),q=w-bc;
  if(w.y<ZL[0]||w.x<XL[0]||w.x>XL[9]||w.y>ZL[6])yd=pv;else if(k<.5)yd=mix(vec3(.62,.46,.29),vec3(.74,.58,.38),n)*(.92+.12*g);
  else if(k<1.5){vec2 t2=abs(fract(w/2.4)-.5);yd=mix(vec3(.74,.66,.53),vec3(.80,.73,.60),hs(floor(w/2.4)))*(1.-.12*aa((.5-max(t2.x,t2.y))*2.4-.03));}
  else if(k<2.5){float r=length(q),a=atan(q.y,q.x);float ck2=step(.5,fract(r*.36))*.5+step(.5,fract(a*3.8197))*.5;yd=mix(vec3(.72,.61,.46),vec3(.50,.30,.20),step(.4,abs(ck2-.5)))*(.92+.1*g);}
  else if(k<5.5&&k>4.5){float gr=fbm(w*.5);yd=mix(vec3(.13,.20,.045),vec3(.24,.30,.075),gr)*mix(vec3(1.),tx2(w,.5,GRASS),.6);yg=1.;float pa=min(abs(length(q*vec2(1.,1.12))-17.),min(abs(q.x+q.y*.4),abs(q.y-q.x*.5)));yd=mix(yd,vec3(.72,.55,.33)*(.9+.15*g),aa(pa-1.3-.3*vn(w*1.3)));
    if(bi==5&&bj==3){vec2 p=abs(q)-vec2(20.,14.);float b=max(p.x,p.y);if(b<2.){yd=mix(vec3(.10,.24,.05),vec3(.14,.30,.07),step(.5,fract(q.x/8.)))*mix(vec3(1.),tx(w,.6,GRASS),.5);float L=max(ln(b,.09),max(ln(q.x,.08)*aa(b),ln(length(q)-4.,.08)));vec2 bp=vec2(20.-abs(q.x),q.y);L=max(L,ln(max(bp.x-5.,abs(bp.y)-7.),.08)*aa(b));yd=mix(yd,vec3(.86),L);}}}
  else if(k>6.5&&k<7.5){yd=as*1.12;float rw=mod(q.y+7.,14.)-7.;yd=mix(yd,vec3(.8,.76,.68),.8*aa(abs(rw)-5.)*ln(mod(q.x,2.9)-1.45,.06));yd=mix(yd,vec3(.8,.76,.68),.8*ln(rw,.06));}
  else if(k>7.5){vec2 t3=abs(fract(w/6.)-.5);yd=mix(vec3(.34,.31,.27),vec3(.43,.39,.33),hs(floor(w/6.))*.5+n*.5)*(1.-.28*aa((.5-max(t3.x,t3.y))*6.-.04))*(.92+.14*g);yd*=1.-.35*smoothstep(.62,.8,vn(w*.3));if(k<8.5)yd=mix(yd,vec3(.78,.50,.08),.75*ln(mod(q.x,14.)-7.,.09)*step(abs(q.y),22.));}
  else yd*=.92;
  vec3 r=mix(yd,pv,aa(d-${WALK}));r=mix(r,as,aa(d));
  gloss=aa(d)*(1.-pt*.5);float m=max(aa(bx),aa(link));m*=smoothstep(330.,352.,w.x+6.*vn(w*.5));c=mix(c,r,m);return m;}
`;
