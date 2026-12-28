// The share card: a picture of study progress. It must never look like a certificate.
import { useEffect, useState } from 'react';
import { chapters, course } from './data';
import { chapterDone, courseFraction, examBest, percent, useProgress, type Progress } from './progress';
import { canShare, copyText, saveFile, shareFile } from './device';
import { Dialog } from './ui';

export function stats(p: Progress) {
  const passed = chapters.filter(c => chapterDone(p, c)).length;
  return { pct: percent(courseFraction(p)), passed, total: chapters.length, exam: examBest(p) };
}
export const shareText = (p: Progress) => { const s = stats(p); return `I'm studying for the FDNY C-14 exam: ${s.pct}% of the course done, ${s.passed} of ${s.total} chapters passed${s.exam === null ? '' : `, best practice exam ${s.exam}%`}. (Unofficial study app, not affiliated with FDNY.)`; };

async function card(p: Progress): Promise<Blob> {
  const s = stats(p), W = 1080, H = 1080, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!;
  await Promise.all(['700 80px "Barlow Condensed"', '500 40px "Barlow"', '700 40px "Barlow"'].map(f => document.fonts.load(f).catch(() => [])));
  c.fillStyle = '#0F1F29'; c.fillRect(0, 0, W, H);
  // A flask that fills up as the course goes on.
  const flask = () => { c.beginPath(); c.moveTo(690, 210); c.lineTo(690, 440); c.lineTo(545, 750); c.quadraticCurveTo(515, 830, 600, 830); c.lineTo(930, 830); c.quadraticCurveTo(1015, 830, 985, 750); c.lineTo(840, 440); c.lineTo(840, 210); c.closePath(); };
  c.save(); flask(); c.fillStyle = '#0B171F'; c.fill(); c.clip(); const top = 830 - 560 * Math.max(0.04, s.pct / 100); c.fillStyle = '#35CFB4'; c.beginPath(); c.moveTo(500, 840); for (let x = 500; x <= 1030; x += 10) c.lineTo(x, top + Math.sin(x / 38) * 9); c.lineTo(1030, 840); c.fill(); c.restore();
  c.strokeStyle = '#F6F3EA'; c.lineWidth = 16; c.lineJoin = 'round'; c.lineCap = 'round'; flask(); c.stroke(); c.beginPath(); c.moveTo(655, 210); c.lineTo(875, 210); c.stroke();
  c.fillStyle = '#F6F3EA'; c.font = '700 76px "Barlow Condensed", sans-serif'; c.fillText('Studying for', 70, 150); c.fillText('the C-14 exam', 70, 232);
  c.fillStyle = '#FFB627'; c.font = '700 250px "Barlow Condensed", sans-serif'; c.fillText(`${s.pct}%`, 60, 530);
  c.fillStyle = '#A9C0CB'; c.font = '500 44px "Barlow", sans-serif'; c.fillText('of the course done', 70, 600);
  c.fillStyle = '#F6F3EA'; c.font = '700 48px "Barlow", sans-serif'; c.fillText(`${s.passed} of ${s.total}`, 70, 710); c.font = '500 40px "Barlow", sans-serif'; c.fillText('chapters passed', 70, 762);
  if (s.exam !== null) { c.font = '700 48px "Barlow", sans-serif'; c.fillText(`${s.exam}%`, 70, 840); c.font = '500 40px "Barlow", sans-serif'; c.fillText('best practice exam', 70, 890); }
  c.fillStyle = '#15303D'; c.fillRect(0, 940, W, 140); c.fillStyle = '#A9C0CB'; c.font = '500 34px "Barlow", sans-serif'; c.fillText('Study progress, not a certificate.', 70, 998); c.fillText('Unofficial app. Not affiliated with FDNY.', 70, 1044);
  // toBlob waits until the browser is idle, which can take seconds on a busy device. toDataURL is immediate.
  return new Blob([Uint8Array.from(atob(cv.toDataURL('image/png').split(',')[1]), ch => ch.charCodeAt(0))], { type: 'image/png' });
}

export function ShareDialog({ onClose }: { onClose: () => void }) {
  const p = useProgress(), text = shareText(p), [img, setImg] = useState<{ blob: Blob; url: string } | null>(null), [note, setNote] = useState('');
  useEffect(() => { let url = ''; card(p).then(blob => { url = URL.createObjectURL(blob); setImg({ blob, url }); }).catch(() => setNote("The picture couldn't be made here. You can still copy the text.")); return () => { if (url) URL.revokeObjectURL(url); }; }, []);
  const file = img && new File([img.blob], 'c14-progress.png', { type: 'image/png' });
  const can = !!file && canShare(file);
  const share = async () => { try { setNote(await shareFile(file!, text, course.title)); } catch { setNote("The share menu didn't open here. Copy the text or save the picture instead."); } };
  return <Dialog title="Share your progress" onClose={onClose}>
    <div className="share">{img ? <img src={img.url} alt={`Card: ${text}`} width="1080" height="1080" /> : <div className="blank" />}
      <p>{text}</p>
      <div className="row">{can && <button className="btn" onClick={share}>Share</button>}
        <button className={`btn${can ? ' quiet' : ''}`} onClick={async () => setNote(await copyText(text) ? 'Text copied.' : "Copying isn't allowed here. Select the text above and copy it.")}>Copy text</button>
        {img && <button className="btn quiet" onClick={async () => { const x = await saveFile(img.blob, 'c14-progress.png').catch(() => undefined); setNote(x === 'saved' ? 'Picture saved.' : x === null ? '' : 'If nothing downloads, press and hold the picture, or right-click it, to save it.'); }}>Save picture</button>}</div>
      <p className="note" role="status">{note}</p></div>
  </Dialog>;
}
