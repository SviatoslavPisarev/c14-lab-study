// Drawing toolkit for the lesson videos.
// Each format has its own layout: portrait stacks boxes, landscape sets them side by side.
// Every piece of text is fitted to a box and logged, so the renderer can fail on cut-off text.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

const here = path.dirname(fileURLToPath(import.meta.url));
const fonts = path.join(here, '..', '..', 'node_modules', '@fontsource');
for (const [file, name] of [
  ['barlow/files/barlow-latin-500-normal.woff2', 'Body'],
  ['barlow/files/barlow-latin-700-normal.woff2', 'BodyBold'],
  ['barlow-condensed/files/barlow-condensed-latin-700-normal.woff2', 'Sign'],
]) if (!GlobalFonts.registerFromPath(path.join(fonts, file), name)) throw new Error('font missing: ' + file);

export const C = {
  bg: '#0F1F29', bg2: '#15303D', card: '#1C3B4A', line: '#3A5E70', ink: '#F6F3EA', dim: '#A9C0CB', dark: '#0F1F29',
  pre: '#FFB627', new: '#35CFB4', all: '#A8CDEA', ban: '#FF6B5B', liquid: '#F0883E',
};
export const ERA = { pre: ['PRE-EXISTING LAB', C.pre], new: ['NEW FIRE CODE LAB', C.new], all: ['ALL LABS', C.all] };

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const prog = (t, start, dur = 0.4) => clamp((t - start) / dur);
export const out = p => 1 - Math.pow(1 - p, 3);
export const pop = p => { if (p <= 0) return 0; if (p >= 1) return 1; const c = 1.4; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
export const lerp = (a, b, p) => a + (b - a) * p;

export class Stage {
  constructor(format) {
    this.portrait = format === 'portrait';
    this.W = this.portrait ? 1080 : 1920;
    this.H = this.portrait ? 1920 : 1080;
    this.area = this.portrait ? { x: 64, y: 190, w: 952, h: 1170 } : { x: 90, y: 140, w: 1740, h: 700 };
    this.cap = this.portrait ? { x: 64, y: 1400, w: 952, h: 280 } : { x: 210, y: 868, w: 1500, h: 172 };
    this.canvas = createCanvas(this.W, this.H);
    this.c = this.canvas.getContext('2d');
    this.problems = new Set();
    this.minSize = this.portrait ? 38 : 34;
  }
  // Boxes ---------------------------------------------------------------
  split(b, n, gap = 36, dir) {
    const across = dir ? dir === 'row' : !this.portrait;
    return Array.from({ length: n }, (_, i) => across
      ? { x: b.x + i * ((b.w - gap * (n - 1)) / n + gap), y: b.y, w: (b.w - gap * (n - 1)) / n, h: b.h }
      : { x: b.x, y: b.y + i * ((b.h - gap * (n - 1)) / n + gap), w: b.w, h: (b.h - gap * (n - 1)) / n });
  }
  cut(b, ratio, gap = 30, dir) {
    const across = dir ? dir === 'row' : !this.portrait;
    if (across) { const w = (b.w - gap) * ratio; return [{ ...b, w }, { ...b, x: b.x + w + gap, w: b.w - gap - w }]; }
    const h = (b.h - gap) * ratio; return [{ ...b, h }, { ...b, y: b.y + h + gap, h: b.h - gap - h }];
  }
  grid(b, cols, rows, gap = 26) {
    return this.split(b, rows, gap, 'col').flatMap(r => this.split(r, cols, gap, 'row'));
  }
  inset(b, p, q = p) { return { x: b.x + p, y: b.y + q, w: b.w - 2 * p, h: b.h - 2 * q }; }
  // Shapes --------------------------------------------------------------
  rr(b, r = 28) { this.c.beginPath(); this.c.roundRect(b.x, b.y, b.w, b.h, r); }
  card(b, { fill = C.card, stroke, lw = 6, r = 28, a = 1 } = {}) {
    const c = this.c; c.save(); c.globalAlpha *= a; this.rr(b, r); if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } c.restore();
  }
  // Draw fn scaled about the centre of box b.
  popIn(b, p, fn) {
    if (p <= 0) return; const c = this.c, s = lerp(0.8, 1, pop(p));
    c.save(); c.globalAlpha *= clamp(p * 2.5); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(s, s); c.translate(-b.x - b.w / 2, -b.y - b.h / 2); fn(); c.restore();
  }
  // Text ----------------------------------------------------------------
  wrap(str, w) {
    const lines = [];
    for (const para of String(str).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) { const t = line ? line + ' ' + word : word; if (line && this.c.measureText(t).width > w) { lines.push(line); line = word; } else line = t; }
      lines.push(line);
    }
    return lines;
  }
  text(str, b, { size = 60, font = 'BodyBold', color = C.ink, align = 'center', valign = 'middle', a = 1, lh = 1.12, max = 9 } = {}) {
    if (a <= 0) return; const c = this.c; c.save(); c.globalAlpha *= a; c.fillStyle = color; c.textBaseline = 'alphabetic';
    let s = size, lines, widest;
    for (; ; s -= 2) {
      c.font = `${s}px ${font}`; lines = this.wrap(str, b.w); widest = Math.max(...lines.map(l => c.measureText(l).width));
      if ((widest <= b.w && lines.length * s * lh <= b.h && lines.length <= max) || s <= 16) break;
    }
    // Even out the line lengths, so no line ends up with a single stray word.
    if (lines.length > 1) for (let w = b.w * 0.97; w > b.w * 0.4; w -= b.w * 0.03) {
      const l = this.wrap(str, w); if (l.length !== lines.length || Math.max(...l.map(x => c.measureText(x).width)) > w) break; lines = l;
    }
    if (s < this.minSize) this.problems.add(`text only fits at ${s}px: "${str}"`);
    if (b.x < 0 || b.y < 0 || b.x + b.w > this.W || b.y + b.h > this.H) this.problems.add(`box off screen: "${str}"`);
    if (b !== this.capBox && b.y + b.h > this.cap.y + 1 && !this.inCaption) this.problems.add(`box runs into captions: "${str}"`);
    const total = lines.length * s * lh; let y = valign === 'top' ? b.y : valign === 'bottom' ? b.y + b.h - total : b.y + (b.h - total) / 2;
    for (const l of lines) {
      const w = c.measureText(l).width, x = align === 'left' ? b.x : align === 'right' ? b.x + b.w - w : b.x + (b.w - w) / 2;
      c.fillText(l, x, y + s * lh * 0.5 + s * 0.35); y += s * lh;
    }
    c.restore(); return s;
  }
  // Frame parts ---------------------------------------------------------
  background(t) {
    const c = this.c; c.fillStyle = C.bg; c.fillRect(0, 0, this.W, this.H);
    c.save(); c.strokeStyle = C.bg2; c.lineWidth = 2; const g = 120, off = (t * 8) % g;
    c.beginPath(); for (let x = -g + off; x < this.W + g; x += g) { c.moveTo(x, 0); c.lineTo(x, this.H); } for (let y = -g + off; y < this.H + g; y += g) { c.moveTo(0, y); c.lineTo(this.W, y); } c.stroke(); c.restore();
  }
  header(era, pages, frac) {
    const c = this.c, [label, color] = ERA[era], P = this.portrait, y = P ? 78 : 44, h = P ? 74 : 66, x = this.area.x;
    c.fillStyle = C.line; c.fillRect(0, 0, this.W, 10); c.fillStyle = color; c.fillRect(0, 0, this.W * frac, 10);
    c.font = '44px Sign'; const w = c.measureText(label).width + 56; this.card({ x, y, w, h }, { fill: color, r: 14 });
    this.text(label, { x: x + 14, y, w: w - 28, h }, { size: 44, font: 'Sign', color: C.dark });
    this.text('Booklet p. ' + pages.join(', '), { x: x + w + 20, y, w: this.area.w - w - 20, h }, { size: 40, font: 'BodyBold', color: C.dim, align: 'right' });
  }
  caption(str, p) {
    if (!str) return; this.inCaption = true; const b = this.cap, c = this.c;
    c.save(); c.globalAlpha = clamp(p * 4 + 0.3); this.card(b, { fill: '#F6F3EA', r: 30 });
    this.text(str, this.inset(b, 36, 14), { size: this.portrait ? 78 : 70, color: C.dark, max: 2 }); c.restore(); this.inCaption = false;
  }
  // Pictures ------------------------------------------------------------
  tank(b, level, t, color = C.liquid) {
    const c = this.c, r = Math.min(26, b.w * 0.15), top = b.y + b.h * (1 - level); c.save(); this.rr(b, r); c.fillStyle = '#0B171F'; c.fill(); c.clip();
    c.fillStyle = color; c.beginPath(); c.moveTo(b.x, b.y + b.h); for (let x = 0; x <= b.w; x += 8) c.lineTo(b.x + x, top + Math.sin(x / 42 + t * 3) * 6); c.lineTo(b.x + b.w, b.y + b.h); c.fill(); c.restore();
    c.save(); this.rr(b, r); c.strokeStyle = C.dim; c.lineWidth = 7; c.stroke(); c.restore();
  }
  sprinkler(b, t, on = true, color = C.all) {
    const c = this.c, s = Math.min(b.w, b.h), cx = b.x + b.w / 2, y = b.y + (b.h - s) / 2; c.save(); c.strokeStyle = on ? C.ink : C.dim; c.fillStyle = c.strokeStyle; c.lineCap = 'round'; c.lineWidth = s * 0.06;
    c.beginPath(); c.moveTo(cx - s * 0.34, y + s * 0.1); c.lineTo(cx + s * 0.34, y + s * 0.1); c.moveTo(cx, y + s * 0.1); c.lineTo(cx, y + s * 0.36); c.moveTo(cx - s * 0.16, y + s * 0.38); c.lineTo(cx + s * 0.16, y + s * 0.38); c.stroke();
    if (on) { c.fillStyle = color; for (let i = 0; i < 15; i++) { const k = i % 5, f = ((t * 0.9 + i * 0.137) % 1), x = cx + (k - 2) * s * (0.06 + 0.13 * f), yy = y + s * (0.46 + 0.46 * f); c.globalAlpha = 0.95 - f * 0.6; c.beginPath(); c.arc(x, yy, s * 0.027, 0, 7); c.fill(); } }
    else { c.strokeStyle = C.ban; c.lineWidth = s * 0.075; c.beginPath(); c.moveTo(cx - s * 0.3, y + s * 0.88); c.lineTo(cx + s * 0.3, y + s * 0.08); c.stroke(); }
    c.restore();
  }
  clock(b, hours, p, color) { // fire rating badge: the ring fills to 1 or 2 hours
    const c = this.c, r = Math.min(b.w, b.h) / 2 - 10, cx = b.x + b.w / 2, cy = b.y + b.h / 2; c.save(); c.lineWidth = r * 0.2; c.strokeStyle = C.line; c.beginPath(); c.arc(cx, cy, r * 0.88, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = color; c.beginPath(); c.arc(cx, cy, r * 0.88, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (hours / 2) * clamp(p)); c.stroke(); c.restore();
    this.text(hours + ' hr', { x: cx - r * 0.68, y: cy - r * 0.5, w: r * 1.36, h: r }, { size: r * 0.72, font: 'Sign' });
  }
  cylinder(b, fill, t, color, k = 1) {
    const c = this.c, w = Math.min(b.w, b.h * 0.34), x = b.x + (b.w - w) / 2, y = b.y + b.h * 0.13, h = b.h * 0.87; c.save(); c.fillStyle = C.dim; c.fillRect(x + w * 0.4, b.y + b.h * 0.05, w * 0.2, b.h * 0.1); c.fillRect(x + w * 0.24, b.y, w * 0.52, b.h * 0.05);
    c.beginPath(); c.roundRect(x, y, w, h, [w * 0.5, w * 0.5, w * 0.12, w * 0.12]); c.fillStyle = '#0B171F'; c.fill(); c.save(); c.clip(); c.fillStyle = color; c.globalAlpha *= 0.92 * k; c.fillRect(x, y + h * (1 - fill), w, h * fill); c.restore(); c.strokeStyle = C.dim; c.lineWidth = Math.max(4, w * 0.06); c.stroke(); c.restore();
  }
  flame(b, t, color = C.liquid) {
    const c = this.c, s = Math.min(b.w, b.h * 0.8), cx = b.x + b.w / 2, by = b.y + b.h; const f = (k, col) => { const w = s * 0.5 * k, h = b.h * k * (0.95 + 0.05 * Math.sin(t * 11 + k * 5)), sw = Math.sin(t * 7 + k * 3) * w * 0.12; c.fillStyle = col; c.beginPath(); c.moveTo(cx + sw, by - h); c.bezierCurveTo(cx + w * 0.4, by - h * 0.62, cx + w * 1.05, by - h * 0.5, cx + w * 0.85, by - h * 0.2); c.bezierCurveTo(cx + w * 0.6, by + 2, cx - w * 0.6, by + 2, cx - w * 0.85, by - h * 0.2); c.bezierCurveTo(cx - w * 1.05, by - h * 0.55, cx - w * 0.25, by - h * 0.55, cx + sw, by - h); c.fill(); }; c.save(); f(1, color); f(0.55, C.pre); c.restore();
  }
  noSign(b, p) {
    const c = this.c, r = Math.min(b.w, b.h) / 2 - 12, cx = b.x + b.w / 2, cy = b.y + b.h / 2; if (p <= 0) return; c.save(); c.strokeStyle = C.ban; c.lineWidth = r * 0.17; c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, r * 0.9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * out(clamp(p * 1.5))); c.stroke();
    const q = out(clamp(p * 2 - 0.8)); if (q > 0) { const d = r * 0.63; c.beginPath(); c.moveTo(cx - d, cy - d); c.lineTo(cx - d + 2 * d * q, cy - d + 2 * d * q); c.stroke(); } c.restore();
  }
  arrow(x1, y1, x2, y2, p, color = C.ink, lw = 12) {
    if (p <= 0) return; const c = this.c, q = out(p), x = lerp(x1, x2, q), y = lerp(y1, y2, q), a = Math.atan2(y2 - y1, x2 - x1), h = lw * 2.6; c.save(); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x, y); c.moveTo(x - h * Math.cos(a - 0.6), y - h * Math.sin(a - 0.6)); c.lineTo(x, y); c.lineTo(x - h * Math.cos(a + 0.6), y - h * Math.sin(a + 0.6)); c.stroke(); c.restore();
  }
  // The closing card: one line to remember.
  remember(b, t, start, title, chips, color) {
    const [a, d] = this.cut(b, this.portrait ? 0.42 : 0.46, 40, 'col'); const c = this.c;
    this.popIn(a, prog(t, start, 0.4), () => { this.card(a, { fill: color, r: 34 }); this.text(title, this.inset(a, 48, 30), { size: this.portrait ? 128 : 120, font: 'Sign', color: C.dark, max: 3 }); });
    if (chips.length) {
      const cells = this.portrait && chips.length === 4 ? this.grid(d, 2, 2, 28) : this.portrait && chips.length > 2 ? this.split(d, chips.length, 24, 'col') : this.split(d, chips.length, 28);
      chips.forEach((ch, i) => this.popIn(cells[i], prog(t, ch.at, 0.35), () => { this.card(cells[i], { stroke: ch.color ?? color }); const z = this.inset(cells[i], 26, 18); if (ch.sub) { const [u, v] = this.cut(z, 0.62, 4, 'col'); this.text(ch.big, u, { size: 150, font: 'Sign', color: ch.color ?? color, max: 2 }); this.text(ch.sub, v, { size: 56, color: C.ink, max: 2 }); } else this.text(ch.big, z, { size: 110, font: 'Sign', max: 1 }); }));
    }
    c.globalAlpha = 1;
  }
}
