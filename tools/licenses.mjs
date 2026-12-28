// Writes public/licenses.txt: the licenses of the code, fonts, icons and voice that come with the app.
// Usage: node tools/licenses.mjs (after npm ci; it also lists the Rust packages if cargo is installed)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const root = new URL('../', import.meta.url), at = p => new URL(p, root), out = [];
out.push('C-14 Lab Study contains the work of others. Thank you.\n', 'NARRATION: Kokoro 82M, voice af_heart, by hexgrad. Apache License 2.0. https://huggingface.co/hexgrad/Kokoro-82M', 'ICONS: Material Design Icons by Pictogrammers. Apache License 2.0. https://pictogrammers.com/library/mdi/ Some icons and all diagrams were drawn for this app.\n');
const web = ['@fontsource/barlow', '@fontsource/barlow-condensed', 'react', 'react-dom', 'scheduler', '@tauri-apps/api', '@tauri-apps/plugin-clipboard-manager', '@tauri-apps/plugin-dialog', '@tauri-apps/plugin-fs', '@tauri-apps/plugin-upload'];
let apache = '';
for (const name of web) {
  const dir = at(`node_modules/${name}/`), p = JSON.parse(fs.readFileSync(new URL('package.json', dir), 'utf8')), files = fs.readdirSync(dir).filter(f => /^licen[sc]e/i.test(f) && !f.endsWith('.spdx'));
  apache ||= files.filter(f => /apache/i.test(f)).map(f => fs.readFileSync(new URL(f, dir), 'utf8'))[0] ?? '';
  const mine = files.find(f => /mit/i.test(f)) ?? files[0]; out.push(`${'-'.repeat(80)}\n${name} ${p.version} (${p.license})\n\n${mine ? fs.readFileSync(new URL(mine, dir), 'utf8').trim() : ''}\n`);
}
out.push(`${'-'.repeat(80)}\nApache License 2.0, for the narration voice, the icons and the packages that name it\n\n${apache.trim()}\n`);
try {
  const meta = JSON.parse(execFileSync('cargo', ['metadata', '--format-version', '1', '--locked', '--manifest-path', at('src-tauri/Cargo.toml').pathname], { maxBuffer: 1e9 }));
  out.push(`${'-'.repeat(80)}\nRust packages in the installed apps. Some are only used on one kind of device.\n`, ...meta.packages.filter(p => p.source).map(p => `${p.name} ${p.version} (${p.license ?? 'see repository'}) ${p.repository ?? ''}`.trim()).sort());
} catch { console.log('cargo was not found, so the Rust packages are not listed'); }
fs.writeFileSync(at('public/licenses.txt'), out.join('\n') + '\n'); console.log('public/licenses.txt', fs.statSync(at('public/licenses.txt')).size, 'bytes');
