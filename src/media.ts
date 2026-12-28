// Videos: picks the version that fits the screen, and saves chapters for offline use.
import { useEffect, useState } from 'react';
import { chapterOf, type Chapter, type Format, type Lesson } from './data';
import { isApp, shelf } from './device';

export const otherFormat = (f: Format): Format => (f === 'portrait' ? 'landscape' : 'portrait');
// The website has the videos beside it. The apps leave them out to stay small, and get them from the website.
declare const __SITE__: string;
export const mediaUrl = (c: Chapter, id: string, f: Format) => new URL(`./media/${c.id}/${id}-${f}.mp4?v=${c.media[id][f].v}`, isApp ? __SITE__ : document.baseURI).href;
export const posterUrl = (c: Chapter, id: string, f: Format) => new URL(`./media/${c.id}/${id}-${f}.jpg`, document.baseURI).href;

export const hasVideo = (l: Lesson) => !!chapterOf(l.id)?.media[l.video]; // the app leaves out videos that are not made yet

const pick = (): Format => (innerWidth < innerHeight ? 'portrait' : 'landscape');
export function useFormat() {
  const [f, set] = useState<Format>(pick);
  useEffect(() => { const on = () => set(pick()); addEventListener('resize', on); return () => removeEventListener('resize', on); }, []);
  return f;
}
export const canStore = () => { try { return isApp || ('caches' in window && !!window.caches); } catch { return false; } };

// A saved copy plays from memory, which works offline in every browser. Otherwise stream it.
export interface Source { src: string; format: Format; free: () => void }
export async function savedVideo(c: Chapter, id: string, formats: Format[]): Promise<Source | null> {
  if (canStore()) try {
    for (const format of formats) { const hit = await shelf.read(mediaUrl(c, id, format)); if (hit) { const src = URL.createObjectURL(hit); return { src, format, free: () => URL.revokeObjectURL(src) }; } }
  } catch { /* storage blocked: stream instead */ }
  return null;
}
export const resolveVideo = async (c: Chapter, id: string, f: Format): Promise<Source> => (await savedVideo(c, id, navigator.onLine ? [f] : [f, otherFormat(f)])) ?? { src: mediaUrl(c, id, f), format: f, free: () => {} };

export const chapterBytes = (c: Chapter, f: Format) => c.lessons.reduce((s, l) => s + c.media[l.video][f].bytes, 0);
export const mb = (b: number) => `${Math.round(b / 1e6)} MB`;
export async function savedCount(c: Chapter, f: Format) {
  if (!canStore()) return 0;
  try { return (await Promise.all(c.lessons.map(l => shelf.has(mediaUrl(c, l.video, f))))).filter(Boolean).length; } catch { return -1; } // storage is blocked here
}
const ofChapter = (c: Chapter, key: string) => key.includes(isApp ? `${c.id}_` : `/media/${c.id}/`);
export async function saveChapter(c: Chapter, f: Format, onProgress: (fraction: number) => void, signal: AbortSignal) {
  const total = chapterBytes(c, f); let got = 0;
  for (const l of c.lessons) {
    const url = mediaUrl(c, l.video, f), size = c.media[l.video][f].bytes;
    if (!(await shelf.has(url))) await shelf.add(url, size, n => onProgress((got + n) / total), signal);
    got += size; onProgress(got / total);
  }
  // Remove copies from an older edition of this chapter.
  const keep = new Set(c.lessons.flatMap(l => (['portrait', 'landscape'] as Format[]).map(k => shelf.key(mediaUrl(c, l.video, k)))));
  await shelf.forget(k => ofChapter(c, k) && !keep.has(k));
}
export const removeChapter = (c: Chapter) => shelf.forget(k => ofChapter(c, k));
