# Where to pick up (paused by Piyush, 24 December)

Playground 1 only. Done: nine vehicles, driving, burnouts, riding poses, falls (`fall.js`, `ragdoll.js`), sounds (`sound.js`), soft smoke (`game.js`).

Next:
1. Sounds: built and running without errors, but loudness and tone are not checked. `test/rec.mjs` records them from the page (paths in it point to /tmp/s). The first bike recordings ended in a crash, so give the bikes a longer free road.
2. Look at smoke once more after the last change of thickness (`p.thick` in vendor/drive.js), and the inside view of the cars, which now looks 3 degrees lower.
3. Phone size, 844x390 and 390x844, with the touch buttons: drive, crash, get up, walk back, pick up.
4. Random driving for broken numbers or passing through barriers. Falls: `test/fuzz.mjs` with 400 crashes had everybody back on their feet.
5. Merge the playground and traffic branches, send the commit to the playground thread, tell Piyush what to try.

Seen once in test pictures from a second camera only: the tarmac disappears and grass shows. Not seen in the game's own camera.
