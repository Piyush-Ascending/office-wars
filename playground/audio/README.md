# Voices and recorded effects

`core.js` is shared. `src/audio.js` and `src2/audio.js` join it to each playground. Clips are packed by `tools/audio/pack.mjs` into `assets/audio/*.bin` with a list beside each. `effects` holds free (CC0) recordings from the main game, see `docs/CREDITS-SOUND.md`; `voices1` and `voices2` are empty until lines are recorded. Raw ElevenLabs clips stay out of this public repository: their terms do not allow effects to be handed out as separate files.

## Lines for `main.js` (both trees)
- import: `import * as audio from './audio.js';`
- `talk()`: `S.talk = { npc, node: lines.start, part: 'start', all: lines, i: 0 }`. `step()`: after `T.node = T.all[c.go];` add `T.part = c.go;`
- `say()`: with the gesture, `audio.gesture(l.act, null, audio.sexOf(who));`. Before `S.talk.speaker = ...`: ``S.talk.voice = audio.say(who, `${npc.spot.id}.${S.talk.part}.${i}`);``
- the mouth in `update()`: `S.talk.voice ? S.talk.voice.level() : <the present movement>`. `voice.mouth()` gives `{ open, wide, round }`.
- `endTalk()`: `S.talk.voice?.stop();`. A new `say()` stops the one before it.
- `emote()`: `audio.gesture(name, null, audio.sexOf(S.me));`
- paused: `if (S.paused) return audio.quiet();`
- after `frameUp(dt)`: `audio.scene(dt, { camera: cam, me: { motion: m }, others: npcs.filter(n => n.char.object.visible).map(n => ({ id: n.spot.id, motion: n.motion })), inside: world.inside, driving: S.mode === 'drive', time: world.time });`

`ui/sound.js` has to offer its context as `window.Snd = { ctx }`, as `src2` does.
Vehicles call `window.Sfx(name, { volume, rate, loop })`: null when there is no recording, otherwise `{ set({ volume, rate }), stop() }`.
