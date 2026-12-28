// Runs render.mjs for every video and format, a few at a time.
// node run-all.mjs [--sheet [--draft]] [ids...]
// Without ids it renders every video in the course.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), flags = args.filter(a => a.startsWith('--')), sheet = flags.includes('--sheet'), ids = args.filter(a => !a.startsWith('--'));
const read = f => JSON.parse(fs.readFileSync(path.join(here, '..', 'content', f), 'utf8')), all = read('course.json').chapters.flatMap(c => read(`${c.id}/videos.json`).map(v => v.id));
const jobs = (ids.length ? ids : all).flatMap(i => ['portrait', 'landscape'].map(f => [i, f])), width = Math.max(1, Math.min(sheet ? 8 : 5, Math.floor(os.cpus().length / 3)));
let failed = 0; await Promise.all(Array.from({ length: width }, async () => { for (let j; (j = jobs.shift());) await new Promise(r => spawn(process.execPath, [path.join(here, 'render.mjs'), ...j, ...flags], { stdio: 'inherit' }).on('close', c => { if (c) failed++; r(); })); }));
process.exitCode = failed ? 1 : 0;
