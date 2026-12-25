# Coming off: interface of ride/fall.js

`makeFall(kit)` -> `startFall(char, o)`. `kit` comes from src/move/rider.js.
`o`: `{ v, kind: 'bike'|'car', vel: [x,y,z] just before the hit, hard, body, bars: matrices at that moment, ground(x,z,y), solids }`.
Returns `f`:
- `f.update(dt)` poses the character; `false` once they stand and the walking animation can take over.
- `f.phase` 'fly' | 'slide' | 'lie' | 'up'; `f.focus` middle of the body; `f.heading` which way they fly; `f.touch` where they land; `f.spot` `{x,y,z,yaw}` where they stand at the end.
- set by the caller: `f.onHit(kind, power)` ('body', 'step') and `f.onCue(what, k)`: 'land', 'skid' (k 0 to 1), 'rest', 'up', 'stand'. ride/game.js hangs sounds, faces, dust, marks and comic words on these.
Numbers to change: `fallLook` in fall.js.
