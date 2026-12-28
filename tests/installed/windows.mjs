// Installs the Windows app, uses it like a learner, restarts it, and checks that nothing was lost.
// Usage: node tests/installed/windows.mjs SETUP.exe (needs a built website in dist/)
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { learn, after } from './steps.mjs';

const { LOCALAPPDATA, SITE_URL } = process.env, dir = path.join(LOCALAPPDATA, 'C-14 Lab Study');
execFileSync(path.resolve(process.argv[2]), ['/S'], { stdio: 'inherit' });
for (let i = 0; i < 60 && !existsSync(path.join(dir, 'uninstall.exe')); i++) await new Promise(r => setTimeout(r, 1000));
const exe = path.join(dir, readdirSync(dir).find(f => f.endsWith('.exe') && f !== 'uninstall.exe')); console.log('installed', exe);
const site = SITE_URL && spawn('npx vite preview --port 4173 --strictPort', { shell: true, stdio: 'ignore' });

// WebView2 accepts Edge's own test connection. This machine-wide setting also counts for an administrator, unlike the
// environment variable for it. Run this test only on a throwaway machine.
execFileSync('reg', ['add', 'HKLM\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments', '/v', path.basename(exe), '/d', '--remote-debugging-port=9222', '/f']);
async function open() {
  const app = spawn(exe, { stdio: 'ignore' });
  for (let i = 0; ; i++) try {
    const b = await chromium.connectOverCDP('http://127.0.0.1:9222'), page = b.contexts()[0].pages()[0]; await page.getByRole('heading', { name: 'C-14 Lab Study' }).waitFor({ timeout: 20000 });
    return { page, async close() { await b.close(); app.kill(); await new Promise(r => setTimeout(r, 3000)); } };
  } catch (e) { if (i > 30) throw e; await new Promise(r => setTimeout(r, 1000)); }
}
let app = await open(); await learn(app.page, !!SITE_URL); await app.close();
app = await open(); await after(app.page, !!SITE_URL); await app.close();
if (site) execFileSync('taskkill', ['/pid', String(site.pid), '/T', '/F'], { stdio: 'ignore' });
console.log('The Windows app passed.'); process.exit(0);
