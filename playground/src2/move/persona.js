/* How each person carries themselves. Angles in radians, lengths in metres on a 1.58 m body.
   slouch: upper back forward   chest: chest out (-) or in (+)   chin: head down (+)   wide: half the stance   out: toes out   weight: how far the hips go over one leg
   stride: step length   bounce: up and down   sway: hips and shoulders side to side   swing: arms   elbow: bend while walking   twist: hips against chest
   belly, waist: how far the front and the sides stand out   breath: per second   glance: how often they look round   pace: strolling speed
   walk: what each arm [left, right] keeps doing while strolling (null = swing)   idles: [weight, left arm, right arm, extras] */
const BASE = { slouch: .04, chest: 0, chin: 0, wide: .098, out: .16, weight: .022, stride: 1, bounce: 1, sway: 1, swing: 1, elbow: .3, twist: 1, belly: .165, waist: .165, breath: .24, glance: 1, pace: .85, tempo: 1, walk: [null, null], idles: [[1, 'hang', 'hang']] };
const make = o => ({ ...BASE, ...o });
export const PERSONA = {
  fresher: make({ slouch: .03, stride: 1.02, bounce: 1.3, swing: 1.1, glance: 1.7, breath: .28, idles: [[3, 'pocket', 'pocket'], [2, 'strap', 'strap'], [1, 'hang', 'hang'], [1, 'hang', 'strap']] }),
  gamer: make({ slouch: .17, chest: .06, chin: .05, stride: .9, bounce: .7, swing: .65, glance: .5, breath: .2, pace: .7, tempo: .85, walk: ['pocket', 'pocket'], idles: [[4, 'pocket', 'pocket'], [1, 'hang', 'neck'], [1, 'pocket', 'hang']] }),
  achiever: make({ slouch: -.03, chest: -.05, chin: -.04, wide: .085, out: .1, weight: .01, stride: 1.05, bounce: .8, swing: .95, elbow: .45, breath: .26, pace: 1, tempo: 1.1, idles: [[4, 'fold', 'fold'], [1, 'behind', 'behind'], [1, 'hang', 'think']] }),
  fashionista: make({ slouch: -.02, chest: -.05, chin: -.05, wide: .075, out: .22, weight: .04, stride: 1.05, sway: 1.7, bounce: .9, swing: 1.05, twist: 1.35, glance: 1.2, idles: [[3, 'hip', 'hip'], [3, 'hang', 'hip', { side: -1 }], [2, 'hip', 'hang', { side: 1 }]] }),
  corporate: make({ slouch: -.01, chest: -.03, chin: -.02, wide: .075, out: .12, weight: .026, stride: 1, bounce: .85, swing: .85, sway: 1.15, pace: 1, tempo: 1.05, hold: 'mug', walk: ['mug', null], idles: [[3, 'mug', 'strap'], [2, 'mug', 'hang'], [1, 'mug', 'hip', { side: -1 }]] }),
  traditional: make({ slouch: 0, chest: -.02, wide: .07, out: .1, weight: .024, stride: .86, bounce: .7, swing: .7, sway: 1.1, pace: .75, tempo: .95, hold: 'tablet', walk: ['tuck', null], idles: [[4, 'tuck', 'hang'], [1, 'tuck', 'wrist'], [1, 'clasp', 'clasp']] }),
  uncle: make({ slouch: -.05, chest: -.06, chin: -.03, wide: .115, out: .3, weight: .016, stride: .95, bounce: .75, sway: 1.35, swing: .75, belly: .235, waist: .19, breath: .2, glance: .8, pace: .72, tempo: .85, hold: 'mug', walk: ['mug', null], idles: [[4, 'mug', 'pocket'], [2, 'mug', 'back'], [1, 'mug', 'hip']] }),
  lazy: make({ slouch: .2, chest: .06, chin: .02, wide: .105, out: .26, weight: .034, stride: .84, bounce: .6, swing: .55, sway: 1.2, belly: .22, waist: .185, breath: .17, glance: .5, pace: .6, tempo: .75, walk: ['pocket', null], idles: [[3, 'pocket', 'pocket'], [2, 'belly', 'pocket'], [1, 'hang', 'neck']] }),
  hr: make({ slouch: -.03, chest: -.04, chin: .01, wide: .082, out: .12, weight: .014, stride: 1.04, bounce: .85, swing: 1, elbow: .5, breath: .27, glance: 1.5, pace: 1.15, tempo: 1.15, hold: 'tablet', walk: ['tuck', null], idles: [[4, 'tuck', 'write'], [2, 'tuck', 'hip', { side: -1 }], [1, 'tuck', 'hang']] }),
  survivor: make({ slouch: .15, chest: .05, chin: .08, wide: .1, out: .2, weight: .03, stride: .9, bounce: .7, swing: .7, sway: 1.15, breath: .19, glance: .7, pace: .7, tempo: .8, walk: ['strap', null], idles: [[4, 'strap', 'pocket'], [1, 'strap', 'rub'], [1, 'hang', 'hang'], [1, 'strap', 'neck']] }),
  intern: make({ slouch: .05, chin: .05, wide: .07, out: .02, weight: .02, stride: .93, bounce: 1.25, swing: .95, glance: 1.8, breath: .3, pace: .9, tempo: 1.1, hold: 'phone', idles: [[4, 'phone', 'phone'], [1, 'strap', 'strap'], [1, 'clasp', 'clasp']] }),
  bro: make({ slouch: -.02, chest: -.05, chin: -.05, wide: .125, out: .32, weight: .018, stride: 1.02, bounce: .85, sway: 1.9, swing: 1.15, belly: .215, waist: .19, breath: .2, glance: .8, pace: .8, tempo: .9, idles: [[5, 'fold', 'fold'], [1, 'pocket', 'pocket'], [1, 'hang', 'neck']] }),
};
export const personaOf = id => PERSONA[id] || BASE;
