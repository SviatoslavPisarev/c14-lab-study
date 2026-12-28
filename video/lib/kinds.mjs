// Scenes drawn from data. A scene in videos.json has a "draw" object: its kind picks a function here,
// and every "at" names the spoken phrase that brings a part in ("line.phrase", with an optional "+seconds").
// Everything has a portrait and a landscape layout. Parts wait in outline until their phrase is spoken.
import fs from 'node:fs';
import { Path2D } from '@napi-rs/canvas';
import { C, prog, out, lerp, clamp } from './draw.mjs';

const read = f => JSON.parse(fs.readFileSync(new URL('../../content/' + f, import.meta.url), 'utf8'));
const icons = Object.fromEntries(Object.entries(read('icons.json')).map(([k, d]) => [k, new Path2D(d)])), placards = read('placards.json');
const COLORS = { pre: C.pre, new: C.new, all: C.all, ban: C.ban, ink: C.ink, health: '#64ABF8', fire: C.ban, instability: '#FFE04A' };
const GOOD = '#8BDD8B', PAPER = '#F6F3EA', RED = '#C8202B';

// Building blocks --------------------------------------------------------
function heading(S, b, str, t, color = C.ink) {
  const p = out(prog(t, -0.1, 0.35)); S.c.save(); S.c.translate(0, (1 - p) * 30); S.text(str, b, { size: S.portrait ? 96 : 92, font: 'Sign', color, a: p, max: 2 }); S.c.restore();
}
const titled = (S, d, t) => { if (!d.title) return S.area; const [h, r] = S.cut(S.area, S.portrait ? 0.15 : 0.18, 26, 'col'); heading(S, h, d.title, t); return r; };
function glyph(S, name, b, color, a = 1) {
  const c = S.c, s = Math.min(b.w, b.h) / 24; c.save(); c.globalAlpha *= a; c.translate(b.x + b.w / 2 - 12 * s, b.y + b.h / 2 - 12 * s); c.scale(s, s); c.fillStyle = color; c.fill(icons[name]); c.restore();
}
const square = (b, k = 1) => { const s = Math.min(b.w, b.h) * k; return { x: b.x + (b.w - s) / 2, y: b.y + (b.h - s) / 2, w: s, h: s }; };
function strokePath(S, points, p, color, lw) { // draws a line of points up to share p of its length
  if (p <= 0) return; const c = S.c, seg = points.slice(1).map((q, i) => Math.hypot(q[0] - points[i][0], q[1] - points[i][1])); let left = seg.reduce((a, b) => a + b, 0) * p;
  c.save(); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(...points[0]);
  for (let i = 0; i < seg.length && left > 0; i++) { const k = Math.min(1, left / seg[i]); c.lineTo(lerp(points[i][0], points[i + 1][0], k), lerp(points[i][1], points[i + 1][1], k)); left -= seg[i]; }
  c.stroke(); c.restore();
}
const tick = (S, b, p, color = GOOD) => strokePath(S, [[b.x + b.w * 0.16, b.y + b.h * 0.54], [b.x + b.w * 0.42, b.y + b.h * 0.78], [b.x + b.w * 0.86, b.y + b.h * 0.24]], out(p), color, b.w * 0.14);
const cross = (S, b, p, color = C.ban) => { strokePath(S, [[b.x + b.w * 0.18, b.y + b.h * 0.18], [b.x + b.w * 0.82, b.y + b.h * 0.82]], out(clamp(p * 2)), color, b.w * 0.14); strokePath(S, [[b.x + b.w * 0.82, b.y + b.h * 0.18], [b.x + b.w * 0.18, b.y + b.h * 0.82]], out(clamp(p * 2 - 1)), color, b.w * 0.14); };
function badge(S, b, yes, p) { S.popIn(b, p, () => { const c = S.c; c.save(); c.fillStyle = yes ? GOOD : C.ban; c.beginPath(); c.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, 7); c.fill(); c.restore(); (yes ? tick : cross)(S, square(b, 0.62), 1, C.dark); }); }

// An icon that waits dimmed, then lights up (q goes from 0 to 1). A few of them move.
function icon(S, name, b, t, color, q = 1) {
  const c = S.c, z = square(b, 0.94); c.save(); c.globalAlpha *= lerp(0.28, 1, q);
  if (name === 'flame' && q > 0) S.flame({ x: z.x + z.w * 0.1, y: z.y, w: z.w * 0.8, h: z.h * 0.96 }, t, color === C.ban ? color : C.liquid);
  else if (name === 'clock') {
    const r = z.w / 2 * 0.9, cx = z.x + z.w / 2, cy = z.y + z.h / 2, turn = q * (t % 60); c.strokeStyle = color; c.lineWidth = r * 0.16; c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, r * 0.92, 0, 7); c.stroke();
    for (const [len, a] of [[0.62, turn * 1.6 - 1.57], [0.4, turn * 0.13 - 0.4]]) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r * len, cy + Math.sin(a) * r * len); c.stroke(); }
  } else if (name === 'check') { if (q > 0) tick(S, z, q, color === C.ink ? GOOD : color); else tick(S, z, 1, C.dim); }
  else if (name === 'cross') { if (q > 0) cross(S, z, q); else cross(S, z, 1, C.dim); }
  else glyph(S, name, { ...z, y: z.y + Math.sin(t * 2.1) * z.h * 0.014 * q }, q > 0 ? color : C.dim);
  c.restore();
}
// A card that waits in outline and lights up when its phrase is spoken.
function slot(S, b, t, i, at, { color = C.line, fill = C.card } = {}, draw) {
  S.popIn(b, prog(t, i * 0.09 - 0.35, 0.35), () => {
    const q = prog(t, at - 0.05, 0.3), c = S.c, k = 1 + 0.035 * Math.sin(Math.PI * q);
    c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(k, k); c.translate(-b.x - b.w / 2, -b.y - b.h / 2);
    S.card(b, { stroke: q > 0 ? color : C.line, fill, a: lerp(0.62, 1, q) }); draw(q); c.restore();
  });
}
// Several texts under each other, sized together and centered as one block.
function stack(S, b, parts, a, align = 'center', gap = 14) {
  const c = S.c, height = (x, k) => { c.font = `${Math.round(x.size * k)}px ${x.font ?? 'BodyBold'}`; const l = S.wrap(x.str, b.w); return l.length > (x.max ?? 3) || Math.max(...l.map(y => c.measureText(y).width)) > b.w ? 1e9 : l.length * Math.round(x.size * k) * 1.12; };
  let k = 1; c.save(); while (k > 0.3 && parts.reduce((n, x) => n + height(x, k), gap * (parts.length - 1)) > b.h) k -= 0.03; const hs = parts.map(x => height(x, k)); c.restore();
  let y = b.y + (b.h - hs.reduce((n, h) => n + h, gap * (parts.length - 1))) / 2; parts.forEach((x, i) => { S.text(x.show ?? x.str, { x: b.x, y, w: b.w, h: hs[i] + 2 }, { size: Math.round(x.size * k), font: x.font ?? 'BodyBold', color: x.color, a: x.a ?? a, align, max: x.max ?? 3 }); y += hs[i] + gap; });
}
// "Blue 4: can be lethal" becomes a colored name with the rest under it.
function words(S, str, b, color, a, { size = 96, align = 'center' } = {}) {
  const i = str.indexOf(': '), rest = str.slice(i + 2); if (i < 0) return S.text(str, b, { size, font: 'Sign', a, align, max: 3 });
  stack(S, b, [{ str: str.slice(0, i), size: size * 1.1, font: 'Sign', color, max: 2 }, { str: rest[0].toUpperCase() + rest.slice(1), size: size * 0.7 }], a, align);
}
const countUp = (str, q) => { const m = /^(\d{1,3}(?:,\d{3})*)(?![\d.,/])(.*)$/s.exec(str); if (!m || q >= 1) return str; const n = +m[1].replaceAll(',', ''); return n < 10 ? str : Math.round(n * out(q)).toLocaleString('en-US') + m[2]; };
const latest = (t, times) => times.reduce((best, a, i) => (a <= t + 0.05 && a >= (times[best] ?? -9) ? i : best), -1);

// Kinds ------------------------------------------------------------------
const kinds = {
  stat(S, t, d, at, accent) {
    const r = titled(S, d, t), n = d.items.length, times = d.items.map(x => at(x.at)), now = latest(t, times);
    S.split(r, n, 34).forEach((b, i) => { const x = d.items[i], col = COLORS[x.color] ?? accent; slot(S, b, t, i, times[i], { color: x.color || i === now ? col : C.line }, q => {
stack(S, S.inset(b, 34, S.portrait && n > 2 ? 18 : 30), [{ str: x.big, show: countUp(x.big, prog(t, times[i], 0.6)), size: n === 1 ? 330 : 230, font: 'Sign', color: col, max: 2 }, ...(x.label ? [{ str: x.label, size: n === 1 ? 88 : 72, a: lerp(0.45, 1, q) }] : [])], q, 'center', n === 1 ? 24 : 6);
    }); });
  },
  cards(S, t, d, at, accent) {
    const r = titled(S, d, t), n = d.items.length, times = d.items.map(x => at(x.at)), now = latest(t, times), rows = S.portrait && n >= 2;
    S.split(r, n, 34).forEach((b, i) => { const x = d.items[i], col = COLORS[x.color] ?? (x.mark === 'no' ? C.ban : x.mark === 'yes' ? GOOD : accent); slot(S, b, t, i, times[i], { color: x.color || x.mark || i === now ? col : C.line }, q => {
      const z = S.inset(b, 34, 26), [ic, tx] = rows ? S.cut(z, 0.31, 32, 'row') : S.cut(z, n === 1 ? 0.62 : 0.56, 18, S.portrait || n > 1 ? 'col' : 'row');
      if (x.mark === 'no') { icon(S, x.icon, square(ic, 0.58), t, C.ink, q); S.noSign(square(ic, 0.98), prog(t, times[i], 0.5)); }
      else icon(S, x.icon, ic, t, col, q);
      if (x.mark === 'yes') { const s = Math.min(ic.w, ic.h) * 0.3, m = square(ic); badge(S, { x: m.x + m.w - s, y: m.y + m.h - s, w: s, h: s }, true, prog(t, times[i] + 0.2, 0.3)); }
      words(S, x.text, tx, col, q, { size: n === 1 ? 124 : 96, align: rows ? 'left' : 'center' });
    }); });
  },
  versus(S, t, d, at, accent) {
    const times = d.sides.map(x => at(x.at)), pickAt = d.pick ? at(d.pick.at) : 1e9, p = prog(t, pickAt, 0.35), gap = d.pick?.cross ? (S.portrait ? 60 : 120) : 40, cells = S.split(titled(S, d, t), 2, gap);
    cells.forEach((b, i) => { const x = d.sides[i], col = COLORS[x.color] ?? accent, chosen = p > 0 && d.pick.i === i, lost = p > 0 && d.pick.i !== undefined && !chosen; S.c.save(); if (lost) S.c.globalAlpha = lerp(1, 0.45, p);
      slot(S, b, t, i, times[i], { color: chosen ? GOOD : col }, q => {
        const z = S.inset(b, 36, 28), [ic, tx] = S.portrait ? S.cut(z, 0.34, 34, 'row') : S.cut(z, x.text ? 0.46 : 0.64, 18, 'col'), al = S.portrait ? 'left' : 'center'; icon(S, x.icon, ic, t, col, q);
        if (!x.text) return S.text(x.title, tx, { size: 140, font: 'Sign', color: col, a: q, align: al, max: 3 });
        stack(S, tx, [{ str: x.title, size: 122, font: 'Sign', color: col, max: 2 }, { str: x.text, size: 70 }], q, al);
      }); S.c.restore(); if (chosen) { const s = 120; badge(S, { x: b.x + b.w - s * 0.9, y: b.y - s * 0.1, w: s, h: s }, true, p); } });
    if (d.pick?.cross && p > 0) { const s = S.portrait ? 260 : 300, b = { x: S.area.x + S.area.w / 2 - s / 2, y: S.area.y + S.area.h / 2 - s / 2, w: s, h: s }; S.popIn(b, p, () => { const c = S.c; c.save(); c.fillStyle = C.bg; c.beginPath(); c.arc(b.x + s / 2, b.y + s / 2, s / 2, 0, 7); c.fill(); c.strokeStyle = C.ban; c.lineWidth = 14; c.stroke(); c.restore(); cross(S, square(b, 0.66), prog(t, pickAt + 0.05, 0.4)); }); }
  },
  steps(S, t, d, at, accent) {
    const r = titled(S, d, t), n = d.items.length, times = d.items.map(x => at(x.at)), now = latest(t, times), cells = S.split(r, n, S.portrait ? 28 : 34), rad = S.portrait ? Math.min(74, cells[0].h * 0.3) : 74;
    const mid = b => (S.portrait ? [b.x + 34 + rad, b.y + b.h / 2] : [b.x + b.w / 2, b.y + 44 + rad]);
    cells.forEach((b, i) => { const lit = i === now, x = d.items[i]; slot(S, b, t, i, times[i], { color: lit ? accent : C.line }, q => {
      const [cx, cy] = mid(b), c = S.c; c.save(); c.fillStyle = q > 0 ? accent : C.line; c.beginPath(); c.arc(cx, cy, rad, 0, 7); c.fill(); c.restore(); S.text(String(i + 1), { x: cx - rad, y: cy - rad, w: rad * 2, h: rad * 2 }, { size: rad * 1.25, font: 'Sign', color: C.dark });
      const box = S.portrait ? { x: cx + rad + 34, y: b.y + 18, w: b.x + b.w - 30 - (cx + rad + 34), h: b.h - 36 } : { x: b.x + 24, y: cy + rad + 24, w: b.w - 48, h: b.y + b.h - 28 - (cy + rad + 24) }; S.text(x.text, box, { size: S.portrait ? 96 : n > 3 ? 88 : 104, font: 'Sign', a: q, align: S.portrait ? 'left' : 'center', max: 4 });
    }); });
    if (d.order) for (let i = 0; i < n - 1; i++) { const p = out(prog(t, times[i + 1] - 0.25, 0.3)), [a, b] = [cells[i], cells[i + 1]]; S.portrait ? S.arrow(mid(a)[0], a.y + a.h - 10, mid(a)[0], b.y + 8, p, accent, 8) : S.arrow(a.x + a.w - 14, mid(a)[1], b.x + 12, mid(a)[1], p, accent, 8); }
  },
  remember(S, t, d, at, accent) { S.remember(S.area, t, -0.2, d.title, d.items.map(x => ({ big: x.big, sub: x.sub || undefined, at: at(x.at), color: COLORS[x.color] })), accent); },
  chips(S, t, d, at, accent) {
    const n = d.items.length, endAt = d.result ? at(d.result.at) : 1e9, e = out(prog(t, endAt - 0.1, 0.45)); let r = titled(S, d, t);
    if (!S.portrait && n < 5) { const h = Math.min(r.h, 360); r = { ...r, y: r.y + (r.h - h) / 2, h }; }
    const cells = S.portrait ? (n > 3 ? S.grid(r, 2, Math.ceil(n / 2), 34) : S.split(r, n, 34, 'col')) : n > 4 ? S.grid(r, Math.ceil(n / 2), 2, 34) : S.split(r, n, 34, 'row'), mx = S.area.x + S.area.w / 2, my = S.area.y + S.area.h / 2;
    cells.slice(0, n).forEach((b, i) => { if (e >= 1) return; const x = d.items[i], col = COLORS[x.color] ?? accent, c = S.c; c.save(); c.globalAlpha *= 1 - e; c.translate((mx - b.x - b.w / 2) * e, (my - b.y - b.h / 2) * e);
      slot(S, b, t, i, at(x.at), { color: col }, q => S.text(x.text, S.inset(b, 28, 18), { size: 128, font: 'Sign', color: x.color ? col : C.ink, a: q, max: 3 })); c.restore(); });
    if (d.result) { const b = S.inset(S.area, S.portrait ? 60 : 260, S.portrait ? 260 : 90); S.popIn(b, prog(t, endAt + 0.1, 0.4), () => { S.card(b, { fill: accent, r: 40 }); S.text(d.result.text, S.inset(b, 50, 40), { size: 420, font: 'Sign', color: C.dark, max: 2 }); }); }
  },
  timeline(S, t, d, at, accent) {
    const P = S.portrait, a = S.area, mark = prog(t, at(d.at), 0.4), sides = [[d.before, C.pre], [d.after, C.new]], m = P ? { x: a.x, y: a.y + a.h / 2 - 80, w: a.w, h: 160 } : { x: a.x + a.w / 2 - 260, y: a.y, w: 520, h: 150 };
    const cells = P ? [{ ...a, h: a.h / 2 - 110 }, { ...a, y: a.y + a.h / 2 + 110, h: a.h / 2 - 110 }] : S.split({ ...a, y: a.y + 230, h: a.h - 230 }, 2, 60, 'row'), y = a.y + 190;
    if (P) S.arrow(a.x + a.w / 2, cells[0].y + cells[0].h, a.x + a.w / 2, cells[1].y - 6, prog(t, -0.3, 0.5), C.dim, 10); else { S.arrow(a.x, y, a.x + a.w, y, prog(t, -0.3, 0.7), C.dim, 10); strokePath(S, [[a.x + a.w / 2, y], [a.x + a.w / 2, a.y + a.h - 30]], out(mark), accent, 8); }
    sides.forEach(([x, col], i) => { const color = COLORS[x.color] ?? (d.plain ? accent : col); slot(S, cells[i], t, i, at(x.at), { color }, q => stack(S, S.inset(cells[i], 36, 28), [{ str: x.title, size: 130, font: 'Sign', color }, ...(x.sub ? [{ str: x.sub, size: 76 }] : [])], q)); });
    S.popIn(m, mark, () => { S.card(m, { fill: accent, r: 24 }); S.text(d.mark, S.inset(m, 30, 14), { size: 120, font: 'Sign', color: C.dark, max: 1 }); });
  },
  regulator(S, t, d, at) {
    const P = S.portrait, a = S.area, X = v => a.x + v, Y = v => a.y + v, c = S.c, ask = d.ask ? prog(t, at(d.ask), 0.35) : 0, y = P ? 470 : 330;
    const cyl = P ? { x: X(40), y: Y(y + 40), w: 330, h: a.h - y - 40 } : { x: X(60), y: Y(y + 20), w: 300, h: a.h - y - 20 }, cx = cyl.x + cyl.w / 2, g = P ? [[X(420), Y(210), 180], [X(790), Y(210), 150]] : [[X(520), Y(170), 160], [X(910), Y(170), 160]], end = P ? X(900) : X(1120);
    S.cylinder(cyl, 0.75, t, C.all); // valve, regulator body and hose
    strokePath(S, [[cx, Y(y + 60)], [cx, Y(y)], [end, Y(y)], ...(P ? [[end, Y(y + 90)], [X(935), Y(y + 135)]] : [[X(1200), Y(y + 50)]])], 1, C.dim, 26);
    [[d.container, C.pre, 0.78], [d.delivery, C.new, 0.32]].forEach(([when, col, v], i) => { const [gx, gy, r] = g[i], on = when ? prog(t, at(when), 0.4) : 1, hot = when && on > 0; strokePath(S, [[gx, gy + r], [gx, Y(y)]], 1, C.dim, 24);
      c.save(); c.fillStyle = '#0B171F'; c.beginPath(); c.arc(gx, gy, r, 0, 7); c.fill(); c.strokeStyle = hot ? col : C.dim; c.lineWidth = hot ? 18 : 12; c.stroke(); c.strokeStyle = C.dim; c.lineWidth = 6; for (let k = 0; k <= 8; k++) { const q = 2.36 + k * 0.589; c.beginPath(); c.moveTo(gx + Math.cos(q) * r * 0.78, gy + Math.sin(q) * r * 0.78); c.lineTo(gx + Math.cos(q) * r * 0.9, gy + Math.sin(q) * r * 0.9); c.stroke(); }
      const q = 2.36 + 4.71 * (v * out(prog(t, -0.2, 0.9)) + Math.sin(t * 5 + i) * 0.006); c.strokeStyle = hot || !when ? C.ink : C.dim; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + Math.cos(q) * r * 0.66, gy + Math.sin(q) * r * 0.66); c.stroke(); c.restore();
      if (when) { const b = P ? { x: X(430), y: Y(650 + i * 270), w: 522, h: 236 } : { x: X(i ? 1120 : 480), y: Y(420), w: 600, h: 250 }; slot(S, b, t, i, at(when), { color: col }, q2 => S.text(i ? 'Your system' : 'The container', S.inset(b, 26, 18), { size: 116, font: 'Sign', color: col, a: q2, max: 2 })); } });
    if (d.ask) { const b = P ? { x: X(430), y: Y(620), w: 500, h: 520 } : { x: X(1290), y: Y(60), w: 450, h: 600 }; S.popIn(b, ask, () => S.text('?', b, { size: 620, font: 'Sign', color: C.ban, lh: 0.9 })); }
  },
  signs(S, t, d, at) {
    const n = d.items.length; S.split(S.area, n, 50).forEach((b, i) => { const x = d.items[i], col = COLORS[x.color], when = at(x.at), text = x.color === 'ink' ? C.dark : RED, [l, z] = x.label ? S.cut(b, n > 1 && S.portrait ? 0.2 : 0.16, 18, 'col') : [null, S.inset(b, S.portrait ? 0 : 200, S.portrait ? 200 : 40)];
      if (l) S.text(x.label, l, { size: 88, font: 'Sign', color: col, a: lerp(0.5, 1, prog(t, when, 0.3)), max: 2 });
      const p = prog(t, when - 0.05, 0.35); if (p < 1) S.card(z, { fill: null, stroke: C.line, a: 1 - p });
      S.popIn(z, p, () => { S.card(z, { fill: PAPER, r: 22 }); S.card(S.inset(z, 16), { fill: null, stroke: text, r: 14, lw: 8 }); stack(S, S.inset(z, 56, 40), [{ str: x.big, size: 230, font: 'Sign', color: text, max: 2 }, { str: x.small, size: x.even ? 190 : 120, font: 'Sign', color: text }], 1); }); });
  },
  pipe(S, t, d, at, accent) {
    const P = S.portrait, a = S.area, X = v => a.x + v, Y = v => a.y + v, ends = d.ends.map(at), routes = P ? [[[476, 250], [476, 620], [210, 620], [210, 850]], [[476, 620], [742, 620], [742, 850]]] : [[[330, 350], [860, 350], [860, 170], [1260, 170]], [[860, 350], [860, 530], [1260, 530]]];
    routes.forEach(r => { const q = r.map(([x, y]) => [X(x), Y(y)]); strokePath(S, q, out(prog(t, -0.2, 0.8)), C.line, 54); strokePath(S, q, out(prog(t, -0.2, 0.8)), C.dim, 34); });
    const c = S.c; c.save(); c.fillStyle = accent; for (const r of routes) { const seg = r.slice(1).map((q, i) => Math.hypot(q[0] - r[i][0], q[1] - r[i][1])), len = seg.reduce((x, y) => x + y, 0); for (let k = 0; k < 5; k++) { let s = ((t * 170 + k * len / 5) % len); let i = 0; while (s > seg[i]) s -= seg[i++]; const f = s / seg[i]; c.beginPath(); c.arc(X(lerp(r[i][0], r[i + 1][0], f)), Y(lerp(r[i][1], r[i + 1][1], f)), 10, 0, 7); c.fill(); } } c.restore();
    const src = P ? { x: X(376), y: Y(0), w: 200, h: 260 } : { x: X(60), y: Y(170), w: 280, h: 360 }; S.card(src, { fill: C.card, stroke: C.dim }); S.cylinder(S.inset(src, 24, 20), 0.8, t, accent);
    const outs = P ? [{ x: X(90), y: Y(850), w: 240, h: 130 }, { x: X(622), y: Y(850), w: 240, h: 130 }] : [{ x: X(1260), y: Y(100), w: 200, h: 140 }, { x: X(1260), y: Y(460), w: 200, h: 140 }]; outs.forEach(b => { S.card(b, { stroke: C.dim }); S.text('Outlet', S.inset(b, 16, 10), { size: 72, font: 'Sign' }); });
    const tag = (b, when) => { const p = prog(t, when, 0.35); if (p < 1) S.card(b, { fill: null, stroke: C.line, r: 16, a: 1 - p }); S.popIn(b, p, () => { S.card(b, { fill: PAPER, r: 16 }); S.text(d.label, S.inset(b, 14, 6), { size: 96, font: 'Sign', color: C.dark, max: 1 }); }); };
    if (P) { tag({ x: X(310), y: Y(380), w: 332, h: 120 }, ends[0]); tag({ x: X(20), y: Y(1010), w: 380, h: 120 }, ends[1]); tag({ x: X(552), y: Y(1010), w: 380, h: 120 }, ends[1] + 0.25); } else { tag({ x: X(430), y: Y(290), w: 340, h: 120 }, ends[0]); tag({ x: X(1490), y: Y(110), w: 250, h: 120 }, ends[1]); tag({ x: X(1490), y: Y(470), w: 250, h: 120 }, ends[1] + 0.25); }
  },
  pool(S, t, d, at) {
    const a = S.area, lit = prog(t, at(d.at), 0.4), c = S.c, w = a.w * (S.portrait ? 0.86 : 0.6), x = a.x + (S.portrait ? (a.w - w) / 2 : 0), top = a.y + a.h * 0.72, dish = { x, y: top, w, h: a.h * 0.26 };
    vapor(S, { x: x + w * 0.06, y: a.y + a.h * 0.5, w: w * 0.88, h: a.h * 0.22 }, t, 1);
    c.save(); c.globalAlpha = lerp(1, 1, lit); for (let i = 0; i < 5; i++) S.flame({ x: x + w * (0.06 + i * 0.176), y: a.y + a.h * (i % 2 ? 0.1 : 0.02), w: w * 0.18, h: a.h * (i % 2 ? 0.4 : 0.48) }, t + i * 0.7); c.restore();
    S.tank(dish, 0.82, t, '#4E89A8'); S.text('Liquid', S.inset(dish, 40, 30), { size: 110, font: 'Sign' });
    const b = S.portrait ? { x: a.x + a.w * 0.14, y: a.y + a.h * 0.53, w: a.w * 0.72, h: 170 } : { x: x + w + 60, y: a.y + 60, w: a.w - w - 60, h: a.h * 0.5 }; S.popIn(b, lit, () => { S.card(b, { fill: C.pre }); S.text('The vapor burns', S.inset(b, 30, 16), { size: 150, font: 'Sign', color: C.dark, max: 2 }); });
  },
  thermo(S, t, d, at) {
    const P = S.portrait, a = S.area, spark = at(d.spark), lower = at(d.lower), [l, r] = S.cut(a, P ? 0.36 : 0.3, 50, 'row'), c = S.c, drop = out(prog(t, lower, 0.7)), flash = lerp(0.66, 0.34, drop);
    const level = t < lower ? lerp(0.08, 0.66, prog(t, 0.2, Math.max(0.6, spark - 0.1))) : lerp(0.66, 0.34, drop), tw = P ? 120 : 110, tube = { x: l.x + l.w * 0.5 - tw / 2, y: l.y + 10, w: tw, h: l.h - 150 }, bulb = [tube.x + tw / 2, l.y + l.h - 90];
    c.save(); c.fillStyle = '#0B171F'; c.strokeStyle = C.dim; c.lineWidth = 10; c.beginPath(); c.roundRect(tube.x, tube.y, tw, tube.h + 30, tw / 2); c.fill(); c.stroke(); c.beginPath(); c.arc(...bulb, 88, 0, 7); c.fill(); c.stroke(); c.fillStyle = C.ban; c.beginPath(); c.arc(...bulb, 68, 0, 7); c.fill(); const top = tube.y + tube.h * (1 - level); c.beginPath(); c.roundRect(tube.x + 28, top, tw - 56, bulb[1] - top, 26); c.fill(); c.restore();
    const [f, dish] = S.cut(r, 0.72, 16, 'col'), lit = prog(t, spark, 0.35), fy = tube.y + tube.h * (1 - flash); S.tank({ ...dish, h: dish.h - 10 }, 0.75, t, '#4E89A8'); vapor(S, { x: r.x + 30, y: f.y + f.h * 0.35, w: r.w - 60, h: f.h * 0.63 }, t, clamp(level * 1.6));
    if (lit > 0) { const k = lerp(0.75, 1, drop); c.save(); c.globalAlpha *= lit; S.flame({ x: r.x + r.w * (0.5 - 0.3 * k), y: f.y + f.h * (1 - 0.8 * k), w: r.w * 0.6 * k, h: f.h * 0.76 * k }, t); c.restore(); strokePath(S, [[tube.x - 40, fy], [tube.x + tw + 40, fy]], out(lit), C.pre, 12); }
    const b = { x: r.x, y: r.y + 10, w: r.w, h: P ? 200 : 150 }; S.popIn(b, lit * (1 - prog(t, lower - 0.1, 0.1)), () => { S.card(b, { fill: C.pre }); S.text('Flash point', S.inset(b, 24, 14), { size: 140, font: 'Sign', color: C.dark, max: 1 }); });
    S.popIn(b, prog(t, lower, 0.35), () => { S.card(b, { fill: C.ban }); S.text(t < at(d.easy) - 0.05 ? 'Lower' : 'Lower: easier to light', S.inset(b, 24, 14), { size: 130, font: 'Sign', color: C.dark, max: 1 }); });
  },
  ladder(S, t, d, at) {
    const r = titled(S, d, t), n = d.items.length, ramp = ['#FF6B5B', '#F9924E', '#FFB627', '#9CCB86', '#A8CDEA'];
    const cells = S.portrait ? S.split(r, n, 22, 'col').map((b, i) => ({ ...b, w: b.w * (1 - i * 0.09) })) : S.split(r, n, 26, 'row').map((b, i) => { const k = i * 0.11; return { ...b, y: b.y + b.h * k, h: b.h * (1 - k) }; });
    cells.forEach((b, i) => { const x = d.items[i], col = ramp[Math.round(i * 4 / (n - 1))]; slot(S, b, t, i, at(x.at), { color: col }, q => {
      if (q > 0) S.card(b, { fill: col, a: q }); const z = S.inset(b, 28, 16), [u, v] = x.sub ? S.cut(z, S.portrait ? 0.4 : 0.52, 14, S.portrait ? 'row' : 'col') : [z]; S.text(x.text, u, { size: S.portrait ? 130 : 150, font: 'Sign', color: C.dark, a: q, align: S.portrait ? 'left' : 'center', max: 2 }); if (x.sub) S.text(x.sub, v, { size: S.portrait ? 66 : 62, color: C.dark, a: q, align: S.portrait ? 'right' : 'center', max: 3 });
    }); });
  },
  diamond(S, t, d, at) {
    const list = d.names ? ['Health', 'Fire', 'Instability', 'Special hazards'] : d.meaning, [z, side] = list ? S.cut(S.area, S.portrait ? 0.6 : 0.42, 40) : [S.area], b = square(z), c = S.c, h = b.w / 4, m = [b.x + b.w / 2, b.y + b.h / 2], start = at(d.at ?? '-1');
    const parts = [['health', '#2F77BD', '#fff', -1, 0], ['fire', '#D3222A', '#fff', 0, -1], ['instability', '#FFD800', '#111', 1, 0], ['special', '#fff', '#111', 0, 1]], times = d.lit ? d.lit.map(at) : parts.map((_, i) => start + i * 0.12), now = latest(t, times);
    S.popIn(b, prog(t, Math.min(start, 0) - 0.35, 0.4), () => parts.forEach(([key, fill, ink, dx, dy], i) => { const q = prog(t, times[i], 0.3), x = m[0] + dx * h, y = m[1] + dy * h, k = d.lit && i === now && !d.names ? 1.06 : 1, s = (h - 6) * k; c.save(); c.globalAlpha *= d.lit ? lerp(0.32, 1, q) : lerp(0.15, 1, q); c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = C.dark; c.lineWidth = 6; c.stroke(); c.restore();
      const v = d[key]; if (v) { S.text(v, { x: x - h * 0.6, y: y - h * 0.5, w: h * 1.2, h }, { size: h * 0.95, font: 'Sign', color: ink, a: d.lit ? lerp(0.6, 1, q) : q }); if (key === 'special' && v === 'W') strokePath(S, [[x - h * 0.42, y], [x + h * 0.42, y]], q || (d.lit ? 1 : 0), ink, h * 0.09); } }));
    if (list) (S.portrait ? S.grid(side, 2, 2, 24) : S.split(side, 4, 24, 'col')).forEach((x, i) => { const col = [COLORS.health, COLORS.fire, COLORS.instability, C.ink][i]; slot(S, x, t, i, times[i], { color: col }, q => S.text(list[i], S.inset(x, 24, 14), { size: 100, font: 'Sign', color: col, a: q, max: 2 })); });
  },
  partition(S, t, d, at, accent) {
    const a = S.area, P = S.portrait, w = P ? 900 : 1080, h = P ? 860 : 620, wall = { x: a.x + (P ? (a.w - w) / 2 : 330), y: a.y + (P ? 180 : 0), w, h }, floor = wall.y + wall.h, bw = P ? 230 : 210, bh = P ? 380 : 290, bottle = { x: wall.x + wall.w / 2 - bw / 2, y: floor - bh, w: bw, h: bh }, c = S.c;
    const up = out(prog(t, at(d.at) - 0.3, 0.7)); c.save(); c.beginPath(); c.rect(wall.x - 20, wall.y - 20, wall.w + 40, wall.h + 20); c.clip(); c.translate(0, (1 - up) * wall.h); S.card(wall, { fill: '#2B5163', stroke: C.dim, r: 12 }); c.restore();
    strokePath(S, [[a.x, floor], [a.x + a.w, floor]], 1, C.dim, 10); S.card(bottle, { fill: C.liquid, r: 30 }); c.save(); c.fillStyle = C.liquid; c.fillRect(bottle.x + bw * 0.32, bottle.y - 44, bw * 0.36, 50); c.restore(); S.text('Material', S.inset(bottle, 12, 60), { size: 80, font: 'Sign', color: C.dark });
    const dim = (x1, y1, x2, y2, p, box) => { S.arrow((x1 + x2) / 2, (y1 + y2) / 2, x1, y1, p, C.ink, 10); S.arrow((x1 + x2) / 2, (y1 + y2) / 2, x2, y2, p, C.ink, 10); S.text('18 in.', box, { size: 110, font: 'Sign', color: accent, a: p }); }, [p1, p2] = d.labels.map(x => prog(t, at(x), 0.35)), cy = floor - bh * 0.42;
    dim(bottle.x + bw / 2, bottle.y - 54, bottle.x + bw / 2, wall.y + 10, p1, { x: bottle.x + bw / 2 + 30, y: wall.y + (bottle.y - 54 - wall.y) / 2 - 70, w: 260, h: 140 }); dim(bottle.x - 12, cy, wall.x + 12, cy, p2, { x: wall.x + 40, y: cy - 150, w: bottle.x - wall.x - 80, h: 130 }); dim(bottle.x + bw + 12, cy, wall.x + wall.w - 12, cy, p2, { x: bottle.x + bw + 40, y: cy - 150, w: bottle.x - wall.x - 80, h: 130 });
    S.text('Partition', P ? { x: a.x, y: a.y, w: a.w, h: 150 } : { x: a.x, y: a.y + 40, w: 300, h: 150 }, { size: P ? 120 : 96, font: 'Sign', a: up });
  },
  pour(S, t, d, at) {
    const times = [at('0.1'), at('0.2')], cells = S.split(S.area, 2, 40);
    cells.forEach((b, i) => slot(S, b, t, i, i ? times[1] : -1, { color: i ? C.ban : GOOD }, q => {
      const z = S.inset(b, 36, 26), [pic, tx] = S.portrait ? S.cut(z, 0.52, 30, 'row') : S.cut(z, 0.72, 14, 'col'), c = S.c, k = Math.min(pic.w, pic.h * 1.1), bx = pic.x + pic.w / 2 - k * 0.3, tank = { x: bx, y: pic.y + pic.h * 0.52, w: k * 0.6, h: pic.h * 0.46 }, active = i ? q : 1; c.save(); c.globalAlpha *= lerp(0.35, 1, active);
      S.tank(tank, 0.6 + (i ? 0 : 0.12 * clamp(t / 5)), t, i ? C.liquid : '#4E89A8'); S.text(i ? 'ACID' : 'WATER', { x: tank.x + 8, y: tank.y + tank.h * 0.46, w: tank.w - 16, h: tank.h * 0.46 }, { size: 72, font: 'Sign', color: C.ink });
      const s = k * 0.46, px = tank.x + tank.w * 0.5, py = pic.y + pic.h * 0.2; c.save(); c.translate(px + s * 0.42, py); c.rotate(-1.95); glyph(S, 'bottle', { x: -s / 2, y: -s / 2, w: s, h: s }, i ? '#4E89A8' : C.liquid); c.restore();
      if (active > 0.5) { const sx = px - s * 0.06; strokePath(S, [[sx, py + s * 0.3], [sx, tank.y + tank.h * 0.38]], clamp((t - (i ? times[1] : 0.1)) * 2), i ? '#4E89A8' : C.liquid, i ? 26 : 10); } c.restore();
      const [u, v] = S.cut(tx, S.portrait ? 0.4 : 0.3, 10, S.portrait ? 'col' : 'row'); if (i) cross(S, square(u, 0.8), prog(t, times[1] + 0.1, 0.4)); else tick(S, square(u, 0.8), prog(t, times[0], 0.4)); S.text(i ? 'Never water into acid' : 'Slowly, into the water', v, { size: 88, font: 'Sign', a: i ? q : prog(t, times[0], 0.3), max: 4 });
    }));
  },
  doorsign(S, t, d, at) {
    const [l, r] = S.cut(S.area, S.portrait ? 0.5 : 0.4, 50, 'row'), dw = Math.min(l.w, l.h * 0.52), door = { x: l.x + (l.w - dw) / 2, y: l.y, w: dw, h: l.h }, c = S.c; S.card(door, { fill: '#5B4636', stroke: '#8A6D55', r: 10 }); c.save(); c.fillStyle = C.pre; c.beginPath(); c.arc(door.x + door.w * 0.88, door.y + door.h * 0.72, 16, 0, 7); c.fill(); c.restore();
    const s = { x: door.x + door.w * 0.1, y: door.y + door.h * 0.37, w: door.w * 0.72, h: door.h * 0.26 }; S.card(s, { fill: PAPER, r: 10 }); const [u, v] = S.cut(S.inset(s, 14, 14), 0.42, 6, 'col'), old = S.minSize; S.minSize = 18; S.text('LABORATORY', u, { size: 90, font: 'Sign', color: RED, max: 1 }); S.text('CAUTION: HAZARDOUS MATERIALS', v, { size: 60, font: 'Sign', color: RED, max: 3 }); S.minSize = old;
    const facts = [['Red letters', at('0.0'), RED], ['White background', at('0.1'), PAPER], ['Around the middle of the door', at(d.mid), C.card]], m = prog(t, at(d.mid), 0.4); S.arrow(r.x - 6, s.y + s.h / 2, s.x + s.w + 12, s.y + s.h / 2, m, C.pre, 14);
    S.split(r, 3, 30, 'col').forEach((b, i) => { const [str, when, fill] = facts[i]; slot(S, b, t, i, when, { color: i === 2 ? C.pre : C.line }, q => { if (q > 0 && i < 2) S.card(b, { fill, a: q }); S.text(str, S.inset(b, 26, 18), { size: 106, font: 'Sign', color: i === 1 ? RED : C.ink, a: q, max: 3 }); }); });
  },
  placards(S, t, d, at) {
    const n = d.items.length, named = d.items.some(x => x.text); S.split(S.area, n, 30).forEach((b, i) => { const x = d.items[i], when = at(x.at), row = S.portrait && named, [pic, tx] = !named ? [b] : row ? S.cut(b, n > 2 ? 0.4 : 0.52, 30, 'row') : S.cut(b, 0.76, 14, 'col'), z = square(pic, 0.98), q = prog(t, when - 0.05, 0.35);
      S.popIn(z, prog(t, i * 0.09 - 0.35, 0.35), () => { S.c.save(); S.c.globalAlpha *= lerp(0.25, 1, q); placard(S, x.id, z, named); S.c.restore(); }); if (x.text) S.text(x.text, tx, { size: S.portrait ? 124 : 100, font: 'Sign', a: prog(t, when + 0.15, 0.3), align: row ? 'left' : 'center', max: 3 }); });
  },
  hood(S, t, d, at) {
    const P = S.portrait, a = S.area, c = S.c, w = P ? 820 : 900, x = P ? a.x + (a.w - w) / 2 : a.x + (d.label || d.question || d.notes ? 60 : (a.w - w) / 2), y = a.y + (P ? 190 : 130), h = a.h - (P ? 190 : 130), box = { x, y, w, h }, open = { x: x + w * 0.09, y: y + h * 0.2, w: w * 0.82, h: h * 0.56 }, duct = { x: x + w * 0.4, y: a.y, w: w * 0.2, h: y - a.y + 10 };
    let o = d.states[0].open; for (const [i, s] of d.states.entries()) if (i) o = lerp(o, s.open, out(prog(t, at(s.at), 0.9)));
    c.save(); c.fillStyle = C.line; c.fillRect(duct.x, duct.y, duct.w, duct.h); c.restore(); S.card(box, { fill: C.card, stroke: C.dim, r: 18 }); S.card(open, { fill: '#0B171F', r: 8 }); const top = { x: x + w * 0.02, y: open.y + open.h, w: w * 0.96, h: h * 0.05 }; S.card(top, { fill: C.dim, r: 6 });
    if (d.bottles) { const q = prog(t, at(d.bottles.at), 0.3), k = open.h * 0.42; for (let i = 0; i < 5; i++) glyph(S, i % 2 ? 'bottle' : 'flask', { x: open.x + 14 + i * (open.w - 28 - k) / 4, y: open.y + open.h - k - (i % 2 ? 0 : 0), w: k, h: k }, [C.pre, C.new, C.liquid, C.all, C.ink][i], q); S.noSign(square({ x: open.x, y: open.y - 30, w: open.w, h: open.h + 40 }), prog(t, at(d.bottles.cross), 0.6)); }
    else glyph(S, 'flask', { x: open.x + open.w / 2 - 90, y: open.y + open.h - 180, w: 180, h: 180 }, C.new);
    const sash = { x: open.x, y: open.y, w: open.w, h: Math.max(16, open.h * (1 - o)) }; c.save(); c.globalAlpha *= 0.62; S.card(sash, { fill: '#7FB2CC', r: 6 }); c.restore(); S.card({ x: sash.x, y: sash.y + sash.h - 18, w: sash.w, h: 22 }, { fill: C.ink, r: 6 });
    const flow = d.flow ? prog(t, at(d.flow), 0.5) : 0; if (flow > 0) { // air enters under the sash and leaves through the duct
      c.save(); c.fillStyle = C.all; const gap = open.y + sash.h + (open.h - sash.h) / 2, thin = o < 0.05 ? 0.3 : 1; for (let i = 0; i < 26; i++) { const f = (t * 0.33 + i / 26) % 1, side = (i % 7) / 6 - 0.5, x0 = x + w * (0.5 + side * 1.05), y0 = y + h * 0.97; let px, py; if (f < 0.4) { const k = f / 0.4; px = lerp(x0, x + w * (0.5 + side * 0.7), k); py = lerp(y0, gap, k); } else if (f < 0.7) { const k = (f - 0.4) / 0.3; px = lerp(x + w * (0.5 + side * 0.7), x + w * 0.5 + side * duct.w * 0.6, k); py = lerp(gap, y + h * 0.08, k); } else { const k = (f - 0.7) / 0.3; px = x + w * 0.5 + side * duct.w * 0.6; py = lerp(y + h * 0.08, a.y + 10, k); } c.globalAlpha = flow * thin * (0.95 - 0.4 * f); c.beginPath(); c.arc(px, py, 10, 0, 7); c.fill(); } c.restore(); }
    const base = { x: x + w * 0.09, y: y + h * 0.85, w: w * 0.82, h: h * 0.12 }; if (d.label) S.text(d.label, P ? base : { x: x + w + 60, y: y + h * 0.18, w: a.x + a.w - x - w - 60, h: 170 }, { size: 120, font: 'Sign', color: C.all }); if (d.label && !P) S.arrow(x + w + 200, y + h * 0.4, open.x + open.w - 20, clamp(sash.y + sash.h - 10, open.y + 20, open.y + open.h), 1, C.all, 10);
    if (d.label && o < 0.02) { const b = P ? { x: open.x + 60, y: open.y + open.h * 0.3, w: open.w - 120, h: 200 } : { x: x + w + 60, y: y + h * 0.55, w: a.x + a.w - x - w - 60, h: 200 }; S.popIn(b, prog(t, at(d.states.at(-1).at) + 0.8, 0.3), () => { S.card(b, { fill: GOOD }); S.text('Closed', S.inset(b, 24, 14), { size: 150, font: 'Sign', color: C.dark, max: 1 }); }); }
    if (d.notes) d.notes.forEach((n, i) => { const b = P ? (i ? { x: a.x + a.w * 0.62, y: a.y, w: a.w * 0.38, h: 165 } : base) : { x: x + w + 60, y: a.y + (i ? 0 : a.h * 0.56), w: a.x + a.w - x - w - 60, h: a.h * 0.4 }; S.text(n.text, b, { size: P ? 76 : 110, font: 'Sign', color: C.all, a: prog(t, at(n.at), 0.3), max: 3 }); });
    if (d.question) { const q = prog(t, at(d.question), 0.35), b = P ? square({ x: open.x, y: open.y - 20, w: open.w, h: open.h }, 0.9) : { x: x + w + 80, y: a.y + 40, w: a.x + a.w - x - w - 80, h: a.h - 80 }; S.popIn(b, q, () => { if (P) S.card(b, { fill: C.pre, r: 60 }); S.text('?', b, { size: P ? 460 : 640, font: 'Sign', color: P ? C.dark : C.pre, lh: 0.95 }); }); }
  },
  gauge(S, t, d, at) {
    const a = S.area, c = S.c, start = at(d.at), alarm = at(d.alarm), k = clamp((t - start) / Math.max(1, alarm - start)), v = lerp(d.frm, d.to, k), hot = v < d.limit, [z, tx] = S.cut(a, S.portrait ? 0.62 : 0.58, 30), r = Math.min(z.w / 2, z.h * 0.86) * 0.92, cx = z.x + z.w / 2, cy = z.y + z.h * 0.62, ang = x => Math.PI * (0.85 + 1.3 * clamp((x - 18.5) / 3));
    const flash = hot && Math.sin(t * 12) > 0; c.save(); c.lineWidth = r * 0.2; c.strokeStyle = C.ban; c.beginPath(); c.arc(cx, cy, r * 0.86, ang(18.5), ang(d.limit)); c.stroke(); c.strokeStyle = C.new; c.beginPath(); c.arc(cx, cy, r * 0.86, ang(d.limit) + 0.03, ang(21.5)); c.stroke(); c.strokeStyle = C.ink; c.lineWidth = 16; c.lineCap = 'round'; const q = ang(v); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(q) * r * 0.7, cy + Math.sin(q) * r * 0.7); c.stroke(); c.fillStyle = C.ink; c.beginPath(); c.arc(cx, cy, 26, 0, 7); c.fill(); c.restore();
    S.text(v.toFixed(1) + '%', { x: cx - r * 0.6, y: cy + r * 0.12, w: r * 1.2, h: r * 0.42 }, { size: 170, font: 'Sign', color: hot ? C.ban : C.ink, max: 1 }); S.card(tx, { stroke: hot ? C.ban : C.line, fill: flash ? '#5A2A2C' : C.card }); const [ic, w] = S.cut(S.inset(tx, 40, 30), S.portrait ? 0.36 : 0.5, 26, S.portrait ? 'row' : 'col'); icon(S, 'bell', ic, t, hot ? C.ban : C.dim, hot ? 1 : 0); S.text(hot ? `Oxygen below ${d.limit}%` : 'Oxygen', w, { size: 130, font: 'Sign', color: hot ? C.ban : C.ink, max: 3 });
  },
  grid(S, t, d, at, accent) {
    const r = titled(S, d, t), n = d.cols.length; S.split(r, n, 30).forEach((b, i) => slot(S, b, t, i, at(d.at[i]), { color: accent }, q => { const [u, v] = S.cut(b, S.portrait ? 0.42 : 0.4, 0, S.portrait ? 'row' : 'col'), c = S.c; c.save(); S.rr(b, 28); c.clip(); c.fillStyle = '#2B5163'; c.fillRect(u.x, u.y, u.w, u.h); c.restore(); S.text((d.head ?? 'Class ') + d.cols[i], S.inset(u, 20, 14), { size: 112, font: 'Sign', max: 1 }); S.text(d.values[i], S.inset(v, 20, 14), { size: 190, font: 'Sign', color: accent, a: q, max: 1 }); }));
  },
  bond(S, t, d, at, accent) {
    const a = S.area, P = S.portrait, k = P ? 400 : 430, y = a.y + a.h - k - (P ? 170 : 30), xs = P ? [a.x + 20, a.x + a.w - k - 20] : [a.x + 260, a.x + a.w - k - 260], q = prog(t, -0.35, 0.35), wire = out(prog(t, at(d.at) + 0.6, 0.8)), c = S.c;
    xs.forEach((x, i) => { const b = { x, y, w: k, h: k }; S.popIn(b, prog(t, i * 0.12 - 0.35, 0.35), () => glyph(S, 'drum', b, C.dim)); S.text('Over 1 gal', P ? { x, y: y + k + 20, w: k, h: 130 } : { x: i ? x + k + 6 : a.x, y: y + k * 0.3, w: 250, h: 160 }, { size: 96, font: 'Sign', a: prog(t, at(d.at) + i * 0.2, 0.3), max: 2 }); });
    const x1 = xs[0] + k * 0.5, x2 = xs[1] + k * 0.5, pts = Array.from({ length: 41 }, (_, i) => { const f = i / 40; return [lerp(x1, x2, f), y + 24 - Math.sin(Math.PI * f) * (P ? 230 : 160)]; }); strokePath(S, pts, wire, accent, 18); if (wire > 0) for (const p of [pts[0], pts.at(-1)]) if (p === pts[0] || wire >= 1) { c.save(); c.fillStyle = accent; c.beginPath(); c.arc(...p, 24, 0, 7); c.fill(); c.restore(); }
    const bolts = 1 - prog(t, at(d.at) + 1.2, 0.3); if (bolts > 0) { const s = P ? 240 : 230; for (let i = 0; i < 2; i++) if (Math.sin(t * 9 + i * 2.2) > -0.2) { c.save(); c.globalAlpha *= bolts * q; glyph(S, 'bolt', { x: a.x + a.w / 2 - s / 2 + (i ? 70 : -70), y: y - (P ? 340 : 170) + i * 60, w: s, h: s }, C.instability ?? '#FFE04A'); c.restore(); } }
    const l = P ? { x: a.x + 80, y: a.y + 60, w: a.w - 160, h: 200 } : { x: a.x + a.w / 2 - 165, y: y + 110, w: 330, h: 230 }; S.popIn(l, prog(t, at(d.label) + 0.4, 0.35), () => { S.card(l, { fill: accent }); S.text('Bonding wire', S.inset(l, 24, 14), { size: 140, font: 'Sign', color: C.dark, max: P ? 1 : 2 }); });
  },
  sum(S, t, d, at, accent) {
    const all = [...d.parts, d.total], cells = S.split(S.area, all.length, S.portrait ? 90 : 120); cells.forEach((b, i) => { const x = all[i], last = i === all.length - 1, when = at(x.at); slot(S, b, t, i, when, { color: last ? accent : C.line }, q => { if (last && q > 0) S.card(b, { fill: accent, a: q }); const [u, v] = S.cut(S.inset(b, 34, 22), 0.64, 6, 'col'), ink = last && q > 0 ? C.dark : C.ink; S.text(x.big, u, { size: 240, font: 'Sign', color: ink, a: q }); S.text(x.label, v, { size: 72, color: ink, a: lerp(0.45, 1, q), max: 2 }); });
      if (i) S.text(last ? '=' : '+', S.portrait ? { x: b.x, y: b.y - 90, w: b.w, h: 90 } : { x: b.x - 120, y: b.y, w: 120, h: b.h }, { size: 130, font: 'Sign', a: prog(t, when, 0.2), lh: 0.7 }); });
  },
  letters(S, t, d, at, accent) {
    const n = d.items.length, times = d.items.map(x => at(x.at)), now = latest(t, times); S.split(S.area, n, 34).forEach((b, i) => { const x = d.items[i]; slot(S, b, t, i, times[i], { color: i === now ? accent : C.line }, q => { const [ic, tx] = S.cut(S.inset(b, 40, 30), S.portrait && n === 1 ? 0.55 : S.portrait ? 0.38 : n === 1 ? 0.42 : 0.52, 30, S.portrait ? (n === 1 ? 'col' : 'row') : n === 1 ? 'row' : 'col'), s = square(ic, 0.96), c = S.c; c.save(); c.globalAlpha *= lerp(0.35, 1, q); S.card(s, { fill: q > 0 ? accent : C.line, r: s.w * 0.18 }); S.text(x.id, s, { size: s.w * 0.86, font: 'Sign', color: C.dark, lh: 1 }); c.restore(); words(S, x.text, tx, accent, q, { size: 124, align: S.portrait && n > 1 ? 'left' : 'center' }); }); });
  },
  distance(S, t, d, at, accent) {
    const a = S.area, P = S.portrait, when = at(d.at), k = P ? 330 : 420, y = a.y + (P ? a.h * 0.46 : a.h * 0.2), L = { x: a.x, y, w: k, h: k }, R = { x: a.x + a.w - k, y, w: k, h: k }, q = prog(t, when, 0.4), ly = y + k + 60, mid = a.x + a.w / 2;
    [[L, d.left], [R, d.right]].forEach(([b, name], i) => S.popIn(b, prog(t, i * 0.15 - 0.35, 0.35), () => icon(S, name, b, t, name === 'flame' ? C.liquid : C.ink, 1))); strokePath(S, [[a.x, y + k + 6], [a.x + a.w, y + k + 6]], 1, C.line, 8);
    const x1 = L.x + k * 0.72, x2 = R.x + k * 0.28; S.arrow(mid, ly, x1, ly, q, accent, 14); S.arrow(mid, ly, x2, ly, q, accent, 14); [x1, x2].forEach(x => strokePath(S, [[x, ly - 44], [x, ly + 44]], q, accent, 10));
    const b = P ? { x: a.x, y: a.y + 10, w: a.w, h: a.h * 0.34 } : { x: a.x + k + 10, y: a.y + 20, w: a.w - 2 * k - 20, h: a.h * 0.6 }; S.text(d.label, b, { size: P ? 300 : 260, font: 'Sign', color: accent, a: q, max: 2 });
  },
  tube(S, t, d, at, accent) {
    const a = S.area, P = S.portrait, c = S.c, turn = out(prog(t, at(d.at) + 0.5, 0.8)), px = a.x + (P ? a.w * 0.36 : 560), py = a.y + (P ? a.h * 0.66 : a.h * 0.63), len = P ? 560 : 480, w = P ? 130 : 120, ang = (Math.PI / 4) * turn;
    S.flame({ x: px - 90, y: py + 30, w: 180, h: a.y + a.h - py - 40 }, t); c.save(); c.translate(px, py); c.rotate(ang); c.beginPath(); c.roundRect(-w / 2, -len, w, len, [14, 14, w / 2, w / 2]); c.fillStyle = '#0B171F'; c.fill(); c.save(); c.clip(); c.rotate(-ang); c.fillStyle = C.new; c.fillRect(-500, -120 + Math.sin(t * 9) * 5, 1000, 400); c.restore(); c.strokeStyle = C.dim; c.lineWidth = 10; c.stroke(); c.restore();
    c.save(); c.strokeStyle = C.dim; c.lineWidth = 6; c.setLineDash([18, 16]); c.beginPath(); c.moveTo(px, py - 40); c.lineTo(px, py - len); c.stroke(); c.setLineDash([]); c.strokeStyle = accent; c.lineWidth = 12; c.beginPath(); c.arc(px, py - 20, len * 0.55, -Math.PI / 2, -Math.PI / 2 + ang); c.stroke(); c.restore();
    S.text('45°', P ? { x: a.x, y: a.y, w: 380, h: 190 } : { x: a.x + 100, y: a.y + 40, w: 380, h: 220 }, { size: 200, font: 'Sign', color: accent, a: prog(t, at(d.at) + 0.9, 0.3) });
    const n = prog(t, at('0.1'), 0.4), b = P ? { x: a.x + a.w - 330, y: a.y + 40, w: 320, h: 320 } : { x: a.x + 1180, y: a.y + 30, w: 420, h: 420 }; if (n > 0) { glyph(S, 'person', square(b, 0.62), C.ink, n); S.noSign(b, n); S.text('Not at anyone', P ? { x: a.x + a.w * 0.56, y: a.y + a.h * 0.6, w: a.w * 0.44, h: 240 } : { x: b.x - 60, y: b.y + b.h + 20, w: b.w + 120, h: 200 }, { size: 110, font: 'Sign', a: n, max: 2 }); }
  },
};
function vapor(S, b, t, k) { // dots drifting up from a liquid
  const c = S.c; c.save(); c.fillStyle = C.all; for (let i = 0; i < 34; i++) { const f = (t * 0.28 + i * 0.137) % 1, x = b.x + b.w * ((i * 0.618) % 1) + Math.sin(t * 2 + i) * 12; c.globalAlpha = clamp(k) * 0.75 * (1 - f) * (i / 34 < k ? 1 : 0); c.beginPath(); c.arc(x, b.y + b.h * (1 - f), 9, 0, 7); c.fill(); } c.restore();
}
function placard(S, id, b, named) { // the same drawing as in the app, on a 200 by 200 grid
  const p = placards[id], c = S.c, words = p.word.split(' '), lines = words.length > 1 ? [words.slice(0, -1).join(' '), words.at(-1)] : words, size = Math.min(15, 108 / Math.max(...lines.map(l => l.length)) / 0.5), above = p.bottom && lines.length > 1, middle = above ? 97 - size : p.bottom ? 100 + size * 0.8 : 100, low = p.ink2 ?? p.ink;
  const dia = r => { c.beginPath(); c.moveTo(100, 100 - r); c.lineTo(100 + r, 100); c.lineTo(100, 100 + r); c.lineTo(100 - r, 100); c.closePath(); }, sign = (str, y, s, color) => { c.font = `${s}px Sign`; c.fillStyle = color; c.textBaseline = 'alphabetic'; c.fillText(str, 100 - c.measureText(str).width / 2, y); };
  c.save(); c.translate(b.x, b.y); c.scale(b.w / 200, b.h / 200); c.save(); dia(98); c.clip(); c.fillStyle = p.top; c.fillRect(0, 0, 200, 200); if (p.bottom) { c.fillStyle = p.bottom; c.fillRect(0, 100, 200, 100); } if (p.stripes) { c.fillStyle = p.stripes; for (let i = 0; i < 7; i++) c.fillRect(8 + i * 28, 0, 14, 200); } c.restore();
  dia(89); c.strokeStyle = p.ink; c.lineWidth = 2; c.stroke(); dia(98); c.strokeStyle = '#111'; c.stroke(); c.save(); if (p.symbol === 'cylinder') { c.translate(68, 88); c.rotate(-Math.PI / 2); c.scale(2.6, 2.6); } else if (above) { c.translate(75, 22); c.scale(2.1, 2.1); } else { c.translate(68, 24); c.scale(2.6, 2.6); } c.fillStyle = p.ink; c.fill(icons[p.symbol]); c.restore();
  if (p.stripes && named) { c.fillStyle = p.top; const h = lines.length * size * 1.1; c.fillRect(38, 100 - h / 2, 124, h); } if (named) lines.forEach((l, i) => sign(l, middle + (i - (lines.length - 1) / 2) * size + size * 0.36, size * 1.12, p.bottom && !above ? low : p.ink)); sign(p.num, 172, 28, low); c.restore();
}

// draw(S, t, d, P, era): P(line, phrase) gives the second at which a phrase starts, counted from the start of the scene.
// In the opening scene (first) whatever belongs to the first words is there from the first frame.
export function draw(S, t, d, P, era, first) {
  if (!kinds[d.kind]) throw new Error('unknown scene kind: ' + d.kind);
  const at = x => { if (x === '-1' || (first && x === '0.0')) return -1; const m = /^(\d+)\.(\d+)(?:\+([\d.]+))?$/.exec(x ?? ''); if (!m) throw new Error(`bad time "${x}" in a ${d.kind} scene`); const s = P(+m[1], +m[2]); if (s > 1e8) throw new Error(`no phrase ${x} for a ${d.kind} scene`); return s + Number(m[3] ?? 0); };
  kinds[d.kind](S, t, d, at, C[era]);
}
