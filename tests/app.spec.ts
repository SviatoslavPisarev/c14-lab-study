import { preview } from 'vite';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const course = JSON.parse(readFileSync(new URL('../content/course.json', import.meta.url), 'utf8'));
const load = (f: string) => JSON.parse(readFileSync(new URL(`../content/ch4/${f}.json`, import.meta.url), 'utf8'));
const bank = load('questions'), all = [...Object.values(bank.review).flat(), ...bank.quiz.questions] as any[], byId = (id: string) => all.find(q => q.id === id);
const question = (p: Page, id: string) => p.locator(`[data-q="${id}"]`);
const pick = (p: Page, id: string, n: number) => question(p, id).locator('.option').nth(n).click();

async function takeQuiz(p: Page, wrong: number) {
  const n = bank.quiz.questions.length, missed: string[] = [];
  for (let i = 0; i < n; i++) {
    const id = (await p.locator('.question').getAttribute('data-q'))!, q = byId(id), miss = i < wrong;
    if (miss) missed.push(id);
    await pick(p, id, miss ? (q.answer + 1) % 4 : q.answer);
    await expect(question(p, id).locator('.why')).toHaveCount(0); // nothing is given away during the quiz
    await p.getByRole('button', { name: i < n - 1 ? 'Next' : 'Finish', exact: true }).click();
  }
  return missed;
}
async function finishLesson(p: Page, id: string) {
  await p.goto(`/#lesson-${id.replace('.', '-')}`);
  await p.getByRole('button', { name: 'Mark as read' }).click();
  for (const q of bank.review[id]) await pick(p, q.id, q.answer);
  await expect(p.getByText('This lesson is complete.')).toBeVisible();
}

test.beforeEach(async ({ page }) => { page.on('pageerror', e => { throw e; }); });

test('a lesson: feedback on every option, booklet page, completion', async ({ page }) => {
  await page.goto('/#lesson-4-1');
  const [first, ...rest] = bank.review['4.1'], wrong = (first.answer + 1) % 4;
  await pick(page, first.id, wrong);
  const box = question(page, first.id);
  await expect(box.locator('.why')).toHaveCount(4);
  for (const o of first.options) await expect(box.getByText(o.why)).toBeVisible();
  await expect(box.locator('.option.right')).toContainText(first.options[first.answer].text);
  await expect(box.locator('.option.wrong')).toContainText(first.options[wrong].text);
  await expect(box.getByRole('link', { name: `Open booklet page ${first.pages[0]}` })).toHaveAttribute('href', new RegExp(`#page=${first.pages[0] + 5}$`));
  for (const q of rest) await pick(page, q.id, q.answer);
  await expect(page.getByText('Questions done. Read the lesson')).toBeVisible(); // questions alone do not complete it
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await expect(page.getByText('This lesson is complete.')).toBeVisible();
  await page.goto('/#ch4'); await expect(page.locator('.num.done')).toHaveCount(1);
});

test('quiz: 8 of 12 fails, 9 of 12 passes, missed questions come back', async ({ page }) => {
  await page.goto('/#quiz-ch4'); await page.getByRole('button', { name: 'Start the quiz' }).click();
  const missed = await takeQuiz(page, 4);
  await expect(page.locator('.score')).toContainText('Not passed yet'); await expect(page.locator('.score h1')).toHaveText('8 of 12');
  await expect(page.locator('.question')).toHaveCount(4); await expect(page.locator('.question .why')).toHaveCount(16);
  await page.getByRole('button', { name: 'Take it again' }).click(); await takeQuiz(page, 3);
  await expect(page.locator('.score')).toContainText('Passed'); await expect(page.locator('.score h1')).toHaveText('9 of 12');
  await page.goto('/#ch4'); await expect(page.locator('.overall b')).toHaveText('100%');
  await page.goto('/#course'); await expect(page.locator('.hero .overall b')).toHaveText('8%'); // one of 12 parts of the course
  const card = page.locator('.card.missed'), count = parseInt((await card.locator('h3').textContent())!); expect(count).toBeGreaterThanOrEqual(missed.length);
  await card.click(); const id = (await page.locator('.question').getAttribute('data-q'))!; await pick(page, id, byId(id).answer);
  await page.goto('/#course'); await expect(card.locator('h3')).toContainText(String(count - 1));
});

test('quiz: flag, leave, reload and blank answers', async ({ page }) => {
  await page.goto('/#quiz-ch4'); await page.getByRole('button', { name: 'Start the quiz' }).click();
  const id = (await page.locator('.question').getAttribute('data-q'))!; await pick(page, id, 2); await page.getByRole('button', { name: 'Flag', exact: true }).click();
  await page.goto('/#course'); await page.reload(); await page.getByRole('link', { name: /Continue the quiz/ }).click();
  await expect(page.getByText('1 of 12 answered')).toBeVisible(); await page.getByRole('button', { name: 'Question 1, answered, flagged' }).click();
  await expect(question(page, id).locator('.option').nth(2)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Tables' }).click(); await expect(page.getByRole('dialog')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Question 12' }).click(); await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByText('11 questions have no answer')).toBeVisible(); await page.getByRole('button', { name: 'Finish anyway' }).click();
  await expect(page.locator('.score')).toContainText('Not passed yet');
});

// The practice exam. The clock is the browser's own, moved forward by the test.
const examBank = course.chapters.flatMap((c: any) => JSON.parse(readFileSync(new URL(`../content/${c.id}/exam.json`, import.meta.url), 'utf8')).map((q: any) => ({ ...q, ch: c.id }))) as any[];
async function takeExam(p: Page, wrong: number) {
  await p.getByRole('button', { name: 'Start the exam' }).click();
  const seen: string[] = [];
  for (let i = 0; i < 50; i++) {
    const id = (await p.locator('.question').getAttribute('data-q'))!, q = examBank.find(x => x.id === id); seen.push(id);
    await pick(p, id, i < wrong ? (q.answer + 1) % 4 : q.answer);
    await expect(question(p, id).locator('.why, .era, .pages')).toHaveCount(0); // no feedback and no hints
    await p.getByRole('button', { name: i < 49 ? 'Next' : 'Finish', exact: true }).click();
  }
  await expect(p.getByText('Every question has an answer.')).toBeVisible(); await p.getByRole('dialog').getByRole('button', { name: 'Finish the exam' }).click();
  return seen;
}

test('practice exam: 34 of 50 fails, 35 passes, and the two draws differ', async ({ page }) => {
  await page.goto('/#exam'); const first = await takeExam(page, 16);
  expect(new Set(first).size).toBe(50); for (const [ch, n] of Object.entries(course.exam.draw)) expect(first.filter(id => examBank.find(q => q.id === id).ch === ch).length, ch).toBe(n);
  await expect(page.locator('.score')).toContainText('Not passed yet'); await expect(page.locator('.score h1')).toHaveText('34 of 50'); await expect(page.locator('.score')).toContainText('68%. You need 35 to pass.');
  await expect(page.locator('.bylesson li')).toHaveCount(11); await expect(page.locator('.question')).toHaveCount(16); await expect(page.locator('.question .why')).toHaveCount(64); await expect(page.locator('.question .more')).toHaveCount(16);
  await page.goto('/#course'); await expect(page.locator('.hero .overall b')).toHaveText('0%'); await expect(page.locator('.card.missed h3')).toHaveText('16 missed questions');
  await page.goto('/#exam'); await page.getByRole('button', { name: 'Take another one' }).click(); const second = await takeExam(page, 15);
  await expect(page.locator('.score')).toContainText('Passed'); await expect(page.locator('.score h1')).toHaveText('35 of 50');
  expect(second.filter(id => first.includes(id))).toEqual([]);
  await page.goto('/#course'); await expect(page.locator('.hero .overall b')).toHaveText('8%'); await expect(page.getByText('Best score 70%')).toBeVisible();
  await page.getByRole('button', { name: 'Share progress' }).click(); await expect(page.locator('.share')).toContainText('best practice exam 70%');
});

test('practice exam: the clock, a restart, flags, tables, quitting and running out of time', async ({ page }) => {
  await page.clock.install(); await page.goto('/#exam'); await page.getByRole('button', { name: 'Start the exam' }).click(); await expect(page.getByRole('timer')).toHaveText(/^7[56]:\d\d$/);
  const id = (await page.locator('.question').getAttribute('data-q'))!, q = examBank.find(x => x.id === id); await pick(page, id, q.answer); await page.getByRole('button', { name: 'Flag', exact: true }).click();
  await page.goto('/#course'); await page.clock.fastForward('30:00'); await page.reload(); await page.getByRole('link', { name: /Continue the exam/ }).click();
  await expect(page.getByRole('timer')).toHaveText(/^4[56]:\d\d$/); await expect(page.getByText('1 of 50 answered')).toBeVisible();
  await page.getByRole('button', { name: 'Tables' }).click(); await page.getByRole('dialog').getByLabel('Table').selectOption('E2'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Tables' }).click(); await expect(page.getByRole('dialog').locator('#table-E2')).toBeVisible(); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Hand it in early' }).click(); await expect(page.getByText('49 questions have no answer. A blank counts as wrong. You flagged 1 to look at again.')).toBeVisible();
  await page.getByRole('button', { name: 'Go to the first flag' }).click(); await expect(question(page, id).locator('.option').nth(q.answer)).toHaveAttribute('aria-pressed', 'true');
  await page.clock.fastForward('37:00'); await expect(page.locator('.clock.low')).toBeVisible();
  await page.clock.fastForward('10:00'); await expect(page.locator('.score h1')).toHaveText('1 of 50'); await expect(page.locator('.score')).toContainText('Time ran out after 76 minutes.');
  await page.getByRole('button', { name: 'Take another one' }).click(); await page.getByRole('button', { name: 'Start the exam' }).click(); await page.getByRole('button', { name: 'Quit without a score' }).click(); await page.getByRole('button', { name: 'Quit', exact: true }).click();
  await expect(page.locator('.score h1')).toHaveText('1 of 50'); // the last finished one
  await page.getByRole('button', { name: 'Take another one' }).click(); await page.getByRole('button', { name: 'Start the exam' }).click(); await page.goto('/#course'); await page.clock.fastForward('02:00:00'); await page.reload(); await page.goto('/#exam');
  await expect(page.locator('.score h1')).toHaveText('0 of 50'); // time ran out while the app was closed
});

test('tables: tapping a number names its row and column', async ({ page }) => {
  await page.goto('/#tables'); await page.getByLabel('Table').selectOption('D1');
  await page.getByRole('button', { name: /^Include.*2-hour.*, 8,000 sq ft: 160/ }).click();
  await expect(page.locator('.readout')).toContainText('160'); await expect(page.locator('.readout')).toContainText('8,000');
});

test('video: right shape, plays, moves on, counts as watched', async ({ page }, info) => {
  const phone = info.project.name !== 'computer', shape = phone ? 'portrait' : 'landscape';
  await page.goto('/#watch-4-1'); const v = page.locator('video').first();
  await expect(v).toHaveAttribute('src', new RegExp(`4\\.1-${shape}\\.mp4`));
  await expect.poll(() => v.evaluate((e: HTMLVideoElement) => e.currentTime)).toBeGreaterThan(0.5);
  expect(await v.evaluate((e: HTMLVideoElement) => e.videoHeight > e.videoWidth)).toBe(phone);
  await v.evaluate((e: HTMLVideoElement) => { e.currentTime = e.duration - 1; }); await expect(page.getByRole('button', { name: 'Next video' }).last()).toBeVisible();
  await page.locator('.after .btn.quiet').click(); await expect(page.locator('.feedbar p')).toContainText('4.2');
  await expect(page.locator('.slides section').nth(1).locator('video')).toHaveAttribute('src', new RegExp(`4\\.2-${shape}\\.mp4`)); await expect(page.locator('video')).toHaveCount(1); // the same element, so an iPhone keeps the sound on
  await expect.poll(() => v.evaluate((e: HTMLVideoElement) => e.currentTime)).toBeGreaterThan(0.5); expect(await v.evaluate((e: HTMLVideoElement) => e.muted)).toBe(false);
  await page.goto('/#ch4'); await expect(page.getByText('Watched', { exact: true })).toHaveCount(1);
});

test('video: swiping shows the next one, turning the phone swaps the version', async ({ page }, info) => {
  test.skip(info.project.name === 'computer'); await page.goto('/#watch-4-2');
  await page.locator('.slides').evaluate(e => e.scrollBy({ top: innerHeight })); await expect(page.locator('.feedbar p')).toContainText('4.3');
  await page.setViewportSize({ width: 844, height: 390 }); await expect(page.locator('.feedbar p')).toContainText('4.3');
  const v = page.locator('.slides section').nth(2).locator('video'), paused = () => v.evaluate((e: HTMLVideoElement) => e.paused); await expect(v).toHaveAttribute('src', /4\.3-landscape\.mp4/); await expect.poll(paused).toBe(false);
  await page.locator('section:has(video) .controls .round').first().click(); await page.setViewportSize({ width: 390, height: 844 }); await expect(v).toHaveAttribute('src', /4\.3-portrait\.mp4/); await page.waitForTimeout(500); expect(await paused()).toBe(true); // a paused video stays paused
});

test('video: holding the right side plays at 2x, and letting go plays on', async ({ page }) => {
  await page.goto('/#watch-4-2'); const v = page.locator('video'), state = () => v.evaluate((e: HTMLVideoElement) => [e.playbackRate, e.paused]);
  await expect.poll(() => v.evaluate((e: HTMLVideoElement) => e.currentTime)).toBeGreaterThan(0.3); const b = (await v.boundingBox())!, y = b.y + b.height / 2, right = b.x + b.width * 0.8, left = b.x + b.width * 0.2;
  await page.mouse.move(right, y); await page.mouse.down(); await expect(page.getByText('2x speed')).toBeVisible(); expect(await state()).toEqual([2, false]);
  await page.mouse.up(); await expect(page.getByText('2x speed')).toHaveCount(0); await page.waitForTimeout(300); expect(await state()).toEqual([1, false]);
  await page.mouse.move(left, y); await page.mouse.down(); await page.waitForTimeout(600); expect(await state()).toEqual([1, false]); await page.mouse.up(); // the left side does nothing, and then counts as a tap
  await expect.poll(state).toEqual([1, true]); await page.mouse.click(right, y); await expect.poll(state).toEqual([1, false]); await page.mouse.click(right, y); await expect.poll(state).toEqual([1, true]);
});

test('progress: survives a restart, exports, imports, resets', async ({ page, context, browser }) => {
  await finishLesson(page, '4.6'); await page.close();
  const again = await context.newPage(); await again.goto('/#ch4'); await expect(again.locator('.num.done')).toHaveCount(1);
  await again.goto('/#progress'); const [file] = await Promise.all([again.waitForEvent('download'), again.getByRole('button', { name: 'Export file' }).click()]);
  const path = await file.path(); expect(file.suggestedFilename()).toMatch(/^c14-progress-\d{4}-\d\d-\d\d\.json$/);
  const other = await (await browser.newContext({ baseURL: 'http://localhost:4173' })).newPage(); await other.goto('/#progress');
  await other.locator('#import-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await expect(other.getByText('Nothing was changed')).toBeVisible();
  await other.locator('#import-file').setInputFiles(path); await expect(other.getByText('Progress added')).toBeVisible();
  await other.goto('/#ch4'); await expect(other.locator('.num.done')).toHaveCount(1);
  await other.goto('/#progress'); await other.getByRole('button', { name: 'Erase progress on this device' }).click(); await other.getByRole('button', { name: 'Erase', exact: true }).click();
  await other.goto('/#ch4'); await expect(other.locator('.num.done')).toHaveCount(0);
});

test('about: credits and licenses open', async ({ page }) => {
  await page.goto('/#progress'); await page.getByText('Licenses', { exact: true }).click(); await expect(page.locator('.licenses')).toContainText('react-dom'); await expect(page.locator('.licenses')).toContainText('SIL OPEN FONT LICENSE');
});

test('share: picture, text and saving without a share menu', async ({ page, context, browserName }) => {
  const chromium = browserName === 'chromium'; if (chromium) await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.goto('/#course'); await page.getByRole('button', { name: 'Share progress' }).click();
  const img = page.locator('.share img'); await expect(img).toBeVisible(); expect(await img.evaluate((e: HTMLImageElement) => e.decode().then(() => e.naturalWidth))).toBe(1080);
  await page.getByRole('button', { name: 'Copy text' }).click(); await expect(page.getByText('Text copied.')).toBeVisible();
  if (chromium) expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/0% of the course done, 0 of 11 chapters passed.*not affiliated with FDNY/);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save picture' }).click()]); expect(file.suggestedFilename()).toBe('c14-progress.png');
});

test('offline: the app opens, and saved videos play', async ({ page, context, browserName }) => {
  // Playwright's offline switch also stops saved videos in WebKit, so that engine gets a server of its own, which is shut down.
  const server = browserName === 'webkit' ? await preview({ preview: { port: 4180, strictPort: true } }) : null, at = server ? 'http://localhost:4180' : '';
  const disconnect = async () => { if (server) await server.close(); else await context.setOffline(true); };
  await page.goto(`${at}/#ch4`); await page.evaluate(() => navigator.serviceWorker.ready); await page.reload();
  await page.getByRole('button', { name: /^Save 6 videos/ }).click(); await expect(page.getByText('All 6 videos are saved on this device.')).toBeVisible({ timeout: 30_000 });
  await disconnect(); await page.goto(`${at}/#lesson-4-3`); await page.reload(); await expect(page.locator('h1')).toContainText('4.3');
  await pick(page, bank.review['4.3'][0].id, 0); await expect(page.locator('.why').first()).toBeVisible();
  await page.goto(`${at}/#watch-4-5`); const v = page.locator('.slides section').nth(4).locator('video'); await expect(v).toHaveAttribute('src', /^blob:/);
  // Playwright's WebKit for Linux can't play a saved video once its server is gone. A real iPhone system can: tests/iphone/run.mjs checks it there.
  if (browserName !== 'webkit') await expect.poll(() => v.evaluate((e: HTMLVideoElement) => e.currentTime)).toBeGreaterThan(0.5);
});

// Text and drawings must stay inside the screen. Every lesson of every chapter, one test per chapter.
async function fits(p: Page, routes: string[], widths: number[], schemes: ('light' | 'dark')[]) {
  for (const width of widths) for (const colorScheme of schemes) {
    await p.setViewportSize({ width, height: 740 }); await p.emulateMedia({ colorScheme });
    for (const r of routes) {
      await p.goto(`/#${r}`); await expect(p.locator('h1')).toBeVisible();
      const out = await p.evaluate(() => [...document.querySelectorAll('main *')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 1 || b.left < -1); }).map(e => `${e.tagName}.${e.getAttribute('class')}`).slice(0, 3));
      expect(out, `${r} at ${width}`).toEqual([]);
    }
  }
}
for (const c of course.chapters) test(`fits the screen: chapter ${c.number}`, async ({ page }, info) => {
  await fits(page, [c.id, ...c.lessons.map((l: string) => `lesson-${l.replace('.', '-')}`), `quiz-${c.id}`], info.project.name !== 'computer' ? [360, 430] : [768, 1440], ['light']);
});
test('fits the screen: optional lessons', async ({ page }, info) => {
  await fits(page, ['deeper', ...course.deeper.lessons.map((l: string) => `lesson-${l.replace('.', '-')}`)], info.project.name !== 'computer' ? [360, 430] : [768, 1440], ['light', 'dark']);
});
test('optional lessons: can be completed, and leave the course percentage alone', async ({ page }) => {
  await page.goto('/#course'); await page.getByRole('link', { name: /8 optional lessons/ }).click(); await expect(page.locator('.lessons li')).toHaveCount(course.deeper.lessons.length);
  const review = JSON.parse(readFileSync(new URL('../content/deeper/questions.json', import.meta.url), 'utf8')).review['F.1'] as any[];
  await page.getByRole('link', { name: /F\.1|quantity worksheet/ }).click(); await expect(page.locator('.video')).toHaveCount(0); await page.getByRole('button', { name: 'Mark as read' }).click();
  for (const q of review) { await pick(page, q.id, q.answer); await expect(question(page, q.id).locator('.why')).toHaveCount(4); }
  await expect(page.getByText('This lesson is complete.')).toBeVisible(); await page.getByRole('link', { name: 'Back to the optional lessons' }).click(); await expect(page.getByText('Questions answered')).toHaveCount(1);
  await page.goto('/#course'); await expect(page.locator('.hero .overall b')).toHaveText('0%');
});
test('fits the screen: other pages, light and dark', async ({ page }, info) => {
  await fits(page, ['course', 'tables', 'progress', 'missed', 'exam'], info.project.name !== 'computer' ? [360, 390, 430] : [768, 1024, 1440], ['light', 'dark']);
});
test('every chapter opens, and every lesson has its reading and questions', async ({ page }) => {
  for (const c of course.chapters) {
    await page.goto(`/#${c.id}`); await expect(page.locator('h1')).toContainText(c.title);
    for (const l of c.lessons) { await page.goto(`/#lesson-${l.replace('.', '-')}`); await expect(page.locator('h1')).toContainText(l); expect(await page.locator('.question').count(), l).toBeGreaterThanOrEqual(3); await expect(page.locator('article p').first()).toBeVisible(); }
  }
});
