// From source, build --full and serve dist on PORT (3092 by default).
// Exercise the unmodified minified entry in a clean tab. Drive the RAF clock
// and skip rasterization between checkpoints on software WebGL.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 3092);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [],
    requests = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (!r.ok()) errors.push(r.status() + ' ' + r.url());
  });
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  await p.route('**/*', (r) => {
    const url = r.request().url();
    if (!url.startsWith('http')) return r.continue();
    requests.push(url);
    if (new URL(url).origin !== origin) {
      errors.push(url);
      return r.abort();
    }
    if (url === origin + '/' || url.startsWith(origin + '/bangkok/'))
      return r.fulfill({ contentType: 'text/html', body: '<html></html>' });
    return r.continue();
  });
  for (const [q, path] of [
    ['v2=1', '/'],
    ['gfx=1&full=0', '/bangkok/?gfx=1&full=0'],
  ]) {
    await p.goto(origin + '/full/?' + q).catch((e) => {
      if (!e.message.includes('ERR_ABORTED')) throw e;
    });
    await p.waitForURL(origin + path);
    assert(!requests.some((url) => url.endsWith('full.js')));
  }
  await p.addInitScript(() => {
    localStorage.setItem('thaiLife.v1', 'test sentinel');
    localStorage.setItem('tl_tut', '{}');
    for (const key of ['setItem', 'removeItem', 'getItem', 'clear']) {
      Storage.prototype[key] = () => {
        window.storageAccess = true;
        throw new Error('native storage access');
      };
    }
    let t = performance.now(),
      next = [];
    window.requestAnimationFrame = (f) => next.push(f);
    performance.now = () => t;
    Date.now = () => 1700000000901;
    const ctx = WebGL2RenderingContext.prototype;
    let skip = false;
    for (const key of ['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced']) {
      const fn = ctx[key];
      ctx[key] = function (...args) {
        if (!skip) return fn.apply(this, args);
      };
    }
    window.tick = (n, draw = false) => {
      for (let i = 0; i < n; i++) {
        skip = !draw;
        t += 50;
        const dest = next;
        next = [];
        dest.forEach((f) => f(t));
      }
    };
  });
  const intro = !!process.env.AUTO;
  await p.goto(origin + (intro ? '/full/?gfx=1' : '/full/?gfx=1&tier=lite&motion=0'));
  await p.waitForFunction(() => document.querySelector('#loading.ready,#loading.err'), null, {
    polling: 100,
    timeout: 60000,
  });
  assert(await p.locator('#loading.ready').count(), errors.join(' '));
  const state = () => p.evaluate(() => document.body.dataset.screen);
  const tick = (n) => p.evaluate((n) => tick(n), n);
  const tap = async (selector) => {
    const rect = await p.locator(selector).boundingBox();
    assert(rect, selector);
    await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
  };
  const metres = async () => parseInt((await p.locator('#dist').textContent()).replace(/[^0-9]/g, ''));
  const start = async (selector) => {
    await tap(selector);
    if (!intro) return;
    assert.equal(await state(), 'intro');
    assert(await p.locator('#rideLoad.on').count());
    await p.waitForFunction(() => !document.querySelector('#rideLoad.on'), null, { polling: 100 });
    await tick(55);
    assert.equal(await state(), 'intro');
    await tick(2);
  };
  await start('#playGo');
  await tick(15);
  assert.equal(await state(), 'play');
  assert((await metres()) > 0);
  await p.touchscreen.tap(280, 480);
  await p.mouse.move(250, 430);
  await p.mouse.down();
  await p.mouse.move(100, 430);
  await p.mouse.up();
  await p.keyboard.press('ArrowUp');
  assert((await p.locator('#popups').textContent()).includes('טוּט'));
  await tap('#pauseBtn');
  assert.equal(await state(), 'pause');
  const frozen = await metres();
  await tick(12);
  assert.equal(await metres(), frozen);
  await tap('#pause [data-mute]');
  assert.equal(await p.locator('#pause [data-mute]').getAttribute('aria-pressed'), 'false');
  await tap('#resumeBtn');
  await tick(25);
  assert.equal(await state(), 'play');
  assert((await metres()) > frozen);
  await p.keyboard.press('p');
  assert.equal(await state(), 'pause');
  await start('#restartBtn');
  assert((await metres()) <= 1);
  for (let i = 0; i < 70 && (await state()) !== 'over'; i++) await tick(80);
  assert.equal(await state(), 'over');
  assert((await metres()) > 0 && (await metres()) < 3800);
  console.log('Unassisted loss at', await metres(), 'm');
  await start('#againBtn');
  assert.equal(await state(), 'play');
  await tick(15);
  assert((await metres()) > 0);
  assert.deepEqual(
    await p.evaluate(() => [
      localStorage.length,
      localStorage['thaiLife.v1'],
      localStorage.tl_tut,
      sessionStorage.length,
      !!window.storageAccess,
    ]),
    [2, 'test sentinel', '{}', 0, false],
  );
  assert.deepEqual(errors, []);
  console.log('Entry flags, controls, pause, sound, retry, isolated storage and network passed');
} finally {
  await browser.close();
}
