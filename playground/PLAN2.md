# Playground 2: the grown-up version

The first build of playground 1 is kept as the git tag `playground-1-first` and in the project files; testers stay on it for now. `src/` moves on: same mascot style from the sheet, stronger expressions and the testers' fixes.
Playground 2 is `src2/`, `assets/world2`, `assets/ui/faces2.webp`. Movement feel, features and screen structure stay; the look moves from child-like to adult. Read CONTRACT.md for the interfaces.

**Why.** The owner's view: the first one is very good but "very kid centric, very colorful"; the older official game was "bland", "muted and dull". Aim between: grounded, rich, mature. Think premium stylised PC game set in an Indian start-up office at golden hour, not toys and not grey.

**Palette.** charcoal and ink neutrals, walnut, cognac leather, concrete, brass, deep green `#24423f`, deep teal, brick red. One accent: amber `#e9a820`. Violet is no longer a theme colour. Natural green trees. Contrast from light, not from saturated paint.

**Rules**
- Everyone is an adult office worker. No sexualised bodies, poses or motion. No real people, brands or logos. Free, own-made assets only (procedural is best).
- No detailed vehicle models now: `vendor/*`, `vehicles` geometry and driving values stay as they are.
- Must run better than playground 1 on a laptop with integrated graphics and a Galaxy S21 FE. Any added shader cost needs a cheaper path on low/medium. Keep the single file under about 5.5 MB.
- Edit only your own files (below). Others work in the same tree at the same time: keep files loadable at every save, do not git commit, stash, checkout or reset, do not kill processes you did not start (a light bake is running).
- Build and look: `V=2 node build.mjs /tmp/<you>/p.html` then `HTML=/tmp/<you>/p.html node shot.mjs /tmp/<you>/a.jpg 844x390 "js"...` (see shot.mjs, `UI=1 TOUCH=1` for the interface). `window.PG` is the handle, see the end of src2/main.js. If somebody else's half-saved file breaks your build, wait a moment and retry.
- 4 cores without a GPU are shared by everyone: one browser at a time each, few and small shots, no more than about a minute per check. Finish within roughly 25 minutes. Good and finished beats perfect.
- Look critically at your own pictures next to playground 1. End with a short report: what changed, what you checked and saw, what is still weak, exact tunables. No long write-up.

**Who owns what**
1. body: `src2/chars/rig.js`, `src2/chars/real.js`, `src2/move/*`
2. people's surface: `src2/chars/material.js`, `src2/chars/face.js`, `src2/chars/index.js`
3. world: `src2/world/*`, `tools/world/*`, `assets/world2`
4. light and speed: `src2/render/*`
5. interface: `src2/ui/*`, `src2/index.html`, `src2/talk.js`
`src2/main.js` belongs to the lead: put needed lines in your report.

**Second round (24 Dec evening).** Vehicles, riding pose (`move/rider.js`), springs and wind (`move/extras.js`) in both trees belong to the driving thread: do not edit them. `ui/sound.js` goes to the sound thread after this build. Voices will call for a mouth driven by `face.mouth = { open, wide, round }` (0..1 each, null when there is none, then `face.talk` as now).
Who: A `src2/chars/*` (faces). B all of `src/` and `assets/ui/faces.webp` (playground 1). C everything else in `src2/`, main.js included.

## Where to pick up (paused 24 Dec, 23:04 UTC)
- Playground 1 (`src/`) is live with the nine vehicles. Playground 2 is scrapped.
- Next: merge the real falls and crash sounds from `claude/project-thread-6vm0nn`, then remove `Drive.falls = false` in `src/main.js`.
- Then: merge the Delhi traffic, bus and petrol pump from `claude/project-thread-4ec0xa`. Test on High at 844x390 (`tools/live.mjs`) before each update of the link.
