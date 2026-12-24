# Vehicles: how they are built

Nine vehicles for both playgrounds (`src/`, `src2/`), phones first. The owner called the old ones "bloody awful", so shape and finish matter: they should be recognisable at a glance as the real machine, solid, smooth and shiny, in the stylised but believable manner of the owner's sheet.

- `kit.js`: the modelling tools. Read it all before you start; every function has a comment.
- `cars.js` exports `CARS`, `bikes.js` exports `BIKES`: `{ name(q, part) { ...; return { body, ... } } }`. `part()` gives a new empty Part. `q` is the detail level: 0 close up, 1 near, 2 far. The kit already lowers its own segment counts with q (`tube`, `lathe`, `box`, `cyl`, `spring`, `bolt`); you lower grid sizes and leave out small things.
- `index.js`: levels of detail, colours, lamps, placing. `../vendor/drive.js`: sizes and driving (`SPEC`, `Drive.pose`). Its SPEC numbers (axles, wheel radii, track, seat, grips, pegs, driver) are fixed points: build to them exactly. If one is clearly wrong, say so in the report.
- Look: `node vehicles/test/look.mjs /tmp/<you>/a.jpg swift '#c41e25' '["q","side"]' 0 640x420x2` (header explains views; about 3 s). Reference pictures from the owner's sheet, one strip per vehicle (front, side, rear, top, details): `/home/user/ref/<name>.png`.

## Axes and parts
Metres, y up, +z forward, +x the vehicle's own left. Ground is y = 0. z = 0 lies between the axles as SPEC says: front axle z = +front, rear axle z = -rear. Body fits in z -long..+long, x -side..+side (mirrors may stick out), y up to height.
- car: `body`; `steer` (the steering wheel: centred on its hub, rim in the xy plane, facing the driver at -z); `wheel` (axle along x, centred, outer face towards +x; it is mirrored for the right side by turning round).
- two-wheeler: `body`; `front` (all that turns with the bars; origin at the steering head, +y up along the fork, axle at y = -fork.len, z = 0, +z forward); `wheelF`, `wheelR` (centred, axle along x).
- `paint` is white and takes the vehicle's colour. Two or more tones: use trim colours or `['paint', '#888888']`, which darkens the owner's colour.
- lamps: `head`, `day` (running light), `tail`, `brake`, `blink`, `glow`; they light up by themselves. Good lamps are a `hollow` with reflectors and glowing shapes inside, under a `lens`.
- `print`: 'plate' number plate, 'dial' clocks, 'screen' digital display.

## Rules
- Real proportions first, from your knowledge of the real machine and the reference strip. Then surfaces, then details that catch light.
- **No logos, badges or brand lettering**, though the sheet shows them. A plain chrome bar or nothing at all is fine.
- Triangles for a whole vehicle, wheels counted four or two times: cars q0 up to 22,000, q1 up to 7,000, q2 up to 1,800. Two-wheelers q0 up to 15,000, q1 up to 5,000, q2 up to 1,300. q1 must look the same from 8 m, q2 the same from 40 m. In q2 a car needs no `steer`.
- Building all three levels of one vehicle should take under about 250 ms on this machine.
- The insides show through the glass and there is a driver's-eye view: cars need seats, dashboard, dials, doors' inner faces, floor and roof lining that hold up from the driver's eye (`driver.eye` in SPEC, looking forward), with nothing in the way of the road. Leave the driver's seat free: a person will sit there, hips at `driver.hip`, feet on pedals.
- No holes to see through, no parts poking through others, no back faces showing, no flicker from surfaces lying on each other (keep 2 mm apart).
- Compact, readable code in the style of kit.js. Comments only where they help.
