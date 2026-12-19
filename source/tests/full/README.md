# Bangkok full ride

This is a standalone review build based on the short sunset demo. The standard build and the original routes are unchanged. The full route reuses the road game, Bangkok obstacle tables, passenger missions, sound, power-ups, rewards and end-of-run UI. Each visit starts a temporary session. The build injects an in-memory storage binding and omits the original page's boot, updater and profile import. There is no map, store, tracking, cross-device progression or connection to a production profile.

From `source/` with Node and Chromium installed, run

```sh
npm install
node build.mjs --full
python3 -m http.server 3092 --directory dist
```

Open [the full ride](http://localhost:3092/full/?gfx=1). Swipe left and right to change lanes, or tap the side thirds. Swipe up or tap the centre to honk. Ramps launch the vehicle. Use P or the pause control to pause and resume. Reload to discard the temporary session. Use [the short ride](http://localhost:3092/full/?gfx=1&full=0) for comparison.

## Reproducible checks

In another terminal in `source/` run

```sh
node tests/full-ride.mjs
AUTO=1 node tests/full-ride.mjs
node tests/full-route.mjs
```

Use `CHROMIUM` and `PORT` to override the browser executable and port. Both smoke runs drive the minified bundle via a controlled animation clock. They check opt-in, touch and keyboard input, sound, pause, restart, loss, retry and storage isolation. AUTO includes the original mission card and opening shot. All requests stay on the local server.

The route test uses an in-memory browser bundle with a fixed gameplay seed of 901. It advances the simulation at 45 steps per second between samples. Only this traversal replenishes invulnerability to reach the finish without steering. It compares obstacle types and positions, distance, earnings, ramps and state at each checkpoint, then checks a win and restart. The normal entry contains no test hooks. Use `SHOTS=/tmp/bangkok-samples node tests/full-route.mjs` for screenshots and sample data.

The seven nonzero samples include both WebGL passes at a 390 × 844 viewport. Three.js counts submissions even when the test skips actual rasterization between captures. The data exclude HTML overlays and the 2D speed canvas. Resource counts reflect what was loaded in that tab up to that sample. These tests do not establish phone frame times, memory usage in bytes or thermal performance. Test on a real iPhone before making any production decision.

## Switches

Append each option to `?gfx=1`. Without that opt-in the full bundle is never requested.

| Option | Effect |
| --- | --- |
| `full=0` | Return to the separate 15-second ride |
| `mission=0` | Skip the passenger briefing while keeping the mission |
| `motion=0` | Start directly in chase view, skipping the intro and its briefing |
| `taps=0` | Keep native swipes and keyboard controls only |
| `speedfx=0` | Skip speed strokes at the edges |
| `bends=0` | Straighten the render path |
| `twilight=0` | Keep sunset lighting constant |
| `clarity=0` | Restore stronger reflections under the driving lanes |
| `mirrorlod=0` | Reflect the full near storefront geometry |
| `trafficlod=0` | Skip far.bin and use full traffic geometry at all distances |
| `newobs=0` or `streetobs=0` | Use only the original Bangkok obstacles |
| `tier=lite` or `tier=max` | Force a tier for the visit |
| `adaptive=0` | Hold the automatically chosen tier |

The existing street options in [the short demo](../bangkok/README.md) still control signs, mist, sunset, road, market, pedestrians and effects. The level geometry has a fixed pool of 17 street blocks, up to two arches and five temple slots. Distant traffic shares its full model's vertex data. Only the index buffer changes during a draw. Street offsets and model changes are restored before returning to the simulation.
