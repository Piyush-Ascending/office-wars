# Delhi traffic, petrol pump, bus stops, lorry yard

Done and running in the game.

- `vehicles/traffic*.js`, `signs.js`, `names.js`: the models, the writing on them and the invented names.
- `traffic/index.js`: seven vehicles that drive the loop by themselves (`v.ai`). They keep left, follow each other, brake and hoot for people and vehicles, and pass what stands still. The bus stops at both stops for about 11 s and opens its doors (`v.doors`, 0 to 1). They cannot be boarded and are not moved by a crash.
- `src/world/sites-data.js`: where everything stands (paving, solids, parked vehicles, "go to" places). `src/world/sites.js`: what it looks like.
- `vehicles/index.js`: far vehicles are one merged mesh each, and basement vehicles are skipped from above ground.

Known: close beside the bus at its stop the picture is about 410k triangles, just over the 400k aim. The lorries are 3.2 m high and stand beside the basement ramp, because the basement is 2.8 m.

Check: `node ride/test/drive-fuzz.mjs built.html auto erick goods ...`
