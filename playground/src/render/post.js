/* Everything after the picture is drawn: glow (small half-size chain) and one last pass that does exposure, colour, tone curve, edges and dither. */
import * as THREE from 'three';
const VS = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform vec2 px;' + fs, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...u }, depthTest: false, depthWrite: false, toneMapped: false });
export function createPost(renderer) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(geo), sc = new THREE.Scene(); quad.frustumCulled = false; sc.add(quad); sc.matrixWorldAutoUpdate = false;
  const first = mk(`uniform float cut;vec3 f(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(24.));float l=max(c.r,max(c.g,c.b));return c*(smoothstep(cut,cut+1.6,l)+.02)/(1.+l*.12);}
void main(){gl_FragColor=vec4((f(vec2(0.))*2.+f(vec2(-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.)))/6.,1.);}`, { cut: { value: .95 } });
  const down = mk(`vec3 f(float a,float b){return texture2D(t,v+vec2(a,b)*px).rgb;}void main(){gl_FragColor=vec4(f(0.,0.)*.25+(f(-1.,-1.)+f(1.,-1.)+f(-1.,1.)+f(1.,1.))*.125+(f(-2.,0.)+f(2.,0.)+f(0.,-2.)+f(0.,2.))*.0625,1.);}`);
  const up = mk(`uniform float k;vec3 f(float a,float b){return texture2D(t,v+vec2(a,b)*px).rgb;}void main(){gl_FragColor=vec4((f(0.,0.)*4.+(f(-1.,0.)+f(1.,0.)+f(0.,-1.)+f(0.,1.))*2.+f(-1.,-1.)+f(1.,-1.)+f(-1.,1.)+f(1.,1.))/16.*k,1.);}`, { k: { value: .9 } }); up.blending = THREE.AdditiveBlending; up.transparent = true;
  const last = mk(`uniform sampler2D b;uniform float ex,sat,con,bl,vig,spl,as;uniform vec3 wb,hiT,loT;
/* a filmic curve per channel (toe, straight middle, soft shoulder), eased towards keeping the hue so neon and paint stay colourful */
vec3 cv(vec3 x){const float m=.20,a=1.02,c=1.28,l=.42;const float l0=(1.-m)*l/a,S0=m+l0,S1=m+a*l0,C2=a/(1.-S1);vec3 w0=1.-smoothstep(vec3(0.),vec3(m),x),w2=step(vec3(m+l0),x),w1=1.-w0-w2;return m*pow(max(x,0.)/m,vec3(c))*w0+(m+a*(x-m))*w1+(1.-(1.-S1)*exp(-C2*(x-S0)))*w2;}
void main(){vec3 c=texture2D(t,v).rgb;
#ifdef BLOOM
c+=texture2D(b,v).rgb*bl;
#endif
c=min(c*ex*wb,vec3(60.));float l=dot(c,vec3(.2126,.7152,.0722));
float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),s=(mx-mn)/(mx+1e-4);float hu=(c.r-c.g)/(c.r-c.b+1e-4),sk=smoothstep(.30,.42,hu)*(1.-smoothstep(.72,.9,hu))*step(c.b,c.g)*(1.-smoothstep(.80,.97,s));/* skin keeps its own colour */
c=max(vec3(0.),mix(vec3(l),c,mix(1.+(sat-1.)*(1.25-s*.75),min(sat,1.04),sk*.7)));
c=max(vec3(1e-5),c);c=.2*pow(c/.2,vec3(con));
float t1=smoothstep(.02,.9,l);c*=mix(vec3(1.),mix(loT,hiT,t1),spl);
float pk=max(c.r,max(c.g,c.b));vec3 h=c/pk*cv(vec3(pk));vec3 p=cv(c);c=mix(p,h,.45);
vec2 q=v-.5;q.x*=mix(1.,as,.35);c*=1.-vig*smoothstep(.18,1.05,dot(q,q)*2.);
c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),c));
float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));gl_FragColor=vec4(c+(n-.5)/200.,1.);}`,
    { b: { value: null }, ex: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, bl: { value: 1 }, vig: { value: .3 }, spl: { value: 1 }, as: { value: 1 }, wb: { value: new THREE.Vector3(1, 1, 1) }, hiT: { value: new THREE.Vector3(1, 1, 1) }, loT: { value: new THREE.Vector3(1, 1, 1) } });
  let main = null, chain = [];
  const pass = (m, src, w, h, dst) => { m.uniforms.t.value = src; m.uniforms.px.value.set(1 / w, 1 / h); quad.material = m; renderer.setRenderTarget(dst); renderer.render(sc, cam); };
  return {
    u: last.uniforms, get target() { return main; },
    size(w, h, samples, bloom, div) {
      main?.dispose(); for (const r of chain) r.dispose(); chain = [];
      const type = THREE.HalfFloatType, o = { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
      main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, resolveDepthBuffer: false, samples });
      if (bloom) { let a = w / div, b = h / div; for (let i = 0; i < 5 && Math.min(a, b) > 6; i++, a /= 2, b /= 2) chain.push(new THREE.WebGLRenderTarget(Math.round(a), Math.round(b), o)); }
      const on = chain.length > 0; if (('BLOOM' in (last.defines || {})) !== on) { last.defines = on ? { BLOOM: 1 } : {}; last.needsUpdate = true; } last.uniforms.as.value = w / h;
    },
    run() {
      const auto = renderer.autoClear; renderer.autoClear = false; const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
      if (chain.length) { pass(first, main.texture, main.width, main.height, chain[0]); for (let i = 1; i < chain.length; i++) pass(down, chain[i - 1].texture, chain[i - 1].width, chain[i - 1].height, chain[i]); for (let i = chain.length - 1; i > 0; i--) pass(up, chain[i].texture, chain[i].width, chain[i].height, chain[i - 1]); last.uniforms.b.value = chain[0].texture; }
      pass(last, main.texture, main.width, main.height, null); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh; renderer.info.autoReset = true;
    },
  };
}
