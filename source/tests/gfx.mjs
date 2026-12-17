import { chromium, devices } from 'playwright';
import { build } from 'esbuild';
import fs from 'node:fs';
// Run from source/. See tests/gfx/README.md for the isolated fixtures.
const [
  mode = 'props',
  flags = mode === 'props'
    ? 'gfx=1&tier=max&grade=0&rays=0&motion=0&dof=0&road=0&polish=0&cloth=0&leaves=0'
    : 'gfx=1&tier=max',
  limit = '12',
] = process.argv.slice(2);
if (!/^[a-z-]+$/.test(mode)) throw Error('Invalid capture mode');
const ids = 'bkk cnx hkt usm kpg pty bkksea cnxsea hktsea usmsea kpgsea ptysea'.split(' ').slice(0, +limit);
const main = fs.readFileSync('src/main.js', 'utf8');
const source =
  `import { WEATHER } from './meta.js';\n` +
  main
    .replace(
      'renderer.setAnimationLoop(() => {',
      `
Object.assign(window,{THREE, WEATHER,loadTex,applyCity, particles,camera,sun,world,ui,composer,bloom,grade,applyQuality,drawSpeedFx, ${main.includes('const visuals =') ? 'visuals,' : ''}});
timer.getDelta=()=>1/60;
window.tick=()=>{`,
    )
    .replace(/  \}\);\s*\}\s*boot\(\)/, '  };\n}\nboot()');
const code = (
  await build({
    stdin: { contents: source, resolveDir: process.cwd() + '/src' },
    bundle: true,
    write: false,
    minify: true,
  })
).outputFiles[0].text;
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'],
});
const dir = (process.env.EVIDENCE || 'evidence') + '/' + mode;
fs.mkdirSync(dir, { recursive: true });
try {
  const p = await b.newPage({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  const issues = [];
  p.on('pageerror', (e) => issues.push(e.stack));
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
      issues.push(m.text().slice(0, 1600));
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
    const u = new URL(r.request().url()),
      path = u.pathname;
    if (u.origin !== 'http://127.0.0.1:8765') return r.abort();
    if (path === '/g-test.js') return r.fulfill({ body: code, contentType: 'text/javascript' });
    if (path === '/test.html') return r.fulfill({ body: html, contentType: 'text/html' });
    if (path === '/version.json') return r.fulfill({ json: { v: 'test' } });
    if (/^\/assets\/[a-zA-Z0-9_.-]+$/.test(path) && fs.existsSync('..' + path))
      return r.fulfill({ path: '..' + path });
    return r.fulfill({ status: 404, body: '' });
  });
  await p.goto('http://127.0.0.1:8765/test.html?' + flags);
  await p.waitForFunction(() => window.tick !== undefined && !!window.__marks.models, null, {
    timeout: 60000,
  });
  await p.evaluate(() => {
    document.querySelectorAll('#story,#title,#loading').forEach((e) => e.remove());
    document.body.dataset.screen = 'ride';
    window.route = async (id, wx) => {
      const g = __game;
      resetRng();
      __seed(42);
      g.resetRun();
      await applyCity(id);
      const weather = WEATHER.find((w) => w.img[id] && (!wx || w.tod === wx));
      __atmo.snap(weather.tod);
      world.setBackdrop(await loadTex(weather.img[id]));
      world.setWet(!!weather.rain);
      g.rain = !!weather.rain;
      resetRng();
      __seed(42);
      g.startRun();
      g.invuln = 99;
    };
    window.capture = () => {
      const r = renderer;
      r.info.autoReset = false;
      r.info.reset();
      const t = performance.now();
      __render();
      const gl = r.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return { ms: performance.now() - t, ...r.info.render, img: r.domElement.toDataURL().split(',')[1] };
    };
  });
  function save(id, data) {
    fs.writeFileSync(dir + '/' + id + '.png', Buffer.from(data.img, 'base64'));
    delete data.img;
    console.log(JSON.stringify({ id, ...data }));
  }
  if (mode === 'props') {
    await p.evaluate(() => {
      renderer.setSize(448, 194, false);
      composer.setSize(448, 194);
      camera.aspect = 448 / 194;
      camera.fov = 30;
      camera.updateProjectionMatrix();
    });
    for (const id of ids) {
      await p.evaluate(async (id) => {
        await route(id);
        const g = __game;
        g.resetRun();
        g.wardrobe.reset();
        g.tuk.visible = false;
        g.coinMesh.visible = false;
        camera.position.set(0, 2.17, 3.42);
        camera.lookAt(0, 0.35, 0);
        __atmo.update(0, camera);
        sun.position.copy(__atmo.sunDir);
        sun.target.position.set(0, 0, 0);
        window.makePair = (i) => {
          const type = ['coconuts', 'durian', 'cones', 'luggage', 'lowbarrier'][i];
          const make = () => {
            __seed(42);
            const o = g.getObstacle(type);
            o.group.position.set(0, 0, 0);
            return o;
          };
          if (i === 2 || i === 4) {
            const spare = make();
            g.releaseObstacle(spare);
            g.obstacles.pop();
          }
          const after = make();
          const ward = g.wardrobe;
          g.wardrobe = null;
          const before = make();
          g.wardrobe = ward;
          if (before.type !== after.type) throw Error('type');
          const find = (o) => o.group.userData.holder || o.group.userData.bob || o.group;
          function bounds(o) {
            const body = find(o),
              box = new THREE.Box3();
            body.updateWorldMatrix(true, true);
            for (const ch of body.children)
              if (ch.visible && ch.renderOrder !== 1) box.expandByObject(ch, true);
            return [...box.min, ...box.max];
          }
          const a = bounds(before),
            b = bounds(after);
          const err = Math.max(...a.map((n, i) => Math.abs(n - b[i])));
          if (err > 0.0001) throw Error('bounds ' + err);
          const skin = find(after).children.find((m) => m.visible && m.name && m.isMesh);
          before.group.position.set(-1.13, 0, 0);
          after.group.position.set(1.13, 0, 0);
          const result = {
            type: after.type,
            key: skin?.name,
            bounds: a,
            err,
            tri: (skin.geometry.index?.count ?? skin.geometry.attributes.position.count) / 3,
            bytes:
              skin.geometry.index.array.byteLength +
              Object.values(skin.geometry.attributes).reduce((a, v) => a + v.array.byteLength, 0),
            ...capture(),
          };
          for (const o of [after, before]) {
            g.releaseObstacle(o);
            g.obstacles.pop();
          }
          return result;
        };
      }, id);
      for (let i = 0; i < 5; i++) save(id + '-' + i, await p.evaluate((i) => makePair(i), i));
    }
  }
  if (!mode.startsWith('ui') && mode !== 'verify' && mode !== 'props') {
    await p.evaluate(() => {
      ui.show(null);
      window.shot = () => {
        const r = renderer;
        r.info.autoReset = false;
        r.info.reset();
        const gl = r.getContext();
        const t = performance.now();
        tick();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        const ms = performance.now() - t;
        const snap = document.createElement('canvas');
        snap.width = r.domElement.width;
        snap.height = r.domElement.height;
        const ctx = snap.getContext('2d');
        ctx.drawImage(r.domElement, 0, 0);
        ctx.drawImage(document.getElementById('speedfx'), 0, 0, snap.width, snap.height);
        return {
          ms,
          ...r.info.render,
          ...r.info.memory,
          state: __game.state,
          img: snap.toDataURL().split(',')[1],
        };
      };
    });
    for (const id of ids) {
      const data = await p.evaluate(async ({ id, mode }) => {
        await route(id, id === 'bkk' ? 'rain' : undefined);
        const g = __game;
        for (let i = 0; i < 242; i++) g.update(1 / 60);
        g.invuln = 0;
        shot();
        const r = shot();
        const times = mode === 'parity' ? [r.ms] : [r.ms, shot().ms, shot().ms].sort((a, b) => a - b);
        return { ...r, times, median: times[Math.floor(times.length / 2)] };
      }, { id, mode });
      save(id, data);
    }
    if (mode !== 'parity') {
      await p.evaluate(async () => {
        await route('bkk', 'day');
        for (let i = 0; i < 55; i++) __game.update(1 / 60);
        __game.invuln = 0;
        shot();
      });
      for (const mode of ['sun', 'fast', 'turbo', 'jump', 'coin', 'hit']) {
        save(
          mode,
          await p.evaluate((key) => {
            const g = __game;
            if (key === 'fast') g.speed = 44;
            if (key === 'turbo') g.power.turbo = 3;
            if (key === 'jump') {
              g.power.turbo = 0;
              g.jumpT = 0.36;
              g.speed = 24;
            }
            if (key === 'coin') {
              g.jumpT = -1;
              g.coinsCollected++;
            }
            if (key === 'hit') g.hurtT = 0.93;
            return shot();
          }, mode),
        );
      }
    }
  }
  if (mode === 'verify') {
    await p.evaluate(() => {
      __game.sound = new Proxy({}, { get: () => () => {} });
    });
    const report = [];
    for (const id of ids) {
      const data = await p.evaluate(async (id) => {
        const g = __game;
        await route(id);
        const kinds = new Set(),
          skins = new Set(),
          seq = [];
        // Independent browser instances for the control and treatment. Sample
        // every newly spawned obstacle at the first simulation step it's seen.
        const seen = new WeakSet(),
          get = g.getObstacle;
        g.getObstacle = function (type) {
          const o = get.call(this, type);
          seen.delete(o);
          return o;
        };
        for (let step = 0; step < 4500 && g.state === 'playing'; step++) {
          g.invuln = 99;
          g.update(1 / 30);
          for (const o of g.obstacles) {
            if (seen.has(o)) continue;
            seen.add(o);
            const body = o.group.userData.holder || o.group.userData.bob || o.group;
            const skin = body.children.find((m) => m.visible && m.name && m.isMesh)?.name;
            if (skin) skins.add(skin);
            else kinds.add(o.type);
            seq.push([step, o.type, o.x, o.z, o.hw, o.hd, o.h, o.low, o.lane, g.speed, g.dist, o.attr]);
          }
        }
        g.getObstacle = get;
        return { id, kinds: [...kinds], skins: [...skins], seq };
      }, id);
      const { seq, ...summary } = data;
      console.log(JSON.stringify({ ...summary, spawns: seq.length }));
      report.push([id, seq]);
    }
    fs.writeFileSync(
      dir + '/' + (new URLSearchParams(flags).get('gfx') === '1' ? 'on' : 'off') + '.json',
      JSON.stringify(report),
    );
  }
  if (mode.startsWith('ui')) {
    await p.evaluate(async () => {
      const m = __meta;
      clearTimeout(m._gfT);
      m.maybeTour = m.maybeTip = m.maybeCta = m.specialGift = m.queueGiftCard = () => {};
      m.persist = () => {};
      m.applyGift = () => ({});
      m.onCityShown = null;
      Object.assign(m.save.meta, {
        intro: true,
        cardAt: 99,
        tour: { world: 1, city: 1 },
        howtoBiz: 1,
        city: 'bkk',
        gift: new Date().toDateString(),
        day1: 'before',
      });
      m.save.runs = 5;
      m.showWorld();
    });
    for (const page of process.env.CITY_ONLY ? ['city'] : ['map', 'city', 'chest', 'goldcard', 'finish']) {
      await p.evaluate(async (key) => {
        const m = __meta;
        if (key === 'city') {
          await m.prepCity(m.city());
          m.showCity();
        }
        if (key === 'chest') m.openChest({});
        if (key === 'goldcard') {
          document.querySelectorAll('#chest').forEach((el) => el.remove());
          ui.show(null);
          await route('bkk', 'day');
          for (let i = 0; i < 104; i++) __game.update(1 / 60);
          tick();
          document.getElementById('goldFx').classList.add('on');
        }
        if (key === 'finish') {
          document.getElementById('goldFx').classList.remove('on');
          ui.showGameOver(Object.assign(Object.create(__game), { won: true, rideStars: 3 }));
        }
      }, page);
      await p.waitForTimeout(850);
      await p.evaluate(async () => {
        document.querySelectorAll('#tour,#coach,#howto,#cele,#gift').forEach((e) => e.remove());
        __meta.closeSheet();
        await document.fonts.ready;
        for (const a of document.getAnimations()) {
          a.pause();
          a.currentTime = 1140;
        }
      });
      await p.screenshot({ path: dir + '/' + page + '.png' });
    }
  }
  if (issues.length) throw Error(issues.join('\n'));
} finally {
  await b.close();
}
