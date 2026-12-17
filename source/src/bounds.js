import { Box3, Frustum, Matrix4 } from 'three';

// Three already tests a sphere. For rigid scenery (notably tall, narrow
// facades), also test the local box against the actual pass camera.
// Do not use the player's frustum to decide which shadows are visible.
export function installBounds(renderer, camera, shadowCamera, view, shadows) {
  const draw = renderer.renderBufferDirect;
  const clip = new Matrix4(), frustum = new Frustum(), boxes = new WeakMap();
  renderer.renderBufferDirect = function (cam, scene, geometry, material, object, group) {
    if (((view && cam === camera) || (shadows && cam === shadowCamera)) &&
        object.isMesh && object.frustumCulled && !object.isSkinnedMesh &&
        !object.isInstancedMesh && !object.isBatchedMesh && !geometry.morphAttributes.position &&
        !material.isShaderMaterial && !material.displacementMap && !material.wireframe) {
      const pos = geometry.attributes.position;
      if (pos && !pos.isInterleavedBufferAttribute && pos.itemSize === 3) {
        let entry = boxes.get(pos);
        if (!entry || entry.version !== pos.version) {
          entry = { version: pos.version, box: new Box3().setFromBufferAttribute(pos) };
          // Conservative margin for shader float precision at the edges.
          entry.box.expandByScalar(0.01);
          boxes.set(pos, entry);
        }
        clip.multiplyMatrices(cam.projectionMatrix, object.modelViewMatrix);
        frustum.setFromProjectionMatrix(clip, cam.coordinateSystem, cam.reversedDepth);
        if (!frustum.intersectsBox(entry.box)) return;
      }
    }
    return draw.call(this, cam, scene, geometry, material, object, group);
  };
}
