// A stand-in for the recording's timing, worked out from the script alone.
// render.mjs --draft uses it to lay out and check scenes before the narration exists.
const WORD = 0.36, CHAR = 0.012, PHRASE = 0.16, LINE_GAP = 0.2, SCENE_GAP = 0.38, TAIL = 1.3;
const length = say => { const w = say.split(/\s+/).filter(Boolean); return w.reduce((n, x) => n + Math.min(WORD, 0.12 + x.length * 0.045) + CHAR * x.length, PHRASE); };
export function estimate(v) {
  let t = 0.12;
  const scenes = v.scenes.map((sc, si) => {
    const scene = { id: sc.id, pages: sc.pages, start: si ? t - SCENE_GAP * 0.6 : 0, lines: [] };
    sc.lines.forEach((ln, li) => {
      const say = ln.say.split('|'), start = t;
      const phrases = ln.cap.split('|').map((cap, i) => { const s = t; t += length(say[i]); return { cap, say: say[i], start: s, end: t }; });
      scene.lines.push({ start, end: t, phrases }); t += li < sc.lines.length - 1 ? LINE_GAP : si < v.scenes.length - 1 ? SCENE_GAP : TAIL;
    });
    return scene;
  });
  scenes.forEach((s, i) => { s.end = scenes[i + 1]?.start ?? t; });
  return { id: v.id, title: v.title, era: v.era, duration: t, scenes };
}
