// Run from source/ against a local --bangkok build. The in-memory entry point
// advances the same simulation and snapshots both WebGL passes, without the HUD.
// No timing or test API is included in the shipped bundle.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const port = Number(process.env.PORT || 3092);
const out = process.env.EVIDENCE || 'evidence/bangkok';
mkdirSync(out, { recursive: true });
const scenes = {
  start: 0,
  launch: 0.375,
  market: 1.7,
  pickup: 1.83,
  stalls: 2.94,
  street: 3.65,
  bridge: 7,
  gate: 10.25,
  finale: 14.35,
};
const switches = {
  market: 'market',
  lanterns: 'market',
  glow: 'street',
  palms: 'market',
  crowd: 'market',
  gates: 'gate',
  temples: 'bridge',
  skyline: 'bridge',
  sun: 'bridge',
  fog: 'bridge',
  reflections: 'bridge',
  wet: 'market',
  chrome: 'start',
  tail: 'start',
  motion: 'launch',
  spray: 'market',
  steam: 'stalls',
  sparks: 'pickup',
  fireworks: 'finale',
  lite: 'bridge',
};
const start = readFileSync('bangkok/main.js', 'utf8');
assert(start.includes('renderer.setAnimationLoop(step)'));
const custom = start.replace(
  /await renderer\.compileAsync[\s\S]*?renderer\.setAnimationLoop\(step\);/,
  `
 renderer.info.autoReset = false;
 window.capture = at => {
  status('run');
  if(at===0)status('ready');
  if(at===1.83){elapsed=1.7;frame(0)}
  elapsed=at;
  renderer.info.reset();
  frame(0);
  const {calls,triangles,points}=renderer.info.render;
  return {calls,triangles,points,textures:renderer.info.memory.textures,
    image:renderer.domElement.toDataURL('image/webp',.92).split(',')[1]};
 };
`,
);
const code = (
  await build({
    stdin: { contents: custom, resolveDir: process.cwd() + '/bangkok' },
    bundle: true,
    write: false,
  })
).outputFiles[0].text;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const rows = {},
  errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    deviceScaleFactor: 1,
    hasTouch: true,
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.route('**/ride.js', (route) => route.fulfill({ body: code, contentType: 'text/javascript' }));
  await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204 }));
  async function open(flags) {
    await page.goto('http://127.0.0.1:' + port + '/bangkok/?gfx=1&' + flags);
    await page.waitForFunction(() => window.capture || document.body.dataset.mode === 'failed', null, {
      timeout: 90000,
    });
    assert(await page.evaluate(() => !!window.capture), errors.join('\n'));
  }
  async function shot(key, scene) {
    const { image, ...metrics } = await page.evaluate((t) => window.capture(t), scenes[scene]);
    assert.equal(errors.length, 0, errors.join('\n'));
    assert(metrics.calls > 0 && metrics.triangles > 0 && image.length > 4096);
    writeFileSync(out + '/' + key + '.webp', Buffer.from(image, 'base64'));
    rows[key] = { scene, at: scenes[scene], ...metrics };
    console.log(key, JSON.stringify(rows[key]));
    writeFileSync(out + '/draws.json', JSON.stringify(rows, null, 2) + '\n');
  }
  await open('tier=max');
  for (const scene in scenes) await shot(scene + '-on', scene);
  for (const [flag, scene] of Object.entries(switches)) {
    await open(flag === 'lite' ? 'tier=lite' : 'tier=max&' + flag + '=0');
    await shot(flag + '-off', scene);
  }
} finally {
  await browser.close();
}
