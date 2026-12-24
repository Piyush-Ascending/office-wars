# Delhi traffic: where it stands (paused 24 Dec 2026, not joined to the game yet)

Done, seen only in the test studio (`node vehicles/test/look.mjs out.jpg <model> '#colour'`):
`vehicles/names.js` (all invented names), `signs.js` (one 1024 sheet), `traffic-kit.js`, `traffic-small.js`, `traffic-big.js`, `traffic.js` (sizes, driving numbers, `_d` models with a driver inside).
Models: auto, autoblack, erick, yellowbike, purplebike (each also `_d`), goods, garbage, water, fueltruck, bus. Three levels each.
Small edits in shared files: `vehicles/kit.js` and `vehicles/index.js` ("sign" material, model list).

Known faults
- auto: some points are not numbers (NaN warning from computeBoundingSphere); find and fix
- bus is over budget: 31k / 11k / 2.2k triangles, aim for 25k / 8k / 1.5k. Lorries slightly over at levels 1 and 2
- not looked at since their last changes: garbage, delivery bikes, e-rickshaw, water tanker; bus doors opening never tried
- the full game has not been built or run with these models

Next
1. `vendor/drive.js`: near() skips v.ai; vehicle-to-vehicle check allows for long ones instead of 7 m (driving thread agreed)
2. `src/move/player.js`: around() uses 3.5 m, too short for a 12 m bus
3. `src/world/sites*.js`, called from outside.js, with rects in data.js:
   petrol pump x 48..108, z 42..83.4 (inside of the north straight; entry in the west, exit in the east; canopy x 64..92, z 58..74, 6 islands, shop behind, price pylon, petrol tanker parked at about 101, 56);
   lorry yard x 82..114, z -74..-46 beside the basement ramp (the basement is 2.8 m high, the lorries 3.2 m, so they stand outside it);
   bus bays on the outer side: north at x about 5, south at x about 30, moving the lamp posts there back; cones, barriers, signs, food carts
4. `traffic/index.js`: bus and others drive the loop by themselves, on the left (outer lane: +x at z -88, -x at z +88), stop at the bays, brake for people and vehicles
5. Parked ones to drive at the plaza, about x -12..-18, z 39.9
6. Measure: under 400k triangles and 130 calls in the busiest view. Falls stay off (Drive.falls = false)
Then send the commit to the "Build Office Wars playground" thread, which publishes. Say in the result that look-alike names instead of real logos were the coordinator's choice.
