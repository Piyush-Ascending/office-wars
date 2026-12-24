/* One material for all scenery. Colour, roughness, metal, pattern and glow come with each vertex; patterns are drawn from one noise texture.
   Patterns: 0 plain 1 wood 2 cloth 3 big floor tiles 4 paving 5 plaster 6 rug 7 upright boards 8 soil 9 brushed metal 10 asphalt 11 grass 12 paint on the ground 13 leather 14 leaves 15 concrete
   A pattern also gives a slope (oS): the surface's fine relief, taken from one relief texture that is worked out from noise at start. */
import * as THREE from 'three'; import { relief } from './noise.js';
/* detail 0 (low quality: no relief, one or two texture reads less) .. 1. May be changed at any time, nothing recompiles. */
const det = { value: 1 }; export const sceneryLook = { get detail() { return det.value; }, set detail(v) { det.value = Math.max(0, Math.min(1, +v || 0)); } };
export const PAT = 16;          /* pattern number * PAT is what a vertex carries, in one byte */
let bumps;
export function scenery(noise, { baked, extra = {} } = {}) {
  bumps ||= relief(); const m = new THREE.MeshStandardMaterial({ roughness: .7, metalness: 0 }); m.defines = { ...m.defines, STANDARD: '', OW_STATIC: 1, ...(baked ? { OW_BAKED: 1, OW_SKYR: baked.skyRange || '1.' } : {}), ...(extra.defines || {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tn: { value: noise }, tr: { value: bumps }, owDet: det, glowK: m.userData.glow, ...(baked ? { owLampMap: { value: baked.lamp }, owSkyMap: { value: baked.sky } } : {}) });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 c4,q4;varying vec4 vC,vQ;varying vec3 vW,vG;
#ifdef OW_BAKED
attribute vec2 lm;varying vec2 vLm;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
vC=c4;vC.rgb=mix(vC.rgb/12.92,pow((vC.rgb+.055)/1.055,vec3(2.4)),step(vec3(.04045),vC.rgb));vQ=vec4(q4.x/255.,floor(q4.y/${PAT}.+.5),q4.z/25.,q4.w);vW=(modelMatrix*vec4(position,1.)).xyz;vG=normal;
#ifdef OW_BAKED
vLm=lm;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vC,vQ;varying vec3 vW,vG;uniform sampler2D tn,tr;uniform float glowK,owDet;float pR;vec2 oS=vec2(0.);vec3 oT=vec3(1.,0.,0.),oB=vec3(0.,0.,1.);
#ifdef OW_BAKED
varying vec2 vLm;uniform sampler2D owLampMap,owSkyMap;
#endif
float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec2 gr(vec2 p){return texture2D(tr,p).rg*2.-1.;}
vec2 wv(vec2 p){return texture2D(tr,p).ba*2.-1.;}
/* edges of a slab fall away towards its joint: f from the middle -.5..z, sz size in metres, w width of the fall */
vec2 lip(vec2 f,vec2 sz,float w,float fw){vec2 e=(.5-abs(f))*sz;return -sign(f)*smoothstep(vec2(w),vec2(w*.25),e)*clamp(w*1.6/fw-.4,0.,1.);}`)
      .replace('#include <color_fragment>', `
{ vec3 b=vC.rgb;pR=vC.a;int P=int(vQ.y+.5);vec3 an=abs(vG);float fw=max(length(dFdx(vW.xz)),length(dFdy(vW.xz)))+1e-4,dist=length(vViewPosition);vec2 uv;if(an.y>.6)uv=vW.xz;else if(an.x>an.z){uv=vW.zy;oT=vec3(0.,0.,1.);oB=vec3(0.,1.,0.);}else{uv=vW.xy;oB=vec3(0.,1.,0.);}
float dk=owDet*smoothstep(26.,7.,dist);bool D=dk>.01;
if(P==1){vec2 w=uv;float r=texture2D(tn,vec2(w.x*.35,w.y*3.2)).g,l=texture2D(tn,vec2(w.x*.9,w.y*14.)).b;b*=.74+.38*r+.22*(l-.5);b=mix(b,b*vec3(1.06,.98,.88),r);pR+=.22*(r-.5)+.10*(l-.5);if(D)oS=gr(vec2(w.x*.5,w.y*7.))*vec2(.03,.22);}
else if(P==2){float r=texture2D(tn,uv*1.7).r,w=texture2D(tn,uv*9.).b;b*=.84+.24*r+.16*(w-.5);if(D){oS=wv(uv*5.)*.55+gr(uv*.8)*.14;b*=1.+.28*(oS.x+oS.y)*dk;}}
else if(P==3){vec2 t=(vW.xz-vec2(-1.,.2))/vec2(1.2,1.2),i=floor(t),q0=fract(t)-.5,f=abs(q0);float g=1.-clamp((.0045-(.5-max(f.x,f.y))*1.2)/fw+.5,0.,1.)*min(1.,.009/fw),k=hh(i);float n=texture2D(tn,vW.xz*.21+k*3.).r,q=texture2D(tn,vW.xz*2.3).g;b*=(.90+.08*k+.26*(n-.5)+.10*(q-.5))*mix(.5,1.,g);pR=mix(.8,.17+.26*n+.10*q,g);if(D){float v=texture2D(tn,vW.xz*5.7).b;float pit=smoothstep(.30,.20,v);b*=1.-.22*pit*dk;pR+=.25*pit*dk;oS=gr(vW.xz*.45)*.025+gr(vW.xz*3.)*.03+lip(q0,vec2(1.2),.010,fw)*.5+(vec2(k,hh(i+7.))-.5)*.012;}}
else if(P==4){vec2 t=vW.xz/vec2(.8,.4);t.x+=.5*mod(floor(t.y),2.);vec2 i=floor(t),q0=fract(t)-.5,f=abs(q0)*vec2(.8,.4);float g=1.-clamp((.006-min(.4-f.x,.2-f.y))/fw+.5,0.,1.)*min(1.,.012/fw),k=hh(i);float n=texture2D(tn,vW.xz*.13).r,q=texture2D(tn,vW.xz*3.1).b;b*=(.84+.24*k+.26*(n-.5)+.20*(q-.5))*mix(.55,1.,g);b=mix(b,b*vec3(1.06,1.0,.92),step(.7,k));pR=.52+.32*smoothstep(.3,.6,n)+.12*q;if(D)oS=gr(vW.xz*1.9)*.26+lip(q0,vec2(.8,.4),.016,fw)*.7+(vec2(k,hh(i+7.))-.5)*.05;}
else if(P==5){float n=texture2D(tn,uv*.33).r,q=texture2D(tn,uv*4.).b;b*=.90+.18*n+.08*(q-.5);pR+=.12*(n-.5);if(D)oS=gr(uv*1.3)*.16+gr(uv*.35)*.05;}
else if(P==6){float w=texture2D(tn,vW.xz*7.).b;vec2 q=vW.xz-vec2(4.7,48.2);float d=length(q/vec2(1.12,1.));float s=smoothstep(.02,.0,abs(fract(d*3.1)-.5)-.17);b=mix(b,mix(vec3(.24,.060,.036),vec3(.42,.30,.17),step(1.9,mod(floor(d*3.1),3.)+.5)),s*step(d,1.32)*.85);b*=.72+.5*w;if(D){oS=wv(vW.xz*3.)*.7;b*=1.+.3*(oS.x+oS.y)*dk;}}
else if(P==7){float t=(an.x>an.z?vW.z:vW.x)/.16,f0=fract(t)-.5,f=abs(f0),k=hh(vec2(floor(t),3.)),l=texture2D(tn,vec2(t*.7,vW.y*.2)).g;b*=(.82+.32*k+.3*(l-.5))*mix(.35,1.,smoothstep(.5,.46,f));pR+=.2*(l-.5)+.08*k;if(D){oS=gr(vec2(uv.x*7.,uv.y*.5)).xy*vec2(.2,.03);oS.x-=sign(f0)*smoothstep(.40,.48,f)*.7;}}
else if(P==8){b*=.4+1.2*texture2D(tn,vW.xz*4.).b;if(D)oS=gr(vW.xz*2.5)*.9;}
else if(P==9){float l=texture2D(tn,vec2(uv.x*.6,uv.y*9.)).g;b*=.90+.20*l;pR+=.22*(l-.5);if(D)oS=gr(vec2(uv.x*.4,uv.y*12.))*vec2(.02,.14);}
else if(P==10){vec2 w=vW.xz;float n=texture2D(tn,w*.031).r,q=texture2D(tn,w*.23+.3).g,cr=0.,h=.5,g2=.5;vec2 pc=floor(w/vec2(9.,5.)),pf=abs(fract(w/vec2(9.,5.))-.5)*vec2(9.,5.);float rep=step(.88,hh(pc))*step(pf.x,2.6)*step(pf.y,1.3);if(owDet>.01){h=texture2D(tn,w*2.3).b;g2=texture2D(tn,w*.83).b;cr=texture2D(tn,w*.06+.7).r;cr=smoothstep(.010,.001,abs(cr-.5))*smoothstep(.45,.70,n);}float nr=smoothstep(60.,8.,dist);
b*=.94+.50*(n-.5)+.30*(q-.5)+(1.05*(h-.5)+.95*(g2-.5))*nr;b*=mix(vec3(.80,.90,.99),vec3(.85,.90,.94),n);b*=1.-.38*cr;b*=1.-.22*rep;float sl=min(abs(pf.x-2.6)+20.*step(1.3,pf.y),abs(pf.y-1.3)+20.*step(2.6,pf.x));b*=1.-.35*step(.88,hh(pc))*smoothstep(.05+fw,.02,sl);float wet=smoothstep(.44,.20,n+.3*(q-.5));pR=mix(.84,.36,wet)+.16*(h-.5)-.08*rep;b*=1.-.20*wet;if(D)oS=(gr(w*2.6)*.75+gr(w*.8)*.18)*(1.-.6*wet);}
else if(P==12){float h=texture2D(tn,vW.xz*1.7).g,w=texture2D(tn,vW.xz*.7+.2).b;b*=(.80+.3*h)*(1.-.35*smoothstep(.62,.80,w));if(D)oS=gr(vW.xz*4.3)*.30;}
else if(P==13){float r=texture2D(tn,uv*1.3).r,w=texture2D(tn,uv*4.).a;b*=.78+.34*r+.20*(w-.5);pR+=.20*(.5-r)+.12*(w-.5);if(D){oS=gr(uv*2.6)*.34+gr(uv*.7)*.12;b*=1.-.25*smoothstep(.2,.7,length(oS)*2.)*dk;}}
else if(P==14){float r=texture2D(tn,vW.xz*1.1+vW.y*.7).r,w=texture2D(tn,vW.xy*6.).b;b*=.66+.62*r;b=mix(b,b*vec3(1.30,1.08,.62),smoothstep(.52,.74,r)*.6);pR+=.25*(w-.5);if(D)oS=gr(uv*5.)*.28;}
else if(P==15){float n=texture2D(tn,uv*.17).r,q=texture2D(tn,vec2(uv.x*.9,uv.y*.35)).g;b*=.82+.30*n+.16*(q-.5);pR+=.16*(.5-n);if(owDet>.01){float v=texture2D(tn,uv*3.3).b,pit=smoothstep(.27,.17,v);b*=1.-.35*pit*dk;if(D)oS=gr(uv*1.1)*.17;}}
oS*=dk;
#ifdef OW_BAKED
b*=1.+clamp(dot(oS,vec2(.55,-.6)),-.35,.35); /* baked light has no direction left, so relief also shades a little by itself */
#endif
diffuseColor.rgb=b; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(dot(oS,oS)>1e-6)normal=normalize(normal-(viewMatrix*vec4(oT*oS.x+oB*oS.y,0.)).xyz);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(pR,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vQ.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vC.rgb*vQ.z*glowK;');
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\nif(int(vQ.y+.5)==3){radiance*=vec3(2.6);}');extra.patch?.(s);
  };
  m.userData.glow = { value: 1 }; m.customProgramCacheKey = () => 'scenery' + (baked ? 1 : 0) + (extra.key || ''); return m;
}
