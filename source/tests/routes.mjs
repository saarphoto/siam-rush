import { chromium, devices } from 'playwright';
import fs from 'node:fs';
import { build } from 'esbuild';
// Run from source/ after npm ci. Only the in-memory test bundle exposes
// the deterministic tick. No dev server, remote site or player profile.
// node tests/routes.mjs before '' 12 > before.jsonl
// node tests/routes.mjs after v2=1 12 > after.jsonl
const [name = 'base', flags = '', count = '12'] = process.argv.slice(2);
const code = (
  await build({
    stdin: {
      contents: fs
        .readFileSync('src/main.js', 'utf8')
        .replace(
          "if (enabled('bounds')",
          "window.originalDraw = renderer.renderBufferDirect; if (enabled('bounds')",
        )
        .replace(
          'renderer.setAnimationLoop(() => {',
          `
Object.assign(window,{applyCity, particles, camera, sun, world});
timer.getDelta=()=>1/60;
window.tick=()=>{`,
        )
        .replace(/  \}\);\s*\}\s*boot\(\)/, '  };\n}\nboot()'),
      resolveDir: process.cwd() + '/src',
    },
    bundle: true,
    write: false,
    minify: true,
  })
).outputFiles[0].text;
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'],
});
try {
  const p = await b.newPage({
    ...devices['iPhone 13'],
    viewport: { width: 156, height: 338 },
    deviceScaleFactor: 1,
  });
  p.on('pageerror', (e) => console.error(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 120));
  });
  await p.addInitScript(() => {
    let s = 123;
    window.resetRng = () => (s = 123);
    Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    Date.now = () => 1800000000000;
  });
  const html = fs
    .readFileSync('template.html', 'utf8')
    .replaceAll('__BUILD__', 'test')
    .replace('<script>/*__GAME__*/</script>', '<script src="g-test.js" defer></script>');
  await p.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.origin !== 'http://127.0.0.1:8765') return r.abort();
    if (url.pathname === '/g-test.js') return r.fulfill({ body: code, contentType: 'text/javascript' });
    if (url.pathname === '/test.html') return r.fulfill({ body: html, contentType: 'text/html' });
    if (url.pathname === '/version.json') return r.fulfill({ json: { v: 'test' } });
    if (/^\/assets\/[a-zA-Z0-9_.-]+$/.test(url.pathname) && fs.existsSync('..' + url.pathname))
      return r.fulfill({ path: '..' + url.pathname });
    return r.fulfill({ status: 404, body: '' });
  });
  await p.goto('http://127.0.0.1:8765/test.html?' + flags);
  await p.waitForFunction(() => window.tick !== undefined && !!window.__marks.models, null, {
    timeout: 60000,
  });
  if (process.argv.includes('--paired')) {
    if (flags !== 'v2=1') throw Error('Use v2=1 for paired draws');
    for (const id of 'bkk cnx hkt usm kpg pty bkksea cnxsea hktsea usmsea kpgsea ptysea'.split(' ')) {
      const pair = await p.evaluate(async (id) => {
        document.body.dataset.screen = 'ride';
        resetRng();
        __seed(42);
        await applyCity(id);
        resetRng();
        const g = __game,
          r = renderer,
          gl = r.getContext();
        g.startRun();
        g.invuln = 99;
        for (let i = 0; i < 360; i++) g.update(1 / 60);
        if (g.state !== 'playing') throw Error(g.state);
        tick();
        const currentDraw = r.renderBufferDirect;
        const pixel = new Uint8Array(4);
        const sync = () => {
          const fb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
          return performance.now();
        };
        sync();
        const measurements = [];
        // ABBA on one frozen frame. Sync once after each full render.
        for (const v2 of [false, true, true, false]) {
          r.renderBufferDirect = v2 ? currentDraw : originalDraw;
          r.info.autoReset = false;
          r.info.reset();
          const start = performance.now();
          if (v2) particles.prepareDraw();
          else particles.geo.setDrawRange(0, Infinity);
          __render();
          measurements.push({ v2, ms: sync() - start, ...r.info.render });
        }
        // Separate diagnostic frame. Fences perturb timing, so keep out of ABBA.
        const shadow = r.shadowMap.render,
          render = r.render;
        let shadowEnd, sceneEnd;
        r.shadowMap.render = function (...args) {
          shadow.apply(this, args);
          if (shadowEnd === undefined) shadowEnd = sync();
        };
        r.render = function (...args) {
          render.apply(this, args);
          if (args[0] === window.scene) sceneEnd = sync();
        };
        const t = performance.now();
        __render();
        const end = sync();
        r.shadowMap.render = shadow;
        r.render = render;
        r.renderBufferDirect = currentDraw;
        return {
          id,
          dist: g.dist,
          measurements,
          shadowMs: shadowEnd - t,
          worldMs: sceneEnd - shadowEnd,
          postMs: end - sceneEnd,
        };
      }, id);
      console.log(JSON.stringify(pair));
    }
  } else {
    for (const id of 'bkk cnx hkt usm kpg pty bkksea cnxsea hktsea usmsea kpgsea ptysea'.split(' ')) {
      const result = await p.evaluate(
        async ([id, n]) => {
          document.body.dataset.screen = 'ride';
          const g = __game,
            r = renderer,
            gl = r.getContext(),
            info = r.info,
            now = () => performance.now();
          resetRng();
          __seed(42);
          const a = now();
          await applyCity(id);
          const load = now() - a;
          resetRng();
          g.startRun();
          g.invuln = 99;
          info.autoReset = false;
          const sh = r.shadowMap.render;
          let shadows = 0;
          r.shadowMap.render = function (...args) {
            const before = info.render.calls;
            sh.apply(this, args);
            shadows += info.render.calls - before;
          };
          const times = [],
            cpu = [],
            calls = [],
            shadow = [],
            live = [],
            tris = [];
          const pixel = new Uint8Array(4);
          let first;
          for (let i = -4; i < n; i++) {
            info.reset();
            shadows = 0;
            const t = now();
            tick();
            const c = now();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            const end = now();
            if (i === -4) first = end - a;
            if (i >= 0) {
              times.push(end - t);
              cpu.push(c - t);
              calls.push(info.render.calls);
              shadow.push(shadows);
              tris.push(info.render.triangles);
              live.push(particles.alpha.filter((x) => x > 0).length);
            }
          }
          r.shadowMap.render = sh;
          return {
            id,
            load,
            first,
            times,
            cpu,
            calls,
            shadow,
            live,
            tris,
            ...info.memory,
            heap: performance.memory.usedJSHeapSize,
            state: g.state,
            dist: g.dist,
            img: r.domElement.toDataURL().split(',')[1],
          };
        },
        [id, +count],
      );
      if (result.state !== 'playing' || !result.dist || !result.calls.every((x) => x > 0))
        throw new Error('No ride rendered for ' + id);
      fs.writeFileSync(name + '-' + id + '.png', Buffer.from(result.img, 'base64'));
      delete result.img;
      console.log(JSON.stringify(result));
    }
    const repeats = await p.evaluate(async () => {
      const loads = [];
      for (const id of ['cnx', 'usm', 'kpg', 'cnx', 'usm', 'kpg']) {
        const t = performance.now();
        await applyCity(id);
        loads.push(performance.now() - t);
      }
      return loads;
    });
    console.error('repeat', JSON.stringify(repeats));
  }
} finally {
  await b.close();
}
