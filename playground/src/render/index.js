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
/* dpr: pixels per screen point, phones and others. max: most pixels drawn, in millions. every: shadows are redrawn every so many frames while nothing near moves fast */
const TIER = {
  low: { dpr: [1.1, 1], max: .95, msaa: [2, 2], bloom: 0, div: 4, shadow: 1024, every: 2 },
  medium: { dpr: [1.5, 1.35], max: 2, msaa: [4, 4], bloom: 1, div: 4, shadow: 1536, every: 2 },
  high: { dpr: [2, 2], max: 4.6, msaa: [4, 4], bloom: 1, div: 2, shadow: 2048, every: 1 },
};
/* the ladder that "auto" climbs down fast and up slowly: tier, resolution. Edge smoothing goes on the lowest two */
const RUNG = [['low', .6], ['low', .8], ['low', 1], ['medium', .8], ['medium', 1], ['high', .85], ['high', 1]];
/* a first guess from the name of the graphics chip; the measured frame time decides after that */
function guess(gl, phone) {
  let n = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); n = String((e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ''); } catch { }
  const num = r => +(r.exec(n)?.[1] || 0); let r = phone ? 3 : 4;
  if (/swiftshader|llvmpipe|softpipe|basic render/i.test(n)) r = 1;
  else if (/adreno/i.test(n)) { const a = num(/adreno\D*(\d{3})/i); r = a >= 730 ? 4 : a >= 640 ? 3 : a >= 610 ? 2 : a ? 1 : 3; }
  else if (/mali/i.test(n)) { const a = num(/mali-?g(\d{2,3})/i); r = a >= 700 ? 4 : a === 710 || a >= 76 && a < 100 || a >= 600 ? 3 : a >= 68 ? 2 : a ? 1 : 1; }
  else if (/xclipse/i.test(n)) r = 3; else if (/powervr/i.test(n)) r = 1;
  else if (/apple m\d/i.test(n)) r = 5; else if (/apple/i.test(n)) r = phone ? 4 : 4;
  else if (/\barc\b/i.test(n)) r = 5; else if (/iris|xe graphics/i.test(n)) r = 4; else if (/intel|uhd|hd graphics/i.test(n)) r = 3;
  else if (/rtx|quadro|radeon (rx|pro)|geforce gtx 1[06]/i.test(n)) r = 5; else if (/radeon|vega|geforce/i.test(n)) r = 4;
  return { rung: r, name: n };
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, .1, 900), focus = new V3(), post = createPost(renderer);
  /* reflections: the sky outside, the room inside; both keep the same texture for good */
  const pm = new THREE.PMREMGenerator(renderer), cubeOpt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, generateMipmaps: false };
  const blank = new THREE.Scene(), skyRT = pm.fromScene(blank, 0, .1, 10, { size: ENV }), roomRT = pm.fromScene(blank, 0, .1, 10, { size: ENV }); install(share(roomRT.texture)); scene.environment = skyRT.texture;
  const capture = (sc, at, into, hide) => { const rt = new THREE.WebGLCubeRenderTarget(ENV, cubeOpt), cc = new THREE.CubeCamera(.1, 700, rt); cc.position.copy(at); const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; for (const o of hide || []) { o.userData.was = o.visible; o.visible = false; } cc.update(renderer, sc); for (const o of hide || []) o.visible = o.userData.was; renderer.shadowMap.autoUpdate = au; pm.fromCubemap(rt.texture, into); rt.dispose(); };

  const sun = new THREE.DirectionalLight('#ffffff', 1); sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .025; sun.shadow.camera.near = 1; sun.shadow.camera.far = 160; scene.add(sun, sun.target); renderer.shadowMap.autoUpdate = false; let due = 0;

  /* a soft dark patch under every person and vehicle keeps them on the ground */
  const blobN = 64, blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blob = new THREE.InstancedMesh(blobGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u;varying float k;void main(){u=uv*2.-1.;k=instanceColor.r;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying float k;void main(){vec2 q=abs(u);float d=length(max(q-.45,0.))/.55;float a=(1.-smoothstep(0.,1.,d))*k;gl_FragColor=vec4(.03,.015,.06,a);}' }), blobN);
  blob.material.uniforms = {}; blob.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(blobN * 3), 3); blob.frustumCulled = false; blob.renderOrder = 2; blob.count = 0; scene.add(blob);
  const people = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new V3(), SC = new V3(), UP = new V3(0, 1, 0); let kids = -1, lastKid = null;
  function findPeople() { const c = scene.children, n = c.length; if (n === kids && c[n - 1] === lastKid) return; kids = n; lastKid = c[n - 1]; people.length = 0; for (const o of c) if (o.isGroup && o.name !== 'vehicles') { const hips = o.getObjectByName('hips'); if (hips) people.push({ o, hips }); } }
  function blobs() {
    findPeople(); let n = 0; const add = (x, y, z, yaw, w, l, k) => { if (n >= blobN) return; Q.setFromAxisAngle(UP, yaw); M4.compose(P.set(x, y + .012, z), Q, SC.set(w, 1, l)); blob.setMatrixAt(n, M4); blob.instanceColor.setX(n++, k); };
    for (const { o, hips } of people) if (o.visible) { const h = hips.matrixWorld.elements; add(h[12], o.position.y, h[14], o.rotation.y, .82, .78, .5); }
    const D = window.Drive; if (D) for (const v of D.vehicles) if (!v.air && Math.abs(v.x - camera.position.x) + Math.abs(v.z - camera.position.z) < 90) add(v.x, v.y, v.z, v.yaw, v.spec.side * 2 + (v.kind === 'car' ? .7 : .35), v.spec.long * 2 + .7, v.kind === 'car' ? .72 : .5);
    blob.count = n; blob.visible = n > 0; blob.instanceMatrix.needsUpdate = true; blob.instanceColor.needsUpdate = true;
  }

  /* ---------- the look panel ---------- */
  let view = {}; const val = Object.fromEntries(LOOK.map(l => [l[0], l[5]])), T = { ex: 1, sat: 1, fogN: 60, fogF: 520, rim: 1, hiT: [1.05, 1, .93], loT: [.93, .93, 1.12] };
  const apply = () => { const u = post.u, w = val.warmth; u.ex.value = T.ex * val.exposure; u.sat.value = val.color * T.sat; u.con.value = val.contrast; u.bl.value = val.bloom * .20; u.vig.value = val.vignette; u.spl.value = val.tone; u.wb.value.set(1 + w * .16, 1 + w * .02, 1 - w * .20); u.hiT.value.set(...T.hiT); u.loT.value.set(...T.loT); view.onLook?.(val.rim * T.rim); sun.shadow.radius = val.shadow; due = 0; if (scene.fog) { scene.fog.near = T.fogN / Math.max(.2, val.fog); scene.fog.far = val.fog < .05 ? 9e4 : T.fogF / val.fog; } };
  const look = { list: LOOK.map(([key, label, min, max, step]) => ({ key, label, min, max, step })), get: k => val[k], set(k, v) { if (k in val && isFinite(v)) { val[k] = +v; apply(); } }, preset(n) { const p = PRESETS[n]; if (!p) return; for (const l of LOOK) val[l[0]] = p[l[0]] ?? l[5]; apply(); }, presets: Object.keys(PRESETS) };

  /* ---------- quality ---------- */
  const phone = matchMedia('(pointer: coarse)').matches, chip = guess(renderer.getContext(), phone), memo = 'owpg.tier', top = phone ? 4 : 6, ki = phone ? 0 : 1; let kept = -1;
  try { const m = JSON.parse(localStorage.getItem(memo)); if (m && m.chip === chip.name && RUNG[m.rung]) kept = Math.min(m.rung, top); } catch { }
  let auto = true, rung = kept >= 0 ? kept : Math.min(chip.rung, top), tier = RUNG[rung][0], scale = RUNG[rung][1], W = 0, H = 0;
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, q = TIER[tier], r = Math.min(devicePixelRatio || 1, q.dpr[ki], Math.sqrt(q.max * 1e6 / Math.max(1, w * h))) * scale; W = Math.max(2, Math.round(w * r)); H = Math.max(2, Math.round(h * r));
    renderer.setPixelRatio(1); if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    post.size(W, H, tier === 'low' && scale < 1 ? 0 : Math.min(q.msaa[ki], renderer.capabilities.maxSamples), q.bloom, q.div);
    if (sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; } due = 0;
  }
  const state = { chip: chip.name };
  addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(() => { const w = canvas.clientWidth, h = canvas.clientHeight; if (Math.abs(camera.aspect - w / h) > .001) resize(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); let lost = false, onBack = null; canvas.addEventListener('webglcontextrestored', () => { lost = false; resize(); onBack?.(); });
  /* Half a second of frames is averaged at a time. Too slow: one rung down at once (two when far too slow). Going up needs seconds of ease, and a rung that failed
     is not tried again for a long while. If going all the way down helps nothing, the picture is not what is slow (battery saver, busy phone): go back to the first guess. */
  let sum = 0, num = 0, wait = 1.5, ease = 0, calm = 0, ceil = top, ban = 0, tries = 0, before = 0, from = -1, pinned = 0, saved = kept, avg = 16;
  function go(r) { rung = r; tier = RUNG[r][0]; scale = RUNG[r][1]; wait = .4; sum = num = ease = calm = 0; resize(); }
  function pace(dt) {
    if (!auto || dt <= 0 || dt > .25) return; if (wait > 0) { wait -= dt; return; }
    sum += dt; num++; calm += dt; if (ban > 0 && (ban -= dt) <= 0) ceil = Math.min(top, ceil + 1); if (pinned > 0) pinned -= dt;
    if (sum < .5 || num < 6) return; const ms = avg = sum / num * 1000; sum = num = 0;
    if (ms > 19.5 && pinned <= 0) {
      if (from < 0) { from = rung; before = ms; }
      if (rung > 0) { if (climbed) { ceil = rung - 1; ban = 45 * ++tries; } climbed = false; go(Math.max(0, rung - (ms > 34 ? 2 : 1))); }
      else if (ms > before * .9 && from > 1) { pinned = 90; const back = Math.min(from, 2); from = -1; go(back); }
    } else {
      if (ms < 18.4) { from = -1; ease += .5; } else ease = 0;
      if (rung < ceil && pinned <= 0 && ease >= (ms < 11 ? 4 : 10)) { climbed = true; go(rung + 1); }
    }
    if (calm > 6) { climbed = false; if (saved !== rung && pinned <= 0) { saved = rung; try { localStorage.setItem(memo, JSON.stringify({ rung, chip: chip.name })); } catch { } } }
  }
  let climbed = false;

  /* ---------- shadows: a box of light around the player, moved in whole shadow pixels so edges never crawl ---------- */
  const E = { dir: new V3(.4, .8, -.4), col: new THREE.Color(1, 1, 1), power: 1, room: false, roomDir: new V3(.22, 1, -.16).normalize(), roomCol: new THREE.Color(1, .82, .6), roomPower: 1.1, keyed: 0, fade: 1, half: 16 };
  const bx = new V3(), by = new V3(), bz = new V3(), c = new V3(), dirV = new V3();
  const seen = new V3(); let hz = .016, pace0 = 0;
  function shadows(dt) {
    const inside = focus.x > ROOM.x0 - .2 && focus.x < ROOM.x1 + .2 && focus.z > ROOM.z0 && focus.z < ROOM.z1 + .3 && focus.y > -1, want = inside && E.room ? 1 : 0;
    if (want !== E.keyed) { E.fade -= dt * 5; if (E.fade <= 0 || E.first === undefined) { E.keyed = want; E.fade = E.first === undefined ? 1 : 0; due = 0; } } else E.fade = Math.min(1, E.fade + dt * 5); E.first = 1;
    if (E.keyed) sun.color.copy(E.roomCol); else sun.color.copy(E.col); sun.intensity = (E.keyed ? E.roomPower : E.power) * E.fade; U[I.mode] = E.keyed; view.keyed = !!E.keyed;
    /* a still or walking player on the lighter tiers: every other frame is enough, but never less than about 30 times a second, and always when something moves fast */
    const moving = window.Drive?.active, speed = moving ? Math.hypot(moving.vx, moving.vz) : 0; hz = lerp(hz, Math.min(dt, .1), .1); pace0 = lerp(pace0, seen.distanceTo(focus) / Math.max(dt, .004), .3); seen.copy(focus);
    if (--due > 0) return false; due = TIER[tier].every > 1 && speed < .5 && pace0 < 1.9 && hz < .021 ? 2 : 1;
    const half = E.keyed ? 9.5 : moving ? 24 + Math.min(14, speed * .6) : 17, step = Math.ceil(half / 4) * 4 + (half === 17 ? -3 : 0), S = sun.shadow, k = E.keyed ? 9.5 : step;
    if (S.camera.right !== k) { S.camera.left = S.camera.bottom = -k; S.camera.right = S.camera.top = k; S.camera.updateProjectionMatrix(); }
    bz.copy(E.keyed ? E.roomDir : E.dir).normalize(); bx.set(0, 1, 0); if (Math.abs(bz.y) > .98) bx.set(0, 0, 1); by.crossVectors(bx, bz).normalize(); const right = by, up = bx.crossVectors(bz, right);
    camera.getWorldDirection(dirV); dirV.y = 0; const ah = E.keyed ? .25 : .55; if (E.keyed) c.set(clamp(focus.x, -4, 2), focus.y, clamp(focus.z, 49, 54)); else c.copy(focus).addScaledVector(dirV, k * ah);
    const texel = 2 * k / S.mapSize.x, r = Math.round(c.dot(right) / texel) * texel, u = Math.round(c.dot(up) / texel) * texel, d = c.dot(bz); c.set(0, 0, 0).addScaledVector(right, r).addScaledVector(up, u).addScaledVector(bz, d);
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(bz, 70); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    return true;
  }

  /* every shader is made ready before the first picture is shown, so the first steps do not stutter */
  let hot = false; const warm = () => { const t = renderer.getRenderTarget(); if (window.R?.matPaint) for (const m of window.R.meshes) if (m.paint && m.im) m.im.material = window.R.matPaint; renderer.setRenderTarget(post.target); renderer.compile(scene, camera); renderer.setRenderTarget(t); };

  /* true once the graphics chip has really finished a picture asked for before (it prepares shaders long after the page thinks it has drawn) */
  let fence = null; const drawn = () => { const gl = renderer.getContext(); if (!fence) { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return false; } const r = gl.clientWaitSync(fence, 0, 0); if (r !== gl.ALREADY_SIGNALED && r !== gl.CONDITION_SATISFIED) return false; gl.deleteSync(fence); fence = null; return true; };

  const tick = []; view = {
    renderer, scene, camera, look, focus, pace, tick, keyed: false, U, put, T, E, capture, skyRT, roomRT, sun, applyLook: apply, set onRestore(f) { onBack = f; },
    warm, drawn, get quality() { state.tier = tier; state.scale = scale; state.auto = auto; state.W = W; state.H = H; state.rung = rung; state.ms = avg; return state; },
    setQuality(q) { auto = q === 'auto' || !TIER[q]; ceil = top; ban = tries = pinned = 0; from = -1; wait = 1.5; sum = num = ease = calm = 0; if (auto) { rung = kept >= 0 ? kept : Math.min(chip.rung, top); tier = RUNG[rung][0]; scale = RUNG[rung][1]; } else { tier = q; scale = 1; } resize(); warm(); },
    render(dt = .016) {
      if (lost) return; const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight; if (cw && Math.abs(camera.aspect - cw / ch) > .01) resize();
      const fresh = shadows(dt); for (let i = 0; i < tick.length; i++) tick[i](dt); blobs(); if (!hot) { hot = true; warm(); }
      if (fresh) renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(post.target); renderer.render(scene, camera); post.run();
    },
  };
  resize(); apply(); return view;
}
