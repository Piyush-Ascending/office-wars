/* Marks above heads (anger, "!", "?", zz, sparks, heart, drop, laugh, note, bulb, star) and the steam from ears.
   All of them are camera-facing squares from one small self-drawn atlas, in one draw. */
import * as THREE from 'three';
const CELLS = ['anger', 'bang', 'ask', 'zz', 'spark', 'heart', 'drop', 'laugh', 'note', 'bulb', 'star', 'puff'], C = 128, GRID = 4, MAX = 96, PUFFS = 72, INK = '#1d1926', RED = '#ff3b30', YEL = '#ffc51f', FARD = 17;
const TAU = Math.PI * 2;
function atlas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = C * GRID; const g = cv.getContext('2d'); g.lineJoin = g.lineCap = 'round';
  /* every sign: a thick dark edge first, then the colour, so it reads on a white wall and at night */
  const sign = (path, fill, edge = 20) => { const p = new Path2D(path); g.strokeStyle = INK; g.lineWidth = edge; g.stroke(p); g.fillStyle = fill; g.fill(p); }, line = (path, col, w, edge = 16) => { const p = new Path2D(path); g.strokeStyle = INK; g.lineWidth = w + edge; g.stroke(p); g.strokeStyle = col; g.lineWidth = w; g.stroke(p); }, shine = (path, w = 6) => { g.strokeStyle = '#fff'; g.lineWidth = w; g.stroke(new Path2D(path)); };
  const DRAW = {
    anger() { for (const pass of [[27, INK], [14, RED]]) for (let i = 0; i < 4; i++) { g.save(); g.translate(64, 64); g.rotate(i * Math.PI / 2 + .16); g.strokeStyle = pass[1]; g.lineWidth = pass[0]; g.beginPath(); g.moveTo(-44, -15); g.quadraticCurveTo(-15, -15, -15, -44); g.stroke(); g.restore(); } },
    bang() { sign('M50 18Q64 10 80 18L72 72Q66 78 59 72ZM55 98a11 11 0 1022 0a11 11 0 10-22 0', YEL); shine('M60 24L62 50'); },
    ask() { line('M42 42Q44 18 66 18Q90 20 88 42Q87 56 72 62Q64 66 64 78', '#fff', 16); g.fillStyle = INK; g.beginPath(); g.arc(64, 105, 17, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 105, 9, 0, TAU); g.fill(); },
    zz() { line('M18 62h34L20 104h36', '#bfe3ff', 11); line('M68 20h38L70 66h40', '#fff', 13); },
    spark() { line('M64 88V52M30 98L14 66M98 98L114 66M46 60L36 26M82 60L92 26', YEL, 13); },
    heart() { sign('M64 108C22 78 14 56 20 40C28 20 54 20 64 42C74 20 100 20 108 40C114 56 106 78 64 108Z', '#ff5c8a'); shine('M36 44Q38 36 46 35', 8); },
    drop() { sign('M70 14C88 46 98 62 98 80A30 30 0 0138 80C38 62 54 46 70 14Z', '#59c2ff'); shine('M50 80Q52 94 62 98', 7); },
    laugh() { g.fillStyle = INK; g.beginPath(); g.arc(64, 64, 55, 0, TAU); g.fill(); g.fillStyle = YEL; g.beginPath(); g.arc(64, 64, 47, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(new Path2D('M32 54Q42 38 52 54M76 54Q86 38 96 54')); const p = new Path2D('M32 68H96C94 104 34 104 32 68Z'); g.fillStyle = INK; g.fill(p); g.save(); g.clip(p); g.fillStyle = '#ff5c6c'; g.beginPath(); g.ellipse(64, 100, 20, 13, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(34, 66, 60, 10); g.restore(); g.fillStyle = '#59c2ff'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(64 + s * 45, 66, 8, 13, s * .5, 0, TAU); g.fill(); } },
    note() { line('M50 92V30L98 20V80', '#c9b3ff', 11); g.fillStyle = INK; for (const [x, y] of [[40, 94], [88, 82]]) { g.beginPath(); g.ellipse(x, y, 22, 17, -.3, 0, TAU); g.fill(); } g.fillStyle = '#c9b3ff'; for (const [x, y] of [[40, 94], [88, 82]]) { g.beginPath(); g.ellipse(x, y, 14, 10, -.3, 0, TAU); g.fill(); } line('M50 38L98 28', '#c9b3ff', 11, 0); },
    bulb() { sign('M64 12C38 12 26 32 28 50C30 66 46 72 48 90H80C82 72 98 66 100 50C102 32 90 12 64 12Z', YEL); g.fillStyle = INK; g.fillRect(44, 86, 40, 30); g.fillStyle = '#efe7d6'; g.fillRect(51, 92, 26, 7); g.fillRect(54, 104, 20, 7); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(new Path2D('M56 86L52 58L64 66L76 58L72 86')); shine('M40 46Q40 32 52 26', 6); },
    star() { sign('M64 8C68 46 78 58 118 64C78 70 68 82 64 120C60 82 50 70 10 64C50 58 60 46 64 8Z', '#fff3a8', 14); },
    puff() { const b = (x, y, r, a) => { const q = g.createRadialGradient(x, y, r * .1, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.72, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }; for (const [x, y, r] of [[64, 64, 42], [36, 70, 28], [92, 68, 29], [52, 40, 28], [80, 42, 26], [60, 92, 26]]) b(x, y, r, .95); },
  };
  CELLS.forEach((k, i) => { g.save(); g.beginPath(); g.rect(i % GRID * C, (i / GRID | 0) * C, C, C); g.clip(); g.translate(i % GRID * C, (i / GRID | 0) * C); DRAW[k](); g.restore(); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; return t;
}
/* how a sign moves while it is up: writes s.x, s.y (stretch), s.r (turn), s.u, s.v (shift in its own size), s.a */
const MOVE = {
  anger(s, t) { const b = Math.pow(Math.max(0, Math.sin(t * 9)), 2); s.x = s.y = 1 + b * .22; s.r = Math.sin(t * 9) * .10; },
  bang(s, t) { const b = Math.abs(Math.sin(t * 8)) * Math.exp(-t * 2.2); s.v = b * .55; s.y = 1 + b * .25; s.x = 1 - b * .15; }, ask(s, t) { s.r = Math.sin(t * 3.4) * .24; s.v = Math.sin(t * 3.4) * .04; },
  zz(s, t) { const u = t / 2.4 % 1; s.u = .10 + u * .45 + Math.sin(u * 7) * .08; s.v = u * .75 - .15; s.x = s.y = .55 + u * .6; s.a = Math.min(1, u * 6, (1 - u) * 3.2); s.r = Math.sin(u * 6) * .14; },
  spark(s, t) { const u = t * 1.9 % 1, b = Math.sin(Math.min(1, u * 1.7) * Math.PI); s.x = .92 + b * .20; s.y = .82 + b * .38; }, heart(s, t) { const u = t * 1.5 % 1, b = Math.exp(-u * 7) + .7 * Math.exp(-Math.max(0, u - .2) * 9) * (u > .2 ? 1 : 0); s.x = s.y = 1 + b * .20; s.v = Math.sin(t * 2) * .05; s.r = Math.sin(t * 1.7) * .10; },
  drop(s, t) { const u = t * .8 % 1; s.v = .16 - u * u * .42; s.y = 1 + u * .16; s.a = Math.min(1, u * 8, (1 - u) * 5); }, laugh(s, t) { s.r = Math.sin(t * 15) * .16; s.v = Math.abs(Math.sin(t * 11)) * .10; },
  note(s, t) { s.r = Math.sin(t * 6) * .24; s.u = Math.sin(t * 3) * .16; s.v = Math.abs(Math.sin(t * 6)) * .12; }, bulb(s, t) { s.x = s.y = 1 + Math.exp(-t * 3) * Math.sin(t * 16) * .2; s.v = Math.sin(t * 2.6) * .03; },
  star(s, t) { const b = Math.sin(t * 4.2); s.r = t * .7; s.x = s.y = .86 + b * .18; },
};
const SIZE = { zz: .30, spark: .30, laugh: .27, star: .23, anger: .27 }, SHIFT = { anger: [.15, -.045], drop: [.17, -.13], star: [.17, -.05], zz: [.10, 0], bang: [.05, 0], ask: [.07, 0] }, LONG = { zz: 1, heart: 1, note: 1 };

export function createMarks(scene) {
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
  const at = new Float32Array(MAX * 4), sh = new Float32Array(MAX * 4), ex = new Float32Array(MAX * 4), attr = (n, a) => { const b = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, b); return b; }, aAt = attr('iAt', at), aSh = attr('iShape', sh), aEx = attr('iMore', ex); /* iAt: place, size. iShape: stretch x y, turn, alpha. iMore: shift x y in metres, cell, smallest height as a part of the screen */
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: atlas() } },
    vertexShader: `attribute vec4 iAt,iShape,iMore;varying vec2 u;varying vec2 k;void main(){vec4 m=viewMatrix*vec4(iAt.xyz,1.);float d=max(.05,-m.z);
float grow=iMore.w>0.?clamp(iMore.w*2.*d/(iAt.w*projectionMatrix[1][1]),1.,2.6):1.;float c=cos(iShape.z),s=sin(iShape.z);vec2 p=position.xy*iShape.xy;p=mat2(c,s,-s,c)*p;if(iMore.w>0.)p.y+=.5;
m.xy+=p*iAt.w*grow+iMore.xy;m.xyz*=1.-min(.10/d,.5)*step(.0001,iMore.w);gl_Position=projectionMatrix*m;float q=iMore.z;u=(vec2(mod(q,${GRID}.),floor(q/${GRID}.))+vec2(uv.x,1.-uv.y)*.984+.008)/${GRID}.;k=vec2(iShape.w,iMore.w>0.?1.12:.98);}`,
    fragmentShader: 'uniform sampler2D t;varying vec2 u;varying vec2 k;void main(){vec4 c=texture2D(t,u);float a=c.a*k.x;if(a<.004)discard;gl_FragColor=vec4((k.y<1.?vec3(k.y):c.rgb*k.y)*a,a);}' });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'fx'; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; scene.add(mesh);
  const list = [], puffs = Array.from({ length: PUFFS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, s: 1, r: 0 })), P = new THREE.Vector3(), Q = new THREE.Vector3(), s = { x: 1, y: 1, r: 0, u: 0, v: 0, a: 1 }; let next = 0;
  const headUp = (o, y, out, x = 0) => { o.char.bones.head.updateWorldMatrix(true, false); return out.set(x, y, 0).applyMatrix4(o.char.bones.head.matrixWorld); };
  return {
    mesh, get count() { return geo.instanceCount; },
    /* one slot for each person: { char, kind, age, left, off, steam } */
    add(char) { const o = { char, kind: null, age: 0, left: 0, off: 0, steam: 0, due: 0, beat: 0 }; list.push(o); return o; }, remove(o) { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1); },
    show(o, kind, secs) { if (!kind) { o.left = Math.min(o.left, 0); return; } if (o.kind === kind && o.left > 0) { o.left = Math.max(o.left, secs); return; } o.kind = kind; o.age = 0; o.off = 0; o.left = secs; },
    tick(dt) {
      for (const o of list) { if (o.kind) { o.age += dt; o.left -= dt; if (o.left <= 0) { o.off += dt; if (o.off > .16) o.kind = null; } else o.off = 0; } if (o.steam > 0) o.steam -= dt; }
      for (const p of puffs) if (p.on) { p.t += dt; if (p.t > p.life) { p.on = false; continue; } const k = Math.exp(-3.4 * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k + .9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * p.w; }
      /* whistle: two short blasts, one long */
      for (const o of list) if (o.steam > 0 && o.seen) { o.beat = (o.beat + dt) % 1.5; const blow = o.beat < .28 || o.beat > .42 && o.beat < .70 || o.beat > .84; o.due -= dt; if (blow && o.due <= 0) { o.due = .055; for (const e of [-1, 1]) { const p = puffs[next = (next + 1) % PUFFS]; headUp(o, .235, P, e * .235); headUp(o, .262, Q, e * .43); Q.sub(P); const l = Q.length() || 1, v = 1.5 + Math.random() * .7; Object.assign(p, { on: true, x: P.x, y: P.y, z: P.z, vx: Q.x / l * v, vy: Q.y / l * v + .18, vz: Q.z / l * v, t: 0, life: .55 + Math.random() * .25, s: .8 + Math.random() * .5, r: Math.random() * 6, w: (Math.random() - .5) * 3 }); } } }
    },
    /* writes everything that is up; call after everybody has their pose for this frame */
    draw(cam, tall) {
      let n = 0; const put = (x, y, z, size, sx, sy, r, a, u, v, cell, min) => { if (n >= MAX || a < .01) return; const i = n++ * 4; at[i] = x; at[i + 1] = y; at[i + 2] = z; at[i + 3] = size; sh[i] = sx; sh[i + 1] = sy; sh[i + 2] = r; sh[i + 3] = a; ex[i] = u; ex[i + 1] = v; ex[i + 2] = cell; ex[i + 3] = min; }, X = cam.position;
      for (const p of puffs) if (p.on) { const u = p.t / p.life, k = .05 + .20 * (1 - (1 - u) * (1 - u)); put(p.x, p.y, p.z, k * p.s, 1, 1, p.r, Math.min(1, p.t * 30) * (1 - u) ** .8 * .95, 0, 0, 11, 0); }
      for (const o of list) {
        const c = o.char, b = c.object.position; o.seen = c.object.visible && !(c.flush?.z > .5) && !o.hide; if (!o.kind || !o.seen) continue; const d = Math.hypot(b.x - X.x, b.z - X.z) * Math.tan(cam.fov * .00873) / .577; if (d > FARD) continue;
        headUp(o, (c.top || 1.6) - 1 + .025, P); const near = Math.hypot(P.x - X.x, P.y - X.y, P.z - X.z), sc = c.object.scale.y || 1; s.x = s.y = s.a = 1; s.r = s.u = s.v = 0; MOVE[o.kind]?.(s, o.age);
        /* pops up tall and thin, lands flat, settles; shrinks away */
        const t = o.age, e = 1 - Math.exp(-t * 11) * Math.cos(t * 21), q = Math.exp(-t * 9) * Math.sin(t * 21) * .38, off = o.left <= 0 ? Math.max(0, 1 - o.off / .16) : 1, a = Math.min(1, t * 20) * s.a * Math.min(1, (FARD - d) / 2.5) * Math.min(1, Math.max(0, (near - .55) * 3)), size = SIZE[o.kind] || .25, m = SHIFT[o.kind] || [0, 0];
        put(P.x, P.y, P.z, size * sc, Math.max(.02, (e - q) * s.x * off), Math.max(.02, (e + q) * s.y * off), s.r, a * (off > 0 ? 1 : 0), m[0] + s.u * size, m[1] + s.v * size, CELLS.indexOf(o.kind), 25 / (tall || innerHeight));
      }
      geo.instanceCount = n; mesh.visible = n > 0; if (!n) return; for (const x of [aAt, aSh, aEx]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * 4); x.needsUpdate = true; }
    },
    KINDS: CELLS.slice(0, -1), LONG,
  };
}
