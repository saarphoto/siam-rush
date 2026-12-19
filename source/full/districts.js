import * as T from 'three';
import { Batch, world, layers, enabled, curve, quality, distance, smooth } from '../bangkok/scene.js';
import { shop, festoon } from '../bangkok/street.js';
import { bridge, gate, shrine, chedi, skyline } from '../bangkok/river.js';
import { surfaces } from '../bangkok/surfaces.js';
import { neighbours, walk } from '../bangkok/cast.js';

// Each district starts on a 10 m boundary. Alternate markets and river
// crossings, with a long bridge into the final straight.
const waterfront = [
  [13, 24],
  [59, 73],
  [107, 126],
  [161, 172],
  [202, 224],
  [260, 276],
  [310, 323],
  [363, 378],
];
const riverAt = (k) => waterfront.some(([a, b]) => k >= a && k < b);
const arches = new Set([7, 24, 45, 73, 98, 126, 146, 172, 193, 224, 246, 276, 300, 323, 347, 363, 374]);
const fronts = ['fa_padthai', 'fa_siam', 'fa_bar', 'fa_massage', 'fa_tattoo', 'fa_guesthouse'];
const bends = enabled('bends'),
  sky = enabled('twilight'),
  market = enabled('market');
const offset = (z, d) =>
  bends ? smooth((z - 16) / 62) * (3.6 * Math.sin((d + z) * 0.023) + 1.5 * Math.sin((d + z) * 0.041)) : 0;
// Keep broad planes, beams and signs for the small reflection texture.
// The two views share vertex data and differ only in their index buffers.
const simpleMirror = enabled('mirrorlod') && enabled('reflections');
class Front extends Batch {
  mirror = [];
  add(geometry, x, y, z, w, h, d, ...style) {
    const start = this.idx.length;
    super.add(geometry, x, y, z, w, h, d, ...style);
    if (geometry.type === 'PlaneGeometry' || (geometry.type === 'BoxGeometry' && Math.max(w, h, d) > 0.8)) {
      for (let i = start; i < this.idx.length; i++) this.mirror.push(this.idx[i]);
    }
  }
}
function facade(i, near) {
  const b = near && simpleMirror ? new Front() : new Batch();
  for (const s of [-1, 1]) {
    shop(b, s, i + 6, fronts[(i + (s === 1 ? 3 : 0)) % 6], near);
    b.box(s * 5.37, 0.006, 0, 3.33, 0.28, 10.07, 0xac6d69);
    if (near) {
      for (let j = 0; j < 12; j++)
        b.box(s * 3.8, 0.043, (j - 5.5) * 0.835, 0.24, 0.22, 0.827, j % 2 ? 0xe5543b : 0xffe6b7);
      for (const h of [7.5, 7.76])
        for (let k = -2; k < 2; k++) {
          const xy = (n) => [s * 5.68, h + 0.088 * n * n, n * 2.5];
          b.line(xy(k), xy(k + 1), 0.018, 0x221434);
        }
    }
  }
  if (near && i % 2 && enabled('lanterns')) festoon(b, i);
  const block = b.build();
  if (b.mirror) {
    const main = block.children[0];
    main.layers.set(1);
    const view = new T.BufferGeometry();
    view.attributes = main.geometry.attributes;
    view.setIndex(b.mirror);
    const mesh = new T.Mesh(view, main.material);
    mesh.layers.set(3);
    block.add(mesh);
  }
  return block;
}
// Keep a small library of shared meshes. Changing the block in a slot never
// creates a new geometry, texture, material or pedestrian skeleton.
function take(make, faceStreet = false) {
  make();
  const { mesh } = layers.pop();
  world.remove(mesh);
  mesh.position.set(0, 0, 0);
  if (faceStreet) mesh.rotation.y = 0;
  return mesh;
}
function slot(sources) {
  const g = new T.Group();
  const choices = sources.map((s) => s.clone());
  world.add(g);
  return (index, x, y, z, yaw = 0) => {
    const m = choices[index];
    g.visible = !!m;
    if (!m) return;
    if (g.children[0] !== m) {
      g.clear();
      g.add(m);
    }
    g.position.set(x, y, z);
    g.rotation.y = yaw;
  };
}
export function course() {
  const start = world.children.length;
  surfaces();
  const [skyDome, road] = world.children.slice(start);
  const dim = { value: 0 };
  for (const m of [skyDome, road]) {
    m.material.defines.FULL_RIDE = 1;
    Object.assign(m.material.uniforms, {
      travelled: distance,
      dusk: dim,
      clarity: { value: +enabled('clarity') },
    });
  }
  const p = road.geometry.attributes.position;
  p.setUsage(T.DynamicDrawUsage);
  road.frustumCulled = false;
  const close = Array.from({ length: 6 }, (_, i) => facade(i, true));
  const far = Array.from({ length: 3 }, (_, i) => facade(i, false));
  const options = [...close, ...far, take(() => bridge(100), true), take(() => bridge(110), true)];
  const slots = Array.from({ length: 17 }, () => slot(options));
  const arch = enabled('gates') ? take(() => gate(0, true), true) : null;
  const gates = arch ? [slot([arch]), slot([arch])] : [];
  const temple = new Batch();
  if (enabled('temples')) {
    chedi(temple, 0, 0.36, 0, 1.82);
    temple.box(0, 0, 0, 20, 1.24, 20, 0xb63826);
  }
  const banks = enabled('temples')
    ? [take(() => shrine(-18, 0, 1.14)), take(() => shrine(18, 0, 1.22)), temple.build()]
    : [];
  const temples = Array.from({ length: 5 }, () => slot(banks));
  if (enabled('skyline')) skyline();
  neighbours();
  const people = layers
    .splice(0)
    .map(({ mesh, d }) => ({ mesh, d, x: mesh.position.x - curve(d), angle: mesh.rotation.y }));
  // Use half floats for static paint and normalized integers for normals
  // and atlas coordinates. Keep positions in metres at full precision.
  const packed = new Set();
  for (const root of [...options, ...banks, arch, ...world.children]) {
    root?.traverse(({ geometry: g }) => {
      if (!g?.attributes.pigment || packed.has(g.attributes)) return;
      packed.add(g.attributes);
      const { normal, uv, pigment } = g.attributes;
      g.setAttribute(
        'normal',
        new T.Int8BufferAttribute(
          Int8Array.from(normal.array, (v) => Math.round(v * 127)),
          3,
          true,
        ),
      );
      g.setAttribute(
        'uv',
        new T.Int16BufferAttribute(
          Int16Array.from(uv.array, (v) => Math.round(v * 32767)),
          2,
          true,
        ),
      );
      g.setAttribute(
        'pigment',
        new T.Float16BufferAttribute(Uint16Array.from(pigment.array, T.DataUtils.toHalfFloat), 4),
      );
    });
  }
  const stalls = [];
  return (d, t) => {
    distance.value = d;
    dim.value = sky ? smooth((d - 440) / 2150) * (1 - 0.72 * smooth((d - 2920) / 760)) : 0;
    for (let j = 0; j < p.count; j += 2) {
      const x = offset(-p.getZ(j), d);
      p.setX(j, x - 3.925);
      p.setX(j + 1, x + 3.925);
    }
    p.needsUpdate = true;
    const first = Math.floor(d / 10) - 1;
    stalls.length = 0;
    let g = 0,
      m = 0;
    for (let j = 0; j < slots.length; j++) {
      const k = first + j,
        z = k * 10 - d,
        x = offset(z, d);
      const yaw = -Math.atan((offset(z + 5, d) - offset(z - 5, d)) * 0.1);
      const water = riverAt(k);
      const i = (k + 6 + 2 * Math.floor((k + 1) / 37)) % 6;
      const near = z < (quality.value ? 51 : 32);
      slots[j](z < -11 ? -1 : water ? 9 + Math.abs(k % 2) : near ? i : 6 + (i % 3), x, 0, -z, yaw);
      if (arches.has(k) && g < gates.length) gates[g++](0, x, 0, -z, yaw);
      if (water && k % 4 === 0 && m < temples.length) {
        const side = k % 8 ? 1 : -1;
        temples[m++](k % 12 === 0 ? 2 : side > 0 ? 1 : 0, x + side * 19, 0, -z);
      }
      if (market && !water && near && i % 3 !== 2 && z >= 0 && z < 26) {
        stalls.push({ x: x - 4.55, z: 2 - z }, { x: x + 4.55, z: -1.4 - z });
      }
    }
    while (g < gates.length) gates[g++](-1);
    while (m < temples.length) temples[m++](-1);
    // Only animate nearby people. Their walk cycle is independent of the
    // player's speed so pedestrians do not drift into the road on slowdowns.
    walk(t);
    for (const a of people) {
      const z = ((((a.d - d + 12) % 280) + 280) % 280) - 12;
      const foot = Math.abs(a.x) < 4.3;
      const at = z + (foot ? Math.sign(a.x) * 1.7 * Math.sin(t * 0.48 + a.d) : 0);
      a.mesh.visible = at < 42 && !riverAt(Math.round((d + at) / 10));
      if (!a.mesh.visible) continue;
      a.mesh.position.set(offset(at, d) + a.x, Math.abs(a.x) > 5.12 && Math.abs(a.x) < 5.17 ? 0 : 0.16, -at);
      a.mesh.rotation.y = foot ? (a.x * Math.cos(t * 0.48 + a.d) > 0 ? Math.PI : 0) : a.angle;
    }
    return stalls;
  };
}
// Offsets exist only during the two render passes. Restore exact simulation
// coordinates even when paused or redrawing the same frame after a resize.
const savedX = [];
export function bendTraffic(game, sign) {
  let i = 0;
  if (!bends) return;
  for (const set of [game.obstacles, game.items, game.decor])
    for (const { group } of set) {
      if (sign > 0) {
        savedX[i] = group.position.x;
        group.position.x += offset(-group.position.z, game.dist);
      } else group.position.x = savedX[i];
      i++;
    }
  const coins = game.coinMesh,
    mat = coins.instanceMatrix.array;
  for (let n = 0; n < coins.count; n++, i++) {
    const index = n * 16 + 12;
    if (sign > 0) {
      savedX[i] = mat[index];
      mat[index] += offset(-mat[index + 2], game.dist);
    } else mat[index] = savedX[i];
  }
  coins.instanceMatrix.needsUpdate = true;
}
