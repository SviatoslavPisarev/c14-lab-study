// Draws the app icons. Usage: node tools/make-icons.mjs, then for the installed apps: npx tauri icon src-tauri/icons/source/icons.json
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { createCanvas } = createRequire(new URL('../video/package.json', import.meta.url))('@napi-rs/canvas');
const dir = new URL('../public/icons/', import.meta.url); fs.mkdirSync(dir, { recursive: true });

function draw(size, { round, pad, clear }) {
  const cv = createCanvas(size, size), c = cv.getContext('2d'), u = size / 100; c.scale(u, u);
  if (!clear) { c.fillStyle = '#0F1F29'; c.beginPath(); c.roundRect(0, 0, 100, 100, round); c.fill(); }
  c.translate(50, 50); c.scale(1 - pad, 1 - pad); c.translate(-50, -50);
  const flask = () => { c.beginPath(); c.moveTo(41, 17); c.lineTo(41, 41); c.lineTo(20, 76); c.quadraticCurveTo(16, 85, 26, 85); c.lineTo(74, 85); c.quadraticCurveTo(84, 85, 80, 76); c.lineTo(59, 41); c.lineTo(59, 17); c.closePath(); };
  c.save(); flask(); c.clip(); // four levels: the limits for Types I to IV
  ['#FFB627', '#F0883E', '#35CFB4', '#A8CDEA'].forEach((k, i) => { c.fillStyle = k; c.fillRect(0, 48 + i * 9.5, 100, 10); }); c.restore();
  c.strokeStyle = '#F6F3EA'; c.lineWidth = 5.5; c.lineJoin = 'round'; c.lineCap = 'round'; flask(); c.stroke();
  c.beginPath(); c.moveTo(35, 17); c.lineTo(65, 17); c.stroke();
  return cv.toBuffer('image/png');
}
for (const [name, size, o] of [['icon-192', 192, { round: 22, pad: 0.06 }], ['icon-512', 512, { round: 22, pad: 0.06 }], ['maskable-512', 512, { round: 0, pad: 0.3 }], ['apple-touch-icon', 180, { round: 0, pad: 0.12 }]]) fs.writeFileSync(new URL(name + '.png', dir), draw(size, o));
const app = new URL('../src-tauri/icons/source/', import.meta.url); fs.mkdirSync(app, { recursive: true });
fs.writeFileSync(new URL('app.png', app), draw(1024, { round: 22, pad: 0.06 }));
fs.writeFileSync(new URL('android-front.png', app), draw(1024, { round: 0, pad: 0.42, clear: true }));
fs.writeFileSync(new URL('icons.json', app), JSON.stringify({ default: 'app.png', bg_color: '#0F1F29', android_bg: 'android-back.png', android_fg: 'android-front.png', android_fg_scale: 100, android_monochrome: 'android-front.png' }, null, 2) + '\n');
const back = createCanvas(1024, 1024), b = back.getContext('2d'); b.fillStyle = '#0F1F29'; b.fillRect(0, 0, 1024, 1024); fs.writeFileSync(new URL('android-back.png', app), back.toBuffer('image/png'));
console.log('icons written');
