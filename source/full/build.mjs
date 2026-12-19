// Build a second entrypoint for the review server only. Reuse the HUD markup
// without the production save importer, updater, boot scripts or remote fonts.
import { build } from 'esbuild';
import fs from 'node:fs';
import { trafficIndices } from './lod.mjs';
const out = 'dist/full/';
fs.mkdirSync(out + 'assets', { recursive: true });
fs.cpSync('dist/bangkok/art', out + 'art', {
  recursive: true,
  filter: (path) => !/(music\.mp3|logo_s\.webp)$/.test(path),
});
function data(name) {
  const text = fs.readFileSync('../assets/' + name + '.js', 'utf8');
  return JSON.parse(
    text
      .slice(text.indexOf('=') + 1)
      .trim()
      .replace(/;$/, ''),
  );
}
const props = data('props'),
  objects = data('objects');
const angles = {};
for (const [id, { b64, rotY }] of Object.entries(objects)) {
  fs.writeFileSync(out + 'art/' + id + '.glb', Buffer.from(b64, 'base64'));
  angles[id] = rotY;
}
for (const id of ['ramp', 'police', 'cones']) {
  fs.writeFileSync(out + 'art/' + id + '.glb', Buffer.from(props[id], 'base64'));
}
for (const asset of fs.readdirSync('../assets')) {
  if (
    /^(rider_|card_bkk_street|st_logo_|logo_s\.|icon180|favicon|poster_logo|av_t0|shake_chime|pothole)/.test(
      asset,
    )
  ) {
    fs.copyFileSync('../assets/' + asset, out + 'assets/' + asset);
  }
}
const html = fs
  .readFileSync('template.html', 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/scri[p]t>/gi, '')
  .replace(/<link[^>]+(?:manifest|https?:)[^>]+>/gi, '')
  .replace(/@import[^;]+;/g, '')
  .replace(
    '<head>',
    `<head><script>
const q=new URLSearchParams(location.search);
if(q.get('gfx')!=='1')location.replace('../');
else if(q.get('full')==='0')location.replace('../bangkok/'+location.search);
else document.addEventListener('DOMContentLoaded',()=>{
 const bundle=document.createElement('script');bundle.src='full.js';document.body.appendChild(bundle);
});
</script>`,
  )
  .replace('</head>', '<link rel="stylesheet" href="ride.css"></head>')
  .replace('</body>', '<progress hidden max="1"></progress></body>');
fs.writeFileSync(out + 'index.html', html);
fs.copyFileSync('full/ride.css', out + 'ride.css');
const lod = await trafficIndices(out, [...Object.keys(objects), 'tuk', 'vendor', 'ramp']);
export const define = { TRAFFIC_LOD: JSON.stringify(lod), OBJECT_ANGLES: JSON.stringify(angles) };
await build({
  entryPoints: ['full/main.js'],
  outfile: out + 'full.js',
  target: ['es2020', 'safari15'],
  bundle: true,
  minify: true,
  format: 'iife',
  legalComments: 'none',
  define,
  inject: ['full/session.js'],
});
