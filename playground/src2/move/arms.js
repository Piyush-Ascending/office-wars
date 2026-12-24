import { FORM } from '../chars/rig.js';
/* Where hands go. Every pose is written for the left arm in rest coordinates and mirrored for the right one.
   One arm is 17 numbers: hand x y z, elbow direction x y z, finger direction x y z, palm direction x y z, how firmly the hand keeps that turn,
   shoulder up, shoulder forward, and how much the hand belongs to the hips or to the floor instead of the chest. */
export const ARM = 17;
/* a relaxed hand, by the length of the arm. Heads became smaller than the poses expected: hands that go to the face stop nearer to it */
const HANG = .915 - .362 * FORM.arm + .004;
const put = (o, i, s, x, y, z, ex, ey, ez, fx = 0, fy = -1, fz = .1, nx = -1, ny = 0, nz = 0, k = 0, up = 0, fwd = 0, hips = 0, floor = 0) => {
  o[i] = x * s; o[i + 1] = y; o[i + 2] = z; o[i + 3] = ex * s; o[i + 4] = ey; o[i + 5] = ez; o[i + 6] = fx * s; o[i + 7] = fy; o[i + 8] = fz; o[i + 9] = nx * s; o[i + 10] = ny; o[i + 11] = nz; o[i + 12] = k; o[i + 13] = up; o[i + 14] = fwd; o[i + 15] = hips; o[i + 16] = floor;
};
export { put };
/* (o, i, s, b, t): array, offset, side, body { belly, waist }, time */
export const ARMS = {
  hang: (o, i, s, b, t) => put(o, i, s, Math.max(.245, b.waist + .08), HANG, .045 + Math.sin(t * .7 + s) * .004, .35, 0, -1),
  pocket: (o, i, s, b) => put(o, i, s, .158, .502, .055, 1, .1, -.5, -.22, -1, -.10, -1, 0, -.25, .8, .008, .004, .85),
  hip: (o, i, s, b) => put(o, i, s, b.waist + .012, .655, .035, 1, .12, -.25, -.45, -.45, .75, -.85, .1, -.5, .8, .01, 0, .6),
  back: (o, i, s, b) => put(o, i, s, .075, .66, -.205, 1, 0, -.35, -1, -.15, -.1, 0, .1, -1, .8, 0, -.012),
  behind: (o, i, s, b) => put(o, i, s, .062, .652 + (s > 0 ? .02 : 0), -.2 - (s > 0 ? .02 : 0), 1, 0, -.3, -1, -.12, -.05, 0, .1, -1, .85, 0, -.015),
  fold: (o, i, s, b) => s > 0 ? put(o, i, s, .018, .79, b.belly + .058, .75, -.75, .12, -1, .16, -.18, 0, 0, -1, .85, .006, .022) : put(o, i, s, .022, .742, b.belly + .09, .75, -.75, .12, -1, .10, -.12, 0, 0, -1, .85, .006, .026),
  mug: (o, i, s, b, t) => put(o, i, s, .178, .735 + Math.sin(t * .9) * .004, b.belly + .028, .55, -.75, -.4, -.42, .10, 1, -1, 0, -.42, 1),
  tuck: (o, i, s, b) => put(o, i, s, .105, .70, b.belly + .045, .85, -.5, -.3, -1, .10, .30, -.25, .22, -1, .9, 0, .01),
  write: (o, i, s, b, t) => { const w = Math.sin(t * .23) > -.2 ? 1 : 0; put(o, i, s, .055 + Math.sin(t * 5.1) * .012 * w, .765 + Math.sin(t * 7.7) * .006 * w, b.belly + .105, .85, -.55, -.1, -.75, -.25, .4, -.3, -.6, -.7, .8, 0, .012); },
  phone: (o, i, s, b, t) => s > 0 ? put(o, i, s, .055, .79, b.belly + .095, .6, -.85, -.1, -.30, .85, .45, -.35, .35, -.85, .95, 0, .01) : put(o, i, s, .085, .765 + Math.max(0, Math.sin(t * 6.3)) * .008, b.belly + .1, .6, -.85, -.1, -.70, .62, .35, -.5, .2, -.8, .85, 0, .01),
  strap: (o, i, s, b) => put(o, i, s, .135, .775, .155, .85, -.6, -.15, -.25, .85, .1, -.35, 0, -.9, .8),
  neck: (o, i, s) => put(o, i, s, .10, .985, -.115, .9, .75, -.1, -.8, .3, -.4, .2, 0, 1, .7, .03, 0),
  rub: (o, i, s, b, t) => put(o, i, s, .07 + Math.sin(t * 3) * .012, 1.015, .185, .8, -.5, .1, -.3, .95, -.05, 0, 0, -1, .8, .02, .02),
  think: (o, i, s) => put(o, i, s, .045, .935, .165, .55, -.85, .15, -.35, .85, -.05, -.2, .1, -1, .8, .01, .018),
  wrist: (o, i, s, b) => put(o, i, s, .03, .69, b.belly + .055, .8, -.6, -.2, -1, .05, .1, 0, 0, -1, .8),
  clasp: (o, i, s, b) => put(o, i, s, .028, .645 + (s > 0 ? .012 : 0), b.belly + .045 + (s > 0 ? .025 : 0), .85, -.3, -.4, -.85, -.5, .05, 0, 0, -1, .8),
  belly: (o, i, s, b) => put(o, i, s, .06, .705 + (s > 0 ? .02 : 0), b.belly + .048 + (s > 0 ? .012 : 0), .9, -.45, -.2, -1, .05, .05, 0, 0, -1, .85),
  lap: (o, i, s) => put(o, i, s, .118, .59, .205, .8, .1, -.7, -.2, -.35, 1, 0, -1, 0, .85, 0, 0, 1),
  rest: (o, i, s) => put(o, i, s, .3, .74, .08, .5, 0, -1, 0, -.1, 1, 0, -1, 0, .8),
  call: (o, i, s) => put(o, i, s, .168, 1.02, .045, .85, -.6, .1, -.12, 1, -.05, -1, 0, 0, .9, .03, 0),
  sip: (o, i, s) => put(o, i, s, .045, .995, .20, .9, -.45, .15, -.35, .35, .8, -.9, 0, -.4, 1, .02, .022),
  pray: (o, i, s) => put(o, i, s, .024, .80, .235, .95, -.35, -.1, -.05, 1, .12, -1, 0, 0, 1),
};
