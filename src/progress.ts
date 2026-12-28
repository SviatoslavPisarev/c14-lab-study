// Progress lives on this device only (localStorage). No account, no server.
import { useSyncExternalStore } from 'react';
import { chapters, course, passMark, questionById, unitOf, type Chapter, type Lesson } from './data';

export interface LessonState { read?: number; watched?: number; answers: Record<string, number>; done?: number }
// `ends` is when the time of a practice exam is up. `took` is how long a finished one lasted.
export interface Attempt { order: string[]; answers: Record<string, number>; flags: string[]; at: number; ends?: number; took?: number }
// The practice exam is stored like a quiz, under EXAM. `seen` is when each of its questions was last drawn.
export interface QuizState { seen?: Record<string, number>; attempts: number; best: number; total: number; passed?: number; current?: Attempt; last?: Attempt & { score: number } }
export interface Progress { app: 'c14-study'; version: 1; lessons: Record<string, LessonState>; quizzes: Record<string, QuizState>; missed: Record<string, number>; updated: number }

export const EXAM = 'exam';
const KEY = 'c14-progress-v1';
const empty = (): Progress => ({ app: 'c14-study', version: 1, lessons: {}, quizzes: {}, missed: {}, updated: 0 });
const isObj = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
const answersOf = (x: unknown) => Object.fromEntries(Object.entries(isObj(x) ? x : {}).filter(([, v]) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 4)) as Record<string, number>;
const attemptOf = (x: unknown): Attempt | undefined => (isObj(x) && Array.isArray(x.order) && x.order.every((o: unknown) => typeof o === 'string') ? { order: x.order, answers: answersOf(x.answers), flags: Array.isArray(x.flags) ? x.flags.filter((f: unknown) => typeof f === 'string') : [], at: num(x.at) ?? 0, ends: num(x.ends), took: num(x.took) } : undefined);

// Reads saved or imported data, and drops anything that does not have the right shape.
export function parse(raw: unknown): Progress | null {
  if (!isObj(raw) || raw.app !== 'c14-study' || raw.version !== 1) return null;
  const p = empty(); p.updated = num(raw.updated) ?? 0;
  for (const [id, l] of Object.entries(isObj(raw.lessons) ? raw.lessons : {})) if (isObj(l)) p.lessons[id] = { read: num(l.read), watched: num(l.watched), done: num(l.done), answers: answersOf(l.answers) };
  for (const [id, q] of Object.entries(isObj(raw.quizzes) ? raw.quizzes : {})) if (isObj(q)) {
    const last = attemptOf(q.last);
    p.quizzes[id] = { attempts: num(q.attempts) ?? 0, best: num(q.best) ?? 0, total: num(q.total) ?? 0, passed: num(q.passed), seen: isObj(q.seen) ? Object.fromEntries(Object.entries(q.seen).filter(([, t]) => num(t))) as Record<string, number> : undefined, current: attemptOf(q.current), last: last && { ...last, score: num(q.last.score) ?? 0 } };
  }
  for (const [id, t] of Object.entries(isObj(raw.missed) ? raw.missed : {})) if (num(t)) p.missed[id] = t as number;
  return p;
}

let state = empty(), saved = true;
try { state = parse(JSON.parse(localStorage.getItem(KEY) ?? 'null')) ?? state; } catch { /* private mode or damaged data: start fresh */ }
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
export const getProgress = () => state;
export const canSave = () => saved;
export function update(fn: (p: Progress) => void) {
  const next = structuredClone(state); fn(next); next.updated = Date.now(); state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); saved = true; } catch { saved = false; }
  emit();
}
// Two windows of the app stay in step.
addEventListener('storage', e => { if (e.key === KEY) { try { state = parse(JSON.parse(e.newValue ?? 'null')) ?? empty(); emit(); } catch { /* ignore */ } } });
export const useProgress = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, getProgress);

const lesson = (p: Progress, id: string) => (p.lessons[id] ??= { answers: {} });
const settle = (p: Progress, id: string) => { const l = lesson(p, id), ids = (unitOf(id)?.review[id] ?? []).map(q => q.id); if (!l.done && ids.length && ids.every(q => q in l.answers)) l.done = Date.now(); };
export const markRead = (id: string) => update(p => { lesson(p, id).read ??= Date.now(); });
export const markWatched = (id: string) => { if (!state.lessons[id]?.watched) update(p => { lesson(p, id).watched = Date.now(); }); };
export const answerReview = (id: string, qid: string, choice: number, right: boolean) => update(p => { lesson(p, id).answers[qid] = choice; if (!right) p.missed[qid] = Date.now(); settle(p, id); });
export const retryReview = (id: string) => update(p => { lesson(p, id).answers = {}; });
export const clearMissed = (qid: string) => update(p => { delete p.missed[qid]; });
export const resetAll = () => update(p => { Object.assign(p, empty()); });

const quiz = (p: Progress, id: string) => (p.quizzes[id] ??= { attempts: 0, best: 0, total: 0 });
export const startQuiz = (id: string, order: string[]) => update(p => { quiz(p, id).current = { order, answers: {}, flags: [], at: Date.now() }; });
export const startExam = (order: string[]) => update(p => { const q = quiz(p, EXAM), at = Date.now(); q.current = { order, answers: {}, flags: [], at, ends: at + course.exam.minutes * 60_000 }; q.seen = { ...q.seen, ...Object.fromEntries(order.map(o => [o, at])) }; });
export const editQuiz = (id: string, fn: (a: Attempt) => void) => update(p => { const c = quiz(p, id).current; if (c) fn(c); });
export const dropQuiz = (id: string) => update(p => { delete quiz(p, id).current; });
export const finishQuiz = (id: string) => update(p => {
  const q = quiz(p, id), c = q.current; if (!c) return;
  const wrong = c.order.filter(o => c.answers[o] !== questionById(o)?.answer), total = c.order.length, score = total - wrong.length, now = Math.min(Date.now(), c.ends ?? Infinity);
  q.attempts++; q.best = Math.max(q.best, score); q.total = total; if (score >= passMark(total)) q.passed ??= now;
  for (const o of wrong) p.missed[o] = now;
  q.last = { ...c, at: now, took: now - c.at, score }; delete q.current;
});

// A lesson is half for reading or watching it, half for answering its questions.
export const lessonParts = (p: Progress, l: Lesson) => { const s = p.lessons[l.id]; return { studied: !!(s?.read || s?.watched), answered: !!s?.done, read: !!s?.read, watched: !!s?.watched }; };
export const lessonDone = (p: Progress, l: Lesson) => { const x = lessonParts(p, l); return x.studied && x.answered; };
export const chapterDone = (p: Progress, c: Chapter) => !!p.quizzes[c.quiz.id]?.passed; // passing the quiz completes the chapter
export function chapterFraction(p: Progress, c: Chapter) {
  if (chapterDone(p, c)) return 1;
  const got = c.lessons.reduce((s, l) => { const x = lessonParts(p, l); return s + (x.studied ? 0.5 : 0) + (x.answered ? 0.5 : 0); }, 0);
  return got / (c.lessons.length + 1);
}
// Every chapter counts, and passing one practice exam counts as one more part. So 100% always means the whole course.
export const examPassed = (p: Progress) => !!p.quizzes[EXAM]?.passed;
export const examBest = (p: Progress) => { const q = p.quizzes[EXAM]; return q?.attempts ? Math.round(q.best / q.total * 100) : null; };
export const courseFraction = (p: Progress) => (chapters.reduce((s, c) => s + chapterFraction(p, c), 0) + (examPassed(p) ? 1 : 0)) / (chapters.length + 1);
export const percent = (f: number) => (f >= 1 ? 100 : Math.min(99, Math.floor(f * 100 + 1e-9)));

// Importing adds to what is on this device. It never removes progress.
export function merge(other: Progress) {
  const first = (a?: number, b?: number) => (a && b ? Math.min(a, b) : a || b || undefined);
  update(p => {
    for (const [id, l] of Object.entries(other.lessons)) { const m = lesson(p, id); m.read = first(m.read, l.read); m.watched = first(m.watched, l.watched); m.done = first(m.done, l.done); m.answers = { ...l.answers, ...m.answers }; settle(p, id); }
    for (const [id, q] of Object.entries(other.quizzes)) {
      const m = quiz(p, id); m.attempts = Math.max(m.attempts, q.attempts); m.best = Math.max(m.best, q.best); m.total = Math.max(m.total, q.total); m.passed = first(m.passed, q.passed); m.current ??= q.current; if (q.seen) m.seen = { ...q.seen, ...m.seen };
      if (q.last && (!m.last || q.last.at > m.last.at)) m.last = q.last;
    }
    p.missed = { ...other.missed, ...p.missed };
  });
}
