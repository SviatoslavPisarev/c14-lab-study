// Checks the website after it is published: every file is there, and the app works on a phone-size screen, also without a connection.
// Usage: node tests/live.mjs ADDRESS, after npm run build
import { readFileSync, readdirSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';
const site = process.argv[2].replace(/\/?$/, '/'), sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0; const step = async (name, f) => { try { const note = await f(); console.log(`ok   ${name}${note ? `: ${note}` : ''}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`); } };
const must = (yes, what) => { if (!yes) throw new Error(what); };

await step('the newest version is online', async () => {
  const want = readFileSync('dist/index.html', 'utf8'); let got;
  for (let i = 0; i < 20; i++) { got = await (await fetch(`${site}?check=${Date.now()}`)).text(); if (got === want) return site; await sleep(10_000); }
  throw new Error(`the page starts with ${got.slice(0, 80)}`);
});
await step('every video and cover picture is there', async () => {
  const files = readdirSync('content').filter(d => /^ch\d+$/.test(d)).flatMap(ch => Object.entries(JSON.parse(readFileSync(`content/${ch}/media.json`))).flatMap(([id, shapes]) => Object.entries(shapes).map(([shape, m]) => ({ path: `media/${ch}/${id}-${shape}`, ...m }))));
  const wrong = []; let bytes = 0, next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (next < files.length) { const f = files[next++];
    const v = await fetch(`${site}${f.path}.mp4?v=${f.v}`, { method: 'HEAD' }), p = await fetch(`${site}${f.path}.jpg`, { method: 'HEAD' }); bytes += f.bytes;
    if (!v.ok || +v.headers.get('content-length') !== f.bytes || !/^video\/mp4/.test(v.headers.get('content-type')) || !p.ok) wrong.push(`${f.path} ${v.status} ${v.headers.get('content-length')} ${p.status}`); } }));
  must(files.length === 108 && !wrong.length, `${files.length} videos, wrong: ${wrong.join(', ')}`); return `${files.length} videos, ${Math.round(bytes / 1e6)} MB`;
});
await step('a video can start in the middle, which iPhones need', async () => { const r = await fetch(`${site}media/ch4/4.1-portrait.mp4`, { headers: { range: 'bytes=1000-1999' } }); must(r.status === 206 && (await r.arrayBuffer()).byteLength === 1000, `status ${r.status}`); });

for (const [name, engine, options] of [['Safari engine', webkit, devices['iPhone 15']], ['Chrome engine', chromium, devices['Pixel 7']]]) {
  const browser = await engine.launch(), context = await browser.newContext(options), page = await context.newPage(), errors = []; page.setDefaultTimeout(60_000); page.on('pageerror', e => errors.push(e.message));
  const video = () => page.waitForFunction(() => { const v = document.querySelector('video'); return v && v.currentTime > 0.5 && v.currentSrc; }).then(h => h.jsonValue());
  await step(`${name}: the app opens`, async () => { await page.goto(site); await page.getByText('of the course done').first().waitFor(); must(await page.locator('a[href^="#ch"]').count() >= 11, 'chapters are missing'); return page.title(); });
  await step(`${name}: a video plays`, async () => { await page.goto(`${site}#lesson-9-4`); await page.locator('a.poster').click(); return (await video()).split('/').at(-1); });
  await step(`${name}: a chapter of videos can be saved`, async () => { await page.goto(`${site}#ch4`); await page.evaluate(() => navigator.serviceWorker.ready); await page.getByRole('button', { name: /^Save 6 videos/ }).click(); await page.getByText('All 6 videos are saved on this device.').waitFor(); });
  // Playwright's offline switch also stops saved videos in its WebKit. tests/iphone/run.mjs checks those on a real iPhone system.
  await step(`${name}: it works without a connection`, async () => { await page.reload(); await context.setOffline(true); await page.goto(`${site}#lesson-4-3`); if (engine === chromium) await page.reload(); await page.locator('h1', { hasText: '4.3' }).waitFor(); if (engine === webkit) return 'the lesson'; await page.locator('a.poster').click(); const src = await video(); must(src.startsWith('blob:'), src); return 'the lesson and a saved video, after a restart'; });
  await step(`${name}: no errors`, async () => must(!errors.length, errors.join(' | '))); await browser.close();
}
console.log(failed ? `${failed} failed` : 'The website passed.'); process.exit(failed ? 1 : 0);
