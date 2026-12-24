/* The five two-wheelers; bikes-parts.js holds what they share. */
import { Part } from './kit.js';
import { thin } from './bikes-thin.js';
import { pulsar } from './bikes-pulsar.js';
import { r3, h2r } from './bikes-sport.js';
import { electric, scooter } from './bikes-city.js';
export const BIKES = { pulsar, r3, h2r, electric, scooter };
/* most triangles for each level, and how to thin a shape out until it fits: [how far a surface may move, how much its shading may turn (cosine), smallest loose piece] */
const MOST = [15000, 5000, 1300], THIN = [[.0005, .92, 0], [.002, .75, .02], [.006, .4, .07]];
for (const k in BIKES) {
  const make = BIKES[k]; BIKES[k] = (q, part) => {
    const o = make(q, part); if (o.body.stand) o.stand = o.body.stand; const all = Object.keys(o).filter(n => o[n] instanceof Part), sum = () => all.reduce((n, k) => n + o[k].tris, 0); let [far, turn, tiny] = THIN[q];
    for (let i = 0; i < 6 && sum() > (i ? MOST[q] : 0); i++) { for (const n of all) if (!n.startsWith('wheel')) thin(o[n], far, turn, tiny, q ? .9 : i ? .98 : 1); far = Math.min(far * 1.9, [.008, .02, .032][q]); turn -= .12; tiny *= 1.25; } return o;
  };
}
