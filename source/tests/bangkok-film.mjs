// Optional offline capture. Use a fixed simulation step for a reproducible camera
// path and issue normal game actions. Wall-clock render speed is deliberately ignored.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const out = process.env.EVIDENCE || 'evidence/bangkok';
const frames = out + '/frames';
mkdirSync(frames, { recursive: true });
const fps = 24;
// Left, jump and right use the same -1, 0 and 1 commands as the touch handler.
const actions = [
  [1.85, -1],
  [2.995, 0],
  [3.65, 1],
  [4.8, 1],
  [6.01, 0],
  [6.52, -1],
  [7.9, -1],
  [9.26, 0],
  [9.78, 1],
  [11.43, 1],
  [12.56, 0],
  [13.15, -1],
];
const instrumented = readFileSync('bangkok/main.js', 'utf8').replace(
  'renderer.setAnimationLoop(step);',
  `
 status('run');
 window.recordStep = (key,dt)=>{
    if(key!==null)action(key);
    frame(dt);
    return {hit:player.hit,mode:state,jpeg:renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]};
 };
`,
);
const code = (
  await build({
    stdin: { contents: instrumented, resolveDir: process.cwd() + '/bangkok' },
    bundle: true,
    write: false,
  })
).outputFiles[0].text;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 486, height: 960 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  await page.route('**/ride.js', (r) => r.fulfill({ body: code, contentType: 'text/javascript' }));
  await page.goto('http://127.0.0.1:' + Number(process.env.PORT || 3092) + '/bangkok/?gfx=1&tier=max');
  await page.waitForFunction(() => !!window.recordStep, null, { timeout: 90000 });
  for (let i = 0; i < fps * 15; i++) {
    const input = actions[0]?.[0] <= i / fps ? actions.shift()[1] : null;
    const { jpeg, mode, hit } = await page.evaluate(
      ([key, dt]) => window.recordStep(key, dt),
      [input, 1 / fps],
    );
    assert.equal(hit, 0, 'Scripted path collided at frame ' + i);
    if (i === fps * 15 - 1) assert.equal(mode, 'finish');
    writeFileSync(frames + '/' + String(i).padStart(4, '0') + '.jpg', Buffer.from(jpeg, 'base64'));
  }
} finally {
  await browser.close();
}
execFileSync('ffmpeg', [
  '-hide_banner',
  '-loglevel',
  'error',
  '-y',
  '-framerate',
  String(fps),
  '-i',
  frames + '/%04d.jpg',
  '-i',
  'dist/bangkok/art/music.mp3',
  '-map',
  '0:v:0',
  '-map',
  '1:a:0',
  '-t',
  '15',
  '-vf',
  'format=yuv420p',
  '-c:v',
  'libx264',
  '-crf',
  '17',
  '-preset',
  'fast',
  '-af',
  'volume=.33,afade=t=out:st=14.4:d=0.6',
  '-c:a',
  'aac',
  '-b:a',
  '128k',
  '-movflags',
  '+faststart',
  out + '/ride.mp4',
]);
