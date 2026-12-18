import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export { on as enabled } from '../src/gfx/options.js';
import { on as enabled } from '../src/gfx/options.js';
export const pi = Math.PI,
  TAU = 2 * pi,
  sin = Math.sin,
  cos = Math.cos;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export const curve = (d) => 5 * sin(0.039 * d) - 2.5 * sin(0.068 * d);
export const slope = (d) => 0.195 * cos(0.039 * d) - 0.17 * cos(0.068 * d);
export const world = new T.Scene(),
  camera = new T.PerspectiveCamera(62, 0.5, 0.14, 500);
export const renderer = new T.WebGLRenderer({
  canvas: document.querySelector('canvas'),
  alpha: false,
  antialias: true,
  powerPreference: 'high-performance',
});
export const clock = { value: 0 },
  quality = { value: 1 },
  distance = { value: 0 };
export const assets = {},
  atlas = {},
  layers = [];
let seed = 71678;
export const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
export const choose = (list) => list[Math.floor(rand() * list.length)];
export const srgb = (n) => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
export const skyTexture = { value: null },
  cityTexture = { value: null };

const units = {};
function get(tag, maker) {
  return units[tag] || (units[tag] = maker());
}
const cube = get('cube', () => new T.BoxGeometry()),
  m = new T.Matrix4(),
  rot = new T.Quaternion(),
  euler = new T.Euler(),
  v = new T.Vector3(),
  n = new T.Vector3(),
  scale = new T.Vector3(),
  nm = new T.Matrix3();
const up = new T.Vector3(0, 1, 0),
  start = new T.Vector3(),
  end = new T.Vector3();
const plane = get('plane', () => new T.PlaneGeometry());
const noRotate = [0, 0, 0];
// One indexed mesh per block, including the facade UVs. Store linear
// dimensions in metres. The centre line bends continuously along -Z.
export class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.c = [];
    this.idx = [];
    this.halos = [];
  }
  add(g, x, y, z, w, h, d, color, r = noRotate, lit = 0, tile) {
    const base = this.p.length / 3,
      [cr, cg, cb] = srgb(color);
    if (r !== rot) rot.setFromEuler(euler.set(...r));
    m.compose(v.set(x, y, z), rot, scale.set(w, h, d));
    nm.getNormalMatrix(m);
    const { position, normal, uv } = g.attributes;
    const rect = tile && atlas[tile];
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m);
      n.fromBufferAttribute(normal, i).applyMatrix3(nm).normalize();
      this.p.push(v.x, v.y, v.z);
      this.n.push(n.x, n.y, n.z);
      const ao = lit >= 1 ? 1 : 0.91 + 0.13 * position.getY(i);
      this.c.push(cr * ao, cg * ao, cb * ao, lit);
      if (rect) this.uv.push(rect.x + uv.getX(i) * rect.w, rect.y + uv.getY(i) * rect.h);
      else this.uv.push(-1, -1);
    }
    for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.array[i]);
  }
  box(x, y, z, w, h, d, c, r, l) {
    this.add(cube, x, y, z, w, h, d, c, r, l);
  }
  bulb(x, y, z, w, h, d, c, l = 0, r) {
    this.add(
      get('orb', () => new T.SphereGeometry(0.5, 8, 6)),
      x,
      y,
      z,
      w,
      h,
      d,
      c,
      r,
      l,
    );
  }
  post(x, y, z, radTop, radBottom, height, c, segments = 8, lit = 0, r) {
    const geo = get(
      [radTop, radBottom, segments].join('/'),
      () => new T.CylinderGeometry(radTop, radBottom, 1, segments),
    );
    this.add(geo, x, y, z, 1, height, 1, c, r, lit);
  }
  line(a, b, radius, c, l = 0, N = 6) {
    start.set(...a);
    end.set(...b);
    const len = end.distanceTo(start);
    rot.setFromUnitVectors(up, end.sub(start).normalize());
    this.add(
      get('bar' + N, () => new T.CylinderGeometry(1, 1, 1, N)),
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      radius,
      len,
      radius,
      c,
      rot,
      l,
    );
  }
  face(key, x, y, z, w, h, angle = 0, lit = 0.78, tilt = 0) {
    this.add(plane, x, y, z, w, h, 1, 0xffffff, [tilt, angle, 0], lit, key);
  }
  halo(x, y, z, w, h, c, strength = 0.5) {
    this.halos.push({ x, y, z, w, h, c, strength });
  }
  build() {
    const group = new T.Group();
    if (this.p.length) {
      const geo = new T.BufferGeometry();
      for (const [k, a, d] of [
        ['position', this.p, 3],
        ['normal', this.n, 3],
        ['uv', this.uv, 2],
        ['pigment', this.c, 4],
      ])
        geo.setAttribute(k, new T.Float32BufferAttribute(a, d));
      geo.setIndex(this.idx);
      group.add(new T.Mesh(geo, building));
    }
    if (this.halos.length && enabled('glow')) group.add(halos(this.halos));
    return group;
  }
}
export function block(mesh, d, min = -18, max = 78, x = 0, turn = true) {
  mesh.position.set(curve(d) + x, 0, -d);
  if (turn) mesh.rotation.y = -Math.atan(slope(d));
  world.add(mesh);
  layers.push({ mesh, d, min, max });
  return mesh;
}
export const air = enabled('fog')
  ? `
 vec3 haze(vec3 rgb,float z) {
 float a=1.-exp(-.007*max(0.,z-8.));
 vec3 farTint=mix(vec3(.76,.385,.54),vec3(1.,.665,.476),smoothstep(50.,190.,z));
 return mix(rgb,farTint,min(.83,a));
 }`
  : `vec3 haze(vec3 rgb,float z){ return rgb; }`;
const building = new T.ShaderMaterial({
  uniforms: { sheet: cityTexture, time: clock },
  vertexShader: `
 attribute vec4 pigment;
 varying vec3 paint;varying vec2 tex;varying float range;
 uniform float time;
 void main(){
   vec3 p=(modelMatrix*vec4(position,1.)).xyz;
   vec3 n=mat3(modelMatrix)*normal;
   float sun=max(dot(n,normalize(vec3(.52,.8,-.6))),0.);
   float rim=pow(max(dot(n,normalize(vec3(-.85,.5,-.4))),0.),2.);
   float warmth=.5+.5*cos(p.z*1.16+p.x*.67);
   vec3 bounce=mix(vec3(.12,.38,.74),vec3(1.,.29,.09),warmth);
   vec3 lighting=vec3(.57,.485,.675)+sun*vec3(.61,.44,.28)+rim*vec3(.15,.15,.29);
   lighting+=.31*bounce*(1.-smoothstep(2.2,6.,p.y));
   float ao=.77+.23*smoothstep(.1,1.3,p.y);
   paint=pigment.rgb*mix(ao*lighting,vec3(1.),pigment.a);
   if(pigment.a>1.)paint=pigment.rgb*(1.+.035*sin(p.z+time*2.7));
   tex=uv;
   vec4 mv=viewMatrix*vec4(p,1.);
   range=-mv.z;
   gl_Position=projectionMatrix*mv;
 }`,
  fragmentShader: `
 uniform sampler2D sheet;
 varying vec3 paint;varying vec2 tex;varying float range;
 ${air}
 void main(){
   vec3 c=paint;
   if(tex.x>0.)c*=texture2D(sheet,tex).rgb;
   gl_FragColor=vec4(haze(c,range),1.);
 }`,
});
const shine = new T.ShaderMaterial({
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
  vertexShader: `
 attribute vec2 extent;attribute vec4 tint;varying vec2 point;varying vec4 shade;
 void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   p.xy+=(uv-.5)*extent;
   p.z+=.13;
   point=uv*2.-1.;shade=tint;
   shade.a*=1.-smoothstep(45.,105.,-p.z);
   gl_Position=projectionMatrix*p;
 }`,
  fragmentShader: `
 varying vec2 point;varying vec4 shade;
 void main(){
   float a=clamp(1.-length(point),0.,1.);
   gl_FragColor=vec4(shade.rgb,shade.a*a*a*a);
 }`,
});
export function halos(pts) {
  const g = new T.BufferGeometry(),
    p = [],
    t = [],
    s = [],
    uv = [],
    idx = [];
  for (const { x, y, z, c, w, h, strength } of pts) {
    const j = p.length / 3;
    idx.push(j, j + 1, j + 2, j, j + 2, j + 3);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let i = 0; i < 4; i++) {
      p.push(x, y, z);
      s.push(w, h);
      t.push(...srgb(c), strength);
    }
  }
  for (const [k, a, d] of [
    ['position', p, 3],
    ['extent', s, 2],
    ['uv', uv, 2],
    ['tint', t, 4],
  ])
    g.setAttribute(k, new T.Float32BufferAttribute(a, d));
  g.setIndex(idx);
  const mesh = new T.Mesh(g, shine);
  mesh.renderOrder = 3;
  return mesh;
}

export async function load() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const names = ['tuk', 'taxi', 'coconuts', 'luggage', 'cart', 'scooter'];
  if (enabled('palms')) names.push('palm');
  if (enabled('crowd')) names.push('vendor', 'walkerA', 'walkerB', 'walkerC');
  const files = [
    'fa_padthai',
    'fa_bar',
    'fa_guesthouse',
    'fa_massage',
    'fa_siam',
    'fa_tattoo',
    'gd_grill',
    'gd_fruit',
    'st_logo_w',
    'st_logo_n',
    'backdrop',
    'asphalt',
  ];
  let count = 0;
  await Promise.all(
    [...names, ...files].map(async (name) => {
      if (names.includes(name)) {
        const model = await loader.loadAsync('art/' + name + '.glb');
        model.scene.traverse((o) => {
          if (o.isMesh && o.material.map) {
            o.material.map.colorSpace = T.NoColorSpace;
            o.material.map.anisotropy = 4;
          }
        });
        assets[name] = model;
      } else {
        const im = new Image();
        im.src = 'art/' + name + '.webp';
        await im.decode();
        assets[name] = im;
      }
      document.querySelector('progress').value = ++count / (names.length + files.length);
    }),
  );
  skyTexture.value = new T.Texture(assets.backdrop);
  skyTexture.value.needsUpdate = true;
}
