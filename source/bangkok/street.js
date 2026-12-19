import * as T from 'three';
import {
  assets,
  atlas,
  cityTexture,
  Batch,
  block,
  rand,
  choose,
  pi,
  sin,
  cos,
  TAU,
  enabled,
} from './scene.js';
const cream = 0xffe4a1,
  gold = 0xffad36,
  vermilion = 0xba262e,
  teak = 0x782845,
  iron = 0x281d42,
  opal = 0x53fff9;
const neon = [0xff366f, 0x30fced, 0xff9841, 0xce68ff];
const wood = [0x972840, 0x286486, 0x49818f, 0x78436e, 0xc05a43];
const fronts = ['fa_padthai', 'fa_bar', 'fa_guesthouse', 'fa_massage', 'fa_siam', 'fa_tattoo'];
// Pack the in-game paintings with four original illuminated pictograms.
export function paint() {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 2048;
  const g = sheet.getContext('2d');
  function cell(k, i, draw) {
    const x = (i % 4) * 512,
      y = Math.floor(i / 4) * 512;
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, 512, 512);
    g.clip();
    draw(g);
    g.restore();
    atlas[k] = { x: (x + 4) / 2048, y: 1 - (y + 508) / 2048, w: 504 / 2048, h: 504 / 2048 };
  }
  [...fronts, 'gd_grill', 'gd_fruit'].forEach((key, i) =>
    cell(key, i, () => g.drawImage(assets[key], 0, 0, 512, 512)),
  );
  for (let i = 0; i < 4; i++)
    cell('blade' + i, 8 + i, () => {
      const tint = ['#ff2272', '#10fce4', '#ff9321', '#ce55ff'][i];
      const grad = g.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#321241');
      grad.addColorStop(0.5, '#171634');
      grad.addColorStop(1, '#440f31');
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 512);
      g.scale(1, 0.5);
      const pen = (path, c, w = 12) => {
        g.lineWidth = w * 1.6;
        g.strokeStyle = c;
        g.shadowColor = c;
        g.shadowBlur = 26;
        g.stroke(path);
        g.stroke(path);
        g.shadowBlur = 0;
        g.lineWidth = w * 0.63;
        g.strokeStyle = '#fff7c7';
        g.stroke(path);
      };
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const frame = new Path2D();
      frame.roundRect(34, 32, 444, 960, 70);
      pen(frame, tint, 13);
      const symbols = [
        'M256 632 Q54 608 80 432 Q216 456 256 632 Q438 600 432 432 Q300 458 256 632 M178 436 Q168 369 256 270 Q344 369 334 436 M256 388 L256 526 M118 671 Q256 712 394 671',
        'M96 492 L416 492 Q378 664 256 664 Q134 664 96 492 M184 700 L328 700 M146 438 C248 390 117 362 200 280 M242 438 C344 390 213 362 296 280 M338 438 C440 390 309 362 392 280',
        'M256 716 C144 716 96 564 146 456 Q256 378 366 456 C416 564 368 716 256 716 M160 450 L90 302 L216 368 L256 222 L296 368 L422 302 L352 450 M151 545 L281 692 M190 458 L369 622 M136 600 L292 444 M220 693 L364 540',
        'M142 672 L328 672 M237 670 L237 534 L81 350 L407 350 L237 534 M139 416 L352 416 M284 407 L355 213 L430 183 M164 281 A78 78 0 1 0 80 346',
      ];
      pen(new Path2D(symbols[i]), tint, 18);
      for (const y of [128, 860]) pen(new Path2D('M170 ' + y + ' L342 ' + y), '#ffb035', 12);
      for (const x of [116, 396]) {
        g.fillStyle = '#fffddb';
        g.beginPath();
        g.arc(x, 856, 13, 0, TAU);
        g.fill();
      }
    });
  for (const [k, bg, logo] of [
    ['brand', '#0a337b', 'st_logo_w'],
    ['plate', '#ffbe1c', 'st_logo_n'],
  ]) {
    cell(k, k === 'brand' ? 12 : 13, () => {
      g.fillStyle = bg;
      g.fillRect(0, 0, 512, 512);
      g.drawImage(assets[logo], 22, 75, 468, 362);
    });
  }
  cell('fan', 14, () => {
    g.fillStyle = '#a690a0';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#45334b';
    g.beginPath();
    g.arc(256, 256, 223, 0, TAU);
    g.fill();
    for (let j = 0; j < 5; j++) {
      g.translate(256, 256);
      g.rotate(TAU / 5);
      g.fillStyle = '#87718a';
      g.beginPath();
      g.ellipse(62, 96, 56, 101, -0.62, 0, TAU);
      g.fill();
      g.translate(-256, -256);
    }
    g.strokeStyle = '#28203c';
    g.lineWidth = 8;
    for (let i = 0; i < 11; i++) {
      g.beginPath();
      g.arc(256, 256, 22 + i * 20, 0, TAU);
      g.stroke();
    }
  });
  cell('seal', 15, () => {
    g.fillStyle = '#a31138';
    g.fillRect(0, 0, 512, 512);
    g.translate(256, 256);
    g.strokeStyle = '#ffd865';
    g.lineWidth = 14;
    g.beginPath();
    g.arc(0, 0, 226, 0, TAU);
    g.stroke();
    for (let k = 0; k < 8; k++) {
      g.rotate(pi / 4);
      g.fillStyle = k % 2 ? '#ff9223' : '#ffde68';
      g.fill(new Path2D('M0 0 Q86 -96 0 -192 Q-86 -96 0 0'));
    }
  });
  cityTexture.value = new T.CanvasTexture(sheet);
  cityTexture.value.anisotropy = 4;
}

export function lantern(b, x, y, z, r, red = true) {
  const light = red ? 0xff3613 : 0xff9418;
  b.post(x, y, z, r * 0.96, r * 0.96, r * 1.32, light, 12, 1.1);
  b.bulb(x, y, z, r * 2.03, r * 2.44, r * 2.03, red ? 0xff6828 : 0xffce45, 1.1);
  for (const s of [-1, 1]) {
    b.post(x, y + s * 1.07 * r, z, r * 0.54, r * 0.54, 0.28 * r, 0x7b2532);
    b.post(x, y + s * 0.93 * r, z, r * 0.668, r * 0.668, 0.088 * r, gold, 10, 1);
  }
  b.post(x, y - r * 1.61, z, 0.064 * r, 0.15 * r, 0.72 * r, gold, 5, 0.9);
  b.halo(x, y, z + 0.78 * r, r * 8, r * 8, red ? 0xff4916 : 0xffb32f, 0.69);
}
function parasol(b, x, y, z, c) {
  b.post(x, y * 0.5, z, 0.036, 0.04, y, teak);
  b.post(x, y, z, 0.08, 1.04, 0.5, c, 12, 0.52);
  b.post(x, y - 0.25, z, 1.04, 1.04, 0.11, cream, 12, 0.7);
  for (let j = 0; j < 6; j++)
    b.line(
      [x, y + 0.254, z],
      [x + 1.04 * sin((j * pi) / 3), y - 0.25, z + 1.04 * cos((j * pi) / 3)],
      0.016,
      cream,
      0.72,
    );
  b.post(x, y + 0.29, z, 0.05, 0.084, 0.15, gold);
}
function flowers(b, x, y, z, size) {
  for (let i = 0; i < 9; i++) {
    const xx = x + size * (rand() - 0.5),
      zz = z + (rand() - 0.5) * size * 1.5;
    b.bulb(
      xx,
      y + rand() * 0.2,
      zz,
      size * 0.6,
      size * 0.64,
      size * 0.45,
      choose([0x126c62, 0x3a9471, 0x72ae42]),
      0.32,
    );
    for (let j = 0; j < 3; j++)
      b.bulb(
        xx + size * (rand() - 0.5) * 0.58,
        y + 0.31 * size + rand() * 0.22,
        zz + 0.14 * size,
        size * 0.26,
        size * 0.27,
        size * 0.28,
        choose([0xd61170, 0xff487b, 0xff8787, 0xf3195e]),
        0.61,
      );
  }
}
function stall(b, s, z, i) {
  const x = 4.95 * s,
    c = [0xef3b4c, 0x0ca4b7, 0xf9652f][i % 3];
  b.box(x, 0.63, z, 1.12, 0.91, 2.08, teak);
  b.face(i % 2 ? 'gd_grill' : 'gd_fruit', x - 0.568 * s, 0.77, z, 2.05, 0.69, (-s * pi) / 2, 0.87);
  for (const end of [-1, 1]) {
    b.box(x, 1.53, z + end * 0.94, 0.064, 2.63, 0.069, teak);
    b.box(x, 0.65, z + end, 1.16, 0.74, 0.064, c);
    b.face('seal', x, 0.69, z + end * 1.04, 0.45, 0.45);
  }
  b.box(x, 1.13, z, 1.24, 0.118, 2.18, gold, undefined, 0.76);
  for (let k = 0; k < 27; k++) {
    const row = k % 3;
    b.bulb(
      x + row * 0.263 - 0.28,
      1.28 + 0.145 * (row === 1),
      z + (Math.floor(k / 3) - 4) * 0.218,
      0.235,
      0.249,
      0.215,
      (i % 2 ? [0xffb332, 0xfd5112, 0xff983d] : [0xfbaf13, 0x93d93e, 0xf75626])[k % 3],
      0.82,
    );
  }
  for (let j = 0; j < 9; j++) {
    const shade = j % 2 ? cream : c;
    b.box(x, 2.57, z + (j - 4) * 0.264, 1.68, 0.12, 0.266, shade, [0, 0, s * 0.24], 0.36);
    b.box(x - s * 0.79, 2.265, z + (j - 4) * 0.264, 0.055, 0.198, 0.26, shade, undefined, 0.48);
  }
  lantern(b, x - 0.52 * s, 2, z + 0.92, 0.185, false);
  b.halo(x - s * 0.43, 1.7, z, 3.25, 2.1, 0xff8f28, 0.39);
}
function shop(b, s, i, key, detail) {
  const X = (n) => n * s,
    angle = (-s * pi) / 2;
  const c = wood[(i + (s > 0 ? 3 : 0)) % wood.length],
    paint = choose([0xffbb79, 0xfee8be, 0xff9166, 0xfd7276, 0x6be2e3]),
    height = 8 + 2.32 * (i % 3);
  b.box(X(9.45), height * 0.5, 0, 5.36, height, 10, c);
  if (i === 27 || i === 6) {
    b.face(key, X(9.43), 3.82, 5.01, 5.29, 7.65);
    for (const h of [7.66, 8.69, 9.72]) b.box(X(9.43), h, 5.05, 5.32, 0.12, 0.21, gold, undefined, 0.6);
    for (let j = -1; j <= 1; j++)
      b.box(X(9.43) + j * 1.71, 8.67, 5.035, 1.32, 1.51, 0.047, 0xffb262, undefined, 0.9);
  }
  if (!detail) {
    b.face(key, X(6.73), 3.65, 0, 9.95, 7.3, angle);
    for (const z of [-3, 0, 3]) b.box(X(6.65), height - 1.11, z, 0.095, 1.75, 1.23, cream, undefined, 0.8);
    return;
  }
  b.face(key, X(6.73), 3.48, 0, 9.9, 6.72, angle, 0.86);
  // Structural piers, layered cornices and the recessed shop at street level.
  for (const z of [-4.78, 4.78]) {
    b.box(X(6.61), height / 2, z, 0.56, height, 0.39, paint);
    for (const y of [0.48, 3.15, 6.83]) b.box(X(6.51), y, z, 0.72, 0.19, 0.615, gold, undefined, 0.49);
  }
  for (const y of [3.42, 6.83, height]) {
    b.box(X(6.52), y, 0, 0.82, 0.22, 9.94, teak);
    b.box(X(6.08), y + 0.08, 0, 0.1, 0.082, 9.96, paint, undefined, 0.49);
  }
  // Top storey shutters and practical window lights.
  for (let level = 7; level < height - 1; level += 2.32) {
    for (let j = -2; j <= 2; j++) {
      const z = 1.85 * j,
        lit = rand() > 0.27;
      b.box(X(6.64), level + 0.99, z, 0.19, 1.9, 1.42, iron);
      b.box(
        X(6.53),
        level + 1,
        z,
        0.066,
        1.65,
        1.17,
        lit ? (rand() > 0.5 ? 0xffb265 : 0xffe098) : 0x48406e,
        undefined,
        lit ? 1 : 0.28,
      );
      for (const dz of [-0.66, 0, 0.66]) b.box(X(6.46), level + 0.98, z + dz, 0.115, 1.84, 0.076, teak);
      b.box(X(6.425), level + 1.41, z, 0.135, 0.077, 1.44, teak);
      b.box(X(6.43), level + 0.105, z, 0.54, 0.14, 1.68, paint);
      if (lit) b.halo(X(6.36), level + 0.99, z, 1.5, 2.65, 0xff9045, 0.32);
    }
  }
  const awning = i % 2 === 0 ? 0xdb2852 : 0x16979c;
  for (let j = 0; j < 14; j++) {
    const z = (j - 6.5) * 0.66;
    b.box(X(5.96), 3.11, z, 1.68, 0.104, 0.662, j % 2 ? cream : awning, [0, 0, s * 0.32], 0.49);
    b.box(X(5.19), 2.735, z, 0.065, 0.272, 0.659, j % 2 ? cream : awning, undefined, 0.53);
    b.bulb(X(5.25), 2.535, z, 0.105, 0.16, 0.105, 0xffec82, 1.1);
    b.halo(X(5.18), 2.535, z, 0.85, 0.85, 0xff8b20, 0.7);
  }
  // Balcony rail with planted boxes, shutters and compressor unit.
  b.box(X(6.06), 4.2, 0, 1.53, 0.22, 9.3, c);
  for (const y of [4.34, 5.09]) b.box(X(5.356), y, 0, 0.131, 0.105, 9.4, paint);
  for (let z = -4.52; z < 4.65; z += 0.38) b.box(X(5.39), 4.68, z, 0.065, 0.79, 0.068, iron);
  b.box(X(6.07), 5.88, -3.84, 0.72, 0.812, 1.36, 0xdbc1b7);
  b.face('fan', X(5.693), 5.88, -3.74, 0.74, 0.74, angle, 0.46);
  for (let i = 0; i < 6; i++) b.box(X(5.69), 5.6 + 0.105 * i, -4.3, 0.07, 0.038, 0.284, iron);
  for (const z of [-2.8, 2.86]) {
    b.box(X(5.32), 4.45, z, 0.57, 0.41, 1.82, teak);
    flowers(b, X(5.16), 4.64, z, 0.907);
  }
  // Hanging blade signs are real boxes, visible from both directions.
  const code = (i + (s > 0 ? 1 : 0)) % 4,
    light = neon[code];
  const z = s === 1 ? 1.24 : -1.86,
    cy = 5.54 + (i % 3) * 0.43;
  for (const h of [-1.08, 1.08]) b.box(X(5.44), cy + h, z, 2.57, 0.095, 0.1, iron);
  b.box(X(4.65), cy, z, 1.36, 2.74, 0.34, iron);
  b.face('blade' + code, X(4.65), cy, z + 0.181, 1.35, 2.72, 0, 1);
  for (const d of [-1, 1])
    b.box(X(4.65) + d * 0.67, cy, z + 0.167, 0.036, 2.67, 0.046, light, undefined, 1.2);
  b.halo(X(4.65), cy, z + 0.31, 3.07, 4.77, light, 0.43);
  b.halo(X(4.65), cy - 1.4, z + 0.33, 2.21, 1.38, light, 0.42);
  for (const z of [-4.25, 3.72]) lantern(b, X(5.04), 3.464, z, 0.31, i % 3 !== 1);
  if (enabled('market')) {
    if (i % 3 !== 2) stall(b, s, s === 1 ? -1.4 : 2, i);
    else parasol(b, X(5.24), 2.35, -2, awning);
  }
}
function festoon(b, i) {
  const height = 6.85 + (i % 3) * 0.31;
  function at(t) {
    return [t * 6.43, height + 1.37 * t * t, -0.36 * t];
  }
  for (let j = -10; j < 10; j++) {
    const t = j * 0.1;
    b.line(at(t), at(t + 0.1), 0.017, iron);
    const [x, y, z] = at(t);
    if (j % 2 === 0) {
      b.line([x, y, z], [x, y - 0.31, z], 0.014, iron);
      lantern(b, x, y - 0.47, z, 0.247, j % 4 === 0);
    } else {
      b.bulb(x, y - 0.085, z, 0.132, 0.18, 0.132, cream, 1.1);
      b.halo(x, y - 0.08, z, 1.04, 1.04, gold, 0.8);
    }
  }
}
export function market() {
  for (let i = -1; i <= 26; i++) {
    const d = i * 10;
    if (i > 9 && i < 21) continue;
    const close = new Batch(),
      far = new Batch();
    for (const s of [-1, 1]) {
      const key = fronts[((s > 0 ? i * 5 : i) + 60) % fronts.length];
      shop(close, s, i + 6, key, true);
      shop(far, s, i + 6, key, false);
      const x = s * 5.82;
      for (const h of [7.61, 7.78, 8.07]) {
        const p = (t) => [x + 0.19, h - 0.33 * (1 - t * t), 5 * t];
        for (let k = -4; k < 4; k++) close.line(p(k * 0.25), p((k + 1) * 0.25), 0.018, iron);
      }
      // Sidewalk with an inlaid brass edge and alternating painted curbs.
      close.box(s * 5.68, 0.01, 0, 3.54, 0.29, 10.36, 0x864f69);
      for (let j = 0; j < 12; j++) {
        close.box(s * 3.83, 0.025, (j - 5.5) * 0.845, 0.24, 0.22, 0.837, j % 2 ? 0xe5543b : 0xffe6b7);
        close.box(s * 4.71, 0.153, (j - 5.5) * 0.845, 1.45, 0.035, 0.81, j % 2 ? 0xb77865 : 0xcc826a);
      }
    }
    if (i % 2 === 1 && i !== 9 && enabled('lanterns')) festoon(close, i);
    block(close.build(), d, -14, 52);
    block(far.build(), d, 52, 125);
  }
}

// Reusable scenery for the optional full-length course.
export { shop, festoon };
