// Generate smaller index buffers for distant traffic at build time. The
// phone reuses existing positions, paint, skinning, UVs and bounding boxes.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import fs from 'node:fs';

export async function trafficIndices(out, names) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(({ json }) => ({
    name: 'geometryOnly',
    beforeRoot() {
      for (const mesh of json.meshes) for (const part of mesh.primitives) delete part.material;
    },
  }));
  const data = [],
    lookup = {};
  await MeshoptSimplifier.ready;
  let size = 0;
  for (const id of names) {
    const file = fs.readFileSync(out + 'art/' + id + '.glb');
    const { scene } = await loader.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
      '',
    );
    const meshes = [];
    scene.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });
    if (meshes.length !== 1 || meshes[0].isSkinnedMesh) continue;
    const {
      index,
      attributes: { position },
    } = meshes[0].geometry;
    if (!index || index.count < 9000 || position.count > 65535) continue;
    const pos = new Float32Array(3 * position.count);
    for (let i = 0; i < position.count; i++) {
      pos[3 * i] = position.getX(i);
      pos[3 * i + 1] = position.getY(i);
      pos[3 * i + 2] = position.getZ(i);
    }
    const [reduced] = MeshoptSimplifier.simplify(
      new Uint16Array(index.array),
      pos,
      3,
      Math.floor((index.count * 0.14) / 3) * 3,
      0.012,
      ['Permissive'],
    );
    if (!reduced.length || reduced.length > index.count * 0.75) continue;
    lookup[id] = [size, reduced.length];
    data.push(Buffer.from(reduced.buffer, reduced.byteOffset, reduced.byteLength));
    size += reduced.length;
  }
  fs.writeFileSync(out + 'art/far.bin', Buffer.concat(data));
  return lookup;
}
