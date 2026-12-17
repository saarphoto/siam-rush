import { BufferGeometry, BufferAttribute, DoubleSide, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { M } from '../models.js';
import { on, tier, frameBudget } from './options.js';
import { finish } from './finish.js';
import { surfaces } from './surfaces.js';
import { response } from './response.js';
import { screens } from './screens.js';

// One flock, four triangles per gull. Fly behind the foreground buildings.
// Independent of the game's random streams and existing distant flock.
function gulls(scene, camera) {
  const vertices = new Float32Array(5 * 36);
  const geo = new BufferGeometry();
  const points = new BufferAttribute(vertices, 3);
  geo.setAttribute('position', points);
  const birds = new Mesh(geo, new MeshBasicMaterial({ color: 0x423350, side: DoubleSide, fog: false }));
  birds.frustumCulled = false;
  birds.visible = false;
  scene.add(birds);
  const p = new Vector3();
  return (time, night, max) => {
    const t = time % 19;
    birds.visible = t < 8 && night < 0.75;
    if (!birds.visible) return;
    // A shallow V crosses the top fifth of the view.
    const n = max ? 5 : 3;
    geo.setDrawRange(0, n * 12);
    let v = 0;
    for (let j = 0; j < n; j++) {
      const row = Math.ceil(j * 0.5),
        y = 0.69 + 0.075 * row * (j % 2 ? 1 : -1) + 0.035 * Math.cos(t + j);
      p.set(-1.25 + t * 0.36 - row * 0.135, y, 0)
        .unproject(camera)
        .sub(camera.position)
        .normalize()
        .multiplyScalar(112)
        .add(camera.position);
      const flap = Math.sin(t * 5.8 + j * 1.9),
        size = 1.35 - 0.13 * j;
      for (const side of [-1, 1]) {
        const x = side * size,
          h = size * (0.23 + 0.36 * flap);
        points.setXYZ(v++, p.x, p.y, p.z);
        points.setXYZ(v++, p.x + x * 0.48, p.y + h, p.z);
        points.setXYZ(v++, p.x + x * 0.44, p.y + h - 0.27, p.z);
        points.setXYZ(v++, p.x + x * 0.44, p.y + h - 0.27, p.z);
        points.setXYZ(v++, p.x + x * 0.48, p.y + h, p.z);
        points.setXYZ(v++, p.x + x, p.y + h - 0.28 + 0.26 * flap, p.z);
      }
    }
    points.needsUpdate = true;
  };
}

export function createVisuals(ctx, gpu, weak, quality) {
  const { game, scene, atmo, world, bloom, fill } = ctx;
  const initial = tier(gpu, weak, quality);
  const budget = frameBudget(initial);
  const reduced = game.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const post = finish(ctx, initial === 'max', reduced);
  const surface = surfaces(ctx, reduced);
  const feedback = response(game, world, reduced);
  const flock = !reduced && on('birds') ? gulls(scene, game.camera) : null;
  const basePose = new WeakMap();
  const wrap = on('wrap'),
    glow = on('glow'),
    fog = on('fog'),
    daylight = on('daylight');
  const flicker = !reduced && on('flicker'),
    people = !reduced && on('people');
  screens(reduced);
  return {
    frame(dt, sctx) {
      const playing = game.state === 'playing';
      const max = budget(dt, playing) === 'max';
      const time = world.time;
      const c = atmo.cur,
        n = c.night;
      if (!max) bloom.enabled = false;
      // Atmosphere applies the interpolated weather immediately before this.
      // Derive absolute settings on every frame, including party transitions.
      if (wrap) {
        fill.color.copy(c.bot).lerp(c.hs, 0.32);
        fill.intensity = 0.8 + n * 0.36;
        atmo.hemi.groundColor.copy(c.hg).lerp(c.bot, 0.21);
        atmo.hemi.intensity = c.hI * 1.06;
        scene.environmentIntensity = 0.55 * (1 - n * 0.55);
      }
      if (daylight) {
        world.skyline.material.color.copy(c.tint).lerp(c.sun, 0.31).multiplyScalar(0.24).addScalar(0.8);
        atmo.sun.color.copy(c.sun).lerp(c.bot, 0.19);
        atmo.sun.intensity = c.sunI * (1.08 + 0.12 * n);
        atmo.hemi.color.copy(c.hs).lerp(c.mid, 0.24);
        ctx.renderer.toneMappingExposure = c.exp * (1.015 + n * 0.045);
      }
      if (fog) {
        scene.fog.color.copy(c.fog).lerp(c.bot, 0.26);
        scene.fog.near = Math.max(24, c.near * 0.82);
        scene.fog.far = c.far * 0.83;
      }
      if (glow) {
        bloom.strength = 0.31 + n * 0.38;
        bloom.threshold = 2.48 - n * 1.22;
        bloom.radius = 0.24;
        M.lampGlow.opacity = 0.16 + 0.84 * n;
        M.lantern.color.setScalar(1.12 + 1.41 * n);
      }
      if (glow || flicker) {
        const pulse = flicker ? 0.08 * Math.sin(time * 3.4) + 0.025 * Math.cos(time * 6) : 0;
        M.shopGlow.emissiveIntensity = (glow ? 0.18 + n * 1.85 : n * 1.4) * (1 + pulse);
        let i = 0;
        for (const m of M.signCache.values()) {
          const k = flicker ? 1 + 0.11 * Math.sin(time * 2.5 + i++ * 2.3) : 1;
          m.emissiveIntensity = (glow ? 0.16 + n * 2.08 : 0.12 + n * 1.5) * k;
        }
      }
      if (people && !game.sea)
        for (const w of world.walkers) {
          if (!w.visible) continue;
          if (!basePose.has(w)) basePose.set(w, w.rotation.y);
          const u = w.userData;
          const turn = Math.max(0, 1 - Math.abs(w.position.z + 7) / 10);
          w.rotation.y = basePose.get(w) - Math.sign(w.position.x * u.v) * 0.53 * turn;
          w.rotation.z = 0.033 * Math.sin(time * 5.2 + (u.phase || u.side));
        }
      if (flock) {
        game.camera.updateMatrixWorld();
        flock(time, n, max);
      }
      post(time, max);
      surface(time, max);
      feedback(sctx, dt, max);
    },
  };
}
