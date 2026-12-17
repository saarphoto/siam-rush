// Node-only switch tests. Import fresh module instances with synthetic
// device hints so this never touches browser or player state.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { transform } from 'esbuild';

const js = await readFile(new URL('../src/gfx/options.js', import.meta.url), 'utf8');
const { code } = await transform(js, { format: 'cjs' });
function options(search, hints = {}) {
  const context = {
    location: { search },
    navigator: { deviceMemory: 8, hardwareConcurrency: 8, userAgent: 'Android', ...hints },
    screen: { width: 393, height: 852 },
    window: { devicePixelRatio: 3 },
    document: { hidden: false },
    URLSearchParams,
    module: { exports: {} },
  };
  vm.runInNewContext(code, context);
  return context.module.exports;
}
for (const search of ['', '?gfx=0', '?gfx=true', '?v2=1', '?tier=max&newobs=1&fog=1']) {
  const config = options(search);
  assert.equal(config.graphics, false);
  assert.equal(config.on('newobs'), false);
  assert.equal(config.on('fog'), false);
}
const opt = options('?gfx=1&fog=0&riverobs=0&bamboo=0');
assert.equal(opt.on('fog'), false);
assert.equal(opt.on('riverobs'), false);
assert.equal(opt.on('bamboo'), false);
assert.ok(opt.on('newobs') && opt.on('seaobs') && opt.on('water'));
assert.equal(options('?gfx=1&newobs=0').on('newobs'), false);
assert.equal(opt.tier('Adreno 750', false, 1), 'max');
assert.equal(opt.tier('SwiftShader', false, 0), 'lite');
assert.equal(opt.tier('', true, 0), 'lite');
assert.equal(opt.tier('', false, 3), 'lite');
for (const hints of [{ deviceMemory: 4 }, { hardwareConcurrency: 4 }, { connection: { saveData: true } }])
  assert.equal(options('?gfx=1', hints).tier('', false, 0), 'lite');
assert.equal(
  options('?gfx=1', { userAgent: 'iPhone', hardwareConcurrency: 4 }).tier('Apple GPU', false, 0),
  'max',
);
assert.equal(options('?gfx=1&tier=lite').tier('Apple GPU', false, 0), 'lite');
const frame = opt.frameBudget('max');
for (let i = 0; i < 119; i++) assert.equal(frame(0.033, true), 'max');
assert.equal(frame(0.033, false), 'max'); // a pause breaks both windows
for (let i = 0; i < 119; i++) assert.equal(frame(0.033, true), 'max');
assert.equal(frame(0.033, true), 'lite');
for (const query of ['?gfx=1&adaptive=0', '?gfx=1&tier=max']) {
  const steady = options(query).frameBudget('max');
  for (let i = 0; i < 180; i++) assert.equal(steady(0.05, true), 'max');
}
console.log('Graphics gates, device hints and frame budget passed');
