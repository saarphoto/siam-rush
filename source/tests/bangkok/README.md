# Bangkok sunset ride

This is a separate 15-second art and handling demo for SIAM RUSH. From `source/` run
`npm install`, `node build.mjs --bangkok` and `python3 -m http.server 3092 --directory dist`.
Open [the opt-in route](http://localhost:3092/bangkok/?gfx=1) in a portrait browser with WebGL 2.
The regular build command stays `node build.mjs`. A clean regular build produces no demo files.
The optional build puts a copy of all demo resources in `dist/bangkok/`, so that directory can
also be served by itself under `/bangkok/`. Review captures are outside both builds.

The original tuk-tuk, driver, brand art, sky, painted storefronts, asphalt, trees, pedestrians,
hazards and music come from this repository. The street, stalls, illuminated signs, gates, bridge
and riverside architecture are created in code. The demo does not load a profile, awards system,
game backend or saved settings. Coins are a local counter reset on replay. Impacts give
feedback and let the player finish the tour. This test layout has its own placements and timer.
It makes no changes to the twelve game routes or their difficulty.

## Controls

Swipe left or right to change lanes, and up to jump. Tapping the left, middle or right third
also works. On a keyboard, use the arrows, Space and P. Follow the coins, avoid vehicles and carts,
and jump over coconuts and suitcases. Sound starts muted. Hiding the page pauses play.

## Switches

Append each option to `?gfx=1`, for example `?gfx=1&fog=0&spray=0`. The URL applies for that visit.
The demo uses the existing graphics mode selector. Use `&tier=max` or `&tier=lite` to force a level,
or `&adaptive=0` to hold the initial choice. Automatic mode can lower quality after two
60-frame windows that each have at least 18 intervals over 23 ms. The initial device hints
cannot identify a specific iPhone chip. Lite limits the main drawing buffer to 400,000 pixels,
reduces mirror size, samples and particle counts, and omits traffic and palms from reflections.
Max permits up to 1,040,000 main pixels. Both levels are subject to device pixel ratio caps.

| Group | Options |
| --- | --- |
| Market | `market=0` stalls and parasols, `steam=0` food steam, `lanterns=0` hanging strings, `glow=0` light halos |
| Street life | `palms=0` trees, `crowd=0` walkers and vendors |
| River | `temples=0` shrines and stupas, `gates=0` arches, `skyline=0` 3D towers |
| Light and surfaces | `sun=0` sun and rays, `fog=0` atmospheric depth, `wet=0` wet road finish, `reflections=0` mirror pass for road and river |
| Tuk-tuk | `chrome=0` moving highlights, `tail=0` tail lighting and plate, `motion=0` camera moves |
| Feedback | `spray=0` tyre spray, `sparks=0` pickup and impact flashes, `fireworks=0` finish fireworks |

Food steam depends on the stalls. Turning off road wetness leaves the river mirror available.
Reduced motion also suppresses extra camera moves and transient particles.

## Checks and captures

With that server running, set `CHROMIUM` to a local Chromium binary if it differs from
`/usr/bin/chromium`. Set `PORT` for a different local server port. From `source/` run the following.

- `node tests/bangkok-play.mjs` exercises the built script on a synthetic RAF clock at 100 ms steps
  in an empty Playwright context. It checks opt-in isolation, touch controls, keyboard pause,
  a full round, replay, storage and outgoing request origins.
- `node tests/bangkok-frames.mjs` writes WebP pairs and counters under `evidence/bangkok/`.
  Only the in-memory test entry point changes. It seeks to matching times on a centred path,
  samples WebGL before the HTML controls, and counts both camera passes. The pickup example
  visits the preceding coin first. A given `*-off.webp` maps to the `scene` field's
  `*-on.webp` in [draws.json](draws.json). The `lite-off` sample is the forced Lite comparison.
- `node tests/bangkok-film.mjs` uses a fixed steering script, original music and FFmpeg to
  capture 360 gameplay frames as a 15-second MP4. Rendering 24 frames per second of video
  gives no measurement of interactive frame rate.
- `node tests/gfx-options.mjs` covers the shared tier guard and switch logic.

The attached counts were recorded with Chromium and SwiftShader at 390 by 844 CSS pixels
and device pixel ratio 1. Calls, submitted triangles and points are per frame. The texture
counter includes allocations retained from earlier frames during that page visit. Shader work,
overdraw and memory bandwidth can increase at zero extra draw calls. A real phone is needed
to evaluate sustained frame times, thermal behaviour and input latency in Safari.
