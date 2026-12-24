/* Everything after the picture is drawn: soft dark corners where things meet (half size), glow (small chain), a gentle far blur for conversations,
   and one last pass that does exposure, colour, tone curve, edges and dither. Every switch is a plain number, so no quality step ever compiles a shader. */
import * as THREE from 'three';
const VS = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform vec2 px;' + fs, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...u }, depthTest: false, depthWrite: false, toneMapped: false });
export function createPost(renderer) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(geo), sc = new THREE.Scene(); quad.frustumCulled = false; sc.add(quad); sc.matrixWorldAutoUpdate = false;
  const first = mk(`uniform float cut;vec3 f(vec2 o){vec3 c=clamp(texture2D(t,v+o*px).rgb,0.,24.);float l=max(c.r,max(c.g,c.b));return c*(smoothstep(cut,cut+1.6,l)+.02)/(1.+l*.12);}
void main(){gl_FragColor=vec4((f(vec2(0.))*2.+f(vec2(-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.)))/6.,1.);}`, { cut: { value: .95 } });
  const down = mk(`vec3 f(float a,float b){return texture2D(t,v+vec2(a,b)*px).rgb;}void main(){gl_FragColor=vec4(f(0.,0.)*.25+(f(-1.,-1.)+f(1.,-1.)+f(-1.,1.)+f(1.,1.))*.125+(f(-2.,0.)+f(2.,0.)+f(0.,-2.)+f(0.,2.))*.0625,1.);}`);
  const up = mk(`uniform float k;vec3 f(float a,float b){return texture2D(t,v+vec2(a,b)*px).rgb;}void main(){gl_FragColor=vec4((f(0.,0.)*4.+(f(-1.,0.)+f(1.,0.)+f(0.,-1.)+f(0.,1.))*2.+f(-1.,-1.)+f(1.,-1.)+f(-1.,1.)+f(1.,1.))/16.*k,1.);}`, { k: { value: .9 } }); up.blending = THREE.AdditiveBlending; up.transparent = true;
  /* how dark a corner is: a spiral of looks at the depth picture around each point. r: light that gets in, gb: distance, for the blur after it */
  const PACK = 'vec2 pk(float z){z=clamp(z/64.,0.,.9999)*255.;return vec2(floor(z)/255.,fract(z));}float un(vec2 p){return (p.x*255.+p.y)*(64./255.);}';
  const occ = mk(`${PACK}uniform highp sampler2D d;uniform vec4 pr;uniform vec2 nf;uniform float rad;uniform int cnt;
float lz(vec2 p){return nf.x/(nf.y-texture2D(d,p).r);}vec3 at(vec2 p){float z=lz(p);return vec3((p*2.-1.+pr.zw)/pr.xy*z,z);}
void main(){vec3 P=at(v);if(P.z>48.){gl_FragColor=vec4(1.,pk(P.z),1.);return;}
vec3 a=at(v+vec2(px.x,0.))-P,b=P-at(v-vec2(px.x,0.)),e=at(v+vec2(0.,px.y))-P,f=P-at(v-vec2(0.,px.y));vec3 X=abs(a.z)<abs(b.z)?a:b,Y=abs(e.z)<abs(f.z)?e:f;vec3 N=normalize(cross(Y,X));
float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,n=float(cnt);vec2 R=min(rad*pr.xy*.5/P.z,vec2(.16,.16*pr.y/pr.x));mat2 g=mat2(-.73736888,.67549029,-.67549029,-.73736888);vec2 q=vec2(cos(an),sin(an));float s=0.,r2=rad*rad;
for(int i=0;i<12;i++){if(i>=cnt)break;float k=(float(i)+.6)/n;vec3 o=at(v+q*R*k)-P;float vv=dot(o,o),t=max(0.,1.-vv/r2);s+=t*max(0.,dot(o,N)-.006*P.z-.01)/(vv*.8+.012);q=g*q;}
float o=max(0.,1.-s/n*rad*2.9);gl_FragColor=vec4(mix(o,1.,smoothstep(22.,46.,P.z)),pk(P.z),1.);}`, { d: { value: null }, pr: { value: new THREE.Vector4() }, nf: { value: new THREE.Vector2() }, rad: { value: .55 }, cnt: { value: 6 } });
  const smooth = mk(`${PACK}uniform vec2 dir;void main(){vec4 c=texture2D(t,v);float z=un(c.gb),s=c.r*.34,w=.34;for(int i=-2;i<=2;i++){if(i==0)continue;vec4 q=texture2D(t,v+dir*px*float(i));float k=(abs(float(i))>1.5?.12:.21)*max(0.,1.-abs(un(q.gb)-z)/(.05+z*.03));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.gba);}`, { dir: { value: new THREE.Vector2() } });
  /* far blur, half size: alpha is how much a point is out of focus */
  const COC = 'uniform highp sampler2D d;uniform vec2 nf;uniform vec3 fo;float coc(vec2 p){float z=nf.x/(nf.y-texture2D(d,p).r);return clamp((z-fo.x)*fo.y/z,0.,1.);}';
  const far = mk(`${COC}void main(){gl_FragColor=vec4(clamp(texture2D(t,v).rgb,0.,12.),coc(v));}`, { d: { value: null }, nf: { value: new THREE.Vector2() }, fo: { value: new THREE.Vector3() } });
  const disc = mk(`uniform vec2 size;void main(){vec4 c=texture2D(t,v);vec3 s=c.rgb*(c.a+.05);float w=c.a+.05;mat2 g=mat2(-.73736888,.67549029,-.67549029,-.73736888);vec2 q=vec2(1.,0.);for(int i=0;i<16;i++){vec4 b=texture2D(t,v+q*size*sqrt((float(i)+.6)/16.)*max(c.a,.25));float k=b.a+.02;s+=b.rgb*k;w+=k;q=g*q;}gl_FragColor=vec4(s/w,c.a);}`, { size: { value: new THREE.Vector2() } });
  const last = mk(`uniform sampler2D b,ao,fb;uniform float ex,sat,con,bl,vig,spl,as,occ,dof,grain,time;uniform vec3 wb,hiT,loT;${COC}
/* a filmic curve (toe, straight middle, soft shoulder), partly per channel so bright light turns towards white as film does, partly keeping the hue */
vec3 cv(vec3 x){const float m=.20,a=1.02,c=1.25,l=.38;const float l0=(1.-m)*l/a,S0=m+l0,S1=m+a*l0,C2=a/(1.-S1);vec3 w0=1.-smoothstep(vec3(0.),vec3(m),x),w2=step(vec3(m+l0),x),w1=1.-w0-w2;return m*pow(max(x,0.)/m,vec3(c))*w0+(m+a*(x-m))*w1+(1.-(1.-S1)*exp(-C2*(x-S0)))*w2;}
void main(){vec3 c=clamp(texture2D(t,v).rgb,0.,900.);
if(dof>0.){vec4 f=texture2D(fb,v);c=mix(c,f.rgb,smoothstep(.12,.6,coc(v))*dof);}
if(occ>0.){float o=texture2D(ao,v).r,l=dot(c,vec3(.3,.6,.1))*ex;o=mix(1.,o,occ*(1.-.75*smoothstep(.5,2.2,l)));c*=pow(vec3(o),vec3(.92,1.,1.04));}
if(bl>0.)c+=texture2D(b,v).rgb*bl;
c=min(c*ex*wb,vec3(60.));float l=dot(c,vec3(.2126,.7152,.0722));
float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),s=(mx-mn)/(mx+1e-4);float hu=(c.r-c.g)/(c.r-c.b+1e-4),sk=smoothstep(.30,.42,hu)*(1.-smoothstep(.72,.9,hu))*step(c.b,c.g)*(1.-smoothstep(.80,.97,s));/* skin keeps its own colour */
/* strong colours are eased back a little, more so in the dark, the way film and the eye do */
float k=mix(1.+(sat-1.)*(1.25-s*.75),min(sat,1.04),sk*.7)*(1.-.16*s*s*(1.-sk))*mix(.86,1.,smoothstep(.0,.12,l));
c=max(vec3(0.),mix(vec3(l),c,k));
c=max(vec3(1e-5),c);c=.2*pow(c/.2,vec3(con));
float t1=smoothstep(.02,.9,l);c*=mix(vec3(1.),mix(loT,hiT,t1),spl);
float pk=max(c.r,max(c.g,c.b));vec3 h=c/pk*cv(vec3(pk));vec3 p=cv(c);c=mix(p,h,.3);
vec2 q=v-.5;q.x*=mix(1.,as,.35);c*=1.-vig*smoothstep(.12,1.15,dot(q,q)*2.);
c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),c));
float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+time,vec2(.06711056,.00583715))));gl_FragColor=vec4(c+(n-.5)*(1./200.+grain*(1.-l)*step(l,1.)),1.);}`,
    { b: { value: null }, ao: { value: null }, fb: { value: null }, d: { value: null }, nf: far.uniforms.nf, fo: far.uniforms.fo, occ: { value: 0 }, dof: { value: 0 }, grain: { value: 0 }, time: { value: 0 }, ex: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, bl: { value: 1 }, vig: { value: .3 }, spl: { value: 1 }, as: { value: 1 }, wb: { value: new THREE.Vector3(1, 1, 1) }, hiT: { value: new THREE.Vector3(1, 1, 1) }, loT: { value: new THREE.Vector3(1, 1, 1) } });
  let main = null, chain = [], ao = null, blur = null, samples0 = 0; const all = [first, down, up, occ, smooth, far, disc, last], amount = { bloom: 0, occ: 0 };
  const type = THREE.HalfFloatType, o = { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, two = (w, h, opt) => [new THREE.WebGLRenderTarget(w, h, opt), new THREE.WebGLRenderTarget(w, h, opt)], drop = l => { if (l) for (const r of l) r.dispose(); };
  const pass = (m, src, w, h, dst) => { m.uniforms.t.value = src; m.uniforms.px.value.set(1 / w, 1 / h); quad.material = m; renderer.setRenderTarget(dst); renderer.render(sc, cam); };
  return {
    u: last.uniforms, amount, get target() { return main; },
    /* q: { msaa, bloom, div, ao (looks per point, 0 = off), far (blur allowed) } */
    size(w, h, q) {
      const needD = !!(q.ao || q.far), hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1);
      if (!main || main.width !== w || main.height !== h || samples0 !== q.msaa || !!main.depthTexture !== needD) {
        if (main) { main.depthTexture?.dispose(); main.dispose(); } samples0 = q.msaa; main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: q.msaa, resolveDepthBuffer: needD });
        if (needD) { const d = main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; }
      }
      drop(chain); chain = []; if (q.bloom) { let a = w / q.div, b = h / q.div; for (let i = 0; i < 4 && Math.min(a, b) > 6; i++, a /= 2, b /= 2) chain.push(new THREE.WebGLRenderTarget(Math.round(a), Math.round(b), o)); }
      drop(ao); ao = q.ao ? two(hw, hh, { ...o, type: THREE.UnsignedByteType }) : null; occ.uniforms.cnt.value = q.ao || 1;
      drop(blur); blur = q.far ? two(hw, hh, o) : null; last.uniforms.as.value = w / h;
    },
    /* every program is made at once, before it is needed */
    warm() { const m = quad.material, t = renderer.getRenderTarget(); for (const x of all) { quad.material = x; renderer.setRenderTarget(x === last ? null : main); renderer.compile(sc, cam); } quad.material = m; renderer.setRenderTarget(t); },
    /* focus: distance that stays sharp; far: how strong the blur behind it is, 0 = none */
    run(camera, focus = 0, strength = 0) {
      const auto = renderer.autoClear; renderer.autoClear = false; const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const ir = renderer.info.autoReset; renderer.info.autoReset = false; const L = last.uniforms, w = main.width, h = main.height, n = camera.near, f = camera.far;
      far.uniforms.nf.value.set(f * n / (f - n), f / (f - n)); const D = main.depthTexture; L.d.value = far.uniforms.d.value = occ.uniforms.d.value = D;
      L.occ.value = ao ? amount.occ : 0; if (L.occ.value > 0) { const e = camera.projectionMatrix.elements; occ.uniforms.pr.value.set(e[0], e[5], e[8], e[9]); occ.uniforms.nf.value.copy(far.uniforms.nf.value); const a = ao[0], b = ao[1]; pass(occ, null, a.width, a.height, a); smooth.uniforms.dir.value.set(1, 0); pass(smooth, a.texture, a.width, a.height, b); smooth.uniforms.dir.value.set(0, 1); pass(smooth, b.texture, a.width, a.height, a); L.ao.value = a.texture; }
      L.dof.value = blur && strength > .01 ? Math.min(1, strength) : 0; if (L.dof.value > 0) { const a = blur[0], b = blur[1]; far.uniforms.fo.value.set(focus, 1.15, 0); pass(far, main.texture, w, h, a); disc.uniforms.size.value.set(.0085 * h / w, .0085); pass(disc, a.texture, a.width, a.height, b); L.fb.value = b.texture; }
      const glow = chain.length && amount.bloom > .001; L.bl.value = glow ? amount.bloom : 0;
      if (glow) { pass(first, main.texture, w, h, chain[0]); for (let i = 1; i < chain.length; i++) pass(down, chain[i - 1].texture, chain[i - 1].width, chain[i - 1].height, chain[i]); for (let i = chain.length - 1; i > 0; i--) pass(up, chain[i].texture, chain[i].width, chain[i].height, chain[i - 1]); L.b.value = chain[0].texture; }
      pass(last, main.texture, w, h, null); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh; renderer.info.autoReset = ir;
    },
  };
}
