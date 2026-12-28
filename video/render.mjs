// Step 2: pictures. Usage:
//   node render.mjs 4.1 portrait            full video to ../public/media/ch4
//   node render.mjs 4.1 portrait --sheet    one contact sheet of sample frames, no video
// Add --draft to a sheet to use estimated timing when a video has no recording yet.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { Stage, clamp, out } from './lib/draw.mjs';
import { scenes } from './lib/scenes.mjs';
import { draw } from './lib/kinds.mjs';
import { estimate } from './lib/timing.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), [id, format, ...flags] = process.argv.slice(2), sheetOnly = flags.includes('--sheet'), FPS = 30, chapter = 'ch' + id.split('.')[0];
const read = (...f) => JSON.parse(fs.readFileSync(path.join(here, ...f), 'utf8')), script = read('..', 'content', chapter, 'videos.json').find(v => v.id === id);
const T = flags.includes('--draft') ? estimate(script) : read('build', 'voice', id + '.json'), S = new Stage(format), phrases = T.scenes.flatMap(s => s.lines.flatMap(l => l.phrases));

function frame(time) {
  const i = T.scenes.findIndex((s, k) => time < s.end || k === T.scenes.length - 1), sc = T.scenes[i], t = time - sc.start, c = S.c;
  S.background(time); const d = script.scenes[i], era = d.era ?? script.era; S.header(era, d.pages, time / T.duration);
  const inn = i === 0 ? 1 : out(clamp(t / 0.22)); c.save(); c.globalAlpha = inn; c.translate(S.portrait ? 0 : (1 - inn) * 70, S.portrait ? (1 - inn) * 70 : 0);
  const L = k => (sc.lines[k]?.start ?? 1e9) - sc.start, P = (k, j) => (sc.lines[k]?.phrases[j]?.start ?? 1e9) - sc.start; if (d.draw) draw(S, t, d.draw, P, era, i === 0); else scenes[id][sc.id](S, t, L, P); c.restore();
  let ph = phrases[0]; for (const p of phrases) if (p.start - 0.06 <= time) ph = p; S.caption(ph.cap.replaceAll('₂', '2'), ph === phrases[0] ? 1 : (time - ph.start + 0.06) / 0.25);
}

if (sheetOnly) {
  // Two frames per scene: the middle and just before the end, when everything is on screen.
  const times = T.scenes.flatMap((s, i) => [i ? (s.start + s.end) / 2 : 0.05, s.end - (i === T.scenes.length - 1 ? 0.3 : 0.12)]), cols = S.portrait ? 7 : 4, k = S.portrait ? 0.27 : 0.25, w = Math.round(S.W * k), h = Math.round(S.H * k), rows = Math.ceil(times.length / cols), sheet = createCanvas(cols * (w + 8), rows * (h + 8)), x = sheet.getContext('2d');
  times.forEach((tm, i) => { frame(tm); x.drawImage(S.canvas, (i % cols) * (w + 8), Math.floor(i / cols) * (h + 8), w, h); });
  fs.mkdirSync(path.join(here, 'build', 'sheets'), { recursive: true }); fs.writeFileSync(path.join(here, 'build', 'sheets', `${id}-${format}.png`), sheet.toBuffer('image/png'));
  for (let q = 0; q < T.duration; q += 0.2) frame(q); // sweep the whole video for text that does not fit
} else {
  const bin = path.join(here, '..', '.tools', 'ffmpeg', 'ffmpeg-9.1-essentials_build', 'bin', 'ffmpeg.exe'), dir = path.join(here, '..', 'public', 'media', chapter); fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, `${id}-${format}.mp4`);
  const ff = spawn(fs.existsSync(bin) ? bin : 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${S.W}x${S.H}`, '-r', String(FPS), '-i', '-', '-i', path.join(here, 'build', 'voice', id + '.wav'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '96k', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-threads', '4', '-pix_fmt', 'yuv420p', '-g', '60', '-movflags', '+faststart', '-shortest', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', code => (code ? no(new Error('ffmpeg ' + code)) : ok()))), n = Math.round(T.duration * FPS);
  for (let i = 0; i < n; i++) { frame(i / FPS); if (!ff.stdin.write(Buffer.from(S.canvas.data()))) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await done; frame(Math.min(T.scenes[0].end - 0.3, 2.4)); fs.writeFileSync(path.join(dir, `${id}-${format}.jpg`), S.canvas.toBuffer('image/jpeg', 78));
  console.log(id, format, T.duration.toFixed(1) + 's', (fs.statSync(file).size / 1048576).toFixed(2) + ' MB');
}
if (S.problems.size) { console.log('TEXT PROBLEMS', id, format); for (const p of S.problems) console.log('  -', p); process.exitCode = 1; } else if (sheetOnly) console.log(id, format, 'text fits everywhere');
