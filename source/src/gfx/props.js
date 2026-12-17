// Small hand-authored dioramas, baked once into a single opaque mesh each.
// Dimensions here are workshop units. Dressing fits the original visual bounds.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { xform, rbox } from '../util.js';

const pi = Math.PI,
  cream = 0xffedbf,
  amber = 0xffb22e,
  coral = 0xf04c32,
  teal = 0x00acac,
  navy = 0x173556,
  brown = 0x71321f,
  oak = 0xca7134,
  straw = 0xffc768,
  leaf = 0x70bd36,
  jade = 0x097b56,
  pink = 0xff5591;
const flat = [pi / 2, 0, 0],
  across = [0, 0, pi / 2];

function sculpt(key) {
  const parts = [];
  const pigment = new T.Color();
  // Bake a cool lower edge, warm crown and reflected bounce into the
  // vertices. Keeping one colour attribute avoids per-part materials.
  const part = (geo, color, x, y, z, rot, scale) => {
    // Preserve shared vertices, including the curved parts. All inputs
    // are new geometries. UVs aren't needed by the vertex paint shader.
    const g = geo.applyMatrix4(xform({ pos: [x, y, z], rot, scale }));
    const { position: p, normal: n } = g.attributes;
    if (!g.index)
      g.setIndex(
        new T.BufferAttribute(
          Uint16Array.from({ length: p.count }, (_, i) => i),
          1,
        ),
      );
    g.deleteAttribute('uv');
    const c = new T.BufferAttribute(new Float32Array(3 * p.count), 3);
    g.setAttribute('color', c);
    pigment.set(color);
    parts.push(g);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    const span = Math.max(0.001, max.y - min.y);
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) - min.y) / span;
      const k =
        (0.59 + 0.42 * t + 0.085 * n.getY(i) + 0.062 * n.getZ(i)) *
        (0.76 + 0.24 * Math.min(1, p.getY(i) * 2.7));
      c.setXYZ(
        i,
        pigment.r * k * (0.98 + 0.11 * t),
        pigment.g * k,
        pigment.b * k * (1.16 - 0.23 * t) + 0.013 * (1 - t),
      );
    }
  };
  const box = (c, x, y, z, w, h, d, r = 0, rot) =>
    part(r ? rbox(w, h, d, r, 1) : new T.BoxGeometry(w, h, d), c, x, y, z, rot);
  const oval = (c, x, y, z, w, h = w, d = w, rot) =>
    part(new T.SphereGeometry(1, w > 0.28 ? 16 : 9, w > 0.28 ? 10 : 6), c, x, y, z, rot, [w, h, d]);
  const tube = (c, x, y, z, r, h, rot, base = r) =>
    part(new T.CylinderGeometry(r, base, h, 14), c, x, y, z, rot);
  const rim = (c, x, y, z, r, thick, rot = flat) =>
    part(new T.TorusGeometry(r, thick, 6, 20), c, x, y, z, rot);
  const sides = [-1, 1];
  const pallet = () => {
    for (const x of sides) box(brown, x * 0.61, 0.1, 0, 0.16, 0.17, 0.88);
    for (let i = 0; i < 7; i++) box(i % 2 ? oak : straw, (i - 3) * 0.261, 0.2, 0, 0.25, 0.09, 0.985, 0.018);
    for (const x of [-0.776, -0.26, 0.26, 0.776]) oval(brown, x, 0.244, 0.41, 0.019, 0.009, 0.019);
  };
  const flower = (x, y, z, c, r) => {
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3;
      oval(c, x + r * 0.52 * Math.cos(a), y, z + r * 0.52 * Math.sin(a), r * 0.55, r * 0.34, r * 0.3, [
        0,
        -a,
        0.48,
      ]);
    }
    oval(amber, x, y + 0.055, z, r * 0.38, r * 0.33, r * 0.38);
  };
  const basket = (x, z, y, r) => {
    tube(oak, x, y + 0.17, z, r, 0.34, null, 0.84 * r);
    for (let j = 0; j < 4; j++)
      rim(j === 2 ? brown : straw, x, y + 0.055 + 0.09 * j, z, r * (0.87 + j * 0.04), 0.024);
    for (let i = 0; i < 10; i++) {
      const a = (i * pi) / 5;
      tube(amber, x + r * 0.94 * Math.cos(a), y + 0.17, z + r * 0.94 * Math.sin(a), 0.018, 0.32);
    }
  };
  const branch = (c, points, r) => {
    const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
    part(new T.TubeGeometry(path, 12, r, 7, false), c, 0, 0, 0);
  };
  switch (key) {
    case 'pineapple':
    case 'orchid': {
      box(brown, 0, 0.19, 0, 1.7, 0.36, 0.81, 0.04);
      for (let i = 0; i < 3; i++)
        for (const s of sides)
          box(i === 1 ? oak : 0xe58c42, 0, 0.09 + i * 0.15, s * 0.43, 1.76, 0.125, 0.06, 0.012);
      for (const s of sides)
        for (const t of sides) {
          box(straw, s * 0.78, 0.24, t * 0.46, 0.11, 0.48, 0.06, 0.018);
          for (const y of [0.1, 0.39]) oval(brown, s * 0.78, y, t * 0.495, 0.025);
        }
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.406;
        if (key === 'pineapple')
          for (const s of sides) {
            oval(0x94be32, x, 0.44, 0.298 * s, 0.193, 0.125, 0.138);
            oval(leaf, x - 0.085, 0.484, 0.35 * s, 0.13, 0.12, 0.091, [0, 0, 0.79]);
          }
        if (key === 'pineapple') {
          oval(i % 2 ? amber : 0xff921b, x, 0.56, 0, 0.216, 0.32, 0.23);
          for (let j = 0; j < 3; j++)
            for (const a of [-0.6, 0, 0.6])
              oval(
                0xd87316,
                x + 0.186 * Math.sin(a),
                0.46 + j * 0.117,
                0.218 * Math.cos(a),
                0.045,
                0.039,
                0.019,
                [0, a, 0.7],
              );
          for (const a of [-0.86, -0.4, 0, 0.4, 0.86])
            oval(
              a === 0 ? jade : leaf,
              x + 0.14 * Math.sin(a),
              0.86 + 0.1 * Math.cos(a),
              0,
              0.061,
              0.21,
              0.065,
              [0, 0, -a],
            );
        } else {
          oval(jade, x, 0.46, 0, 0.29, 0.21, 0.43);
          flower(x, 0.65, -0.14, i % 2 ? cream : pink, 0.245);
          flower(x + 0.045, 0.55, 0.22, i % 2 ? 0xff8241 : 0xff2775, 0.218);
        }
      }
      box(teal, 0, 0.23, 0.473, 0.51, 0.21, 0.035, 0.016);
      oval(amber, 0, 0.23, 0.498, 0.085, 0.077, 0.02);
      break;
    }
    case 'dimSum':
      pallet();
      for (const s of sides) {
        basket(0.435 * s, 0, 0.24, 0.416);
        for (const x of [-0.15, 0.15])
          for (const z of [-0.15, 0.15]) {
            oval(cream, 0.435 * s + x, 0.635, z, 0.171, 0.17, 0.162);
            tube(0xffdb97, 0.435 * s + x, 0.798, z, 0.046, 0.064, null, 0.089);
            for (let j = 0; j < 5; j++)
              oval(
                0xffda93,
                0.435 * s + x + 0.047 * Math.cos(j * 1.257),
                0.768,
                z + 0.047 * Math.sin(j * 1.257),
                0.024,
                0.048,
                0.024,
              );
          }
        rim(coral, 0.435 * s, 0.494, 0, 0.416, 0.031);
      }
      break;
    case 'holiday':
    case 'cooler': {
      const cold = key === 'cooler';
      box(cold ? teal : 0x98452c, 0, 0.406, 0, 1.72, 0.78, 0.92, 0.12);
      box(cold ? cream : oak, 0, 0.77, 0, 1.78, 0.186, 0.96, 0.07);
      box(cold ? 0x117383 : brown, 0, 0.66, 0, 1.74, 0.045, 0.93);
      for (const s of sides) {
        if (!cold) box(brown, 0.57 * s, 0.434, 0, 0.123, 0.87, 0.977, 0.034);
        box(cold ? navy : amber, 0.57 * s, 0.616, 0.49, 0.173, 0.22, 0.058, 0.028);
        box(cream, 0.57 * s, 0.636, 0.53, 0.102, 0.053, 0.03);
        box(cold ? cream : brown, s * 0.88, 0.44, 0, 0.072, 0.128, 0.48, 0.032);
      }
      box(navy, 0, 0.445, 0.488, 0.46, 0.123, 0.083, 0.037);
      for (const s of sides) {
        box(amber, 0.195 * s, 0.445, 0.529, 0.058, 0.129, 0.033, 0.014);
        for (const x of sides) box(cold ? navy : brown, s * 0.779, 0.122, x * 0.41, 0.2, 0.164, 0.164, 0.035);
        if (!cold) {
          box(straw, s * 0.58, 0.88, 0, 0.135, 0.039, 0.174, 0.016);
          for (let i = 0; i < 4; i++) oval(cream, s * 0.57, 0.131 + i * 0.11, 0.492, 0.017);
        }
      }
      if (cold) {
        for (let i = 0; i < 3; i++)
          box(i === 1 ? cream : 0x39d3c2, 0, 0.12 + i * 0.06, 0.46, 1.53, 0.032, 0.026);
        for (const s of sides) oval(amber, s * 0.346, 0.44, 0.453, 0.082, 0.082, 0.018);
      } else {
        box(0x25ccd2, -0.342, 0.247, 0.467, 0.28, 0.17, 0.033, 0.012, [0, 0, 0.21]);
        oval(coral, 0.3, 0.258, 0.47, 0.13, 0.13, 0.02);
        oval(amber, 0.3, 0.258, 0.49, 0.078, 0.078, 0.01);
        for (const s of sides) box(brown, s * 0.22, 0.94, 0, 0.078, 0.17, 0.12);
        box(brown, 0, 1, 0, 0.5, 0.09, 0.125, 0.03);
      }
      break;
    }
    case 'sound':
      box(navy, 0, 0.43, 0, 1.86, 0.85, 0.8, 0.105);
      for (const s of sides) {
        const x = s * 0.53;
        tube(0x101829, x, 0.44, 0.403, 0.35, 0.084, flat);
        rim(pink, x, 0.44, 0.45, 0.312, 0.029, [0, 0, 0]);
        for (let j = 0; j < 8; j++) {
          const a = (j * pi) / 4;
          oval(cream, x + 0.313 * Math.cos(a), 0.44 + 0.313 * Math.sin(a), 0.476, 0.014);
        }
        rim(0x8e5cd2, x, 0.44, 0.455, 0.23, 0.045, [0, 0, 0]);
        oval(teal, x, 0.44, 0.47, 0.136, 0.136, 0.085);
        box(amber, s * 0.83, 0.79, 0.4, 0.166, 0.1, 0.07, 0.027);
      }
      for (let i = 0; i < 5; i++)
        box([jade, leaf, amber, coral, pink][i], 0, 0.25 + 0.087 * i, 0.414, 0.215, 0.044, 0.038);
      box(0x36437a, 0, 0.87, 0, 1.22, 0.058, 0.4, 0.026);
      for (const s of sides) box(amber, s * 0.44, 0.98, -0.045, 0.066, 0.24, 0.084, 0.018);
      box(teal, 0, 1.09, -0.045, 0.946, 0.089, 0.1, 0.028);
      for (let i = 0; i < 4; i++)
        tube([coral, amber, cream, pink][i], i * 0.117 - 0.18, 0.916, 0.107, 0.042, 0.056);
      for (const s of sides) box(amber, s * 0.83, 0.08, 0.4, 0.166, 0.1, 0.07, 0.027);
      break;
    case 'bamboo':
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 3 - j; i++) {
          const y = 0.18 + j * 0.287,
            z = (i - 1 + j * 0.5) * 0.34;
          tube(i % 2 ? 0x8fa332 : 0xabb942, 0, y, z, 0.17, 1.98, across);
          for (const s of sides) {
            tube(straw, s * 0.99, y, z, 0.145, 0.023, across);
            tube(brown, s * 1.005, y, z, 0.096, 0.024, across);
            for (const x of [0.21, 0.83]) tube(0xc9c850, s * x, y, z, 0.179, 0.043, across);
            for (const x of [0.55, 0.62]) tube(0xcc8440, s * x, y, z, 0.181, 0.06, across);
          }
        }
      break;
    case 'roots':
    case 'fungi':
      for (let j = 0; j < 6; j++) {
        const a = j * 0.57;
        tube(
          j % 2 ? 0x904628 : 0x6e3529,
          0,
          0.28 + 0.251 * Math.sin(a),
          0.247 * Math.cos(a),
          0.058,
          0.49 + 1.31 * Math.abs(Math.cos(a)),
          across,
        );
      }
      tube(brown, 0, 0.28, 0, 0.305, 1.86, across, 0.25);
      for (const s of sides) {
        tube(straw, s * 0.936, 0.28, 0, 0.24, 0.025, across);
        tube(oak, s * 0.95, 0.28, 0, 0.132, 0.022, across);
        for (const r of [0.077, 0.19]) rim(0xb95f2e, s * 0.959, 0.28, 0, r, 0.009, [0, pi / 2, 0]);
        for (let i = 0; i < 6; i++) {
          const x = s * (0.39 + i * 0.093),
            z = ((i % 3) - 1) * 0.136;
          oval(i % 3 === 0 ? jade : leaf, x, 0.576 + (i % 2) * 0.052, z, 0.071, 0.039, 0.207, [
            s * 0.49,
            0.53 * i,
            0.27,
          ]);
        }
        for (let j = 0; j < 3; j++) {
          const x = s * (0.49 + j * 0.13);
          oval(cream, x, 0.368, 0.303, 0.051, 0.096, 0.047);
          oval(j === 1 ? amber : coral, x, 0.429, 0.314, 0.087, 0.043, 0.089);
        }
        branch(
          0x99502b,
          [
            [0, 0.22, 0.21],
            [s * 0.35, 0.34, 0.24],
            [s * 0.56, 0.17, 0.336],
            [s * 0.89, 0.09, 0.39],
          ],
          0.094,
        );
        branch(
          0xaa5932,
          [
            [s * 0.29, 0.32, 0],
            [s * 0.47, 0.53, -0.13],
            [s * 0.58, 0.57, -0.48],
          ],
          0.093,
        );
        oval(jade, s * 0.48, 0.5, 0, 0.365, 0.139, 0.265);
        oval(leaf, s * 0.48, 0.565, 0.04, 0.285, 0.098, 0.22);
      }
      if (key === 'roots') {
        branch(
          0x854021,
          [
            [-0.9, 0.15, -0.16],
            [-0.39, 0.79, -0.13],
            [0.19, 0.52, 0.06],
            [0.75, 0.22, 0.17],
          ],
          0.129,
        );
        for (let i = 0; i < 7; i++)
          oval(i % 2 ? jade : leaf, -0.4 + 0.12 * (i - 3), 0.855, -0.13, 0.074, 0.224, 0.075, [
            0,
            0,
            (3 - i) * 0.39,
          ]);
      } else
        for (const [x, h] of [
          [-0.32, 0.79],
          [0.08, 0.945],
          [0.51, 0.7],
        ]) {
          tube(cream, x, 0.582, 0, 0.079, (h - 0.4) * 1.35, null, 0.11);
          oval(cream, x, h - 0.057, 0, 0.24, 0.066, 0.236);
          oval(coral, x, h, 0, 0.249, 0.167, 0.246);
          for (const s of sides) oval(cream, x + s * 0.089, h + 0.084, 0.171, 0.05);
          oval(cream, x + 0.028, h + 0.157, -0.042, 0.051);
        }
      break;
    case 'lotus':
      for (const s of sides) {
        tube(jade, 0.43 * s, 0.1, 0, 0.536, 0.19);
        tube(leaf, 0.43 * s, 0.2, 0, 0.501, 0.048);
        for (let j = 0; j < 11; j++) {
          const a = (j * pi * 2) / 11;
          oval(
            j % 2 ? 0xf03072 : pink,
            0.43 * s + 0.261 * Math.cos(a),
            0.323,
            0.261 * Math.sin(a),
            0.254,
            0.066,
            0.097,
            [0, -a, 0.36],
          );
          oval(
            j % 2 ? 0xff99cd : 0xffbad0,
            0.43 * s + 0.155 * Math.cos(a),
            0.399,
            0.155 * Math.sin(a),
            0.172,
            0.084,
            0.089,
            [0, -a, 0.63],
          );
          oval(cream, 0.43 * s + 0.101 * Math.cos(a), 0.492, 0.101 * Math.sin(a), 0.024, 0.041, 0.024);
        }
        oval(amber, 0.43 * s, 0.49, 0, 0.094, 0.06, 0.094);
      }
      flower(0, 0.32, 0.31, cream, 0.224);
      break;
    case 'lifesaver':
      pallet();
      for (const s of sides) {
        for (const y of [0.35, 0.56]) {
          rim(0xf84826, 0.43 * s, y, 0, 0.317, 0.101);
          for (let i = 0; i < 4; i++)
            part(new T.TorusGeometry(0.317, 0.107, 8, 5, 0.44), cream, 0.43 * s, y, 0, [
              pi / 2,
              0,
              (i * pi) / 2 + 0.28,
            ]);
          rim(cream, 0.43 * s, y, 0, 0.428, 0.018);
        }
        for (const z of sides) box(navy, 0.43 * s, 0.277, 0.42 * z, 0.129, 0.08, 0.122, 0.023);
      }
      break;
    case 'traps':
      pallet();
      for (const s of sides) {
        basket(0.44 * s, 0, 0.24, 0.395);
        tube(brown, 0.44 * s, 0.648, 0, 0.208, 0.196, null, 0.39);
        for (let i = 0; i < 14; i++) {
          const a = (i * pi) / 7;
          branch(
            straw,
            [
              [0.44 * s + 0.388 * Math.cos(a), 0.56, 0.388 * Math.sin(a)],
              [0.44 * s + 0.302 * Math.cos(a), 0.651, 0.302 * Math.sin(a)],
              [0.44 * s + 0.189 * Math.cos(a), 0.748, 0.189 * Math.sin(a)],
            ],
            0.015,
          );
        }
        rim(teal, 0.44 * s, 0.749, 0, 0.2, 0.04);
        tube(0x321c21, 0.44 * s, 0.751, 0, 0.17, 0.02);
      }
      break;
    case 'barrels':
    case 'scuba':
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.578,
          tank = key === 'scuba',
          c = tank ? (i === 1 ? teal : amber) : i === 1 ? coral : 0x3488d7;
        tube(c, x, 0.36, 0, 0.28, 0.68);
        for (const y of [0.142, 0.506]) rim(tank ? cream : navy, x, y, 0, 0.278, 0.011);
        for (const y of [0.095, 0.55]) rim(tank ? navy : cream, x, y, 0, 0.277, 0.034);
        if (tank) {
          oval(c, x, 0.691, 0, 0.278, 0.161, 0.278);
          tube(navy, x, 0.86, 0, 0.084, 0.11);
          tube(0xc1d8de, x, 0.918, 0, 0.062, 0.32, across);
          tube(coral, x + 0.151, 0.918, 0, 0.095, 0.058, across);
          tube(navy, x, 0.336, 0.271, 0.132, 0.034, flat);
          tube(cream, x, 0.336, 0.292, 0.1, 0.02, flat);
          box(coral, x, 0.335, 0.308, 0.19, 0.052, 0.011, 0, [0, 0, 0.67]);
          for (const y of [0.021, 0.68]) rim(navy, x, y, 0, 0.265, 0.027);
          branch(
            navy,
            [
              [x - 0.12, 0.915, 0],
              [x - 0.252, 0.82, 0.12],
              [x - 0.236, 0.503, 0.171],
              [x - 0.121, 0.357, 0.252],
            ],
            0.02,
          );
        } else {
          rim(navy, x, 0.7, 0, 0.261, 0.03);
          tube(cream, x + 0.128, 0.712, 0, 0.055, 0.041);
          box(cream, x, 0.34, 0.27, 0.24, 0.17, 0.025, 0.01);
          box(c, x, 0.34, 0.29, 0.105, 0.106, 0.018, 0, [0, 0, pi / 4]);
        }
      }
      break;
    case 'surf':
      for (let i = 0; i < 3; i++) {
        const y = 0.135 + 0.188 * i,
          c = [coral, amber, teal][i];
        oval(c, 0, y, 0, 1.014, 0.129, 0.388);
        oval(cream, 0, y + 0.041, 0, 0.991, 0.105, 0.055);
        for (const s of sides) {
          oval(navy, 0.51 * s, y, 0, 0.056, 0.128, 0.352);
          oval(amber, 0.51 * s, y + 0.008, 0, 0.018, 0.129, 0.356);
        }
      }
      for (const s of sides) {
        oval(navy, 0, 0.613, s * 0.17, 0.345, 0.024, 0.107);
        for (let j = 0; j < 7; j++)
          box(0x61daca, (j - 3) * 0.067, 0.639, s * 0.174, 0.023, 0.012, 0.105, 0, [0, -0.41 * s, 0]);
        oval(coral, -0.726, 0.597, s * 0.11, 0.125, 0.018, 0.064, [0, s * 0.31, -0.139]);
      }
      for (const s of sides)
        part(new T.ConeGeometry(0.126, 0.229, 5), coral, 0.639, 0.675, s * 0.118, [0, 0, -0.51]);
      break;
    default:
      throw Error('Unknown obstacle skin: ' + key);
  }
  const geometry = mergeGeometries(parts);
  geometry.computeBoundingBox();
  return geometry;
}

export const sets = {
  bkk: ['pineapple', 'holiday', 'dimSum', 'orchid', 'cooler'],
  cnx: ['roots', 'fungi', 'bamboo', 'orchid', 'pineapple'],
  hkt: ['scuba', 'holiday', 'cooler', 'surf', 'pineapple'],
  usm: ['surf', 'lifesaver', 'cooler', 'scuba', 'orchid'],
  kpg: ['dimSum', 'pineapple', 'orchid', 'sound', 'cooler'],
  pty: ['sound', 'holiday', 'cooler', 'scuba', 'surf'],
  bkksea: ['lotus', 'pineapple', 'traps', 'orchid', 'bamboo'],
  cnxsea: ['roots', 'bamboo', 'lotus', 'traps', 'barrels'],
  hktsea: ['lifesaver', 'scuba', 'traps', 'surf', 'barrels'],
  usmsea: ['surf', 'lifesaver', 'cooler', 'scuba', 'barrels'],
  kpgsea: ['barrels', 'surf', 'lifesaver', 'scuba', 'cooler'],
  ptysea: ['scuba', 'barrels', 'lifesaver', 'cooler', 'traps'],
};

const library = new Map();
export function model(key) {
  if (!library.has(key)) library.set(key, sculpt(key));
  return library.get(key);
}
