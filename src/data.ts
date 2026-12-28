// Loads the course content. A new chapter or booklet edition only needs new files in /content.
import courseJson from '../content/course.json';

export type Era = 'pre' | 'new' | 'all';
export interface Option { text: string; why: string }
export interface Question { id: string; lesson: string; era: Era; pages: number[]; stem: string; statements?: string[]; options: Option[]; answer: number; explanation: string; table?: string }
export interface Table {
  id: string; title: string; page: number; pages?: number[]; own?: boolean; era: Era; explore?: boolean; unit?: string; sizeUnit?: string;
  groups?: { label: string; span: number }[]; columns: { label: string; full?: string }[]; rows: string[][]; notes: string[];
}
export interface Block { type: 'p' | 'h' | 'list' | 'table' | 'callout' | 'diagram'; era?: Era; pages?: number[]; text?: string; items?: string[]; table?: string; kind?: string; title?: string; data?: any }
export interface Lesson { id: string; title: string; tagline: string; pages: number[]; era: Era; video: string; blocks: Block[] }
export interface VideoScript { id: string; title: string; era: Era; pages: number[]; scenes: { id: string; pages: number[]; lines: { say: string; cap: string }[] }[] }
export interface Quiz { id: string; title: string; questions: Question[] }
export type Format = 'portrait' | 'landscape';
export type Media = Record<string, Record<Format, { bytes: number; v: string }>>;
export interface Unit { id: string; title: string; summary: string; lessons: Lesson[]; review: Record<string, Question[]>; tables: Table[] }
export interface Chapter extends Unit { number: number; quiz: Quiz; exam: Question[]; videos: VideoScript[]; media: Media }

export const course = courseJson;
const files = import.meta.glob('../content/*/*.json', { eager: true, import: 'default' }) as Record<string, any>;
const file = (ch: string, name: string) => { const f = files[`../content/${ch}/${name}.json`]; if (!f) throw new Error(`content/${ch}/${name}.json is missing`); return f; };

const unit = (c: { id: string; title: string; summary: string; lessons: string[] }): Unit => {
  const all: Lesson[] = file(c.id, 'lessons');
  return { id: c.id, title: c.title, summary: c.summary, lessons: c.lessons.map(id => all.find(l => l.id === id)!), review: file(c.id, 'questions').review, tables: file(c.id, 'tables') };
};
export const chapters: Chapter[] = course.chapters.map(c => ({ ...unit(c), number: c.number, quiz: file(c.id, 'questions').quiz, exam: file(c.id, 'exam'), videos: file(c.id, 'videos'), media: file(c.id, 'media') }));
// Optional lessons on the booklet's appendices. They have no videos, and no part in the course percentage or the practice exam.
export const deeper = unit({ id: 'deeper', ...course.deeper });
const units: Unit[] = [...chapters, deeper];
export const tables: Table[] = units.flatMap(c => c.tables);
export const tableById = (id: string) => tables.find(t => t.id === id);
export const lessons = units.flatMap(c => c.lessons);
export const lessonById = (id: string) => lessons.find(l => l.id === id);
export const chapterOf = (lessonId: string) => chapters.find(c => c.lessons.some(l => l.id === lessonId)); // undefined for the optional lessons
export const unitOf = (lessonId: string) => units.find(c => c.lessons.some(l => l.id === lessonId));
export const questions: Question[] = [...units.flatMap(c => Object.values(c.review).flat()), ...chapters.flatMap(c => [...c.quiz.questions, ...c.exam])];
const byId = new Map(questions.map(q => [q.id, q]));
export const questionById = (id: string) => byId.get(id);
export const passMark = (total: number) => Math.ceil(total * course.passPercent / 100);

export const slug = (id: string) => id.replace(/\./g, '-');
export const pdfLink = (page: number) => `${course.source.url}#page=${page + course.source.pdfPageOffset}`;
// Reading time at 200 words a minute. A table counts as 15 seconds, and a diagram as its own words.
const words = (x: unknown): number => (typeof x === 'string' ? x.split(/\s+/).length : x && typeof x === 'object' ? Object.values(x).reduce((s: number, v) => s + words(v), 0) : 0);
export const minutes = (l: Lesson) => Math.max(1, Math.round(l.blocks.reduce((s, b) => s + (b.type === 'table' ? 50 : words([b.text, b.items, b.title, b.data])), 0) / 200));
