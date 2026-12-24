'use strict';
/* Office Wars engine: a tiny WebGL2 renderer. No libraries.
   Geo builds geometry, Mesh draws many copies of one shape, R draws the frame. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const rgbCache = {};
const rgb = h => rgbCache[h] || (rgbCache[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));

/* ---------- matrices (column-major), taken from a ring so nothing is garbage-collected ---------- */
const matRing = Array.from({ length: 4096 }, () => new Float32Array(16)); let matI = 0;
const newMat = () => matRing[matI++ & 4095];
const setMat = (o, a, b, c, d, e, f, g, h, i, j, k, l, m, n, p, q) => { o[0] = a; o[1] = b; o[2] = c; o[3] = d; o[4] = e; o[5] = f; o[6] = g; o[7] = h; o[8] = i; o[9] = j; o[10] = k; o[11] = l; o[12] = m; o[13] = n; o[14] = p; o[15] = q; return o; };
const mTrans = (x, y, z) => setMat(newMat(), 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1);
const mScale = (x, y, z) => setMat(newMat(), x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1);
const mRotX = a => { const s = Math.sin(a), c = Math.cos(a); return setMat(newMat(), 1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1); };
const mRotY = a => { const s = Math.sin(a), c = Math.cos(a); return setMat(newMat(), c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1); };
const mRotZ = a => { const s = Math.sin(a), c = Math.cos(a); return setMat(newMat(), c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); };
function mMul2(a, b) {
  const o = newMat();
  const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7], a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11], a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
  for (let c = 0; c < 16; c += 4) { const x = b[c], y = b[c + 1], z = b[c + 2], w = b[c + 3]; o[c] = a0 * x + a4 * y + a8 * z + a12 * w; o[c + 1] = a1 * x + a5 * y + a9 * z + a13 * w; o[c + 2] = a2 * x + a6 * y + a10 * z + a14 * w; o[c + 3] = a3 * x + a7 * y + a11 * z + a15 * w; }
  return o;
}
const mMul = (a, b, c, d, e, f) => { let m = mMul2(a, b); if (c) m = mMul2(m, c); if (d) m = mMul2(m, d); if (e) m = mMul2(m, e); if (f) m = mMul2(m, f); return m; };
const mPoint = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
function mPersp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return setMat(newMat(), t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0); }
const mOrtho = (s, n, f) => setMat(newMat(), 1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1);
const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vAdd = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vLen = a => Math.hypot(a[0], a[1], a[2]);
const vNorm = a => { const l = vLen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vLerp = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function mLook(e, dir) {
  const z = vNorm([-dir[0], -dir[1], -dir[2]]), x = vNorm(vCross([0, 1, 0], z)), y = vCross(z, x);
  return setMat(newMat(), x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -vDot(x, e), -vDot(y, e), -vDot(z, e), 1);
}

/* ---------- geometry ---------- */
class Geo {
  constructor() { this.v = []; this.c = []; this.i = []; this.n = 0; this.xf = null; }
  vert(x, y, z, nx, ny, nz, col, tint) {
    if (this.xf) {
      const m = this.xf; [x, y, z] = mPoint(m, x, y, z);
      [nx, ny, nz] = vNorm([m[0] * nx + m[4] * ny + m[8] * nz, m[1] * nx + m[5] * ny + m[9] * nz, m[2] * nx + m[6] * ny + m[10] * nz]);
    }
    this.v.push(x, y, z, nx, ny, nz); this.c.push(col[0] * 255, col[1] * 255, col[2] * 255, tint * 255); return this.n++;
  }
  /* corners go counter-clockwise seen from the front */
  quad(a, b, c, d, col, tint = 0) {
    const n = vNorm(vCross(vSub(b, a), vSub(c, a))), k = rgb(col);
    const s = [a, b, c, d].map(p => this.vert(p[0], p[1], p[2], n[0], n[1], n[2], k, tint));
    this.i.push(s[0], s[1], s[2], s[0], s[2], s[3]); return this;
  }
  /* walls, wood, fabric and metal are told apart by colour, so the plan code stays simple */
  box(x0, y0, z0, x1, y1, z1, col, tint = 0) { if (this.mat && !tint) tint = ((this.mat[col] ?? -1) + 1) / 255;
    const q = (a, b, c, d) => this.quad(a, b, c, d, col, tint);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }
  /* box with rounded corners, centred on cx,cy,cz */
  rbox(cx, cy, cz, w, h, d, r, col, tint = 0, seg = r < .03 ? 0 : 1) { if (this.mat && !tint) tint = ((this.mat[col] ?? -1) + 1) / 255;
    if (!seg || this.low) return this.bevel([cx, cy, cz], [w / 2, h / 2, d / 2], r, rgb(col), tint);
    const half = [w / 2, h / 2, d / 2], inn = half.map(v => Math.max(0, v - r)), k = rgb(col);
    const list = a => { const o = []; for (let s = seg; s >= 0; s--) o.push(-inn[a] - r * Math.tan(s / seg * Math.PI / 4)); for (let s = 0; s <= seg; s++) o.push(inn[a] + r * Math.tan(s / seg * Math.PI / 4)); return o; };
    for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [1, -1]) {
      const A = list(a), B = list(b), base = this.n;
      for (const v of B) for (const u of A) {
        const p = [0, 0, 0]; p[a] = u; p[b] = v; p[c] = s * half[c];
        const q = p.map((x, i) => clamp(x, -inn[i], inn[i])), n = vNorm(vSub(p, q));
        this.vert(cx + q[0] + n[0] * r, cy + q[1] + n[1] * r, cz + q[2] + n[2] * r, n[0], n[1], n[2], k, tint);
      }
      const W = A.length;
      for (let y = 0; y < B.length - 1; y++) for (let x = 0; x < W - 1; x++) {
        const i0 = base + y * W + x, i1 = i0 + 1, i2 = i0 + W, i3 = i2 + 1;
        s > 0 ? this.i.push(i0, i1, i3, i0, i3, i2) : this.i.push(i0, i3, i1, i0, i2, i3);
      }
    }
    return this;
  }
  /* the light version, 44 triangles: one slanted strip per edge, normals flow across it so it still shades round */
  bevel(c, half, r, k, tint) {
    const at = [], inn = half.map(v => Math.max(0, v - r * .78)), id = (a, x, y, z) => at[a * 8 + (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0)];
    for (let a = 0; a < 3; a++) for (let q = 0; q < 8; q++) { const s = [q & 1 ? 1 : -1, q & 2 ? 1 : -1, q & 4 ? 1 : -1], p = s.map((v, i) => c[i] + v * (i === a ? half[i] : inn[i])); at[a * 8 + q] = this.vert(p[0], p[1], p[2], a === 0 ? s[0] : 0, a === 1 ? s[1] : 0, a === 2 ? s[2] : 0, k, tint); }
    const tri = (i, j, l, n) => { const P = v => [this.v[v * 6], this.v[v * 6 + 1], this.v[v * 6 + 2]], N = this.xf ? vAdd(vAdd(P(i), P(j)), P(l)).map((v, x) => v / 3 - mPoint(this.xf, ...c)[x]) : n, A = P(i); vDot(vCross(vSub(P(j), A), vSub(P(l), A)), N) > 0 ? this.i.push(i, j, l) : this.i.push(i, l, j); };
    const g = (a, u, v, x, y, z) => { const o = [0, 0, 0]; o[a] = x; o[u] = y; o[v] = z; return o; };
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const s of [-1, 1]) { const e = (f, y, z) => id(f, ...g(a, u, v, s, y, z)), n = g(a, u, v, s, 0, 0);
      tri(e(a, -1, -1), e(a, 1, -1), e(a, 1, 1), n); tri(e(a, -1, -1), e(a, 1, 1), e(a, -1, 1), n);
      for (const t of [-1, 1]) { const m = g(a, u, v, s, t, 0); tri(e(a, t, -1), e(a, t, 1), e(u, t, 1), m); tri(e(a, t, -1), e(u, t, 1), e(u, t, -1), m); } } }
    for (let q = 0; q < 8; q++) { const s = [q & 1 ? 1 : -1, q & 2 ? 1 : -1, q & 4 ? 1 : -1]; tri(at[q], at[8 + q], at[16 + q], s); }
    return this;
  }
  /* limb: rings of [t along the limb, radius, tint, flatness] */
  tube(rings, seg = 10) {
    const base = this.n;
    rings.forEach(([t, r, tint = 1, ny = 0], j) => { for (let i = 0; i < seg; i++) { const a = i / seg * TAU, l = Math.sqrt(1 - ny * ny); this.vert(Math.sin(a) * r, t, Math.cos(a) * r * 1.06, Math.sin(a) * l, ny, Math.cos(a) * l, [1, 1, 1], tint); if (j) { const q = base + j * seg, k = (i + 1) % seg; this.i.push(q - seg + i, q - seg + k, q + k, q - seg + i, q + k, q + i); } } });
    return this;
  }
  cyl(cx, y0, cz, r0, r1, h, col, tint = 0, seg = 12) {
    const k = rgb(col);
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, b = (i + 1) / seg * TAU, P = (t, r, y) => [cx + Math.sin(t) * r, y, cz + Math.cos(t) * r];
      const p = [P(a, r0, y0), P(b, r0, y0), P(b, r1, y0 + h), P(a, r1, y0 + h)], t = [a, b, b, a];
      const s = p.map((q, j) => this.vert(q[0], q[1], q[2], Math.sin(t[j]), 0, Math.cos(t[j]), k, tint));
      this.i.push(s[0], s[1], s[2], s[0], s[2], s[3]);
      const top = [[cx, y0 + h, cz], p[3], p[2]].map(q => this.vert(q[0], q[1], q[2], 0, 1, 0, k, tint)); this.i.push(...top);
      const bot = [[cx, y0, cz], p[1], p[0]].map(q => this.vert(q[0], q[1], q[2], 0, -1, 0, k, tint)); this.i.push(...bot);
    }
    return this;
  }
}

/* ---------- renderer ---------- */
const R = {
  W: 0, H: 0, scale: 1, lod: 1, near: .06, sunR: 15, sunD: 40, out: 0, SM: 2048, sun: vNorm([0.62, 1, -0.42]), meshes: [], statics: [], env: { top: [.2, .6, .94], hor: [.86, .94, .99], sunC: [.4, .35, .26], amb: [1, 1, 1], night: 0, lamp: 1 },
  init(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return false;
    this.canvas = canvas;
    const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n';
    const prog = (v, f) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const o = gl.createShader(t); gl.shaderSource(o, HEAD + s); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    const VIN = 'layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;layout(location=3) in vec4 m0;layout(location=4) in vec4 m1;layout(location=5) in vec4 m2;layout(location=6) in vec4 m3;layout(location=7) in vec4 ic;\n';
    const LIMB = `
      /* limbs are one bending tube: m0,m1,m2 hold the three joints, m3 the bend axis, and the spare w values a second colour */
      vec3 gP,gN,gC,gL;void place(){gL=m3.w>1.5?vec3(p.x,p.y*.5,p.z):p;
        if(m3.w>1.5){vec3 A=m0.xyz,E=m1.xyz,B=m2.xyz,X=m3.xyz,q,T;float k=.52,s=p.y*2.,th=m3.w*.5-1.;
          if(s<1.-k){q=mix(A,E,s);T=E-A;}else if(s>1.+k){q=mix(E,B,s-1.);T=B-E;}
          else{float u=(s-1.+k)/(2.*k);vec3 a=mix(E,A,k),b=mix(E,B,k);q=mix(mix(a,E,u),mix(E,b,u),u);T=mix(E-a,b-E,u);}
          T=normalize(T);vec3 Z=cross(X,T);gP=q+(X*p.x+Z*p.z)*th;gN=X*n.x+T*n.y+Z*n.z;gC=c.a>.5?ic.rgb:vec3(m0.w,m1.w,m2.w);}
        else{mat4 m=mat4(m0,m1,m2,m3);gP=(m*vec4(p,1.)).xyz;/* stays right when a shape is squashed or leaning */gN=normalize(cross(m1.xyz,m2.xyz)*n.x+cross(m2.xyz,m0.xyz)*n.y+cross(m0.xyz,m1.xyz)*n.z+1e-9);gC=mix(c.rgb,c.rgb*ic.rgb,c.a);}}
`;
    this.pDepth = prog(VIN + LIMB + 'uniform mat4 uVP;void main(){place();gl_Position=uVP*vec4(gP,1.);}', 'void main(){}');
    this.pMain = prog(VIN + LIMB + `uniform mat4 uVP,uSM;uniform float uMat;out vec3 w,N,C,L,LN;out float G,M;out vec3 S;
      void main(){place();vec4 q=vec4(gP,1.);w=gP;N=gN;C=gC;L=gL;LN=n;M=uMat>-.5?uMat:uMat<-1.5?floor(c.a*255.+.5)-1.:-1.;G=ic.a;S=(uSM*q).xyz*.5+.5;gl_Position=uVP*q;}`,
      `in vec3 w,N,C,L,LN;in float G,M;in vec3 S;out vec4 o;uniform highp sampler2DArray uTex;uniform sampler2D uAO;uniform vec3 uEye,uSun;uniform int uMode;uniform sampler2DShadow uShadow;uniform float uPx,uNight,uLamp;uniform vec3 uSunC,uAmb,uHor,uTop;uniform float uOut;
      float shade(vec3 n){vec2 e=abs(S.xy-.5);float edge=smoothstep(.42,.5,max(e.x,e.y));float b=.0009+.0016*(1.-max(dot(n,uSun),0.));float s=0.;
        for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*1.4-.7;s+=texture(uShadow,vec3(S.xy+d*uPx,S.z-b));}return mix(s*.25,1.,edge);}
      /* the ceiling is a grid with a light in every fourth board; this says how much of one a mirrored ray meets */
      float panel(vec3 n,vec3 V,float bl){if(uOut>0.)return 0.;vec3 q=reflect(-V,n);vec3 h=w+q*((3.-w.y)/max(q.y,.03));vec2 e=abs(vec2(mod(h.x+1.2,2.4)-1.2,mod(h.z,2.4)-1.2));return (1.-smoothstep(.27,.32+bl,e.x))*(1.-smoothstep(.27,.32+bl,e.y))*step(.02,q.y);}
      const float SC[11]=float[11](1.1,.55,.3,.42,.6,.9,.6,.22,.4,.3,.5);const float BU[11]=float[11](.05,.10,.30,.42,.06,.03,.35,.30,.03,.34,.10);
      void main(){vec3 n=normalize(N);vec3 V=normalize(uEye-w);vec3 c=C;float d=length(uEye-w),gloss=0.;
        float mt=uMode==1?5.:uMode==3?3.:uMode==4?6.:M;
        if(mt>-.5&&uMode!=2&&G<.5){int i=int(mt+.5);vec3 a=abs(LN);vec2 uv=a.y>a.x&&a.y>a.z?L.xz:a.x>a.z?L.zy:L.xy;vec4 t=texture(uTex,vec3(uv/SC[i],float(i)));float k=1.-smoothstep(5.,16.,d);
          vec2 b=(t.xy-.5)*2.*BU[i]*k;n=normalize(n+(a.y>a.x&&a.y>a.z?vec3(b.x,0.,b.y):a.x>a.z?vec3(0.,b.y,b.x):vec3(b.x,b.y,0.)));c*=mix(1.,t.z*2.,.35+.65*k);gloss=t.w;}
        if(uMode==2){ /* skyline: window bands, then haze */
          float band=step(.45,fract(w.y*.28))*step(abs(n.y),.5);float col=step(.12,fract((w.x+w.z)*.21));c=mix(c,c*vec3(.70,.84,.95),band*col*.75);
          vec3 l=mix(vec3(.62,.73,.86),vec3(1.05,1.02,.96)*(uOut>0.?vec3(.92,.9,.86):uSunC/vec3(.40,.35,.26)*.6+.4),max(dot(n,uSun),0.));l=mix(l,vec3(.13,.17,.30),uNight);c*=l;
          vec2 id=vec2(floor(w.y*.28),floor((w.x+w.z)*.21));float r=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5);c=mix(c,vec3(1.,.80,.46)*(.6+.5*r),band*col*step(.52,r)*uNight);
          o=vec4(mix(c,uHor*.96,(smoothstep(20.,430.,d)*.82+.08)*(1.-.45*uNight)),1.);return;}
        float sh=shade(n);float nl=max(dot(n,uSun),0.);
        vec3 amb=mix(vec3(.80,.84,.90),vec3(.74,.80,.89),n.y*.5+.5)+vec3(.05,.045,.03)*n.x+vec3(.05,.04,.02)*n.z;
        float occ=texture(uAO,vec2((w.x+18.4+N.x*.3)/36.8,(w.z+.4+N.z*.3)/52.8)).r;float ao=uMode==1||uMode==3?mix(.42,1.,occ):mix(mix(.62,1.,occ),1.,smoothstep(0.,1.3,w.y))*(N.y>.5?1.:mix(.88,1.,smoothstep(0.,.5,w.y)));if(N.y<-.5&&uMode!=4)ao*=.72;
        vec2 lp=vec2(mod(w.x+1.2,2.4)-1.2,mod(w.z,2.4)-1.2);ao*=.95+.09*(1.-smoothstep(.2,1.3,length(lp)))*smoothstep(.6,2.6,w.y)*uLamp*step(uOut,0.);
        vec3 l=amb*uAmb*ao+uSunC*nl*sh;vec3 r=c*l;if(gloss>.01){float f=gloss*(.10+.9*pow(1.-max(dot(n,V),0.),4.));r+=vec3(1.,.99,.95)*uLamp*f*panel(normalize(mix(N,n,.4)),V,.12+.03*d)*.75;vec3 hv=normalize(V+vec3(0.,1.,0.));r+=gloss*.10*pow(max(dot(n,hv),0.),36.)*uLamp;}
        vec2 t2=floor(w.xz/.6);float hs=fract(sin(dot(t2,vec2(12.98,78.23)))*43758.5);
        if(uMode==1){ /* vitrified tiles: joints, slight colour drift, a weak reflection of the ceiling panels */
          vec2 g=abs(fract(w.xz/.6)-.5);r*=(.97+.05*hs)*(1.-.16*smoothstep(.484,.494,max(g.x,g.y)));
          float f=.07+.5*pow(1.-max(dot(n,V),0.),3.);r=mix(r,vec3(1.)*uLamp,f*panel(n,V,.05+.02*d)*.7);}
        if(uMode==3){ /* carpet tiles */ r*=.94+.08*hs;}
        if(uMode==4){ /* false ceiling grid */ vec2 g=abs(fract(w.xz/.6)-.5);r*=1.-.14*smoothstep(.482,.492,max(g.x,g.y))*(1.-smoothstep(10.,30.,d));}
        if(uMode==5){ /* outside windows: each pane leans a little, so the sky in it breaks up */
          vec2 id=floor(vec2(L.x+L.z,L.y)/vec2(1.7,1.8));float h1=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5),h2=fract(h1*57.3);vec3 m=normalize(n+vec3(h1-.5,h2*.5-.25,0.)*.09),q=reflect(-V,m);float f=pow(1.-max(dot(m,V),0.),3.);
          vec3 sky=q.y>0.?mix(uHor,uTop,pow(clamp(q.y*1.5,0.,1.),.62)):mix(uHor*.72,vec3(.34,.38,.30),clamp(-q.y*4.,0.,1.));r=mix(c*l*(.85+.3*h2),sky,.26+.6*f);}
        r=mix(r,c*uLamp,G);if(uOut>0.)r=mix(r,uHor*.97,(1.-exp(-max(d-12.,0.)*uOut))*(1.-G*.5));float lu=dot(r,vec3(.3,.59,.11));r=mix(vec3(lu),r,1.1);r=r*(1.06-.10*r)+(r-.5)*.05*(1.-G);o=vec4(max(r,0.),1.);}`);
    this.pSky = prog('out vec2 q;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);q=p;gl_Position=vec4(p,1.,1.);}',
      `in vec2 q;out vec4 o;uniform vec3 uX,uY,uZ,uSun,uTop,uHor,uSunC;uniform float uNight,uCloud;
      float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 d=normalize(uZ+uX*q.x+uY*q.y);float h=max(d.y,0.);
      vec3 c=mix(uHor,uTop,pow(clamp(h*1.5,0.,1.),.62));c=mix(c,uHor*.95,smoothstep(0.,-.12,d.y));vec2 g=floor(d.xz/(abs(d.y)+.3)*90.);float st=fract(sin(dot(g,vec2(41.3,289.1)))*45758.5);c+=step(.996,st)*uNight*step(.05,d.y)*.8;
      if(uCloud>0.&&d.y>.02){vec2 p=d.xz/(d.y+.16);p=vec2(p.x*.9+p.y*.5,p.y*2.1-p.x*.4)*1.3;float k=ns(p)*.5+ns(p*2.3+7.)*.28+ns(p*5.1)*.15+ns(p*11.)*.07;c=mix(c,vec3(1.),smoothstep(.46,.86,k)*uCloud*smoothstep(.02,.22,d.y));}
      float s=max(dot(d,uSun),0.);c+=uSunC*2.6*(1.-uNight)*(pow(s,900.)*2.+pow(s,14.)*.18);o=vec4(c,1.);}`);
    this.pSign = prog('layout(location=0) in vec3 p;layout(location=1) in vec2 uv;uniform mat4 uVP;out vec2 t;void main(){t=uv;gl_Position=uVP*vec4(p,1.);}',
      'in vec2 t;out vec4 o;uniform sampler2D uTex;uniform float uLamp;void main(){o=texture(uTex,t);if(o.a<.02)discard;o.rgb*=.45+.55*uLamp;}');
    this.pGlass = prog('layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;uniform mat4 uVP;out vec3 w,N;out vec4 C;void main(){w=p;N=n;C=c;gl_Position=uVP*vec4(p,1.);}',
      `in vec3 w,N;in vec4 C;out vec4 o;uniform vec3 uEye;uniform float uNight;void main(){vec3 V=normalize(uEye-w);float f=pow(1.-abs(dot(normalize(N),V)),3.);
      float g=(w.x+w.z)*.9+w.y*1.15;float s=smoothstep(.80,.86,sin(g))+.6*smoothstep(.93,.96,sin(g*1.0+.75));
      float a=C.a>.5?C.a*.62:.055+.34*f+.075*s;o=vec4(mix(C.rgb,vec3(1.),.5*s+f*.3)*(1.-.5*uNight),a);}`);
    this.empty = gl.createVertexArray(); this.makeTextures();
    this.makeShadow();
    gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
    const dirty = () => { this.cw = 0; }; addEventListener('resize', dirty); if (window.ResizeObserver) new ResizeObserver(dirty).observe(canvas);
    return true;
  },
  /* eleven tileable surfaces, drawn once at start: normal in rg, colour strength in b, gloss in a */
  makeTextures() {
    const gl = this.gl, N = 256, L = 11, rnd = (a => () => { a = a * 16807 % 2147483647; return a / 2147483647; })(77), out = new Uint8Array(N * N * 4);
    const noise = (fx, fy) => { const g = Float32Array.from({ length: fx * fy }, rnd), o = new Float32Array(N * N); for (let y = 0; y < N; y++) { const v = y / N * fy, j = Math.floor(v), ty = smooth(v - j); for (let x = 0; x < N; x++) { const u = x / N * fx, i = Math.floor(u), tx = smooth(u - i), a = g[j % fy * fx + i % fx], b = g[j % fy * fx + (i + 1) % fx], c = g[(j + 1) % fy * fx + i % fx], d = g[(j + 1) % fy * fx + (i + 1) % fx]; o[y * N + x] = lerp(lerp(a, b, tx), lerp(c, d, tx), ty); } } return o; };
    const mix = (...l) => { const o = new Float32Array(N * N); for (const [n, k] of l) for (let i = 0; i < o.length; i++) o[i] += n[i] * k; return o; }, fn = f => { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = f(x, y); return o; };
    const fine = noise(128, 128), mid = noise(32, 32), big = noise(6, 6), grain = mix([noise(4, 64), .5], [noise(8, 128), .3], [noise(3, 12), .5]), T = Math.PI * 2 / N;
    const defs = [ /* height, colour variation, gloss, bump */
      [grain, i => .80 + grain[i] * .30, .55, 1.2], [mix([fine, .5], [noise(64, 64), .4]), i => .99 + fine[i] * .02, .05, 1], [fn((x, y) => { const a = Math.sin(x * T * 32), b = Math.sin(y * T * 32); return (Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? .5 + .5 * Math.abs(a) : .5 + .5 * Math.abs(b); }), i => .86 + fine[i] * .26, .02, 1], [mix([fine, .7], [mid, .4]), i => .74 + fine[i] * .42 + mid[i] * .10, 0, 1.6],
      [noise(2, 128), i => .93 + fine[i] * .1, .8, .5], [mix([fine, .3], [big, .4]), i => (fine[i] > .86 ? .82 : .97) + big[i] * .07, .6, .4], [fn((x, y) => fine[y * N + x] > .80 ? 0 : .8 + mid[y * N + x] * .2), i => (fine[i] > .84 ? .80 : .975) + mid[i] * .05, 0, 1], [fn((x, y) => .5 + .5 * Math.sin(x * T * 40 + Math.sin(y * T * 40) * 1.2)), i => .93 + fine[i] * .10 + big[i] * .06, .02, .8],
      [mix([mid, .4]), i => .985 + mid[i] * .03, .16, .5], [mix([noise(96, 3), .8], [noise(40, 4), .5]), i => .84 + fine[i] * .14 + mid[i] * .16, .35, 1.4], [mix([fine, .5], [mid, .5]), i => .95 + fine[i] * .08, .5, .8]];
    this.texArr = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, N, N, L);
    defs.forEach(([h, col, gl0, bump], l) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[i], dy = h[(y + 1) % N * N + x] - h[i]; out[i * 4] = clamp(127.5 - dx * bump * 255, 0, 255); out[i * 4 + 1] = clamp(127.5 - dy * bump * 255, 0, 255); out[i * 4 + 2] = clamp(col(i) * 127.5, 0, 255); out[i * 4 + 3] = gl0 * 255 * (.8 + .2 * mid[i]); } gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); });
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.activeTexture(gl.TEXTURE0);
  },
  /* soft contact shadows for the whole floor, worked out once from the furniture */
  setOcclusion(boxes) {
    const gl = this.gl, k = 8, w = Math.round(36.8 * k), h = Math.round(52.8 * k); let a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (const q of boxes) { if (q.y0 > 1.2) continue; const v = q.chair ? .4 : q.y1 > 2 ? 1 : q.y0 > .4 ? .8 : .9; for (let y = Math.max(0, Math.floor((q.z0 + .4) * k)); y < Math.min(h, (q.z1 + .4) * k); y++) for (let x = Math.max(0, Math.floor((q.x0 + 18.4) * k)); x < Math.min(w, (q.x1 + 18.4) * k); x++) a[y * w + x] = Math.max(a[y * w + x], v); }
    for (let p = 0; p < 3; p++) for (const [dx, dy] of [[1, 0], [0, 1]]) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let i = -2; i <= 2; i++) t += a[clamp(y + dy * i, 0, h - 1) * w + clamp(x + dx * i, 0, w - 1)]; b[y * w + x] = t / 5; } [a, b] = [b, a]; }
    const o = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) o[i * 4] = 255 * (1 - clamp(a[i] * .95, 0, 1)); this.aoTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.aoTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, o); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v); gl.activeTexture(gl.TEXTURE0);
  },
  makeShadow() {
    const gl = this.gl; this.sTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.sTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.SM, this.SM);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.sFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  upload(geo) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const bufs = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()]; gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs[1]); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(geo.c.map(Math.round)), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    const small = geo.n < 65536; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[2]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, small ? new Uint16Array(geo.i) : new Uint32Array(geo.i), gl.STATIC_DRAW);
    return { vao, bufs, count: geo.i.length, type: small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
  },
  /* give back what upload() or mesh() took */
  free(m) { if (!m) return; const gl = this.gl; gl.deleteVertexArray(m.vao); for (const b of m.bufs || []) gl.deleteBuffer(b); if (m.buf) gl.deleteBuffer(m.buf); if (m.sh && m.sh !== m) this.free(m.sh); const i = this.meshes.indexOf(m); if (i >= 0) this.meshes.splice(i, 1); },
  /* geometry that never moves */
  addStatic(geo, { mode = 0, glow = 0, cast = true, half = 0 } = {}) { this.statics.push({ ...this.upload(geo), mode, glow, cast, half }); },
  setGlass(geo) { this.glass = this.upload(geo); },
  /* a shape drawn many times per frame */
  /* light: a simpler shape for the shadow map (false = casts no shadow, nothing = the shape itself) */
  mesh(build, mat = -1, light) {
    const gl = this.gl, make = f => { const g = new Geo(); f(g); return this.upload(g); }, m = make(build);
    m.mat = mat; m.cap = 64; m.n = m.nc = 0; m.data = new Float32Array(m.cap * 20); m.buf = gl.createBuffer(); m.sh = light ? make(light) : light === false ? null : m;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferData(gl.ARRAY_BUFFER, m.data.byteLength, gl.DYNAMIC_DRAW);
    for (const v of light ? [m.vao, m.sh.vao] : [m.vao]) { gl.bindVertexArray(v); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(3 + i, 1); } }
    this.meshes.push(m); return m;
  },
  /* does something standing here reach the shadow map? shadowless copies are kept behind the others in the buffer */
  cast: true, inSun(x, z) { const l = this.lv; return !l || (Math.abs(l[0] * x + l[8] * z + l[4] - this.lf[0]) < this.sunR + 1.5 && Math.abs(l[1] * x + l[9] * z + l[5] - this.lf[1]) < this.sunR + 1.5); },
  /* is a ball at this spot inside the picture? view() is told the camera first */
  view(e, d, fov) { const c = this.canvas; if (!this.cw) { this.cw = c.clientWidth; this.ch = c.clientHeight; } const m = mLook(e, d), t = Math.tan(fov / 2), a = t * this.cw / Math.max(1, this.ch); this.eyeM = (this.eyeM || new Float32Array(16)); this.eyeM.set(m); this.ta = a; this.tb = t; this.la = Math.sqrt(1 + a * a); this.lb = Math.sqrt(1 + t * t); const s = this.sun, k = .9 / Math.max(.45, s[1]); this.shx = -s[0] * k; this.shz = -s[2] * k; this.shl = Math.hypot(this.shx, this.shz); },
  sees(x, y, z, r) { const m = this.eyeM, d = -(m[2] * x + m[6] * y + m[10] * z + m[14]); if (d < -r) return false; const u = Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]), v = Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]); return u - d * this.ta < r * this.la && v - d * this.tb < r * this.lb; },
  /* the same for a thing of height h that also throws a shadow */
  shows(x, z, h, r) { return this.sees(x, h / 2, z, r) || (this.inSun(x, z) && this.sees(x + this.shx * h / 1.8, h / 4, z + this.shz * h / 1.8, r + this.shl * h / 1.8)); },
  slot(m) {
    if (m.n === m.cap) { m.cap *= 2; const d = new Float32Array(m.cap * 20); d.set(m.data); m.data = d; m.grow = true; }
    if (!m.n) m.nc = 0; if (!this.cast) return m.n++ * 20;
    const o = m.nc++ * 20, e = m.n++ * 20; if (o !== e) { const d = m.data; for (let i = 0; i < 20; i++) d[e + i] = d[o + i]; } return o;
  },
  put(m, mat, col = '#ffffff', glow = 0) {
    const o = this.slot(m), c = rgb(col), d = m.data; for (let i = 0; i < 16; i++) d[o + i] = mat[i]; d[o + 16] = c[0]; d[o + 17] = c[1]; d[o + 18] = c[2]; d[o + 19] = glow;
    const t = this.tape; if (t && t.n < 40) { const b = t.buf, q = t.n * 20; t.mesh[t.n++] = m; for (let i = 0; i < 20; i++) b[q + i] = d[o + i]; }
  },
  /* people far away are posed a few times a second and replayed in between */
  replay(t) { const b = t.buf; for (let i = 0, q = 0; i < t.n; i++) { const m = t.mesh[i], o = this.slot(m), d = m.data; for (let j = 0; j < 20; j++) d[o + j] = b[q++]; } },
  setSigns(canvas, verts) {
    const gl = this.gl; this.signVao = gl.createVertexArray(); gl.bindVertexArray(this.signVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    this.signN = verts.length / 5; this.tex = gl.createTexture(); this.paintSigns(canvas);
  },
  paintSigns(canvas) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  },
  /* ---- picture quality: 'auto' walks down a ladder of [sharpness, detail distance] when frames are slow, and back up when there is room.
     A step up that turns out too much is taken back and tried again later and later, so the picture never flickers between two sizes.
     If the lowest step is no faster, the limit is not the picture (battery saver, slow processor): sharpness comes back. ---- */
  q: 0, ladder: [[1, 1]], gfx: 'auto',
  setGfx(mode, max, touch, q) {
    this.gfx = mode; const L = []; for (const [k, d] of [[1, 1], [.86, 1], [.74, .86], [.64, .76], [.55, .68], [.47, .6], [.4, .6], [.33, .6]]) { const s = Math.max(Math.min(.65, max), max * k), l = L[L.length - 1]; if (!l || l[0] - s > .04 || l[1] - d > .05) L.push([s, d]); }
    this.ladder = L; if (!this.pc) this.pc = { n: 0, buf: new Float32Array(40), sum: 0, calm: 0, wait: 15, skip: 30, tried: -1, from: -1, lock: 0, lockT: 60 }; if (q !== undefined) this.q = q; this.touch = touch; this.setQ(this.q);
  },
  setQ(q) { const L = this.ladder; this.q = clamp(q | 0, 0, L.length - 1); const [s, d] = this.gfx === 'low' ? [Math.min(L[0][0], .8), .7] : this.gfx === 'high' ? L[0] : L[this.q]; this.scale = s; this.lod = d; this.halfShadow = this.touch || this.gfx === 'low' || (this.gfx === 'auto' && this.q > 1); if (this.pc) { this.pc.n = this.pc.sum = 0; this.pc.skip = 12; } },
  /* call once per frame with the real time since the last one; true when the quality changed */
  pace(raw) {
    const c = this.pc; if (!c || this.gfx !== 'auto') return false; if (raw > .25) { c.n = c.sum = 0; c.skip = 12; return false; } if (c.skip > 0) { c.skip--; return false; }
    c.buf[c.n++] = raw; c.sum += raw; if (c.n < 40) return false;
    c.buf.sort(); let a = 0; for (let i = 0; i < 36; i++) a += c.buf[i]; a /= 36; const t = c.sum, last = this.ladder.length - 1; c.n = c.sum = 0; if (c.lock > 0) { c.lock -= t; return false; }
    if (a > .0205) {
      if (this.q === c.tried) { c.wait = Math.min(c.wait * 2, 300); c.tried = -1; } c.calm = 0; if (c.from < 0) { c.from = this.q; c.a = a; }
      /* a dead even 30 a second looks like a battery saver: one quick look at the lowest step settles it */
      if (this.q < last) { const even = c.from === this.q && Math.abs(a - .0333) < .0008 && c.buf[33] - c.buf[5] < .003; this.setQ(even ? last : this.q + (a > .036 ? 2 : 1)); return true; }
      if (c.a && a > c.a * .88) { const back = c.from; c.from = -1; c.a = 0; c.lock = c.lockT; c.lockT = Math.min(c.lockT * 4, 1200); if (back < last) { this.setQ(back); this.lod = .7; return true; } } return false;
    }
    if (c.from >= 0 && this.q === last && c.from < 3 && last > 3 && a < .0182) { c.from = -1; c.a = 0; this.setQ(3); return true; }
    c.from = -1; c.a = 0; if (a > .0182) { c.calm = 0; return false; }
    c.calm += t; if (this.q === c.tried && c.calm > 20) { c.tried = -1; c.wait = Math.max(15, c.wait / 2); }
    if (this.q > 0 && c.calm > c.wait) { c.calm = 0; c.tried = this.q - 1; this.setQ(this.q - 1); return true; } return false;
  },
  resize() {
    /* asking the page for its size is slow, so only when it may have changed */
    const c = this.canvas; if (!this.cw || (this.tickS & 31) === 0) { this.cw = c.clientWidth; this.ch = c.clientHeight; } const w = Math.max(1, Math.round(this.cw * this.scale)), h = Math.max(1, Math.round(this.ch * this.scale));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } this.W = w; this.H = h;
  },
  identity() { const gl = this.gl; gl.vertexAttrib4f(3, 1, 0, 0, 0); gl.vertexAttrib4f(4, 0, 1, 0, 0); gl.vertexAttrib4f(5, 0, 0, 1, 0); gl.vertexAttrib4f(6, 0, 0, 0, 1); },
  drawInst(u) {
    const gl = this.gl; for (const m of this.meshes) if (m.n) {
      if (u) { gl.uniform1f(u, m.mat); gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, 0, m.n); }
      else if (m.sh && m.nc) { gl.bindVertexArray(m.sh.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.sh.count, m.sh.type, 0, m.nc); }
    }
  },
  frame(eye, dir, fov, focus) {
    const gl = this.gl; this.resize();
    for (const m of this.meshes) if (m.n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
      if (m.grow) { gl.bufferData(gl.ARRAY_BUFFER, m.data.byteLength, gl.DYNAMIC_DRAW); m.grow = false; }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.data, 0, m.n * 20);
    }
    const asp = this.W / this.H, view = mLook(eye, dir), vp = mMul(mPersp(fov, asp, this.near, 700), view); this.vp = Float32Array.from(vp);
    /* sun shadows around the player, snapped to whole texels so edges do not shimmer */
    const half = this.sunR, lv = mLook([0, 0, 0], this.sun.map(v => -v)), f = mPoint(lv, focus[0], focus[1], focus[2]), tx = half * 2 / this.SM; this.lv = (this.lv || new Float32Array(16)); this.lv.set(lv); this.lf = f;
    /* phones redraw the shadow map every other frame */
    this.tickS = (this.tickS || 0) + 1; const fresh = !this.halfShadow || !this.smKeep || this.tickS % 2; if (fresh) this.smKeep = Float32Array.from(mMul(mOrtho(half, -this.sunD, this.sunD), mTrans(-Math.round(f[0] / tx) * tx, -Math.round(f[1] / tx) * tx, -f[2]), lv)); const sm = this.smKeep;
    if (fresh) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sFbo); gl.viewport(0, 0, this.SM, this.SM); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.useProgram(this.pDepth.p); gl.uniformMatrix4fv(this.pDepth.u.uVP, false, sm);
    gl.disable(gl.CULL_FACE); this.identity();
    for (const s of this.statics) if (s.cast && !(s.half && this.hide === s.half)) { const a = s.at; gl.vertexAttrib4f(6, a ? a[0] : 0, a ? a[1] : 0, a ? a[2] : 0, 1); gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, s.count, s.type, 0); }
    this.drawInst(); gl.enable(gl.CULL_FACE); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    /* solids */
    const m = this.pMain.u, E = this.env; gl.useProgram(this.pMain.p); gl.uniformMatrix4fv(m.uVP, false, vp); gl.uniformMatrix4fv(m.uSM, false, sm);
    gl.uniform3fv(m.uEye, eye); gl.uniform3fv(m.uSun, this.sun); gl.uniform1f(m.uPx, 1 / this.SM); gl.uniform3fv(m.uSunC, E.sunC); gl.uniform3fv(m.uAmb, E.amb); gl.uniform3fv(m.uHor, E.hor); gl.uniform1f(m.uNight, E.night); gl.uniform3fv(m.uTop, E.top); gl.uniform1f(m.uOut, this.out); gl.uniform1f(m.uLamp, E.lamp); gl.uniform1i(m.uTex, 1); gl.uniform1i(m.uAO, 2); gl.uniform1f(m.uMat, -2); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.aoTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sTex);
    for (const s of this.statics) { if (s.half && this.hide === s.half) continue; gl.uniform1i(m.uMode, s.mode); gl.vertexAttrib4f(7, 1, 1, 1, s.glow); const a = s.at; gl.vertexAttrib4f(6, a ? a[0] : 0, a ? a[1] : 0, a ? a[2] : 0, 1); gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, s.count, s.type, 0); }
    gl.uniform1i(m.uMode, 0); gl.uniform1f(m.uLamp, 1); this.drawInst(m.uMat);
    /* sky last, only where nothing else was drawn */
    const t = Math.tan(fov / 2), u = this.pSky.u; gl.useProgram(this.pSky.p); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(this.empty);
    gl.uniform3f(u.uX, view[0] * t * asp, view[4] * t * asp, view[8] * t * asp); gl.uniform3f(u.uY, view[1] * t, view[5] * t, view[9] * t); gl.uniform3fv(u.uZ, dir); gl.uniform3fv(u.uSun, this.sun); gl.uniform3fv(u.uTop, E.top); gl.uniform3fv(u.uHor, E.hor); gl.uniform3fv(u.uSunC, E.sunC); gl.uniform1f(u.uNight, E.night); gl.uniform1f(u.uCloud, E.cloud || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.depthFunc(gl.LESS);
    /* lettering and screens, then glass */
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(this.pSign.p); const ga = this.glassAt, vg = ga ? mMul(vp, mTrans(...ga)) : vp; gl.uniformMatrix4fv(this.pSign.u.uVP, false, vp); gl.uniform1f(this.pSign.u.uLamp, E.lamp);
    gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.bindVertexArray(this.signVao); gl.drawArrays(gl.TRIANGLES, 0, this.signN);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.useProgram(this.pGlass.p);
    gl.uniformMatrix4fv(this.pGlass.u.uVP, false, vg); gl.uniform3fv(this.pGlass.u.uEye, ga ? vSub(eye, ga) : eye); gl.uniform1f(this.pGlass.u.uNight, E.night); gl.bindVertexArray(this.glass.vao); gl.drawElements(gl.TRIANGLES, this.glass.count, this.glass.type, 0);
    gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND);
    for (const q of this.meshes) q.n = q.nc = 0;
  },
  /* world point -> CSS pixels; z < 0 means behind the camera */
  project(p) {
    const m = this.vp; if (!m) return { x: 0, y: 0, z: -1 };
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    const k = Math.max(Math.abs(w), .001); if (!this.cw) { this.cw = this.canvas.clientWidth; this.ch = this.canvas.clientHeight; } return { x: (x / k * .5 + .5) * this.cw, y: (.5 - y / k * .5) * this.ch, z: w };
  },
};

