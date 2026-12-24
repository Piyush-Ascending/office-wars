/* The view: renderer, quality, shadows that follow the player, reflections and the look panel. */
import * as THREE from 'three';
import { install, share, U, I, put, ROOM } from './light.js';
import { createPost } from './post.js';
import * as charMat from '../chars/material.js';
import * as worldMat from '../world/material.js';
const ENV = 128, V3 = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const LOOK = [ /* key, label, min, max, step, at start: the natural film look, same as the preset Cinematic */
  ['exposure', 'Brightness', .5, 1.8, .01, 1.06], ['color', 'Colour strength', .6, 1.8, .01, 1.08], ['warmth', 'Warmth', -1, 1, .01, .06], ['contrast', 'Contrast', .8, 1.4, .01, 1.05],
  ['bloom', 'Glow', 0, 2, .01, .55], ['tone', 'Colour in shadows', 0, 1.5, .01, .45], ['rim', 'Edge light', 0, 2, .01, .45], ['shadow', 'Shadow softness', .5, 5, .1, 2], ['occlusion', 'Depth in corners', 0, 1.5, .01, 1], ['vignette', 'Dark corners', 0, 1, .01, .2], ['grain', 'Film grain', 0, 1, .01, .15], ['focus', 'Blur behind talks', 0, 1, .01, .7], ['fog', 'Haze', 0, 2, .01, 1],
];
const PRESETS = {
  Vibrant: { color: 1.2, warmth: .04, contrast: 1.1, bloom: .85, tone: .6, rim: .8, vignette: .15, grain: 0 }, Cinematic: {},
  Soft: { exposure: 1.06, color: .98, warmth: .10, contrast: .96, bloom: .8, tone: .3, rim: .35, vignette: .1, shadow: 3.4, occlusion: .65 },
  Neon: { exposure: .97, color: 1.3, warmth: -.10, contrast: 1.14, bloom: 1.4, tone: .9, rim: 1.1, vignette: .35 },
  Clean: { exposure: 1.04, color: 1, warmth: 0, contrast: 1.02, bloom: .25, tone: .1, rim: .2, vignette: 0, grain: 0, focus: .4 },
};
/* dpr: pixels per screen point, phones and others. max: most pixels drawn, in millions. ao: looks per point for the dark corners. far: blur behind talks.
   blur: 0 cheap shadow edges, 1 and 2 edges that widen with distance. every: shadows are redrawn every so many frames while nothing near moves fast. detail: for the materials */
const TIER = {
  low: { dpr: [1.1, 1], max: .95, msaa: [2, 2], bloom: 0, div: 4, shadow: 1024, blur: 0, ao: 0, far: 0, every: 2, detail: 0 },
  medium: { dpr: [1.45, 1.25], max: 1.75, msaa: [4, 2], bloom: 1, div: 4, shadow: 1536, blur: 1, ao: 6, far: 1, every: 2, detail: .7 },
  high: { dpr: [2, 1.75], max: 3.7, msaa: [4, 4], bloom: 1, div: 2, shadow: 2048, blur: 2, ao: 10, far: 1, every: 1, detail: 1 },
};
/* the ladder that "auto" climbs down fast and up slowly: tier, resolution. Edge smoothing goes on the lowest two, dark corners below medium's full size */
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
  const blank = new THREE.Scene(), skyRT = pm.fromScene(blank, 0, .1, 10, { size: ENV }), roomRT = pm.fromScene(blank, 0, .1, 10, { size: ENV }); 
  const shadowTex = share(new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)); shadowTex.compareFunction = THREE.LessEqualCompare; shadowTex.minFilter = shadowTex.magFilter = THREE.LinearFilter; shadowTex.needsUpdate = true; install(share(roomRT.texture), shadowTex); scene.environment = skyRT.texture;
  const capture = (sc, at, into, hide) => { const rt = new THREE.WebGLCubeRenderTarget(ENV, cubeOpt), cc = new THREE.CubeCamera(.1, 700, rt); cc.position.copy(at); const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; for (const o of hide || []) { o.userData.was = o.visible; o.visible = false; } cc.update(renderer, sc); for (const o of hide || []) o.visible = o.userData.was; renderer.shadowMap.autoUpdate = au; pm.fromCubemap(rt.texture, into); rt.dispose(); };

  const sun = new THREE.DirectionalLight('#ffffff', 1); sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.camera.near = 1; sun.shadow.camera.far = 160; scene.add(sun, sun.target); renderer.shadowMap.autoUpdate = false;
  function shadowSize(n) { const S = sun.shadow; if (S.map && S.mapSize.x === n) return; S.mapSize.set(n, n); shadowTex.image.width = shadowTex.image.height = n; shadowTex.needsUpdate = true; if (S.map) S.map.setSize(n, n); else { S.map = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); S.map.depthTexture = shadowTex; } due = 0; }
  let due = 0;

  /* soft dark patches keep everybody on the ground: a wide faint one, a small one under each foot that fades as the foot lifts, a rounded box under vehicles */
  const blobN = 96, blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blob = new THREE.InstancedMesh(blobGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u;varying vec2 k;void main(){u=uv*2.-1.;k=instanceColor.rg;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec2 k;void main(){vec2 q=max(abs(u)-k.y,0.)/(1.-k.y);float d=max(0.,1.-dot(q,q));gl_FragColor=vec4(.022,.02,.02,d*d*k.x);}' }), blobN);
  blob.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(blobN * 3), 3); blob.frustumCulled = false; blob.renderOrder = 2; blob.count = 0; scene.add(blob);
  const people = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new V3(), SC = new V3(), UP = new V3(0, 1, 0); let kids = -1, lastKid = null, blobI = 0;
  const patch = (x, y, z, yaw, w, l, k, box) => { if (blobI >= blobN || k < .02) return; Q.setFromAxisAngle(UP, yaw); M4.compose(P.set(x, y + .012, z), Q, SC.set(w, 1, l)); blob.setMatrixAt(blobI, M4); blob.instanceColor.setXY(blobI++, k, box); };
  function findPeople() { const c = scene.children, n = c.length; if (n === kids && c[n - 1] === lastKid) return; kids = n; lastKid = c[n - 1]; people.length = 0; for (const o of c) if (o.isGroup && o.name !== 'vehicles') { const hips = o.getObjectByName('hips'); if (hips) people.push({ o, hips, feet: [o.getObjectByName('footL'), o.getObjectByName('footR')] }); } }
  function blobs() {
    findPeople(); blobI = 0; const cp = camera.position;
    for (let i = 0; i < people.length; i++) { const p = people[i], o = p.o; if (!o.visible) continue; const y = o.position.y, h = p.hips.matrixWorld.elements; patch(h[12], y, h[14], o.rotation.y, 1.0, .9, .42, 0); if (Math.abs(h[12] - cp.x) + Math.abs(h[14] - cp.z) < 16) for (let j = 0; j < 2; j++) if (p.feet[j]) { const f = p.feet[j].matrixWorld.elements, up = f[13] - y - .08, k = .85 * clamp(1 - up * 5, 0, 1), s = 1 + clamp(up, 0, .3) * 2; patch(f[12] + f[8] * .05, y + .001 * (j + 1), f[14] + f[10] * .05, Math.atan2(f[8], f[10]), .34 * s, .54 * s, k, .15); } }
    const D = window.Drive; if (D) for (let i = 0; i < D.vehicles.length; i++) { const v = D.vehicles[i]; if (v.air || Math.abs(v.x - cp.x) + Math.abs(v.z - cp.z) > 90) continue; const car = v.kind === 'car'; patch(v.x, v.y, v.z, v.yaw, v.spec.side * 2 + (car ? .9 : .4), v.spec.long * 2 + (car ? .9 : .7), car ? .8 : .5, car ? .45 : .15); }
    blob.count = blobI; blob.visible = blobI > 0; blob.instanceMatrix.needsUpdate = true; blob.instanceColor.needsUpdate = true;
  }

  /* ---------- the look panel ---------- */
  let view = {}; const val = Object.fromEntries(LOOK.map(l => [l[0], l[5]])), T = { ex: 1, sat: 1, fogN: 60, fogF: 520, rim: 1, hiT: [1.05, 1, .93], loT: [.93, .93, 1.12] };
  /* shadows may be cool, bright parts warm, but neither may drift to violet: green never falls below the middle of red and blue */
  const tint = (v, t, k) => { const r = 1 + (t[0] - 1) * k, b = 1 + (t[2] - 1) * k, g = Math.max(1 + (t[1] - 1) * k, (r + b) / 2); v.set(r, g, b); };
  const apply = () => {
    const u = post.u, w = val.warmth, q = TIER[tier]; u.ex.value = T.ex * val.exposure; u.sat.value = val.color * T.sat; u.con.value = val.contrast; post.amount.bloom = val.bloom * .22; post.amount.occ = val.occlusion; u.vig.value = val.vignette; u.spl.value = val.tone; u.grain.value = val.grain * .06; u.wb.value.set(1 + w * .16, 1 + w * .02, 1 - w * .20); tint(u.hiT.value, T.hiT, 1); tint(u.loT.value, T.loT, .75);
    view.onLook?.(val.rim * T.rim); if (scene.fog) { scene.fog.near = T.fogN / Math.max(.2, val.fog); scene.fog.far = val.fog < .05 ? 9e4 : T.fogF / val.fog; } blurs(q); due = 0;
  };
  const blurs = q => { const s = val.shadow; put('cfg', q.blur, (E.keyed ? .11 : .016) * s, .012, E.keyed ? .05 * s + .03 : .06 * s + .04); };
  const look = { list: LOOK.map(([key, label, min, max, step]) => ({ key, label, min, max, step })), current: 'Cinematic', get: k => val[k], set(k, v) { if (k in val && isFinite(v)) { val[k] = +v; look.current = ''; apply(); } }, preset(n) { const p = PRESETS[n]; if (!p) return; for (const l of LOOK) val[l[0]] = p[l[0]] ?? l[5]; look.current = n; apply(); }, presets: Object.keys(PRESETS) };

  /* ---------- quality ---------- */
  const phone = matchMedia('(pointer: coarse)').matches, chip = guess(renderer.getContext(), phone), memo = 'owpg2.tier', top = phone ? 4 : 6, ki = phone ? 0 : 1; let kept = -1;
  try { const m = JSON.parse(localStorage.getItem(memo)); if (m && m.chip === chip.name && RUNG[m.rung]) kept = Math.min(m.rung, top); } catch { }
  let auto = true, rung = kept >= 0 ? kept : Math.min(chip.rung, top), tier = RUNG[rung][0], scale = RUNG[rung][1], W = 0, H = 0;
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, q = TIER[tier], r = Math.min(devicePixelRatio || 1, q.dpr[ki], Math.sqrt(q.max * 1e6 / Math.max(1, w * h))) * scale; W = Math.max(2, Math.round(w * r)); H = Math.max(2, Math.round(h * r));
    renderer.setPixelRatio(1); if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    set.msaa = tier === 'low' && scale < 1 ? 0 : Math.min(q.msaa[ki], renderer.capabilities.maxSamples); set.bloom = q.bloom; set.div = q.div; set.ao = tier === 'medium' && scale < 1 ? 0 : q.ao; set.far = q.far; post.size(W, H, set); shadowSize(q.shadow); blurs(q);
    for (const o of [charMat, worldMat]) for (const k of ['charLook', 'sceneryLook']) if (o[k]) o[k].detail = q.detail; charMat.syncLook?.();
  }
  const set = {}, state = { chip: chip.name, set };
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
  const E = { dir: new V3(.4, .8, -.4), col: new THREE.Color(1, 1, 1), power: 1, room: false, roomDir: new V3(.22, 1, -.16).normalize(), roomCol: new THREE.Color(1, .82, .6), roomPower: 1.1, keyed: 0, fade: 1 };
  const bx = new V3(), by = new V3(), bz = new V3(), c = new V3(), dirV = new V3();
  const seen = new V3(); let hz = .016, pace0 = 0;
  function shadows(dt) {
    const inside = focus.x > ROOM.x0 - .2 && focus.x < ROOM.x1 + .2 && focus.z > ROOM.z0 && focus.z < ROOM.z1 + .3 && focus.y > -1, want = inside && E.room ? 1 : 0;
    if (want !== E.keyed) { E.fade -= dt * 5; if (E.fade <= 0 || E.first === undefined) { E.keyed = want; E.fade = E.first === undefined ? 1 : 0; blurs(TIER[tier]); due = 0; } } else E.fade = Math.min(1, E.fade + dt * 5); E.first = 1;
    if (E.keyed) sun.color.copy(E.roomCol); else sun.color.copy(E.col); sun.intensity = (E.keyed ? E.roomPower : E.power) * E.fade; U[I.mode] = E.keyed; view.keyed = !!E.keyed;
    /* a still or walking player on the lighter tiers: every other frame is enough, but never less than about 30 times a second, and always when something moves fast */
    const moving = window.Drive?.active, speed = moving ? Math.hypot(moving.vx, moving.vz) : 0; hz = lerp(hz, Math.min(dt, .1), .1); pace0 = lerp(pace0, seen.distanceTo(focus) / Math.max(dt, .004), .3); seen.copy(focus);
    if (focus.y < -2.2 && camera.position.y < -1 && !E.keyed) { due = 0; return false; } /* no sun in the garage */
    if (--due > 0) return false; due = TIER[tier].every > 1 && speed < .5 && pace0 < 1.9 && hz < .021 ? 2 : 1;
    const half = E.keyed ? 9.5 : moving ? 24 + Math.min(14, speed * .6) : 17, S = sun.shadow, k = E.keyed ? 9.5 : Math.ceil(half / 4) * 4 + (half === 17 ? -3 : 0);
    if (S.camera.right !== k) { S.camera.left = S.camera.bottom = -k; S.camera.right = S.camera.top = k; S.camera.updateProjectionMatrix(); }
    bz.copy(E.keyed ? E.roomDir : E.dir).normalize(); bx.set(0, 1, 0); if (Math.abs(bz.y) > .98) bx.set(0, 0, 1); by.crossVectors(bx, bz).normalize(); const right = by, up = bx.crossVectors(bz, right);
    camera.getWorldDirection(dirV); dirV.y = 0; if (E.keyed) c.set(clamp(focus.x, -4, 2), focus.y, clamp(focus.z, 49, 54)); else c.copy(focus).addScaledVector(dirV, k * .55);
    const texel = 2 * k / S.mapSize.x, r = Math.round(c.dot(right) / texel) * texel, u = Math.round(c.dot(up) / texel) * texel, d = Math.round(c.dot(bz) * 4) / 4; c.set(0, 0, 0).addScaledVector(right, r).addScaledVector(up, u).addScaledVector(bz, d);
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(bz, 70); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    put('shR', right.x, right.y, right.z, 1 / S.mapSize.x); put('shU', up.x, up.y, up.z, 2 * k); put('shL', bz.x, bz.y, bz.z, 1 / (S.camera.far - S.camera.near)); return true;
  }

  /* a gentle blur behind people while they talk, and behind the portrait in the menu. Others may set view.portrait = { dist, k } or false; null: worked out here */
  const D3 = { k: 0, dist: 3 };
  function portrait(dt) {
    let k = 0, d = 3; const p = view.portrait; if (p) { k = p.k ?? 1; d = p.dist; } else if (p === null) { const G = window.PG, S = G?.S; if (S?.mode === 'talk' && S.talk) { const a = S.talk.npc.motion, m = G.player.motion, q = camera.position; k = 1; d = Math.max(Math.hypot(a.x - q.x, a.z - q.z), Math.hypot(m.x - q.x, m.z - q.z)); } else if (S?.mode === 'menu') { const q = camera.position; k = .6; d = Math.hypot(focus.x - q.x, focus.z - q.z) + .6; } }
    if (k && D3.k < .02) D3.dist = d; if (k) D3.dist = lerp(D3.dist, d, 1 - Math.exp(-6 * dt)); D3.k = lerp(D3.k, k, 1 - Math.exp(-5 * dt));
  }
  let hot = false; const warm = () => { const t = renderer.getRenderTarget(); if (window.R?.matPaint) for (const m of window.R.meshes) if (m.paint && m.im) m.im.material = window.R.matPaint; renderer.setRenderTarget(post.target); renderer.compile(scene, camera); renderer.setRenderTarget(t); post.warm(); };

  const tick = []; view = {
    renderer, scene, camera, look, focus, pace, tick, keyed: false, U, put, T, E, capture, skyRT, roomRT, sun, applyLook: apply, set onRestore(f) { onBack = f; },
    portrait: null, warm, get quality() { state.tier = tier; state.scale = scale; state.auto = auto; state.W = W; state.H = H; state.rung = rung; state.ms = avg; return state; }, /* the same object every time */
    setQuality(q) { auto = q === 'auto' || !TIER[q]; ceil = top; ban = tries = pinned = 0; from = -1; wait = 1.5; sum = num = ease = calm = 0; if (auto) { rung = kept >= 0 ? kept : Math.min(chip.rung, top); tier = RUNG[rung][0]; scale = RUNG[rung][1]; } else { tier = q; scale = 1; } resize(); warm(); },
    render(dt = .016) {
      if (lost) return; const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight; if (cw && Math.abs(camera.aspect - cw / ch) > .01) resize();
      const fresh = shadows(dt); for (let i = 0; i < tick.length; i++) tick[i](dt); blobs(); portrait(dt); if (!hot) { hot = true; warm(); }
      if (fresh) renderer.shadowMap.needsUpdate = true; if (val.grain > 0) post.u.time.value = (post.u.time.value + 5.588238) % 64; renderer.setRenderTarget(post.target); renderer.render(scene, camera); post.run(camera, D3.dist + .5, D3.k * val.focus);
    },
  };
  resize(); apply(); return view;
}
