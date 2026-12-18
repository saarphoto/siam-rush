// Exercise the actual built bundle in a fresh browser context. Only the RAF
// clock is driven by the test, so even a software GPU can play a full round.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 3092);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 670 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  const errors = [],
    requests = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('request', (r) => requests.push(r.url()));
  await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
  // Do not boot the separate game on fallback.
  await page.route(origin + '/?v2=1', (r) => r.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto(origin + '/bangkok/?v2=1').catch((e) => {
    if (!e.message.includes('ERR_ABORTED')) throw e;
  });
  await page.waitForURL(origin + '/?v2=1');
  assert(!requests.some((x) => x.endsWith('ride.js')));
  console.log('No opt-in, no demo bundle');
  await page.addInitScript(() => {
    let at = performance.now(),
      queue = [];
    window.requestAnimationFrame = (fn) => queue.push(fn);
    performance.now = () => at;
    window.advance = (frames) => {
      for (let i = 0; i < frames; i++) {
        at += 100;
        const current = queue;
        queue = [];
        current.forEach((cb) => cb(at));
      }
    };
  });
  await page.goto(origin + '/bangkok/?gfx=1&tier=lite');
  await page.waitForFunction(() => document.body.dataset.mode !== 'loading', null, {
    polling: 100,
    timeout: 90000,
  });
  const state = () => page.evaluate(() => document.body.dataset.mode);
  const tick = (n) => page.evaluate((n) => window.advance(n), n);
  const tap = async (id) => {
    const box = await page.locator(id).boundingBox();
    assert(box, id);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const score = async () => Number(await page.locator('#n').textContent());
  assert.equal(await state(), 'ready', errors.join('\n'));
  await tick(1);
  await tap('#go');
  assert.equal(await state(), 'run');
  await tick(10);
  assert((await score()) > 0);
  await tap('#pause');
  assert.equal(await state(), 'pause');
  const line = () => page.locator('#line').getAttribute('style');
  const before = await line();
  await tick(5);
  assert.equal(await line(), before);
  await tap('#go');
  assert.equal(await state(), 'run');
  await page.keyboard.press('p');
  assert.equal(await state(), 'pause');
  await page.keyboard.press('p');
  assert.equal(await state(), 'run');
  await tick(8);
  await page.mouse.move(161, 343);
  await page.mouse.down();
  await page.mouse.move(68, 341);
  await page.mouse.up();
  const straight = await score();
  await tick(12);
  assert((await score()) > straight, 'Swipe should collect in left lane');
  console.log('Touch, keyboard, pause, coins and lane switch', await score());
  await page.touchscreen.tap(160, 370);
  await tick(7);
  await page.keyboard.press('ArrowRight');
  await tick(10);
  await page.touchscreen.tap(305, 420);
  // Finish the same run with no further steering, including a collision.
  for (let i = 0; i < 10; i++) await tick(10);
  await tick(3);
  assert.equal(await state(), 'finish');
  assert.equal(await page.locator('#seconds').textContent(), '0');
  await tap('#go');
  await tick(1);
  assert.equal(await state(), 'run');
  assert.equal(await score(), 0);
  assert.equal(await page.locator('#seconds').textContent(), '15');
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [
    0,
    0,
    '',
  ]);
  assert(requests.every((x) => new URL(x).origin === origin));
  assert.deepEqual(errors, []);
  console.log('Full round, finish, replay, isolated storage and network passed');
} finally {
  await browser.close();
}
