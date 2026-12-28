// Installs the Android app on an emulator, uses it by touch, restarts it, and checks that progress stayed.
// It reads the screen the way a screen reader does. Usage: node tests/installed/android.mjs APP.apk
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const ID = 'io.github.sviatoslavpisarev.c14labstudy', wait = ms => new Promise(r => setTimeout(r, ms)), adb = (...a) => execFileSync('adb', a, { maxBuffer: 1e8 });
let n = 0, bar; const shot = name => writeFileSync(`shots/${String(++n).padStart(2, '0')}-${name}.png`, adb('exec-out', 'screencap', '-p'));
function screen() {
  try { adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); } catch { return []; }
  return [...adb('exec-out', 'cat', '/sdcard/ui.xml').toString().matchAll(/<node [^>]*>/g)].map(m => { const get = k => m[0].match(new RegExp(` ${k}="([^"]*)"`))?.[1].replace(/&amp;/g, '&').replace(/&#10;/g, ' ') ?? '', b = get('bounds').match(/\d+/g)?.map(Number) ?? [0, 0, 0, 0]; return { text: `${get('text')} ${get('content-desc')}`.trim(), box: b, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, clickable: get('clickable') === 'true' }; }).filter(e => e.text && e.box[3] > e.box[1]);
}
// Leaves out what is behind the bar at the bottom, because a tap there would hit the bar.
async function find(re, { scroll = 0, tries = 12 } = {}) {
  for (let i = 0; i < tries + scroll; i++) {
    const seen = screen(), stuck = seen.find(e => /isn't responding|keeps stopping/.test(e.text)); // the emulator's own setup app can hang on a slow machine and cover ours
    if (stuck) { if (/C-14/.test(stuck.text)) throw new Error(stuck.text); const close = seen.find(e => /^Close app$/.test(e.text)); console.log('closed a message:', stuck.text); if (close) adb('shell', 'input', 'tap', String(close.x), String(close.y)); await wait(1500); continue; }
    const all = seen.filter(e => re.test(e.text) && (!bar || (/^(Course|Videos|Tables|Progress)$/.test(e.text) ? e.box[1] >= bar : e.box[3] <= bar))), hit = all.find(e => e.clickable) ?? all[0]; if (hit) return hit; if (i < scroll) adb('shell', 'input', 'swipe', '500', '1500', '500', '700', '300'); await wait(1000);
  }
  shot('not-found'); console.log(screen().map(e => e.text).join('\n')); throw new Error(`not on the screen: ${re}`);
}
const tap = async (re, o) => { const e = await find(re, o); adb('shell', 'input', 'tap', String(Math.round(e.x)), String(Math.round(e.y))); await wait(1500); console.log('tapped', e.text.slice(0, 60)); };
const start = async () => { adb('shell', 'am', 'start', '-W', '-n', `${ID}/.MainActivity`); await find(/of the course done/, { tries: 40 }); };

adb('install', '-r', process.argv[2]); const site = process.env.SITE_URL && spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' }); if (site) adb('reverse', 'tcp:4173', 'tcp:4173');
await start(); shot('home'); bar = (await find(/^Progress$/)).box[1]; console.log('bottom bar at', bar);
await tap(/^(Start|Continue)/); shot('lesson'); await tap(/^Mark as read$/, { scroll: 25 }); await find(/Marked as read/); shot('read');
await tap(/^Progress$/); await find(/\d+%/); await tap(/^Share progress$/, { scroll: 10 }); shot('share-card'); await tap(/^Share$/); await wait(2500); shot('share-menu'); adb('shell', 'input', 'keyevent', 'BACK'); await wait(1500); await tap(/^Close$/);
if (site) { await tap(/^Course$/); await tap(/Lab classes and limits/, { scroll: 10 }); await tap(/^Save \d+ videos/, { scroll: 12 }); await find(/are saved on this device/, { tries: 60 }); shot('videos-saved'); }
await tap(/^Videos$/); await wait(4000); shot('video');
adb('shell', 'am', 'force-stop', ID); await wait(1000); await start(); await tap(/^Progress$/); shot('after-restart');
adb('shell', 'am', 'force-stop', ID); await start(); await tap(/^Continue/); await find(/Marked as read/, { scroll: 25 }); console.log('Progress survived. The Android app passed.'); site?.kill(); process.exit(0);
