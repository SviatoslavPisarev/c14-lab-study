import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// Lists every built file except the videos in the service worker, so the app opens offline.
// Videos are saved separately, one chapter at a time, when the learner asks for them.
function offline(): Plugin {
  let out = 'dist';
  return {
    name: 'c14-offline', apply: 'build',
    configResolved(c) { out = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) walk(p); else files.push(path.relative(out, p).split(path.sep).join('/')); } };
      walk(out);
      const shell = files.filter(f => !f.endsWith('.mp4') && f !== 'sw.js').sort();
      const hash = createHash('sha256'); for (const f of shell) hash.update(f).update(fs.readFileSync(path.join(out, f)));
      const sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8');
      fs.writeFileSync(path.join(out, 'sw.js'), sw.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('[/*FILES*/]', JSON.stringify(['./', ...shell.map(f => './' + f)])));
    },
  };
}

// The installed apps get every public file except the videos and the website's own offline files.
const publicForApp = (): Plugin => ({ name: 'c14-app-files', apply: 'build', closeBundle() { fs.cpSync('public', 'dist-app', { recursive: true, filter: f => !/\.mp4$|sw\.js$|\.webmanifest$/.test(f) }); } });

// Relative paths, so the same build works on GitHub Pages, in the installed apps and in any folder of a web server.
// `--mode app` builds the pages for the installed apps. They load videos from the website: SITE_URL, or "homepage" in package.json.
export default defineConfig(({ mode }) => {
  const app = mode === 'app', site = process.env.SITE_URL || JSON.parse(fs.readFileSync('package.json', 'utf8')).homepage;
  return { base: './', define: { __SITE__: JSON.stringify(site) }, plugins: [react(), app ? publicForApp() : offline()], build: { target: 'es2022', assetsInlineLimit: 0, outDir: app ? 'dist-app' : 'dist', copyPublicDir: !app } };
});
