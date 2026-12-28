// Only for the test copy of the iPhone app: lets run.mjs ask its pages questions. The app that people install does not have this.
import { readFileSync, writeFileSync } from 'node:fs';
import { link } from './server.mjs';
const page = 'dist-app/index.html'; writeFileSync(page, readFileSync(page, 'utf8').replace('<head>', '<head>' + link('http://localhost:4173', `'app'`)));
