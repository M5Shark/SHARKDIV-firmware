// Photo-real surfaces made with ChatGPT: nine tiling textures in one array, plus cut-out foliage.
import * as THREE from 'three';
const NAMES = ['rock', 'snow', 'sand', 'asphalt', 'grass', 'gravel', 'plaster', 'concrete', 'bark'];
const MEAN = [[.2169, .196, .1708], [.65, .7079, .8004], [.6085, .289, .0761], [.0831, .0826, .0813], [.085, .2726, .016], [.3325, .2475, .1829], [.7621, .682, .5818], [.4298, .4234, .4086], [.1645, .1042, .0704]]; // average linear colour of each
const S = matchMedia('(pointer:coarse)').matches ? 512 : 1024;
const img = (n, k = 0) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => k < 3 ? setTimeout(() => img(n, k + 1).then(ok, no), 400 * (k + 1)) : no(new Error(`could not load the ${n} texture`)); i.src = new URL(`./tex/${n}.webp${k ? '?' + k : ''}`, import.meta.url).href; });
export const tiles = new THREE.DataArrayTexture(new Uint8Array(S * S * 4 * NAMES.length), S, S, NAMES.length);
Object.assign(tiles, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4 });
export const leaf = {};
{ const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true });
  const [T, L] = await Promise.all([Promise.all(NAMES.map(img)), Promise.all(['branch', 'frond', 'leaves', 'tuft', 'lush', 'flowers', 'cloud'].map(async n => [n, await img(n)]))]);
  T.forEach((im, k) => { g.drawImage(im, 0, 0, S, S); tiles.image.data.set(g.getImageData(0, 0, S, S).data, k * S * S * 4); }); tiles.needsUpdate = true;
  for (const [n, im] of L) { // the left edge is solid so trunks, which sample outside the picture, still cast a shadow
    const c = document.createElement('canvas'), w = im.width, h = im.height; c.width = w; c.height = h; const q = c.getContext('2d'); q.drawImage(im, w * .06, 0, w * .94, h); q.fillStyle = '#4a3a28'; q.fillRect(0, 0, w * .025, h);
    const t = leaf[n] = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; } }
export const leafU = u => .06 + u * .94;
// tx() gives colour relative to the texture's own average, so it adds real detail on top of the game's palette
export const TEX_GL = /* glsl */`
uniform highp sampler2DArray uTex;vec3 gX,gY;
const vec3 TM[9]=vec3[9](${MEAN.map(m => `vec3(${m.map(v => v.toFixed(4))})`).join()});
#define ROCK 0
#define SNOW 1
#define SAND 2
#define ASPH 3
#define GRASS 4
#define GRAVEL 5
#define PLAST 6
#define CONC 7
#define BARK 8
vec3 tg(vec2 p,vec2 a,vec2 b,int l){return min(textureGrad(uTex,vec3(p,float(l)),a,b).rgb/TM[l],vec3(2.6));}
vec3 tx(vec2 p,float s,int l){return tg(p*s,gX.xz*s,gY.xz*s,l);}
vec3 tx2(vec2 p,float s,int l){vec2 q=mat2(.8,.6,-.6,.8)*p*s*.19;vec2 a=mat2(.8,.6,-.6,.8)*gX.xz*s*.19,b=mat2(.8,.6,-.6,.8)*gY.xz*s*.19;return tx(p,s,l)*mix(vec3(1.),tg(q,a,b,l),.65);}
vec3 wallT(vec3 p,vec3 n,float s,int l){vec2 k=pow(abs(n.xz)+.001,vec2(5.));k/=k.x+k.y;k=smoothstep(.12,.88,k);vec3 c=vec3(0.);if(k.x>0.)c+=tg(vec2(p.z,-p.y)*s,vec2(gX.z,-gX.y)*s,vec2(gY.z,-gY.y)*s,l)*k.x;if(k.y>0.)c+=tg(vec2(p.x,-p.y)*s,vec2(gX.x,-gX.y)*s,vec2(gY.x,-gY.y)*s,l)*k.y;return c;}
vec3 triT(vec3 p,vec3 n,float s,int l){float k=smoothstep(.55,.8,abs(n.y));vec3 c=vec3(0.);if(k<1.)c+=wallT(p,n,s,l)*(1.-k);if(k>0.)c+=tx(p.xz,s,l)*k;return c;}
`;
