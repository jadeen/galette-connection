// Toutes les textures sont dessinées par le jeu (aucune image externe).
import * as THREE from 'three';

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const grey = (v) => { v = Math.max(0, Math.min(255, Math.round(v))); return `rgb(${v},${v},${v})`; };
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function normalFrom(c, strength = 2) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, o = mk(w, h), g = o.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  const H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (dx * l * .5 + .5) * 255; d[i + 1] = (dy * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return tex(o, false);
}

// Une toile à quatre couches : couleur, relief, rugosité, lumière de nuit
class Sheet {
  constructor(w, h, seed) { this.w = w; this.h = h; this.r = rng(seed); this.L = [mk(w, h), mk(w / 2, h / 2), mk(w / 2, h / 2), mk(w / 2, h / 2)]; this.g = this.L.map((c, i) => { const g = c.getContext('2d', { willReadFrequently: i < 2 }); if (i) g.scale(.5, .5); return g; }); }
  rect(x, y, w, h, col, ht = null, ro = null, em = null) {
    if (col) { this.g[0].fillStyle = col; this.g[0].fillRect(x, y, w, h); }
    if (ht !== null) { this.g[1].fillStyle = grey(ht); this.g[1].fillRect(x, y, w, h); }
    if (ro !== null) { this.g[2].fillStyle = grey(ro); this.g[2].fillRect(x, y, w, h); }
    if (em !== null) { this.g[3].fillStyle = em; this.g[3].fillRect(x, y, w, h); }
  }
  path(fn, col, ht = null, ro = null, em = null) { [col, ht === null ? null : grey(ht), ro === null ? null : grey(ro), em].forEach((c, i) => { if (!c) return; const g = this.g[i]; g.fillStyle = c; g.beginPath(); fn(g); g.fill(); }); }
  line(pts, w, col, ht, ro = 220) { [col, grey(ht), grey(ro), '#000'].forEach((c, i) => { const g = this.g[i]; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }); }
  grime(a = .1, n = 260) { const g = this.g[0]; for (let i = 0; i < n; i++) { const x = this.r() * this.w, y = this.r() * this.h, s = 20 + this.r() * 130, q = g.createRadialGradient(x, y, 0, x, y, s); const c = this.r() < .6 ? '40,34,26' : '255,248,230'; q.addColorStop(0, `rgba(${c},${a * this.r()})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; for (const ox of [-this.w, 0, this.w]) { if (x + ox + s < 0 || x + ox - s > this.w) continue; g.save(); g.translate(ox, 0); g.fillRect(x - s, y - s, s * 2, s * 2); g.restore(); } } }
  speckle(a = 14) { const g = this.g[0], im = g.getImageData(0, 0, this.w, this.h), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = (this.r() - .5) * a; d[i] += v; d[i + 1] += v; d[i + 2] += v; } g.putImageData(im, 0, 0); }
  streak(x, y, w, h, a = .2) { const g = this.g[0], q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, `rgba(35,30,24,${a})`); q.addColorStop(1, 'rgba(35,30,24,0)'); g.fillStyle = q; g.fillRect(x, y, w, h); }
  mat(o = {}) { return new THREE.MeshStandardMaterial({ map: tex(this.L[0]), normalMap: normalFrom(this.L[1], o.n || 3), roughnessMap: tex(this.L[2], false), emissiveMap: tex(this.L[3]), emissive: 0xffffff, emissiveIntensity: 0, roughness: 1, metalness: 0, vertexColors: true, ...o.m }); }
}

function ashlar(S, x0, y0, w, h, bw, bh, base, vary = .1, joint = .72) {
  S.rect(x0, y0, w, h, shade(base, joint), 95, 235, '#000'); let row = 0;
  for (let y = y0; y < y0 + h - 1; y += bh, row++) { const n = Math.round(w / bw); for (let i = 0; i < n; i++) { const x = x0 + i * bw + (row % 2) * bw / 2; const k = 1 - vary / 2 + S.r() * vary, H = 125 + S.r() * 14; for (const ox of [0, -w]) { const xx = Math.max(x0, x + ox + 1.5), ww = Math.min(x0 + w, x + ox + bw - 1.5) - xx; if (ww > 0) S.rect(xx, y + 1.5, ww, Math.min(bh, y0 + h - y) - 3, shade(base, k), H, 225); } } }
}
const LIT = ['#ffd489', '#ffc36b', '#ffe2ad', '#ffb95a'];
function glass(S, x, y, w, h, nx, ny, frame, lit) {
  S.rect(x, y, w, h, frame, 60, 130, '#000');
  const t = 5, gw = (w - t * (nx + 1)) / nx, gh = (h - t * (ny + 1)) / ny, e = lit ? LIT[S.r() * 4 | 0] : '#000';
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const X = x + t + i * (gw + t), Y = y + t + j * (gh + t), k = .75 + S.r() * .5; S.rect(X, Y, gw, gh, shade('#3a4a55', k), 30, 22, e); }
  const g = S.g[0], q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, 'rgba(200,225,240,.34)'); q.addColorStop(.45, 'rgba(120,150,170,.05)'); q.addColorStop(1, 'rgba(10,15,20,.3)'); g.fillStyle = q; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(240,234,220,.32)'; if (S.r() < .6) { g.fillRect(x + t, y + t, w * .17, h - 2 * t); g.fillRect(x + w - t - w * .17, y + t, w * .17, h - 2 * t); }
  S.streak(x, y, w, 16, .6);
}
function win(S, cx, y, w, h, o = {}) {
  const x = cx - w / 2, b = o.b ?? 13, st = o.stone || '#d9d0ba';
  if (b) { S.rect(x - b, y - b * 1.3, w + 2 * b, h + b * 1.6, st, 165, 225, '#000'); S.streak(x - b, y + h + b, w + 2 * b, 70, .22); }
  if (o.key) S.path((g) => { g.moveTo(cx - 9, y - b * 1.9); g.lineTo(cx + 9, y - b * 1.9); g.lineTo(cx + 6, y); g.lineTo(cx - 6, y); }, shade(st, .93), 185);
  glass(S, x, y, w, h, o.nx || 2, o.ny || 4, o.frame || '#ece8de', S.r() < (o.lit ?? .4));
  S.rect(x - b - 5, y + h, w + 2 * b + 10, 11, shade(st, 1.05), 195, 225, '#000'); S.rect(x - b - 5, y + h + 11, w + 2 * b + 10, 5, 'rgba(30,25,20,.45)');
  if (o.shut) for (const s of [-1, 1]) { const sw = w * .47, sx = s < 0 ? x - b - sw : x + w + b; S.rect(sx, y - 3, sw, h + 6, o.shut, 175, 200, '#000'); for (let q = y + 6; q < y + h - 4; q += 9) S.rect(sx + 6, q, sw - 12, 3, shade(o.shut, .72), 140); S.rect(sx + sw - 1, y, 3, h, 'rgba(0,0,0,.35)'); }
  if (o.rail) { const X = x - b - 4, W = w + 2 * b + 8, Y = y + h - 62; S.rect(X, Y, W, 5, '#1d2023', 210, 120, '#000'); S.rect(X, y + h - 8, W, 5, '#1d2023', 210, 120, '#000'); for (let q = X; q < X + W; q += 11) S.rect(q, Y, 3, 60, '#1d2023', 200, 120, '#000'); }
}
const B = 256, SH = 341.33;

function timber(seed, beam, fill) {
  const S = new Sheet(1024, 1024, seed); S.rect(0, 0, 1024, 1024, fill, 110, 235, '#000'); S.grime(.13, 160);
  for (let j = 0; j < 3; j++) {
    const y = j * SH; for (let i = 0; i < 4; i++) {
      const x = i * B, v = (i + j * 3 + seed) % 3, L = (a, b, c, d, w = 15) => S.line([[x + a, y + b], [x + c, y + d]], w, shade(beam, .82 + S.r() * .34), 175);
      L(38, 26, 38, 330); L(218, 26, 218, 330);
      if (v == 0) { L(38, 250, 4, 326); L(218, 250, 252, 326); L(80, 262, 116, 326); L(176, 262, 140, 326); }
      if (v == 1) { L(46, 262, 210, 328, 12); L(210, 262, 46, 328, 12); L(8, 40, 8, 326, 11); }
      if (v == 2) { for (const q of [72, 106, 150, 184]) L(q, 258, q, 326, 12); L(10, 330, 34, 200, 12); L(246, 330, 222, 200, 12); }
      L(38, 256, 218, 256); L(38, 50, 218, 50, 12); win(S, x + 128, y + 66, 118, 176, { b: 7, stone: beam, nx: 2, ny: 4, lit: .45 });
    }
    S.rect(0, y + 4, 1024, 24, shade(beam, .9), 205, 220, '#000'); S.rect(0, y + 28, 1024, 9, 'rgba(20,12,8,.5)'); S.rect(0, y + 326, 1024, 15, shade(beam, 1.05), 185, 220, '#000'); for (let q = 16; q < 1024; q += 64) S.rect(q, y + 6, 16, 26, shade(beam, .62), 235);
  }
  S.speckle(16); return S.mat({ n: 4 });
}
function stone(seed) {
  const S = new Sheet(1024, 1024, seed); ashlar(S, 0, 0, 1024, 1024, 128, 34.13, '#dcd0b4', .1, .84);
  for (let j = 0; j < 3; j++) { for (let i = 0; i < 4; i++) win(S, i * B + 128, j * SH + 74, 104, 222, { key: 1, b: 17, stone: '#e6dcc4', ny: 5, rail: 1, lit: .4 }); S.rect(0, j * SH, 1024, 18, '#e8dec8', 195, 225, '#000'); S.rect(0, j * SH + 18, 1024, 7, 'rgba(40,32,20,.4)'); }
  S.grime(.12); S.speckle(12); return S.mat();
}
function plaster(seed, shut) {
  const S = new Sheet(1024, 1024, seed); S.rect(0, 0, 1024, 1024, '#e4dccb', 125, 238, '#000'); S.grime(.13, 300);
  for (let j = 0; j < 3; j++) { for (let i = 0; i < 4; i++) win(S, i * B + 128, j * SH + 86, 96, 196, { b: 13, stone: '#c9c0ae', shut: (i + j) % 5 == 4 ? null : shut, ny: 4, lit: .42 }); S.rect(0, j * SH, 1024, 10, '#cfc6b3', 165, 225, '#000'); }
  S.speckle(14); return S.mat();
}
function brick(seed) {
  const S = new Sheet(1024, 1024, seed); S.rect(0, 0, 1024, 1024, '#a08c7c', 95, 235, '#000');
  for (let y = 0, r = 0; y < 1024; y += 8.533, r++) for (let x = (r % 2) * -16; x < 1024; x += 32) S.rect(x + 1, y + 1, 30, 6.6, shade('#a65f47', .78 + S.r() * .42), 125 + S.r() * 14);
  for (let j = 0; j < 3; j++) { S.rect(0, j * SH, 1024, 20, '#d9cfba', 185, 225, '#000'); for (let i = 0; i < 4; i++) win(S, i * B + 128, j * SH + 80, 108, 206, { key: 1, b: 17, stone: '#d9cfba', nx: 2, ny: 3, rail: j == 1, lit: .4 }); }
  S.grime(.12); return S.mat();
}
function modern(seed) {
  const S = new Sheet(1024, 1024, seed); S.rect(0, 0, 1024, 1024, '#d5d3cc', 125, 220, '#000');
  for (let j = 0; j < 3; j++) { S.rect(0, j * SH, 1024, 46, '#bdbbb4', 150, 220); for (let i = 0; i < 4; i++) { const x = i * B; S.rect(x, j * SH, 3, SH, '#9a9993', 90); glass(S, x + 34, j * SH + 84, 188, 176, 2, 1, '#4a4e52', S.r() < .4); if ((i + j) % 2) { S.rect(x + 20, j * SH + 200, 216, 100, '#8fa3a8', 200, 60); for (let q = 0; q < 216; q += 54) S.rect(x + 20 + q, j * SH + 200, 3, 100, '#5a6468', 220); } else S.streak(x + 34, j * SH + 262, 188, 60, .2); } }
  S.grime(.1); S.speckle(9); return S.mat({ n: 2.5 });
}
function grand(seed) {
  const S = new Sheet(1024, 1024, seed); ashlar(S, 0, 0, 1024, 1024, 128, 42.67, '#e3d8bd', .08, .86);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
    const x = i * B, y = j * 512, cx = x + 128, w = 116, t = y + 150, h = 290;
    S.path((g) => { g.arc(cx, t, w / 2 + 20, Math.PI, 0); g.rect(cx - w / 2 - 20, t, w + 40, h + 14); }, '#efe6cf', 175, 225, '#000');
    glass(S, cx - w / 2, t, w, h, 2, 5, '#ebe7dc', S.r() < .6);
    const lit = S.r() < .6; S.path((g) => { g.arc(cx, t, w / 2, Math.PI, 0); }, '#3d4c57', 40, 25, lit ? '#ffd489' : '#000'); S.line([[cx, t], [cx, t - w / 2]], 5, '#ebe7dc', 60); S.line([[cx, t], [cx - 40, t - 42]], 4, '#ebe7dc', 60); S.line([[cx, t], [cx + 40, t - 42]], 4, '#ebe7dc', 60);
    for (const px of [x - 21, x + 235]) { S.rect(px, y + 52, 42, 460, '#f0e7d2', 200, 225, '#000'); S.rect(px + 9, y + 82, 4, 390, '#cfc4a8', 170); S.rect(px + 28, y + 82, 4, 390, '#cfc4a8', 170); S.rect(px - 6, y + 50, 54, 22, '#e8dfc8', 230); S.rect(px - 6, y + 484, 54, 28, '#e8dfc8', 230); }
    for (let q = 0; q < 6; q++) S.rect(cx - 52 + q * 18, t + h - 58, 10, 56, '#e9dfc7', 200, 225, '#000'); S.rect(cx - 62, t + h - 68, 124, 10, '#efe6cf', 220, 225, '#000');
    S.rect(x, y, 256, 30, '#ede4cd', 220, 225, '#000'); S.rect(x, y + 30, 256, 18, '#cabf a5'.replace(' ', ''), 150); for (let q = 4; q < 256; q += 20) S.rect(x + q, y + 30, 10, 12, '#e6dcc4', 210);
  }
  S.grime(.1); S.speckle(10); return S.mat({ n: 4 });
}
function church(seed) {
  const S = new Sheet(1024, 1024, seed); ashlar(S, 0, 0, 1024, 1024, 85.33, 42.67, '#b3aa98', .2, .7);
  for (let i = 0; i < 2; i++) {
    const cx = i * 512 + 256, w = 150, y = 330, h = 470; const arc = (k) => (g) => { g.moveTo(cx - w / 2 - k, y + h + k); g.lineTo(cx - w / 2 - k, y); g.quadraticCurveTo(cx - w / 2 - k, y - 130 - k, cx, y - 200 - k); g.quadraticCurveTo(cx + w / 2 + k, y - 130 - k, cx + w / 2 + k, y); g.lineTo(cx + w / 2 + k, y + h + k); };
    S.path(arc(30), '#c8bfab', 175, 225, '#000'); S.path(arc(14), '#a59c89', 120); S.path(arc(0), '#2c3a4a', 40, 40, '#5a4630');
    const g = S.g[0]; g.save(); g.beginPath(); arc(0)(g); g.clip(); for (let q = 0; q < 260; q++) { g.fillStyle = ['#7a2f38', '#2d4f7d', '#b48a3a', '#3b6a55', '#43315f', '#8fa7b5'][S.r() * 6 | 0]; g.globalAlpha = .5; g.fillRect(cx - 80 + S.r() * 150, y - 200 + S.r() * 690, 12, 20); } g.restore();
    for (const q of [-25, 25]) S.line([[cx + q, y - 130], [cx + q, y + h]], 9, '#c0b7a3', 170); for (let q = y; q < y + h; q += 95) S.line([[cx - 75, q], [cx + 75, q]], 5, '#8d8574', 130);
    S.rect(i * 512 - 34, 60, 68, 964, null); ashlar(S, i * 512 + (i ? -34 : 0), 60, i ? 68 : 34, 964, 34, 42.67, '#c1b8a5', .15, .7); if (!i) ashlar(S, 990, 60, 34, 964, 34, 42.67, '#c1b8a5', .15, .7);
  }
  S.rect(0, 0, 1024, 34, '#c6bda9', 200, 225, '#000'); S.grime(.22, 300); S.speckle(16); return S.mat({ n: 4 });
}
function groundStone(seed, col) {
  const S = new Sheet(1024, 512, seed); ashlar(S, 0, 0, 1024, 512, 102.4, 51.2, col, .2, .66);
  for (let i = 0; i < 4; i++) { const cx = i * 256 + 128; if (i == 1) { S.path((g) => { g.arc(cx, 170, 82, Math.PI, 0); g.rect(cx - 82, 168, 164, 344); }, '#c9c1b0', 170); const c = ['#27403a', '#5b2a26', '#2b3a55'][seed % 3]; S.path((g) => { g.arc(cx, 170, 62, Math.PI, 0); g.rect(cx - 62, 168, 124, 344); }, c, 60, 120); S.rect(cx - 2, 120, 4, 392, 'rgba(0,0,0,.5)', 20); for (const q of [-52, 10]) for (const y of [190, 330]) { S.rect(cx + q, y, 42, 120, shade(c, 1.25), 90); S.rect(cx + q + 6, y + 6, 30, 108, shade(c, .85), 70); } S.rect(cx + 6, 330, 8, 8, '#d3b25a', 140, 60); } else win(S, cx, 130, 106, 250, { b: 18, stone: '#cfc7b6', key: 1, ny: 4, lit: .35 }); }
  S.rect(0, 0, 1024, 26, '#cfc6b4', 200, 225, '#000'); S.rect(0, 26, 1024, 8, 'rgba(20,16,10,.4)'); S.grime(.2, 120); const g = S.g[0], q = g.createLinearGradient(0, 400, 0, 512); q.addColorStop(0, 'rgba(40,38,28,0)'); q.addColorStop(1, 'rgba(40,38,28,.5)'); g.fillStyle = q; g.fillRect(0, 400, 1024, 112); S.speckle(18); return S.mat({ n: 4 });
}
export const SHOPS = ['BOULANGERIE', 'CRÊPERIE', 'LIBRAIRIE', 'CAFÉ DU COIN', 'DISQUES', 'FROMAGERIE', 'BAR', 'FLEURS'];
function shops(seed) {
  const S = new Sheet(4096, 512, seed), cols = ['#7a2e2a', '#23405e', '#2c4a3a', '#8a5a22', '#1f1f24', '#c9a23c', '#5a1f35', '#4c7a68'];
  SHOPS.forEach((n, i) => {
    const x = i * 512, c = cols[i]; S.rect(x, 0, 512, 512, '#bfb6a4', 120, 230, '#000'); S.rect(x + 14, 20, 484, 492, c, 150, 110, '#000');
    S.rect(x + 14, 26, 484, 84, shade(c, 1.12), 190, 100, '#000'); S.rect(x + 14, 110, 484, 7, 'rgba(0,0,0,.45)');
    for (const L of [0, 3]) { const g = S.g[L]; g.fillStyle = L ? '#ffe9b8' : '#f8ecd0'; g.font = '600 52px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + 256, 70, 440); }
    const pane = (px, w) => {
      S.rect(px - 8, 132, w + 16, 330, shade(c, .75), 170); S.rect(px, 140, w, 300, '#3b2c1f', 40, 25, '#e0a45a'); const g = S.g[0];
      const q = g.createLinearGradient(0, 140, 0, 440); q.addColorStop(0, '#6e5233'); q.addColorStop(1, '#2d2018'); g.fillStyle = q; g.fillRect(px, 140, w, 300);
      for (const sy of [250, 340, 425]) { g.fillStyle = '#8b6a45'; g.fillRect(px, sy, w, 6); for (let k = px + 8; k < px + w - 24; k += 26) { const col = { 0: ['#c98f4a', '#e0b26a', '#a86c33'], 1: ['#e8c98d', '#c99a55', '#f0e6d0'], 2: ['#8a3030', '#2f5a80', '#d8c89a', '#3a6a50'], 5: ['#ecd98a', '#f3ead0', '#d99a40'], 7: ['#d4527a', '#e8c040', '#8a4fa8', '#4a8a4a'] }[i] || ['#7a9a6a', '#c0843a', '#a04030', '#d0c0a0']; g.fillStyle = col[S.r() * col.length | 0]; const h = 18 + S.r() * 34; if (i == 2 || i == 4) g.fillRect(k, sy - h, 18, h); else { g.beginPath(); g.ellipse(k + 11, sy - h / 2, 11, h / 2, 0, 0, 7); g.fill(); } } }
      const r = g.createLinearGradient(px, 140, px + w, 440); r.addColorStop(0, 'rgba(210,230,245,.38)'); r.addColorStop(.35, 'rgba(210,230,245,.04)'); r.addColorStop(.5, 'rgba(210,230,245,.2)'); r.addColorStop(.6, 'rgba(210,230,245,.02)'); g.fillStyle = r; g.fillRect(px, 140, w, 300);
    };
    pane(x + 40, 150); pane(x + 322, 150); S.rect(x + 212, 126, 88, 386, shade(c, .68), 60, 110); S.rect(x + 224, 140, 64, 240, '#4b5a60', 30, 25, '#e0a45a'); S.rect(x + 224, 396, 64, 96, shade(c, 1.05), 90); S.rect(x + 282, 300, 5, 40, '#d8c070', 160, 50);
  });
  S.grime(.08, 200); return S.mat({ n: 3 });
}
function groundModern(seed) { const S = new Sheet(1024, 512, seed); S.rect(0, 0, 1024, 512, '#a9a7a1', 125, 215, '#000'); for (let i = 0; i < 4; i++) { glass(S, i * 256 + 16, 70, 224, 400, 2, 1, '#34383c', S.r() < .6); } S.rect(0, 0, 1024, 44, '#8f8e89', 180); S.grime(.12, 80); return S.mat({ n: 2.5 }); }

function flat(size, seed, fn, n, o) { const S = new Sheet(size, size, seed); fn(S); const m = S.mat({ n, m: { emissiveMap: null, emissive: 0, ...o } }); return m; }
const setts = (S, col, bw, bh, vary) => { S.rect(0, 0, S.w, S.h, shade(col, .5), 70, 245); let r = 0; for (let y = 0; y < S.h; y += bh, r++) for (let x = (r % 2) * -bw / 2; x < S.w; x += bw) { const a = S.r() * 2, k = 1 - vary / 2 + S.r() * vary, H = 125 + S.r() * 35; if (x < 0 || x + bw > S.w) S.r(); const cc = shade(col, x < 0 || x + bw > S.w ? 1 : k), hh = x < 0 || x + bw > S.w ? 140 : H; S.rect(x + 2 + a / 2, y + 2, bw - 4 - a / 2, bh - 4, cc, hh, 190 + S.r() * 40); S.rect(x + 5, y + 4, bw - 12, 3, 'rgba(255,255,255,.1)'); } S.grime(.2, 60); S.speckle(22); };

export function makeMaterials() {
  const M = {
    timber0: timber(3, '#8b3a2c', '#ead9b8'), timber1: timber(7, '#4a3226', '#efe6d2'), timber2: timber(11, '#4d6a78', '#eee3cb'), timber3: timber(13, '#b07a35', '#ddcba8'),
    stone: stone(5), plaster0: plaster(8, '#8fa3a6'), plaster1: plaster(9, '#b9b2a2'), brick: brick(6), modern: modern(4), grand: grand(12), church: church(15),
    g_stone0: groundStone(21, '#a59d90'), g_stone1: groundStone(22, '#b9ad97'), g_shop: shops(23), g_modern: groundModern(24),
    slate: flat(512, 31, (S) => { S.rect(0, 0, 512, 512, '#2f353e', 60, 170); for (let j = 0; j < 16; j++) for (let i = -1; i < 16; i++) { const k = .8 + S.r() * .45; S.rect(i * 32 + (j % 2) * 16 + 1, j * 32, 30, 31, i < 0 || i == 15 ? '#4e5966' : shade('#4e5966', k), 150 - S.r() * 30, 120 + S.r() * 60); S.rect(i * 32 + (j % 2) * 16, j * 32 + 27, 32, 5, 'rgba(10,12,16,.5)', 80); } S.grime(.2, 40); }, 4),
    flatroof: flat(256, 32, (S) => { S.rect(0, 0, 256, 256, '#8c8a85', 120, 240); S.speckle(50); }, 1),
    trim: flat(256, 33, (S) => { S.rect(0, 0, 256, 256, '#ddd4c1', 125, 225); S.rect(0, 0, 3, 256, '#a79d89', 90); S.grime(.15, 40); S.speckle(16); }, 2),
    ground: flat(1024, 34, (S) => setts(S, '#b1aa9d', 128, 85.33, .16), 2.5),
    plaza: flat(1024, 35, (S) => setts(S, '#a39a8c', 64, 51.2, .3), 4),
    cobble: flat(1024, 36, (S) => setts(S, '#8f8980', 51.2, 34.13, .36), 5),
    asphalt: flat(512, 37, (S) => { S.rect(0, 0, 512, 512, '#55565a', 120, 225); for (let i = 0; i < 5000; i++) S.rect(S.r() * 512, S.r() * 512, 2, 2, grey(60 + S.r() * 80), 90 + S.r() * 90); S.grime(.16, 40); S.speckle(26); }, 1.6),
    kerb: flat(256, 38, (S) => { S.rect(0, 0, 256, 256, '#cfcac0', 125, 220); S.grime(.15, 30); S.speckle(24); }, 1),
    grass: flat(512, 39, (S) => { S.rect(0, 0, 512, 512, '#5d7a3a', 120, 245); for (let i = 0; i < 9000; i++) S.rect(S.r() * 512, S.r() * 512, 2, 3 + S.r() * 6, shade(['#6b8c40', '#4c6a2e', '#7d9a4c', '#587838'][S.r() * 4 | 0], .8 + S.r() * .5), 80 + S.r() * 120); }, 2),
    sand: flat(512, 40, (S) => { S.rect(0, 0, 512, 512, '#c9b48c', 120, 240); S.grime(.12, 60); S.speckle(34); }, 1),
    pitch: flat(256, 41, (S) => { S.rect(0, 0, 256, 256, '#a5563e', 120, 240); S.speckle(20); }, 1),
    quay: flat(512, 42, (S) => { ashlar(S, 0, 0, 512, 512, 128, 64, '#8f8a7c', .3, .55); S.grime(.3, 80); S.speckle(20); }, 4),
  };
  // matières des monuments
  const pierre = (seed, c, v, j) => flat(1024, seed, (S) => { ashlar(S, 0, 0, 1024, 1024, 204.8, 85.33, c, v, j); S.grime(.07, 120); S.speckle(14); }, 3.5);
  M.granit = pierre(71, '#a08d74', .4, .68); M.tuf = pierre(72, '#ebe1ca', .07, .84); M.uni = flat(128, 73, (S) => { S.rect(0, 0, 128, 128, '#efe9dc', 125, 190); S.speckle(12); }, 1);
  M.briques = flat(1024, 74, (S) => { S.rect(0, 0, 1024, 1024, '#b9a78d', 95, 235); for (let r = 0; r < 32; r++) for (let i = -1; i < 16; i++) { const d = Math.abs(((i + 16) % 4) + (r % 2) / 2 - 2) * 2 + Math.abs((r % 8) - 4), k = d >= 4 || d < 1.5; S.rect(i * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 27, shade(k ? '#c65f3e' : '#efd09a', i < 0 || i == 15 ? 1 : .86 + S.r() * .28), 135, 225); } S.grime(.12, 60); }, 3);
  for (const l of [0, 1]) { const S = new Sheet(256, 512, 75 + l); glass(S, 0, 0, 256, 512, 3, 6, '#e9e5d8', !l); M['vitre' + l] = S.mat({ n: 2 }); }
  { const c = mk(512, 512), e = mk(512, 512), g = c.getContext('2d'), q = e.getContext('2d'), R = rng(78); q.fillStyle = '#000'; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { g.fillStyle = `rgba(${150 + R() * 40},${180 + R() * 30},${195 + R() * 30},${.2 + R() * .16})`; g.fillRect(i * 64, j * 171, 64, 171); q.fillStyle = '#6a4d24'; q.fillRect(i * 64, j * 171, 64, 171); } g.fillStyle = '#7d9a98'; q.fillStyle = '#000'; for (const k of [g, q]) { for (let i = 0; i < 8; i++) k.fillRect(i * 64 - 3, 0, 6, 512); k.fillRect(509, 0, 3, 512); for (let j = 0; j < 3; j++) k.fillRect(0, j * 171 - 5, 512, 10); } M.verriere = new THREE.MeshStandardMaterial({ map: tex(c), emissiveMap: tex(e), emissive: 0xffffff, emissiveIntensity: 0, transparent: true, side: 2, depthWrite: false, roughness: .15, vertexColors: true }); }
  M.porte = flat(256, 79, (S) => { S.rect(0, 0, 256, 256, '#5b3a24', 120, 150); for (const x of [14, 138]) for (const [y, h] of [[14, 66], [94, 66], [174, 68]]) { S.rect(x, y, 104, h, '#43291a', 80); S.rect(x + 10, y + 9, 84, h - 18, '#6d4830', 150); } S.rect(126, 0, 4, 256, '#1d120b', 30); S.rect(134, 120, 9, 9, '#caa24c', 200, 60); }, 4);
  M.grille = flat(256, 80, (S) => { S.rect(0, 0, 256, 256, '#20272b', 60, 200); for (let x = 6; x < 256; x += 25) S.rect(x, 0, 8, 256, '#7d9a98', 200, 130); for (const y of [0, 96, 240]) S.rect(0, y, 256, 14, '#6e8a88', 210, 130); }, 3);
  M.zinc = flat(512, 81, (S) => { S.rect(0, 0, 512, 512, '#8d979c', 120, 120); for (let x = 0; x < 512; x += 64) { S.rect(x, 0, 6, 512, '#a9b2b6', 220, 110); S.rect(x + 6, 0, 5, 512, 'rgba(30,36,42,.4)', 90); } S.grime(.2, 40); S.speckle(8); }, 2.5);
  M.or = new THREE.MeshStandardMaterial({ color: 0xe5b040, metalness: .9, roughness: .28 });
  { const c = mk(64, 64), g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#e8b544'; g.lineWidth = 5; g.fillRect(0, 56, 64, 8); g.fillRect(29, 6, 6, 52); g.beginPath(); g.arc(32, 14, 8, 0, 7); g.fill(); g.beginPath(); g.arc(12, 46, 14, -1.6, 1); g.arc(52, 46, 14, 2.1, 4.7); g.stroke(); M.crete = new THREE.MeshStandardMaterial({ map: tex(c), alphaTest: .4, side: 2, metalness: .7, roughness: .35 }); }
  const D = new Sheet(256, 256, 51); D.rect(0, 0, 256, 256, '#cfc5b0', 150, 225, '#000'); glass(D, 52, 40, 152, 190, 2, 3, '#ece8de', true); M.dormer = D.mat();
  for (const k of ['ground', 'plaza', 'cobble', 'asphalt', 'kerb', 'grass', 'sand', 'pitch']) { M[k].vertexColors = false; M[k].polygonOffset = true; }
  // garde-corps
  const r = mk(256, 128), g = r.getContext('2d'); g.fillStyle = '#26352f'; g.fillRect(0, 6, 256, 9); g.fillRect(0, 108, 256, 7); g.fillRect(0, 0, 10, 128); for (let x = 20; x < 256; x += 21) g.fillRect(x, 10, 6, 100);
  M.rail = new THREE.MeshStandardMaterial({ map: tex(r), alphaTest: .4, side: 2, roughness: .5, metalness: .4 });
  // feuillage
  const lf = (seed, cols) => { const c = mk(256, 256), q = c.getContext('2d'), R = rng(seed); for (let i = 0; i < 230; i++) { const a = R() * 7, d = Math.sqrt(R()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; q.fillStyle = shade(cols[R() * cols.length | 0], .6 + R() * .7); q.save(); q.translate(x, y); q.rotate(R() * 7); q.beginPath(); q.ellipse(0, 0, 13, 6.5, 0, 0, 7); q.fill(); q.restore(); } const t = tex(c); return new THREE.MeshStandardMaterial({ map: t, alphaTest: .45, side: 2, roughness: .85, vertexColors: true }); };
  M.leaf0 = lf(61, ['#6f8f3c', '#54752f', '#86a24a']); M.leaf1 = lf(62, ['#8a9a45', '#6b7f35', '#a2ad58']);
  M.bark = new THREE.MeshStandardMaterial({ color: 0x5d5042, roughness: 1 });
  const wn = mk(256, 256), wg = wn.getContext('2d'), im = wg.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = Math.PI * 2 / 256; const v = Math.sin(x * k * 3 + Math.sin(y * k * 2) * 2) + Math.sin(y * k * 5 + Math.sin(x * k * 3) * 1.5) + .6 * Math.sin((x + y) * k * 9 + Math.sin(y * k * 4)) + .4 * Math.sin((x - 2 * y) * k * 7); const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 128 + v * 38; im.data[i + 3] = 255; } wg.putImageData(im, 0, 0);
  M.water = new THREE.MeshStandardMaterial({ color: 0x3c4a3c, roughness: .07, metalness: .1, normalMap: normalFrom(wn, 2.2), envMapIntensity: 1.3 }); M.water.normalScale.set(.35, .35);
  return M;
}
export { mk, tex, shade };
