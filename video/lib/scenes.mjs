// One drawing function per scene. S = Stage, t = seconds since the scene began,
// L(i) = start of spoken line i, P(i, j) = start of phrase j in line i (both relative to the scene).
import { C, prog, out, lerp, clamp } from './draw.mjs';

const big = S => (S.portrait ? 200 : 210);
const head = (S, a) => S.cut(a, S.portrait ? 0.15 : 0.18, 26, 'col');

function heading(S, b, str, t, at, color = C.ink) {
  const p = out(prog(t, at, 0.35)); S.c.save(); S.c.translate(0, (1 - p) * 30); S.text(str, b, { size: S.portrait ? 92 : 88, font: 'Sign', color, a: p, max: 2 }); S.c.restore();
}
// A tank with its limit underneath.
function limitTank(S, b, t, at, { label, value, unit = 'gal', scale, color, dim = 0 }) {
  S.popIn(b, prog(t, at, 0.35), () => {
    S.c.globalAlpha *= 1 - dim; const [top, rest] = S.cut(b, 0.17, 12, 'col'), [tk, num] = S.cut(rest, 0.66, 14, 'col'); S.text(label, top, { size: 72, font: 'Sign', color });
    const w = Math.min(tk.w * 0.8, tk.h * 1.1), k = out(prog(t, at + 0.1, 0.9)); S.tank({ x: tk.x + (tk.w - w) / 2, y: tk.y, w, h: tk.h }, (value / scale) * 0.9 * k, t);
    S.text(`${Math.round(value * k)} ${unit}`, num, { size: 130, font: 'Sign' });
  });
}
const pairRow = (S, b, t, at, atB, label, a, z, color) => S.popIn(b, prog(t, at, 0.35), () => {
  S.card(b, { stroke: color }); const i = S.inset(b, 34, 18), [n, v] = S.portrait ? S.cut(i, 0.38, 6, 'col') : S.cut(i, 0.3, 10, 'col'); S.text(label, n, { size: 66, font: 'Sign', color });
  const [l, m, r] = [{ ...v, w: v.w * 0.4 }, { ...v, x: v.x + v.w * 0.42, w: v.w * 0.18 }, { ...v, x: v.x + v.w * 0.62, w: v.w * 0.38 }];
  S.text(a, l, { size: 116, font: 'Sign', color: C.dim, max: 1 }); const q = prog(t, atB, 0.35), cy = m.y + m.h / 2; S.arrow(m.x + 8, cy, m.x + m.w - 12, cy, q, color, 10); S.text(z, r, { size: 132, font: 'Sign', a: clamp(q * 2), max: 1 });
});
const chipList = (S, b, t, items, color) => S.split(b, items.length, 26, 'col').forEach((x, i) => S.popIn(x, prog(t, items[i].at, 0.35), () => { S.card(x, { stroke: items[i].color ?? color }); S.text(items[i].text, S.inset(x, 30, 12), { size: 74, max: 2 }); }));

export const scenes = {
  '4.1': {
    hook(S, t, L, P) {
      const [a, b] = S.split(S.area, 2, S.portrait ? 40 : 80, 'row');
      limitTank(S, a, t, -0.35, { label: 'THIS LAB', value: 30, scale: 30, color: C.pre }); limitTank(S, b, t, P(0, 1) - 0.1, { label: 'NEXT DOOR', value: 15, scale: 30, color: C.pre });
    },
    why(S, t, L, P) {
      const [h, r] = head(S, S.area); heading(S, h, 'Approved before July 1, 2008', t, P(0, 0), C.pre); const [a, b] = S.split(r, 2, 40);
      const away = 1 - prog(t, P(1, 1) - 0.25, 0.25);
      if (away > 0) { S.c.save(); S.c.globalAlpha *= away; S.split(r, 2, 40, 'row').forEach((q, i) => S.popIn(q, prog(t, 0.1 + i * 0.25, 0.35), () => { const lit = t >= P(1, 0); S.card(q, { stroke: lit ? C.pre : C.line }); const [n, x] = S.cut(S.inset(q, 26, 26), 0.2, 14, 'col'), [bd, g] = S.cut(x, 0.68, 14, 'col'); S.text(i ? 'Next door' : 'This lab', n, { size: 80, font: 'Sign' }); building(S, bd, t, i ? 0.45 : 0.9); S.text(i ? '15 gal' : '30 gal', g, { size: 110, font: 'Sign', color: C.pre }); })); S.c.restore(); }
      S.popIn(a, prog(t, P(1, 1), 0.35), () => { S.card(a); const [i, x] = S.cut(S.inset(a, 30, 26), S.portrait ? 0.45 : 0.68, 14, S.portrait ? 'row' : 'col'); S.clock(i, t % 3 > 1.5 ? 1 : 2, prog(t, P(1, 1), 0.8), C.pre); S.text('Fire rating', x, { size: 92, font: 'Sign' }); });
      S.popIn(b, prog(t, P(1, 2), 0.35), () => { S.card(b); const [i, x] = S.cut(S.inset(b, 30, 26), S.portrait ? 0.45 : 0.68, 14, S.portrait ? 'row' : 'col'); S.sprinkler(i, t); S.text('Sprinklers', x, { size: 92, font: 'Sign' }); });
    },
    grid(S, t, L, P) {
      const names = ['Type I', 'Type II', 'Type III', 'Type IV'], cells = S.portrait ? S.grid(S.area, 2, 2, 30) : S.split(S.area, 4, 30, 'row');
      cells.forEach((b, i) => S.popIn(b, prog(t, L(i) - 0.05, 0.35), () => {
        const on = t >= P(i, 1); S.card(b, { stroke: on ? C.pre : C.line }); const [top, nm] = S.cut(S.inset(b, 22, 24), 0.7, 10, 'col'), [ic, sp] = S.split(top, 2, 14, S.portrait ? 'row' : 'col');
        S.clock(ic, i % 2 ? 1 : 2, prog(t, L(i), 0.5), C.pre); S.sprinkler(S.inset(sp, 10), t, i < 2); if (on) S.text(names[i], nm, { size: 118, font: 'Sign', color: C.pre, a: prog(t, P(i, 1), 0.2) });
      }));
    },
    bars(S, t, L, P) {
      const [h, r] = head(S, S.area); heading(S, h, 'Flammable liquid limit', t, L(0)); const at = [P(1, 0), P(1, 1), P(2, 0), P(2, 1)], v = [30, 25, 20, 15], n = ['Type I', 'Type II', 'Type III', 'Type IV'];
      if (S.portrait) S.split(r, 4, 30, 'col').forEach((b, i) => { const p = out(prog(t, at[i] - 0.1, 0.6)), [l, bar] = S.cut(b, 0.24, 20, 'row'); S.text(n[i], l, { size: 72, font: 'Sign', color: C.pre, align: 'left' }); S.card(bar, { r: 20 }); if (p > 0) { const w = { ...bar, w: bar.w * (v[i] / 30) * p }; S.card(w, { fill: C.liquid, r: 20 }); S.text(`${v[i]} gal`, { ...bar, x: bar.x + 24, w: bar.w * 0.46 }, { size: 116, font: 'Sign', align: 'left', color: C.dark, a: p }); } });
      else S.split(r, 4, 50, 'row').forEach((b, i) => { const p = out(prog(t, at[i] - 0.1, 0.6)), [bar, l] = S.cut(b, 0.84, 12, 'col'); S.card(bar, { r: 20 }); S.text(n[i], l, { size: 76, font: 'Sign', color: C.pre }); if (p > 0) { const hh = bar.h * (v[i] / 30) * p; S.card({ ...bar, y: bar.y + bar.h - hh, h: hh }, { fill: C.liquid, r: 20 }); S.text(`${v[i]} gal`, { x: bar.x + 10, y: bar.y + bar.h - 170, w: bar.w - 20, h: 150 }, { size: 120, font: 'Sign', color: C.dark, a: p }); } });
    },
    example(S, t, L, P) {
      const [a, b] = S.cut(S.area, S.portrait ? 0.4 : 0.42, 40), [x, y] = S.split(a, 2, 30, S.portrait ? 'row' : 'col');
      [[x, () => S.clock(S.inset(x, 26), 2, prog(t, P(0, 1), 0.6), C.pre)], [y, () => S.sprinkler(S.inset(y, 40), t, false)]].forEach(([q, f], i) => S.popIn(q, prog(t, P(0, 1) + i * 0.7, 0.35), () => { S.card(q); f(); }));
      S.popIn(b, prog(t, P(1, 0), 0.35), () => { S.card(b, { stroke: C.pre }); const [u, v] = S.cut(S.inset(b, 36, 26), 0.32, 14, 'col'), [n, w] = S.cut(v, 0.62, 10, 'col'); S.text('Type III', u, { size: 150, font: 'Sign', color: C.pre }); S.text('20 gal', n, { size: big(S), font: 'Sign', a: prog(t, P(1, 1), 0.25) }); S.text('per lab unit,\nstorage rooms not counted', w, { size: 58, color: C.dim, a: prog(t, P(1, 2), 0.25) }); });
    },
    remember(S, t, L, P) { S.remember(S.area, t, L(0), 'More protection, more gallons', [['I', '30 gal', 0], ['II', '25 gal', 0], ['III', '20 gal', 1], ['IV', '15 gal', 1]].map(([r, g, k], i) => ({ big: g, sub: 'Type ' + r, at: P(1, k) + (i % 2) * 0.4 })), C.pre); },
  },
  '4.2': {
    hook(S, t, L, P) { const [a, b] = S.split(S.area, 2, S.portrait ? 40 : 80, 'row'); limitTank(S, a, t, -0.35, { label: 'LAB ONE', value: 30, scale: 200, color: C.new }); limitTank(S, b, t, P(0, 1) - 0.1, { label: 'LAB TWO', value: 200, scale: 200, color: C.new }); },
    twist(S, t, L, P) {
      const second = t >= L(1) - 0.1;
      if (!second) { const [a, b] = S.split(S.area, 2, 40); [[a, 20, 'LAB ONE'], [b, 2, 'LAB TWO']].forEach(([q, n, l], i) => S.popIn(q, prog(t, i * 0.25, 0.35), () => { S.card(q); const [x, d] = S.cut(S.inset(q, 30, 24), 0.22, 14, 'col'); S.text(l, x, { size: 70, font: 'Sign', color: C.new }); drops(S, d, n, out(prog(t, P(0, 1), 1))); })); }
      else { const [h, r] = head(S, S.area); heading(S, h, 'New Fire Code', t, L(1), C.new); const [a, b] = S.split(r, 2, 40, 'row'); ['Class B', 'Class D'].forEach((n, i) => { const q = [a, b][i]; const nameAt = P(1, 1) + i * 0.45; S.popIn(q, prog(t, L(1) + 0.1 + i * 0.15, 0.35), () => { S.card(q, { stroke: t >= nameAt ? C.new : C.line }); const [x, s] = S.cut(S.inset(q, 26, 26), 0.36, 14, 'col'); S.text(n, x, { size: 140, font: 'Sign', a: prog(t, nameAt, 0.25) }); const p = prog(t, P(1, 2), 0.3); if (p > 0) { S.c.globalAlpha *= p; S.sprinkler(S.inset(s, 16), t); } }); }); }
    },
    classB(S, t, L, P) { classScene(S, t, L, P, 'Class B: dense', 20, 25, 30, 200); },
    classD(S, t, L, P) { classScene(S, t, L, P, 'Class D: spread out', 2, 150, 200, 200, L(2)); },
    teaching(S, t, L, P) {
      const [a, b] = S.cut(S.area, S.portrait ? 0.4 : 0.5, 40); chipList(S, a, t, [{ text: 'Teaching labs', at: P(0, 0) }, { text: 'Health care labs', at: P(0, 0) + 0.6 }], C.new);
      S.popIn(b, prog(t, P(0, 1), 0.35), () => { S.card(b, { stroke: C.new }); const [u, v] = S.cut(S.inset(b, 34, 26), 0.36, 12, 'col'), [n, w] = S.cut(v, 0.66, 8, 'col'); S.text('Class D only', u, { size: 124, font: 'Sign', color: C.new }); S.text('150 gal', n, { size: big(S), font: 'Sign', a: prog(t, P(1, 0), 0.25) }); S.text('even with a 2-hour rating', w, { size: 60, color: C.dim, a: prog(t, P(1, 1), 0.25) }); });
    },
    remember(S, t, L, P) {
      S.split(S.area, 2, 40).forEach((q, i) => S.popIn(q, prog(t, i ? P(0, 2) : 0, 0.35), () => { const lit = i || t >= P(0, 1) - 0.1; S.card(q, { fill: lit ? C.new : C.card, r: 34 }); if (!lit) return S.text('Remember', q, { size: 130, font: 'Sign' }); const [u, v] = S.cut(S.inset(q, 36, 30), 0.52, 8, 'col'); S.text(i ? 'Class D' : 'Class B', u, { size: 190, font: 'Sign', color: C.dark }); S.text(i ? 'Spread out, but large' : 'Dense, but small', v, { size: 88, color: C.dark, max: 2 }); }));
    },
  },
  '4.3': {
    hook(S, t, L, P) { d1Table(S, S.area, t, { rows: 9 }); S.noSign(S.inset(S.area, 60), prog(t, 0.35, 0.6) * (1 - prog(t, P(0, 1) - 0.1, 0.25))); if (t > P(0, 1)) { const q = { x: S.area.x + S.area.w * 0.1, y: S.area.y + S.area.h * 0.34, w: S.area.w * 0.8, h: S.area.h * 0.32 }; S.popIn(q, prog(t, P(0, 1), 0.35), () => { S.card(q, { fill: C.new }); S.text('Learn how to use it', S.inset(q, 40, 20), { size: 140, font: 'Sign', color: C.dark, max: 2 }); }); } },
    steps(S, t, L, P) {
      const items = [['1', 'Class', 'D: Table D1\nB: Table D2'], ['2', 'Side', 'Cabinets excluded or included'], ['3', 'Column', 'Teaching lab or not, then rating'], ['4', 'Row', 'Lab size in square feet']];
      (S.portrait ? S.split(S.area, 4, 28, 'col') : S.grid(S.area, 2, 2, 30)).forEach((b, i) => { const p = prog(t, i * 0.12, 0.3), on = t >= L(i + 1) - 0.05, now = on && (i === 3 || t < L(i + 2) - 0.05); S.popIn(b, p, () => { S.card(b, { stroke: now ? C.new : C.line, fill: now ? '#1F4C54' : C.card }); const [n, x] = S.cut(S.inset(b, 26, 18), 0.18, 24, 'row'), [u, v] = S.cut(x, 0.45, 4, 'col'); S.text(items[i][0], n, { size: 170, font: 'Sign', color: on ? C.new : C.line }); S.text(items[i][1], u, { size: 100, font: 'Sign', align: 'left', color: on ? C.ink : C.line }); S.text(items[i][2], v, { size: 54, align: 'left', color: C.dim, max: 2, a: on ? prog(t, L(i + 1) + 0.3, 0.3) : 0 }); }); });
    },
    example(S, t, L, P) {
      const [a, b] = S.cut(S.area, S.portrait ? 0.27 : 0.3, 34); const facts = [['Class D', P(0, 1)], ['Research lab', P(0, 1) + 0.6], ['2-hour', P(0, 2)], ['8,000 sq ft', P(0, 2) + 0.8], ['Cabinets included', P(0, 3)]].slice(0, 5);
      const cells = S.portrait ? S.grid(a, 2, 3, 16) : S.split(a, 5, 18, 'col'); if (S.portrait) cells[4] = { ...cells[4], w: a.w };
      facts.forEach(([f, at], i) => S.popIn(cells[i], prog(t, at, 0.3), () => { S.card(cells[i], { stroke: C.new, r: 20, lw: 5 }); S.text(f, S.inset(cells[i], 14, 6), { size: 62, font: 'Sign' }); }));
      d1Table(S, b, t, { rows: 6, side: P(1, 0), col: P(1, 1), row: P(1, 2), hit: L(2), pick: [4, 3] });
    },
    changes(S, t, L, P) { d1Table(S, S.area, t, { rows: 6, row: -1, hit: -1, pick: t >= P(2, 1) - 0.1 ? [2, 3] : t >= P(1, 1) - 0.1 ? [1, 3] : t >= P(0, 1) - 0.1 ? [3, 3] : [4, 3] }); },
    remember(S, t, L, P) { S.remember(S.area, t, 0, 'Read the headings first', ['Table', 'Side', 'Column', 'Row'].map((x, i) => ({ big: `${i + 1}. ${x}`, at: P(0, 1) + i * 0.38 })), C.new); },
  },
  '4.4': {
    hook(S, t, L, P) { const [a, b] = S.cut(S.area, 0.5, 40); S.flame(S.inset(a, 40, 40), t); S.popIn(b, prog(t, -0.35, 0.35), () => { const [n, l] = S.cut(b, 0.68, 10, 'col'); S.text('0.5 lb', n, { size: S.portrait ? 340 : 330, font: 'Sign' }); S.text('Pyrophoric material', l, { size: 96, font: 'Sign', color: C.new, a: prog(t, P(0, 1), 0.3) }); }); },
    setup(S, t, L, P) {
      const [h, r] = head(S, S.area); heading(S, h, 'Fire rating sets the limit', t, 0); const [a, b] = S.split(r, 2, 40);
      [[a, 1, P(0, 1) - 0.2, '1-hour lab'], [b, 2, P(1, 0), '2-hour lab']].forEach(([q, n, at, l], i) => S.popIn(q, prog(t, at, 0.35), () => { S.card(q, { stroke: i ? C.new : C.line }); const [ic, x] = S.cut(S.inset(q, 30, 24), S.portrait ? 0.45 : 0.68, 16, S.portrait ? 'row' : 'col'); S.clock(ic, n, prog(t, at, 0.8), C.new); S.text(l + (i && t > P(1, 1) ? '\nhigher limits' : ''), x, { size: 88, font: 'Sign', max: 3 }); }));
    },
    doubles(S, t, L, P) { const [h, r] = head(S, S.area); heading(S, h, 'These double', t, 0, C.new); const b = S.split(r, 3, 30); pairRow(S, b[0], t, P(0, 1), P(0, 1) + 1.1, 'Pyrophoric', '0.5 lb', '1 lb', C.new); pairRow(S, b[1], t, L(1), P(1, 1) + 0.6, 'Water-reactive', '2.5 lb', '5 lb', C.new); pairRow(S, b[2], t, L(2), P(2, 1) + 0.3, 'Unstable reactive', '6 lb', '12 lb', C.new); },
    little(S, t, L, P) { const [h, r] = head(S, S.area); heading(S, h, 'These rise a little', t, 0, C.pre); const b = S.split(r, 2, 40); pairRow(S, b[0], t, P(0, 1), P(0, 1) + 1.2, 'Flammable solids', '10 lb', '15 lb', C.pre); pairRow(S, b[1], t, L(1), P(1, 1) + 0.3, 'Oxidizers and organic peroxides', '40 lb', '50 lb', C.pre); },
    same(S, t, L, P) { const [h, r] = head(S, S.area); heading(S, h, 'These never move', t, 0, C.all); const it = [['Highly toxic', '5 lb', P(0, 1)], ['Toxic', '250 lb', P(1, 0)], ['Corrosive', '250 gal', P(1, 1)]]; S.split(r, 3, 30).forEach((b, i) => S.popIn(b, prog(t, it[i][2], 0.35), () => { S.card(b, { stroke: C.all }); const [n, v] = S.cut(S.inset(b, 34, 22), 0.34, 8, 'col'), [m, w] = S.cut(v, 0.68, 4, 'col'); S.text(it[i][0], n, { size: 78, font: 'Sign', color: C.all }); S.text(it[i][1], m, { size: 150, font: 'Sign' }); S.text('1-hour and 2-hour', w, { size: 48, color: C.dim }); })); },
    caps(S, t, L, P) { const [h, r] = head(S, S.area); heading(S, h, 'Smaller caps inside', t, 0, C.ban); const it = [['Class 3 oxidizers', '2 lb', P(0, 1)], ['Class I organic peroxides', '1 lb', P(1, 0)], ['Class 3 unstable reactives', '1 lb', P(1, 1)]]; S.split(r, 3, 30).forEach((b, i) => S.popIn(b, prog(t, it[i][2], 0.35), () => { S.card(b, { stroke: C.ban }); const [n, v] = S.cut(S.inset(b, 34, 22), 0.4, 8, 'col'); S.text(it[i][0], n, { size: 70, font: 'Sign', max: 2 }); S.text(it[i][1] + ' max', v, { size: 150, font: 'Sign', color: C.ban }); })); },
    remember(S, t, L, P) { S.remember(S.area, t, 0, 'Fire rating first, then footnotes', [{ big: '1. Rating', at: P(0, 1) }, { big: '2. Footnotes', at: P(0, 2) }], C.new); },
  },
  '4.5': {
    hook(S, t, L, P) { const b = S.split(S.area, 2, S.portrait ? 40 : 90, 'row'); [['LAB ONE', 3, C.pre], ['LAB TWO', 6, C.new]].forEach(([l, n, col], i) => { const [h, r] = S.cut(b[i], 0.14, 20, 'col'); S.text(l, h, { size: 80, font: 'Sign', color: col, a: i ? prog(t, 0.3, 0.3) : 1 }); S.card(r, { stroke: col }); S.grid(S.inset(r, 26, 30), S.portrait ? 2 : 3, S.portrait ? 3 : 2, 20).forEach((q, k) => { if (k < n) S.popIn(q, prog(t, i ? P(0, 1) + k * 0.12 : -0.3 + k * 0.05, 0.3), () => S.cylinder(q, 0.8, t, col)); }); }); },
    start(S, t, L, P) { const [h, r] = head(S, S.area); heading(S, h, 'Up to 500 square feet', t, 0); S.split(r, 2, 40).forEach((q, i) => { const col = i ? C.new : C.pre, at = i ? L(1) : P(0, 1); S.popIn(q, prog(t, at, 0.35), () => { S.card(q, { stroke: col }); const [ic, x] = S.cut(S.inset(q, 30, 24), S.portrait ? 0.3 : 0.32, 24, 'row'), [n, v] = S.cut(x, 0.36, 8, 'col'), [m, w] = S.cut(v, 0.7, 4, 'col'); S.cylinder(ic, 0.8 * out(prog(t, at, 0.8)), t, col); S.text(i ? 'New research lab' : 'Pre-existing lab', n, { size: 70, font: 'Sign', color: col, max: 2 }); S.text(i ? '12' : '9.24', m, { size: 230, font: 'Sign', a: prog(t, i ? P(1, 1) : P(0, 2), 0.25) }); S.text('cu ft of flammable gas', w, { size: 48, color: C.dim }); }); }); },
    growth(S, t, L, P) { growth(S, t, L, P); },
    teaching(S, t, L, P) {
      const [h, r] = head(S, S.area); heading(S, h, 'New teaching labs', t, 0, C.new); const [a, b] = S.split(r, 2, 40);
      S.popIn(a, prog(t, P(0, 1), 0.35), () => { S.card(a, { stroke: C.new }); const [n, w] = S.cut(S.inset(a, 30, 26), 0.66, 8, 'col'); S.text('6 cu ft', n, { size: 220, font: 'Sign' }); S.text(t > P(0, 2) ? 'flammable gas, any lab size' : 'flammable gas', w, { size: 64, color: C.dim, max: 2 }); });
      S.popIn(b, prog(t, L(1), 0.35), () => { S.card(b, { stroke: C.new }); const [g, w] = S.cut(S.inset(b, 30, 26), 0.6, 14, 'col'); S.split(g, 10, 12, 'row').forEach((q, k) => S.popIn(q, prog(t, L(1) + 0.3 + k * 0.07, 0.25), () => S.cylinder({ ...q, x: q.x - 8, w: q.w + 16 }, 0.8, t, C.new))); S.text(t > P(1, 1) ? '10 lecture bottles\nOther new labs: 25' : '10 lecture bottles', w, { size: 74, font: 'Sign', max: 2 }); });
    },
    volume(S, t, L, P) { const [a, b] = S.cut(S.area, S.portrait ? 0.56 : 0.45, 40); S.cylinder(S.inset(a, 20, 10), out(prog(t, 0.2, 1.8)) * 0.98, t, C.all); S.popIn(b, prog(t, 0.3, 0.35), () => { S.card(b, { stroke: C.all }); S.text('Water container capacity', S.inset(b, 36, 30), { size: 130, font: 'Sign', max: 3 }); }); },
    remember(S, t, L, P) { S.remember(S.area, t, 0, 'Start at 500, then add per 100', [{ big: '9.24 + 1.54', sub: 'Pre-existing, stops at 15.4', at: P(0, 1), color: C.pre }, { big: '12 + 2.4', sub: 'New, not a teaching lab', at: P(0, 2), color: C.new }], C.all); },
  },
  '4.6': {
    hook(S, t, L, P) { const p = prog(t, P(0, 1), 0.3); const q = S.inset(S.area, 40, 20); if (p < 1) { S.c.save(); S.c.globalAlpha = 1 - p; const [a, b] = S.cut(q, 0.55, 30); S.flame(S.inset(a, 60, 40), t, C.ban); S.text('How much is allowed?', b, { size: 140, font: 'Sign', max: 3 }); S.c.restore(); } S.popIn(q, p, () => { S.text('0', q, { size: S.portrait ? 900 : 760, font: 'Sign', color: C.ban, lh: 0.9 }); }); },
    scope(S, t, L, P) { const [a, b] = S.cut(S.area, S.portrait ? 0.62 : 0.6, 40); chipList(S, a, t, [{ text: 'Every non-production lab', at: 0 }, { text: 'Its chemical storage rooms', at: P(0, 1) }], C.all); S.popIn(b, prog(t, P(0, 2), 0.35), () => { S.card(b, { fill: C.ban }); S.text('4 groups banned', S.inset(b, 36, 24), { size: 150, font: 'Sign', color: C.dark, max: 2 }); }); },
    list(S, t, L, P) {
      const at = [L(0), L(1), L(2), L(4)], T = ['Explosives', 'Detonable materials', 'Class 4', 'Flammable gas below grade'], D = ['any explosive', 'some organic peroxides, pyrophorics, unstable reactives, water-reactives', 'oxidizers and unstable reactives', 'in any amount'];
      (S.portrait ? S.split(S.area, 4, 28, 'col') : S.grid(S.area, 2, 2, 30)).forEach((b, i) => S.popIn(b, prog(t, at[i] - 0.05, 0.35), () => { const now = i === 3 || t < at[i + 1] - 0.05; S.card(b, { stroke: now ? C.ban : C.line }); const [n, x] = S.cut(S.inset(b, 24, 18), 0.2, 22, 'row'); if (i === 2) S.text('4', n, { size: 200, font: 'Sign', color: C.ban }); else if (i === 3) below(S, n, t); else if (i === 0) burst(S, n, t); else { S.flame(S.inset(n, 14, 20), t); } const [u, v] = S.cut(x, 0.5, 4, 'col'); S.text(T[i], u, { size: 88, font: 'Sign', align: 'left', max: 2 }); S.text(i === 2 && t >= L(3) - 0.05 ? 'Class 3: limited. Class 4: zero.' : D[i], v, { size: 50, align: 'left', color: C.dim, max: 3, a: prog(t, at[i] + 0.35, 0.3) }); }));
    },
    flame(S, t, L, P) { const [a, b] = S.cut(S.area, S.portrait ? 0.56 : 0.48, 40); S.flame(S.inset(a, a.w * 0.2, a.h * 0.16), t); S.noSign(S.inset(a, 10), prog(t, P(0, 1), 0.7)); S.popIn(b, prog(t, P(0, 2) - 0.1, 0.35), () => { S.card(b, { stroke: C.ban }); const [u, v] = S.cut(S.inset(b, 34, 26), 0.6, 10, 'col'); S.text('No open flame to heat or distill', u, { size: 112, font: 'Sign', max: 3 }); S.text('flammable solids, liquids or gases', v, { size: 66, color: C.dim, max: 2, a: prog(t, P(0, 3), 0.3) }); }); },
    schools(S, t, L, P) { const [h, r] = head(S, S.area); heading(S, h, 'Pre-existing K-12 schools', t, 0, C.pre); chipList(S, r, t, [{ text: 'A longer banned list', at: P(0, 1), color: C.pre }, { text: 'Guncotton', at: P(0, 2), color: C.ban }, { text: 'Picrates', at: P(0, 2) + 0.7, color: C.ban }], C.pre); },
    remember(S, t, L, P) { const [a, b] = S.cut(S.area, S.portrait ? 0.7 : 0.62, 34, S.portrait ? 'col' : 'row'); chipList(S, a, t, ['Explosive', 'Detonable', 'Class 4', 'Flammable gas below grade'].map((x, i) => ({ text: x, at: i === 3 ? P(0, 2) : P(0, 1) + i * 0.55, color: C.ban })), C.ban); S.popIn(b, prog(t, L(1), 0.35), () => { S.card(b, { fill: C.ban }); S.text(S.portrait ? 'Always zero' : 'Always\nzero', S.inset(b, 36, 20), { size: 210, font: 'Sign', color: C.dark, max: 2 }); }); },
  },
};

// 1 drop = 1 gallon, drawn inside a 100 sq ft square.
function drops(S, b, n, p) {
  const [sq, tx] = S.cut(b, S.portrait ? 0.46 : 0.7, 24, S.portrait ? 'row' : 'col'), s = Math.min(sq.w, sq.h), q = { x: sq.x + (sq.w - s) / 2, y: sq.y + (sq.h - s) / 2, w: s, h: s };
  S.card(q, { fill: '#0B171F', stroke: C.dim, r: 12, lw: 5 }); const c = S.c; c.save(); c.fillStyle = C.liquid; for (let i = 0; i < Math.round(n * p); i++) { const col = i % 5, row = Math.floor(i / 5); c.beginPath(); c.arc(q.x + s * (0.14 + col * 0.18), q.y + s * (0.17 + row * 0.22), s * 0.066, 0, 7); c.fill(); } c.restore();
  const [u, v] = S.cut(tx, 0.58, 6, 'col'); S.text(`${n} gal`, u, { size: 150, font: 'Sign', a: p }); S.text('per 100 sq ft', v, { size: 60, color: C.dim, a: p });
}
function classScene(S, t, L, P, title, density, t1, t2, scale, noteAt) {
  const [h, r] = head(S, S.area); heading(S, h, title, t, 0, C.new); const [a, b] = S.split(r, 2, 40);
  S.popIn(a, prog(t, P(0, 1), 0.35), () => { S.card(a); drops(S, S.inset(a, 30, 26), density, out(prog(t, P(0, 1), 0.9))); });
  S.popIn(b, prog(t, L(1), 0.35), () => { S.card(b, { stroke: C.new }); const [top, foot] = noteAt ? S.cut(S.inset(b, 28, 20), 0.82, 6, 'col') : [S.inset(b, 28, 20), null]; S.split(top, 2, 26, 'row').forEach((q, i) => { const at = i ? P(1, 1) : P(1, 0) + 0.6, p = prog(t, at, 0.3), v = i ? t2 : t1; if (p <= 0) return; const [l, x] = S.cut(q, 0.2, 8, 'col'), [tk, n] = S.cut(x, 0.6, 8, 'col'); S.text(i ? '2-hour' : '1-hour', l, { size: 60, font: 'Sign', color: C.new, a: p }); const w = Math.min(tk.w * 0.8, 240); S.tank({ x: tk.x + (tk.w - w) / 2, y: tk.y, w, h: tk.h }, 0.9 * (v / scale) * out(prog(t, at, 0.7)), t); S.text(`${v} gal`, n, { size: 110, font: 'Sign', a: p }); }); if (foot) S.text('cabinets and safety cans counted', foot, { size: 50, color: C.dim, a: prog(t, noteAt, 0.3) }); });
}
// The bottom rows of Table D1, exactly as printed on page 101.
const D1 = [['7,000', 70, 70, 140, 140, 140], ['7,500', 75, 75, 150, 150, 150], ['8,000', 75, 80, 150, 150, 160], ['8,500', 75, 85, 150, 150, 170], ['9,000', 75, 90, 150, 150, 180], ['9,500', 75, 95, 150, 150, 190]];
const D1_TOP = [['1,000', 10, 10, 20, 20, 20], ['2,000', 20, 20, 40, 40, 40], ['3,000', 30, 30, 60, 60, 60], ['4,000', 40, 40, 80, 80, 80], ['5,000', 50, 50, 100, 100, 100], ['6,000', 60, 60, 120, 120, 120], ...D1.slice(0, 1), ...D1.slice(2, 3), ...D1.slice(4, 5)];
function d1Table(S, b, t, { rows, side, col, row, hit, pick }) {
  const data = rows === 9 ? D1_TOP : D1.slice(0, rows), sel = pick ? { c: [0, 1, 2, 3, 4, 5][pick[0] + 1], r: pick[1] - 1 } : null, c = S.c; const cw = [0.2, 0.15, 0.16, 0.16, 0.16, 0.17], x0 = [], W = b.w; cw.reduce((s, w, i) => (x0[i] = s, s + w), 0);
  const h1 = b.h * 0.1, h2 = b.h * 0.17, rh = (b.h - h1 - h2) / data.length; S.card(b, { r: 20, fill: C.bg2 });
  const on = at => (at === undefined ? 0 : prog(t, at, 0.3)); const cell = (i, y, w, h) => ({ x: b.x + x0[i] * W, y, w: w * W, h });
  const hl = (q, p, color) => { if (p > 0) { c.save(); c.globalAlpha *= p; S.card(q, { fill: color, r: 8 }); c.restore(); } };
  if (sel) { const inc = sel.c >= 3; hl({ x: b.x + (inc ? x0[3] : x0[1]) * W, y: b.y, w: (inc ? 0.49 : 0.31) * W, h: b.h }, on(side ?? -1) * 0.45, C.line); hl({ ...cell(sel.c, b.y + h1, cw[sel.c], b.h - h1) }, on(col ?? -1) * 0.55, C.new); hl({ x: b.x, y: b.y + h1 + h2 + sel.r * rh, w: W, h: rh }, on(row) * 0.45, C.new); }
  const T = (s, q, o = {}) => S.text(String(s), { x: q.x + 6, y: q.y + 2, w: q.w - 12, h: q.h - 4 }, { size: 50, font: 'Sign', ...o });
  T('EXCLUDE CABINET', { x: b.x + x0[1] * W, y: b.y, w: 0.31 * W, h: h1 }, { size: 46, color: C.dim }); T('INCLUDE CABINET', { x: b.x + x0[3] * W, y: b.y, w: 0.49 * W, h: h1 }, { size: 46, color: C.dim });
  ['Sq ft', 'Teach', 'Other', 'Teach', 'Other\n1 hr', 'Other\n2 hr'].forEach((s, i) => T(s, cell(i, b.y + h1, cw[i], h2), { size: 50, color: sel && sel.c === i && on(col ?? -1) > 0.5 ? C.ink : C.new }));
  data.forEach((r, k) => { const y = b.y + h1 + h2 + k * rh; c.save(); c.strokeStyle = C.line; c.lineWidth = 2; c.beginPath(); c.moveTo(b.x + 14, y); c.lineTo(b.x + W - 14, y); c.stroke(); c.restore(); r.forEach((v, i) => { const win = sel && sel.r === k && sel.c === i && on(hit) > 0; const q = cell(i, y, cw[i], rh); if (win) S.popIn(q, on(hit), () => { S.card({ x: q.x - 12, y: q.y - 10, w: q.w + 24, h: q.h + 20 }, { fill: C.pre, r: 14 }); T(v, { x: q.x - 8, y: q.y - 8, w: q.w + 16, h: q.h + 16 }, { size: 96, color: C.dark }); }); else T(v, q, { size: 62, color: i ? C.ink : C.dim }); }); });
}
function growth(S, t, L, P) {
  const a = S.area, c = S.c, [h, r] = head(S, a); heading(S, h, 'Flammable gas limit (cu ft)', t, 0); const g = { x: r.x + 110, y: r.y + 10, w: r.w - 130, h: r.h - 100 }, X = s => g.x + g.w * (s - 400) / 800, Y = v => g.y + g.h * (1 - v / 30);
  c.save(); c.strokeStyle = C.line; c.lineWidth = 5; c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(g.x, g.y + g.h); c.lineTo(g.x + g.w, g.y + g.h); c.stroke(); c.restore();
  [500, 700, 900, 1100].forEach(s => S.text(s.toLocaleString('en-US'), { x: X(s) - 90, y: g.y + g.h + 8, w: 180, h: 46 }, { size: 42, color: C.dim })); S.text('sq ft', { x: r.x, y: g.y + g.h + 8, w: 110, h: 46 }, { size: 40, color: C.dim, align: 'left' }); [10, 20].forEach(v => S.text(String(v), { x: r.x, y: Y(v) - 26, w: 96, h: 52 }, { size: 42, color: C.dim, align: 'right' }));
  const end = t < P(1, 0) ? lerp(500, 800, out(prog(t, 0.4, P(1, 0) - 0.6))) : t < L(2) ? lerp(800, 900, prog(t, P(1, 0), 0.8)) : lerp(900, 1190, prog(t, L(2), 2.2));
  const line = (f, col) => { c.save(); c.strokeStyle = col; c.lineWidth = 14; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(X(400), Y(f(500))); for (let s = 500; s <= end; s += 5) c.lineTo(X(s), Y(f(s))); c.lineTo(X(end), Y(f(end))); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(X(end), Y(f(end)), 16, 0, 7); c.fill(); c.restore(); };
  const fn = s => 12 + 2.4 * (s - 500) / 100, fp = s => Math.min(15.4, 9.24 + 1.54 * (s - 500) / 100); line(fn, C.new); line(fp, C.pre);
  const lab = (s, x, y, w, col, p, size = 62) => p > 0 && S.text(s, { x, y, w, h: 76 }, { size, font: 'Sign', color: col, a: p, align: 'left' });
  lab('New: +2.4 per 100', X(400) + 24, Y(26), g.w * 0.62, C.new, prog(t, P(0, 1) + 0.9, 0.3)); lab('Pre-existing: +1.54 per 100', X(400) + 24, Y(5.4), X(900) - X(400) - 48, C.pre, prog(t, P(0, 1), 0.3) * (1 - prog(t, P(1, 2) - 0.2, 0.2))); lab('Stops at 15.4 cu ft', X(400) + 24, Y(5.4), g.w * 0.9, C.pre, prog(t, P(1, 2) - 0.1, 0.25), 74);
  if (t > P(1, 0)) { c.save(); c.setLineDash([12, 14]); c.strokeStyle = C.pre; c.lineWidth = 5; c.globalAlpha = prog(t, P(1, 0), 0.4); c.beginPath(); c.moveTo(X(900), g.y + g.h); c.lineTo(X(900), Y(15.4)); c.stroke(); c.restore(); }
}
function below(S, b, t) { const c = S.c, gy = b.y + b.h * 0.34; S.cylinder({ x: b.x + b.w * 0.1, y: gy + 14, w: b.w * 0.8, h: b.h * 0.6 }, 0.8, t, C.ban); c.save(); c.strokeStyle = C.ink; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(b.x, gy); c.lineTo(b.x + b.w, gy); c.stroke(); c.restore(); }
function burst(S, b, t) { const c = S.c, r = Math.min(b.w, b.h) / 2, k = 0.92 + 0.08 * Math.sin(t * 9); c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); for (const [m, col] of [[1, C.ban], [0.6, C.pre]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, q = r * m * k * (i % 2 ? 0.62 : 1); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); } c.restore(); }
// A small lab building with a shared flammable liquid level.
function building(S, b, t, level) {
  const c = S.c, w = Math.min(b.w * 0.86, b.h * 1.1), x = b.x + (b.w - w) / 2, roof = b.h * 0.2; c.save(); c.fillStyle = C.line; c.beginPath(); c.moveTo(x - w * 0.05, b.y + roof); c.lineTo(x + w / 2, b.y); c.lineTo(x + w * 1.05, b.y + roof); c.closePath(); c.fill(); c.restore();
  S.tank({ x, y: b.y + roof + 8, w, h: b.h - roof - 8 }, level, t);
}
