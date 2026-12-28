// Lesson diagrams. Each one is drawn from the data in the lesson file.
import { Fragment } from 'react';
import icons from '../content/icons.json';
import placards from '../content/placards.json';
import { lessonById, slug, tableById, type Block, type Era } from './data';
import { Icon, Meta } from './ui';

export function Diagram({ b }: { b: Block }) {
  const d = b.data;
  const body = () => {
    switch (b.kind) {
      case 'quad': return <div className="quad"><span />{d.cols.map((c: string) => <b key={c}>{c}</b>)}{d.rows.map((r: string, i: number) => <Fragment key={r}><b>{r}</b>{d.cells[i].map((x: string) => <div key={x}>{x}</div>)}</Fragment>)}</div>;
      case 'bars': return <div className="bars">{d.items.map((x: any) => <div key={x.label}><span>{x.label}</span><div><i style={{ width: `${(x.value / d.max) * 100}%` }}><b>{x.value} {d.unit}</b></i></div></div>)}</div>;
      case 'density': { const top = Math.max(...d.items.map((x: any) => x.total)); return <div className="density">{d.items.map((x: any) => <div key={x.label}><h4>{x.label}</h4>
        <svg viewBox="0 0 100 82" role="img" aria-label={`${x.density} ${d.densityUnit}`}><rect x="1.5" y="1.5" width="97" height="79" rx="4" />{Array.from({ length: x.density }, (_, i) => <circle key={i} cx={14 + (i % 5) * 18} cy={14 + Math.floor(i / 5) * 18} r="6" />)}</svg>
        <p><b>{x.density}</b> {d.densityUnit}</p><div className="tank"><i style={{ width: `${(x.total / top) * 100}%` }} /></div><p><b>{x.total}</b> {d.totalUnit}</p></div>)}</div>; }
      case 'path': return <ol className={`path${d.plain ? ' plain' : ''}`}>{d.steps.map((s: any, i: number) => <li key={i}><b>{s.q}</b><span>{s.a}</span></li>)}</ol>;
      case 'pairs': return <div className="pairs">{d.groups.map((g: any) => <div key={g.label}><h4>{g.label}</h4>{g.items.map((x: any) => <p key={x.label}><span>{x.label}</span><span className="ab">{x.a}<Icon name="right" /><b>{x.b}</b></span></p>)}</div>)}</div>;
      case 'zero': return <div className="zero">{d.groups.map((g: any) => <div key={g.label}><b aria-hidden="true">0</b><div><h4>{g.label}</h4><ul>{g.items.map((x: string) => <li key={x}>{x}</li>)}</ul></div></div>)}</div>;
      case 'growth': return <Growth d={d} />;
      case 'facts': return <div className="numbers">{d.items.map((x: any) => <p key={x.big + x.text}><b>{x.big}</b>{x.text}</p>)}</div>;
      case 'defs': return <dl className="defs">{d.items.map((x: any) => <div key={x.term}><dt>{x.term}</dt><dd>{x.text}</dd></div>)}</dl>;
      case 'chips': return <ul className="chips">{d.items.map((x: string) => <li key={x}>{x}</li>)}</ul>;
      case 'compare': return <div className={`compare c${d.cols.length}`}>{d.cols.map((c: any) => <div key={c.label} className={c.mark ?? ''}><h4>{c.mark && <Icon name={c.mark === 'yes' ? 'check' : 'cross'} />}{c.label}</h4><ul>{c.items.map((x: string) => <li key={x}>{x}</li>)}</ul></div>)}</div>;
      case 'timeline': return <div className="timeline">{d.points.map((x: any) => <div key={x.at} className={x.era}><h4>{x.at}</h4><p><b>{x.label}</b>{x.text}</p></div>)}</div>;
      case 'ladder': return <div className="ladder">{d.top && <small>{d.top}</small>}{d.items.map((x: any) => <p key={x.label} className={`l${x.level}`}><b>{x.label}</b><span>{x.text}</span></p>)}{d.bottom && <small>{d.bottom}</small>}</div>;
      case 'scale': return <div className={`scale ${d.color ?? ''}`}>{d.levels.map((x: any) => <p key={x.n}><b>{x.n}</b><span>{x.text}</span></p>)}</div>;
      case 'diamond': return <Diamond d={d} />;
      case 'signs': return <div className="signs">{d.items.map((x: any) => <div key={x.small}><h4 className={x.era}>{x.label}</h4><p className="doorsign"><b>{x.big}</b>{x.small}</p></div>)}</div>;
      case 'placards': return <ul className="placards">{d.items.map((id: string) => <li key={id}><Placard id={id as keyof typeof placards} /><b>{id}</b><span>{tableById('II-9')!.rows.find(r => r[0] === id)![1]}</span></li>)}</ul>;
      case 'checklist': return <ol className="checklist">{d.items.map((x: any) => <li key={x.text}><span>{x.text}</span><a href={`#lesson-${slug(x.lesson)}`}>{x.lesson} {lessonById(x.lesson)?.title}</a></li>)}</ol>;
      default: throw new Error(`Unknown diagram "${b.kind}"`);
    }
  };
  return <figure className="diagram"><figcaption><strong>{b.title}</strong><Meta era={b.era!} pages={b.pages!} /></figcaption>{body()}</figure>;
}
function Growth({ d }: { d: { x: number[]; series: { label: string; era: Era; y: number[] }[] } }) {
  const W = 340, H = 230, L = 34, R = 14, T = 14, B = 34, max = 25, x0 = d.x[0], x1 = d.x[d.x.length - 1];
  const X = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v: number) => H - B - (v / max) * (H - T - B);
  return <svg className="growth" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={d.series.map(s => `${s.label}: ${s.y.map((v, i) => `${d.x[i]} sq ft ${v}`).join(', ')}`).join('. ')}>
    {[0, 5, 10, 15, 20, 25].map(v => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} /><text x={L - 6} y={Y(v) + 4} textAnchor="end">{v}</text></g>)}
    {d.x.map((v, i) => <text key={v} x={X(v)} y={H - 14} textAnchor={i === 0 ? 'start' : i === d.x.length - 1 ? 'end' : 'middle'}>{i === 0 ? `≤${v}` : v.toLocaleString('en-US')}</text>)}
    <text x={W - R} y={H - 1} textAnchor="end">sq ft</text>
    {d.series.map((s, k) => <g key={s.label} className={s.era}><polyline points={s.y.map((v, i) => `${X(d.x[i])},${Y(v)}`).join(' ')} />{s.y.map((v, i) => <circle key={i} cx={X(d.x[i])} cy={Y(v)} r="3.500" />)}
      <text className="lab" x={k ? W - R : X(600)} y={k ? Y(s.y[s.y.length - 1]) + 20 : Y(19.4)} textAnchor={k ? 'end' : 'start'}>{s.label}</text></g>)}
  </svg>;
}

function Diamond({ d }: { d: { health: string; fire: string; instability: string; special: string; labels?: boolean } }) {
  const part = (cls: string, x: number, y: number, n: string) => <g className={cls}><path d={`M${x} ${y - 48}L${x + 48} ${y}L${x} ${y + 48}L${x - 48} ${y}Z`} /><text x={x} y={y + 12}>{n}</text></g>;
  return <div className="diamond"><svg viewBox="0 0 200 200" role="img" aria-label={`Health ${d.health}, fire ${d.fire}, instability ${d.instability}, special ${d.special}`}>
    {part('fire', 100, 50, d.fire)}{part('health', 50, 100, d.health)}{part('instability', 150, 100, d.instability)}{part('special', 100, 150, d.special)}{d.special === 'W' && <path className="strike" d="M80 150H120" />}</svg>
    {d.labels && <dl>{[['fire', 'Red, top', 'Fire'], ['health', 'Blue, left', 'Health'], ['instability', 'Yellow, right', 'Instability'], ['special', 'White, bottom', 'Special hazards']].map(([c, where, name]) => <div key={c} className={c}><dt>{name}</dt><dd>{where}</dd></div>)}</dl>}</div>;
}
export function Placard({ id }: { id: keyof typeof placards }) {
  const p = placards[id] as { top: string; bottom?: string; stripes?: string; ink: string; ink2?: string; symbol: keyof typeof icons; word: string; num: string }, low = p.ink2 ?? p.ink;
  const words = p.word.split(' '), lines = words.length > 1 ? [words.slice(0, -1).join(' '), words.at(-1)!] : words, size = Math.min(15, 108 / Math.max(...lines.map(l => l.length)) / 0.5);
  const above = p.bottom && lines.length > 1, middle = above ? 97 - size : p.bottom ? 100 + size * 0.8 : 100; // two lines go above a two-color border, one line goes below it
  return <svg className="placard" viewBox="0 0 200 200" aria-hidden="true"><clipPath id={`p${id}`}><path d="M100 4L196 100L100 196L4 100Z" /></clipPath>
    <g clipPath={`url(#p${id})`}><rect width="200" height="200" fill={p.top} />{p.bottom && <rect y="100" width="200" height="100" fill={p.bottom} />}{p.stripes && Array.from({ length: 7 }, (_, i) => <rect key={i} x={8 + i * 28} width="14" height="200" fill={p.stripes} />)}</g>
    <path d="M100 11L189 100L100 189L11 100Z" fill="none" stroke={p.ink} strokeWidth="2" /><path d="M100 2L198 100L100 198L2 100Z" fill="none" stroke="#111" strokeWidth="2" />
    <path d={icons[p.symbol]} fill={p.ink} transform={p.symbol === 'cylinder' ? 'translate(68 88) rotate(-90) scale(2.6)' : above ? 'translate(75 22) scale(2.1)' : 'translate(68 24) scale(2.6)'} />
    <rect x="38" y={100 - lines.length * size * 0.55} width="124" height={lines.length * size * 1.1} fill={p.stripes ? p.top : 'none'} />
    {lines.map((l, i) => <text key={l} x="100" y={middle + (i - (lines.length - 1) / 2) * size + size * 0.36} fontSize={size} fill={p.bottom && !above ? low : p.ink}>{l}</text>)}
    <text x="100" y="172" fontSize="26" fill={low}>{p.num}</text></svg>;
}
