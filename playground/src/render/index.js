/* The view: renderer, quality, shadows that follow the player, reflections and the look panel. */
import * as THREE from 'three';
import { install, share, U, I, put, ROOM } from './light.js';
import { createPost } from './post.js';
const ENV = 128, V3 = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const LOOK = [ /* key, label, min, max, step, at start */
  ['exposure', 'Brightness', .5, 1.8, .01, 1], ['color', 'Colour strength', .6, 1.8, .01, 1.22], ['warmth', 'Warmth', -1, 1, .01, .08], ['contrast', 'Contrast', .8, 1.4, .01, 1.08],
  ['bloom', 'Glow', 0, 2, .01, 1], ['tone', 'Colour in shadows', 0, 1.5, .01, .8], ['rim', 'Edge light', 0, 2, .01, 1], ['shadow', 'Shadow softness', .5, 5, .1, 2], ['vignette', 'Dark corners', 0, 1, .01, .28], ['fog', 'Haze', 0, 2, .01, 1],
];
const PRESETS = {
  Vibrant: {}, Cinematic: { exposure: .95, color: 1.08, warmth: .22, contrast: 1.18, bloom: 1.15, tone: 1.25, rim: 1.2, vignette: .5, shadow: 2.6 },
  Soft: { exposure: 1.1, color: 1.06, warmth: .12, contrast: .94, bloom: 1.35, tone: .5, rim: .8, vignette: .12, shadow: 3.6 },
  Neon: { exposure: .96, color: 1.5, warmth: -.18, contrast: 1.14, bloom: 1.7, tone: 1.4, rim: 1.8, vignette: .42 },
  Clean: { exposure: 1.06, color: 1.04, warmth: 0, contrast: 1, bloom: .5, tone: .15, rim: .5, vignette: 0 },
};
const TIER = { low: { dpr: 1, msaa: 0, bloom: 0, div: 4, shadow: 1024 }, medium: { dpr: 1.5, msaa: 4, bloom: 1, div: 4, shadow: 1536 }, high: { dpr: 2, msaa: 4, bloom: 1, div: 2, shadow: 2048 } };

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, .1, 900), focus = new V3(), post = createPost(renderer);
  /* reflections: the sky outside, the room inside; both keep the same texture for good */
  const pm = new THREE.PMREMGenerator(renderer), cubeOpt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, generateMipmaps: false };
  const blank = new THREE.Scene(), skyRT = pm.fromScene(blank, 0, .1, 10, { size: ENV }), roomRT = pm.fromScene(blank, 0, .1, 10, { size: ENV }); install(share(roomRT.texture)); scene.environment = skyRT.texture;
  const capture = (sc, at, into, hide) => { const rt = new THREE.WebGLCubeRenderTarget(ENV, cubeOpt), cc = new THREE.CubeCamera(.1, 700, rt); cc.position.copy(at); const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; for (const o of hide || []) { o.userData.was = o.visible; o.visible = false; } cc.update(renderer, sc); for (const o of hide || []) o.visible = o.userData.was; renderer.shadowMap.autoUpdate = au; pm.fromCubemap(rt.texture, into); rt.dispose(); };

  const sun = new THREE.DirectionalLight('#ffffff', 1); sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .025; sun.shadow.camera.near = 1; sun.shadow.camera.far = 160; scene.add(sun, sun.target);

  /* a soft dark patch under every person and vehicle keeps them on the ground */
  const blobN = 64, blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blob = new THREE.InstancedMesh(blobGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u;varying float k;void main(){u=uv*2.-1.;k=instanceColor.r;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying float k;void main(){vec2 q=abs(u);float d=length(max(q-.45,0.))/.55;float a=(1.-smoothstep(0.,1.,d))*k;gl_FragColor=vec4(.03,.015,.06,a);}' }), blobN);
  blob.material.uniforms = {}; blob.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(blobN * 3), 3); blob.frustumCulled = false; blob.renderOrder = 2; blob.count = 0; scene.add(blob);
  let people = [], kids = -1; const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new V3(), SC = new V3(), UP = new V3(0, 1, 0);
  function blobs() {
    if (scene.children.length !== kids) { kids = scene.children.length; people = scene.children.filter(o => o.isGroup && o.name !== 'vehicles' && o.getObjectByName?.('hips')); }
    let n = 0; const add = (x, y, z, yaw, w, l, k) => { if (n >= blobN) return; Q.setFromAxisAngle(UP, yaw); M4.compose(P.set(x, y + .012, z), Q, SC.set(w, 1, l)); blob.setMatrixAt(n, M4); blob.instanceColor.setX(n++, k); };
    for (const o of people) if (o.visible) { const p = o.position, h = o.getObjectByName('hips'); h.getWorldPosition(P); add(P.x, p.y, P.z, o.rotation.y, .82, .78, .5); }
    const D = window.Drive; if (D) for (const v of D.vehicles) if (!v.air && Math.abs(v.x - camera.position.x) + Math.abs(v.z - camera.position.z) < 90) add(v.x, v.y, v.z, v.yaw, v.spec.side * 2 + (v.kind === 'car' ? .7 : .35), v.spec.long * 2 + .7, v.kind === 'car' ? .72 : .5);
    blob.count = n; blob.visible = n > 0; blob.instanceMatrix.needsUpdate = true; blob.instanceColor.needsUpdate = true;
  }

  /* ---------- the look panel ---------- */
  let view = {}; const val = Object.fromEntries(LOOK.map(l => [l[0], l[5]])), T = { ex: 1, sat: 1, fogN: 60, fogF: 520, rim: 1, hiT: [1.05, 1, .93], loT: [.93, .93, 1.12] };
  const apply = () => { const u = post.u, w = val.warmth; u.ex.value = T.ex * val.exposure; u.sat.value = val.color * T.sat; u.con.value = val.contrast; u.bl.value = val.bloom * .20; u.vig.value = val.vignette; u.spl.value = val.tone; u.wb.value.set(1 + w * .16, 1 + w * .02, 1 - w * .20); u.hiT.value.set(...T.hiT); u.loT.value.set(...T.loT); view.onLook?.(val.rim * T.rim); sun.shadow.radius = val.shadow; if (scene.fog) { scene.fog.near = T.fogN / Math.max(.2, val.fog); scene.fog.far = val.fog < .05 ? 9e4 : T.fogF / val.fog; } };
  const look = { list: LOOK.map(([key, label, min, max, step]) => ({ key, label, min, max, step })), get: k => val[k], set(k, v) { if (k in val && isFinite(v)) { val[k] = +v; apply(); } }, preset(n) { const p = PRESETS[n]; if (!p) return; for (const l of LOOK) val[l[0]] = p[l[0]] ?? l[5]; apply(); }, presets: Object.keys(PRESETS) };

  /* ---------- quality ---------- */
  let auto = true, tier = 'medium', scale = 1, W = 0, H = 0, slow = 0, fast = 0, avg = 16, calm = 0, cap = 1; const phone = matchMedia('(pointer: coarse)').matches; if (!phone) tier = 'high';
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, q = TIER[tier], r = Math.min(devicePixelRatio || 1, q.dpr) * scale; W = Math.max(2, Math.round(w * r)); H = Math.max(2, Math.round(h * r));
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post.size(W, H, q.msaa, q.bloom, q.div);
    if (sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  }
  addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(() => { const w = canvas.clientWidth, h = canvas.clientHeight; if (Math.abs(camera.aspect - w / h) > .001) resize(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); let lost = false, onBack = null; canvas.addEventListener('webglcontextrestored', () => { lost = false; resize(); onBack?.(); });
  const steps = ['low', 'medium', 'high'];
  function pace(dt) {
    if (!auto || dt > .25 || dt <= 0) return; const ms = dt * 1000; avg = lerp(avg, ms, .06); calm += dt; if (calm < 1.4) return;
    if (avg > 25) { slow += dt; fast = 0; if (slow > 1) { slow = calm = 0; if (scale > .72) scale *= .86; else if (tier !== 'low') { cap = steps.indexOf(tier) - 1; tier = steps[cap]; scale = tier === 'low' ? .9 : 1; } else if (scale > .5) scale *= .86; else return; resize(); } }
    else if (avg < 17.6) { fast += dt; slow = 0; if (fast > 9 && scale < .99) { fast = calm = 0; scale = Math.min(1, scale / .9); resize(); } } else slow = fast = 0;
  }

  /* ---------- shadows: a box of light around the player, moved in whole shadow pixels so edges never crawl ---------- */
  const E = { dir: new V3(.4, .8, -.4), col: new THREE.Color(1, 1, 1), power: 1, room: false, roomDir: new V3(.22, 1, -.16).normalize(), roomCol: new THREE.Color(1, .82, .6), roomPower: 1.1, keyed: 0, fade: 1, half: 16 };
  const bx = new V3(), by = new V3(), bz = new V3(), c = new V3(), dirV = new V3();
  function shadows(dt) {
    const inside = focus.x > ROOM.x0 - .2 && focus.x < ROOM.x1 + .2 && focus.z > ROOM.z0 && focus.z < ROOM.z1 + .3 && focus.y > -1, want = inside && E.room ? 1 : 0;
    if (want !== E.keyed) { E.fade -= dt * 5; if (E.fade <= 0 || E.first === undefined) { E.keyed = want; E.fade = E.first === undefined ? 1 : 0; } } else E.fade = Math.min(1, E.fade + dt * 5); E.first = 1;
    const moving = window.Drive?.active, speed = moving ? Math.hypot(moving.vx, moving.vz) : 0, half = E.keyed ? 9.5 : moving ? 24 + Math.min(14, speed * .6) : 17, step = Math.ceil(half / 4) * 4 + (half === 17 ? -3 : 0), S = sun.shadow, k = E.keyed ? 9.5 : step;
    if (S.camera.right !== k) { S.camera.left = S.camera.bottom = -k; S.camera.right = S.camera.top = k; S.camera.updateProjectionMatrix(); }
    bz.copy(E.keyed ? E.roomDir : E.dir).normalize(); bx.set(0, 1, 0); if (Math.abs(bz.y) > .98) bx.set(0, 0, 1); by.crossVectors(bx, bz).normalize(); const right = by, up = bx.crossVectors(bz, right);
    camera.getWorldDirection(dirV); dirV.y = 0; const ah = E.keyed ? .25 : .55; if (E.keyed) c.set(clamp(focus.x, -4, 2), focus.y, clamp(focus.z, 49, 54)); else c.copy(focus).addScaledVector(dirV, k * ah);
    const texel = 2 * k / S.mapSize.x, r = Math.round(c.dot(right) / texel) * texel, u = Math.round(c.dot(up) / texel) * texel, d = c.dot(bz); c.set(0, 0, 0).addScaledVector(right, r).addScaledVector(up, u).addScaledVector(bz, d);
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(bz, 70); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    if (E.keyed) sun.color.copy(E.roomCol); else sun.color.copy(E.col); sun.intensity = (E.keyed ? E.roomPower : E.power) * E.fade; U[I.mode] = E.keyed; view.keyed = !!E.keyed;
  }

  const tick = []; view = {
    renderer, scene, camera, look, focus, pace, tick, keyed: false, U, put, T, E, capture, skyRT, roomRT, sun, applyLook: apply, set onRestore(f) { onBack = f; },
    get quality() { return { tier, scale, auto, W, H }; },
    setQuality(q) { auto = q === 'auto' || !TIER[q]; scale = 1; tier = auto ? (phone ? 'medium' : 'high') : q; cap = 2; avg = 16; calm = 0; resize(); },
    render(dt = .016) { if (lost) return; if ((canvas.clientWidth || innerWidth) && Math.abs(camera.aspect - (canvas.clientWidth || innerWidth) / (canvas.clientHeight || innerHeight)) > .01) resize(); shadows(dt); for (const f of tick) f(dt); blobs(); renderer.setRenderTarget(post.target); renderer.render(scene, camera); post.run(); },
  };
  resize(); apply(); return view;
}
