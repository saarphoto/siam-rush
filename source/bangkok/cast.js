import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Batch, world, assets, enabled, curve, slope, clock, pi, air, rand, block } from './scene.js';
import { makeTukTuk, M } from '../src/models.js';
import { coinFaceTexture, floralTexture } from '../src/textures.js';

const textures = new Map(),
  people = [];
function shade(map, hero) {
  const mat = new T.ShaderMaterial({
    uniforms: { pigment: { value: map }, time: clock },
    side: T.DoubleSide,
    vertexShader: `
  #include <common>
  #include <skinning_pars_vertex>
  varying vec2 tex;varying vec3 N;varying vec3 P;
  void main(){
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    tex=uv;N=normalize(mat3(modelMatrix)*objectNormal);
    P=(modelMatrix*vec4(transformed,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`,
    fragmentShader: `
 uniform sampler2D pigment;uniform float time;
 varying vec2 tex;varying vec3 N;varying vec3 P;
 ${air}
 void main(){
   vec4 albedo=texture2D(pigment,tex);
   if(albedo.a<.4)discard;
   vec3 n=normalize(N),v=normalize(cameraPosition-P);
   vec3 R=reflect(-v,n);
   float facing=abs(dot(n,v));
   vec3 shade=vec3(.76,.68,.858)+vec3(.44,.36,.22)*max(0.,dot(n,normalize(vec3(.3,.92,-.21))));
   vec3 c=albedo.rgb*shade;
   float rim=pow(1.-facing,3.);
   c+=rim*mix(vec3(.17,.32,.55),vec3(1.,.527,.142),.5+.5*n.x)*.68;
   c*=.52+.48*smoothstep(0.,.55,P.y);
   ${
     hero && enabled('chrome')
       ? `
   float pulse=.5+.5*cos(P.z*1.19+n.z*1.3+time*.86);
   vec3 flash=mix(vec3(.093,.54,1.),vec3(1.,.14,.24),pulse);
   float shine=pow(.5+.5*cos(13.*R.x+1.41*P.z),8.);
   c+=.18*flash*(.46+shine)*abs(R.x);
   float edge=1.-smoothstep(.038,.134,abs(R.y-.46));
   c+=vec3(1.,.75,.476)*edge*(.18+.21*rim);
   c+=vec3(.125,.081,.217)*max(0.,R.y);
   c+=flash*.15*rim;
   `
       : ''
   }
   gl_FragColor=vec4(haze(c,distance(cameraPosition,P)),1.);
 }`,
  });
  return mat;
}
const sizes = {
  tuk: 2.86,
  taxi: 3.86,
  scooter: 1.92,
  cart: 1.9,
  coconuts: 1.6,
  luggage: 1.6,
  palm: 8.7,
  vendor: 1.98,
};
export function model(name) {
  const actor = assets[name],
    skin = !!actor.animations.length;
  const body = skin ? clone(actor.scene) : actor.scene.clone(true);
  const root = new T.Group(),
    wrapper = new T.Group();
  if (['tuk', 'taxi', 'scooter'].includes(name)) body.rotation.y = 1.5 * pi;
  // A skinned GLB needs its bone matrices before computing its bounds.
  body.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(body),
    size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3());
  const div =
    name === 'palm' || skin
      ? size.y
      : name === 'luggage' || name === 'coconuts'
        ? size.x
        : Math.max(size.x, size.z);
  const k = (sizes[name] || 1.73) / div;
  body.position.set(-center.x, -box.min.y, -center.z);
  wrapper.add(body);
  wrapper.scale.setScalar(k);
  root.add(wrapper);
  body.traverse((o) => {
    if (!o.isMesh) return;
    const map = o.material.map;
    if (!textures.has(map)) textures.set(map, shade(map, name === 'tuk'));
    o.material = textures.get(map);
    if (skin) {
      o.frustumCulled = false;
      o.layers.set(1);
    }
    // Trees and moving traffic only enter the full resolution mirror.
    else if (name !== 'tuk') o.layers.set(2);
  });
  if (skin) {
    const mixer = new T.AnimationMixer(body);
    const clip = mixer.clipAction(actor.animations[0]);
    clip.play();
    clip.timeScale = 1.04;
    people.push({ root, mixer, t0: rand() * 2 });
  }
  root.userData.size = size.multiplyScalar(k);
  return root;
}
const shadeMesh = new T.Mesh(
  new T.PlaneGeometry(1, 1),
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
 varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
    fragmentShader: `varying vec2 v;void main(){gl_FragColor=vec4(.049,.018,.114,.75*(1.-smoothstep(.15,.5,length(v-.5))));}`,
  }),
);
export function shadow(m, x, z) {
  const s = shadeMesh.clone();
  s.rotation.x = -pi * 0.5;
  s.position.y = 0.026;
  s.scale.set(x, z, 1);
  s.layers.set(1);
  m.add(s);
}
export function tuk() {
  const m = model('tuk'),
    size = m.userData.size;
  world.add(m);
  world.add(new T.HemisphereLight(0xffebec, 0xffac97, 2.12));
  const sunlight = new T.DirectionalLight(0xffd993, 2.4);
  sunlight.position.set(2, 3, -1);
  world.add(sunlight);
  M.shirt = new T.MeshLambertMaterial({ map: floralTexture() });
  M.vc = new T.MeshLambertMaterial({ vertexColors: true });
  const pilot = makeTukTuk({ hero: false }).userData.driver;
  pilot.scale.setScalar(0.77);
  pilot.position.set(0, -0.38, -0.034);
  m.add(pilot);
  const b = new Batch();
  if (enabled('tail')) {
    for (const s of [-1, 1]) {
      const x = size.x * 0.334 * s;
      b.halo(x, 0.743, 1.297, 0.885, 0.84, 0xff1600, 1.05);
      b.halo(x, 0.718, 1.299, 1.48, 0.129, 0xff371a, 0.42);
    }
    b.face('plate', 0, 0.668, 1.219, 0.415, 0.141, 0, 1);
  }
  m.add(b.build());
  return m;
}

export function neighbours() {
  const street = [-4, 7, 18, 33, 46, 62, 74, 88, 214, 225, 235, 246, 254, 261];
  for (const [i, d] of street.entries()) {
    const side = i % 2 === 0 ? 1 : -1;
    const palmScale = 0.78 + rand() * 0.38;
    if (enabled('palms')) {
      const palm = model('palm');
      palm.rotation.y = i * 0.9;
      palm.scale.multiplyScalar(palmScale);
      block(palm, d, -11, 53, side * 5.15, false);
    }
    if (!enabled('crowd')) {
      rand();
      continue;
    }
    const walker = model(['walkerA', 'walkerC', 'walkerB'][i % 3]);
    shadow(walker, 1.11, 0.77);
    const x = -side * 4.043;
    block(walker, d, -10, 40, x, false);
    walker.rotation.y = side > 0 ? 0 : pi;
    walker.position.y = 0.15;
    const person = people[people.length - 1];
    Object.assign(person, { x, d, side });
    if (i % 2 === 1) {
      const vendor = model('vendor');
      block(vendor, d + 3.3, -9, 35, side * 5.2);
      vendor.position.y = 0.15;
      vendor.rotation.y = -side * 1.2;
    }
  }
}
export function walk(t) {
  for (const p of people) {
    const { root, side, d, x, mixer, t0 } = p;
    if (!root.visible) continue;
    if (d !== undefined) {
      const at = d + side * (t * 0.81 - d / 23);
      root.position.set(curve(at) + x, 0.15, -at);
      root.rotation.y = (side > 0 ? pi : 0) - Math.atan(slope(at));
    }
    mixer.setTime(t + t0);
  }
}
export function coin() {
  const face = new T.MeshBasicMaterial({ map: coinFaceTexture(10) });
  const shape = new T.CylinderGeometry(0.323, 0.323, 0.085, 28);
  shape.rotateX(pi * 0.5);
  const { position, uv } = shape.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, position.getX(i) / 0.646 + 0.5, position.getY(i) / 0.646 + 0.5);
  // Re-use one mesh across the whole stream, including the bevel.
  const batch = new T.InstancedMesh(shape, face, 48);
  batch.frustumCulled = false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  world.add(batch);
  return batch;
}
