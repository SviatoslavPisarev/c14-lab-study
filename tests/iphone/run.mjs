// Tries the app on an iPhone simulator with real taps. Needs a Mac with Xcode and XcodeGen, and a finished build in dist/.
// The website, in Safari and from the Home Screen: node tests/iphone/run.mjs
// The native app, built for the simulator with native.conf.json: node tests/iphone/run.mjs PATH.app
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { serve } from './server.mjs';

const here = import.meta.dirname, shots = resolve('shots'), sleep = ms => new Promise(r => setTimeout(r, ms)), sh = (c, ...a) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1e8 });
rmSync('/tmp/finger', { recursive: true, force: true }); mkdirSync('/tmp/finger'); mkdirSync(shots, { recursive: true });
const site = serve(resolve('dist'), 4173); let failed = 0, asked = 0, pictures = 0;

// The simulator ---------------------------------------------------------
const fake = process.env.FAKE_PHONE, native = process.argv[2], ID = 'io.github.sviatoslavpisarev.c14labstudy', ICON = native ? 'C-14 Lab Study' : 'C-14 Study'; let phone, test;
if (!fake) {
  const { devices } = JSON.parse(sh('xcrun', 'simctl', 'list', 'devices', 'available', '-j')), version = k => (k.match(/iOS-(\d+)-(\d+)/) ?? [0, 0, 0]).slice(1).reduce((a, b) => a * 100 + +b, 0);
  const [system, list] = Object.entries(devices).filter(([k, v]) => /iOS/.test(k) && v.some(d => /^iPhone \d+$/.test(d.name))).sort((a, b) => version(b[0]) - version(a[0]))[0];
  phone = list.filter(d => /^iPhone \d+$/.test(d.name)).at(-1); console.log(`phone: ${phone.name}, ${system.split('.').at(-1)}`);
  sh('xcrun', 'simctl', 'boot', phone.udid);
  sh('xcodegen', 'generate', '--spec', `${here}/finger/project.yml`); const args = ['-project', `${here}/finger/Finger.xcodeproj`, '-scheme', 'Finger', '-destination', `id=${phone.udid}`, '-derivedDataPath', '/tmp/finger-build', '-quiet'];
  execFileSync('xcodebuild', ['build-for-testing', ...args], { stdio: 'inherit' }); sh('xcrun', 'simctl', 'bootstatus', phone.udid, '-b');
  test = spawn('xcodebuild', ['test-without-building', ...args], { stdio: 'inherit' });
}
async function finger(what, more = {}, wait = 60000) {
  const n = ++asked, at = `/tmp/finger/${n}`; writeFileSync(`${at}.part`, JSON.stringify({ do: what, ...more })); renameSync(`${at}.part`, `${at}.ask`);
  for (const end = Date.now() + wait; !existsSync(`${at}.done`); await sleep(50)) if (Date.now() > end) throw new Error(`the finger did not answer: ${what}`);
  return JSON.parse(readFileSync(`${at}.done`, 'utf8')).value;
}
const shot = name => finger('shot', { file: `${shots}/${String(++pictures).padStart(2, '0')}-${name}.png` }), tree = async app => console.log((await finger('tree', { app })).split('\n').filter(l => /label:|identifier:/.test(l)).filter(l => !/Focused|LocalizedStringKey/.test(l)).slice(-160).join('\n'));
const SAFARI = 'com.apple.mobilesafari', BOARD = 'com.apple.springboard';

// The page --------------------------------------------------------------
let who = 'browser', top = [0, 0];
const ask = (code, wait) => site.ask(who, code, wait), go = async hash => { await ask(`location.hash = ${JSON.stringify(hash)}`); await sleep(500); };
/** Finds out where the page starts on the screen, with one tap that the page ignores. */
async function settle() { await ask('window.__catch = 1; window.__at = null'); await finger('tap', { at: [200, 420] }); await sleep(400); const at = await ask('window.__catch = 0; return window.__at'); if (!at) throw new Error('the page did not feel the tap'); top = [200 - at[0], 420 - at[1]]; console.log(`page starts at ${top.map(Math.round)} on the screen`); }
/** Taps the first visible thing that matches a selector and holds the text. */
async function tap(selector, text = '') {
  const at = await ask(`const e = [...document.querySelectorAll(${JSON.stringify(selector)})].find(e => e.getClientRects().length && e.textContent.includes(${JSON.stringify(text)})); if (!e) return null; const b = () => e.getBoundingClientRect(); if (b().top < 90 || b().bottom > innerHeight - 110) { if (!e.closest('.feed')) e.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(r => setTimeout(r, 300)); } return [b().left + b().width / 2, b().top + b().height / 2]`);
  if (!at) throw new Error(`nothing to tap: ${selector} ${text}`); await finger('tap', { at: [at[0] + top[0], at[1] + top[1]] }); await sleep(500);
}
async function until(what, code, wait = 8000) { for (const end = Date.now() + wait; Date.now() < end; await sleep(250)) if (await ask(`return !!(${code})`)) return; throw new Error(`did not happen: ${what}`); }
const film = () => ask(`const v = document.querySelector('video'); return v && { video: v.currentSrc.split('/').at(-1).slice(0, 24), saved: v.currentSrc.startsWith('blob:'), at: +v.currentTime.toFixed(1), playing: !v.paused, muted: v.muted, heard: v.webkitAudioDecodedByteCount, tall: v.videoHeight > v.videoWidth, ready: v.readyState, error: v.error && v.error.code + ' ' + v.error.message, lesson: document.querySelector('.feedbar p')?.textContent.slice(0, 4), note: document.querySelector('.overlay, .unmute')?.textContent }`);
async function plays(what, { saved, muted = false } = {}) {
  let v; for (const end = Date.now() + 9000; Date.now() < end; await sleep(300)) { v = await film(); if (v?.playing && v.at > 0.8 && v.muted === muted && (saved === undefined || v.saved === saved)) return console.log(`  ${what}:`, JSON.stringify(v)); }
  throw new Error(`${what}: ${JSON.stringify(v)}`);
}
const next = async () => { const [w, h] = await finger('size'); await finger('swipe', { from: [w / 2, h * 0.7], to: [w / 2, h * 0.25] }); await sleep(900); };
async function step(name, f) { try { await f(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); await shot(`fail-${name.replace(/\W+/g, '-')}`).catch(() => {}); } }

// In Safari -------------------------------------------------------------
if (native) sh('xcrun', 'simctl', 'install', phone.udid, native);
else if (!fake) for (let i = 0; i < 4; i++) try { sh('xcrun', 'simctl', 'openurl', phone.udid, 'http://localhost:4173/'); break; } catch { await sleep(3000); }
await finger('size', {}, 180000);
if (!native) {
await step('Safari opens the app and shows how to install it', async () => { await site.ask('browser', 'return 1', 60000); await until('the reminder', `document.querySelector('.install')?.textContent.includes('Home Screen')`); await sleep(1500); await shot('safari'); });
await step('Safari plays a video with sound after one tap', async () => { await go('#lesson-4-1'); await settle(); await shot('safari-lesson'); await tap('a.poster'); await plays('first video', { saved: false }); await shot('safari-video'); });
await step('Safari keeps the sound after a swipe', async () => { await next(); await plays('second video'); await shot('safari-video-2'); });
await step('Safari adds the app to the Home Screen', async () => {
  await go('#course'); await ask('scrollTo(0, 0)'); await sleep(800);
  if (!await finger('press', { app: SAFARI, names: ['Share', 'ShareButton'], wait: 2 })) { if (!await finger('press', { app: SAFARI, names: ['More', 'MoreMenuButton', 'MoreButton', '•••'], wait: 2 })) throw new Error('no menu button'); await sleep(1000); await shot('safari-menu'); if (!await finger('press', { app: SAFARI, names: ['Share', 'ShareButton', 'Share…'], wait: 3 })) { await tree(SAFARI); throw new Error('no Share button'); } }
  await sleep(2000); await shot('safari-share'); await tree(SAFARI);
  if (!await finger('press', { app: SAFARI, names: ['Add to Home Screen'], wait: 2 })) { await finger('press', { app: SAFARI, names: ['View More', 'More', 'Edit Actions…'], wait: 1 }); await sleep(1000); const [w, h] = await finger('size'); for (let i = 0; i < 3; i++) { await finger('swipe', { from: [w / 2, h * 0.8], to: [w / 2, h * 0.3] }); await sleep(800); if (await finger('press', { app: SAFARI, names: ['Add to Home Screen'], wait: 1 })) break; if (i === 2) { await tree(SAFARI); throw new Error('no Add to Home Screen'); } } }
  await sleep(2000); await shot('safari-add'); if (!await finger('press', { app: SAFARI, names: ['Add'], wait: 4 })) { await tree(SAFARI); throw new Error('no Add button'); } await sleep(2500);
});
}

// From the Home Screen --------------------------------------------------
let opened = false;
const open = async () => { // new icons land on the second page
  await finger('home'); await sleep(1500); const [w, h] = await finger('size'); let found = await finger('press', { app: BOARD, names: [ICON], wait: 1 });
  for (let i = 0; i < 3 && !found; i++) { await finger('swipe', { from: [w * 0.85, h * 0.62], to: [w * 0.15, h * 0.62] }); await sleep(1200); found = await finger('press', { app: BOARD, names: [ICON], wait: 2 }); }
  if (!found) { await tree(BOARD); throw new Error('no icon on the Home Screen'); }
  for (let i = 0; ; i++) try { await site.ask('app', 'return 1', 4000); break; } catch (e) { if (i > 5) throw e; } // the page of a closed app may still be listed
  opened = true; await sleep(1200);
};
/** Closes the app the way a person does: from the app switcher. */
const close = async () => { await finger('home'); await sleep(1000); if (native) { sh('xcrun', 'simctl', 'terminate', phone.udid, ID); return sleep(1500); } const all = [...sh('xcrun', 'simctl', 'spawn', phone.udid, 'launchctl', 'list').matchAll(/UIKitApplication:([^[\s]*)/g)].map(m => m[1]), names = all.find(n => /webapp/i.test(n)); console.log('  running:', all.join(', ')); if (names) sh('xcrun', 'simctl', 'terminate', phone.udid, names); await sleep(1500); };
who = 'app';
await step('the Home Screen opens it full screen', async () => { await open(); await sleep(3000); await shot('app'); const s = await ask(`return { standalone: matchMedia('(display-mode: standalone)').matches, reminder: !!document.querySelector('.install'), size: [innerWidth, innerHeight], screen: [screen.width, screen.height], worker: ${native ? null : '!!(await navigator.serviceWorker.ready).active'}, room: (await navigator.storage?.estimate?.())?.quota, system: navigator.userAgent }`); console.log('  ', JSON.stringify(s)); if (s.reminder) throw new Error('still asks to install'); await settle(); });
if (!opened) { console.log('the rest needs the app, so it was not tried'); await finger('quit').catch(() => {}); process.exit(1); }
const fills = async css => { const [a, b] = await ask(`return [document.querySelector('${css}').getBoundingClientRect().bottom, screen.height]`); if (!fake && Math.abs(a - b) > 1) throw new Error(`${css} ends at ${a}, and the screen at ${b}`); };
await step('a lesson can be read and answered', async () => {
  await go('#lesson-4-1'); await shot('app-lesson'); await tap('.readmark .btn'); 
  for (const q of await ask(`return [...document.querySelectorAll('.question')].map(q => q.dataset.q)`)) await tap(`[data-q="${q}"] .option`); await until('complete', `document.querySelector('.finish')?.textContent.includes('This lesson is complete')`); await shot('app-questions');
});
await step('videos play with sound, and a swipe keeps it', async () => { await go('#ch4'); await go('#lesson-4-2'); await tap('a.poster'); await plays('first'); await shot('app-video'); await fills('.feed'); await next(); await plays('after a swipe'); await tap('section:has(video) .controls .round'); await sleep(300); if ((await film()).playing) throw new Error('pause did not work'); await tap('section:has(video) .controls .round'); await plays('after a pause'); });
await step('holding the right side plays at 2x', async () => {
  const [w, h] = await finger('size'), state = () => ask(`const v = document.querySelector('video'); return [v.playbackRate, v.paused, !!document.querySelector('.fast')].join()`);
  if (fake) return; const hold = finger('hold', { at: [w * 0.85, h * 0.45], for: 4 }); let seen; for (let i = 0; i < 16 && seen !== '2,false,true'; i++) { seen = await state(); await sleep(200); } sh('xcrun', 'simctl', 'io', phone.udid, 'screenshot', `${shots}/${String(++pictures).padStart(2, '0')}-app-fast.png`);
  await hold; await sleep(500); const after = await state(); if (seen !== '2,false,true' || after !== '1,false,false') throw new Error(`while holding: ${seen}, then: ${after}`);
});
await step('turning the phone shows the wide video', async () => { await finger('turn', { to: 'wide' }); await sleep(2500); await shot('app-video-wide'); const v = await film(); if (v.tall) throw new Error(JSON.stringify(v)); await go('#lesson-4-2'); await sleep(800); await shot('app-lesson-wide'); await finger('turn', { to: 'tall' }); await sleep(2000); });
await step('a chapter of videos can be saved', async () => { await go('#ch4'); await tap('.btn', 'Save 6'); await until('saved', `document.body.textContent.includes('are saved on this device')`, 60000); await shot('app-saved'); console.log('  kept by the phone:', await ask('return navigator.storage?.persisted?.()')); });
await step('it works without a connection after a restart', async () => {
  site.offline = true; if (!fake) await close(); await open(); await settle(); await go('#ch4'); await until('progress is still there', `document.querySelector('.num.done')`); await go('#lesson-4-3'); await until('the lesson', `document.querySelector('h1')?.textContent.includes('4.3')`); await shot('offline-lesson');
  await tap('a.poster'); await plays('saved video', { saved: true }); await shot('offline-video'); await next(); await plays('next saved video', { saved: true });
  await finger('turn', { to: 'wide' }); await sleep(2500); await plays('saved video in the other shape', { saved: true }); await finger('turn', { to: 'tall' }); await sleep(1500);
  await go('#lesson-6-1'); await until('another chapter', `document.querySelector('h1')?.textContent.includes('6.1')`); site.offline = false;
});
await step('the share menu gets the picture', async () => { await go('#progress'); await tap('.btn', 'Share progress'); await until('the picture', `document.querySelector('.share img')`); await sleep(600); await shot('app-share-card'); await tap('.share .btn', 'Share'); await sleep(3000); await shot('app-share-menu'); await finger('press', { app: BOARD, names: ['header.closeButton', 'Close', 'Cancel'], wait: 2 }); const [w] = await finger('size'); await finger('tap', { at: [w / 2, 70] }); await sleep(1200); await ask(`document.querySelector('dialog .round')?.click()`); });
await step('the progress file goes to the share menu', async () => { await go('#progress'); await tap('.btn', 'Export file'); await sleep(3000); await shot('app-export-menu'); const [w] = await finger('size'); await finger('press', { app: BOARD, names: ['header.closeButton', 'Close', 'Cancel'], wait: 2 }); await finger('tap', { at: [w / 2, 70] }); await sleep(1200); });
await step('the practice exam keeps its place and its clock', async () => {
  await go('#exam'); await tap('.btn', 'Start the exam'); await until('a question', `document.querySelector('.option')`); await tap('.option'); await shot('app-exam'); const clock = () => ask(`return document.querySelector('.clock')?.textContent`), before = await clock(); await tap('.btn, .link', 'ables'); await sleep(700); await shot('app-exam-tables'); await ask(`document.querySelector('dialog .round')?.click()`);
  if (!fake) await close(); await open(); await go('#exam'); await until('the same exam', `document.body.textContent.includes('1 of 50 answered')`); console.log('  clock', before, 'then', await clock()); await shot('app-exam-after-restart');
});
if (native) await step('a booklet page opens in Safari', async () => { await go('#lesson-4-1'); await tap('.pages a'); await sleep(12000); await shot('app-booklet'); await open(); await until('the lesson', `document.querySelector('h1')?.textContent.includes('4.1')`); });
await step('dark mode', async () => { if (!fake) sh('xcrun', 'simctl', 'ui', phone.udid, 'appearance', 'dark'); await sleep(1500); await go('#course'); await shot('app-dark'); await go('#lesson-9-1'); await shot('app-dark-lesson'); });
await step('no errors in the page', async () => { const wrong = await ask('return window.__wrong'); if (wrong.length) throw new Error(wrong.join(' | ')); });
await finger('quit').catch(() => {}); site.close(); test?.kill(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
