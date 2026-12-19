import * as T from 'three';
import { world, clock, renderer, enabled, curve, slope, clamp, TAU, sin, cos, quality } from './scene.js';

// One fixed buffer for pickups, mist, wheel spray and the riverside finale.
// Depth testing keeps light behind the driver, vehicles and roadside props.
const capacity = 480;
const geometry = new T.BufferGeometry();
function channel(name, n) {
  const a = new T.BufferAttribute(new Float32Array(capacity * n), n);
  a.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute(name, a);
  return a;
}
const positions = channel('position', 3),
  colors = channel('tint', 4),
  styles = channel('style', 2);
const pixels = { value: 1 };
const pointCloud = new T.Points(
  geometry,
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { pixels },
    vertexShader: `
   uniform float pixels;
   attribute vec4 tint; attribute vec2 style;
   varying vec4 light; varying float kind;
   void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     gl_PointSize=clamp(style.x*pixels/max(.1,-p.z),1.,128.);
     gl_Position=projectionMatrix*p;
     light=tint; kind=style.y;
   }`,
    fragmentShader: `
   varying vec4 light; varying float kind;
   void main(){
     vec2 p=abs(gl_PointCoord*2.-1.);
     float k=max(0.,1.-length(p));
     float alpha=k*k;
     if(kind>.5)alpha+=k*max(0.,1.-min(p.x,p.y)*14.)+pow(k,8.);
     gl_FragColor=vec4(light.rgb,light.a*alpha);
   }`,
  }),
);
pointCloud.layers.set(1);
pointCloud.renderOrder = 4;
pointCloud.frustumCulled = false;
world.add(pointCloud);
let count = 0;
function dot(x, y, z, w, color, a, style = 0) {
  if (count === capacity || a < 0.001) return;
  positions.setXYZ(count, x, y, z);
  colors.setXYZW(count, ...color, a);
  styles.setXY(count, w, style);
  count++;
}
const gold = [1, 0.46, 0.05],
  yellow = [1, 0.93, 0.49],
  ice = [0.441, 0.847, 1],
  cherry = [1, 0.13, 0.22],
  mist = [1, 0.754, 0.639],
  lilac = [0.78, 0.27, 1];
const spray = enabled('spray'),
  sparks = enabled('sparks'),
  steam = enabled('steam') && enabled('market'),
  finale = enabled('fireworks');
const bursts = [];
export function resetEffects() {
  bursts.length = 0;
}
export function spark(pos, crash) {
  if (sparks) bursts.push({ x: pos.x, z: pos.z, start: clock.value, crash });
}
function flash(t, low) {
  for (let j = bursts.length - 1; j >= 0; j--) {
    const { x, z, start, crash } = bursts[j],
      age = (t - start) / 0.47;
    if (age >= 1 || age < 0) {
      bursts.splice(j, 1);
      continue;
    }
    const r = 0.42 + 1.24 * age;
    for (let i = 0; i < (low ? 6 : 12); i++) {
      const a = (TAU * i) / (low ? 6 : 12) + age * 0.7 + start;
      const c = crash ? cherry : i % 2 ? gold : yellow;
      dot(
        x + cos(a) * r,
        0.88 + sin(a) * r + 1.12 * age,
        z - 0.46 - 6.2 * age,
        0.28 + age * 0.37,
        c,
        1 - age,
        1,
      );
    }
  }
}
function sprayWheels(t, p, low) {
  if (p.y > 0.28) return;
  const strength = 0.83 * (1 - clamp(p.y / 0.28));
  for (const s of [-1, 1])
    for (let j = 0; j < (low ? 8 : 20); j++) {
      const u = (j * 0.618 + t * (2.1 + j * 0.027)) % 1;
      const z = 1.02 + u * (0.61 + (j % 6) * 0.18);
      const x = p.x + s * (0.527 + u * (0.1 + 0.1 * (j % 5))) - z * slope(-p.z);
      const h = 0.051 + u * (1 - u) * (0.54 + 0.36 * sin(j * 3.5));
      dot(x, h, p.z + z, 0.045 + 0.077 * (1 - u), j % 3 ? ice : mist, strength * (1 - u));
      if (j % 4 === 0) dot(x, 0.084, p.z + z, 0.31 + 0.51 * u, ice, 0.19 * (1 - u));
    }
}
function marketSteam(t, d, low) {
  for (let k = Math.max(0, Math.round(d / 10)); k <= Math.min(26, Math.floor((d + 25) / 10)); k++) {
    if (k % 2 === 0 || k % 3 === 2 || (k > 9 && k < 21)) continue;
    for (const side of [-1, 1]) {
      const z = side === 1 ? -1.4 : 2,
        at = k * 10 - z;
      for (let j = 0; j < (low ? 5 : 10); j++) {
        const u = (t * 0.84 + k * 0.93 + j * 0.382) % 1;
        dot(
          curve(at) + side * (4.46 - 0.34 * u) + 0.16 * sin(t * 3.5 + j * 7),
          1.38 + 1.1 * u,
          -at + j * 0.11 - 0.4,
          0.51 + u * 0.754,
          mist,
          0.26 * (1 - u),
        );
      }
    }
  }
}
const fireworks = [
  [12.93, 301, 7, 9, cherry],
  [13.42, 304, -6, 10, ice],
  [13.95, 305, 6, 10, yellow],
  [14.41, 300, -4.25, 6.45, lilac],
  [14.6, 304, 4.25, 8.7, cherry],
];
function celebrate(t, low) {
  for (const [start, at, x, y, c] of fireworks) {
    const u = (t - start) / 1.18;
    if (u <= 0 || u >= 1) continue;
    const radius = 3.75 * (1 - (1 - u) ** 3),
      n = low ? 17 : 32;
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n;
      const r = radius * (0.82 + 0.18 * cos(i * 13.33));
      for (let j = 0; j < (low ? 1 : 3); j++) {
        const l = r * (1 - j * 0.067);
        dot(
          curve(at) + x + l * cos(a),
          y + l * sin(a) - 1.41 * u * u,
          -at + sin(i) * r * 0.38,
          j ? 0.24 : 0.52,
          i % 3 ? c : yellow,
          (1 - u) * (j ? 0.54 : 1.7),
          1,
        );
      }
    }
  }
}
export function effects(dist, t, hero, lowMotion, pickups) {
  const low = quality.value === 0;
  count = 0;
  pixels.value = renderer.domElement.height * 0.79;
  for (const o of pickups) {
    const range = o.d - dist;
    if (o.used || range < -0.94 || range > 42) continue;
    const { x, y, z } = o.m.position;
    dot(x, y, z + 0.19, 1.32, gold, 0.76);
    if (sparks && !lowMotion)
      dot(x + 0.2, y + 0.214, z + 0.056, 0.29, yellow, 0.62 + 0.61 * sin(t * 6 + z), 1);
  }
  if (!lowMotion) {
    if (spray && dist > 0.1) sprayWheels(t, hero.position, low);
    if (steam) marketSteam(t, dist, low);
    if (sparks) flash(t, low);
    if (finale && dist > 244) celebrate(t, low);
  } else bursts.length = 0;
  geometry.setDrawRange(0, count);
  pointCloud.visible = !!count;
  positions.needsUpdate = colors.needsUpdate = styles.needsUpdate = true;
}

// Use the same bounded point buffer in player-relative coordinates.
export function roadEffects(game, t, stalls) {
  const low = quality.value === 0;
  count = 0;
  pixels.value = renderer.domElement.height * 0.72;
  if (!game.reduced) {
    if (game.dist > 0 && spray) sprayWheels(t, game.tuk.position, low);
    if (sparks) flash(t, low);
    if (steam) for (const p of stalls) {
      for (let j = 0; j < (low ? 4 : 8); j++) {
        const u = (t * 0.86 + j * 0.38) % 1;
        dot(p.x + 0.13 * sin(j + t * 3), 1.4 + u, p.z + j * 0.1, 0.53 + u * 0.52, mist, 0.27 * (1 - u));
      }
    }
    if (finale && game.dist > game.stageLen - 145) {
      const start = count;
      celebrate(13 + ((game.dist - game.stageLen + 145) % 79) / 37, low);
      for (let i = start; i < count; i++) positions.setZ(i, positions.getZ(i) + 282);
    }
  }
  geometry.setDrawRange(0, count);
  pointCloud.visible = count > 0;
  positions.needsUpdate = colors.needsUpdate = styles.needsUpdate = true;
}
