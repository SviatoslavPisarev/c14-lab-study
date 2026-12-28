// The installed apps for Windows, Mac, Android and iPhone show the same pages as the website. This file holds what they do
// through the device instead of the browser: saving files, copying, sharing and keeping videos.
export const isApp = '__TAURI_INTERNALS__' in window;
export const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // an iPad says it is a Mac
/** True in Safari and other iPhone browsers, and false once the app is opened from the Home Screen. */
export const inIosBrowser = ios && !isApp && window.top === window && !matchMedia('(display-mode: standalone)').matches;
const inFolder = async () => ({ baseDir: (await import('@tauri-apps/api/path')).BaseDirectory.AppLocalData });

/** Says where the file went, or null if the person changed their mind. */
export async function saveFile(blob: Blob, name: string): Promise<'saved' | 'browser' | null> {
  if (isApp && !ios) {
    const [{ save }, { writeFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')]), ext = name.split('.').pop()!;
    const path = await save({ defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] }); if (!path) return null;
    await writeFile(path, new Uint8Array(await blob.arrayBuffer())); return 'saved';
  }
  const file = new File([blob], name, { type: blob.type });
  if (ios && canShare(file)) { await shareFile(file); return null; } // an iPhone saves through its share menu: Save to Files, or Save Image
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'browser';
}
export async function copyText(text: string) {
  try { if (isApp) await (await import('@tauri-apps/plugin-clipboard-manager')).writeText(text); else await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// Sharing. The apps can hand over a picture or a text, but not both, so the text is copied for pasting.
const windows = /Windows/.test(navigator.userAgent), linux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent); // Linux has no share menu
const byPage = !isApp || windows; // on Windows, the page itself can open the share menu
export const canShare = (file: File) => { try { return byPage ? !!navigator.canShare?.({ files: [file] }) : !linux; } catch { return false; } };
export async function shareFile(file: File, text = '', title = ''): Promise<string> {
  if (byPage) { try { await navigator.share({ files: [file], ...(text && { text, title }) }); } catch (e) { if ((e as Error).name !== 'AbortError') throw e; } return ''; }
  const [{ invoke }, { writeFile, mkdir, remove }, { appLocalDataDir, join }] = await Promise.all([import('@tauri-apps/api/core'), import('@tauri-apps/plugin-fs'), import('@tauri-apps/api/path')]);
  // On an iPhone the plugin keeps a copy of every file it has shared, and shares that old copy again if the name is the same.
  const name = ios ? file.name.replace(/(?=\.\w+$)/, `-${new Date().toTimeString().slice(0, 8).replaceAll(':', '')}`) : file.name;
  const at = await inFolder(); if (ios) await remove('share', { ...at, recursive: true }).catch(() => {}); await mkdir('share', { ...at, recursive: true }); await writeFile(`share/${name}`, new Uint8Array(await file.arrayBuffer()), at);
  const copied = !!text && await copyText(text), path = await join(await appLocalDataDir(), 'share', name);
  try { await invoke('plugin:sharekit|share_file', { url: ios ? encodeURI(`file://${path}`) : path, options: { mimeType: file.type, title } }); }
  catch (e) { if (!/cancel/i.test(String(e))) throw e; } // Android also reports this after sharing
  return copied ? 'The text is copied, so you can paste it beside the picture.' : '';
}

// Saved videos, by address. `forget` removes those that a test picks.
export interface Shelf { has(url: string): Promise<boolean>; read(url: string): Promise<Blob | null>; add(url: string, bytes: number, onBytes: (n: number) => void, signal: AbortSignal): Promise<void>; forget(test: (key: string) => boolean): Promise<void>; key(url: string): string }
const browserShelf: Shelf = {
  key: url => url,
  has: async url => !!(await (await caches.open('c14-media')).match(url)),
  read: async url => { const hit = await (await caches.open('c14-media')).match(url); return hit ? new Blob([await hit.arrayBuffer()], { type: 'video/mp4' }) : null; },
  async add(url, bytes, onBytes, signal) {
    try { await navigator.storage?.persist?.(); } catch { /* optional */ }
    const r = await fetch(url, { signal }); if (!r.ok || !r.body) throw new Error('download failed');
    const parts: Uint8Array<ArrayBuffer>[] = [], reader = r.body.getReader(); let n = 0;
    for (let x; !(x = await reader.read()).done;) { parts.push(x.value as Uint8Array<ArrayBuffer>); n += x.value.length; onBytes(n); }
    if (n !== bytes) throw new Error('download incomplete');
    await (await caches.open('c14-media')).put(url, new Response(new Blob(parts, { type: 'video/mp4' }), { headers: { 'content-type': 'video/mp4', 'content-length': String(n) } }));
  },
  async forget(test) { const store = await caches.open('c14-media'); for (const k of await store.keys()) if (test(k.url)) await store.delete(k); },
};
// In the apps, each video is a file in the app's own folder. It only gets its final name once it is complete.
const appShelf: Shelf = {
  key: url => { const u = new URL(url); return `${u.pathname.split('/').slice(-2).join('_').replace('.mp4', '')}_${u.searchParams.get('v')}.mp4`; },
  has: async url => (await import('@tauri-apps/plugin-fs')).exists(`videos/${appShelf.key(url)}`, await inFolder()),
  read: async url => ((await appShelf.has(url)) ? new Blob([await (await import('@tauri-apps/plugin-fs')).readFile(`videos/${appShelf.key(url)}`, await inFolder())], { type: 'video/mp4' }) : null),
  async add(url, bytes, onBytes, signal) {
    const [{ download }, { mkdir, rename, stat }, { appLocalDataDir, join }] = await Promise.all([import('@tauri-apps/plugin-upload'), import('@tauri-apps/plugin-fs'), import('@tauri-apps/api/path')]), at = await inFolder();
    await mkdir('videos', { ...at, recursive: true }); const name = `videos/${appShelf.key(url)}`;
    await download(url, await join(await appLocalDataDir(), 'videos', `${appShelf.key(url)}.part`), p => { if (!signal.aborted) onBytes(p.progressTotal); }); signal.throwIfAborted();
    if ((await stat(`${name}.part`, at)).size !== bytes) throw new Error('download incomplete');
    await rename(`${name}.part`, name, { oldPathBaseDir: at.baseDir, newPathBaseDir: at.baseDir });
  },
  async forget(test) { const { exists, readDir, remove } = await import('@tauri-apps/plugin-fs'), at = await inFolder(); if (!(await exists('videos', at))) return; for (const f of await readDir('videos', at)) if (test(f.name)) await remove(`videos/${f.name}`, at); },
};
export const shelf = isApp ? appShelf : browserShelf;
