// Records the size and a short fingerprint of every video, so the app can show download sizes
// and fetch a video again when it changes. Usage: node tools/media-manifest.mjs
import { createHash } from 'node:crypto';
import fs from 'node:fs';
const root = new URL('../', import.meta.url), course = JSON.parse(fs.readFileSync(new URL('content/course.json', root)));
for (const ch of course.chapters) {
  const out = {}; let total = 0;
  for (const id of ch.lessons) for (const f of ['portrait', 'landscape']) {
    const b = fs.readFileSync(new URL(`public/media/${ch.id}/${id}-${f}.mp4`, root)); total += b.length;
    (out[id] ??= {})[f] = { bytes: b.length, v: createHash('sha256').update(b).digest('hex').slice(0, 8) };
  }
  fs.writeFileSync(new URL(`content/${ch.id}/media.json`, root), JSON.stringify(out, null, 1) + '\n');
  console.log(ch.id, ch.lessons.length * 2, 'videos', (total / 1048576).toFixed(1), 'MB');
}
