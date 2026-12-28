// Step 1: narration. Usage: node voice.mjs [4.1 4.2 ...]
// Without ids it records every video that has no recording yet, or whose script has changed.
// Writes build/voice/<id>.wav and build/voice/<id>.json (start time of every scene, line and phrase).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, RawAudio } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import { phonemize } from 'phonemizer';

const here = path.dirname(fileURLToPath(import.meta.url));
env.cacheDir = path.join(here, '..', '.tools', 'models');
const outDir = path.join(here, 'build', 'voice'); fs.mkdirSync(outDir, { recursive: true });
const content = path.join(here, '..', 'content'), read = f => JSON.parse(fs.readFileSync(f, 'utf8')), videos = read(path.join(content, 'course.json')).chapters.flatMap(c => read(path.join(content, c.id, 'videos.json')));
const want = process.argv.slice(2);
const VOICE = 'af_heart', SPEED = 1.0, RATE = 24000, LINE_GAP = 0.2, SCENE_GAP = 0.38, TAIL = 1.3;

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });

const rms = (a, from, n = 480) => { let s = 0; const end = Math.min(a.length, from + n); for (let i = Math.max(0, from); i < end; i++) s += a[i] * a[i]; return Math.sqrt(s / n); };
function trim(a) {
  let s = 0, e = a.length; while (s < a.length - 480 && rms(a, s) < 0.006) s += 240; while (e > s + 480 && rms(a, e - 480) < 0.006) e -= 240;
  return a.slice(Math.max(0, s - 600), Math.min(a.length, e + 1200));
}
// Estimate each phrase boundary from phoneme counts, then move it to the quietest nearby moment.
async function phraseStarts(phrases, audio) {
  const len = []; for (const p of phrases) len.push((await phonemize(p, 'en-us')).join(' ').length + 2);
  const total = len.reduce((a, b) => a + b, 0), starts = [0]; let acc = 0;
  for (let i = 0; i < phrases.length - 1; i++) {
    acc += len[i]; const guess = audio.length * acc / total, span = RATE * 0.38; let best = guess, low = Infinity;
    for (let k = Math.max(starts[i] + 4800, guess - span); k < Math.min(audio.length - 2400, guess + span); k += 240) {
      const v = rms(audio, Math.floor(k), 1920) + Math.abs(k - guess) / RATE * 0.012; if (v < low) { low = v; best = k + 960; }
    }
    // The next phrase starts where sound returns after the quiet point.
    let s = Math.floor(best); while (s < audio.length - 2400 && rms(audio, s) < 0.012) s += 120; starts.push(s);
  }
  return starts.map(s => s / RATE);
}

// What was said, to notice a changed script.
const spoken = scenes => JSON.stringify(scenes.map(s => s.lines.map(l => l.phrases ? l.phrases.map(p => p.say).join('|') : l.say)));
const current = v => { const f = path.join(outDir, v.id + '.json'); return fs.existsSync(f) && fs.existsSync(path.join(outDir, v.id + '.wav')) && spoken(read(f).scenes) === spoken(v.scenes); };
for (const v of videos.filter(v => (want.length ? want.includes(v.id) : !current(v)))) {
  const parts = []; let t = 0.12; parts.push(new Float32Array(Math.round(t * RATE))); const scenes = [];
  for (const [si, sc] of v.scenes.entries()) {
    const scene = { id: sc.id, pages: sc.pages, start: si ? t - SCENE_GAP * 0.6 : 0, lines: [] };
    for (const [li, ln] of sc.lines.entries()) {
      const say = ln.say.split('|'), cap = ln.cap.split('|'); if (say.length !== cap.length) throw new Error('phrase mismatch: ' + ln.say);
      const r = await tts.generate(say.join(' '), { voice: VOICE, speed: SPEED }), a = trim(r.audio), d = a.length / RATE, st = await phraseStarts(say, a);
      scene.lines.push({ start: t, end: t + d, phrases: cap.map((c, i) => ({ cap: c, say: say[i], start: t + st[i], end: t + (st[i + 1] ?? d) })) });
      parts.push(a); t += d; const gap = li < sc.lines.length - 1 ? LINE_GAP : si < v.scenes.length - 1 ? SCENE_GAP : TAIL; const g = Math.round(gap * RATE); parts.push(new Float32Array(g)); t += g / RATE;
    }
    scenes.push(scene);
  }
  scenes.forEach((s, i) => { s.end = scenes[i + 1]?.start ?? t; });
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  await new RawAudio(all, RATE).save(path.join(outDir, v.id + '.wav'));
  fs.writeFileSync(path.join(outDir, v.id + '.json'), JSON.stringify({ id: v.id, title: v.title, era: v.era, duration: t, scenes }, null, 1));
  console.log(v.id, t.toFixed(1) + 's', 'hook ends', scenes[0].end.toFixed(1), '| scenes', scenes.map(s => s.id + '@' + s.start.toFixed(1)).join(' '));
}
