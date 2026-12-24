/* The sky: gradient, sun or moon, clouds, stars and a far row of towers, all in one shader. The same picture lights the world. */
import * as THREE from 'three';
export const TIMES = {
  day: { dir: [-.48, .74, -.56], sun: '#fff1d6', power: 8.5, top: '#1668d8', mid: '#5fb0f5', hor: '#bfe3fa', glow: '#fff3d0', cloudA: '#ffffff', cloudB: '#a9bfdd', cover: .50, stars: 0, city: '#7fa2c9', lit: .0, gnd: '#6f8a52',
    ex: .74, sky: [.66, .76, .94], lamp: .85, spill: .3, pool: 0, env: .95, rimC: '#bfe0ff', rim: .5, hiT: [1.04, 1.0, .95], loT: [.94, .97, 1.08], key: [1.0, .93, .84], top3: [.90, .90, .94], low3: [.62, .60, .60], out: 1.35, glassEnv: 1, room: false, inSky: 2.6, fill: [.30, .28, .27], night: 0, fogN: 130, fogF: 900 },
  golden: { dir: [-.74, .36, -.56], sun: '#ffb15c', power: 11.5, top: '#3563c4', mid: '#86a6e6', hor: '#ffc26a', glow: '#ffb44f', cloudA: '#ffd8a0', cloudB: '#a06a96', cover: .52, stars: 0, city: '#9a7f9c', lit: .25, gnd: '#7d7746',
    ex: .84, sky: [.60, .54, .60], lamp: 1.0, spill: .6, pool: .15, env: .85, rimC: '#ffc27a', rim: .6, hiT: [1.06, 1.0, .91], loT: [.98, .92, 1.10], key: [1.10, .95, .80], top3: [.74, .64, .56], low3: [.52, .45, .44], out: 1.2, room: false, inSky: 2.0, fill: [.55, .45, .40], night: .3, fogN: 90, fogF: 640 },
  dusk: { dir: [.55, .36, .62], sun: '#ff9a6a', power: 4.2, top: '#0f2a86', mid: '#4f74d8', hor: '#ffa283', glow: '#ff9348', cloudA: '#ffa0a0', cloudB: '#4a58b4', cover: .52, stars: .35, city: '#2f3f86', lit: .72, gnd: '#3a4260',
    ex: 1.1, sky: [.24, .32, .56], lamp: 1.3, spill: 1, pool: 1, env: .8, rimC: '#a99bff', rim: .8, hiT: [1.07, 1.0, .90], loT: [.95, .94, 1.13], key: [1.12, .96, .82], top3: [.66, .54, .46], low3: [.46, .39, .42], out: 1.0, room: true, inSky: 1.3, fill: [.62, .50, .52], night: 1, fogN: 60, fogF: 480 },
  night: { dir: [-.45, .7, -.45], sun: '#8fa8ff', power: 2.8, top: '#050a24', mid: '#101c4e', hor: '#3a2f78', glow: '#5a6ad0', cloudA: '#5a5a9e', cloudB: '#141a42', cover: .46, stars: 1, city: '#141a40', lit: 1, gnd: '#10162c',
    ex: 1.2, sky: [.13, .17, .34], lamp: 1.3, spill: 1, pool: 1.4, env: 1.35, rimC: '#7f8cff', rim: .45, hiT: [1.05, 1.0, .94], loT: [.88, .94, 1.20], key: [1.10, .95, .82], top3: [.64, .52, .45], low3: [.44, .37, .42], out: .9, room: true, inSky: 1.2, fill: [.36, .36, .46], night: 1, fogN: 50, fogF: 420 },
};
export const HAZE = `uniform vec3 hHor,hMid,hGlow,hSun;
vec3 hazeAt(vec3 d){float g=pow(max(0.,dot(normalize(d.xz+1e-5),normalize(hSun.xz+1e-5))*.5+.5),3.);return mix(mix(hMid,hHor,.16),hHor,g)+hGlow*pow(g,6.)*.22;}`;
export function createSky(noise) {
  const col = () => new THREE.Color(), u = { tn: { value: noise }, top: { value: col() }, hMid: { value: col() }, hHor: { value: col() }, hGlow: { value: col() }, hSun: { value: new THREE.Vector3() }, cA: { value: col() }, cB: { value: col() }, sunC: { value: col() }, city: { value: col() }, gnd: { value: col() }, cover: { value: .5 }, stars: { value: 0 }, lit: { value: 0 }, sunP: { value: 1 }, time: { value: 0 }, env: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: true, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}',
    fragmentShader: HAZE + `uniform sampler2D tn;uniform vec3 top,cA,cB,sunC,city,gnd;uniform float cover,stars,lit,sunP,time,env;varying vec3 d;
float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float cl(vec2 p){return texture2D(tn,p*.11+time*.0006).r*.62+texture2D(tn,p*.31-time*.0009).r*.26+texture2D(tn,p*.93).g*.12;}
void main(){vec3 r=normalize(d);float y=r.y;vec3 hz=hazeAt(r);
vec3 c=mix(hz,hMid,smoothstep(-.02,.30,y));c=mix(c,top,smoothstep(.12,.72,y));
float sd=max(0.,dot(r,normalize(hSun)));c+=hGlow*(pow(sd,8.)*.22+pow(sd,64.)*.5)*(1.-env*.5);
if(y>.015){vec2 p=r.xz/(y+.16);float q=cl(p*2.1),a=smoothstep(cover,cover+.20,q)*smoothstep(.015,.16,y);float li=smoothstep(-.06,.10,q-cl((p+normalize(hSun.xz)*.10)*2.1))*.75+.25*pow(sd,2.);
vec3 k=mix(cB,cA,clamp(li,0.,1.));k+=hGlow*pow(sd,10.)*.6;c=mix(c,k,a*.85);
if(stars>0.){vec2 s=r.xz/(1.+y)*70.;vec2 i=floor(s);float h=h1(i);vec2 f=fract(s)-.5-(vec2(h1(i+3.),h1(i+7.))-.5)*.6;c+=vec3(.9,.92,1.)*stars*step(.86,h)*smoothstep(.10,.0,length(f))*(1.-a)*smoothstep(.08,.4,y)*(.5+.5*sin(time*1.7+h*90.))*1.6;}}
c+=sunC*smoothstep(.99955,.9998,sd)*min(sunP,3.)*(1.-env)*3.;
/* two rows of far towers */
if(y<.24&&y>-.04){float az=atan(r.x,r.z);for(int l=0;l<2;l++){float n=l==0?150.:96.,k=az/6.2831853*n+float(l)*.37,i=floor(k),f=fract(k),h=h1(vec2(i,float(l)+2.)),t=(l==0?.028:.012)+h*h*(l==0?.15:.105);float w=.06+.2*h1(vec2(i,9.));if(y<t&&f>w*.5&&f<1.-w*.5){vec3 b=mix(city,hz,l==0?.62:.36);vec2 g=vec2(f*(l==0?9.:12.),y*(l==0?300.:260.));vec2 e=fract(g);float on=step(1.-.42*lit,h1(floor(g)+i*7.))*step(.25,e.x)*step(.35,e.y);b+=mix(vec3(1.,.62,.28),vec3(.55,.75,1.),step(.8,h1(floor(g)+i)))*on*lit*(l==0?.38:.75);c=b;}}}
c=mix(c,env>.5?mix(hz*.6,gnd,smoothstep(0.,-.25,y)):hz,smoothstep(.004,-.03,y));
c*=1.+(h1(gl_FragCoord.xy)-.5)*.012;gl_FragColor=vec4(c,1.);}` });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), mat); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'sky';
  return { mesh, u, set(t) { u.top.value.set(t.top); u.hMid.value.set(t.mid); u.hHor.value.set(t.hor); u.hGlow.value.set(t.glow); u.cA.value.set(t.cloudA); u.cB.value.set(t.cloudB); u.sunC.value.set(t.sun); u.city.value.set(t.city); u.gnd.value.set(t.gnd); u.hSun.value.set(...t.dir).normalize(); u.cover.value = t.cover; u.stars.value = t.stars; u.lit.value = t.lit; u.sunP.value = t.power; } };
}
