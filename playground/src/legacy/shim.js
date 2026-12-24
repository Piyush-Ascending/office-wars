/* Lets drive.js, written for the first Office Wars engine, draw into a three.js scene.
   Classic script. Loads after math.js and before drive.js; main.js calls R.attach(THREE, scene) and R.flush(). */
const R = {
  meshes: [], env: { night: 0 }, cast: true, eyeM: null, group: null,
  attach(THREE, scene) {
    this.T = THREE; this.group = new THREE.Group(); this.group.name = 'vehicles'; scene.add(this.group);
    const patch = (mat, paint) => {
      mat.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec4 aCol;attribute vec4 aInst;varying vec3 vBase;varying float vGlow;varying float vDark;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBase=mix(aCol.rgb,aCol.rgb*aInst.rgb,aCol.a);vGlow=aInst.a;vDark=(1.-aCol.a)*(1.-smoothstep(.02,.06,max(aCol.r,max(aCol.g,aCol.b))));');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vBase;varying float vGlow;varying float vDark;')
          .replace('#include <color_fragment>', 'diffuseColor.rgb*=vBase;')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (paint ? 'roughnessFactor=mix(roughnessFactor,.12,vDark);' : ''))
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vBase*vGlow*2.2;');
      };
      mat.customProgramCacheKey = () => 'ow' + paint; return mat;
    };
    this.matPlain = patch(new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0 }), false);
    this.matPaint = patch(new THREE.MeshPhysicalMaterial({ roughness: .42, metalness: .15, clearcoat: 1, clearcoatRoughness: .08 }), true);
    this.matPuff = patch(new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: .5, depthWrite: false }), false);
    for (const m of this.meshes) this.make(m);
  },
  mesh(build, mat = -1, light) {
    const g = new Geo(); build(g); const m = { geo: g, cap: 16, n: 0, casts: light !== false, mat }; m.sh = m; this.meshes.push(m); if (this.T) this.make(m); return m;
  },
  make(m) {
    const T = this.T, g = m.geo, n = g.n, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = g.v[i * 6 + k]; nor[i * 3 + k] = g.v[i * 6 + 3 + k]; col[i * 4 + k] = lin(g.c[i * 4 + k]); } col[i * 4 + 3] = g.c[i * 4 + 3] / 255; }
    const b = m.base = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(pos, 3)); b.setAttribute('normal', new T.BufferAttribute(nor, 3)); b.setAttribute('aCol', new T.BufferAttribute(col, 4)); b.setIndex(g.i); m.geo = null; this.grow(m);
  },
  grow(m) {
    const T = this.T, old = m.im; if (old) { this.group.remove(old); m.cap *= 2; }
    m.inst = new T.InstancedBufferAttribute(new Float32Array(m.cap * 4), 4); m.inst.setUsage(T.DynamicDrawUsage); m.base.setAttribute('aInst', m.inst);
    const im = m.im = new T.InstancedMesh(m.base, this.matPlain, m.cap); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = m.casts; im.receiveShadow = true; im.count = 0;
    if (old) { im.instanceMatrix.array.set(old.instanceMatrix.array); m.inst.array.set(old.geometry.userData.last || []); } this.group.add(im);
  },
  put(m, mat, col = '#ffffff', glow = 0) {
    if (m.n === m.cap) { m.base.userData.last = m.inst.array; this.grow(m); }
    const c = rgb(col), o = m.n * 4, a = m.inst.array, lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; m.im.instanceMatrix.array.set(mat, m.n * 16); a[o] = lin(c[0]); a[o + 1] = lin(c[1]); a[o + 2] = lin(c[2]); a[o + 3] = glow; m.n++;
  },
  /* once a frame, after Drive.draw */
  flush() { for (const m of this.meshes) { const im = m.im; im.count = m.n; im.visible = m.n > 0; if (m.n) { im.instanceMatrix.needsUpdate = true; m.inst.needsUpdate = true; } if (m.paint && im.material !== this.matPaint) im.material = this.matPaint; m.n = 0; } if (typeof Drive !== 'undefined' && Drive.mesh.puff) { const p = Drive.mesh.puff.im; p.material = this.matPuff; p.castShadow = p.receiveShadow = false; } },
  view(e, d, fov) { const m = mLook(e, d), t = Math.tan(fov / 2), a = t * innerWidth / Math.max(1, innerHeight); this.eyeM = (this.eyeM || new Float32Array(16)); this.eyeM.set(m); this.ta = a; this.tb = t; this.la = Math.sqrt(1 + a * a); this.lb = Math.sqrt(1 + t * t); },
  sees(x, y, z, r) { const m = this.eyeM; if (!m) return true; const d = -(m[2] * x + m[6] * y + m[10] * z + m[14]); if (d < -r) return false; const u = Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]), v = Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]); return u - d * this.ta < r * this.la && v - d * this.tb < r * this.lb; },
  shows(x, z, h, r) { return this.sees(x, h / 2, z, r + 3); }, inSun() { return true; },
};
/* the vehicles' own controls swallow the H key; this runs first and lets the people around hear the horn */
addEventListener('keydown', e => { if (e.code === 'KeyH' && !e.repeat) window.onHorn?.(); }, true);
