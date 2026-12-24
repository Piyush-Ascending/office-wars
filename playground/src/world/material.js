/* One material for all scenery. Colour, roughness, metal, pattern and glow come with each vertex; patterns are drawn from one noise texture.
   Patterns: 0 plain 1 wood 2 cloth 3 big floor tiles 4 paving 5 plaster 6 rug 7 upright boards 8 soil 9 brushed metal 10 asphalt 11 grass 12 kerb paint */
import * as THREE from 'three';
export function scenery(noise, { baked, extra = {} } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .7, metalness: 0 }); m.defines = { ...m.defines, STANDARD: '', OW_STATIC: 1, ...(baked ? { OW_BAKED: 1, OW_SKYR: baked.skyRange || '1.' } : {}), ...(extra.defines || {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tn: { value: noise }, glowK: m.userData.glow, ...(baked ? { owLampMap: { value: baked.lamp }, owSkyMap: { value: baked.sky } } : {}) });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 c4,q4;varying vec4 vC,vQ;varying vec3 vW,vG;
#ifdef OW_BAKED
attribute vec2 lm;varying vec2 vLm;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
vC=c4;vC.rgb=mix(vC.rgb/12.92,pow((vC.rgb+.055)/1.055,vec3(2.4)),step(vec3(.04045),vC.rgb));vQ=vec4(q4.x/255.,floor(q4.y/20.+.5),q4.z/25.,q4.w);vW=(modelMatrix*vec4(position,1.)).xyz;vG=normal;
#ifdef OW_BAKED
vLm=lm;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vC,vQ;varying vec3 vW,vG;uniform sampler2D tn;uniform float glowK;float pR;
#ifdef OW_BAKED
varying vec2 vLm;uniform sampler2D owLampMap,owSkyMap;
#endif
float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`)
      .replace('#include <color_fragment>', `
{ vec3 b=vC.rgb;pR=vC.a;int P=int(vQ.y+.5);vec3 an=abs(vG);float fw=max(length(dFdx(vW.xz)),length(dFdy(vW.xz)))+1e-4;vec2 uv=an.y>.6?vW.xz:an.x>an.z?vW.zy:vW.xy;
if(P==1){vec2 w=an.y>.6?vW.xz:uv;float r=texture2D(tn,vec2(w.x*.35,w.y*3.2)).g,l=texture2D(tn,vec2(w.x*.9,w.y*14.)).b;b*=.80+.34*r+.14*(l-.5);pR+=.12*(r-.5);}
else if(P==2){float r=texture2D(tn,uv*1.7).r,w=texture2D(tn,uv*9.).b;b*=.86+.20*r+.16*(w-.5);}
else if(P==3){vec2 t=(vW.xz-vec2(-1.,.2))/vec2(1.2,1.2),i=floor(t),f=abs(fract(t)-.5);float g=1.-clamp((.0055-(.5-max(f.x,f.y))*1.2)/fw+.5,0.,1.)*min(1.,.011/fw),k=hh(i);float n=texture2D(tn,vW.xz*.21+k*3.).r,q=texture2D(tn,vW.xz*2.3).g;b*=(.90+.12*k+.20*(n-.5)+.06*(q-.5))*mix(.45,1.,g);pR=mix(.75,.10+.22*n+.05*q,g);}
else if(P==4){vec2 t=vW.xz/vec2(.8,.4);t.x+=.5*mod(floor(t.y),2.);vec2 i=floor(t),f=abs(fract(t)-.5)*vec2(.8,.4);float g=1.-clamp((.006-min(.4-f.x,.2-f.y))/fw+.5,0.,1.)*min(1.,.012/fw),k=hh(i);float n=texture2D(tn,vW.xz*.13).r,q=texture2D(tn,vW.xz*3.1).b;b*=(.88+.20*k+.24*(n-.5)+.16*(q-.5))*mix(.62,1.,g);b=mix(b,b*vec3(1.05,1.0,.94),step(.8,k));pR=.40+.45*smoothstep(.3,.6,n)+.1*q;}
else if(P==5){float n=texture2D(tn,uv*.33).r,q=texture2D(tn,uv*4.).b;b*=.92+.16*n+.07*(q-.5);}
else if(P==6){float w=texture2D(tn,vW.xz*7.).b;vec2 q=vW.xz-vec2(4.7,48.2);float d=length(q/vec2(1.12,1.));float s=smoothstep(.02,.0,abs(fract(d*3.1)-.5)-.17);b=mix(b,mix(vec3(.9,.32,.16),vec3(.95,.62,.10),step(1.9,mod(floor(d*3.1),3.)+.5)),s*step(d,1.32)*.85);b*=.75+.5*w;}
else if(P==7){float t=(an.x>an.z?vW.z:vW.x)/.16,f=abs(fract(t)-.5),k=hh(vec2(floor(t),3.));b*=(.86+.28*k+.2*(texture2D(tn,vec2(t*.7,vW.y*.2)).g-.5))*mix(.35,1.,smoothstep(.5,.46,f));}
else if(P==8){b*=.4+1.2*texture2D(tn,vW.xz*4.).b;}
else if(P==9){b*=.92+.16*texture2D(tn,vec2(uv.x*.6,uv.y*9.)).g;}
else if(P==10){float n=texture2D(tn,vW.xz*.031).r,q=texture2D(tn,vW.xz*.23+.3).g,h=texture2D(tn,vW.xz*2.9).b;float cr=texture2D(tn,vW.xz*.06+.7).r;cr=smoothstep(.012,.0,abs(cr-.5))*smoothstep(.45,.7,n);b*=.80+.30*(n-.5)+.16*(q-.5)+.62*(h-.5)*smoothstep(45.,6.,length(vViewPosition))+.18;b*=1.-.35*cr;float wet=smoothstep(.52,.24,n+.3*(q-.5));pR=mix(.80,.26,wet);b*=1.-.22*wet;}
else if(P==12){float h=texture2D(tn,vW.xz*1.7).g;b*=.82+.3*h;}
diffuseColor.rgb=b; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(pR,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vQ.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vC.rgb*vQ.z*glowK;');
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\nif(int(vQ.y+.5)==3){radiance*=vec3(3.4);}');extra.patch?.(s);
  };
  m.userData.glow = { value: 1 }; m.customProgramCacheKey = () => 'scenery' + (baked ? 1 : 0) + (extra.key || ''); return m;
}
