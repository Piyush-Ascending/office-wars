# Coming off: interface of ride/fall.js

`export const fallLook = {...tunables}` and `export function makeFall(kit)` -> `startFall(char, o)`. `kit` is the one from src*/move/rider.js (`kit.person` = makePerson(kit), made by makeRider, holds `of(char)`, `leave`, limbs ...).

`o`: `{ v, kind: 'bike'|'car', vel: [x,y,z] speed just before the hit (m/s), hard: speed into the wall (m/s), body, bars: matrices of the vehicle at that moment, ground(x,z,y), solids }` (`solids` in the format of the header of vendor/drive.js; v keeps moving by itself after the hit: it slides on its side or rolls to a stop; read v.x, v.z, v.yaw, v.spec).
Returns `f`:
- `f.update(dt)`: poses the character for this frame. Returns `false` when they stand on their own feet and the walking animation can take over, else `true`.
- `f.phase`: 'fly' | 'slide' | 'lie' | 'up'; `f.focus` [x,y,z] middle of the body, for the camera; `f.spot` `{x,y,z,yaw}` where they stand at the end (kept up to date all the time).
- `f.onHit = (kind, strength) => {}` set by the caller: 'body' when the body hits ground or wall, 'step' when a foot is put down.
