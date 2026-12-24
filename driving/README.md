# Driving

`drive.js` adds a car and a bike to Office Wars. It needs `engine.js`, and uses `people.js` to draw the rider. It has its own controls, buttons, camera and sound. `test/` is a test track in the same format as the real area; open `driving/test/index.html` through a local web server.

## Adding it to the game

Load it after `people.js` and `engine.js`.

```js
Drive.setWorld(Area);                                   // ground, surface, solids, roads, parking
const car = Drive.add('car', x, z, yaw, '#d6dade', y);  // or 'bike'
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

How each vehicle feels is set in `SPEC` at the top of the file.
