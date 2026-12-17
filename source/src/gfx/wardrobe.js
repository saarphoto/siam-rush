import { Box3, Mesh, Vector3 } from 'three';
import { M } from '../models.js';
import { model, sets } from './props.js';
import { on } from './options.js';

const slots = new Set(['coconuts', 'durian', 'cones', 'luggage', 'lowbarrier', 'logs']);
const kit = (id) =>
  id === 'cnx'
    ? 'jungleobs'
    : id === 'kpg'
      ? 'marketobs'
      : ['cnxsea', 'bkksea'].includes(id)
        ? 'riverobs'
        : id.endsWith('sea')
          ? 'seaobs'
          : ['usm', 'hkt', 'pty'].includes(id)
            ? 'coastobs'
            : 'streetobs';

// Everything except the render children stays with the original obstacle,
// including the bobbing node, foam, contact shadow and collision metadata.
function measure(o) {
  const parent = o.group.userData.holder || o.group.userData.bob || o.group;
  const parts = parent.children.filter((child) => child.visible && child.renderOrder !== 1);
  const bounds = new Box3();
  for (const child of parts)
    child.traverse((node) => {
      if (!node.isMesh) return;
      const box = new Box3();
      const pos = node.geometry.attributes.position;
      // Measure a model only once per pooled object, in its parent's local space.
      const matrix = node.matrix.clone().identity();
      for (let p = node; p !== parent; p = p.parent) {
        if (p.matrixAutoUpdate) p.updateMatrix();
        matrix.premultiply(p.matrix);
      }
      const v = new Vector3();
      for (let i = 0; i < pos.count; i++)
        box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(matrix));
      bounds.union(box);
    });
  if (bounds.isEmpty()) return null;
  const size = bounds.getSize(new Vector3());
  if (Math.min(size.x, size.y, size.z) <= 0) return null;
  return { parent, parts, size, centre: bounds.getCenter(new Vector3()) };
}

export function wardrobe() {
  // Painterly pigment variation follows object space, including on bobbing craft.
  const paint = M.vc.clone();
  paint.roughness = 0.59;
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 workshop;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n workshop=position;');
    shader.fragmentShader =
      'varying vec3 workshop;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 p=workshop*vec3(42.,71.,49.);
      float brush=sin(p.y+sin(p.x*.6)+p.z*.8)*sin(p.x*.3+p.z);
      float grain=fract(52.982*fract(dot(floor(workshop*148.),vec3(.06711,.00583,.0431))));
      diffuseColor.rgb*=.96+.08*brush+.112*(grain-.5);
    `,
      );
  };
  const pool = new WeakMap();
  let index = 0;
  function restore(o) {
    const rig = pool.get(o);
    if (!rig?.mesh?.visible) return;
    rig.mesh.visible = false;
    for (const child of rig.parts) child.visible = true;
  }
  function dress(o, id = 'bkk') {
    if (!o.low || !slots.has(o.type) || !sets[id] || !on(kit(id))) return;
    const keys = sets[id];
    // Leave every third slot original. Never consume the level RNG.
    const i = index++;
    if (i % 3 === 2) return;
    const key = keys[(i - Math.floor(i / 3)) % keys.length];
    if (!on(key)) return;
    let rig = pool.get(o);
    if (!rig) {
      rig = measure(o);
      if (!rig) return;
      pool.set(o, rig);
    }
    const geo = model(key);
    if (!rig.mesh) {
      rig.mesh = new Mesh(geo, paint);
      rig.mesh.castShadow = true;
      rig.parent.add(rig.mesh);
    }
    const mesh = rig.mesh;
    mesh.geometry = geo;
    mesh.name = key;
    // Orient the long side along the existing slot, without duplicating
    // the vertex buffers for the same model on a second route.
    const turn = rig.size.z > 1.4 * rig.size.x;
    mesh.rotation.y = turn ? Math.PI / 2 : 0;
    mesh.scale.copy(rig.size);
    if (turn) mesh.scale.set(rig.size.z, rig.size.y, rig.size.x);
    mesh.scale.divide(geo.boundingBox.getSize(new Vector3()));
    geo.boundingBox
      .getCenter(mesh.position)
      .multiply(mesh.scale)
      .applyQuaternion(mesh.quaternion)
      .negate()
      .add(rig.centre);
    for (const child of rig.parts) child.visible = false;
    mesh.visible = true;
  }
  return {
    dress,
    restore,
    reset() {
      index = 0;
    },
  };
}
