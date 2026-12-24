/* Behind a steering wheel: ride/driver.js, shared by both playgrounds */
import { kit } from './rider.js';
import { makeDriver } from '../../ride/driver.js';
export const poseDriver = makeDriver(kit);
export { leave } from './rider.js';
