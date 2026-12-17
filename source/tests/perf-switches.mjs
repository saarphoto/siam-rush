import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installBounds } from '../src/bounds.js';
import { Particles } from '../src/particles.js';

const options = ['bounds', 'shadowbounds', 'particlebuffers', 'marketbuffers', 'trailcache', 'modeldecode'];
for (const search of ['', '?v2=0', '?bounds=1', '?v2=1', ...options.map(k => '?v2=1&' + k + '=0')]) {
  globalThis.location = { search };
  const { enabled } = await import('../src/perf.js' + search);
  for (const key of options) {
    assert.equal(enabled(key), search.startsWith('?v2=1') && !search.includes('&' + key + '=0'));
  }
}

const view = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
const shadow = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
for (const flag of [false, true]) {
  const renderer = { renderBufferDirect() { return true; } };
  installBounds(renderer, view, shadow, flag, !flag);
  const draw = camera => renderer.renderBufferDirect(camera, null, mesh.geometry, mesh.material, mesh);
  mesh.modelViewMatrix.makeTranslation(0, 0, -4);
  assert.ok(draw(view) && draw(shadow));
  mesh.modelViewMatrix.makeTranslation(10, 0, -4);
  assert.equal(!!draw(view), !flag);
  assert.equal(!!draw(shadow), flag);
  mesh.frustumCulled = false;
  assert.ok(draw(view) && draw(shadow));
  mesh.frustumCulled = true;
}

const pool = Object.create(Particles.prototype);
pool.alpha = new Float32Array(700);
pool.geo = new THREE.BufferGeometry();
pool.geo.setAttribute('alpha', new THREE.BufferAttribute(pool.alpha, 1));
pool.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2100), 3));
for (const [slots, start, count] of [[[], 700, 0], [[11, 15], 11, 5], [[699, 0], 0, 700], [[6], 6, 1]]) {
  pool.alpha.fill(0);
  for (const i of slots) pool.alpha[i] = 1;
  pool.prepareDraw();
  assert.deepEqual(pool.geo.drawRange, { start, count });
  for (const a of Object.values(pool.geo.attributes)) {
    assert.deepEqual(a.updateRanges, count ? [{ start: start * a.itemSize, count: count * a.itemSize }] : []);
  }
}
console.log('Switches, pass isolation and particle ranges passed');
