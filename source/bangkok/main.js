import * as T from 'three';
import {
  world,
  camera,
  renderer,
  clock,
  quality,
  distance,
  curve,
  slope,
  clamp,
  smooth,
  pi,
  layers,
  load,
  enabled,
} from './scene.js';
import { paint, market } from './street.js';
import { river } from './river.js';
import { coin, tuk, neighbours, model, shadow, walk } from './cast.js';
import { draw, surfaces, resizeReflection } from './surfaces.js';
import { effects, spark, resetEffects } from './effects.js';
import { tier, frameBudget } from '../src/gfx/options.js';

const query = (q) => document.querySelector(q);
const duration = 15,
  width = 2.3,
  speed = 19;
const paths = [
  [0, 16, 35],
  [-1, 44, 59],
  [0, 74, 92],
  [1, 103, 117],
  [0, 131, 146],
  [-1, 161, 181],
  [0, 194, 210],
  [1, 224, 242],
  [0, 254, 278],
];
const obstacles = [
  [0, 50, 'taxi'],
  [1, 50, 'cart'],
  [-1, 65, 'coconuts'],
  [-1, 79, 'scooter'],
  [1, 79, 'taxi'],
  [0, 111, 'taxi'],
  [-1, 111, 'cart'],
  [1, 122, 'luggage'],
  [1, 143, 'scooter'],
  [-1, 143, 'taxi'],
  [0, 170, 'cart'],
  [1, 170, 'taxi'],
  [-1, 184, 'coconuts'],
  [-1, 207, 'taxi'],
  [1, 207, 'scooter'],
  [0, 234, 'taxi'],
  [-1, 234, 'cart'],
  [1, 247, 'luggage'],
  [1, 260, 'scooter'],
  [-1, 260, 'taxi'],
];
const pickups = [],
  hazards = [];
const player = { x: 0, lane: 0, prev: 0, slide: 1, jump: -1, hit: 0, total: 0 };
let hero,
  gold,
  state = 'loading',
  elapsed = 0,
  drift = 0,
  last = 0,
  budget,
  max = true,
  turn = 0;
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fixedCamera = lowMotion || !enabled('motion');
const music = query('audio');
music.volume = 0.27;
let sound = false,
  audio;
function note(pitch, duration = 0.16, type = 'sine') {
  if (!sound || !audio) return;
  const src = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  src.frequency.value = pitch;
  src.type = type;
  gain.gain.setValueAtTime(0.088, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(gain);
  gain.connect(audio.destination);
  src.start(t);
  src.stop(t + duration);
}
function listen() {
  if (sound && state === 'run') {
    try {
      audio ??= new AudioContext();
      audio.resume();
    } catch {}
    music.play().catch(() => {});
  } else music.pause();
}
function resize() {
  const w = query('main').clientWidth,
    h = query('main').clientHeight;
  const ratio = Math.min(devicePixelRatio, max ? 1.85 : 1.16, Math.sqrt((max ? 1040000 : 400000) / (w * h)));
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  resizeReflection(w * ratio, h * ratio, max);
  if (hero && (state === 'pause' || state === 'finish')) frame(0);
}
function action(direction) {
  if (state !== 'run') return;
  if (direction === 0) {
    if (player.jump < 0) {
      player.jump = 0;
      note(450, 0.16, 'triangle');
    }
  } else {
    const lane = clamp(player.lane + direction, -1, 1);
    if (lane !== player.lane) {
      player.prev = player.x;
      player.lane = lane;
      player.slide = 0;
    }
  }
}
function status(next) {
  if (next === 'run' && state !== 'pause') {
    elapsed = 0;
    turn = 0;
    music.currentTime = 0;
    resetEffects();
    Object.assign(player, { x: 0, lane: 0, prev: 0, slide: 1, jump: -1, hit: 0, total: 0 });
    for (const o of [...pickups, ...hazards]) o.used = false;
    query('#n').textContent = '0';
  }
  state = next;
  document.body.dataset.mode = state;
  last = performance.now();
  listen();
}
function controls() {
  query('#go').onclick = () => status('run');
  query('#pause').onclick = () => status('pause');
  query('#audio').onclick = () => {
    sound = !sound;
    query('#audio').setAttribute('aria-pressed', String(sound));
    query('#audio').classList.toggle('muted', !sound);
    listen();
  };
  let touch;
  const canvas = query('canvas');
  canvas.onpointerdown = (e) => {
    document.activeElement?.blur?.();
    touch = { x: e.clientX, y: e.clientY, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const dx = e.clientX - touch.x,
      dy = e.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 22) {
      if (Math.abs(dx) > Math.abs(dy)) action(Math.sign(dx));
      else if (dy < 0) action(0);
      touch = null;
    }
  };
  canvas.onpointerup = (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const rect = canvas.getBoundingClientRect(),
      u = (e.clientX - rect.x) / rect.width;
    action(u < 0.33 ? -1 : u > 0.67 ? 1 : 0);
    touch = null;
  };
  canvas.onpointercancel = () => {
    touch = null;
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat || ((e.code === 'Space' || e.code === 'Enter') && e.target?.closest?.('button'))) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state === 'run') status('pause');
      else if (state === 'pause') status('run');
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state !== 'run') status('run');
      else action(0);
    }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') action(0);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') action(1);
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') action(-1);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'run') status('pause');
  });
  window.addEventListener('resize', resize);
}
function populate() {
  gold = coin();
  for (const [lane, from, to] of paths)
    for (let d = from; d <= to; d += 3.34) {
      const m = new T.Object3D();
      const x = lane * width;
      m.position.set(x + curve(d), 0.95, -d);
      pickups.push({ d, x, m });
    }
  for (const [lane, d, name] of obstacles) {
    const m = model(name),
      x = lane * width;
    m.position.set(x + curve(d), 0, -d);
    m.rotation.y = -Math.atan(slope(d));
    const size = m.userData.size;
    shadow(m, size.x * 1.45, size.z * 1.34);
    world.add(m);
    hazards.push({ m, d, x, low: name === 'coconuts' || name === 'luggage' });
  }
}

const look = new T.Vector3();
function frame(dt) {
  const running = state === 'run',
    title = state === 'ready';
  if (running) {
    elapsed += dt;
    if (elapsed > duration - 0.000001) elapsed = duration;
  }
  if (title) drift += dt;
  const t = title ? drift : elapsed,
    dist = elapsed * speed;
  clock.value = t;
  distance.value = dist;
  const track = curve(dist),
    s = slope(dist);
  const p = player;
  p.slide = clamp(p.slide + dt / 0.234);
  const lastX = p.x;
  p.x = p.prev + (p.lane * width - p.prev) * smooth(p.slide);
  turn += (((p.x - lastX) / Math.max(dt, 0.001)) * 0.009 - turn) * (1 - Math.exp(-dt * 14));
  if (p.jump >= 0) {
    p.jump += dt / 0.88;
    if (p.jump >= 1) p.jump = -1;
  }
  const y = p.jump < 0 ? 0 : 6.88 * p.jump * (1 - p.jump);
  p.hit = Math.max(0, p.hit - dt);
  const shift = lowMotion ? 0 : Math.sin(t * 7.1) * 0.004;
  hero.position.set(track + p.x, y + 0.018 + shift, -dist);
  hero.rotation.set(
    p.jump < 0 ? shift : 0.21 * (0.5 - p.jump),
    -Math.atan(s) - turn * 1.08,
    -turn * 0.52 + shift + 0.119 * p.hit * Math.sin(t * 30),
  );
  const intro = title ? 1 : 1 - smooth(elapsed / 1.12),
    finish = smooth((elapsed - 14.15) / 0.85);
  const dolly = fixedCamera ? 0 : intro + finish;
  const yaw = fixedCamera ? 0 : 2.54 * intro + 0.22 * intro * Math.sin(drift * 0.66) - finish * 2.19;
  const followZ = 5.83 - 1.18 * dolly;
  const cameraX = track - s * followZ + p.x * (0.79 + 0.21 * dolly) + yaw;
  camera.position.set(cameraX, 3.21 - 1.75 * dolly + y * 0.11 + shift, followZ - dist);
  const aimX = track + s * 10 + p.x * 0.59;
  look.set(
    aimX * (1 - dolly) + (track + p.x) * dolly,
    0.78 * (1 - dolly) + 1.212 * dolly + y * 0.16,
    -dist - 10 * (1 - dolly),
  );
  camera.up.set(fixedCamera ? 0 : -turn * 0.107, 1, 0);
  camera.lookAt(look);
  camera.fov =
    T.MathUtils.clamp((2 * Math.atan(0.305 / camera.aspect) * 180) / pi, 52, 75) -
    (fixedCamera ? 0 : intro * 6);
  camera.updateProjectionMatrix();
  for (const { mesh, d, min, max } of layers) mesh.visible = d - dist >= min && d - dist < max;
  walk(t);
  gold.count = 0;
  for (const o of pickups) {
    const left = o.d - dist;
    if (!o.used && running && Math.abs(left) < 0.91 && Math.abs(o.x - p.x) < 1.05 && y < 1.34) {
      o.used = true;
      spark(o.m.position, 0);
      p.total++;
      query('#n').textContent = String(p.total);
      note([660, 832, 990, 1320][p.total % 4]);
      query('#cash').animate([{ transform: 'scale(1.17)' }, { transform: 'scale(1)' }], { duration: 174 });
    }
    if (!o.used && left > -0.98 && left < 48) {
      o.m.rotation.y = Math.sin(t * 4 + o.d * 0.41) * 0.83;
      o.m.position.y = 0.895 + 0.085 * Math.sin(o.d * 0.59 + t * 3.1);
      o.m.updateMatrix();
      gold.setMatrixAt(gold.count++, o.m.matrix);
    }
  }
  gold.instanceMatrix.needsUpdate = true;
  for (const o of hazards) {
    const left = o.d - dist;
    o.m.visible = !o.used && left > -2.86 && left < 66;
    if (o.m.visible) o.m.scale.setScalar(1 - smooth((-left - 0.94) / 1.92));
    if (running && !o.used && Math.abs(left) < 1.33 && Math.abs(o.x - p.x) < 1.13 && (!o.low || y < 0.96)) {
      o.used = true;
      o.m.visible = false;
      p.hit = 0.46;
      spark(o.m.position, 1);
      note(98, 0.32, 'triangle');
      query('#impact').animate([{ opacity: 0.83 }, { opacity: 0 }], { duration: 292 });
    }
  }
  query('#line').style.transform = 'scaleX(' + elapsed / duration + ')';
  query('#seconds').textContent = String(Math.ceil(duration - elapsed));
  effects(dist, t, hero, lowMotion, pickups);
  draw(hero);
  if (elapsed >= duration && running) {
    status('finish');
    note(990, 0.44);
  }
}
function step(now) {
  const raw = Math.max(0, (now - last) / 1000);
  if (state === 'pause' || state === 'finish' || document.hidden) return;
  if (state === 'ready' && raw < 1 / 30) return;
  last = now;
  if (max && budget(raw, state === 'run') === 'lite') {
    max = false;
    quality.value = 0;
    resize();
  }
  frame(Math.min(raw, 0.1));
}
async function main() {
  const gl = renderer.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info');
  const chip = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const system = tier(chip, /Mali-(T|G[1-6]\d)|PowerVR|Adreno.*\b[1-5]\d\d/i.test(chip), 0);
  max = system === 'max';
  quality.value = max ? 1 : 0;
  budget = frameBudget(system);
  resize();
  await load();
  paint();
  surfaces();
  market();
  river();
  neighbours();
  hero = tuk();
  populate();
  await renderer.compileAsync(world, camera);
  status('ready');
  controls();
  frame(0);
  renderer.setAnimationLoop(step);
}
main().catch((e) => {
  console.error(e);
  document.body.dataset.mode = 'failed';
  query('#go').onclick = () => location.reload();
});
