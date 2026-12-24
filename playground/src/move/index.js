/* Movement: people that walk, sit, gesture and ride, the player's controls and the camera. The parts:
   math.js springs and reach   body.js the skeleton   persona.js how each one carries themselves   arms.js + actions.js poses
   extras.js hair, cloth, bags, bellies   animator.js feet, pose, look   solids.js bumping into things   player.js camera.js npc.js rider.js */
export { createAnimator, Animator, setFloor } from './animator.js';
export { createPlayer, SPEED } from './player.js';
export { createCamera } from './camera.js';
export { createNpc } from './npc.js';
export { poseRider, leave, warmRide, kit } from './rider.js';
export { poseDriver } from './driver.js';
export { startFall } from './fall.js';
export { PERSONA, personaOf } from './persona.js';
export { ACTIONS, SHOTS } from './actions.js';
export { solidsOf } from './solids.js';
