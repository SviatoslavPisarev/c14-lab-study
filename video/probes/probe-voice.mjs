import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
const here = path.dirname(fileURLToPath(import.meta.url));
env.cacheDir = path.join(here, '..', '..', '.tools', 'models');
const t0 = Date.now();
const [tts, asr] = await Promise.all([
  KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' }),
  pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en_timestamped', { dtype: 'fp32' }),
]);
console.log('loaded ms', Date.now() - t0);
const t1 = Date.now();
const a = await tts.generate('Half a pound. That is all the pyrophoric material a one-hour lab may hold.', { voice: 'af_heart', speed: 1.05 });
console.log('gen ms', Date.now() - t1, 'secs', a.audio.length / a.sampling_rate, a.sampling_rate);
await a.save(path.join(here, 'test.wav'));
const n = Math.floor(a.audio.length * 16000 / a.sampling_rate), r = new Float32Array(n);
for (let i = 0; i < n; i++) { const x = i * a.sampling_rate / 16000, j = Math.floor(x), f = x - j; r[i] = a.audio[j] * (1 - f) + (a.audio[j + 1] ?? 0) * f; }
const o = await asr(r, { return_timestamps: 'word' });
console.log(o.text); console.log(o.chunks.map(c => c.text + '@' + c.timestamp[0]).join(' '));
