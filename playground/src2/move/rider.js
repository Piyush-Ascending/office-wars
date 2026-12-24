/* On two wheels and behind a steering wheel. The code is shared by both playgrounds: ride/rider.js, ride/driver.js; here is what differs */
import * as math from './math.js';
import * as skeleton from './body.js';
import { ARM } from './arms.js';
import { Extras } from './extras.js';
import { personaOf } from './persona.js';
import { FORM, DY, HEAD } from '../chars/rig.js';
import { makeRider } from '../../ride/rider.js';
export const kit = { math, skeleton, ARM, Extras, personaOf, form: FORM, DY, head: FORM.head, eye: HEAD.eyeY - 1 };
/* leave(char) puts everything back when the ride is over. The animator calls offBike, the same thing, every frame */
export const { poseRider, leave, warmRide } = makeRider(kit), offBike = leave;
