// Chapter quizzes, the practice exam and the list of missed questions.
import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { chapters, course, passMark, questionById, slug, unitOf, type Chapter, type Question } from './data';
import { clearMissed, dropQuiz, editQuiz, EXAM, finishQuiz, startExam, startQuiz, useProgress, type Attempt } from './progress';
import { Bar, Dialog, Icon, QuestionView, TablesPanel, useTables } from './ui';

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function QuizPage({ c }: { c: Chapter }) {
  const id = c.quiz.id, s = useProgress().quizzes[id], [show, setShow] = useState(false), begin = () => { startQuiz(id, shuffle(c.quiz.questions.map(q => q.id))); setShow(false); scrollTo(0, 0); };
  if (s?.current) return <Running id={id} a={s.current} restart={begin} />;
  if (s?.last && !show) return <Results id={id} back={{ href: `#${c.id}`, text: `Chapter ${c.number}` }} onRetry={begin} rows={c.lessons.map(l => ({ id: l.id, name: `${l.id} ${l.title}`, href: `#lesson-${slug(l.id)}`, link: 'Review lesson', has: q => q.lesson === l.id }))} />;
  const n = c.quiz.questions.length;
  return <main className="page narrow"><a className="back" href={`#${c.id}`}><Icon name="left" />Chapter {c.number}</a>
    <h1>{c.quiz.title}</h1>
    <p className="lead">{n} questions in the style of the real exam. You see your answers and the explanations at the end.</p>
    <ul className="facts"><li><b>{passMark(n)} of {n}</b> to pass ({course.passPercent}%)</li><li><b>No timer</b> in chapter quizzes</li><li><b>Tables</b> stay one tap away</li></ul>
    <button className="btn big" onClick={begin}>Start the quiz</button></main>;
}

// The practice exam draws a fixed number of questions from each chapter. Those you haven't had, or had longest ago, come first.
const { questions: SIZE, minutes: MINUTES } = course.exam, draw = course.exam.draw as Record<string, number>;
export const drawExam = (seen: Record<string, number> = {}) => shuffle(chapters.flatMap(c => shuffle(c.exam.map(q => q.id)).sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0)).slice(0, draw[c.id])));

export function ExamPage() {
  const s = useProgress().quizzes[EXAM], [intro, setIntro] = useState(false), begin = () => { startExam(drawExam(s?.seen)); setIntro(false); scrollTo(0, 0); };
  if (s?.current) return <Running id={EXAM} a={s.current} restart={begin} />;
  if (s?.last && !intro) return <Results id={EXAM} back={{ href: '#course', text: 'Course' }} onRetry={() => { setIntro(true); scrollTo(0, 0); }} rows={chapters.map(c => ({ id: c.id, name: `${c.number}. ${c.title}`, href: `#${c.id}`, link: 'Review chapter', has: q => c.lessons.some(l => l.id === q.lesson) }))} />;
  return <main className="page narrow"><a className="back" href="#course"><Icon name="left" />Course</a>
    <h1>Practice exam</h1>
    <p className="lead">The same length, time limit and passing score as the real C-14 exam, with questions from every chapter.</p>
    <ul className="facts"><li><b>{SIZE} questions</b> in <b>{MINUTES} minutes</b></li><li><b>{passMark(SIZE)} right</b> to pass ({course.passPercent}%). A blank counts as wrong, and a guess costs nothing.</li><li><b>The booklet's tables</b> stay one tap away, like at the real exam</li><li><b>No feedback</b> until you hand it in</li><li><b>The clock keeps running</b> if you leave or close the app. Your answers are saved.</li></ul>
    <button className="btn big" onClick={begin}>Start the exam</button>
    <p className="note">These questions were written for this app from the booklet. They are not real exam questions.</p></main>;
}

// Time left. It says so out loud at 10, 5 and 1 minutes.
function Clock({ ends, onEnd }: { ends: number; onEnd: () => void }) {
  const left = () => Math.max(0, Math.ceil((ends - Date.now()) / 1000)), [s, setS] = useState(left), stop = useEffectEvent(onEnd);
  useEffect(() => { const tick = () => { const n = left(); setS(n); if (n === 0) { clearInterval(t); stop(); } }, t = setInterval(tick, 500); tick(); return () => clearInterval(t); }, [ends]);
  const m = Math.ceil(s / 60), low = [10, 5, 1].find(x => m <= x && m > x - 1);
  return <><span role="timer" className={`clock${s <= 600 ? ' low' : ''}`} aria-label={`${m} minutes left`}>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span><span className="hidden" aria-live="polite">{low ? `${low} ${low === 1 ? 'minute' : 'minutes'} left` : ''}</span></>;
}

function Running({ id, a, restart }: { id: string; a: Attempt; restart: () => void }) {
  const exam = id === EXAM, name = exam ? 'exam' : 'quiz', openTables = useTables(), [i, setI] = useState(() => Math.max(0, a.order.findIndex(o => !(o in a.answers)))), [ask, setAsk] = useState<'finish' | 'quit' | null>(null), [tables, setTables] = useState(false), [table, setTable] = useState<string>();
  const q = questionById(a.order[i]), done = Object.keys(a.answers).length, left = a.order.length - done, flagged = a.flags.includes(a.order[i]);
  const go = (n: number) => { setAsk(null); setI(n); scrollTo(0, 0); }, finish = () => { finishQuiz(id); scrollTo(0, 0); }, quit = () => { dropQuiz(id); scrollTo(0, 0); };
  useEffect(() => { if (a.order.some(o => !questionById(o))) restart(); }, []); // the questions changed since this one began
  if (!q) return null;
  return <main className="page narrow quiz">
    <div className={`quizbar${exam ? ' timed' : ''}`}>{a.ends && <Clock ends={a.ends} onEnd={finish} />}<span>{done} of {a.order.length} answered</span><button className="link" onClick={() => (exam ? setTables(true) : openTables(q.table))}><Icon name="table" />Tables</button></div>
    <Bar value={Math.round(done / a.order.length * 100)} label="Questions answered" />
    <QuestionView key={q.id} q={q} n={`Question ${i + 1}`} plain={exam} chosen={a.answers[q.id]} reveal={false} onChoose={k => editQuiz(id, x => { x.answers[q.id] = k; })} />
    <div className="row between"><button className="btn quiet" onClick={() => go(i - 1)} disabled={i === 0}>Back</button>
      <button className={`btn quiet flag${flagged ? ' on' : ''}`} aria-pressed={flagged} onClick={() => editQuiz(id, x => { x.flags = flagged ? x.flags.filter(f => f !== q.id) : [...x.flags, q.id]; })}><Icon name="flag" />{flagged ? 'Flagged' : 'Flag'}</button>
      {i < a.order.length - 1 ? <button className="btn" onClick={() => go(i + 1)}>Next</button> : <button className="btn" onClick={() => (left || exam ? setAsk('finish') : finish())}>Finish</button>}</div>
    <nav className="dots" aria-label="Questions">{a.order.map((o, k) => <button key={o} className={`${o in a.answers ? 'done' : ''}${a.flags.includes(o) ? ' flagged' : ''}${k === i ? ' now' : ''}`} aria-current={k === i ? 'step' : undefined} aria-label={`Question ${k + 1}${o in a.answers ? ', answered' : ''}${a.flags.includes(o) ? ', flagged' : ''}`} onClick={() => go(k)}>{k + 1}</button>)}</nav>
    {left === 0 && i < a.order.length - 1 && <button className="btn wide" onClick={() => (exam ? setAsk('finish') : finish())}>Finish the {name}</button>}
    {exam && <div className="row between">{left > 0 && <button className="link" onClick={() => setAsk('finish')}>Hand it in early</button>}<button className="link" onClick={() => setAsk('quit')}>Quit without a score</button></div>}
    {tables && <Dialog wide title="Booklet tables" onClose={() => setTables(false)}><p className="callout">{q.stem}</p><TablesPanel first={table} onPick={setTable} /></Dialog>}
    {ask === 'finish' && <Dialog title="Finish now?" onClose={() => setAsk(null)}>
      <p>{left ? `${left} ${left === 1 ? 'question has' : 'questions have'} no answer. A blank counts as wrong.` : 'Every question has an answer.'}{a.flags.length > 0 && ` You flagged ${a.flags.length} to look at again.`}</p>
      <div className="row">{left > 0 && <button className="btn" onClick={() => go(a.order.findIndex(o => !(o in a.answers)))}>Go to the first blank</button>}
        {a.flags.length > 0 && <button className="btn quiet" onClick={() => go(a.order.findIndex(o => a.flags.includes(o)))}>Go to the first flag</button>}
        <button className={`btn${left ? ' quiet' : ''}`} onClick={finish}>{left ? 'Finish anyway' : `Finish the ${name}`}</button></div></Dialog>}
    {ask === 'quit' && <Dialog title="Quit this exam?" onClose={() => setAsk(null)}><p>Your answers are thrown away, and this exam doesn't count.</p><div className="row"><button className="btn" onClick={() => setAsk(null)}>Keep going</button><button className="btn quiet" onClick={quit}>Quit</button></div></Dialog>}
  </main>;
}

interface Row { id: string; name: string; href: string; link: string; has: (q: Question) => boolean }
function Results({ id, back, rows, onRetry }: { id: string; back: { href: string; text: string }; rows: Row[]; onRetry: () => void }) {
  const s = useProgress().quizzes[id], a = s.last!, exam = id === EXAM, [all, setAll] = useState(false);
  const qs = a.order.map(questionById).filter((q): q is Question => !!q), need = passMark(qs.length), ok = a.score >= need, wrong = qs.filter(q => a.answers[q.id] !== q.answer), list = all ? qs : wrong, took = Math.max(1, Math.round((a.took ?? 0) / 60_000));
  const by = rows.map(l => ({ ...l, qs: qs.filter(l.has) })).filter(x => x.qs.length);
  return <main className="page narrow results"><a className="back" href={back.href}><Icon name="left" />{back.text}</a>
    <div className={`score ${ok ? 'pass' : 'fail'}`}><p>{ok ? 'Passed' : 'Not passed yet'}</p><h1>{a.score} of {qs.length}</h1><p>{Math.round(a.score / qs.length * 100)}%. You need {need} to pass.{s.attempts > 1 && ` Your best is ${s.best}.`}{exam && (a.ends && a.at >= a.ends ? ` Time ran out after ${MINUTES} minutes.` : ` You took ${took} ${took === 1 ? 'minute' : 'minutes'}.`)}</p></div>
    <h2>By {exam ? 'chapter' : 'lesson'}</h2>
    <ul className="bylesson">{by.map(l => { const r = l.qs.filter(q => a.answers[q.id] === q.answer).length; return <li key={l.id}><span>{l.name}</span><b>{r} of {l.qs.length}</b>{r < l.qs.length ? <a href={l.href}>{l.link}</a> : <span className="ok"><Icon name="check" />All right</span>}</li>; })}</ul>
    <div className="row"><button className={`btn${ok ? ' quiet' : ''}`} onClick={onRetry}>Take {exam ? 'another one' : 'it again'}</button>{ok && <a className="btn" href={back.href}>Back to the {exam ? 'course' : 'chapter'}</a>}</div>
    <h2>{all ? 'All questions' : wrong.length ? 'What you missed' : 'Nothing missed'}</h2>
    {exam && !all && wrong.length > 0 && <p>These are also on your list of <a href="#missed">missed questions</a> until you get them right.</p>}
    {list.map(q => <QuestionView key={q.id} q={q} n={`Question ${a.order.indexOf(q.id) + 1}`} chosen={a.answers[q.id]} reveal><a className="more" href={`#lesson-${slug(q.lesson)}`}>Go to lesson {q.lesson}<Icon name="right" /></a></QuestionView>)}
    <button className="link" onClick={() => setAll(!all)}>{all ? 'Show only what you missed' : 'Show every question'}</button>
  </main>;
}

// Missed questions come back here until they are answered correctly.
export function MissedPage() {
  const p = useProgress(), start = useMemo(() => shuffle(Object.keys(p.missed).filter(questionById)), []), [i, setI] = useState(0), [picked, setPicked] = useState<number>();
  const q = questionById(start[i]);
  if (!start.length) return <main className="page narrow"><h1>Missed questions</h1><p className="lead">Nothing to repeat. Questions you get wrong in lessons, quizzes and practice exams come back here.</p><a className="btn" href="#course">Back to the course</a></main>;
  if (!q) { const left = Object.keys(p.missed).filter(questionById).length; return <main className="page narrow"><h1>Round finished</h1><p className="lead">{left ? `${left} ${left === 1 ? 'question is' : 'questions are'} still on your list. Try again after a break.` : 'You cleared the whole list.'}</p><a className="btn" href="#course">Back to the course</a></main>; }
  return <main className="page narrow quiz"><h1>Missed questions</h1>
    <QuestionView key={q.id} q={q} n={`${i + 1} of ${start.length}`} chosen={picked} reveal={picked !== undefined} onChoose={k => { setPicked(k); if (k === q.answer) clearMissed(q.id); }}>
      {picked !== undefined && <div className="row"><button className="btn" onClick={() => { setPicked(undefined); setI(i + 1); scrollTo(0, 0); }}>{i < start.length - 1 ? 'Next question' : 'Finish'}</button><a className="more" href={`#lesson-${slug(q.lesson)}`}>Go to lesson {q.lesson} ({unitOf(q.lesson)!.title})</a></div>}
    </QuestionView></main>;
}
