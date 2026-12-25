/* node lines.mjs > lines.json: every line of src/talk.js with its speaker. What the player says is recorded by all characters, since the player can be any of them. */
import { TALK } from '../../src/talk.js';
const all = [], who = ['fresher', ...Object.keys(TALK).filter(k => k !== 'fresher')];
for (const owner in TALK) for (const part in TALK[owner]) TALK[owner][part].say.forEach((l, i) => { for (const w of l.me ? who.filter(k => k !== owner || k === 'fresher') : [owner]) all.push({ who: w, key: `${owner}.${part}.${i}`, mood: l.mood || '', text: l.text }); });
console.log(JSON.stringify(all, null, 1));
