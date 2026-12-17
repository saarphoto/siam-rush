# Siam Rush graphics review

The files here are review captures, excluded from the game bundle. Only the source modules in
`src/gfx` and the small integration points in `game.js` and `main.js` ship. Build from
`source/` with `npm install` and `node build.mjs`. Keep the matching repository assets in
`../assets/`. Do not copy the test captures into the deployment.

## Switches

Use `?gfx=1` for automatic selection. Append `&tier=max` or `&tier=lite` to compare,
or `&adaptive=0` to hold the initial selection. The game’s own existing quality controls still apply.
Device hints are estimates. A high-density iPhone can start at max even if Safari caps its reported
core count. Two consecutive 60-frame windows with at least 18 frames above 23 ms lower automatic
max for this session. Lite skips the existing bloom pass and extra depth and motion samples,
draws three birds instead of five and reduces dust, vapour and edge streaks. A live downgrade bypasses
samples in the shader and retains the depth allocation to avoid rebuilding buffers during a ride.

Each key below accepts `=0` independently. For example, `?gfx=1&fog=0&newobs=0` keeps the base fog
and all the existing obstacle appearances.

- Lighting and surfaces use `wrap`, `daylight`, `glow`, `flicker`, `rays`, `road`, `water`, `foam`,
  `polish`, `cloth`, `leaves`. Water and wet asphalt sample the current painted horizon.
  Moving vehicles and characters do not appear in these approximations.
- Camera and environment use `grade`, `dof`, `motion`, `fog`, `people`, `birds`, `smoke`.
- Driving feedback uses `dust`, `speedfx`, `turbo`, `jump`, `pickup`, `impact`.
- Presentation uses `map`, `city`, `goldcard`, `chest`, `finish`.
- Obstacle variants use `newobs`, or individually `streetobs`, `coastobs`, `marketobs`,
  `jungleobs`, `riverobs`, `seaobs`. Individual model keys in `obstacles.csv` also accept `=0`.
  They replace the visible children of low obstacles only. Every third eligible slot stays original.
  No new spawn or gameplay RNG draw is needed.

## Reproduction

Use Node 24, Playwright and Chromium. The measurements here use Chromium 156.0.8078.79 on Debian
with SwiftShader, portrait 390 × 844 at DPR 1. Set `CHROMIUM` for a different executable.
Run from `source/` in an isolated checkout. These commands use an intercepted local origin, a new
browser for each invocation and ephemeral test state. The fixture blocks remote requests. Browser
fixtures do not contact live accounts or open real rewards. The UI fixture stubs gift application.

```sh
export EVIDENCE="$(mktemp -d)"
node tests/gfx-options.mjs
node tests/gfx.mjs verify ''
node tests/gfx.mjs verify 'gfx=1'
cmp "$EVIDENCE/verify/off.json" "$EVIDENCE/verify/on.json"
node tests/gfx.mjs props
node tests/gfx.mjs before ''
node tests/gfx.mjs after 'gfx=1&tier=max'
node tests/gfx.mjs lite 'gfx=1&tier=lite'
node tests/gfx.mjs ui-before ''
node tests/gfx.mjs ui-after 'gfx=1&tier=max'
node tests/gfx.mjs parity 'tier=max&newobs=1&fog=1'
```

For pixel parity, run the same parity harness against the base source at
`1ed60641b16e5b3cd3d1e80a3a6935565b7649ee` with an empty query and a separate output directory.
Compare the 12 PNGs before transcoding. The verification run uses seed 42, fixed 1/30 s steps
and collision immunity to traverse the course. It compares the first observed frame of each
obstacle, type, XYZ footprint data, low flag, lane, speed, distance and attraction type. A fixed
input run does not cover every possible obstacle sequence or human reaction.

`props/` uses the game renderer and obstacle factory with a close camera. The original is on the
left and the variant on the right. Both share a controlled pose, weather, lighting and the same
slot. Other graphics enhancements are suppressed for those comparisons. World-space visual bounds
are compared before moving the two subjects apart. The script fails above 0.0001 world units.
The CSV reports shared buffer sizes, excluding Three.js objects, driver overhead and any CPU/GPU
copies. A mesh is shared across all instances of that variant.

Ride captures use the actual scene render and speed overlay with a deterministic clock. The HUD
is excluded. Action shots use staged inputs and event state. UI shots include the normal overlays
with tutorial and automatic gift prompts suppressed. The checked-in screenshots use WebP.
Visual particle placement may vary as new meshes consume Three.js UUIDs. Gameplay uses its own RNG.

`frames.csv` contains three synchronized samples after one warm frame, plus counters for the first
sample. Each sample covers the simulation tick and render through a 1-pixel WebGL readback.
PNG encoding and screenshot processing are outside the timed interval. The small sample on a CPU
renderer only characterizes these scenes. It cannot establish mobile FPS, thermal stability,
battery use or Safari frame pacing. For device validation use the existing
`tests/device-frames.js` on an isolated build in Safari Web Inspector. Capture matching routes
after warmup with and without graphics, check p50/p95/p99 against 16.67 ms at 60 Hz, repeat after
the device has warmed up, and check battery saver and reduced motion separately.
