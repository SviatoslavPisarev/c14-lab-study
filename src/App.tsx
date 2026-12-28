import { useEffect, useRef, useState } from 'react';
import { chapterOf, chapters, course, deeper, lessonById, lessons, minutes, passMark, slug, unitOf, type Chapter, type Lesson, type Unit } from './data';
import { canStore, chapterBytes, hasVideo, mb, removeChapter, saveChapter, savedCount, useFormat } from './media';
import { answerReview, canSave, chapterDone, chapterFraction, courseFraction, EXAM, examBest, examPassed, getProgress, lessonDone, lessonParts, markRead, merge, parse, percent, resetAll, retryReview, useProgress, type Progress } from './progress';
import { ExamPage, MissedPage, QuizPage } from './quiz';
import { copyText, inIosBrowser, saveFile } from './device';
import { ShareDialog } from './share';
import { Bar, BlockView, Dialog, EraTag, Icon, Meta, OpenTables, QuestionView, TablesPanel, useTables } from './ui';
import { Feed, Player } from './watch';

const route = () => decodeURIComponent(location.hash.slice(1)) || 'course';
const lessonFrom = (s: string) => lessons.find(l => slug(l.id) === s);

export default function App() {
  const [r, setR] = useState(route), [panel, setPanel] = useState<string | null>(null), p = useProgress();
  useEffect(() => { const on = () => { setR(route()); setPanel(null); scrollTo(0, 0); }; addEventListener('hashchange', on); setR(route()); return () => removeEventListener('hashchange', on); }, []); // the address may have changed before this ran
  const [kind, ...rest] = r.split('-'), arg = rest.join('-'), lesson = lessonFrom(arg), chapter = chapters.find(c => c.id === (arg || r));
  const filmed = lessons.filter(hasVideo), nextVideo = (filmed.find(l => !p.lessons[l.id]?.watched) ?? filmed[0]).id;
  const page = () => {
    if (kind === 'lesson' && lesson) return <LessonPage key={lesson.id} l={lesson} />;
    if (kind === 'watch' && (!lesson || hasVideo(lesson))) return <Feed key={lesson?.id ?? 'feed'} start={(lesson ?? lessonById(nextVideo)!).id} />;
    if (kind === 'quiz' && chapter) return <QuizPage c={chapter} />;
    if (chapter && r === chapter.id) return <ChapterPage c={chapter} />;
    if (r === 'tables') return <main className="page"><h1>Booklet tables</h1><p className="lead">You don't have to memorize the quantity tables. Practice finding the right row and column.</p><TablesPanel /></main>;
    if (r === 'exam') return <ExamPage />;
    if (r === deeper.id) return <main className="page"><a className="back" href="#course"><Icon name="left" />Course</a><h1>{deeper.title}</h1><p className="lead">{deeper.summary}</p><ol className="lessons"><LessonCards c={deeper} /></ol></main>;
    if (r === 'missed') return <MissedPage />;
    if (r === 'progress') return <ProgressPage />;
    return <Home />;
  };
  const at = kind === 'watch' ? 'watch' : r === 'tables' || r === 'progress' ? r : 'course';
  const tab = (id: string, href: string, icon: Parameters<typeof Icon>[0]['name'], text: string) => <a href={href} className={at === id ? 'on' : ''} aria-current={at === id ? 'page' : undefined}><Icon name={icon} /><span>{text}</span></a>;
  return <OpenTables.Provider value={id => setPanel(id ?? '')}>
    <div className={`app at-${at}`}>
      <nav className="tabs" aria-label="Main"><a className="brand" href="#course">{course.title}</a>{tab('course', '#course', 'book', 'Course')}{tab('watch', `#watch-${slug(nextVideo)}`, 'play', 'Videos')}{tab('tables', '#tables', 'table', 'Tables')}{tab('progress', '#progress', 'chart', 'Progress')}</nav>
      {!canSave() && <p className="banner" role="alert">This browser is not saving your progress. Private windows often block it.</p>}
      {page()}
      {panel !== null && <Dialog wide title="Booklet tables" onClose={() => setPanel(null)}><TablesPanel first={panel || undefined} /></Dialog>}
    </div>
  </OpenTables.Provider>;
}

function nextStep(p: Progress) {
  if (p.quizzes[EXAM]?.current) return { href: '#exam', text: 'Continue the exam', sub: 'The clock is running' };
  const paused = chapters.find(c => p.quizzes[c.quiz.id]?.current); if (paused) return { href: `#quiz-${paused.id}`, text: 'Continue the quiz', sub: paused.quiz.title };
  for (const c of chapters) {
    if (chapterDone(p, c)) continue;
    const l = c.lessons.find(x => !lessonDone(p, x)); if (l) return { href: `#lesson-${slug(l.id)}`, text: p.updated && Object.keys(p.lessons).length ? 'Continue' : 'Start', sub: `${l.id} ${l.title}` };
    return { href: `#quiz-${c.id}`, text: 'Take the quiz', sub: c.quiz.title };
  }
  return examPassed(p) ? null : { href: '#exam', text: 'Take the practice exam', sub: `${course.exam.questions} questions, ${course.exam.minutes} minutes` };
}
function Flask({ value }: { value: number }) {
  const top = 92 - 60 * Math.max(0.04, value / 100);
  return <svg className="flask" viewBox="0 0 100 100" aria-hidden="true"><clipPath id="fl"><path d="M41 12V39L18 80Q14 90 25 90H75Q86 90 82 80L59 39V12Z" /></clipPath><g clipPath="url(#fl)"><rect width="100" height="100" className="glass" /><path className="liquid" d={`M0 ${top}q12.500 -4 25 0t25 0t25 0t25 0V100H0Z`} /></g><path className="rim" d="M41 12V39L18 80Q14 90 25 90H75Q86 90 82 80L59 39V12M35 12H65" /></svg>;
}

// On an iPhone, the Home Screen app and Safari keep separate progress, so this comes before anything else.
const HINT = 'c14-home-hint';
function HomeScreenHint() {
  const [show, setShow] = useState(() => { try { return inIosBrowser && !localStorage.getItem(HINT); } catch { return false; } });
  return show && <section className="callout install" aria-label="Add to Home Screen"><strong>Put this app on your Home Screen first</strong>
    <p>It then opens full screen, works offline and keeps your progress. Progress made in the browser stays in the browser.</p>
    <ol><li>Tap <b>Share</b>. If you don't see it, tap <b>•••</b> first.</li><li>Tap <b>Add to Home Screen</b>. If you don't see it, tap <b>View More</b> first.</li><li>Tap <b>Add</b>.</li><li>Open <b>C-14 Study</b> from your Home Screen.</li></ol>
    <button className="link" onClick={() => { try { localStorage.setItem(HINT, '1'); } catch { /* asks again next time */ } setShow(false); }}>Not now</button></section>;
}

function Home() {
  const p = useProgress(), pct = percent(courseFraction(p)), next = nextStep(p), best = examBest(p), missed = Object.keys(p.missed).length, [share, setShare] = useState(false);
  return <main>
    <header className="hero"><div><div className="words"><h1>{course.title}</h1><p>{course.subtitle}</p>
      <div className="overall"><b>{pct}%</b><span>of the course done</span></div><Bar value={pct} label="Whole course" />
      <div className="row">{next ? <a className="btn big" href={next.href}>{next.text}<small>{next.sub}</small></a> : <a className="btn big" href="#progress">See your progress<small>The whole course is complete</small></a>}<button className="btn quiet" onClick={() => setShare(true)}>Share progress</button></div></div>
      <Flask value={pct} /></div></header>
    <div className="page">
      <p className="note">Built with AI, so it may contain mistakes. Check the <a href={course.source.url} target="_blank" rel="noopener">official FDNY booklet</a>.</p>
      <HomeScreenHint />
      {course.notice && <p className="callout watch"><strong>{course.notice.title}</strong>{course.notice.text}</p>}
      {missed > 0 && <a className="card missed" href="#missed"><div><h3>{missed} missed {missed === 1 ? 'question' : 'questions'}</h3><p>Try {missed === 1 ? 'it' : 'them'} again. A right answer clears it from the list.</p></div><Icon name="right" /></a>}
      <h2>Chapters</h2>
      {chapters.map(c => { const f = percent(chapterFraction(p, c)); return <a key={c.id} className="card chapter" href={`#${c.id}`}><span className="num">{c.number}</span><div><h3>{c.title}</h3><p>{c.summary}</p><Bar value={f} label={`Chapter ${c.number}`} /><p className="small">{f === 100 ? 'Complete' : `${f}% done`}, {c.lessons.length} lessons and a quiz</p></div><Icon name="right" /></a>; })}
      <h2>Practice exam</h2>
      <a className="card quizcard" href="#exam"><span className={`num${examPassed(p) ? ' done' : ''}`}>{examPassed(p) ? <Icon name="check" /> : 'Exam'}</span><div><h3>{course.exam.questions} questions, {course.exam.minutes} minutes</h3><p>Like the real exam, with questions from every chapter. Pass it once to complete the course.</p>{best !== null && <p className="small"><span className={examPassed(p) ? 'yes' : ''}>Best score {best}%</span></p>}</div></a>
      <h2>{deeper.title}</h2>
      <a className="card optional" href={`#${deeper.id}`}><div><h3>{deeper.lessons.length} optional lessons</h3><p>{deeper.summary}</p></div><Icon name="right" /></a>
      <footer><p>{course.disclaimer}</p><p>Based on: <a href={course.source.url} target="_blank" rel="noopener">{course.source.name}</a>.</p></footer>
    </div>
    {share && <ShareDialog onClose={() => setShare(false)} />}
  </main>;
}

function LessonCards({ c }: { c: Unit }) {
  const p = useProgress();
  return c.lessons.map(l => { const x = lessonParts(p, l); return <li key={l.id}><a className="card" href={`#lesson-${slug(l.id)}`}><span className={`num${lessonDone(p, l) ? ' done' : ''}`}>{lessonDone(p, l) ? <Icon name="check" /> : l.id}</span><div><h3>{l.title}</h3><p>{l.tagline}</p>
    <p className="small"><span className={x.studied ? 'yes' : ''}>{x.read ? 'Read' : x.watched ? 'Watched' : `${minutes(l)} min read`}</span><span className={x.answered ? 'yes' : ''}>{x.answered ? 'Questions answered' : `${c.review[l.id].length} questions`}</span></p></div><EraTag era={l.era} /></a></li>; });
}

function ChapterPage({ c }: { c: Chapter }) {
  const p = useProgress(), f = percent(chapterFraction(p, c)), q = p.quizzes[c.quiz.id];
  return <main className="page"><a className="back" href="#course"><Icon name="left" />Course</a>
    <h1>{c.number}. {c.title}</h1><p className="lead">{c.summary}</p><div className="overall"><b>{f}%</b><Bar value={f} label={`Chapter ${c.number}`} /></div>
    {c.lessons.every(hasVideo) && <div className="row"><a className="btn" href={`#watch-${slug(c.lessons[0].id)}`}><Icon name="play" />Watch all {c.lessons.length} videos</a></div>}
    <ol className="lessons"><LessonCards c={c} />
      <li><a className="card quizcard" href={`#quiz-${c.id}`}><span className={`num${q?.passed ? ' done' : ''}`}>{q?.passed ? <Icon name="check" /> : 'Quiz'}</span><div><h3>{c.quiz.title}</h3><p>{c.quiz.questions.length} questions. Get {passMark(c.quiz.questions.length)} right to complete the chapter.</p>{q?.attempts ? <p className="small"><span className={q.passed ? 'yes' : ''}>Best score {q.best} of {q.total}</span></p> : null}</div></a></li></ol>
    {c.lessons.every(hasVideo) && <Offline c={c} />}</main>;
}

function Offline({ c }: { c: Chapter }) {
  const format = useFormat(), [n, setN] = useState<number | null>(null), [f, setF] = useState<number | null>(null), [err, setErr] = useState(''), stop = useRef<AbortController>(null), all = c.lessons.length;
  useEffect(() => { let on = true; savedCount(c, format).then(x => on && setN(x)); return () => { on = false; }; }, [c, format, f === null]);
  useEffect(() => () => stop.current?.abort(), []);
  if (!canStore() || n === -1) return null;
  const start = async () => { const a = stop.current = new AbortController(); setErr(''); setF(0); try { await saveChapter(c, format, setF, a.signal); } catch { if (!a.signal.aborted) setErr("The download didn't finish. Check your connection and free space, then try again. It continues where it stopped."); } setF(null); };
  return <section className="offline"><h2>Videos offline</h2>
    {f !== null ? <><p>Saving, {Math.round(f * 100)}%</p><Bar value={Math.round(f * 100)} label="Saving videos" /><button className="btn quiet" onClick={() => stop.current?.abort()}>Stop</button></>
      : n === all ? <><p><Icon name="check" />All {all} videos are saved on this device.</p><button className="btn quiet" onClick={async () => { await removeChapter(c); setN(0); }}>Remove them</button></>
        : <><p>Lessons, questions and tables work offline. Save this chapter's {format === 'portrait' ? 'vertical' : 'wide'} videos to watch them offline too.</p><button className="btn quiet" onClick={start}>Save {all} videos ({mb(chapterBytes(c, format))})</button></>}
    {err && <p className="note" role="alert">{err}</p>}</section>;
}

function LessonPage({ l }: { l: Lesson }) {
  const p = useProgress(), c = unitOf(l.id)!, chapter = chapterOf(l.id), x = lessonParts(p, l), qs = c.review[l.id], given = p.lessons[l.id]?.answers ?? {}, format = useFormat(), open = useTables();
  const i = c.lessons.indexOf(l), after = c.lessons[i + 1], script = hasVideo(l) ? chapter!.videos.find(v => v.id === l.video) : undefined, right = qs.filter(q => given[q.id] === q.answer).length, complete = qs.every(q => q.id in given);
  return <main className="page lesson"><a className="back" href={`#${c.id}`}><Icon name="left" />{chapter && `Chapter ${chapter.number}: `}{c.title}</a>
    <h1>{l.id} {l.title}</h1><p className="lead">{l.tagline}</p><Meta era={l.era} pages={l.pages} />
    {script && <section className="video" aria-label="Video lecture">{format === 'landscape' ? <Player chapter={chapter!} lesson={l} format={format} active /> : <a className="poster" href={`#watch-${slug(l.id)}`}><img src={`./media/${c.id}/${l.video}-landscape.jpg`} alt="" width="1920" height="1080" /><span><Icon name="play" />Watch: {script.title}</span></a>}
      <details><summary>Read the video's script</summary>{script.scenes.map(s => <p key={s.id}>{s.lines.map(n => n.cap.replace(/\|/g, ' ')).join(' ')}</p>)}</details>
      <button className="link" onClick={() => document.getElementById('questions')!.scrollIntoView({ behavior: 'smooth' })}>Go to the questions</button></section>}
    <article>{l.blocks.map((b, k) => <BlockView key={k} b={b} />)}</article>
    <div className="readmark">{x.read ? <p className="ok"><Icon name="check" />Marked as read</p> : <button className="btn" onClick={() => markRead(l.id)}>Mark as read</button>}</div>
    <section id="questions" className="review"><h2>Review questions</h2><p>Choose an answer to see why it's right or wrong.</p><button className="link" onClick={() => open()}><Icon name="table" />Booklet tables</button>
      {qs.map((q, k) => <QuestionView key={q.id} q={q} n={`${k + 1} of ${qs.length}`} chosen={given[q.id]} reveal={q.id in given} onChoose={o => answerReview(l.id, q.id, o, o === q.answer)} />)}
      {complete && <div className="finish"><h3>{right} of {qs.length} right</h3><p>{lessonDone(p, l) ? 'This lesson is complete.' : `Questions done. Read the lesson${script ? ' or watch the video' : ''} to complete it.`}</p><div className="row">{after ? <a className="btn" href={`#lesson-${slug(after.id)}`}>Next: {after.title}</a> : chapter ? <a className="btn" href={`#quiz-${c.id}`}>Take the chapter quiz</a> : <a className="btn" href={`#${c.id}`}>Back to the optional lessons</a>}<button className="btn quiet" onClick={() => retryReview(l.id)}>Answer them again</button></div></div>}</section>
  </main>;
}

function Licenses() {
  const [text, setText] = useState('');
  return <details onToggle={() => { if (!text) fetch('./licenses.txt').then(r => r.text()).then(setText, () => setText('The list could not be opened.')); }}><summary>Licenses</summary><pre className="licenses" tabIndex={0}>{text}</pre></details>;
}

function ProgressPage() {
  const p = useProgress(), pct = percent(courseFraction(p)), [share, setShare] = useState(false), [ask, setAsk] = useState(false), [note, setNote] = useState(''), [paste, setPaste] = useState(''), file = useRef<HTMLInputElement>(null);
  const data = () => JSON.stringify(getProgress()), take = (text: string) => { try { const x = parse(JSON.parse(text)); if (!x) throw 0; merge(x); setPaste(''); setNote('Progress added to this device.'); } catch { setNote("That isn't a progress file from this app. Nothing was changed."); } };
  const day = new Date(), stamp = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  return <main className="page narrow"><h1>Progress</h1>
    <div className="overall"><b>{pct}%</b><span>of the course done</span></div><Bar value={pct} label="Whole course" />
    <ul className="bylesson">{chapters.map(c => <li key={c.id}><span>{c.number}. {c.title}</span><b>{percent(chapterFraction(p, c))}%</b><span>{chapterDone(p, c) ? 'Quiz passed' : 'Quiz not passed yet'}</span></li>)}
      <li><span>Practice exam</span><b>{examBest(p) ?? 0}%</b><span>{examPassed(p) ? 'Passed' : examBest(p) === null ? 'Not taken yet' : 'Not passed yet'}</span></li></ul>
    <button className="btn" onClick={() => setShare(true)}>Share progress</button>
    <h2>Move to another device</h2><p>Progress is saved only on this device. To carry it over, export it here and import it on the other device. Importing adds to what's there and never removes anything.</p>
    <div className="row"><button className="btn quiet" onClick={async () => { const x = await saveFile(new Blob([data()], { type: 'application/json' }), `c14-progress-${stamp}.json`).catch(() => undefined); setNote(x === 'saved' ? 'File saved.' : x === null ? '' : 'If no file was saved, use "Copy as text" instead.'); }}>Export file</button>
      <button className="btn quiet" onClick={async () => setNote(await copyText(data()) ? 'Copied. Paste it into the box on your other device.' : "Copying isn't allowed here. Use the file instead.")}>Copy as text</button>
      <button className="btn quiet" onClick={() => file.current!.click()}>Import file</button><input ref={file} id="import-file" type="file" accept=".json,application/json" hidden onChange={async e => { const f = e.target.files?.[0]; if (f) take(await f.text()); e.target.value = ''; }} /></div>
    <details><summary>Paste progress as text</summary><label className="field">Copied progress<textarea id="import-text" rows={4} value={paste} onChange={e => setPaste(e.target.value)} /></label><button className="btn quiet" disabled={!paste.trim()} onClick={() => take(paste)}>Import text</button></details>
    <p className="note" role="status">{note}</p>
    <h2>Start over</h2><button className="btn quiet danger" onClick={() => setAsk(true)}>Erase progress on this device</button>
    <h2>About</h2><p>{course.disclaimer}</p><p>The app is free and open source, under the MIT License.</p><p>Every lesson and question links to its page in <a href={course.source.url} target="_blank" rel="noopener">{course.source.name}</a>. If the app and the booklet differ, follow the booklet.</p>
    <p>The narration is a computer voice, <a href="https://huggingface.co/hexgrad/Kokoro-82M" target="_blank" rel="noopener">Kokoro</a> (Apache 2.0). The lettering is <a href="https://github.com/jpt/barlow" target="_blank" rel="noopener">Barlow</a> (SIL Open Font License). Some icons are from <a href="https://pictogrammers.com/library/mdi/" target="_blank" rel="noopener">Material Design Icons</a> (Apache 2.0). Diagrams and questions were made for this app.</p>
    <Licenses />
    {share && <ShareDialog onClose={() => setShare(false)} />}
    {ask && <Dialog title="Erase all progress?" onClose={() => setAsk(false)}><p>This removes every lesson, answer and quiz result from this device. It can't be undone. Export first if you may want it back.</p><div className="row"><button className="btn danger" onClick={() => { resetAll(); setAsk(false); setNote('Progress erased.'); }}>Erase</button><button className="btn quiet" onClick={() => setAsk(false)}>Keep it</button></div></Dialog>}
  </main>;
}
