// Checks every content file. Run: npm run check
// To also look up every number on its cited booklet page, pass a folder with the booklet's text, one file per PDF page
// (p001.txt, p002.txt ...): node tools/check-content.mjs --booklet ../c14-booklet/ocr
// Add --draft to skip videos that are not made yet.
import { existsSync, readFileSync, statSync } from 'node:fs';

const root = new URL('../', import.meta.url), read = p => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const course = read('content/course.json'), problems = [], bad = (where, what) => problems.push(`${where}: ${what}`);
const eras = Object.keys(course.eras), at = process.argv.indexOf('--booklet'), booklet = at > 0 ? process.argv[at + 1] : null, draft = process.argv.includes('--draft'), seen = new Set(), LAST_PAGE = 103;
// The cabinet label has a long dash, and so do the wrong answers beside it.
const text = (where, s) => { if (typeof s !== 'string' || !s.trim()) bad(where, 'has empty text'); else if (/—|TODO|lorem/i.test(s.replace(/(flammable|danger)—/gi, ''))) bad(where, 'has a dash or leftover note'); };
const source = (where, x) => {
  if (!eras.includes(x.era)) bad(where, `does not say which labs it is for (${x.era})`);
  if (!Array.isArray(x.pages) || !x.pages.length || x.pages.some(p => !Number.isInteger(p) || p < 1 || p > LAST_PAGE)) bad(where, 'has no valid booklet page');
};
const pageText = booklet && (p => readFileSync(`${booklet}/p${String(p + course.source.pdfPageOffset).padStart(3, '0')}.txt`, 'utf8').replace(/(\d),(?=\d{3})/g, '$1'));
const lookups = [], numbers = (where, x, ...parts) => { if (booklet) { const hay = x.pages.map(pageText).join(' '); const miss = [...new Set(parts.join(' ').replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(\.\d+)?/g) ?? [])].filter(n => !new RegExp(`(^|[^\\d.])${n.replace('.', '\\.')}(?![\\d]|\\.\\d)`).test(hay)); if (miss.length) lookups.push(`${where} (p. ${x.pages.join(', ')}): ${miss.join(', ')}`); } };

function question(q, lessons, tables) {
  const w = `Question ${q.id}`;
  if (seen.has(q.id)) bad(w, 'uses an id twice'); seen.add(q.id); source(w, q); text(w, q.stem); text(w, q.explanation);
  if (!lessons.includes(q.lesson)) bad(w, `points to a missing lesson ${q.lesson}`);
  if (q.table && !everyTable.includes(q.table)) bad(w, `points to a missing table ${q.table}`);
  if (q.options?.length !== 4) bad(w, `has ${q.options?.length} options instead of 4`);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad(w, 'has no single correct answer');
  q.options?.forEach((o, i) => { text(`${w} option ${'ABCD'[i]}`, o.text); text(`${w} option ${'ABCD'[i]} explanation`, o.why); });
  if (new Set(q.options?.map(o => o.text.toLowerCase().trim())).size !== q.options?.length) bad(w, 'has two options that say the same');
  numbers(w, q, q.explanation, q.options?.[q.answer]?.text);
}

const load = (c, n) => read(`content/${c.id}/${n}.json`), units = [...course.chapters, { id: 'deeper', ...course.deeper }], everyTable = units.flatMap(c => load(c, 'tables').map(t => t.id)), everyLesson = units.flatMap(c => c.lessons);
const bank = [], stems = new Map();
const kinds = [...readFileSync(new URL('src/diagrams.tsx', root), 'utf8').matchAll(/case '(\w+)'/g)].map(m => m[1]);
for (const c of units) {
  const optional = c.id === 'deeper'; // these lessons have no videos, quiz or exam questions
  const f = n => load(c, n), all = f('lessons'), q = f('questions'), tables = f('tables'), videos = optional ? [] : f('videos'), media = optional ? {} : f('media'), ids = all.map(l => l.id), tableIds = tables.map(t => t.id);
  if (String(c.lessons) !== String(ids)) bad(c.id, 'lesson list differs from its lessons file');
  for (const t of tables) {
    const w = `Table ${t.id}`; const pages = t.pages ?? [t.page]; source(w, { ...t, pages });
    t.rows.forEach((r, i) => { if (r.length !== t.columns.length) bad(w, `row ${i + 1} has ${r.length} cells for ${t.columns.length} columns`); if (r.some(v => String(v).trim() === '')) bad(w, `row ${i + 1} has an empty cell`); });
    if (t.groups && t.groups.reduce((s, g) => s + g.span, 0) !== t.columns.length) bad(w, 'group headings do not cover every column');
    if (t.explore && t.columns.slice(1).some(x => !x.full)) bad(w, 'needs a full name for every column');
    if (!t.own) numbers(w, { pages }, ...t.rows.flat());
    else t.rows.forEach((r, i) => { const last = String(r.at(-1)).match(/^\d+(, \d+)*$/); if (last) numbers(`${w} row ${i + 1}`, { pages: last[0].split(', ').map(Number) }, ...r.slice(0, -1)); });
  }
  for (const l of all) {
    const w = `Lesson ${l.id}`; source(w, l); text(w, l.title); text(w, l.tagline);
    l.blocks.forEach((b, i) => {
      const n = `${w} block ${i + 1}`;
      if (b.type === 'h') return text(n, b.text);
      if (b.type === 'table') { if (!everyTable.includes(b.table)) bad(n, `shows a missing table ${b.table}`); return; }
      source(n, b); if (b.type === 'diagram') { text(n, b.title); if (!kinds.includes(b.kind)) bad(n, `uses an unknown diagram ${b.kind}`); (b.data?.items ?? []).forEach(x => { if (x.lesson && !everyLesson.includes(x.lesson)) bad(n, `links to a missing lesson ${x.lesson}`); }); return numbers(n, b, JSON.stringify(b.data ?? '')); }
      const words = b.items ?? [b.text]; words.forEach(x => text(n, x)); numbers(n, b, ...words);
    });
    if (!l.blocks.some(b => b.type === 'diagram' || b.type === 'table')) bad(w, 'has no diagram or table');
    const review = q.review[l.id] ?? []; if (review.length < 3 || review.length > 5) bad(w, `has ${review.length} review questions instead of 3 to 5`);
    review.forEach(x => question({ ...x, lesson: x.lesson ?? l.id }, ids, tableIds));

    if (optional) continue;
    const v = videos.find(x => x.id === l.video); if (!v) { bad(w, 'has no video script'); continue; }
    source(`Video ${v.id}`, v); v.scenes.forEach(s => numbers(`Video ${v.id} scene ${s.id}`, s, ...s.lines.map(n => n.cap)));
    if (!draft || media[v.id]) for (const k of ['portrait', 'landscape']) {
      const m = media[v.id]?.[k], file = new URL(`public/media/${c.id}/${v.id}-${k}.mp4`, root);
      if (!m) bad(`Video ${v.id}`, `is missing from media.json (${k})`); else if (!existsSync(file) || statSync(file).size !== m.bytes) bad(`Video ${v.id}`, `${k} file is missing or changed: run node tools/media-manifest.mjs`);
      if (!existsSync(new URL(`public/media/${c.id}/${v.id}-${k}.jpg`, root))) bad(`Video ${v.id}`, `${k} picture is missing`);
    }
    const timing = new URL(`video/build/voice/${v.id}.json`, root);
    if (existsSync(timing)) { const t = JSON.parse(readFileSync(timing, 'utf8')), flat = s => s.map(x => x.lines.map(n => n.cap ?? n.phrases.map(p => p.cap).join('|')).join('|')).join('|'); if (flat(t.scenes) !== flat(v.scenes)) bad(`Video ${v.id}`, 'narration and script differ: record it again'); if (t.duration < 45 || t.duration > 90) bad(`Video ${v.id}`, `lasts ${t.duration.toFixed(0)} s instead of 45 to 90 s`); }
  }
  if (optional) { console.log(`Optional: ${all.length} lessons, ${Object.values(q.review).flat().length} review questions, ${tables.length} tables.`); continue; }
  if (q.quiz.questions.length < 10 || q.quiz.questions.length > 15) bad(`${c.id} quiz`, `has ${q.quiz.questions.length} questions instead of 10 to 15`);
  q.quiz.questions.forEach(x => question(x, ids, tableIds));
  const exam = f('exam'), draw = course.exam.draw[c.id]; exam.forEach(x => question(x, ids, tableIds)); bank.push(...exam);
  if (!(draw >= 1 && exam.length >= draw * 3)) bad(`${c.id} practice exam`, `has ${exam.length} questions for a draw of ${draw}, instead of at least three times as many`);
  for (const x of [...Object.values(q.review).flat(), ...q.quiz.questions, ...exam]) { const s = x.stem + (x.statements ?? ''); if (stems.has(s)) bad(`Question ${x.id}`, `asks the same as ${stems.get(s)}`); stems.set(s, x.id); }

  // Table D1 is drawn inside a video, so its rows there must match the table.
  const d1 = tables.find(t => t.id === 'D1'), scenes = readFileSync(new URL('video/lib/scenes.mjs', root), 'utf8');
  if (d1) for (const m of scenes.matchAll(/\['([\d,]+)', (\d+), (\d+), (\d+), (\d+), (\d+)\]/g)) { const row = d1.rows.find(r => r[0] === m[1]); if (!row || String(row) !== String(m.slice(1, 7))) bad('Video 4.3', `Table D1 row ${m[1]} differs from the booklet table`); }
  const letters = [0, 1, 2, 3].map(i => [...Object.values(q.review).flat(), ...q.quiz.questions, ...exam].filter(x => x.answer === i).length);
  console.log(`${c.id}: ${all.length} lessons, ${Object.values(q.review).flat().length} review questions, ${q.quiz.questions.length} quiz questions, ${exam.length} exam questions, ${tables.length} tables. Correct answers A to D: ${letters.join(', ')}`);
}
const drawn = Object.values(course.exam.draw).reduce((s, n) => s + n, 0);
if (drawn !== course.exam.questions) bad('Practice exam', `draws ${drawn} questions instead of ${course.exam.questions}`);
if (bank.length < 200) bad('Practice exam', `has ${bank.length} questions instead of at least 200`);
console.log(`Practice exam: ${bank.length} questions, ${bank.filter(x => x.statements).length} with numbered statements. Correct answers A to D: ${[0, 1, 2, 3].map(i => bank.filter(x => x.answer === i).length).join(', ')}`);
if (lookups.length) console.log(`\nNumbers not found as printed on the cited page (check by eye; scanned text has gaps):\n  ${lookups.join('\n  ')}`);
if (problems.length) { console.error(`\n${problems.length} problems:\n  ${problems.join('\n  ')}`); process.exit(1); }
console.log('Content check passed.');
