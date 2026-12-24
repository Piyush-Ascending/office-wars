# Driving

`drive.js` adds two cars, three motorbikes and a scooter to Office Wars. It needs `engine.js`, and uses `people.js` to draw the rider. It has its own controls, buttons, camera and sound. `test/` is a test track in the same format as the real area; open `driving/test/index.html` through a local web server.

## Vehicles

| Name | Like | Size | Top speed |
| --- | --- | --- | --- |
| `swift` | Maruti Swift | 3.86 x 1.74 x 1.52 m | about 140 km/h |
| `wagon` | Maruti Wagon R | 3.66 x 1.62 x 1.68 m | about 130 km/h |
| `pulsar` | Bajaj Pulsar | 1.36 m between the wheels | about 125 km/h |
| `electric` | An electric street bike | 1.35 m between the wheels | about 90 km/h |
| `scooter` | Honda Activa | 1.26 m between the wheels | about 85 km/h |
| `classic` | An old-style bike | 1.36 m between the wheels | about 115 km/h |

`'car'` and `'bike'` still work and give a `swift` and a `pulsar`. None of them carries a maker's logo or badge.

## Adding it to the game

Load it after `people.js` and `engine.js`.

```js
Drive.setWorld(Area);                                   // ground, surface, solids, roads, parking
const car = Drive.add('swift', x, z, yaw, '#c3202b', y);
const v = Drive.near(P.x, P.y, P.z);                    // the vehicle within reach, or null: offer "Drive" or "Ride"
Drive.enter(v);
Drive.onExit = spot => { /* stand the player at spot.x, spot.y, spot.z, spot.yaw */ };
```

Every frame:

```js
Drive.paused = !!S.panel;
Drive.update(dt);
if (Drive.active) { const c = Drive.camera(dt); cam.eye = c.eye; cam.dir = c.dir; cam.fov = c.fov; }
Drive.draw(P, cam.eye);   // before R.frame; draws every vehicle, and P on the bike
```

While `Drive.active` is set, do not run `updatePlayer`, do not draw the player yourself, and hide the walking buttons. The driving buttons sit in `#dv`, above the game canvas.

- `Drive.vol` is the volume from 0 to 1. `Drive.shakeOn` turns camera shake off.
- `Drive.onEvent = (kind, data)` reports `drift` (metres), `wheelie` (metres, seconds), `crash` (hard), `land` and `drop`, for points or jokes.
- `Drive.rescue()` puts the vehicle back on the nearest road, on the left.
- A solid with `off: true` is ignored, so a barrier or hidden wall can be opened later.

- `Drive.drawRider = (v, rider, bike, bars, noHead) => {}` replaces the built-in rider. `bike` and `bars` are the matrices of the body and the handlebar. In the bike's space the hips go at `[0, v.spec.seat[0], v.spec.seat[1]]`. The hands hold `v.spec.grips` (x is mirrored for the other hand) in the space of `bars`. The feet go on pegs under the hips at about 0.33 m, or forward on the floor when `v.spec.floor` is set.

How each vehicle feels is set in `SPEC` at the top of the file.
