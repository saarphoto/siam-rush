// Same server as full-ride.mjs. Metrics count the work submitted by Three.js,
// including the mirror. They are not timing estimates. Set SHOTS to a folder
// to keep screenshots of the max tier. No hook below ships in full.js.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { define } from '../full/build.mjs';

const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });
const hook = `
seedPlay(901);
renderer.info.autoReset=false;
window.ride={
 game, step,play,renderer,
 next(d){
   // Only this synthetic traversal protects the player. full-ride.mjs checks
   // actual collisions, game over and a restart on the shipping code.
   for(let i=0;i<15000&&game.dist<d&&game.state!=='over';i++){
     game.invuln=1;
     game.update(1/45);
     ui.update(1/45);
     if(game.state==='finishing'&&d<=3800)break;
   }
   renderer.info.reset();
   last=0;step(1000/60);
   const actors=game.obstacles.map(o=>[o.type,o.group.position.x,o.group.position.z]);
   const {calls,triangles,points}=renderer.info.render;
   const {textures,geometries}=renderer.info.memory;
   return {d:Math.floor(game.dist),state:game.state,calls,triangles,points,textures,geometries,
     earned:game.earnings,ramps:game.rampJumps,actors};
 }
};`;
const src =
  "import {seedPlay} from '../src/util.js';" +
  fs.readFileSync('full/main.js', 'utf8').replace('renderer.setAnimationLoop(step);', hook);
const contents = (
  await build({
    stdin: { contents: src, resolveDir: process.cwd() + '/full' },
    bundle: true,
    inject: ['full/session.js'],
    define,
    write: false,
  })
).outputFiles[0].text;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 3092);
const reports = {},
  errors = [];
try {
  for (const [mode, flags] of Object.entries({
    max: 'tier=max',
    baseline: 'tier=max&mirrorlod=0&trafficlod=0',
    lite: 'tier=lite',
    noTrafficLod: 'tier=max&trafficlod=0',
    straight: 'tier=max&bends=0&twilight=0&clarity=0&speedfx=0',
  })) {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const capture =
      !!shots && (mode === 'max' || mode === 'baseline' || mode === 'straight' || mode === 'lite');
    const portrait = capture && mode === 'max';
    const snap = async (key) => {
      if (!capture) return;
      if (!portrait && key !== 2245) return;
      await p.waitForTimeout(1900);
      await p.screenshot({ path: shots + '/' + (portrait ? '' : mode + '-') + key + '.jpg', quality: 88 });
    };
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 210));
    });
    p.on('response', (r) => {
      if (!r.ok()) errors.push(r.url());
    });
    await p.route('**/full.js', (r) => r.fulfill({ body: contents, contentType: 'text/javascript' }));
    if (!capture)
      await p.addInitScript(() => {
        for (const name of ['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced'])
          WebGL2RenderingContext.prototype[name] = () => {};
      });
    await p.goto(origin + '/full/?gfx=1&' + flags);
    await p.waitForFunction(() => !!window.ride || document.querySelector('#loading.err'), null, {
      timeout: 60000,
    });
    assert.deepEqual(errors, []);
    await snap('title');
    await p.evaluate(() => ride.play());
    if (portrait) {
      await p.waitForTimeout(340);
      await p.screenshot({ path: shots + '/mission.jpg', quality: 88 });
      await p.waitForTimeout(1700);
    }
    await p.evaluate(() => ride.game.endIntro());
    const rows = (reports[mode] = []);
    for (const d of [51, 166, 450, 1135, 2245, 3591, 3799, 3810]) {
      const row = await p.evaluate((d) => ride.next(d), d);
      assert(row.d >= Math.min(3800, d));
      if (mode !== 'max') {
        const baseline = reports.max[rows.length];
        for (const field of ['actors', 'd', 'earned', 'ramps', 'state'])
          assert.deepEqual(row[field], baseline[field], mode + ' ' + field + ' ' + d);
      }
      rows.push(row);
      await snap(d);
    }
    assert(
      await p.evaluate(
        () => ride.game.won && ride.game.state === 'over' && !!document.querySelector('#over.on'),
      ),
    );
    assert(
      await p.evaluate(() => {
        ride.play();
        return ride.game.dist === 0 && ride.game.state === 'intro';
      }),
    );
    assert.deepEqual(errors, []);
    await p.close();
    console.log(
      mode,
      rows.map(({ calls, triangles }) => [calls, triangles]),
    );
  }
  if (shots)
    fs.writeFileSync(
      shots + '/samples.json',
      JSON.stringify(reports, (k, v) => (k === 'actors' ? undefined : v), 2) + '\n',
    );
  console.log('All variants reached 3800 m, same actors and results, replay passed.');
} finally {
  await browser.close();
}
