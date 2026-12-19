import * as T from 'three';
import { Batch, block, TAU, cos, sin, choose, rand, enabled, world } from './scene.js';
import { lantern } from './street.js';
const gold = 0xffae29,
  light = 0xffeb89,
  copper = 0xba4715,
  ruby = 0xba1634,
  blue = 0x0d7087,
  white = 0xffdea3,
  night = 0x342247;

// Stepped gilded bell with fluted lotus bands, a collar and ringed spire.
function chedi(b, x, y, z, k) {
  const ring = (h, a, r, u, c, l = 0.58) => b.post(x, y + h * k, z, a * k, r * k, u * k, c, 24, l);
  for (let i = 0; i < 4; i++) {
    const radius = 5.12 - i * 0.42;
    ring(0.34 + i * 0.7, radius - 0.22, radius, 0.69, i % 2 ? gold : 0xd57928, 0.25);
    ring(0.665 + i * 0.7, radius, radius, 0.13, light, 1);
  }
  ring(3.31, 3.28, 3.84, 1.08, gold, 0.36);
  for (let i = 0; i < 3; i++) {
    ring(3.89 + i * 0.28, 3.27 - i * 0.105, 3.54 - i * 0.105, 0.22, i % 2 ? copper : light, 0.57);
  }
  ring(5.0, 2.47, 3.23, 0.8, gold, 0.36);
  ring(6.6, 2.04, 2.47, 2.44, 0xffc139, 0.33);
  ring(8.4, 1.24, 2.04, 1.23, gold, 0.4);
  for (let j = 0; j < 20; j++) {
    const a = (j * TAU) / 20,
      u = sin(a),
      v = cos(a);
    b.line(
      [x + 2.5 * k * u, y + 5.33 * k, z + 2.5 * k * v],
      [x + 2.04 * k * u, y + 7.73 * k, z + 2.04 * k * v],
      0.047 * k,
      light,
      0.9,
    );
    b.post(x + 3.29 * k * u, y + 4.48 * k, z + 3.29 * k * v, 0.032 * k, 0.33 * k, 1.74 * k, 0xffbe47, 6, 0.4);
    b.post(x + 4.45 * k * u, y + 2.06 * k, z + 4.45 * k * v, 0.066 * k, 0.24 * k, 1.35 * k, light, 6, 0.48);
  }
  ring(9.21, 1.51, 1.52, 0.5, 0xe48926);
  ring(9.51, 1.57, 1.57, 0.115, light, 1);
  for (let j = 0; j < 12; j++) {
    const r = 1.08 - j * 0.071;
    ring(9.75 + j * 0.36, r * 0.79, r + 0.053, 0.37, 0xe8931a, 0.3);
    ring(9.61 + j * 0.36, r + 0.135, r + 0.11, 0.107, light, 1);
  }
  ring(15.5, 0.015, 0.26, 3.63, gold);
  b.bulb(x, y + 17.04 * k, z, 0.35 * k, 0.59 * k, 0.35 * k, light, 1);
  b.halo(x, y + 17.11 * k, z, 4.82 * k, 4.82 * k, gold, 0.82);
  b.halo(x, y + 7 * k, z + 2.39 * k, k * 12, k * 15, 0xffa01b, 0.35);
}
// Each gable has a curved gilt finial at the edge and an inset bargeboard.
function roof(b, x, y, z, w, h, depth) {
  // Close the porch with a recessed vermilion pediment.
  const tri = new T.BufferGeometry();
  tri.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  tri.setIndex([0, 1, 2]);
  tri.computeVertexNormals();
  const face = z + depth * 0.5 - 0.012;
  b.add(tri, x, y, face, w, h, 1, 0xa52a37, undefined, 0.58);
  b.box(x, y, face, w * 2, 0.21, 0.22, gold, undefined, 0.83);
  b.face('seal', x, y + h * 0.384, face + 0.025, h * 0.52, h * 0.52, 0, 0.95);
  for (const s of [-1, 1]) {
    for (let j = 1; j < 5; j++) {
      b.line(
        [x + s * w * 0.14, y + 0.14, face + 0.045],
        [x + s * w * (0.17 + j * 0.14), y + h * (0.81 - j * 0.14), face + 0.045],
        0.036,
        gold,
        0.82,
      );
    }
    const a = Math.atan2(h, w),
      len = Math.hypot(w, h);
    b.box(x + s * w * 0.5, y + h * 0.5, z, len, 0.29, depth, ruby, [0, 0, -s * a], 0.47);
    for (let j = -4; j <= 4; j++)
      b.line(
        [x, y + h + 0.15, z + (j * depth) / 9],
        [x + s * w, y + 0.121, z + (j * depth) / 9],
        0.063,
        0xff6533,
        0.33,
      );
    b.box(x + s * w * 0.5, y + h * 0.5, z + depth / 2, len, 0.56, 0.26, blue, [0, 0, -s * a], 0.48);
    for (const dy of [-0.26, 0.23])
      b.line(
        [x, y + h + dy, z + depth * 0.5 + 0.11],
        [x + s * w, y + dy, z + depth * 0.5 + 0.11],
        0.102,
        light,
        0.75,
      );
    for (let j = 0; j < 4; j++) {
      const edge = (t) => [x + s * w + s * t * 0.83, y - 0.25 + 1.67 * t * t, z + depth / 2];
      b.line(edge(j / 4), edge((j + 1) / 4), 0.202 - 0.042 * j, gold, 0.87);
    }
    b.box(x + s * w, y, z, 0.22, 0.25, depth, gold, undefined, 0.46);
  }
  b.post(x, y + h + 0.64, z + depth * 0.5, 0.018, 0.25, 1.83, gold, 8, 0.85);
  b.halo(x, y + h + 0.38, z + depth * 0.5, 3.6, 3.6, gold, 0.68);
}
function gate(at, sponsor) {
  const b = new Batch();
  for (const s of [-1, 1]) {
    const x = 4.49 * s;
    b.box(x, 3.54, 0, 0.71, 7.08, 0.726, ruby);
    b.box(x, 3.27, 0.37, 0.25, 5.94, 0.028, 0xfc4a25);
    b.box(x, 3.27, 0.4, 0.048, 5.94, 0.028, gold, undefined, 0.89);
    b.box(x, 0.57, 0, 1.19, 1.32, 1.25, night);
    for (const h of [1.23, 1.51, 5.81, 6, 6.26, 6.47])
      b.box(x, h, 0, 0.98, 0.126, 0.99, gold, undefined, 0.89);
    b.line([x, 5.21, 0], [s * 3, 6.69, 0], 0.135, gold, 0.78);
    lantern(b, 3.5 * s, 5.68, 0.59, 0.384);
    lantern(b, 5.69 * s, 5.82, 0.59, 0.415, false);
  }
  b.box(0, 6.97, 0, 12, 1.1, 1.31, 0x871939);
  for (const y of [6.44, 7.46]) b.box(0, y, 0, 12.1, 0.143, 1.47, gold, undefined, 1);
  for (let j = -10; j <= 10; j++) b.bulb(0.561 * j, 6.36, 0.626, 0.15, 0.185, 0.15, light, 1.1);
  b.box(0, 7.29, 0.73, 6.68, 1.75, 0.42, gold, undefined, 1);
  b.face('brand', 0, 7.29, 0.959, 6.45, 1.49, 0, 1);
  for (const s of [-1, 1]) b.face('seal', s * 4.18, 7.04, 0.71, 0.87, 0.87);
  roof(b, 0, 7.53, 0, 6.15, 2.06, 2.11);
  roof(b, 0, 8.08, -0.34, 4.52, 2.61, 2.0);
  if (sponsor) roof(b, 0, 8.51, -0.68, 3.09, 3.32, 2);
  block(b.build(), at, -9, 125);
}
function shrine(x, d, k) {
  const b = new Batch();
  b.box(0, 1, 0, 10, 2, 10, white);
  b.box(0, 3.53, 0, 8, 5, 8, ruby);
  for (const yy of [0.26, 0.71, 1.82, 2.19, 5.59, 5.92])
    b.box(0, yy, 0, 10, 0.19, 10, yy < 1 ? ruby : gold, undefined, 0.69);
  for (const s of [-1, 1]) {
    for (const z of [-3.94, 0, 3.94]) {
      b.post(s * 4.31, 3.55, z, 0.26, 0.26, 5.4, light);
      b.post(s * 4.31, 2.18, z, 0.358, 0.358, 0.42, copper);
    }
    // Repeat the window lights around the side facing the river.
    for (const zz of [-2.8, -0.96, 0.96, 2.8]) {
      b.box(s * 4, 3.66, zz, 0.3, 3.3, 1.12, night);
      b.box(s * 4.16, 3.66, zz, 0.08, 3.1, 0.98, gold, undefined, 0.75);
      b.box(s * 4.215, 3.66, zz, 0.044, 2.92, 0.77, 0xffd881, undefined, 1.1);
      b.box(s * 4.26, 3.66, zz, 0.13, 3, 0.06, ruby);
      b.halo(s * 4.27, 3.9, zz, 2.12, 3.88, 0xff6727, 0.62);
    }

    for (const xx of [1, 3]) {
      b.box(s * xx, 3.89, 4, 0.98, 2.77, 0.3, night);
      b.box(s * xx, 3.89, 4.21, 0.72, 2.56, 0.12, 0xffab47, undefined, 1.1);
      b.halo(s * xx, 3.9, 4.31, 2.81, 4, 0xff7743, 0.92);
    }
  }
  for (let j = 0; j < 3; j++) roof(b, 0, 6 + j * 1.28, -j * 0.88, 5.25 - 0.62 * j, 4.7, 10);
  const m = block(b.build(), d, -18, 149, x, false);
  m.rotation.y = -Math.sign(x) * 0.64;
  m.scale.setScalar(k);
}
function bridge(d) {
  const b = new Batch();
  for (const s of [-1, 1]) {
    const x = 4.4 * s;
    b.box(x, 0.09, 0, 1.32, 0.27, 10.36, 0xd0846a);
    b.box(x, 0.87, 0, 0.22, 0.17, 10.27, gold, undefined, 0.52);
    b.box(x, 0.31, 0, 0.31, 0.124, 10.34, ruby);
    for (let j = -5; j < 5; j++) b.box(x, 0.58, j, 0.123, 0.754, 0.15, ruby);
    for (const z of [-2.5, 2.5]) {
      b.box(x, 0.71, z, 0.4, 1.09, 0.4, 0xad2a4a);
      b.box(x, 1.16, z, 0.51, 0.137, 0.51, gold, undefined, 0.6);
      b.bulb(x, 1.35, z, 0.3, 0.425, 0.3, light, 1);
      b.halo(x, 1.36, z, 2.36, 2.36, 0xff821b, 0.83);
    }
    if (d % 20 === 0) {
      b.post(x, 2.26, 0, 0.067, 0.14, 4.52, night);
      b.line([x, 3.5, 0], [s * 3.4, 4.5, 0], 0.064, gold);
      b.line([s * 3.2, 4.5, 0], [s * 5.1, 4.5, 0], 0.062, night);
      for (const u of [3.38, 4.95]) {
        lantern(b, s * u, 3.98, 0, 0.33, u < 4);
      }
    }
  }
  block(b.build(), d, -12, 98);
}
function skyline() {
  // Staggered riverside towers between the painted horizon and temples.
  const b = new Batch();
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1,
      x = (49 + rand() * 63) * side,
      d = rand() * 275 + 91;
    const y = 8 + rand() ** 2 * 48,
      c = choose([0x424481, 0x43356b, 0x373b6b, 0x323566]);
    b.box(x, y * 0.5, -d, 9, y, 8, c);
    b.box(x, y + 0.6, -d, 6, 1.2, 6, c);
    for (let j = 2; j < y; j += 2.28) {
      b.box(x, j, -d + 4.02, 8, 0.32, 0.03, rand() > 0.49 ? light : 0x6fcbe3, undefined, 0.8);
      b.box(x - side * 4.51, j, -d, 0.045, 0.31, 6, rand() > 0.49 ? 0xff9254 : 0x68bcce, undefined, 0.72);
    }
  }
  if (enabled('skyline')) world.add(b.build());
}
export function river() {
  if (enabled('temples')) {
    for (const [x, d, k] of [
      [-21, 175, 1.55],
      [25, 217, 1.13],
      [0, 357, 1.93],
      [-23, 319, 1.27],
      [24, 319, 1.28],
    ]) {
      const b = new Batch();
      chedi(b, 0, 0.57, 0, k);
      b.box(0, 0.03, 0, k * 11, 1.25, k * 11, 0xc43b31);
      block(b.build(), d, -18, 220, x, false);
    }
    for (const [x, d, k] of [
      [-22, 149, 1.04],
      [-16, 192, 0.89],
      [20, 164, 1.33],
      [16, 193, 1],
      [-17, 282, 1.2],
      [18, 282, 1.08],
      [-19, 313, 1.33],
      [18, 313, 1.29],
    ])
      shrine(x, d, k);
  }
  if (enabled('gates')) for (const d of [24, 97, 205, 266, 311]) gate(d, d === 96 || d === 266);
  for (let d = 100; d <= 200; d += 10) bridge(d);
  for (let d = 270; d <= 320; d += 10) bridge(d);
  skyline();
}

export { bridge, gate, shrine, chedi, skyline };
