/* Voices and recorded effects of this playground. See ../audio/core.js. */
import { createAudio } from '../audio/core.js';
import { snd, play } from './ui/sound.js';
import effects from '../assets/audio/effects.bin'; import effectsList from '../assets/audio/effects.json';
import voices from '../assets/audio/voices1.bin'; import voicesList from '../assets/audio/voices1.json';
/* empty here; see PACKS in ../build.mjs */
import trial from '../assets/audio/trial-vehicles.bin'; import trialList from '../assets/audio/trial-vehicles.json'; import crash from '../assets/audio/crash.bin'; import crashList from '../assets/audio/crash.json';

export const { say, sfx, scene, quiet, gesture, ready, has, names } = createAudio({ packs: [{ bytes: effects, list: effectsList }, { bytes: voices, list: voicesList }, { bytes: trial, list: trialList }, { bytes: crash, list: crashList }], loudness: () => snd.vol, spare: play });
/* vendor/drive.js asks here first and makes its own sound when this returns null */
window.Sfx = (name, options) => names.includes(name) ? sfx(name, options) : null;
const WOMEN = ['fashionista', 'corporate', 'traditional', 'hr', 'intern'];
export const sexOf = id => WOMEN.includes(id) ? 'f' : 'm';
