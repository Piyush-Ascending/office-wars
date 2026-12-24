/* One material for everyone: soft wrapped light on skin, sheen on cloth, satin hair, cool rim. Reads per-vertex colour (sRGB), baked shade and surface kind. */
import * as THREE from 'three';
/* fill: extra soft light on faces in the shade. rim: strength 0..2, rimColor: its colour. shade: how strongly the baked soft shadows show. Change them any time. */
export const charLook = { fill: .62, rim: .6, rimColor: new THREE.Color('#a58cff'), shade: 1 };
const U = { cRim: { value: charLook.rim }, cRimCol: { value: charLook.rimColor }, cShade: { value: 1 }, cFill: { value: .5 }, cAtlas: { value: null } };
export function syncLook() { U.cRim.value = charLook.rim; U.cShade.value = charLook.shade; U.cFill.value = charLook.fill; }
export function setAtlas(t) { U.cAtlas.value = t; }
const one = new Uint8Array([255, 255, 255, 255]), blank = new THREE.DataTexture(one, 1, 1); blank.needsUpdate = true; U.cAtlas.value = blank;
export const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 1 });
material.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; attribute vec4 kind; attribute vec2 auv; varying vec4 vTint; varying vec4 vKind; varying vec2 vAuv;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTint = tint; vKind = kind; vAuv = auv;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying vec4 vKind; varying vec2 vAuv; uniform sampler2D cAtlas; uniform float cRim, cShade, cFill; uniform vec3 cRimCol; vec3 gWrap; float gSkin;\nvec3 lin(vec3 c) { return c * (c * (c * .305306 + .682171) + .012523); }')
    .replace('#include <map_fragment>', `vec3 pic = texture2D(cAtlas, vAuv).rgb; float hairK = step(.5, vKind.w), skinK = vKind.z;
      diffuseColor.rgb *= lin(vTint.rgb) * mix(pic, vec3(1.), hairK);
      float strand = sin(vAuv.x * 41. + sin(vAuv.y * 4.) * 1.4) * .5 + sin(vAuv.x * 97. + vAuv.y * 3.) * .3;
      diffuseColor.rgb *= 1. + hairK * strand * .16;
      gWrap = mix(vec3(.10), vec3(.50, .30, .25), skinK); gSkin = skinK * .4; /* skin takes on less of a coloured lamp, so faces stay pleasant at dusk */`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vKind.x + hairK * strand * .10, .05, 1.);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vKind.y;')
    /* light that reaches a little past the edge: warm on skin, almost none on cloth */
    .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'vec3 wrapped = max((vec3(dot(geometryNormal, directLight.direction)) + gWrap) / (1. + gWrap), 0.); vec3 lampC = mix(directLight.color, vec3(dot(directLight.color, vec3(.34, .46, .20))), gSkin); reflectedLight.directDiffuse += mix(wrapped, wrapped * wrapped, .3) * lampC * BRDF_Lambert( material.diffuseColor );'))
    .replace('#include <aomap_fragment>', `float ao = mix(1., vTint.a, cShade); vec3 aoc = pow(vec3(max(ao, .02)), mix(vec3(1.), vec3(.74, 1., 1.08), skinK));
      reflectedLight.indirectDiffuse *= aoc * (1. + cFill * (.35 + .65 * skinK)); reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(vec3(1.), aoc, .55); reflectedLight.directSpecular *= mix(1., ao, .8);`)
    .replace('#include <opaque_fragment>', `float edge = 1. - saturate(dot(normal, normalize(vViewPosition))); float cloth = (1. - skinK) * (1. - hairK) * smoothstep(.6, .9, vKind.x);
      outgoingLight *= 1. + cloth * edge * edge * .55;
      outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .5, .2))), skinK * .06);
      float side = .35 + .65 * smoothstep(-.2, .9, abs(normal.x) * .8 + normal.y * .7);
      outgoingLight += cRimCol * (cRim * pow(edge, 2.6) * side * (.25 + .75 * ao) * mix(1., .75, skinK) * (.35 + .65 * smoothstep(0., .35, dot(diffuseColor.rgb, vec3(.33)))));
      #include <opaque_fragment>`);
};
export const faceMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .2, metalness: 0, side: THREE.DoubleSide });
faceMaterial.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vColor.r < .012 ? .2 : .95;'); };
