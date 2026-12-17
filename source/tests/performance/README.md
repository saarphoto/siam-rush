# Siam Rush route benchmark

Run from `source/` in an isolated checkout with the matching `../assets/`.
Use Node 24 and Chromium (156.0.8078.79 on Debian in this run). Set
`CHROMIUM` if the executable is outside `/usr/bin/chromium`.

```sh
npm ci
node tests/perf-switches.mjs
node tests/routes.mjs before '' 12 > before.jsonl
node tests/routes.mjs after v2=1 12 > after.jsonl
node tests/routes.mjs pair v2=1 12 --paired > paired.jsonl
```

The original baseline used source from 6e96138. The first measurement
command above exercises the equivalent disabled path on this branch.
The runner bundles a test copy in memory, freezes the simulation clock,
uses a fresh browser context and serves fixtures locally. For the recorded
before/after run a loopback static server served assets. The checked-in
runner serves the same files through Playwright interception. Network
and first-load timings are sensitive to that difference. External fonts
were blocked and the existing optional sign_logo.png was unavailable.
The test bypasses the menu, weather selection and loading screen. It calls
applyCity and startRun with the default game settings. No real account or
player state is used.

## Records

- before.json and after.json contain the per-route JSON lines in routes.
  The six revisitMs values printed on stderr are two cycles through cnx,
  usm, kpg after loading every route. They time applyCity only.
- times measures a complete tick including synchronous WebGL readback
  in ms. cpu measures time to return from tick before readback, which may
  include driver stalls. first starts before applyCity and includes the
  first frame. load stops when applyCity resolves. First bkk is a no-op.
  dist is in meters. Each PNG is the final WebGL canvas after 4 warm-up
  and 12 measured frames at fixed simulation dt of 1/60 second.
- calls includes shadow and postprocessing passes. shadow counts only
  shadow draw submissions. tris counts submitted triangles. live counts
  positive alpha slots out of 700. geometries and textures are renderer
  resource counts after each route, not byte estimates. heap is the JS
  heap snapshot in bytes and varies with garbage collection. No GPU
  byte counter was available.
- paired.json uses a separate snapshot after 360 simulation updates.
  It alternates original and experimental drawing in ABBA order without
  advancing the camera. This tests draw submission and particle range
  selection only. A separate frame inserts completion barriers after
  shadows and the scene to estimate pass costs. The shadow interval
  includes scene traversal and setup. Barrier times add overhead.

## Device checks before release

Use an isolated local build and a disposable Safari profile on a real
iPhone. Paste ../device-frames.js into Web Inspector before each ride.
Compare the same quality level on the same device with Low Power Mode off.
Record at least three runs per route and variant, checking the p95/p99
intervals and hitch count over 1,800 animation frames. Compare cold and
repeat loads separately. Desktop software rasterization cannot establish
the 16.67 ms device target.
