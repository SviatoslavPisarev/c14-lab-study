// The video feed. Phones swipe up and down between vertical videos; computers get landscape versions.
import { useEffect, useRef, useState } from 'react';
import { chapterOf, lessonById, slug, type Chapter, type Format, type Lesson } from './data';
import { posterUrl, resolveVideo, useFormat } from './media';
import { markWatched } from './progress';
import { Icon } from './ui';

let soundOn = true; // remembered while the app is open

export function Player({ chapter, lesson, format, active, feed, onNext }: { chapter: Chapter; lesson: Lesson; format: Format; active: boolean; feed?: boolean; onNext?: () => void }) {
  const ref = useRef<HTMLVideoElement>(null), resume = useRef(0), [src, setSrc] = useState(''), [shown, setShown] = useState(format);
  const [playing, setPlaying] = useState(false), [muted, setMuted] = useState(!soundOn), [at, setAt] = useState(0), [ended, setEnded] = useState(false), [error, setError] = useState(false), [wanted, setWanted] = useState(false);
  const script = chapter.videos.find(v => v.id === lesson.video)!;

  // Load only the video on screen. Turning the phone keeps the place.
  useEffect(() => {
    if (!active) return; let off = false, free = () => {}; setError(false);
    resolveVideo(chapter, lesson.video, format).then(r => { if (off) return r.free(); free = r.free; setShown(r.format); setSrc(r.src); });
    return () => { off = true; resume.current = ref.current?.ended ? 0 : ref.current?.currentTime ?? 0; free(); setSrc(''); setPlaying(false); };
  }, [active, chapter, lesson, format]);

  const play = async () => {
    const v = ref.current; if (!v) return; setWanted(true); v.muted = !soundOn;
    try { await v.play(); } catch { // Browsers block sound until the first tap: start silent, captions still show.
      if (!v.isConnected) return; v.muted = true; setMuted(true); try { await v.play(); } catch { /* waits for a tap */ }
    }
  };
  const toggle = () => { const v = ref.current!; if (v.paused) { if (v.ended) v.currentTime = 0; soundOn = !muted || !v.currentTime; void play(); } else { v.pause(); setWanted(false); } };
  const sound = () => { const v = ref.current!; v.muted = !v.muted; soundOn = !v.muted; setMuted(v.muted); };
  const total = ref.current?.duration || 0;

  return <div className={`player ${shown}`}>
    <video ref={ref} src={src || undefined} poster={posterUrl(chapter, lesson.video, shown)} playsInline preload="auto" aria-label={`Video: ${script.title}`}
      onLoadedMetadata={e => { if (resume.current) e.currentTarget.currentTime = resume.current; if (feed || wanted) void play(); }}
      onPlay={() => { setPlaying(true); setEnded(false); }} onPause={() => setPlaying(false)} onVolumeChange={e => setMuted(e.currentTarget.muted)}
      onTimeUpdate={e => { const v = e.currentTarget; setAt(v.currentTime); if (v.duration && v.currentTime > v.duration * 0.9) markWatched(lesson.id); }}
      onEnded={() => { setEnded(true); setWanted(false); markWatched(lesson.id); }} onError={() => { if (src) setError(true); }} onClick={toggle} />
    {error && <div className="overlay"><p>This video can't load. If you're offline, save the chapter's videos first while you have a connection.</p></div>}
    {!error && !playing && !(feed && ended) && <button className="bigplay" onClick={toggle} aria-label={ended ? 'Play again' : 'Play video'}><Icon name="play" /></button>}
    {playing && muted && <button className="unmute" onClick={sound}><Icon name="mute" />Tap for sound</button>}
    <div className="controls">
      <button className="round" onClick={toggle} aria-label={playing ? 'Pause' : ended ? 'Play again' : 'Play'}><Icon name={playing ? 'pause' : 'play'} /></button>
      <input type="range" min={0} max={total || 1} step={0.1} value={Math.min(at, total || 1)} aria-label="Position in video" onChange={e => { const v = ref.current!; v.currentTime = +e.target.value; setAt(+e.target.value); }} />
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
