// The video feed. Phones swipe up and down between vertical videos; computers get landscape versions.
import { useEffect, useRef, useState } from 'react';
import { chapterOf, lessonById, slug, type Chapter, type Format, type Lesson } from './data';
import { otherFormat, posterUrl, resolveVideo, savedVideo, useFormat, type Source } from './media';
import { markWatched } from './progress';
import { Icon } from './ui';

let soundOn = true; // remembered while the app is open

// One video element plays everything. An iPhone starts a video with sound only after a tap, and remembers the tap for
// that element alone. So the element moves from video to video, and the first tap anywhere in the app prepares it.
const film = document.createElement('video'); film.playsInline = true; film.preload = 'auto';
addEventListener('click', () => { if (!film.getAttribute('src')) film.load(); }, true);

export function Player({ chapter, lesson, format, active, feed, onNext }: { chapter: Chapter; lesson: Lesson; format: Format; active: boolean; feed?: boolean; onNext?: () => void }) {
  const box = useRef<HTMLDivElement>(null), resume = useRef(0), wanted = useRef(!!feed), [shown, setShown] = useState(format);
  const [playing, setPlaying] = useState(false), [muted, setMuted] = useState(!soundOn), [at, setAt] = useState(0), [total, setTotal] = useState(0), [ended, setEnded] = useState(false), [error, setError] = useState(false), [fast, setFast] = useState(false), held = useRef(false), last = useRef<{ format: Format; wanted: boolean } | null>(null);
  const script = chapter.videos.find(v => v.id === lesson.video)!;

  const play = async () => {
    wanted.current = true; film.muted = !soundOn;
    try { await film.play(); } catch (e) { // Browsers block sound until the first tap: start silent, captions still show.
      if ((e as Error).name !== 'NotAllowedError' || !box.current?.contains(film)) return; film.muted = true; film.play().catch(() => { /* waits for a tap */ });
    }
  };
  const toggle = () => { if (held.current) { held.current = false; return; } if (film.paused) { if (film.ended) film.currentTime = 0; soundOn = !film.muted || !film.currentTime; void play(); } else { film.pause(); wanted.current = false; } };
  const sound = () => { film.muted = !film.muted; soundOn = !film.muted; };

  // Load only the video on screen. Turning the phone keeps the place, and a paused video stays paused.
  useEffect(() => {
    if (!active) { last.current = null; return; }
    if (last.current && last.current.format !== format) wanted.current = last.current.wanted;
    let free = () => {}, tried = false; const show = (r: Source) => { free(); free = r.free; setShown(r.format); film.src = r.src; if (wanted.current) void play(); };
    const stop = new AbortController(), on = (name: string, f: () => void) => film.addEventListener(name, f, { signal: stop.signal });
    on('loadedmetadata', () => { setTotal(film.duration); if (resume.current) film.currentTime = resume.current; });
    on('play', () => { setPlaying(true); setEnded(false); }); on('pause', () => setPlaying(false)); on('volumechange', () => setMuted(film.muted)); on('click', toggle);
    on('timeupdate', () => { setAt(film.currentTime); if (film.duration && film.currentTime > film.duration * 0.9) markWatched(lesson.id); });
    on('ended', () => { setEnded(true); wanted.current = false; markWatched(lesson.id); }); 
    on('error', async () => { // no connection: a saved copy in the other shape is better than nothing
      if (!film.getAttribute('src')) return; const r = tried ? null : await savedVideo(chapter, lesson.video, [otherFormat(format)]); tried = true;
      if (stop.signal.aborted) r?.free(); else if (r) show(r); else setError(true);
    });
    setError(false); setMuted(film.muted); film.setAttribute('aria-label', `Video: ${script.title}`); box.current!.append(film);
    resolveVideo(chapter, lesson.video, format).then(r => { if (stop.signal.aborted) r.free(); else show(r); });
    return () => { stop.abort(); resume.current = film.ended ? 0 : film.currentTime; film.pause(); film.removeAttribute('src'); film.load(); film.remove(); free(); setPlaying(false); last.current = { format, wanted: wanted.current }; wanted.current ||= !!feed; };
  }, [active, chapter, lesson, format]);

  // Holding the right half of a playing video runs it at double speed until the finger lifts. The tap that follows must not pause it.
  useEffect(() => {
    if (!active) return;
    const el = box.current!, stop = new AbortController(), opt = { signal: stop.signal }; let timer = 0, from: { x: number; y: number } | null = null;
    const end = () => { clearTimeout(timer); from = null; film.playbackRate = 1; setFast(false); };
    el.addEventListener('pointerdown', e => {
      held.current = false; const r = el.getBoundingClientRect(); if (!e.isPrimary || e.button || film.paused || e.clientX < r.left + r.width / 2) return;
      from = { x: e.clientX, y: e.clientY }; clearTimeout(timer); timer = window.setTimeout(() => { if (film.paused) return; held.current = true; film.playbackRate = 2; setFast(true); }, 300);
    }, opt);
    el.addEventListener('pointermove', e => { if (from && !held.current && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) { clearTimeout(timer); from = null; } }, opt);
    el.addEventListener('touchmove', e => { if (from && held.current && e.cancelable) e.preventDefault(); }, { ...opt, passive: false }); // no swiping while it is fast
    el.addEventListener('contextmenu', e => { if (from) e.preventDefault(); }, opt);
    for (const name of ['pointerup', 'pointercancel', 'blur']) addEventListener(name, end, opt); film.addEventListener('pause', end, opt);
    return () => { stop.abort(); end(); };
  }, [active]);

  return <div className={`player ${shown}`}>
    <div className="film" ref={box}><img src={posterUrl(chapter, lesson.video, shown)} alt="" loading="lazy" /></div>
    {error && <div className="overlay"><p>This video can't load. If you're offline, save the chapter's videos first while you have a connection.</p></div>}
    {!error && !playing && !(feed && ended) && <button className="bigplay" onClick={toggle} aria-label={ended ? 'Play again' : 'Play video'}><Icon name="play" /></button>}
    {fast && <div className="fast" role="status">2x speed</div>}
    {playing && muted && !fast && <button className="unmute" onClick={sound}><Icon name="mute" />Tap for sound</button>}
    <div className="controls">
      <button className="round" onClick={toggle} aria-label={playing ? 'Pause' : ended ? 'Play again' : 'Play'}><Icon name={playing ? 'pause' : 'play'} /></button>
      <input type="range" min={0} max={total || 1} step={0.1} value={Math.min(at, total || 1)} aria-label="Position in video" onChange={e => { film.currentTime = +e.target.value; setAt(+e.target.value); }} />
      <button className="round" onClick={sound} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}><Icon name={muted ? 'mute' : 'sound'} /></button>
    </div>
    {feed && ended && <div className="after"><a className="btn" href={`#lesson-${slug(lesson.id)}`}>Read and answer</a>{onNext && <button className="btn quiet" onClick={onNext}>Next video</button>}</div>}
  </div>;
}

export function Feed({ start }: { start: string }) {
  const chapter = chapterOf(start)!, format = useFormat(), box = useRef<HTMLDivElement>(null), first = chapter.lessons.findIndex(l => l.id === start), [now, setNow] = useState(first);
  const go = (i: number, smooth = true) => box.current?.children[Math.max(0, Math.min(chapter.lessons.length - 1, i))]?.scrollIntoView({ behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' as ScrollBehavior });
  useEffect(() => { go(first, false); }, [start]);
  useEffect(() => { go(now, false); }, [format]);
  useEffect(() => {
    const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setNow([...box.current!.children].indexOf(e.target)); }), { root: box.current, threshold: 0.6 });
    [...box.current!.children].forEach(c => seen.observe(c)); return () => seen.disconnect();
  }, [chapter]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (d) { e.preventDefault(); go(now + d); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [now]);
  return <main className={`feed ${format}`}>
    <div className="slides" ref={box}>{chapter.lessons.map((l, i) => <section key={l.id} aria-label={`${l.id} ${l.title}`}><Player chapter={chapter} lesson={l} format={format} active={i === now} feed onNext={i < chapter.lessons.length - 1 ? () => go(i + 1) : undefined} /></section>)}</div>
    <div className="feedbar"><a className="round" href={`#lesson-${slug(chapter.lessons[now].id)}`} aria-label="Close videos and open the lesson"><Icon name="cross" /></a><p><b>{chapter.lessons[now].id}</b> {lessonById(chapter.lessons[now].id)!.title}</p>
      <span className="steps"><button className="round" onClick={() => go(now - 1)} disabled={now === 0} aria-label="Previous video"><Icon name="up" /></button><button className="round" onClick={() => go(now + 1)} disabled={now === chapter.lessons.length - 1} aria-label="Next video"><Icon name="down" /></button></span></div>
  </main>;
}
