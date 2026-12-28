// Small shared pieces: labels, page links, tables, diagrams and lesson blocks.
import { createContext, Fragment, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Diagram } from './diagrams';
import { course, pdfLink, tableById, tables, type Block, type Era, type Question, type Table } from './data';

export const EraTag = ({ era }: { era: Era }) => <span className={`era ${era}`} title={course.eras[era].help}>{course.eras[era].label}</span>;
export function PageRef({ pages }: { pages: number[] }) {
  return <span className="pages">Booklet p. {pages.map((n, i) => <Fragment key={n}>{i > 0 && ', '}<a href={pdfLink(n)} target="_blank" rel="noopener" aria-label={`Open booklet page ${n}`}>{n}</a></Fragment>)}</span>;
}
export const Meta = ({ era, pages }: { era: Era; pages: number[] }) => <div className="meta"><EraTag era={era} /><PageRef pages={pages} /></div>;
export const rich = (s: string) => s.split('**').map((x, i) => (i % 2 ? <strong key={i}>{x}</strong> : x));

export function Bar({ value, label }: { value: number; label: string }) {
  return <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><i style={{ width: `${value}%` }} /></div>;
}
const ICONS = {
  check: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M6 6l12 12M18 6L6 18', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7',
  book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13', table: 'M4 5h16v14H4zM4 10h16M10 5v14', chart: 'M5 19V11M12 19V5M19 19v-6', flag: 'M6 20V4h11l-2 4 2 4H6', sound: 'M4 10v4h4l5 4V6L8 10zM16 9c1.5 1.5 1.5 4.500 0 6M18.500 6.500c3 3 3 8 0 11', mute: 'M4 10v4h4l5 4V6L8 10zM17 9.500l5 5M22 9.500l-5 5',
} as const;
export const Icon = ({ name }: { name: keyof typeof ICONS }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} fill={name === 'play' ? 'currentColor' : 'none'} /></svg>;

// Dialog ----------------------------------------------------------------
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} className={wide ? 'wide' : ''} aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === ref.current) onClose(); }}>
    <div className="sheet"><header><h2 id={id}>{title}</h2><button className="round" onClick={onClose} aria-label="Close"><Icon name="cross" /></button></header><div className="body">{children}</div></div>
  </dialog>;
}

// Tables ----------------------------------------------------------------
export function DataTable({ t }: { t: Table }) {
  const [sel, set] = useState<{ r?: number; c?: number }>({});
  const pickable = !!t.explore, name = (c: number) => t.columns[c].full ?? t.columns[c].label;
  const heads = t.groups?.flatMap((g, i) => Array(g.span).fill(i) as number[]);
  const value = sel.r !== undefined && sel.c !== undefined ? t.rows[sel.r][sel.c] : null;
  return <figure className={`table n${t.columns.length}${pickable ? ' pick' : ''}`} id={`table-${t.id}`}>
    <figcaption><strong>{t.title}</strong><Meta era={t.era} pages={t.pages ?? [t.page]} /></figcaption>
    {pickable && <p className="readout" aria-live="polite">{value !== null ? <><b>{value} {t.unit}</b><span>{name(sel.c!)}, {t.rows[sel.r!][0]} {t.sizeUnit}</span></> : <span>Tap a number to see which row and column it belongs to.</span>}</p>}
    <div className="scroll"><table>
      <thead>
        {t.groups && <tr className="groups">{t.groups.map((g, i) => (g.label ? <th key={i} colSpan={g.span} scope="colgroup">{g.label}</th> : <td key={i} colSpan={g.span} />))}</tr>}
        <tr>{t.columns.map((c, i) => <th key={i} scope="col" className={`${sel.c === i ? 'on' : ''}${heads && i && heads[i] !== heads[i - 1] ? ' edge' : ''}`}>{c.label}</th>)}</tr>
      </thead>
      <tbody>{t.rows.map((r, k) => <tr key={k} className={sel.r === k ? 'on' : ''}>{r.map((v, i) => {
        const cls = `${sel.c === i ? 'on' : ''}${heads && i && heads[i] !== heads[i - 1] ? ' edge' : ''}${sel.r === k && sel.c === i ? ' hit' : ''}`;
        if (i === 0) return <th key={i} scope="row">{v}</th>;
        return <td key={i} className={cls}>{pickable ? <button onClick={() => set({ r: k, c: i })} aria-label={`${name(i)}, ${r[0]} ${t.sizeUnit}: ${v} ${t.unit}`} aria-pressed={sel.r === k && sel.c === i}>{v}</button> : v}</td>;
      })}</tr>)}</tbody>
    </table></div>
    {t.notes.length > 0 && <ul className="notes">{t.notes.map(n => <li key={n}>{n}</li>)}</ul>}
  </figure>;
}
export function TablesPanel({ first, onPick }: { first?: string; onPick?: (id: string) => void }) {
  const list = tables.filter(t => !t.own), [id, set] = useState(first && tableById(first) ? first : 'D1'), t = tableById(id)!;
  return <div className="tables">
    <label className="field">Table<select value={id} onChange={e => { set(e.target.value); onPick?.(e.target.value); }}>
      {(['all', 'pre', 'new'] as Era[]).map(era => <optgroup key={era} label={course.eras[era].label}>{list.filter(x => x.era === era).map(x => <option key={x.id} value={x.id}>{x.title.replace(/^Table ([\w-]+)\. /, '$1: ')}</option>)}</optgroup>)}
    </select></label>
    <DataTable key={id} t={t} />
  </div>;
}
export const OpenTables = createContext<(id?: string) => void>(() => {});
export const useTables = () => useContext(OpenTables);

const CALLOUT: Record<string, string> = { key: 'Remember', watch: 'Watch out', exam: 'On the exam', note: 'Good to know' };
export function BlockView({ b }: { b: Block }) {
  switch (b.type) {
    case 'h': return <h2>{b.text}</h2>;
    case 'p': return <div className="para"><p>{rich(b.text!)}</p><Meta era={b.era!} pages={b.pages!} /></div>;
    case 'list': return <div className="para"><ul>{b.items!.map(x => <li key={x}>{rich(x)}</li>)}</ul><Meta era={b.era!} pages={b.pages!} /></div>;
    case 'table': return <DataTable t={tableById(b.table!)!} />;
    case 'callout': return <aside className={`callout ${b.kind}`}><strong>{CALLOUT[b.kind!]}</strong><p>{rich(b.text!)}</p><Meta era={b.era!} pages={b.pages!} /></aside>;
    case 'diagram': return <Diagram b={b} />;
  }
}

// One question. With `reveal`, it explains every option. With `plain`, it gives no hints, like the real exam.
const NUMERALS = ['I', 'II', 'III', 'IV'];
export function QuestionView({ q, n, chosen, reveal, plain, onChoose, children }: { q: Question; n?: string; chosen?: number; reveal: boolean; plain?: boolean; onChoose?: (i: number) => void; children?: ReactNode }) {
  const open = useTables(), id = useId(), right = chosen === q.answer;
  return <section className="question" aria-labelledby={id} data-q={q.id}>
    <div className="meta">{n && <span className="count">{n}</span>}{!plain && <EraTag era={q.era} />}{reveal && <PageRef pages={q.pages} />}</div>
    <h3 id={id}>{q.stem}</h3>
    {q.statements && <ol className="statements">{q.statements.map((s, i) => <li key={s}><b>{NUMERALS[i]}</b>{s}</li>)}</ol>}
    {q.table && !plain && <button className="link" onClick={() => open(q.table)}><Icon name="table" />Open {tableById(q.table)!.title.split('. ')[0]}</button>}
    <div className="options" role="group" aria-labelledby={id}>{q.options.map((o, i) => {
      const state = reveal ? (i === q.answer ? 'right' : i === chosen ? 'wrong' : 'other') : i === chosen ? 'chosen' : '';
      return <button key={i} className={`option ${state}`} aria-pressed={i === chosen} disabled={reveal} onClick={() => onChoose?.(i)}>
        <span className="letter">{reveal && i === q.answer ? <Icon name="check" /> : reveal && i === chosen ? <Icon name="cross" /> : 'ABCD'[i]}</span>
        <span><span className="opt">{o.text}</span>{reveal && <span className="why">{i === q.answer ? 'Correct. ' : i === chosen ? 'Your answer. ' : ''}{o.why}</span>}</span>
      </button>;
    })}</div>
    {reveal && <p className={`verdict ${right ? 'right' : 'wrong'}`} role="status"><b>{right ? 'Correct.' : chosen === undefined ? 'Not answered, so it counts as wrong.' : 'Not quite.'}</b> {q.explanation}</p>}
    {children}
  </section>;
}
