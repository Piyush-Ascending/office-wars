# Voices and recorded effects

`core.js` is shared. `src/audio.js` and `src2/audio.js` join it to each playground. Clips are packed by `tools/audio/pack.mjs` into `assets/audio/*.bin` with a list beside each. Everything packed is free to use commercially, and it is the same set everywhere:
- `effects`: CC0 recordings from the main game (`tools/audio/from-main-game.py`).
- `voices1`: every line of `src/talk.js`, spoken by the open Kokoro-82M model (`tools/audio/lines.mjs`, then `free-voices.py`). What the player says is there in all characters' voices. Run both again after changing `talk.js`, or the new lines stay silent.
- `crash`: shouts from the same model, and CC0 recordings cut by `tools/audio/free-crash.sh`. Shouts keep their order, because the speech bubbles go by number.
- `voices2` and `trial-vehicles` are empty.

Credits: `docs/CREDITS-SOUND.md`.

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
