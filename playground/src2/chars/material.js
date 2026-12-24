/* One material for everyone, faces included. Reads per-vertex colour (tint, sRGB, baked shade in alpha) and surface kind (roughness, metal, skin, hair).
   Cloth gets a weave, skin fine pores, hair a highlight that runs across the strands; all from one small generated texture whose mipmaps make it fade with distance. */
import * as THREE from 'three';
import { DY } from './rig.js';
/* fill: extra soft light on faces in the shade. rim: strength 0..2, rimColor: its colour (only a hint of it is used). shade: how strongly the baked soft shadows show.
   detail: 0..1 weave, pores and strands, 0 skips the work (low quality). grade: 0..1 how far candy colours are pulled towards real cloth. Change them any time. */
export const charLook = { fill: .6, rim: .6, rimColor: new THREE.Color('#ffe9cf'), shade: 1, detail: 1, grade: 1 };
const U = { cRim: { value: .6 }, cRimCol: { value: new THREE.Color() }, cShade: { value: 1 }, cFill: { value: .5 }, cDetail: { value: 1 }, cGrade: { value: 1 }, cAtlas: { value: null }, cWeave: { value: null } };
export function syncLook() {
  U.cRim.value = charLook.rim; U.cShade.value = charLook.shade; U.cFill.value = charLook.fill; U.cDetail.value = charLook.detail; U.cGrade.value = charLook.grade;
  const c = charLook.rimColor, l = c.r * .3 + c.g * .5 + c.b * .2, k = .3; U.cRimCol.value.setRGB((l + (c.r - l) * k) * 1.05, l + (c.g - l) * k, (l + (c.b - l) * k) * .9);
}
export function setAtlas(t) { U.cAtlas.value = t; }
const one = new Uint8Array([255, 255, 255, 255]), blank = new THREE.DataTexture(one, 1, 1); blank.needsUpdate = true; U.cAtlas.value = blank;
/* 128 x 128, repeating: rg slope of a twill weave, b its tone, a soft cloudy noise */
U.cWeave.value = (() => {
  const N = 128, d = new Uint8Array(N * N * 4), h = new Float32Array(N * N), tone = new Float32Array(N * N), T = 16, c = N / T, rnd = []; let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < T * 2; i++) rnd.push(R());
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = x / c | 0, j = y / c | 0, u = (x % c + .5) / c, v = (y % c + .5) / c, over = (i + j) % 4 < 2, a = over ? v : u, along = over ? (u + (i + j) % 2) / 2 : (v + (i + j) % 2) / 2; h[y * N + x] = Math.sqrt(Math.max(0, 1 - (a * 2 - 1) ** 2)) * (.55 + .45 * Math.sin(along * Math.PI)); tone[y * N + x] = .5 * rnd[over ? j : T + i] + .5 * h[y * N + x]; }
  const cloud = new Float32Array(N * N); for (const [n, w] of [[4, .45], [8, .28], [16, .17], [32, .10]]) { const g = Array.from({ length: n * n }, R), S = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * n, Y = y / N * n, i = X | 0, j = Y | 0, a = S(X - i), b = S(Y - j), G = (p, q) => g[q % n * n + p % n]; cloud[y * N + x] += w * ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b); } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, H = (a, b) => h[(b + N) % N * N + (a + N) % N]; d[k * 4] = 128 + (H(x - 1, y) - H(x + 1, y)) * 110; d[k * 4 + 1] = 128 + (H(x, y - 1) - H(x, y + 1)) * 110; d[k * 4 + 2] = tone[k] * 255; d[k * 4 + 3] = Math.max(0, Math.min(1, (cloud[k] - .5) * 1.7 + .5)) * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
})();
/* where flushed skin sits is told from the place in the resting body, so head, neck, ears and the moving face agree */
const HEADY = (1 + DY).toFixed(4), patch = function (s) {
  Object.assign(s.uniforms, U); s.uniforms.cFlush = this.userData.flush;
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 tint; attribute vec4 kind; attribute vec2 auv; varying vec4 vTint; varying vec4 vKind; varying vec2 vAuv; varying vec3 vBind; varying vec3 vBindN; uniform float cGrade;
vec3 linV(vec3 c) { return c * (c * (c * .305306 + .682171) + .012523); }`)
    .replace('#include <uv_vertex>', `#include <uv_vertex>
      vKind = kind; vAuv = auv; vBind = position; vBindN = normal;
      { vec3 c = tint.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, .001), l = dot(c, vec3(.30, .55, .15));
        /* dyed cloth: strong colours lose a good part of their strength and get deeper, white turns to off-white; hair and hard things get half of that */
        vec3 g = mix(vec3(l), c, 1. - .52 * smoothstep(.12, .75, sat)); g *= mix(1., .74, smoothstep(.15, .7, sat) * smoothstep(.25, .8, hi)); g *= mix(vec3(1.), vec3(.90, .875, .835), smoothstep(.55, .95, lo));
        /* skin: calmer red patches, a little less orange */
        vec3 k = c; k.g = mix(k.g, max(k.g, k.r * .70), .85); k.b = mix(k.b, max(k.b, k.r * .555), .85); k = mix(vec3(dot(k, vec3(.30, .55, .15))), k, .93) * vec3(.90, .872, .85);
        float dress = step(.7, kind.x) * (1. - kind.w); c = mix(mix(c, g, cGrade * mix(.55, 1., dress)), k, kind.z * cGrade); vTint = vec4(linV(c), tint.a); }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vTint; varying vec4 vKind; varying vec2 vAuv; varying vec3 vBind; varying vec3 vBindN; uniform sampler2D cAtlas, cWeave; uniform float cRim, cShade, cFill, cDetail, cGrade; uniform vec3 cRimCol; uniform vec2 cFlush; vec3 gWrap, gStrand = vec3(0.); float gSkin, gHair = 0.;`)
    .replace('#include <map_fragment>', `vec3 pic = texture2D(cAtlas, vAuv, vKind.z * 3.6).rgb; float hairK = step(.5, vKind.w), skinK = vKind.z, clothK = (1. - skinK) * (1. - hairK) * smoothstep(.66, .8, vKind.x), hideK = (1. - skinK) * (1. - hairK) * smoothstep(.36, .40, vKind.x) * (1. - smoothstep(.46, .52, vKind.x));
      float picL = dot(pic, vec3(.3, .55, .15)); pic = mix(pic, mix(vec3(picL), pic, .66) * mix(.86, 1., picL), cGrade * (1. - skinK)); pic = mix(pic, vec3(picL * picL) * vec3(1., 1.01, 1.03), skinK * .75 * cGrade); /* stubble: a grey shadow, not freckles */
      diffuseColor.rgb *= vTint.rgb * mix(pic, vec3(1.), hairK);
      float strand = 0., rough = 0.; vec4 wv = vec4(.5); vec2 wUv = vec2(0.);
      if (cDetail > .01) {
        vec3 an = abs(vBindN); wUv = an.y > .78 ? vBind.xz : an.x > an.z ? vBind.zy : vBind.xy; float knit = smoothstep(.91, .94, vKind.x);
        float cloud = texture2D(cWeave, wUv * 3.1 + .37).a - .5; wv = texture2D(cWeave, wUv * mix(9.5, 6.2, knit)); float px = length(fwidth(vAuv)) * 97.;
        strand = hairK * (sin(vAuv.x * 41. + sin(vAuv.y * 4.) * 1.4) * .5 + sin(vAuv.x * 97. + vAuv.y * 3.) * .3) * (1. - smoothstep(.8, 2.4, px));
        diffuseColor.rgb *= 1. + cDetail * (strand * .30 + clothK * (cloud * .30 + (wv.b - .5) * .42) + hideK * (cloud * .5 + (wv.a - .5) * .25) + skinK * ((wv.a - .5) * .035 + cloud * .05));
        rough = cDetail * (clothK * (wv.b - .5) * .16 + skinK * ((wv.a - .5) * .22 + cloud * .10) + hideK * (wv.a - .5) * .35 + strand * .10);
      }
      if (cFlush.x + cFlush.y > .004 && skinK > .5) {
        /* x: pink on cheeks, nose tip, ears. y: red that climbs from the neck over the whole face */
        vec3 h = vec3(abs(vBind.x), vBind.y - ${HEADY}, vBind.z); vec2 q = (h.xy - vec2(.104, .168)) / vec2(.050, .036), n = (h.xy - vec2(0., .168)) / vec2(.034, .024); float front = smoothstep(.02, .10, h.z), ear = smoothstep(.215, .245, h.x) * smoothstep(.06, .11, h.y) * smoothstep(.32, .26, h.y);
        float pink = cFlush.x * clamp((exp(-dot(q, q)) + .55 * exp(-dot(n, n))) * front + .85 * ear, 0., 1.);
        float rise = mix(-.16, .52, sqrt(cFlush.y)), red = cFlush.y * smoothstep(rise + .06, rise - .16, h.y) * smoothstep(-.17, -.10, h.y) * step(h.x, .34); red *= .62 + .38 * clamp(exp(-dot(q, q) * .6) * front + exp(-dot(n, n)) * front + ear, 0., 1.);
        diffuseColor.rgb *= mix(vec3(1.), vec3(1.05, .56, .61), pink * .92); diffuseColor.rgb *= mix(vec3(1.), vec3(1.00, .42, .36), red * .80);
      }
      gWrap = mix(vec3(.08), vec3(.42, .25, .20), skinK); gSkin = skinK * .5; /* skin takes on less of a coloured lamp, so faces stay pleasant at dusk */`)
    .replace('#include <normal_fragment_maps>', `if (cDetail > .01) {
        /* directions along the surface, from how things change between neighbouring pixels */
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), p1 = cross(q1, normal), p0 = cross(normal, q0); vec2 uvw = mix(wUv, vAuv, hairK), d0 = dFdx(uvw), d1 = dFdy(uvw);
        vec3 tT = p1 * d0.x + p0 * d1.x, tB = p1 * d0.y + p0 * d1.y; float tl = max(dot(tT, tT), dot(tB, tB)); float ti = tl > 0. ? inversesqrt(tl) : 0.;
        gStrand = hairK * normalize(tB + 1e-9); gHair = hairK * step(1e-12, tl) * cDetail;
        normal = normalize(normal + (tT * (wv.r - .5) + tB * (wv.g - .5)) * ti * cDetail * clothK * .75);
      }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vKind.x + rough + hairK * .14 + clothK * .04 - skinK * .02, .05, 1.);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vKind.y;')
    /* light that reaches a little past the edge: warm on skin, almost none on cloth. Hair: a soft band across the strands */
    .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `vec3 wrapped = max((vec3(dot(geometryNormal, directLight.direction)) + gWrap) / (1. + gWrap), 0.); vec3 lampC = mix(directLight.color, vec3(dot(directLight.color, vec3(.34, .46, .20))), gSkin); reflectedLight.directDiffuse += mix(wrapped, wrapped * wrapped, .3) * lampC * BRDF_Lambert( material.diffuseColor );
      if (gHair > 0.) { float th = dot(gStrand, normalize(directLight.direction + geometryViewDir)), sn = sqrt(max(0., 1. - th * th)); reflectedLight.directSpecular += gHair * irradiance * (.045 * pow(sn, 60.) + material.diffuseColor * .55 * pow(sn, 14.)); }`))
    .replace('#include <aomap_fragment>', `float ao = mix(1., vTint.a, cShade); vec3 aoc = pow(vec3(max(ao, .02)), mix(vec3(1.), vec3(.86, 1., 1.05), skinK));
      reflectedLight.indirectDiffuse *= aoc * (1. + cFill * (.35 + .65 * skinK)); reflectedLight.indirectSpecular *= ao * ao * (1. - .45 * hairK - .3 * clothK); reflectedLight.directDiffuse *= mix(vec3(1.), aoc, .55); reflectedLight.directSpecular *= mix(1., ao, .8);`)
    .replace('#include <opaque_fragment>', `float edge = 1. - saturate(dot(normal, normalize(vViewPosition)));
      outgoingLight *= 1. + clothK * edge * edge * .38;
      outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .5, .2))), skinK * .10);
      float side = .35 + .65 * smoothstep(-.2, .9, abs(normal.x) * .8 + normal.y * .7);
      outgoingLight += cRimCol * (.62 * cRim * pow(edge, 3.2) * side * (.25 + .75 * ao) * mix(1., .6, skinK) * (.25 + .75 * smoothstep(0., .35, dot(diffuseColor.rgb, vec3(.33)))));
      #include <opaque_fragment>`);
};
/* the shared material; and one per person, the same program with its own flush (userData.flush: x blush, y anger, 0..1) */
export function personMaterial() { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 1 }); m.userData.flush = { value: new THREE.Vector2() }; m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'people'; return m; }
export const material = personMaterial();
syncLook();
