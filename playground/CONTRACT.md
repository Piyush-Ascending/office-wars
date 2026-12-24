# Office Wars playground: how the parts fit

A test area for the new look of the game: a small office cabin beside the driving test track, twelve characters, cars and bikes, a new interface. three.js, WebGL2, one self-contained HTML file. **Most players are on phones.**

`node build.mjs [out.html]` builds. `node shot.mjs out.jpg 640x360 "js"...` takes pictures (read its header). While several people work at once, build to your own file (`node build.mjs dist/<yourname>.html`, then `HTML=dist/<yourname>.html node shot.mjs ...`).

References to open and look at: `/tmp/ref-characters.png` (the character sheet: the target for people) and `/tmp/ref-office.png` (the mood for light, colour and materials: take the feeling, do not copy).

## Who owns what
| Folder | Owner |
| --- | --- |
| `src/chars/`, `tools/chars/`, `assets/chars/` | Characters |
| `src/move/` | Movement |
| `src/world/`, `src/render/`, `tools/world/`, `assets/world/` | World and light |
| `src/ui/`, `assets/ui/` | Interface |
| everything else (`main.js`, `talk.js`, `legacy/`, build) | Lead |

Edit only your own folders. Every folder holds a working placeholder with the exact interface to keep: same exports, same argument order, same returned members. You may add members. If you need a change elsewhere, say so in your final report.
Do not run git. Do not install global packages. Do not kill processes you did not start.

## Units and axes
Metres, y up. Yaw 0 faces +z; forward = (sin yaw, 0, cos yaw). A character faces +z at rest, so its own left is +x. Colours in the code are sRGB hex; three.js colour management stays on.

## Characters `src/chars/index.js`
`rig.js` is the shared skeleton: names, rest positions, all rest rotations zero. **It is fixed.** Movement is written against it.
- `loadCharacters(progress)`, `createCharacter(id)` -> `{ id, info, object, bones, rest, extras, props, face, updateFace(dt), dispose() }`
- `object`: Group, its origin on the floor between the feet. `bones`: by name. `rest`: Vector3 by name, in character space.
- `extras`: `[{ name, parent, bone, kind: 'hair'|'cloth'|'bag'|'belly', stiff, damp, limit }]`: extra bones for hair, cloth, bags and bellies. Movement swings them with springs by rotating them (belly: small scale and shift). `bones` holds them too.
- `props`: `{ mug, phone, tablet, ... }` meshes already attached to a hand, `.visible` toggled by whoever needs them.
- `face`: `{ blink 0..1, talk 0..1, mood, lookX -1..1, lookY -1..1 }`, plain numbers others write; `updateFace(dt)` shows them (and blinks by itself now and then). Moods: `flat smile laugh angry shock sad sleepy smug`.

## Movement `src/move/index.js`
- `createAnimator(char)` -> `{ update(dt, motion), play(name), busy }`
- motion: `{ x, y, z, yaw, speed (m/s), turn (rad/s), lean, air, action, seat, look }`. `look`: world point `{x,y,z}` for head and eyes, or null. `seat`: `{ x, y, z, yaw, h (seat height), kind: 'chair'|'sofa'|'stool'|'recline' }`; x, z is where the hips go.
- actions (loop until changed): `null idle type phone drink cross hips call lean sleep talk dance clap`. One-shots for `play()`: `wave laugh nod shrug facepalm cheer namaste point think`.
- `createPlayer(world)` -> `{ motion, update(dt, input, camYaw, npcs), teleport(spot) }`; `input = { x, y, run, jump }`, x right, y forward, -1..1. Collides with `world.solids`, NPCs and vehicles (`window.Drive.vehicles`: x, z, yaw, spec.side, spec.long).
- `createCamera(world)` -> `{ state: { yaw, pitch, dist }, look(dx, dy), zoom(k), update(dt, motion, camera), snap(), talk(motionA, motionB), endTalk() }`
- `createNpc(char, animator, spot, world)` -> `{ char, motion, spot, update(dt, playerMotion, camera), talkTo(playerMotion), endTalk(), play(name) }`
- `poseRider(char, { v, body, bars, noHead, steer, dt })`: puts the character on a two-wheeler. `body`, `bars`: column-major 4x4 Float32Arrays. In body space the hips go at `[0, v.spec.seat[0], v.spec.seat[1]]`; hands on `v.spec.grips` (x mirrored) in `bars` space; feet on pegs under the hips about 0.33 m high, or forward on the floorboard when `v.spec.floor` is set. `noHead`: hide the head (first-person view).

## World `src/world/index.js`
- `createWorld(view, progress)` -> `{ spawn, ground(x,z,y), surface(x,z,y), solids, roads, parking, vehicles, spots, seats, places, inside(x,z), update(dt, motion, camera), setTime(name), time }`
- `ground, surface, solids, roads, parking`: exactly the format in the header of `vendor/drive.js`. `vendor/track.js` is the test track people already drive on: keep its roads, ramp, jump, yard and underground parking at the same coordinates so the driving feels the same; make it look new.
- `spots`: where people are: `{ id, x, y, z, yaw, action, seat?, path? }` (`path`: `[[x,z],...]` to stroll along). One per character id in `rig.js` CAST, the player's own character is hidden from the room.
- `seats`: seats the player may use, same shape as `motion.seat`. `places`: named teleports `{ x, y, z, yaw }`.
- times: `day golden dusk night`. Default `dusk`.

## View `src/render/index.js`
- `createView(canvas)` -> `{ renderer, scene, camera, look, focus, setQuality('low'|'medium'|'high'|'auto'), render(dt), pace(dt) }`
- `focus`: the player, where shadows are sharpest. `pace(dt)`: gets every frame's real length and lowers or raises resolution and effects.
- `look`: `{ list: [{ key, label, min, max, step }], get(key), set(key, value), preset(name), presets: [names] }`: exposure, colour strength, warmth, contrast, bloom, rim light, shadow softness and so on, for the look panel in the interface.
- `scene.environment` is set, so ordinary MeshStandardMaterial looks right.

## Interface `src/ui/index.js`
`createUI(root, on)`; `on` is the object in `main.js`: call its functions. Methods main calls: `loading(0..1)`, `ready({cast, look, time, quality, vol, places, touch})`, `setMode('menu'|'walk'|'talk'|'drive', info)`, `prompt({kind, label, to} | null)`, `dialog({id, name, tag, text, choices, last})`, `closeDialog()`, `toast(text, kind)`, `setCharacter(id)`, `setPlace('cabin'|'track')`, `drive({kmh, drift, wheelie})`, `update(dt, {motion, yaw, vehicles, npcs})`, and the live object `input {x, y, run, jump}`.

## Budgets (phone)
At most 150 draw calls and 400k triangles in the busiest view, 6 MB for the whole HTML file: characters 2.5 MB, world 2 MB, interface 300 KB. No network requests. No allocation storms per frame.

## Ground rules
- Free tools and own work only. No logos, brands, real people or real company names.
- The game is for adults and every character is clearly an adult office worker. Swinging parts are hair, clothes, bags and bellies only. Nothing sexualised.
- Text on screen: plain, short, readable at arm's length on a phone.
- The machine has 4 cores shared by five workers and no GPU. Keep test pictures small (640x360), take several in one run, and do not render what you will not look at. Keep every full CPU job short.
- Look at your own pictures critically next to the reference and iterate until it honestly holds up. Say what does not.
