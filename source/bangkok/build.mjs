// From source/: node build.mjs --bangkok. Use only the project's own art.
import { build } from 'esbuild';
import fs from 'node:fs';
const out = 'dist/bangkok/';
const art = out + 'art/';
fs.mkdirSync(art, { recursive: true });
for (const name of [
  'logo_s',
  'st_logo_w',
  'st_logo_n',
  'backdrop',
  'asphalt',
  'fa_padthai',
  'fa_siam',
  'fa_bar',
  'fa_guesthouse',
  'fa_massage',
  'fa_tattoo',
  'gd_grill',
  'gd_fruit',
]) {
  fs.copyFileSync('../assets/' + name + '.webp', art + name + '.webp');
}
fs.copyFileSync('../assets/music.mp3', art + 'music.mp3');
function unpack(name) {
  const data = fs.readFileSync('../assets/' + name + '.js', 'utf8');
  return JSON.parse(
    data
      .slice(data.indexOf('=') + 1)
      .trim()
      .replace(/;$/, ''),
  );
}
const props = unpack('props'),
  objects = unpack('objects');
function model(key, encoded) {
  fs.writeFileSync(art + key + '.glb', Buffer.from(encoded, 'base64'));
}
model('tuk', unpack('tuk_model'));
for (const key of ['walkerA', 'walkerB', 'walkerC', 'palm', 'vendor']) model(key, props[key]);
for (const key of ['coconuts', 'taxi', 'cart', 'scooter', 'luggage']) model(key, objects[key].b64);
await build({
  entryPoints: ['bangkok/main.js'],
  outfile: out + 'ride.js',
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15'],
  legalComments: 'none',
});
fs.copyFileSync('bangkok/index.html', out + 'index.html');
