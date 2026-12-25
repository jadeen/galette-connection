// Construit Rennes en 3D à partir du plan OpenStreetMap
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, SHOPS, mk, tex } from './textures.js';

const CELL = 250, G = 12;
const V2 = (x, y) => new THREE.Vector2(x, y);
export const pair = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
export const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) != (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
const lin = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };
const TINTS = { timber: ['#ffffff', '#fff2e0', '#f6efe6', '#ffe9cf'], stone: ['#ffffff', '#fff6e6', '#efe9df', '#f8eedd'], plaster: ['#ffffff', '#f7e3c4', '#f2d6bd', '#e6e4dc', '#f6eccf', '#dfe3df', '#f0cfb4'], brick: ['#ffffff', '#f2e0d5', '#e8d6c8'], modern: ['#ffffff', '#ece6da', '#dfe4e6', '#f5e9d8'], grand: ['#ffffff'], church: ['#ffffff', '#f2ece0'] };

export class City {
  constructor(D, M, scene) {
    this.D = D; this.M = M; this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.chunks = new Map(); this.segs = []; this.grid = new Map(); this.circ = new Map(); this.bgrid = new Map(); this.R = rng(29);
    this.waterP = D.water.map((p) => p.map(pair)); this.nightMats = [];
  }
  buf(x, z, m) { const k = Math.floor(x / CELL) + '_' + Math.floor(z / CELL) + '|' + m; let b = this.chunks.get(k); if (!b) this.chunks.set(k, b = new Buf()); return b; }
  addSeg(ax, az, bx, bz, h, kind = 0) {
    const s = { ax, az, bx, bz, h, kind }, L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / (G / 2)) || 1, seen = new Set;
    for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, k = Math.floor(x / G) * 10007 + Math.floor(z / G); if (!seen.has(k)) { seen.add(k); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(s); } }
  }
  addCirc(x, z, r) { const k = Math.floor(x / G) * 10007 + Math.floor(z / G); if (!this.circ.has(k)) this.circ.set(k, []); this.circ.get(k).push([x, z, r]); }
  near(map, x, z, r, fn) { for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const l = map.get(i * 10007 + j); if (l) for (const s of l) fn(s); } }
  // repousse un cercle hors des murs ; renvoie le vecteur normal du choc
  push(o, r, y = 0) {
    let hit = null; for (let it = 0; it < 2; it++) {
      this.near(this.grid, o.x, o.z, r + 1, (s) => { if (y > s.h) return; const dx = s.bx - s.ax, dz = s.bz - s.az, l = dx * dx + dz * dz; let t = l ? ((o.x - s.ax) * dx + (o.z - s.az) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); const px = o.x - s.ax - t * dx, pz = o.z - s.az - t * dz, d = Math.hypot(px, pz); if (d < r && d > 1e-5) { o.x += px / d * (r - d); o.z += pz / d * (r - d); hit = [px / d, pz / d]; } });
      this.near(this.circ, o.x, o.z, r + 2, (c) => { const px = o.x - c[0], pz = o.z - c[1], d = Math.hypot(px, pz), q = r + c[2]; if (d < q && d > 1e-5) { o.x += px / d * (q - d); o.z += pz / d * (q - d); hit = [px / d, pz / d]; } });
    } return hit;
  }
  // distance libre le long d'un rayon horizontal
  ray(x, z, dx, dz, max, y0 = 1.6, dy = 0) {
    let best = max; const seen = new Set; for (let t = 0; t <= max + G; t += G / 2) this.near(this.grid, x + dx * t, z + dz * t, .1, (s) => { if (seen.has(s) || s.kind) return; seen.add(s); const ex = s.bx - s.ax, ez = s.bz - s.az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) return; const qx = s.ax - x, qz = s.az - z, u = (qx * ez - qz * ex) / den, w = (qx * dz - qz * dx) / den; if (u > 0 && u < best && w >= 0 && w <= 1 && y0 + dy * u < s.h) best = u; }); return best;
  }
  inBuilding(x, z) { const l = this.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40)); return !!l && l.some((b) => inside(x, z, b.r) && !b.h.some((h) => inside(x, z, h))); }
  inWater(x, z) { for (const p of this.waterP) if (inside(x, z, p[0]) && !p.slice(1).some((h) => inside(x, z, h))) return !this.onRoad(x, z, 1.4, 1); return false; }
  onRoad(x, z, pad, br) { let y = false; this.near(this.rgrid, x, z, 12, (s) => { if (!y && (!br || s.b) && this.sd(x, z, s) < s.w / 2 + pad) y = true; }); return y; }
  sd(x, z, s) { const dx = s.bx - s.ax, dz = s.bz - s.az, l = dx * dx + dz * dz; let t = l ? ((x - s.ax) * dx + (z - s.az) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - s.ax - t * dx, z - s.az - t * dz); }
  street(x, z) { let b = 40, n = null; this.near(this.rgrid, x, z, 30, (s) => { if (!s.n) return; const d = this.sd(x, z, s); if (d < b) { b = d; n = s.n; } }); return n; }
  free(x, z, r = 1.2) { for (let k = 0; k < 400; k++) { const a = k * 2.4, d = Math.sqrt(k) * 1.6, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (this.inBuilding(X, Z) || this.inWater(X, Z)) continue; const o = { x: X, z: Z }; if (!this.push(o, r)) return o; } return { x, z }; }

  async build(progress) {
    const D = this.D; this.index(); this.graphs(); progress(.1); await 0;
    this.spotsOnWalls(); let n = 0; for (const b of D.b) { this.building(b); if (++n % 500 == 0) { progress(.1 + .4 * n / D.b.length); await new Promise((r) => setTimeout(r)); } }
    this.landmarks(); this.ground(); progress(.65); await new Promise((r) => setTimeout(r)); this.river(); this.trees(); this.furniture(); progress(.85); await new Promise((r) => setTimeout(r));
    for (const [k, b] of this.chunks) { const m = k.split('|')[1], me = new THREE.Mesh(b.geo(), this.M[m]); const gr = m[0] == '_'; me.receiveShadow = true; me.castShadow = !gr && m != 'rail'; me.matrixAutoUpdate = false; this.group.add(me); }
    this.chunks.clear(); this.nightMats = Object.values(this.M).filter((m) => m.emissiveMap); this.map(); progress(1);
  }
  index() {
    for (const b of this.D.b) { b.r = pair(b.o); b.hr = (b.h || []).map(pair); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of b.r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } b.bb = [x0, z0, x1, z1]; const e = { r: b.r, h: b.hr }; for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) { const k = i * 10007 + j; if (!this.bgrid.has(k)) this.bgrid.set(k, []); this.bgrid.get(k).push(e); } }
    this.rgrid = new Map; const sv = this.grid; this.grid = this.rgrid; for (const r of this.D.roads) { const p = r.pts = pair(r.p); for (let i = 1; i < p.length; i++) { this.addSeg(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], 0); const l = this.grid; } } this.grid = sv;
    // largeur et nom sur chaque segment
    const all = new Map; for (const r of this.D.roads) for (let i = 1; i < r.pts.length; i++) all.set(r.pts[i - 1].join() + '|' + r.pts[i].join(), r); for (const l of this.rgrid.values()) for (const s of l) { const r = all.get([s.ax, s.az].join() + '|' + [s.bx, s.bz].join()); s.w = r.w; s.n = r.n; s.b = r.b; }
  }
  graphs() {
    const drive = /ary|resid|living|unclass/, mkG = () => ({ n: new Map, }); this.car = mkG(); this.ped = mkG(); const add = (g, i, p) => { if (!g.n.has(i)) g.n.set(i, { i, x: p[0], z: p[1], e: [] }); return g.n.get(i); };
    for (const r of this.D.roads) { const D = drive.test(r.k) && !r.x, W = !/ary$|_link|cycle|busway/.test(r.k) && !r.x; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; if (D) { const A = add(this.car, r.i[i - 1], a), B = add(this.car, r.i[i], b); const o = r.o || 0; A.e.push({ t: B, l, r, ok: o >= 0 }); B.e.push({ t: A, l, r, ok: o <= 0 }); } if (W) { const A = add(this.ped, r.i[i - 1], a), B = add(this.ped, r.i[i], b); A.e.push({ t: B, l, r, ok: true }); B.e.push({ t: A, l, r, ok: true }); } } }
    for (const g of [this.car, this.ped]) { // garde la plus grande composante
      let best = []; const seen = new Set; for (const s of g.n.values()) { if (seen.has(s)) continue; const c = [s]; seen.add(s); for (let i = 0; i < c.length; i++) for (const e of c[i].e) if (!seen.has(e.t)) { seen.add(e.t); c.push(e.t); } if (c.length > best.length) best = c; } g.list = best; }
  }
  nearest(g, x, z) { let b = null, d = 1e9; for (const n of g.list) { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < d) { d = q; b = n; } } return b; }
  route(g, x0, z0, x1, z1, oneway = false) {
    const a = this.nearest(g, x1, z1), t = this.nearest(g, x0, z0), dist = new Map([[a, 0]]), prev = new Map, heap = [[0, a]]; // recherche A* depuis l'arrivée
    const pushH = (v) => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
    const done = new Set; while (heap.length) { const [, n] = pop(); if (done.has(n)) continue; done.add(n); if (n == t) break; for (const e of n.e) { const d = dist.get(n) + e.l; if (d < (dist.get(e.t) ?? 1e9)) { dist.set(e.t, d); prev.set(e.t, n); pushH([d + Math.hypot(e.t.x - t.x, e.t.z - t.z), e.t]); } } }
    const o = []; let n = t; while (n) { o.push([n.x, n.z]); n = prev.get(n); } return o;
  }
  spotsOnWalls() {
    this.shopEdges = new Set; this.terr = []; for (const [x, z, bar] of this.D.spots) { const l = [...(this.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40)) || [])]; let best = null, bd = 9; for (const e of l) for (let i = 0; i < e.r.length; i++) { const a = e.r[i], b = e.r[(i + 1) % e.r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3.2) continue; const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, mx = (a[0] + b[0]) / 2 + nx * 2, mz = (a[1] + b[1]) / 2 + nz * 2; const d = this.sd(x, z, { ax: a[0], az: a[1], bx: b[0], bz: b[1] }); if (d < bd && !this.inBuilding(mx, mz)) { bd = d; best = [a, b, nx, nz, L]; } } if (best) { this.shopEdges.add(best[0].join()); if (bar) this.terr.push(best); } }
  }
  building(b) {
    const R = rng((b.bb[0] * 73 + b.bb[1] * 131) | 0), k = b.k, cx = (b.bb[0] + b.bb[2]) / 2, cz = (b.bb[1] + b.bb[3]) / 2; const tl = TINTS[k], T = lin(tl[R() * tl.length | 0], .93 + R() * .12), T0 = T.map((v) => v * .62);
    const big = k == 'grand', ch = k == 'church', sh = big ? 5 : 3, gh = ch || big ? 0 : 3.7, up = big ? Math.max(2, Math.min(b.l, 3)) : ch ? 0 : b.l - 1, H = b.H = ch ? 5 + b.l * 2.4 : gh + up * sh + .3;
    const mU = k == 'timber' ? 'timber' + (R() * 4 | 0) : k == 'plaster' ? 'plaster' + (R() * 2 | 0) : k, mG = k == 'modern' ? 'g_modern' : R() < .5 ? 'g_stone0' : 'g_stone1'; const seed = R() * 4 | 0;
    const wall = (r, hole) => {
      const n = r.length; for (let i = 0; i < n; i++) {
        const a = r[i], c = r[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); if (L < .05) continue; const nx = dz / L, nz = -dx / L; this.addSeg(a[0], a[1], c[0], c[1], H);
        const q = (m, y0, y1, u0, u1, v0, v1, c0, c1, o = 0) => { const B = this.buf(cx, cz, m), ox = nx * o, oz = nz * o; const s = B.v(c[0] + ox, y0, c[1] + oz, nx, 0, nz, u0, v0, c0); B.v(a[0] + ox, y0, a[1] + oz, nx, 0, nz, u1, v0, c0); B.v(a[0] + ox, y1, a[1] + oz, nx, 0, nz, u1, v1, c1); B.v(c[0] + ox, y1, c[1] + oz, nx, 0, nz, u0, v1, c1); B.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };
        if (ch) { const w = Math.round(L / 6) / 2; q('church', 0, H, L < 3.5 ? 0 : 0, L < 3.5 ? .06 : Math.max(.5, w), 0, 1, T0, T); continue; }
        const nb = L < 1.5 ? 0 : Math.max(1, Math.round(L / (big ? 3.6 : 2.7))), u0 = nb ? ((seed + i) % 4) / 4 : 0, u1 = nb ? u0 + nb / 4 : .02;
        if (big) { q('grand', 0, H, u0, u1, 0, H / 10, T0, T); continue; }
        if (!hole && this.shopEdges.has(a.join())) { const ns = Math.max(1, Math.round(L / 5.4)), s = (R() * 8 | 0) / 8; q('g_shop', 0, gh, s, s + ns / 8, 0, 1, lin('#fff', .7), lin('#fff')); } else q(mG, 0, gh, u0, u1, 0, 1, T0, T);
        if (up > 0) { const v0 = (seed % 3) / 3; q(mU, gh, H, u0, u1, v0, v0 + up / 3, T, T, k == 'timber' && L > 3 && !hole ? .18 : 0); }
      }
      // corniche
      const off = k == 'timber' ? .5 : big ? .7 : k == 'modern' ? .12 : .34, hh = big ? .8 : .32, B = this.buf(cx, cz, 'trim'), P = r.map((p, i) => { const a = r[(i + n - 1) % n], c = r[(i + 1) % n]; let l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1; const n1 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1], n2 = [(c[1] - p[1]) / l2, -(c[0] - p[0]) / l2]; const d = Math.max(.5, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] + (n1[0] + n2[0]) / d * off, p[1] + (n1[1] + n2[1]) / d * off]; }), TT = k == 'timber' ? lin('#6a5140') : T, y1 = H + .04, y0 = y1 - hh;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[i], c = P[j], ai = r[i], ci = r[j], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .05) continue; const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L; let s = B.v(c[0], y0, c[1], nx, 0, nz, 0, 0, TT); B.v(a[0], y0, a[1], nx, 0, nz, L / 2, 0, TT); B.v(a[0], y1, a[1], nx, 0, nz, L / 2, .3, TT); B.v(c[0], y1, c[1], nx, 0, nz, 0, .3, TT); B.i.push(s, s + 1, s + 2, s, s + 2, s + 3); s = B.v(ci[0], y0 - .15, ci[1], 0, -1, 0, 0, 0, T0); B.v(ai[0], y0 - .15, ai[1], 0, -1, 0, L / 2, 0, T0); B.v(a[0], y0, a[1], 0, -1, 0, L / 2, .2, T0); B.v(c[0], y0, c[1], 0, -1, 0, 0, .2, T0); B.i.push(s, s + 1, s + 2, s, s + 2, s + 3); s = B.v(c[0], y1, c[1], 0, 1, 0, 0, 0, TT); B.v(a[0], y1, a[1], 0, 1, 0, 1, 0, TT); B.v(ai[0], y1 + .02, ai[1], 0, 1, 0, 1, 1, TT); B.v(ci[0], y1 + .02, ci[1], 0, 1, 0, 0, 1, TT); B.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }
    };
    wall(b.r, false); b.hr.forEach((h) => wall(h, true));
    if (b.rv) {
      const B = this.buf(cx, cz, 'slate'), v = []; let mt = 0; for (let i = 0; i < b.rv.length; i += 3) { v.push([b.rv[i], b.rv[i + 1], b.rv[i + 2]]); mt = Math.max(mt, b.rv[i + 2]); }
      const sl = Math.min(ch ? 1.25 : big ? 1.1 : k == 'timber' ? 1.15 : .95, (big || ch ? 12 : 7) / Math.max(mt, 1)), sc = lin(['#ffffff', '#e8eaf0', '#f4ede6'][R() * 3 | 0]); b.top = H + mt * sl;
      for (const f of b.rf) {
        let q = f.map((i) => v[i]); if (q.length < 3) continue; const base = q.filter((p) => p[2] < .02); const y = (p) => H + p[2] * sl; const e = base.length > 1 ? [base[0], base[base.length - 1]] : [q[0], q[1]]; let ex = e[1][0] - e[0][0], ez = e[1][1] - e[0][1]; const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;
        const P = q.map((p) => new THREE.Vector3(p[0], y(p), p[1])); const nn = new THREE.Vector3; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; nn.x += (a.y - c.y) * (a.z + c.z); nn.y += (a.z - c.z) * (a.x + c.x); nn.z += (a.x - c.x) * (a.y + c.y); } nn.normalize(); if (nn.y < 0) nn.negate();
        if (nn.y < .06) { // pignon vertical
          const W = this.buf(cx, cz, 'trim'), gx = nn.x, gz = nn.z; const s = q.map((p) => W.v(p[0], y(p), p[1], gx, 0, gz, p[0] / 4, p[2] / 4, T)); for (const o of [[0, 1, 2], [0, 2, 1]]) W.i.push(...o.map((i) => s[i])); continue;
        }
        const tri = THREE.ShapeUtils.triangulateShape(q.map((p) => V2(p[0], p[1])), []), s0 = Math.hypot(1, sl); const s = q.map((p) => B.v(p[0], y(p), p[1], nn.x, nn.y, nn.z, (p[0] * ex + p[1] * ez) / 4, p[2] * s0 / 4, sc));
        for (const t of tri) { const [a, c, d] = t.map((i) => q[i]); const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]); const o = cr < 0 ? t : [t[0], t[2], t[1]]; B.i.push(...o.map((i) => s[i])); }
        // lucarnes
        if (!ch && base.length > 1 && el > 5 && mt > 2.6 && b.l > 2 && R() < .8) { const nd = Math.min(5, Math.floor(el / 4.2)); const hx = -ez, hz = ex; const mid = q.reduce((a, p) => [a[0] + p[0] / q.length, a[1] + p[1] / q.length], [0, 0]); const sgn = ((mid[0] - e[0][0]) * hx + (mid[1] - e[0][1]) * hz) > 0 ? 1 : -1; for (let i = 0; i < nd; i++) { const t = (i + .5) / nd * el, x = e[0][0] + ex * t + hx * sgn * .55, z = e[0][1] + ez * t + hz * sgn * .55; this.dormer(cx, cz, x, z, hx * sgn, hz * sgn, H + .5 * sl, 1.05 + (big ? .5 : 0), T); } }
      }
      // cheminées
      const hi = v.filter((p) => p[2] > mt * .7); if (!ch && hi.length) for (let i = 0; i < (b.l > 2 ? 2 : 1); i++) { const p = hi[R() * hi.length | 0]; this.box(cx, cz, 'trim', p[0], H + p[2] * sl + .5, p[1], .55 + R() * .5, 1.7, .4 + R() * .2, R() * 3, lin(['#c09078', '#d8cdb8', '#b0806a'][R() * 3 | 0])); }
    } else {
      const B = this.buf(cx, cz, 'flatroof'), pts = [...b.r, ...b.hr.flat()], tri = THREE.ShapeUtils.triangulateShape(b.r.map((p) => V2(...p)), b.hr.map((h) => h.map((p) => V2(...p)))); const s = pts.map((p) => B.v(p[0], H - .25, p[1], 0, 1, 0, p[0] / 3, p[1] / 3, [1, 1, 1])); for (const t of tri) { const [a, c, d] = t.map((i) => pts[i]); const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]); B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => s[i])); } b.top = H;
      if (b.l > 3) this.box(cx, cz, 'trim', b.r[0][0] * .3 + cx * .7, H + .9, b.r[0][1] * .3 + cz * .7, 3, 2.4, 3, 0, T);
    }
  }
  dormer(cx, cz, x, z, hx, hz, y, w, T) {
    const B = this.buf(cx, cz, 'dormer'), S = this.buf(cx, cz, 'slate'), rx = -hz, rz = hx, h = 1.6, d = 2.2, h2 = w / 2; const P = (s, u, f) => [x + rx * s * h2 + hx * f, y + u, z + rz * s * h2 + hz * f];
    const quad = (b, a, n, uv, c) => { const s = b.p.length / 3; a.forEach((p, i) => b.v(...p, ...n, ...uv[i], c)); b.i.push(s, s + 1, s + 2, s, s + 2, s + 3, s + 2, s + 1, s, s + 3, s + 2, s); };
    quad(B, [P(-1, 0, 0), P(1, 0, 0), P(1, h, 0), P(-1, h, 0)], [-hx, 0, -hz], [[0, 0], [1, 0], [1, 1], [0, 1]], T); for (const s of [-1, 1]) quad(S, [P(s, 0, 0), P(s, 0, d), P(s, h, d), P(s, h, 0)], [rx * s, 0, rz * s], [[0, 0], [.4, 0], [.4, .4], [0, .4]], [1, 1, 1]);
    for (const s of [-1, 1]) quad(S, [P(s * 1.2, h - .1, -.2), P(s * 1.2, h - .1, d), P(0, h + .65, d + .5), P(0, h + .65, -.2)], [rx * s * .6, .8, rz * s * .6], [[0, 0], [.5, 0], [.5, .25], [0, .25]], [1, 1, 1]); quad(B, [P(-1.1, h - .1, -.02), P(1.1, h - .1, -.02), P(0, h + .6, -.02), P(0, h + .6, -.02)], [-hx, 0, -hz], [[.02, .02], [.1, .02], [.05, .08], [.05, .08]], T);
  }
  box(cx, cz, m, x, y, z, w, h, d, a, c) { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(a); g.translate(x, y, z); this.geo(cx, cz, m, g, c); }
  geo(cx, cz, m, g, c) { const B = this.buf(cx, cz, m), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, s = B.p.length / 3; for (let i = 0; i < p.count; i++) B.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u.getX(i), u.getY(i), c); if (g.index) for (const i of g.index.array) B.i.push(s + i); else for (let i = 0; i < p.count; i++) B.i.push(s + i); }
  landmarks() {
    const F = (re) => this.D.b.find((b) => re.test(b.n || '')), W = [1, 1, 1], st = lin('#fff6e4'); const lathe = (b, m, x, z, pts, seg = 24, c = W) => { const g = new THREE.LatheGeometry(pts.map((p) => V2(p[0], p[1])), seg); g.translate(x, 0, z); this.geo(x, z, m, g, c); }; const put = (m, g, x, y, z, c = W) => { g.translate(x, y, z); this.geo(x, z, m, g, c); };
    const column = (x, y, z, r, h) => { put('trim', new THREE.CylinderGeometry(r * .86, r, h, 10), x, y + h / 2, z, st); put('trim', new THREE.BoxGeometry(r * 2.6, .3, r * 2.6), x, y + h, z, st); };
    const spin = (g, k = 1) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i)); return g; };
    // Mairie : beffroi au dôme bulbeux
    let b = F(/Hôtel-de-Ville de R/); if (b) {
      const x = -2, z = -1, H = b.H; put('grand', new THREE.BoxGeometry(8, H + 10, 8), x, (H + 10) / 2, z, st); for (const [a, b, c, d] of [[-4, -4, 4, -4], [4, -4, 4, 4], [4, 4, -4, 4], [-4, 4, -4, -4]]) this.addSeg(x + a, z + b, x + c, z + d, H); { const e = { r: [[x - 4, z - 4], [x + 4, z - 4], [x + 4, z + 4], [x - 4, z + 4]], h: [] }; for (const i of [-1, 0]) for (const j of [-1, 0]) { const k = i * 10007 + j; if (!this.bgrid.has(k)) this.bgrid.set(k, []); this.bgrid.get(k).push(e); } } put('trim', new THREE.BoxGeometry(9.2, .7, 9.2), x, H + 10, z, st); put('trim', new THREE.BoxGeometry(7, 5, 7), x, H + 12.8, z, st);
      const c = mk(256, 256), g = c.getContext('2d'); g.fillStyle = '#e4d9bf'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#f6f1e2'; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.fill(); g.strokeStyle = '#b8923c'; g.lineWidth = 9; g.stroke(); g.fillStyle = '#22242a'; for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillRect(-4, -100, 8, i % 3 ? 14 : 24); g.restore(); } g.lineWidth = 9; g.strokeStyle = '#22242a'; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 128); g.lineTo(90, 88); g.moveTo(128, 128); g.lineTo(150, 48); g.stroke();
      const cm = new THREE.MeshStandardMaterial({ map: tex(c), emissiveMap: tex(c), emissive: 0xffffff, emissiveIntensity: 0, roughness: .7 }); this.M.clock = cm; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), cm); m.position.set(x + Math.sin(i * Math.PI / 2) * 3.55, H + 12.8, z + Math.cos(i * Math.PI / 2) * 3.55); m.rotation.y = i * Math.PI / 2; this.group.add(m); }
      const y = H + 15.3; lathe(b, 'slate', x, z, [[5.2, y], [5.1, y + .5], [3.4, y + 1.2], [3.1, y + 2], [4.1, y + 3.6], [4.2, y + 5], [3.3, y + 6.8], [1.5, y + 8.4], [1.3, y + 9]], 24); lathe(b, 'trim', x, z, [[1.7, y + 8.8], [1.7, y + 9.3], [1.1, y + 9.4], [1.1, y + 11.6], [1.7, y + 11.8], [1.6, y + 12.2]], 10, st); lathe(b, 'slate', x, z, [[1.7, y + 12.1], [1.5, y + 13.2], [.4, y + 14.6], [.12, y + 18], [0, y + 18.2]], 12);
    }
    // Cathédrale : façade ouest à deux tours de granit
    b = F(/Cathédrale Saint-Pierre/); if (b) {
      const west = b.r.filter((p) => p[0] < b.bb[0] + 9), z0 = Math.min(...west.map((p) => p[1])), z1 = Math.max(...west.map((p) => p[1])), x = b.bb[0] + 5, w = 9; for (const z of [z0 + w / 2, z1 - w / 2]) { let y = 0; for (const [s, h] of [[w, 14], [w - .5, 11], [w - 1.2, 10], [w - 2.2, 8]]) { put('church', spin(new THREE.BoxGeometry(s, h, s), .5), x, y + h / 2, z, W); put('trim', new THREE.BoxGeometry(s + .9, .6, s + .9), x, y + h, z, lin('#d5cbb8')); for (const [a, c] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) column(x + a * (s / 2 + .1), y, z + c * (s / 2 + .1), .42, h - .5); y += h; } put('slate', new THREE.ConeGeometry(4.6, 3, 4, 1).rotateY(Math.PI / 4), x, y + 1.6, z); }
      const zc = (z0 + z1) / 2, W2 = z1 - z0 - 2 * w; if (W2 > 2) { put('church', new THREE.BoxGeometry(7, 22, W2 + 1), x + .8, 11, zc, W); for (let i = 0; i < 4; i++) column(x - 3.1, 0, zc - W2 / 2 + (i + .5) * W2 / 4, .45, 13); put('trim', new THREE.BoxGeometry(1.4, .9, W2 + 1), x - 3, 13.6, zc, st); put('trim', new THREE.CylinderGeometry(W2 * .62, W2 * .62, 1, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), x - 2.6, 22, zc, st); } this.cath = { x: b.bb[0] - 14, z: zc };
    }
    // Portes Mordelaises
    b = F(/Mordelaise/); if (b) { const cx = (b.bb[0] + b.bb[2]) / 2, cz = (b.bb[1] + b.bb[3]) / 2; let far = b.r.slice().sort((p, q) => p[0] - q[0]); const p1 = far[0], p2 = far.find((p) => Math.hypot(p[0] - p1[0], p[1] - p1[1]) > 9) || far[1]; for (const p of [p1, p2]) { const x = p[0] * .8 + cx * .2, z = p[1] * .8 + cz * .2, r = 3.6; put('quay', new THREE.CylinderGeometry(r, r + .4, 12, 20, 1).toNonIndexed(), x, 6, z, lin('#fff', 1.3)); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; put('trim', new THREE.BoxGeometry(.35, 1, .6).rotateY(-a), x + Math.cos(a) * (r + .3), 11.4, z + Math.sin(a) * (r + .3), lin('#cdbfa6')); } put('quay', new THREE.CylinderGeometry(r + .7, r + .7, 2.2, 20), x, 13, z, lin('#fff', 1.3)); put('slate', new THREE.ConeGeometry(r + 1.1, 6, 20), x, 17, z); this.addCirc(x, z, r + .4); } }
    // Notre-Dame-de-Bonne-Nouvelle : clocher côté place Sainte-Anne
    b = F(/Bonne-Nouvelle/); if (b) { const s = b.r.slice().sort((p, q) => q[1] - p[1])[0], x = (b.bb[0] + b.bb[2]) / 2, z = s[1] - 5; put('church', spin(new THREE.BoxGeometry(8, 30, 8), .5), x, 15, z, W); put('trim', new THREE.BoxGeometry(9, .7, 9), x, 30, z, st); put('slate', new THREE.ConeGeometry(5.2, 20, 8), x, 40, z); for (const [a, c] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) put('trim', new THREE.ConeGeometry(.9, 4.5, 6), x + a * 3.8, 32.4, z + c * 3.8, st); }
    for (const re of [/Saint-Sauveur/, /Saint-Germain/, /glise Saint-.tienne/, /Toussaints/, /Saint-Melaine$/]) { b = F(re); if (!b || b.k != 'church') continue; const x = b.bb[0] * .75 + b.bb[2] * .25, z = (b.bb[1] + b.bb[3]) / 2; put('church', spin(new THREE.BoxGeometry(5.5, 10, 5.5), .5), x, b.H + 5, z, W); put('trim', new THREE.BoxGeometry(6.2, .5, 6.2), x, b.H + 10, z, st); lathe(b, 'slate', x, z, [[3.5, b.H + 10.2], [3, b.H + 12], [1.6, b.H + 13.4], [.8, b.H + 14], [.7, b.H + 16], [0, b.H + 19]], 12); }
    // Palais du Commerce : pavillon central et dôme
    b = F(/Palais du Commerce/); if (b) { const x = (b.bb[0] + b.bb[2]) / 2, z = (b.bb[1] + b.bb[3]) / 2, H = b.H; put('grand', new THREE.BoxGeometry(15, 8, 13), x, H + 3, z, st); put('trim', new THREE.BoxGeometry(16, .8, 14), x, H + 7, z, st); put('slate', new THREE.CylinderGeometry(4.5, 10.2, 8, 4).rotateY(Math.PI / 4), x, H + 11, z); put('trim', new THREE.CylinderGeometry(1.1, 1.3, 4, 8), x, H + 17, z, st); put('slate', new THREE.ConeGeometry(1.7, 3, 8), x, H + 20, z); }
    // Parlement : statues dorées
    b = F(/Parlement de Bretagne/); if (b) { const zS = b.bb[3], gold = new THREE.MeshStandardMaterial({ color: 0xe0aa3a, metalness: .9, roughness: .3 }); for (const x of [b.bb[0] + 7, b.bb[0] + 13, b.bb[2] - 13, b.bb[2] - 7]) { const g = mergeGeometries([new THREE.ConeGeometry(.55, 2, 10), new THREE.SphereGeometry(.28, 12, 8).translate(0, 1.2, 0), new THREE.CapsuleGeometry(.12, .8, 4, 8).rotateZ(.9).translate(.55, .7, 0)]), m = new THREE.Mesh(g, gold); m.position.set(x, b.H + 2.2, zS - 2); m.castShadow = true; this.group.add(m); } this.parl = { x: (b.bb[0] + b.bb[2]) / 2, z: zS + 9 }; }
  }
  layer(name, mat, off, y) { this.M[name] = this.M[mat].clone(); this.M[name].polygonOffset = true; this.M[name].polygonOffsetFactor = -off * .5; this.M[name].polygonOffsetUnits = -off * 2; this.M[name].vertexColors = false; this.ly = this.ly || {}; this.ly[name] = y; }
  poly(name, outer, holes, s) { const y = this.ly[name], pts = [...outer, ...holes.flat()]; let tri; try { tri = THREE.ShapeUtils.triangulateShape(outer.map((p) => V2(...p)), holes.map((h) => h.map((p) => V2(...p)))); } catch (e) { return; } const c = outer[0], B = this.buf(c[0], c[1], name), k = pts.map((p) => B.v(p[0], y, p[1], 0, 1, 0, p[0] / s, p[1] / s, [1, 1, 1])); for (const t of tri) { const [a, b, d] = t.map((i) => pts[i]), cr = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => k[i])); } }
  ribbon(name, p, w, s, cap = true) {
    const y = this.ly[name]; for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[i + 1], B = this.buf(a[0], a[1], name), q = (x, z) => B.v(x, y, z, 0, 1, 0, x / s, z / s, [1, 1, 1]); if (cap || (i && b)) { const c = q(a[0], a[1]), n = w > 3 ? 12 : 7, r = []; for (let k = 0; k < n; k++) r.push(q(a[0] + Math.cos(k / n * 6.2832) * w / 2, a[1] + Math.sin(k / n * 6.2832) * w / 2)); for (let k = 0; k < n; k++) B.i.push(c, r[(k + 1) % n], r[k]); }
      if (b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; const k = q(a[0] + nx, a[1] + nz); q(b[0] + nx, b[1] + nz); q(b[0] - nx, b[1] - nz); q(a[0] - nx, a[1] - nz); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    }
  }
  ground() {
    const L = (n, m, o, y) => this.layer(n, m, o, y); L('_g', 'ground', 0, 0); L('_grass', 'grass', 1, .02); L('_plaza', 'plaza', 2, .025); L('_pitch', 'pitch', 2, .03); L('_sand', 'sand', 3, .035); L('_ped', 'cobble', 3, .04); L('_kerb', 'kerb', 4, .05); L('_road', 'asphalt', 5, .06); L('_mark', 'kerb', 7, .075); this.M._mark.color.set(0xffffff); this.M._mark.map = null;
    for (const p of this.D.ground) this.poly('_g', pair(p[0]), p.slice(1).map(pair), 4.6);
    const parks = this.parks = []; for (const g of this.D.green) { const p = pair(g.p); this.poly({ park: '_grass', grass: '_grass', pitch: '_pitch', plaza: '_plaza' }[g.k], p, [], g.k == 'plaza' ? 6 : g.k == 'pitch' ? 4 : 5); if (g.k == 'park') parks.push(p); }
    const drive = /ary|resid|living|service|busway/; for (const r of this.D.roads) {
      if (r.t && !drive.test(r.k)) continue; if (r.k == 'pedestrian') this.ribbon('_ped', r.pts, r.w + 1, 3.6); else if (r.k == 'living_street') this.ribbon('_ped', r.pts, r.w + 1, 3.6);
      else if (drive.test(r.k)) { this.ribbon('_kerb', r.pts, r.w + .5, 2); this.ribbon('_road', r.pts, r.w, 5); if (/prim|second|tert/.test(r.k) && !r.o) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 2; d + 3 < l; d += 7) { const f = (t) => [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]; this.ribbon('_mark', [f(d), f(d + 3)], .14, 1, false); } } }
      else if (/footway|path|cycle/.test(r.k)) { const m = r.pts[r.pts.length >> 1]; if (parks.some((p) => inside(m[0], m[1], p))) this.ribbon('_sand', r.pts, Math.max(2.4, r.w), 5); }
      if (r.b) for (const s of [-1, 1]) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .5) continue; this.box(a[0], a[1], 'quay', (a[0] + b[0]) / 2, -.45, (a[1] + b[1]) / 2, l, .85, r.w + 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), lin('#fff')); break; }
    }
    for (const [x, z, a, w] of this.D.cross) { const n = Math.floor(w / 1); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1, px = x + Math.cos(a) * o, pz = z - Math.sin(a) * o; this.ribbon('_mark', [[px - Math.sin(a) * 1.4, pz - Math.cos(a) * 1.4], [px + Math.sin(a) * 1.4, pz + Math.cos(a) * 1.4]], .5, 1, false); } }
    // ombre de contact au pied des murs
    const P = [], C = [], I = []; for (const b of this.D.b) for (const r of [b.r, ...b.hr]) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < .6) continue; const nx = (c[1] - a[1]) / l * 1.5, nz = -(c[0] - a[0]) / l * 1.5, s = P.length / 3; P.push(c[0], .09, c[1], a[0], .09, a[1], a[0] + nx, .09, a[1] + nz, c[0] + nx, .09, c[1] + nz); C.push(0, 0, 0, .5, 0, 0, 0, .5, 0, 0, 0, 0, 0, 0, 0, 0); I.push(s, s + 1, s + 2, s, s + 2, s + 3); }
    const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20 })); m.renderOrder = 1; this.group.add(m);
  }
  river() {
    this.ly._w = -2.4; this.M._w = this.M.water; for (const p of this.waterP) {
      this.poly('_w', p[0], p.slice(1), 14); for (const r of p) for (let i = 0; i < r.length; i++) {
        const a = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < .1) continue; const B = this.buf(a[0], a[1], 'quay'), nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l; for (const s of [1, -1]) { const k = B.v(a[0], -3.5, a[1], nx * s, 0, nz * s, 0, 0, [.8, .85, .75]); B.v(c[0], -3.5, c[1], nx * s, 0, nz * s, l / 4, 0, [.8, .85, .75]); B.v(c[0], 0, c[1], nx * s, 0, nz * s, l / 4, .9, [1, 1, 1]); B.v(a[0], 0, a[1], nx * s, 0, nz * s, 0, .9, [1, 1, 1]); B.i.push(...(s < 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k + 2, k + 1, k, k + 3, k + 2, k])); }
        const n = Math.max(1, Math.round(l / 2)); for (let j = 0; j < n; j++) { const f = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], u = f(j / n), v = f((j + 1) / n), m = f((j + .5) / n); if (this.onRoad(m[0], m[1], 1.1, 1)) continue; const Q = this.buf(a[0], a[1], 'rail'), k = Q.v(u[0], 0, u[1], nx, 0, nz, 0, 0, [1, 1, 1]); Q.v(v[0], 0, v[1], nx, 0, nz, 1, 0, [1, 1, 1]); Q.v(v[0], 1.05, v[1], nx, 0, nz, 1, 1, [1, 1, 1]); Q.v(u[0], 1.05, u[1], nx, 0, nz, 0, 1, [1, 1, 1]); Q.i.push(k, k + 1, k + 2, k, k + 2, k + 3); this.addSeg(u[0], u[1], v[0], v[1], .8, 1); }
      }
    }
  }
  inst(geo, mat, list, shadow = true, cell = CELL) { // liste [x,y,z,rot,échelle]
    const by = new Map; for (const l of list) { const k = Math.floor(l[0] / cell) + '_' + Math.floor(l[2] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(l); } const o = new THREE.Object3D; for (const ls of by.values()) { const m = new THREE.InstancedMesh(geo, mat, ls.length); ls.forEach((l, i) => { o.position.set(l[0], l[1], l[2]); o.rotation.set(0, l[3], 0); o.scale.setScalar(l[4] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); }
  }
  trees() {
    const crown = (seed, n, w, h) => { const R = rng(seed), B = new Buf, e = new THREE.Vector3; for (let i = 0; i < n; i++) { const a = R() * 6.283, u = R() * 2 - 1, q = Math.sqrt(1 - u * u), rr = .55 + R() * .45, x = Math.cos(a) * q * rr * w, y = u * rr * h, z = Math.sin(a) * q * rr * w; const s = 1.15 + R() * .7, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), sh = .6 + .4 * (u * .5 + .5) * rr + R() * .12; const k = B.p.length / 3;[[-s, -s, 0, 0], [s, -s, 1, 0], [s, s, 1, 1], [-s, s, 0, 1]].forEach((c) => { e.set(c[0], c[1], 0).applyMatrix4(m); const N = new THREE.Vector3(x, y + h * .4, z).normalize(); B.v(x + e.x, 5.6 + y + e.y, z + e.z, N.x, N.y, N.z, c[2], c[3], [sh, sh, sh]); }); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } return B.geo(); };
    const R = rng(77), A = [[], []], T = []; const t = this.D.trees; for (let i = 0; i < t.length; i += 2) { const x = t[i], z = t[i + 1]; if (this.inBuilding(x, z) || this.inWater(x, z)) continue; const s = .75 + R() * .5, l = [x, 0, z, R() * 6, s]; A[R() < .6 ? 0 : 1].push(l); T.push(l); this.addCirc(x, z, .28); }
    const tr = mergeGeometries([new THREE.CylinderGeometry(.14, .24, 4.4, 7, 1).translate(0, 2.2, 0), new THREE.CylinderGeometry(.05, .1, 2.6, 5).translate(0, 1.3, 0).rotateZ(.6).translate(0, 3.6, 0), new THREE.CylinderGeometry(.05, .1, 2.6, 5).translate(0, 1.3, 0).rotateZ(-.6).rotateY(1).translate(0, 3.4, 0)]); this.inst(tr, this.M.bark, T, true, 160); this.inst(crown(5, 52, 2.1, 2.3), this.M.leaf0, A[0], true, 160); this.inst(crown(9, 46, 1.7, 3), this.M.leaf1, A[1], true, 160);
  }
  furniture() {
    const R = rng(91), S = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o }), lamps = this.lamps = []; for (const r of this.D.roads) { if (!/ary$|resid|living|pedestrian/.test(r.k) || r.b) continue; let acc = 12, sd = 1; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc < l) { const nx = -(b[1] - a[1]) / l * sd, nz = (b[0] - a[0]) / l * sd, d = r.w / 2 + .8, x = a[0] + (b[0] - a[0]) * acc / l + nx * d, z = a[1] + (b[1] - a[1]) * acc / l + nz * d; acc += 27; sd = -sd; const o = { x, z }; if (this.inBuilding(x, z) || this.onRoad(x, z, .1) || this.inWater(x, z) || this.push(o, .5) || lamps.some((q) => Math.abs(q[0] - x) + Math.abs(q[2] - z) < 14)) continue; lamps.push([x, 0, z, Math.atan2(-nx, -nz), 1]); this.addCirc(x, z, .12); } acc -= l; } }
    const post = mergeGeometries([new THREE.CylinderGeometry(.045, .07, 3.7, 8).translate(0, 1.85, 0), new THREE.CylinderGeometry(.13, .17, .7, 8).translate(0, .35, 0), new THREE.CylinderGeometry(.3, .06, .1, 6).translate(0, 4.5, 0), new THREE.ConeGeometry(.3, .28, 6).translate(0, 4.68, 0), new THREE.CylinderGeometry(.1, .05, .2, 6).translate(0, 3.8, 0)]); this.inst(post, S(0x22302c, { metalness: .5 }), lamps); this.M.lamp = new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffc878, emissiveIntensity: 0, roughness: .3 }); this.inst(new THREE.CylinderGeometry(.22, .13, .6, 6).translate(0, 4.18, 0), this.M.lamp, lamps, false);
    // terrasses
    const cols = [0xa8322c, 0x20487a, 0xe6dcc4, 0x2f5c48, 0xd99a2b], um = cols.map(() => []), tb = [], chs = []; for (const [a, b, nx, nz, L] of this.terr) { const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, c = R() * 5 | 0, n = Math.min(4, Math.floor(L / 2.6)); for (let i = 0; i < n; i++) { const t = (i + .5) / n * L, x = a[0] + tx * t + nx * 2.3, z = a[1] + tz * t + nz * 2.3; const o = { x, z }; if (this.inBuilding(x, z) || this.inWater(x, z) || this.D.roads && this.carNear(x, z) || this.push(o, .9)) continue; tb.push([x, 0, z, 0, 1]); if (i % 2 == 0) um[c].push([x, 0, z, R() * 2, 1]); for (const s of [-1, 1]) chs.push([x + tx * s * .75, 0, z + tz * s * .75, Math.atan2(-tx * s, -tz * s), 1]); this.addCirc(x, z, .4); } }
    this.inst(mergeGeometries([new THREE.CylinderGeometry(.38, .38, .04, 14).translate(0, .74, 0), new THREE.CylinderGeometry(.03, .03, .72, 6).translate(0, .37, 0), new THREE.CylinderGeometry(.2, .24, .03, 10).translate(0, .02, 0)]), S(0x3b3a38, { metalness: .4 }), tb); const bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z); this.inst(mergeGeometries([bx(.42, .04, .42, 0, .45, 0), bx(.42, .4, .04, 0, .72, -.2), bx(.03, .45, .03, .18, .22, .18), bx(.03, .45, .03, -.18, .22, .18), bx(.03, .45, .03, .18, .22, -.18), bx(.03, .45, .03, -.18, .22, -.18)]), S(0xa0703c), chs);
    const par = mergeGeometries([new THREE.ConeGeometry(1.6, .5, 8, 1, true).translate(0, 2.6, 0), new THREE.CylinderGeometry(1.6, 1.6, .16, 8, 1, true).translate(0, 2.27, 0)]); um.forEach((l, i) => l.length && this.inst(par, S(cols[i], { side: 2, roughness: .9 }), l)); this.inst(new THREE.CylinderGeometry(.03, .03, 2.7, 6).translate(0, 1.35, 0), S(0xd8d4c8), um.flat());
    // bancs dans les parcs et sur les places
    const bn = []; for (const r of this.D.roads) { if (r.k != 'footway') continue; const m = r.pts[r.pts.length >> 1], q = r.pts[(r.pts.length >> 1) - 1]; if (R() < .6 || !this.parks.some((p) => inside(m[0], m[1], p))) continue; const l = Math.hypot(m[0] - q[0], m[1] - q[1]) || 1, nx = -(m[1] - q[1]) / l, nz = (m[0] - q[0]) / l, x = (m[0] + q[0]) / 2 + nx * 2, z = (m[1] + q[1]) / 2 + nz * 2; if (this.inBuilding(x, z)) continue; bn.push([x, 0, z, Math.atan2(-nx, -nz), 1]); this.addCirc(x, z, .5); } this.inst(mergeGeometries([bx(1.7, .06, .45, 0, .45, 0), bx(1.7, .35, .06, 0, .75, -.24), bx(.07, .45, .4, .7, .22, 0), bx(.07, .45, .4, -.7, .22, 0)]), S(0x6f4a2c), bn);
  }
  carNear(x, z) { let y = false; this.near(this.rgrid, x, z, 8, (s) => { if (s.w > 6.4 && this.sd(x, z, s) < s.w / 2 + .8) y = true; }); return y; }
  map() { // plan 2D pour la minicarte
    const B = this.D.B, K = this.mk = 2, c = this.mapc = mk((B[2] - B[0]) * K, (B[3] - B[1]) * K), g = c.getContext('2d'); g.scale(K, K); g.translate(-B[0], -B[1]); g.fillStyle = '#d9d3c5'; g.fillRect(B[0], B[1], 5000, 5000); const P = (r) => { g.beginPath(); for (const q of r) { q.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); } g.fill('evenodd'); };
    for (const q of this.D.green) { g.fillStyle = q.k == 'plaza' ? '#eadfc6' : '#a9c98a'; P([pair(q.p)]); } g.fillStyle = '#6fa3c4'; for (const p of this.waterP) P(p); g.lineCap = g.lineJoin = 'round'; for (const [re, col, x] of [[/foot|path|steps/, '#efe9da', 0], [/ped|living/, '#fdf6e2', 2], [/resid|service/, '#fff', 1.5], [/ary/, '#f6cf6a', 2]]) for (const r of this.D.roads) if (re.test(r.k)) { g.strokeStyle = col; g.lineWidth = r.w * .8 + x; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }
    for (const b of this.D.b) { g.fillStyle = b.n && /grand|church/.test(b.k) ? '#a88f78' : '#bdb3a3'; P([b.r, ...b.hr]); }
  }
}
