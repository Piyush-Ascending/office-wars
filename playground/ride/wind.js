/* Wind on people who ride: one vector for hair and loose cloth (extras.js), and a ripple in the clothes themselves, done in the vertex shader. */
import { Vector3, Vector4 } from 'three';
/* Change any of these any time. full: air speed (m/s) at which cloth is close to its most; cloth: metres the clothes lift off; hair: how far hair and ties stream back; breeze: m/s of air that is always there */
export const windLook = { full: 17, cloth: .045, hair: 1, breeze: .6 };

/* wind felt by somebody moving through the air. x y z: direction, s: strength 0..1, phase: runs faster with more wind, gust: slow ups and downs */
export class Wind {
  constructor() { this.dir = new Vector3(0, 0, -1); this.s = 0; this.phase = 0; this.t = Math.random() * 50; this.on = new Vector4(); }
  /* velocity of the vehicle, and how much of the wind gets to the person */
  update(dt, vx, vy, vz, share = 1) {
    this.t += dt; const t = this.t, b = windLook.breeze, x = -vx + Math.sin(t * .31) * b, y = -vy * .5 + .15 * b, z = -vz + Math.cos(t * .23) * b, l = Math.hypot(x, y, z), k = 1 - Math.exp(-dt * 7); if (l > .01) { this.dir.lerp(V.set(x / l, y / l, z / l), k); const m = this.dir.length(); if (m > .05) this.dir.multiplyScalar(1 / m); else this.dir.copy(V); }
    const gust = 1 + .17 * Math.sin(t * 1.9 + Math.sin(t * .83) * 2) + .10 * Math.sin(t * 5.3 + 1); this.s += (Math.min(1, share * (1 - Math.exp(-Math.pow(l / windLook.full, 1.25) * 1.9)) * gust) - this.s) * k; this.phase = (this.phase + dt * (5 + 21 * this.s)) % (Math.PI * 200); return this;
  }
}
const V = new Vector3();

/* A copy of the people's material that ripples, so nobody else pays for it. Cloth only: not skin, hair, metal, shoes or anything on the head.
   The lift depends on the place alone and goes straight out from the middle of trunk, arm or leg, so layers (braces on a shirt, a hem over a waist) move together.
   rBody: bind heights between which clothes are found, knee, crotch; rArm: shoulder x y, direction of the arm */
const GLSL = `uniform vec4 rWind, rBody, rArm;
vec3 rLift(inout vec3 n, vec3 p, vec4 k) {
  float c = step(.5, k.x) * step(k.y, .3) * step(k.z, .3) * step(k.w, .3) * smoothstep(rBody.x, rBody.x + .07, p.y) * (1. - smoothstep(rBody.y - .06, rBody.y, p.y)) * rWind.y; if (c <= 0.) return vec3(0.);
  float s = p.x < 0. ? -1. : 1., x = abs(p.x), legs = 1. - smoothstep(rBody.w - .10, rBody.w + .02, p.y), sleeve = smoothstep(rArm.x - .01, rArm.x + .06, x) * (1. - legs), shin = 1. - smoothstep(rBody.z - .16, rBody.z + .04, p.y);
  vec3 q = vec3(x - rArm.x, p.y - rArm.y, p.z), d = vec3(rArm.zw, 0.), arm = q - d * dot(q, d), o = mix(vec3(x - .10 * legs * smoothstep(0., .08, x), 0., p.z), arm, sleeve); o = vec3(o.x * s, o.yz) / (length(o) + .02);
  /* most on the back, on sleeves and on the calves, where it is loose; least where the wind presses the cloth on */
  float a = max(max(sleeve * .55, shin * .6), smoothstep(.45, -.55, o.z)) * .86 + .14;
  vec3 k1 = vec3(17. * s, 34., -24.); float g = dot(p, vec3(23., -13., 19.)) + rWind.x * .53, f = dot(p, k1) + rWind.x + 1.2 * sin(g), m = rWind.z * c * a;
  vec3 e = k1 * (cos(f) * .40 * m); n = normalize(n - (e - n * dot(e, n)) * .9); return o * (m * (.42 + .40 * sin(f) + .18 * sin(g * 1.7 + 2.)));
}
`;
export function windy(base, body, arm) {
  const m = base.clone(); m.wind = new Vector4(0, 0, 0, 0);
  m.onBeforeCompile = (s, r) => { base.onBeforeCompile(s, r); s.uniforms.rWind = { value: m.wind }; s.uniforms.rBody = { value: body }; s.uniforms.rArm = { value: arm }; s.vertexShader = s.vertexShader.replace('void main() {', GLSL + 'void main() {').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 rOut = rLift(objectNormal, position, kind);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += rOut;'); };
  m.customProgramCacheKey = () => 'windy' + base.customProgramCacheKey(); return m;
}
/* on(char, wind) every frame, off(char) at the end */
const worn = new WeakMap();
export function dress(char, DY) { const mesh = char.mesh; if (!mesh) return null; let w = worn.get(char); if (!w) worn.set(char, w = { calm: mesh.material, wild: windy(mesh.material, new Vector4(.10, .97 + DY, .275 + DY * .5, .475 + DY), armOf(char.rest)) }); return w; }
const armOf = r => { const a = r.armL, x = r.handL.x - a.x, y = r.handL.y - a.y, l = Math.hypot(x, y); return new Vector4(a.x, a.y, x / l, y / l); };
export function flutter(char, wind, DY) { const w = dress(char, DY); if (!w) return; if (char.mesh.material !== w.wild) char.mesh.material = w.wild; w.wild.wind.set(wind.phase, wind.s, windLook.cloth, 0); }
export function calm(char) { const w = worn.get(char); if (w && char.mesh.material === w.wild) char.mesh.material = w.calm; }
/* builds the shader ahead of time, so that getting on does not stop the picture for a moment */
export function warm(char, view, DY) { const w = dress(char, DY); if (!w) return; char.mesh.material = w.wild; try { view.renderer.compile(char.object, view.camera, view.scene); } finally { char.mesh.material = w.calm; } }
