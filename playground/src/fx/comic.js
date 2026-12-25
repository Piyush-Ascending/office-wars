/* Comic book words that burst into the picture: POW!, BAM!, and what people shout. Each one is a square that faces the camera, stays inside the screen and is drawn on top.
   comic = createComic(scene); comic.show(word, [x, y, z], { size, kind: 'burst' | 'cloud' | 'shout', secs, follow: a bone it stays above }); comic.tick(dt); comic.draw(camera) once a frame, before the picture */
import * as THREE from 'three';
const W = 640, H = 448, TAU = Math.PI * 2, INK = '#17131f', MAX = 5;
/* [shape, light colour, deep colour, colour of the letters] */
const LOOK = {
  'POW!': ['burst', '#ffe14a', '#ff9a1f', '#ff2f3d'], 'BAM!': ['burst', '#ff6b4a', '#e0203a', '#ffe14a'], 'CRASH!': ['burst', '#ffe14a', '#ff7a1a', '#ffffff'], 'WHAM!': ['burst', '#8f7bff', '#5a34e0', '#ffe14a'],
  'THUD!': ['cloud', '#ffffff', '#d9d3f0', '#ff7a1a'], 'SKRRT!': ['cloud', '#fff3c4', '#ffd76a', '#ff2f3d'], 'WHOOSH!': ['cloud', '#e8f6ff', '#9fd4ff', '#2f6bff'], 'OOF!': ['cloud', '#ffffff', '#ffd0dc', '#7a3cff'],
};
/* always the same "random" numbers for the same word, so a word looks the same each time */
const dice = word => { let s = 7; for (const c of word) s = s * 31 + c.charCodeAt(0) >>> 0; return (a = 0, b = 1) => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0; return a + (s >>> 8) / 16777216 * (b - a); }; };
function star(r, n, out, inn, x = W / 2, y = H / 2) { const p = new Path2D(); for (let i = 0; i < n * 2; i++) { const a = (i + r(-.22, .22)) / (n * 2) * TAU - Math.PI / 2, k = i % 2 ? inn * r(.92, 1.04) : out * r(.80, 1); p.lineTo(x + Math.cos(a) * k * W / 2, y + Math.sin(a) * k * H / 2); } p.closePath(); return p; }
/* a cloud is a ring of balls: their edges first, then their filling, so that only the outer line stays */
function cloud(g, r, k, fill, edge) { const L = [], n = 9; for (let i = 0; i < n; i++) { const a = (i + r(-.12, .12)) / n * TAU, q = r(.17, .235) * k; L.push([W / 2 + Math.cos(a) * W * .325 * k, H / 2 + Math.sin(a) * H * .28 * k, q * H]); } const draw = (grow, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(W / 2, H / 2, W * .34 * k, H * .30 * k, 0, 0, TAU); g.fill(); for (const [x, y, q] of L) { g.beginPath(); g.arc(x, y, q + grow, 0, TAU); g.fill(); } }; draw(edge, fill); }
function dots(g, col, step, size) { g.fillStyle = col; for (let j = 0, y = 0; y < H; j++, y += step * .87) for (let x = j % 2 * step / 2; x < W; x += step) { const d = Math.hypot((x - W / 2) / W, (y - H / 2) / H) * 2, q = size * Math.min(1, Math.max(0, d * 1.5 - .45)); if (q > .6) { g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); } } }
function letters(g, word, col, r, wide) {
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; let size = 190; const font = () => { g.font = `italic 800 ${size}px OwHead, Impact, sans-serif`; }; font(); while (g.measureText(word).width > wide && size > 40) { size -= 6; font(); }
  const all = g.measureText(word).width; let x = -all / 2; g.save(); g.translate(W / 2, H / 2 + size * .35); g.rotate(-.09);
  const L = [...word].map((c, i) => { const w = g.measureText(c).width, o = { c, x: x + w / 2, y: r(-.06, .06) * size, a: r(-.07, .07), k: 1 + (i === 0 ? .12 : 0) }; x += w; return o; }), each = f => { for (const o of L) { g.save(); g.translate(o.x, o.y); g.rotate(o.a); g.scale(o.k, o.k); f(o.c); g.restore(); } };
  /* a solid side below the letters, then a dark edge, then the colour with a light upper half */
  for (let d = 14; d >= 0; d -= 2) each(c => { g.strokeStyle = INK; g.lineWidth = size * .17; g.strokeText(c, d * .7, d); }); each(c => { g.fillStyle = col; g.fillText(c, 0, 0); }); each(c => { g.save(); g.beginPath(); g.rect(-size, -size * 1.2, size * 2, size * .80); g.clip(); g.fillStyle = 'rgba(255,255,255,.30)'; g.fillText(c, 0, 0); g.restore(); }); g.restore();
}
function paint(word, kind) {
  const cv = document.createElement('canvas'), r = dice(word), look = LOOK[word] || ['burst', '#ffe14a', '#ff9a1f', '#ff2f3d'], [, light, deep, text] = look, shape = kind || look[0]; cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.lineJoin = 'round';
  if (shape === 'shout') {
    g.font = '800 84px OwText, sans-serif'; let size = 84; while (g.measureText(word).width > W * .74 && size > 30) { size -= 4; g.font = `800 ${size}px OwText, sans-serif`; } const tw = g.measureText(word).width / 2 + size * .62, th = size * .92, cx = W / 2, cy = H * .40, p = new Path2D(), n = 26;
    /* spiky, because it is shouted, with a tail to the head below */
    for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, k = i % 2 ? 1 : 1.16 + r(0, .12), tail = i === 14 ? 1 : 0; const X = cx + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .6 * tw * k, Y = cy + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .6 * th * k; tail ? p.lineTo(cx - 20, H * .94) : p.lineTo(X, Y); } p.closePath();
    g.save(); g.translate(8, 10); g.fillStyle = INK; g.fill(p); g.restore(); g.strokeStyle = INK; g.lineWidth = 16; g.stroke(p); g.fillStyle = '#fff'; g.fill(p); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, cx, cy + size * .04); return cv;
  }
  if (shape === 'burst') {
    const a = star(r, 15, .97, .66); g.save(); g.translate(9, 12); g.fillStyle = INK; g.fill(a); g.restore(); g.strokeStyle = INK; g.lineWidth = 15; g.save(); g.translate(W / 2, H / 2); g.scale(.955, .95); g.translate(-W / 2, -H / 2); g.stroke(a); const q = g.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W * .48); q.addColorStop(0, light); q.addColorStop(1, deep); g.fillStyle = q; g.fill(a); g.save(); g.clip(a); dots(g, 'rgba(255,255,255,.45)', 20, 8); g.restore(); g.restore();
    const b = star(r, 13, .70, .52); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(b); g.fillStyle = '#fff'; g.fill(b);
    letters(g, word, text, r, W * .74);
  } else {
    /* the dots belong inside the cloud only, so the filling is made on a sheet of its own */
    const f = document.createElement('canvas'); f.width = W; f.height = H; const o = f.getContext('2d'); cloud(o, dice(word), .94, light, 0); o.globalCompositeOperation = 'source-atop'; dots(o, deep, 22, 9);
    g.save(); g.translate(8, 11); cloud(g, dice(word), .94, INK, 11); g.restore(); cloud(g, dice(word), .94, INK, 11); g.drawImage(f, 0, 0); letters(g, word, text, r, W * .70);
  }
  return cv;
}
export function createComic(scene) {
  const base = new THREE.PlaneGeometry(1, H / W), made = new Map(), slots = [], q = new THREE.Vector3(); let turn = 0;
  const texture = (word, kind) => { const k = word + (kind || ''); let t = made.get(k); if (!t) { t = new THREE.CanvasTexture(paint(word, kind)); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; made.set(k, t); } return t; };
  for (let i = 0; i < MAX; i++) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: null }, p: { value: new THREE.Vector4() }, s: { value: new THREE.Vector4() } },
      vertexShader: 'uniform vec4 p,s;varying vec2 u;void main(){u=uv;float c=cos(s.z),q=sin(s.z);vec2 a=position.xy*s.xy;gl_Position=vec4(p.xy+mat2(c,q,-q,c)*a*vec2(p.z,1.),0.,1.);}',
      fragmentShader: 'uniform sampler2D t;uniform vec4 s;varying vec2 u;void main(){vec4 c=texture2D(t,u);float a=c.a*s.w;if(a<.004)discard;gl_FragColor=vec4(c.rgb*1.12*a,a);}' });
    const m = new THREE.Mesh(base, mat); m.frustumCulled = false; m.renderOrder = 20 + i; m.visible = false; m.name = 'comic'; scene.add(m); slots.push({ m, mat, on: false, age: 0, secs: 1, size: 1, at: new THREE.Vector3(), tilt: 0, shout: false });
  }
  return {
    /* draws the known words ahead of time, so that the first crash does not stutter. renderer: also sends them to the graphics chip */
    async prepare(renderer, shouts = []) { try { await Promise.all([document.fonts.load('italic 800 100px OwHead', 'POW!'), document.fonts.load('800 80px OwText', 'Oh no!')]); } catch { } for (const w of Object.keys(LOOK)) { renderer?.initTexture(texture(w)); await new Promise(r => setTimeout(r)); } for (const w of shouts) renderer?.initTexture(texture(w, 'shout')); },
    show(word, at, { size = 1, kind, secs = .9, follow = null } = {}) {
      let o = slots.find(s => !s.on); if (!o) o = slots.reduce((a, b) => a.age / a.secs > b.age / b.secs ? a : b); const shout = kind === 'shout'; if (shout) for (const s of slots) if (s.shout) s.on = false; turn = (turn + 1) % 4;
      Object.assign(o, { on: true, age: 0, secs, size, shout, tilt: shout ? 0 : [-.10, .07, -.04, .12][turn] }); Array.isArray(at) ? o.at.fromArray(at) : o.at.copy(at); o.follow = follow; o.mat.uniforms.t.value = texture(word, kind); return o;
    },
    clear() { for (const o of slots) o.on = o.m.visible = false; },
    tick(dt) { for (const o of slots) if (o.on && (o.age += dt) > o.secs + .16) o.on = false; },
    draw(cam) {
      const wide = cam.aspect; for (const o of slots) {
        o.m.visible = o.on; if (!o.on) continue; if (o.follow) { o.follow.getWorldPosition(o.at); o.at.y += .55; } q.copy(o.at).project(cam); if (q.z > 1) { q.x = -q.x; q.y = -.2; } const d = Math.max(1.5, o.at.distanceTo(cam.position)), t = o.age;
        /* as large as something 1.9 m wide standing there, but always readable and never larger than the picture. Height of the picture = 2 */
        let k = 1.9 * o.size / (d * Math.tan(cam.fov * Math.PI / 360)); k = Math.min(Math.max(k, .62 * o.size), Math.min(1.35, 1.5 * wide)) * (o.shout ? .92 : 1); const hx = k / 2 / wide, hy = k * H / W / 2;
        /* jumps out too large, settles, trembles for a moment; leaves by shrinking */
        const pop = 1 - Math.exp(-t * 13) * Math.cos(t * 24), out = t > o.secs ? Math.max(0, 1 - (t - o.secs) / .16) : 1, shake = o.shout ? 0 : Math.exp(-t * 5) * .10; const y = q.y + (o.shout ? hy * .95 : 0) + t * .05;
        o.mat.uniforms.p.value.set(Math.min(Math.max(q.x, -.96 + hx), .96 - hx), Math.min(Math.max(y, -.92 + hy), .94 - hy), 1 / wide, 0); const s = Math.max(.01, k * pop * out); o.mat.uniforms.s.value.set(s, s * (1 + Math.exp(-t * 9) * Math.sin(t * 24) * .2), o.tilt + Math.sin(t * 46) * shake, Math.min(1, t * 30));
      }
    },
  };
}
