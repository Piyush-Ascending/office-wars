/* Small maths for the movement: springs that do not care about the frame rate, frames and two-bone reach. Nothing here allocates per call. */
import { Vector3, Quaternion } from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
export const fract = v => v - Math.floor(v);
export const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const bump = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));          /* up between a and b, down between c and d */
/* piecewise curve through [x0, y0, x1, y1, ...] */
export function curve(p, x) { const n = p.length; if (x <= p[0]) return p[1]; for (let i = 2; i < n; i += 2) if (x <= p[i]) return lerp(p[i - 1], p[i + 1], (x - p[i - 2]) / (p[i] - p[i - 2])); return p[n - 1]; }
/* soft noise, -1..1, from three sines */
export const wander = (t, s = 0) => (Math.sin(t + s * 1.7) + Math.sin(t * .617 + s * 3.1) + Math.sin(t * 1.43 + s * 5.3)) / 3;

/* a damped spring, solved exactly: any frame length gives the same motion. w: speed in rad/s, z: 1 = no overshoot */
export class Spring {
  constructor(w = 10, z = 1, x = 0) { this.w = w; this.z = z; this.x = x; this.v = 0; }
  set(x) { this.x = x; this.v = 0; return x; }
  to(target, dt, w = this.w) {
    const z = this.z, a = this.x - target, v = this.v;
    if (z >= .999) { const b = v + w * a, e = Math.exp(-w * dt); this.x = target + (a + b * dt) * e; this.v = (b - w * (a + b * dt)) * e; }
    else { const d = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(d * dt), s = Math.sin(d * dt), b = (v + z * w * a) / d; const x = e * (a * c + b * s); this.v = e * ((b * d - z * w * a) * c - (a * d + z * w * b) * s); this.x = target + x; }
    return this.x;
  }
}

const X = new Vector3(), Y = new Vector3(), Z = new Vector3();
/* rotation of a frame whose y axis is `dir` and whose z axis leans towards `ref` */
export function frame(out, dir, ref) {
  Y.copy(dir).normalize(); Z.copy(ref).addScaledVector(Y, -ref.dot(Y)); let l = Z.length();
  if (l < 1e-5) { Z.set(0, 0, 1).addScaledVector(Y, -Y.z); l = Z.length(); if (l < 1e-5) { Z.set(1, 0, 0); l = 1; } }
  Z.multiplyScalar(1 / l); X.crossVectors(Y, Z);
  const a = X.x, b = Y.x, c = Z.x, d = X.y, e = Y.y, f = Z.y, g = X.z, h = Y.z, i = Z.z, t = a + e + i; let s;
  if (t > 0) { s = .5 / Math.sqrt(t + 1); return out.set((h - f) * s, (c - g) * s, (d - b) * s, .25 / s); }
  if (a > e && a > i) { s = 2 * Math.sqrt(1 + a - e - i); return out.set(.25 * s, (b + d) / s, (c + g) / s, (h - f) / s); }
  if (e > i) { s = 2 * Math.sqrt(1 + e - a - i); return out.set((b + d) / s, .25 * s, (f + h) / s, (c - g) / s); }
  s = 2 * Math.sqrt(1 + i - a - e); return out.set((c + g) / s, (f + h) / s, .25 * s, (d - b) / s);
}

/* after a reach: D points along the limb, P to the side its middle joint went */
export const D = new Vector3(), P = new Vector3();
/* two-bone reach: from `a`, with lengths l1 and l2, to `t`. The middle joint goes towards `pole` (a direction).
   Writes the middle joint and the end that was really reached. Eases off before the limb is quite straight, so it never snaps. */
export function reach(a, t, l1, l2, pole, mid, end, ease = .035) {
  D.subVectors(t, a); let d = D.length(); const max = l1 + l2, soft = max * ease; if (d < 1e-6) { D.set(0, -1, 0); d = 1e-6; } else D.multiplyScalar(1 / d);
  const from = max * .998 - soft; if (d > from) d = from + soft * (1 - Math.exp(-(d - from) / soft)); const min = Math.abs(l1 - l2) + .06; if (d < min) d = min;
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c);
  P.copy(pole).addScaledVector(D, -pole.dot(D)); let l = P.length(); if (l < 1e-4) { P.set(0, 0, 1).addScaledVector(D, -D.z); l = P.length() || 1; } P.multiplyScalar(1 / l);
  mid.copy(a).addScaledVector(D, c * l1).addScaledVector(P, s * l1); end.copy(a).addScaledVector(D, d); return d;
}

/* yaw, pitch, roll: turn first, then nod, then tilt. pitch > 0 looks down, roll > 0 tips to the character's right */
const qa = new Quaternion();
export function euler(out, pitch, yaw, roll) {
  const a = Math.sin(pitch / 2), b = Math.cos(pitch / 2), c = Math.sin(yaw / 2), d = Math.cos(yaw / 2), e = Math.sin(roll / 2), f = Math.cos(roll / 2);
  out.set(a * d, b * c, -a * c, b * d); return out.multiply(qa.set(0, 0, e, f));
}
