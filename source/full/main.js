import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { wardrobe } from '../src/gfx/wardrobe.js';
import { Game, LEVEL } from '../src/game.js';
import { Input } from '../src/input.js';
import { UI } from '../src/ui.js';
import { Meta } from '../src/meta.js';
import { Sound } from '../src/audio.js';
import { loadSave } from '../src/storage.js';
import { iconize } from '../src/icons.js';
import { initMaterials, setPotholeTexture } from '../src/models.js';
import { Particles } from '../src/particles.js';
import { tier, frameBudget } from '../src/gfx/options.js';
import { world, camera, renderer, clock, quality, enabled, assets, load, smooth } from '../bangkok/scene.js';
import { paint } from '../bangkok/street.js';
import { tuk } from '../bangkok/cast.js';
import { draw, resizeReflection } from '../bangkok/surfaces.js';
import { roadEffects, resetEffects, spark } from '../bangkok/effects.js';
import { course, bendTraffic } from './districts.js';

document.documentElement.classList.add('vbar');
const $ = (id) => document.getElementById(id);
const save = loadSave(),
  sound = new Sound(),
  ui = new UI(camera),
  stage = $('stage');
const traffic = new T.Group();
world.add(traffic);
const particles = new Particles(traffic);
const street = {
  time: 0,
  update(dt) {
    this.time += dt;
  },
};
const rush = enabled('speedfx') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const motion = enabled('motion');
const taps = enabled('taps');
let game,
  meta,
  advance,
  controls,
  elapsed = 0,
  last = 0,
  resuming = 0,
  ready = false;
const gl = renderer.getContext(),
  gpu = gl.getExtension('WEBGL_debug_renderer_info');
const chip = gl.getParameter(gpu ? gpu.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
const initial = tier(chip, /Mali-(T|G[1-6]\d)|PowerVR|Adreno.*\b[1-5]\d\d/i.test(chip), 0);
const budget = frameBudget(initial);
quality.value = +(initial === 'max');
const speedFx = $('speedfx'),
  ctx = speedFx.getContext('2d');
function resize() {
  const w = stage.clientWidth,
    h = stage.clientHeight,
    high = !!quality.value;
  const ratio = Math.min(
    devicePixelRatio,
    high ? 1.85 : 1.16,
    Math.sqrt((high ? 1040000 : 400000) / (w * h)),
  );
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  particles.setScale(h * ratio);
  resizeReflection(w * ratio, h * ratio, high);
  camera.aspect = w / h;
  game.baseFov = T.MathUtils.clamp((2 * Math.atan(0.412 / camera.aspect) * 180) / Math.PI, 58, 84);
  camera.fov = game.baseFov;
  camera.updateProjectionMatrix();
  speedFx.width = w;
  speedFx.height = h;
  if (ready) render();
}
// Render lighter versions of distant obstacles without ever changing the
// original geometry used to size an obstacle or compute a gameplay event.
const lod = new Map(),
  swapped = [];
function useDistantMesh(mesh) {
  const replacement = lod.get(mesh.geometry);
  if (!replacement) return;
  swapped.push(mesh, mesh.geometry);
  mesh.geometry = replacement;
}
function restoreTraffic() {
  while (swapped.length) {
    const original = swapped.pop();
    swapped.pop().geometry = original;
  }
}
async function models() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const indices = enabled('trafficlod')
    ? fetch('art/far.bin')
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null)
    : null;
  const hole = new T.TextureLoader().loadAsync('assets/pothole.png');
  await load();
  const keys = [
    ...Object.keys(OBJECT_ANGLES),
    'ramp',
    'police',
    'cones',
    'vendor',
    'walkerA',
    'walkerB',
    'walkerC',
  ];
  await Promise.all(
    keys
      .filter((k) => !assets[k])
      .map(async (k) => {
        assets[k] = await loader.loadAsync('art/' + k + '.glb');
      }),
  );
  const buffer = await indices;
  if (buffer) {
    for (const [id, [offset, count]] of Object.entries(TRAFFIC_LOD)) {
      const index = new T.BufferAttribute(new Uint16Array(buffer, offset * 2, count), 1);
      assets[id].scene.traverse(({ geometry }) => {
        if (!geometry) return;
        const far = new T.BufferGeometry();
        far.attributes = geometry.attributes;
        far.setIndex(index);
        far.boundingSphere = geometry.boundingSphere;
        far.boundingBox = geometry.boundingBox;
        lod.set(geometry, far);
      });
    }
  }
  const pic = await hole;
  pic.colorSpace = T.SRGBColorSpace;
  setPotholeTexture(pic);
}
function setup() {
  paint();
  const hero = tuk();
  initMaterials();
  game = new Game({ scene: traffic, camera, world: street, particles, sound, ui, save });
  game.cityId = 'bkk';
  if (enabled('newobs')) game.wardrobe = wardrobe();
  fetch('assets/shake_chime.mp3')
    .then((r) => r.arrayBuffer())
    .then((b) => sound.setChimeData(b))
    .catch(() => {});
  const objects = {};
  for (const [key, rotY] of Object.entries(OBJECT_ANGLES)) {
    const { scene } = assets[key];
    scene.traverse((o) => {
      if (o.material?.map) o.material.map.colorSpace = T.SRGBColorSpace;
    });
    objects[key] = { scene, rotY };
  }
  objects.tuktuk = { scene: assets.tuk.scene, rotY: Math.PI * 1.5, tint: 0xff8f80 };
  game.setObstacleModels(objects);
  game.setProps(assets);
  const { chassis, wheels } = game.tuk.userData;
  for (const item of [...chassis.children, ...wheels]) item.visible = false;
  chassis.add(hero);
  game.tuk.userData.streetMirror = enabled('mirrorlod');
  // On lite the filtered contact patch and taillights suffice under the player.
  hero.traverse((o) => {
    if (o.isMesh && o.layers.isEnabled(0)) o.layers.set(2);
  });
  // Keep the original collision box, suspension, protection and power indicators.
  // The player model already contains its own seated driver and illuminated plate.
  game.tuk.userData.backZ = 1.43;
  game.tuk.userData.topY = 2.1;
  ui.sound = sound;
  meta = new Meta({ save, sound, onRide: play });
  game.onRunEnd = (g) => {
    const results = meta.runEnd(g);
    g.metaInfo = meta.overSummary(g);
    return results;
  };
  const primary = (object) =>
    object.traverse((o) => {
      if (o.isMesh || o.isPoints || o.isSprite) o.layers.set(1);
    });
  primary(particles.points);
  primary(game.coinMesh);
  traffic.addEventListener('childadded', (e) => primary(e.child));
  advance = course();
  resize();
}
function play() {
  if (!ready) return;
  ui.hideHint();
  $('popups').replaceChildren();
  sound.init();
  sound.pause(false);
  sound.setMuted(save.muted);
  sound.click();
  resetEffects();
  controls.clear();
  resuming = 0;
  $('count').classList.remove('on');
  $('loading').classList.add('done');
  meta.beginRide();
  game.mods = meta.mods();
  const intro = motion && !game.reduced;
  if (intro && enabled('mission')) {
    meta.showRideLoad();
    meta.hideRideLoad();
  }
  ui.show(null);
  ui.moneyStep = game.moneyStep();
  ui.lastEarn = null;
  ui.setMaxHearts(game.mods.hearts);
  ui.setHearts(game.mods.hearts);
  ui.setEarnings(0);
  ui.setDistance(0);
  game.startRun();
  game.beginIntro();
  if (!intro) game.endIntro();
  sound.setMusic(true);
  last = performance.now();
}
function pause() {
  if (!['playing', 'intro', 'resuming'].includes(game.state)) return;
  if (game.state === 'intro') game.endIntro();
  game.state = 'paused';
  controls.clear();
  sound.pause(true);
  $('count').classList.remove('on');
  ui.showPause(game);
}
function resume() {
  if (game.state !== 'paused') return;
  controls.clear();
  sound.pause(false);
  ui.show(null);
  resuming = 0.9;
  game.state = 'resuming';
  $('count').classList.add('on');
  last = performance.now();
}
function bind() {
  $('playGo').onclick = $('restartBtn').onclick = $('againBtn').onclick = play;
  $('pauseBtn').onclick = pause;
  $('resumeBtn').onclick = resume;
  for (const b of document.querySelectorAll('[data-mute]')) {
    b.onclick = () => {
      save.muted = !save.muted;
      sound.setMuted(save.muted);
      for (const el of document.querySelectorAll('[data-mute]')) {
        el.textContent = save.muted ? 'סאונד: כבוי' : 'סאונד: פועל';
        el.setAttribute('aria-pressed', String(!save.muted));
      }
    };
  }
  $('explain').onpointerdown = (e) => {
    e.stopPropagation();
    game.endExplain();
  };
  controls = new Input(stage, (a) => {
    if (game.state === 'explain') {
      game.endExplain();
      return;
    }
    if ($('rideLoad')?.classList.contains('on')) return;
    if (a === 'pause') {
      game.state === 'paused' ? resume() : pause();
      return;
    }
    if (a === 'enter') {
      if (['menu', 'over'].includes(game.state)) play();
      else resume();
      return;
    }
    game.action(a);
  });
  let origin = null;
  if (taps) {
    stage.addEventListener('pointerdown', (e) => {
      origin =
        game.state === 'playing' && e.target === renderer.domElement
          ? [e.clientX, e.clientY, e.pointerId]
          : null;
    });
    stage.addEventListener('pointermove', (e) => {
      if (origin && Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > 10) origin = null;
    });
    stage.addEventListener('pointerup', (e) => {
      if (!origin || e.pointerId !== origin[2] || game.state !== 'playing') return;
      const pos = (e.clientX - stage.getBoundingClientRect().left) / stage.clientWidth;
      game.action(pos < 0.33 ? 'left' : pos > 0.67 ? 'right' : 'jump');
      origin = null;
    });
    stage.addEventListener('pointercancel', () => (origin = null));
  }
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('blur', pause);
  stage.addEventListener(
    'pointerdown',
    () => {
      if (game.state !== 'menu') sound.wake();
    },
    { passive: true },
  );
}
function speedLines() {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (!rush || game.state !== 'playing') return;
  const power = Math.min(1, (game.speed - 26) / 22);
  if (power <= 0) return;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  for (let i = 0; i < 20; i++) {
    const u = (i * 0.618 + elapsed * (1.75 + i * 0.015)) % 1;
    const x = (i % 2 ? 1 : -1) * w,
      y = h * (0.21 + ((i * 17) % 20) * 0.032);
    ctx.strokeStyle = 'rgba(255,235,166,' + power * 0.65 * Math.sin(u * Math.PI) + ')';
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + x * (0.365 + u * 0.17), y);
    ctx.lineTo(w * 0.5 + x * (0.385 + u * 0.17 + 0.06 * power), y + (y - h * 0.43) * 0.17);
    ctx.stroke();
  }
}
function render() {
  clock.value = street.time;
  const stalls = advance(game.dist, street.time);
  if (game.state === 'menu' || (game.state === 'intro' && motion && !game.reduced)) {
    const k = game.state === 'menu' ? 1 : 1 - smooth(1 - game.introT / 2.8);
    camera.position.set(2.62 * k, 3.05 - 1.48 * k, 5.3 - 0.64 * k);
    camera.lookAt(0, 1.4 - 0.18 * k, -18 * (1 - k));
    camera.fov = game.baseFov - (game.baseFov - 59) * k;
    camera.updateProjectionMatrix();
  }
  particles.prepareDraw();
  roadEffects(game, clock.value, stalls);
  bendTraffic(game, 1);
  try {
    if (lod.size)
      for (const { group } of game.obstacles) {
        if (group.position.z < (quality.value ? -44 : -29)) group.traverseVisible(useDistantMesh);
      }
    draw(game.tuk);
  } finally {
    restoreTraffic();
    bendTraffic(game, -1);
  }
  speedLines();
}
function step(now) {
  const raw = Math.max(0, (now - last) / 1000);
  if (document.hidden || ['paused', 'over', 'explain'].includes(game.state)) return;
  if (game.state === 'menu' && raw < 1 / 24) return;
  last = now;
  const dt = Math.min(raw, 0.05);
  elapsed += dt;
  if (quality.value && budget(raw, game.state === 'playing') === 'lite') {
    quality.value = 0;
    resize();
  }
  if (game.state === 'resuming') {
    resuming -= dt;
    $('count').textContent = Math.max(1, Math.ceil(resuming * 3));
    if (resuming <= 0) {
      game.state = 'playing';
      game.invuln = Math.max(game.invuln, 0.8);
      $('count').classList.remove('on');
    }
  } else if (game.state === 'menu') {
    street.time += dt;
  } else {
    const before = game.hitsTaken,
      coins = game.earnings;
    game.update(dt);
    if (game.hitsTaken > before || game.earnings > coins) spark(game.tuk.position, game.hitsTaken > before);
  }
  ui.update(dt);
  if (game.state === 'playing' || game.state === 'finishing' || game.state === 'dying') {
    ui.setEarnings(game.earnings);
    ui.setDistance(game.dist);
    ui.setPowers(game);
    ui.setGold(game);
    ui.setStage(1, LEVEL.name, game.dist / LEVEL.length);
  }
  sound.musicRate = 1 + Math.max(0, game.speed - 24) / 45;
  sound.updateMusic();
  render();
}
async function boot() {
  iconize();
  $('loading').classList.add('wait');
  const progress = document.querySelector('progress');
  const timer = setInterval(() => ($('loadBar').style.width = progress.value * 83 + 5 + '%'), 100);
  try {
    await models();
    setup();
    game.animateTuk(0, 0);
    render();
    bind();
    ready = true;
    $('loading').classList.remove('wait');
    $('loading').classList.add('ready');
    renderer.setAnimationLoop(step);
  } finally {
    clearInterval(timer);
  }
}
boot().catch((e) => {
  console.error(e);
  $('loading').classList.add('err');
  $('loadTxt').textContent = e.message;
});
