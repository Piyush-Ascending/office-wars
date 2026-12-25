/* The street vehicles: what each is like to drive, and who builds it. Models that end in _d carry their own driver and drive by themselves. */
import { Part } from './kit.js';
import { thin } from './bikes-thin.js';
import { auto, erick, delivery } from './traffic-small.js';
import { goods, garbage, tanker, bus } from './traffic-big.js';
import { NAMES } from './names.js';
const S = Drive.SPEC, slow = { burn: 0, gears: [5, 9, 13, 18, 24], camera: { back: 4.6, up: 2.0, look: 1.15 }, exit: 1.1 };
S.auto = { ...S.wagon, ...slow, name: 'Auto', three: true, mass: 460, spin: 330, drive: 'rear', front: 1.10, rear: 1.01, half: .50, track: .565, tyre: .10, wheel: .21, power: 9e3, push: 1300, top: 17, brake: 4200, agile: 7.5, grip: 1.0, circles: [[.86, .52], [.1, .62], [-.80, .64]], long: 1.39, side: .66, height: 1.75, voice: { low: 24, range: 74, thump: .62, whine: 0, eng: .9 }, driver: { hip: [0, .66, .18], wheel: { at: [0, .94, .64], tilt: 1.05, r: .27 }, eye: [0, 1.30, .42] } };
S.erick = { ...S.auto, name: 'E-rickshaw', mass: 420, spin: 300, front: 1.14, rear: .96, half: .40, track: .43, tyre: .085, wheel: .22, power: 3.2e3, push: 800, top: 8.4, brake: 3200, gears: null, circles: [[.95, .42], [.1, .50], [-.85, .52]], long: 1.40, side: .53, height: 1.77, voice: { low: 0, range: 0, thump: 0, whine: 1, eng: 0 }, driver: { hip: [0, .78, .14], wheel: { at: [0, 1.08, .60], tilt: 1.05, r: .27 }, eye: [0, 1.38, .36] } };
const boxed = name => ({ ...S.pulsar, name, long: 1.10, height: 1.43, mass: 235, tuck: .1, hop: .7, circles: [[.66, .33], [0, .36], [-.72, .36]] }); S.yellowbike = boxed(NAMES.yellowApp + ' bike'); S.purplebike = boxed(NAMES.purpleApp + ' bike');
const lorry = (name, long, front, rear, more = {}) => ({ ...S.fortuner, ...slow, name, drive: 'rear', mass: 6200, spin: 22000, front, rear, half: .98, track: .98, tyre: .28, wheel: .47, power: 118e3, push: 15000, top: 23, brake: 42000, grip: .92, agile: 4.2, roll: 700, drag: 2.6, gears: [4, 8, 13, 18, 25], steer: .66, steerIn: 2.6, steerBack: 4.5, circles: [[long - 1.15, 1.18], [long * .36, 1.24], [-long * .28, 1.24], [-long + 1.15, 1.18]], long, side: 1.24, height: 3.2, exit: 1.75, camera: { back: 9.6, up: 3.4, look: 2.3 }, voice: { low: 21, range: 58, thump: .38, whine: 0, eng: 1.2 }, driver: { hip: [-.5, 1.50, long - 1.24], wheel: { at: [-.5, 1.84, long - .78], tilt: .75, r: .23 }, eye: [-.5, 2.18, long - 1.0] }, ...more });
S.goods = lorry('Goods truck', 3.75, 2.45, 1.95); S.garbage = lorry('Garbage truck', 4.15, 2.85, 1.75, { mass: 7600, height: 3.4 }); S.water = lorry('Water tanker', 3.90, 2.60, 1.85, { mass: 8200, tanker: true }); S.fueltruck = lorry('Petrol tanker', 3.90, 2.60, 1.85, { mass: 8200, tanker: true });
S.bus = { ...lorry('City bus', 6, 2.95, 3.30, { height: 3.4, track: 1.09, half: 1.09, wheel: .48 }), side: 1.28, circles: [[4.7, 1.27], [2.4, 1.28], [0, 1.28], [-2.4, 1.28], [-4.7, 1.27]], ai: true, doorway: 1.3 };
for (const k of ['auto', 'erick', 'yellowbike', 'purplebike', 'goods', 'garbage', 'water', 'fueltruck', 'bus']) { const s = S[k]; if (s.half) s.wheels = [[s.front, s.three ? 0 : -s.half], [s.front, s.three ? 0 : s.half], [-s.rear, -s.half], [-s.rear, s.half]]; }
const also = (to, from) => { S[to] = { ...S[from], ai: true }; };

const FOLK = { a: { shirt: '#e8e2d2', pants: '#39404f', skin: '#b97a50' }, b: { shirt: '#d94f7a', pants: '#2b2540', skin: '#c98a5e', hair: '#17110f' }, c: { shirt: '#3a7bd5', pants: '#23262e', skin: '#9a5f3a', glasses: true }, d: { shirt: '#3f9a5f', pants: '#4a4036', skin: '#d29a6c', beard: 'full' } };
const MAKE = {
  auto: (q, p) => auto(q, p), autoblack: (q, p) => auto(q, p, { top: '#1d1f23' }), auto_d: (q, p) => auto(q, p, { driver: {}, riders: [[.24, FOLK.b], [-.26, FOLK.c]] }), autoblack_d: (q, p) => auto(q, p, { top: '#1d1f23', driver: { shirt: '#8d9096', skin: '#8f5735', beard: 'full' }, riders: [[0, FOLK.a]] }),
  erick: (q, p) => erick(q, p), erick_d: (q, p) => erick(q, p, { driver: { shirt: '#dfe6ee', beard: 'tash', skin: '#a96a43' }, riders: [[.22, FOLK.d], [-.22, FOLK.b]] }),
  yellowbike: (q, p) => delivery(q, p, { cell: 'yellowApp', col: '#ffc400' }), purplebike: (q, p) => delivery(q, p, { cell: 'purpleApp', col: '#6a22c9' }),
  yellowbike_d: (q, p) => delivery(q, p, { cell: 'yellowApp', col: '#ffc400', who: { beard: 'tash', skin: '#b97a50' } }), purplebike_d: (q, p) => delivery(q, p, { cell: 'purpleApp', col: '#6a22c9', who: { glasses: true, skin: '#c98a5e' } }),
  goods: (q, p) => goods(q, p), garbage: (q, p) => garbage(q, p), water: (q, p) => tanker(q, p), fueltruck: (q, p) => tanker(q, p, { fuel: true }), bus: (q, p) => bus(q, p),
};
S.autoblack = { ...S.auto, name: 'Black-top auto' }; for (const k of ['auto', 'autoblack', 'erick', 'yellowbike', 'purplebike']) also(k + '_d', k);

/* three-wheelers have one wheel in front, turned by the handlebar; doors may stand open */
const pose = Drive.pose; Drive.pose = v => {
  const p = pose(v), s = v.spec; if (s.three) { const m = mMul(p.ground, mTrans(0, s.wheel, s.front)); p.wheelF = mMul(m, mRotY(-v.delta), mRotX(v.spinF)); p.steer = mMul(p.body, mTrans(...s.driver.wheel.at), mRotX(s.driver.wheel.tilt), mRotZ(v.delta * .9)); }
  if (v.doors !== undefined) p.swing = v.doors > .001 ? mMul(p.body, mTrans(Math.min(1, v.doors * 4) * .07, 0, -v.doors * s.doorway)) : p.body; return p;
};

/* most triangles for each level; what is over gets thinned out */
const MOST = { small: [20000, 6500, 1700], big: [24000, 8000, 2200] }, THIN = [[.0006, .93, 0], [.003, .8, .015], [.009, .5, .05]];
export const TRAFFIC = {}; for (const k in MAKE) TRAFFIC[k] = (q, part) => {
  const o = MAKE[k](q, part), all = Object.keys(o).filter(n => o[n] instanceof Part), sum = () => all.reduce((n, k) => n + o[k].tris * (k === 'wheel' ? 4 : 1), 0), most = MOST[S[k].long > 2 ? 'big' : 'small'][q]; let [far, turn, tiny] = THIN[q]; for (let i = 0; i < 6 && sum() > most; i++) { for (const n of all) if (!n.startsWith('wheel')) for (const b in o[n].b) if (!'print sign lamp glass'.includes(b)) { const one = new Part(q); one.b = { [b]: o[n].b[b] }; thin(one, far, turn, tiny, q ? .9 : .98); o[n].b[b] = one.b[b]; } far *= 1.8; turn -= .1; tiny *= 1.3; } return o;
};
