import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = path.join(here, '..', '..', 'node_modules', '@fontsource');
for (const [f, n] of [['barlow/files/barlow-latin-500-normal', 'B5'], ['barlow/files/barlow-latin-700-normal', 'B7'], ['barlow-condensed/files/barlow-condensed-latin-700-normal', 'BC7']])
  for (const e of ['woff2', 'woff']) { const p = path.join(d, f + '.' + e); console.log(n, e, fs.existsSync(p), fs.existsSync(p) && !!GlobalFonts.registerFromPath(p, n + e)); }
const c = createCanvas(1080, 400), x = c.getContext('2d');
x.fillStyle = '#fff'; x.fillRect(0, 0, 1080, 400); x.fillStyle = '#111';
x.font = '90px B7woff2'; x.fillText('B7 woff2 100 ft\u00b2 \u2265 \u2264 \u2192', 20, 100);
x.font = '90px BC7woff2'; x.fillText('BC7 woff2 30 gal / 100 ft\u00b2 \u00d7', 20, 220);
x.font = '60px B5woff'; x.fillText('B5 woff text \u2265 \u00b0F \u00bd', 20, 330);
fs.writeFileSync(path.join(here, 'font.png'), c.toBuffer('image/png'));
const b = createCanvas(1080, 1920), y = b.getContext('2d'); const t = Date.now();
for (let i = 0; i < 50; i++) { y.fillStyle = '#123'; y.fillRect(0, 0, 1080, 1920); b.data(); }
console.log('ms/frame', (Date.now() - t) / 50);
