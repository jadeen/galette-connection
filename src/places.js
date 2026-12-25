// Monuments faits main : Mairie, Opéra, Parlement de Bretagne, halles et hôtel du Molant.
// Les façades sont décrites de gauche à droite, vues de la rue ; x va vers l'est, z vers le sud.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mk, tex, rng } from './textures.js';

const V2 = (p) => new THREE.Vector2(p[0], p[1]);
const col = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };
const W = [1, 1, 1], TUF = col('#efe4cd'), GRA = col('#ffffff'), FER = col('#7d9a98'), NOIR = col('#1b1e22'), PIERRE = col('#e2d3b4');

// H : hauteur des murs ; rise : hauteur du toit (null = toit fait à la main) ; dorm : largeur des lucarnes
const CUSTOM = [
  { re: /Hôtel-de-Ville de R/, H: 15.2, rise: 6.5, dorm: 1.1 }, { re: /Opéra de R/, H: 13.4, rise: 4.2, dorm: 1.2 }, { re: /Parlement de Bretagne$/, only: 'grand', H: 15.2, rise: null },
  { re: /^Halles Martenot/, H: 6, rise: null, open: true }, { re: /Hôtel du Molant/, H: 9.2, rise: 7, dorm: 1.7 },
];
export const customOf = (b) => b.n && CUSTOM.find((c) => c.re.test(b.n) && (!c.only || c.only == b.k));

class Path {
  constructor(p) { this.p = p; this.c = [0]; for (let i = 1; i < p.length; i++) this.c.push(this.c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.L = this.c.at(-1); }
  at(s) { let i = 1; while (i < this.p.length - 1 && this.c[i] < s) i++; const a = this.p[i - 1], b = this.p[i], t = (s - this.c[i - 1]) / (this.c[i] - this.c[i - 1]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  frame(s, e = .3) { const a = this.at(Math.max(0, s - e)), b = this.at(Math.min(this.L, s + e)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { o: this.at(s), t, n: [-t[1], t[0]] }; }
}
// coupe un contour fermé en façades, aux angles de plus de 25°
function paths(ring) {
  const n = ring.length, d = (i) => { const a = ring[i % n], b = ring[(i + 1) % n]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }, brk = []; for (let i = 0; i < n; i++) { const q = d(i) - d(i + n - 1); if (Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > .43) brk.push(i); }
  return brk.map((s, k) => { const e = brk[(k + 1) % brk.length] + (k + 1 == brk.length ? n : 0), o = []; for (let i = s; i <= e; i++) o.push(ring[i % n]); return new Path(o); });
}
// décale un contour fermé vers l'extérieur
const off = (r, d) => r.map((p, i) => { const n = r.length, a = r[(i + n - 1) % n], b = r[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]), l2 = Math.hypot(b[0] - p[0], b[1] - p[1]), n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1], n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2], k = Math.max(.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] + (n1[0] + n2[0]) / k * d, p[1] + (n1[1] + n2[1]) / k * d]; });
const rect = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];

// contour d'une ouverture (r : flèche de l'arc) et le même élargi de b
function contour(w, h, y, r, b = 0) {
  const x = w / 2, o = [[-x - b, y], [x + b, y]]; if (!r) return [...o, [x + b, y + h + b], [-x - b, y + h + b]];
  const R = (x * x + r * r) / (2 * r), cy = y + h - R, a0 = Math.atan2(y + h - r - cy, x), n = 10; for (let i = 0; i <= n; i++) { const a = a0 + (Math.PI - 2 * a0) * i / n; o.push([Math.cos(a) * (R + b), cy + Math.sin(a) * (R + b)]); } return o;
}

class Kit {
  constructor(city, cx, cz) { this.c = city; this.cx = cx; this.cz = cz; this.R = rng(cx * 31 + cz | 0); }
  // triangles orientés selon la normale N
  tris(m, P, I, N, UV, c) { const B = this.c.buf(this.cx, this.cz, m), s = P.map((p, i) => B.v(p[0], p[1], p[2], N[0], N[1], N[2], UV[i][0], UV[i][1], c)); for (const [i, j, k] of I) { const a = P[i], b = P[j], d = P[k], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], q = (u[1] * v[2] - u[2] * v[1]) * N[0] + (u[2] * v[0] - u[0] * v[2]) * N[1] + (u[0] * v[1] - u[1] * v[0]) * N[2]; B.i.push(s[i], s[q < 0 ? k : j], s[q < 0 ? j : k]); } }
  quad(m, P, N, UV, c) { this.tris(m, P, [[0, 1, 2], [0, 2, 3]], N, UV, c); }
  put(m, g, c = W) { this.c.geo(this.cx, this.cz, m, g, c); }
  // boîte posée contre un mur : w le long du mur, d en saillie
  box(f, w, h, d, u, y, o, m, c) { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(Math.atan2(f.n[0], f.n[1])); g.translate(f.o[0] + f.t[0] * u + f.n[0] * o, y + h / 2, f.o[1] + f.t[1] * u + f.n[1] * o); this.put(m, g, c); }
  cyl(x, z, r0, r1, y, h, m, c, seg = 12) { this.put(m, new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z), c); }
  column(x, z, r, y, h, c = TUF, m = 'uni') { this.cyl(x, z, r, r * .85, y + r * .6, h - r * 1.4, m, c, 14); this.cyl(x, z, r * 1.35, r * 1.2, y, r * .6, m, c, 14); this.cyl(x, z, r * .9, r * 1.35, y + h - r * .8, r * .8, m, c, 14); }
  // panneau de mur entre deux points, avec ouverture éventuelle
  panel(P, s0, s1, y, h, m, c, op) {
    if (s1 - s0 < .02) return; const a = P.at(s0), b = P.at(s1), w = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / w, (b[1] - a[1]) / w], n = [-t[1], t[0]], N = [n[0], 0, n[1]], mx = w / 2, at = (u, v, d = 0) => [a[0] + t[0] * (u + mx) + n[0] * d, v, a[1] + t[1] * (u + mx) + n[1] * d], uv = (q) => [(s0 + q[0] + mx) / 4, q[1] / 4], out = [[-mx, y], [mx, y], [mx, y + h], [-mx, y + h]];
    if (!op) return this.quad(m, out.map((q) => at(...q)), N, out.map(uv), c);
    const C = contour(op.w, op.h, y + op.y, op.r || 0), all = [...out, ...C]; this.tris(m, all.map((q) => at(...q)), THREE.ShapeUtils.triangulateShape(out.map(V2), [C.map(V2)]), N, all.map(uv), c);
    const dp = op.d ?? .34, fr = op.f ?? .22, fo = .08, F = contour(op.w, op.h, y + op.y, op.r || 0, fr), fm = op.fm || 'uni', fc = op.fc || PIERRE; // vitrage, embrasure, encadrement
    const y0 = y + op.y; this.tris(op.g || (this.R() < .45 ? 'vitre0' : 'vitre1'), C.map((q) => at(q[0], q[1], -dp)), THREE.ShapeUtils.triangulateShape(C.map(V2), []), N, C.map((q) => op.g == 'uni' || op.g == 'tuf' ? uv(q) : [q[0] / op.w + .5, (q[1] - y0) / op.h]), op.gc || W);
    for (let i = 0; i < C.length; i++) { const j = (i + 1) % C.length, p = C[i], q = C[j], e = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nu = -(q[1] - p[1]) / e, nv = (q[0] - p[0]) / e, M = [t[0] * nu, nv, t[1] * nu], M2 = M.map((v) => -v); this.quad(fm, [at(p[0], p[1], fo), at(q[0], q[1], fo), at(q[0], q[1], -dp), at(p[0], p[1], -dp)], M, [[0, 0], [e / 4, 0], [e / 4, .1], [0, .1]], fc.map((v) => v * .8)); if (!i) continue; const P0 = F[i], Q0 = F[j]; this.quad(fm, [at(...p, fo), at(...q, fo), at(...Q0, fo), at(...P0, fo)], N, [p, q, Q0, P0].map(uv), fc); this.quad(fm, [at(...P0, fo), at(...Q0, fo), at(...Q0, 0), at(...P0, 0)], M2, [[0, 0], [e / 4, 0], [e / 4, .1], [0, .1]], fc); }
    const f = { o: [a[0] + t[0] * mx, a[1] + t[1] * mx], t, n }; if (op.sill !== 0 && op.y > .3) this.box(f, op.w + fr * 2 + .2, .16, .36, 0, y0 - .16, .1, fm, fc); if (op.r && op.key) this.box(f, .36, .6, .28, 0, y0 + op.h - .1, .1, fm, fc);
    if (op.rail) { const H = op.rail, w2 = op.w / 2 + .12; this.quad('rail', [at(-w2, y0, .2), at(w2, y0, .2), at(w2, y0 + H, .2), at(-w2, y0 + H, .2)], N, [[0, 0], [1, 0], [1, 1], [0, 1]], W); }
    if (op.ped) { const k = op.w + fr * 2 + .5, y2 = y0 + op.h + fr + .12; this.box(f, k, .2, .4, 0, y2, .15, fm, fc); this.fronton(f, k, k * .24, .34, 0, y2 + .2, 0, fm, fc, op.ped == 'arc'); }
  }
  fronton(f, w, h, d, u, y, o, m, c, arc) { const s = new THREE.Shape(); if (arc) contour(w, h, 0, h - .01).forEach((q, i) => i ? s.lineTo(...q) : s.moveTo(...q)); else { s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); } const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.rotateY(Math.atan2(f.n[0], f.n[1])); g.translate(f.o[0] + f.t[0] * u + f.n[0] * o, y, f.o[1] + f.t[1] * u + f.n[1] * o); this.put(m, g, c); if (w < 4.5) return; // tympan en creux et relief sculpté
    const k = .74, P = (q) => [f.o[0] + f.t[0] * (u + q[0]) + f.n[0] * (o + d + .02), y + q[1], f.o[1] + f.t[1] * (u + q[0]) + f.n[1] * (o + d + .02)], T = arc ? contour(w * k, h * k, h * .12, h * k - .01) : [[-w / 2 * k, h * .1], [w / 2 * k, h * .1], [0, h * (.1 + k)]]; this.tris(m, T.map(P), THREE.ShapeUtils.triangulateShape(T.map(V2), []), [f.n[0], 0, f.n[1]], T, c.map((v) => v * .62));
    for (const [a, b, e] of [[0, .4, .24], [-.1, .28, .15], [.1, .28, .15], [-.19, .2, .1], [.19, .2, .1]]) { const q = P([a * w, h * b]); this.put(m, new THREE.SphereGeometry(h * e, 10, 7).scale(1, 1, .5).rotateY(Math.atan2(f.n[0], f.n[1])).translate(...q), c); } }
  // façade : travées régulières, un étage par entrée de « lv »
  facade(P, n, lv, y = 0) { for (const l of lv) { const bw = P.L / Math.max(1, n); let s = 0; for (let i = 0; i < n; i++) { const op = l.op?.(i, n), h = op ? Math.min(bw / 2 - .02, op.w / 2 + (op.f ?? .22) + .04) : 0, m = (i + .5) * bw; if (!op) continue; this.wall(P, s, m - h, y, l); this.panel(P, m - h, m + h, y, l.h, l.m, l.c || W, op); s = m + h; } this.wall(P, s, P.L, y, l); y += l.h; } }
  wall(P, a, b, y, l) { const cut = [a, ...P.c.filter((s) => s > a + .05 && s < b - .05), b]; for (let i = 1; i < cut.length; i++) this.panel(P, cut[i - 1], cut[i], y, l.h, l.m, l.c || W); }
  // moulure continue autour d'un contour fermé
  band(r, y, h, o, m = 'uni', c = PIERRE) { const A = off(r, o), n = r.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = A[i], b = A[j], p = r[i], q = r[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .02) continue; const N = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], uv = [[0, 0], [l / 4, 0], [l / 4, h / 4], [0, h / 4]]; this.quad(m, [[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], N, uv, c); this.quad(m, [[a[0], y + h, a[1]], [b[0], y + h, b[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]]], [0, 1, 0], uv, c); this.quad(m, [[a[0], y, a[1]], [b[0], y, b[1]], [q[0], y, q[1]], [p[0], y, p[1]]], [0, -1, 0], uv, c.map((v) => v * .7)); } }
  // pan de toit entre deux contours de même nombre de points
  slope(A, ya, B, yb, m, c = W, k = 4, under = false) { const n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = A[i], b = A[j], p = B[i], q = B[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], nx = -t[1], nz = t[0], run = (a[0] - p[0]) * nx + (a[1] - p[1]) * nz, dy = yb - ya, s = Math.hypot(run, dy) || 1, N = [nx * dy / s, Math.abs(run) / s, nz * dy / s].map((v) => under ? -v : v), u = (x) => ((x[0] - a[0]) * t[0] + (x[1] - a[1]) * t[1]) / k; this.quad(m, [[a[0], ya, a[1]], [b[0], ya, b[1]], [q[0], yb, q[1]], [p[0], yb, p[1]]], N, [[u(a), 0], [u(b), 0], [u(q), s / k], [u(p), s / k]], c); } }
  cap(r, y, m, hole = [], c = W, up = 1) { const all = [...r, ...hole.flat()]; this.tris(m, all.map((p) => [p[0], y, p[1]]), THREE.ShapeUtils.triangulateShape(r.map(V2), hole.map((h) => h.map(V2))), [0, up, 0], all.map((p) => [p[0] / 4, p[1] / 4]), c); }
  // poutre entre deux points de l'espace
  beam(a, b, w, h, c, m = 'uni') { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), o = new THREE.Object3D(); o.position.copy(A).addScaledVector(D, .5); o.lookAt(new THREE.Vector3(...b)); o.updateMatrix(); this.put(m, new THREE.BoxGeometry(w, h, D.length()).applyMatrix4(o.matrix), c); }
  balustrade(a, b, y, c = PIERRE, ph = 0) { // garde-corps de pierre à balustres
    const P = new Path([a, b]), L = P.L, f = P.frame(L / 2), bay = Math.max(1, Math.round(L / 3.6)); if (ph) this.box(f, L, ph, .5, 0, y, 0, 'granit', GRA); y += ph; this.box(f, L, .16, .42, 0, y, 0, 'uni', c); this.box(f, L, .16, .46, 0, y + .84, 0, 'uni', c);
    for (let i = 0; i <= bay; i++) this.box(f, .5, 1.04, .5, -L / 2 + i * L / bay, y, 0, 'uni', c); const g = new THREE.LatheGeometry([[.06, 0], [.12, .2], [.05, .52], [.09, .68]].map(V2), 5); for (let i = 0; i < bay; i++) for (let k = 1, n = Math.round(L / bay / .42); k < n; k++) { const q = P.at((i + k / n) * L / bay); this.put('uni', g.clone().translate(q[0], y + .16, q[1]), c); }
  }
  strip(m, a, b, y, h, k) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.quad(m, [[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], [[0, 0], [Math.round(l / k), 0], [Math.round(l / k), 1], [0, 1]], W); }
  solid(r, H) { const e = { r, h: [] }, xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); r.forEach((p, i) => { const q = r[(i + 1) % r.length]; this.c.addSeg(p[0], p[1], q[0], q[1], H); }); for (let i = Math.floor(Math.min(...xs) / 40); i <= Math.floor(Math.max(...xs) / 40); i++) for (let j = Math.floor(Math.min(...zs) / 40); j <= Math.floor(Math.max(...zs) / 40); j++) { const k = i * 10007 + j; if (!this.c.bgrid.has(k)) this.c.bgrid.set(k, []); this.c.bgrid.get(k).push(e); } }
  lathe(m, x, z, pts, c = W, seg = 28) { this.put(m, new THREE.LatheGeometry(pts.map(V2), seg).translate(x, 0, z), c); }
}
const statue = (wings) => mergeGeometries([new THREE.LatheGeometry([[.42, 0], [.36, .5], [.24, 1.05], [.3, 1.4], [.12, 1.62], [.001, 1.64]].map(V2), 10), new THREE.SphereGeometry(.17, 10, 8).translate(0, 1.8, 0), new THREE.CapsuleGeometry(.075, .7, 3, 6).translate(0, .38, 0).rotateZ(-.7).translate(.24, 1.4, 0), new THREE.CapsuleGeometry(.075, .5, 3, 6).rotateZ(.5).translate(-.32, 1.15, .06), ...(wings ? [-1, 1].map((s) => new THREE.ConeGeometry(.28, 1.3, 4).scale(1, 1, .25).rotateZ(-s * .75).translate(s * .5, 1.55, -.2)) : [])]);
const arc = (cx, cz, rx, rz, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + rx * Math.sin(a), cz + rz * Math.cos(a)]; });
const H2 = Math.PI / 2;

function mairie(city) {
  const K = new Kit(city, 0, -7), S = arc(6.9, -1.5, -7.7, 8.8, 0, H2, 10), N = arc(6.4, -12.3, -7.4, -8.8, H2, 0, 10); // les deux ailes concaves
  const ring = [[12.6, 35], [12.6, 9.2], [6.9, 9.2], ...S, ...N, [6.4, -23.2], [11, -23.2], [10.6, -47.4], [-15.2, -47.6], [-15, -36.8], [-9.2, -36.8], [-9.1, -27.2], [-14.8, -27.2], [-13.8, 11.5], [-10, 11.4], [-9.7, 24], [-13.5, 24], [-13.2, 35.2]];
  for (const P of paths(ring)) {
    const f = P.frame(P.L / 2), main = f.n[0] > .9 && P.L > 20 && P.p.length == 2, n = P.L < 2.6 ? 0 : Math.max(1, Math.round(P.L / 4.4)), hid = (i) => { const q = P.at((i + .5) * P.L / n); return f.n[0] > .5 && Math.abs(q[1] + 6.9) < 7.4 && q[0] < 5; }, mid = (i) => main && i == n >> 1;
    K.facade(P, n, [
      { h: 6.2, m: 'granit', op: (i) => hid(i) ? null : mid(i) ? { w: 2.1, h: 3.9, y: .12, g: 'porte', fc: PIERRE, sill: 0 } : { w: 2, h: 4.5, y: .55, r: .98, fm: 'granit', fc: GRA, key: 1 } },
      { h: 5.7, m: 'tuf', c: TUF, op: (i) => hid(i) ? null : { w: 1.75, h: 4.2, y: .5, r: mid(i) ? .87 : .16, rail: 1, key: 1, fc: TUF } },
      { h: 3.3, m: 'tuf', c: TUF, op: (i) => hid(i) ? null : { w: 1.55, h: 2, y: .55, r: .24, rail: .5, fc: TUF, key: 1 } }]);
    if (P.L > 4) for (const s of [.5, P.L - .5]) K.box(P.frame(s), .9, 8.7, .14, 0, 6.5, .05, 'tuf', TUF); // chaînes d'angle
    if (main) { for (const u of [-2.3, -1.55, 1.55, 2.3]) { K.column(f.o[0] + f.t[0] * u + f.n[0] * .75, f.o[1] + f.t[1] * u + f.n[1] * .75, .27, 0, 5.7); K.column(f.o[0] + f.t[0] * u + f.n[0] * .3, f.o[1] + f.t[1] * u + f.n[1] * .3, .24, 6.5, 4.7); } K.box(f, 5.8, .5, 1.7, 0, 5.7, .75, 'uni', PIERRE); K.strip('rail', [f.o[0] + f.t[0] * -2.9 + f.n[0] * 1.55, f.o[1] + f.t[1] * -2.9 + f.n[1] * 1.55], [f.o[0] + f.t[0] * 2.9 + f.n[0] * 1.55, f.o[1] + f.t[1] * 2.9 + f.n[1] * 1.55], 6.2, 1, 2); K.box(f, 5.8, .4, .9, 0, 11.2, .3, 'uni', PIERRE); K.fronton(f, 5.8, 1.5, .7, 0, 11.6, 0, 'uni', PIERRE); for (const u of [-1, 1]) { const g = new THREE.CylinderGeometry(.04, .04, 2.6, 6).rotateX(.7).translate(0, 8.4, 1.7); g.rotateY(Math.atan2(f.n[0], f.n[1])).translate(f.o[0] + f.t[0] * u, 0, f.o[1] + f.t[1] * u); K.put('uni', g, col('#d8d4c8')); } }
  }
  K.band(ring, 0, .5, .12, 'granit', GRA); K.band(ring, 6.05, .35, .28); K.band(ring, 11.75, .24, .16); K.band(ring, 14.6, .35, .35); K.band(ring, 14.95, .32, .75);
  // corps central : grande niche vide, colonnes jumelées, fronton
  const x = 1.3, z0 = -1.3, z1 = -12.5, zc = (z0 + z1) / 2, P = new Path([[x, z0], [x, z1]]), f = P.frame(P.L / 2), Bk = [[x, z0], [x, z1], [-7, z1], [-7, z0]]; K.solid([[x, z0], [x, z1], [-3, z1], [-3, z0]], 17);
  K.facade(P, 1, [{ h: 16.6, m: 'tuf', c: TUF, op: () => ({ w: 3.5, h: 9.4, y: 1.4, r: 1.74, d: 1.1, g: 'tuf', gc: col('#fffdf6'), f: .34, fc: TUF, sill: 0 }) }]); for (const q of paths(Bk).slice(1)) K.wall(q, 0, q.L, 0, { h: 16.6, m: 'tuf', c: TUF });
  for (let i = 0; i < 6; i++) K.cyl(x - .95, zc - 1.35 + i * .54, .1, .03, 2, 7.4 - Math.abs(i - 2.5) * .5, 'uni', col('#fffdf4'), 6); // drapé de la niche
  K.box(f, 4.4, 1.1, 1.3, 0, .3, .4, 'granit', GRA); for (const s of [-1, 1]) { K.box(f, 3.1, 7.6, .9, s * 3.95, 0, .3, 'granit', GRA); K.box(f, 3.3, .35, 1.2, s * 3.95, 7.6, .35, 'uni', PIERRE); for (const u of [3.1, 4.75]) K.column(x + .42, zc + s * u, .42, 7.95, 6.4); }
  K.box(f, 3.2, 1.1, .4, 0, 11.4, .1, 'uni', TUF); K.fronton(f, 3.6, .9, .5, 0, 12.5, 0, 'uni', PIERRE, 1); K.band(Bk, 14.35, .8, .85); K.band(Bk, 15.15, .4, 1.15); K.fronton(f, 13.2, 2.7, 1.5, 0, 15.55, -.6, 'uni', PIERRE); K.cap(off(Bk, .6), 16.7, 'zinc');
  // tour de l'horloge
  const X = -3.2, Z = zc; K.lathe('tuf', X, Z, [[4.35, 15], [4.35, 17.4], [4, 17.6], [4, 24.6]].map(([a, b]) => [a, b]), TUF, 32); K.lathe('uni', X, Z, [[4.1, 24.3], [4.35, 24.5], [4.4, 24.9], [4.85, 25.1], [4.85, 25.5], [2.9, 25.7]], PIERRE, 32); K.lathe('uni', X, Z, [[4.36, 17.3], [4.6, 17.4], [4.6, 17.7], [4, 17.8]], PIERRE, 32);
  const ouv = (r, a, w, h, y, m, c, b) => { const F = { n: [Math.sin(a), Math.cos(a)], t: [Math.cos(a), -Math.sin(a)] }, g = (B, o, mm, cc) => { const C = contour(w, h, y, w / 2 - .01, B); K.tris(mm, C.map((q) => [X + F.n[0] * (r + o) + F.t[0] * q[0], q[1], Z + F.n[1] * (r + o) + F.t[1] * q[0]]), THREE.ShapeUtils.triangulateShape(C.map(V2), []), [F.n[0], 0, F.n[1]], C.map((q) => [q[0] / w + .5, (q[1] - y) / h]), cc); }; if (b) g(b, .02, 'uni', c); g(0, .06, m, m == 'uni' ? NOIR : W); };
  for (let i = 0; i < 4; i++) { const a = i * H2; ouv(4, a, 2.1, 5.9, 18, 'uni', PIERRE, .3); for (const s of [-1, 1]) for (const d of [.5, .72]) { const q = a + s * d; K.column(X + Math.sin(q) * 4.1, Z + Math.cos(q) * 4.1, .24, 17.8, 6.5); } }
  const c = mk(256, 256), g = c.getContext('2d'); g.fillStyle = '#c9a552'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#33567f'; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill(); g.strokeStyle = '#f0e2b4'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 82, 0, 7); g.stroke(); g.fillStyle = '#f6e9bd'; g.font = '700 25px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillText(t, 0, -98); g.restore(); }); g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = '#f6e9bd'; g.beginPath(); g.moveTo(128, 128); g.lineTo(90, 100); g.moveTo(128, 128); g.lineTo(148, 58); g.stroke();
  const cm = new THREE.MeshStandardMaterial({ map: tex(c), emissiveMap: tex(c), emissive: 0xffffff, emissiveIntensity: 0, roughness: .6 }); city.M.clock = cm; for (let i = 0; i < 4; i++) { const a = i * H2; K.put('uni', new THREE.CylinderGeometry(1.5, 1.5, .5, 28).rotateX(H2).translate(0, 21.9, 4).rotateY(a).translate(X, 0, Z), PIERRE); const m = new THREE.Mesh(new THREE.CircleGeometry(1.32, 32), cm); m.position.set(X + Math.sin(a) * 4.27, 21.9, Z + Math.cos(a) * 4.27); m.rotation.y = a; city.group.add(m); }
  K.lathe('slate', X, Z, [[3.7, 25.6], [3.5, 26.2], [3, 26.9], [2.95, 31], [3.5, 31.3], [3.5, 31.6], [3.1, 32.2], [3, 32.8], [2.5, 34], [1.6, 34.9], [1, 35.2]], col('#e4eaf2'), 24); for (let i = 0; i < 8; i++) ouv(2.97, i * Math.PI / 4, 1.15, 3, 27.4, 'uni', col('#5a6672'), .14);
  K.lathe('slate', X, Z, [[1, 35.1], [1, 35.5], [.75, 35.7], [.75, 36.6], [1.15, 36.8], [1.1, 37.2], [.45, 38], [.2, 38.5]], W, 12); K.lathe('or', X, Z, [[.2, 38.4], [.3, 38.7], [.08, 39], [.05, 42], [0, 42.1]], W, 8); K.put('or', new THREE.SphereGeometry(.28, 12, 8).translate(X, 40.2, Z));
}

function opera(city) {
  const K = new Kit(city, 104, -7), cx = 96.6, cz = -7, R = 16, A = arc(cx, cz, -R, -R, 0, Math.PI, 36), ring = [...A, [96.2, 31.7], [128, 30.8], [127.8, -22.6], [128.6, -44.3], [96.6, -45.5]];
  for (const P of paths(ring)) {
    if (P.p.length > 9) { const n = 9; K.facade(P, n, [{ h: 7.2, m: 'tuf', c: PIERRE, op: () => ({ w: 3.1, h: 5.7, y: .35, r: 1.54, f: .3, key: 1, fc: PIERRE, sill: 0 }) }, { h: 7.6, m: 'tuf', c: PIERRE, op: () => ({ w: 3, h: 5.7, y: .9, r: 1.49, f: .3, key: 1, rail: .9, fc: PIERRE }) }]); for (let i = 0; i <= n; i++) { const f = P.frame(P.L * i / n); for (const [y, h] of [[.3, 6.3], [7.9, 6.2]]) K.column(f.o[0] + f.n[0] * .32, f.o[1] + f.n[1] * .32, .4, y, h, PIERRE); if (i && i < n) K.put('uni', statue(false).scale(1.25, 1.25, 1.25).rotateY(Math.atan2(f.n[0], f.n[1])).translate(f.o[0] + f.n[0] * .55, 15.2, f.o[1] + f.n[1] * .55), col('#fff1d6')); } continue; }
    const west = P.frame(P.L / 2).n[0] < -.9; K.facade(P, Math.round(P.L / 4.4), [{ h: 5, m: 'tuf', c: PIERRE, op: () => west ? { w: 2.9, h: 4.2, y: 0, r: 1.44, d: 1.6, g: 'uni', gc: col('#3a3631'), f: .2, fc: PIERRE, sill: 0 } : { w: 2, h: 3.6, y: .5, r: .9, fc: PIERRE } }, { h: 4.3, m: 'tuf', c: TUF, op: () => ({ w: 1.4, h: 2.5, y: .9, rail: .8, fc: PIERRE }) }, { h: 4.1, m: 'tuf', c: TUF, op: () => ({ w: 1.4, h: 2.2, y: .9, fc: PIERRE }) }]);
  }
  K.band(ring, 4.9, .3, .25); K.band(ring, 12.95, .5, .6); const full = arc(cx, cz, -R, -R, 0, Math.PI * 2, 72).slice(0, -1), F = paths(ring).find((p) => p.p.length > 9);
  K.band(A.concat([[cx + 2, 9], [cx + 2, -23]]), 6.7, .5, .75); K.band(A.concat([[cx + 2, 9], [cx + 2, -23]]), 0, .3, 1.1, 'granit', GRA); K.band(full, 14.4, .4, .6); K.band(full, 14.8, .4, 1); const D = new Path([...full, full[0]]); K.wall(D, F.L, D.L, 13, { h: 1.9, m: 'tuf', c: PIERRE }); K.wall(D, 0, D.L, 14.8, { h: 3.3, m: 'tuf', c: PIERRE }); K.band(full, 17.8, .4, .35); K.slope(off(full, .3), 18.2, off(full, -11), 20.6, 'zinc'); K.cap(off(full, -11), 20.6, 'zinc');
}

function parlement(city) {
  const K = new Kit(city, 162, -165), zP = -137.3, zC = -146.4, x0 = 130.8, x1 = 144.2, x2 = 180.2, x3 = 193.8, zN = -201.2, ring = [[x0, zP], [x1, zP], [x1, zC], [x2, zC], [x2, zP], [x3, zP], [x3, zN], [x0, zN]], court = [[149.5, -185.9], [175.3, -185.9], [175.3, -166.4], [149.5, -166.4]];
  const L0 = 6.2, L1 = 8.2, pil = (P, s, w = .62) => { const f = P.frame(s); K.box(f, w, 6.7, .2, 0, 7.15, .08, 'uni', TUF); K.box(f, w + .2, .45, .3, 0, 13.4, .1, 'uni', TUF); K.box(f, w + .24, .85, .34, 0, 6.5, .1, 'uni', TUF); };
  for (const P of paths(ring)) {
    const f = P.frame(P.L / 2), south = f.n[1] > .9, mid = south && P.L > 30, n = mid ? 7 : P.L < 10 ? 1 : P.L < 16 ? 2 : Math.round(P.L / 5.2), door = (i) => mid && i == 3;
    K.facade(P, n, [{ h: L0, m: 'granit', op: (i) => door(i) ? { w: 2.1, h: 4, y: .1, r: 1, g: 'porte', fc: TUF, sill: 0, f: .3 } : mid ? { w: 1.8, h: 3.2, y: 1.2, r: .2, fc: col('#d9cbb0') } : { w: 1.8, h: 1.9, y: 2, r: .55, fc: col('#d9cbb0') } }, { h: L1, m: 'tuf', c: TUF, op: (i) => mid ? { w: 2.3, h: 5.2, y: .95, r: 1.14, f: .28, key: 1, fc: TUF, rail: door(i) ? 1 : 0 } : { w: 1.9, h: 4.1, y: 1.3, ped: 'tri', fc: TUF } }]);
    if (mid) { for (let i = 1; i < 7; i++) for (const d of [-.5, .5]) pil(P, P.L * i / 7 + d); for (const u of [-1.95, 1.95]) { K.box(f, 1.7, 5.9, .5, u, 0, .2, 'tuf', TUF); K.box(f, 1, 2.6, .1, u, 1.8, .47, 'uni', PIERRE); for (const d of [-.38, .38]) K.column(f.o[0] + u + d, f.o[1] + .5, .27, 6.5, 7.3); } K.box(f, 5.8, .9, 1, 0, 13.8, .3, 'uni', TUF); K.box(f, 5.2, 3.4, 1.1, 0, 14.7, .1, 'tuf', TUF); K.box(f, 2.7, 2.1, .14, 0, 15.3, .7, 'uni', PIERRE); for (const u of [-2.3, 2.3]) K.box(f, .5, 3.2, .25, u, 14.8, .7, 'uni', TUF); K.box(f, 5.9, .35, 1.7, 0, 18.1, .1, 'uni', PIERRE); K.fronton(f, 5.9, 1.35, 1.5, 0, 18.45, -.65, 'uni', PIERRE, 1); }
    else { pil(P, .5, .9); pil(P, P.L - .5, .9); if (n > 1) for (let i = 1; i < n; i++) pil(P, P.L * i / n); }
  }
  K.band(ring, 0, .6, .15, 'granit', GRA); K.band(ring, L0 - .1, .45, .3, 'uni', TUF); K.band(ring, 13.85, .3, .3, 'uni', TUF); K.band(ring, 14.2, .6, .22, 'uni', TUF); K.band(ring, 14.8, .4, .85, 'uni', TUF); const dn = paths(ring); for (const P of dn) if (P.frame(P.L / 2).n[1] > -.9) for (let s = .4; s < P.L - .2; s += .8) K.box(P.frame(s), .28, .26, .34, 0, 14.56, .4, 'uni', TUF); // modillons
  for (const P of paths(court)) K.facade(P, Math.round(P.L / 4), [{ h: L0, m: 'granit', op: () => ({ w: 2.5, h: 4.6, y: 0, r: 1.24, fm: 'granit', fc: GRA, sill: 0 }) }, { h: 9, m: 'tuf', c: TUF, op: () => ({ w: 1.7, h: 4, y: 1.4, fc: TUF }) }]);
  const b = off(ring, .35); for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]) { if (i == 2) { const m = (b[2][0] + b[3][0]) / 2; K.balustrade(b[2], [m - 2.7, b[2][1]], 15.2, TUF); K.balustrade([m + 2.7, b[2][1]], b[3], 15.2, TUF); } else K.balustrade(b[i], b[j], 15.2, TUF); }
  K.cap(ring, 15.22, 'zinc', [court]); // grands combles d'ardoise et crêtes dorées
  const A = rect(x0 + .5, zN + .5, x3 - .5, zC - .6), T = rect(x0 + 6.3, zN + 6.3, x3 - 6.3, zC - 6.4), a = off(court, 0), t = off(court, -4); K.slope(A, 15.2, T, 23.6, 'slate', col('#c6c4c2')); K.slope(a, 15.2, t, 23.6, 'slate', col('#c6c4c2')); K.cap(T, 23.6, 'zinc', [t]); K.band(T, 23.45, .3, .15, 'uni', col('#aeb6ba')); T.forEach((p, i) => K.strip('crete', p, T[(i + 1) % 4], 23.75, .75, .75));
  for (const [u, v] of [[x0, x1], [x2, x3]]) { const E = rect(u + .5, -154, v - .5, zP - .5), F = rect(u + 4.1, -149.4, v - 4.1, zP - 4.6); K.slope(E, 15.2, F, 26.2, 'slate', col('#c6c4c2')); K.cap(F, 26.2, 'zinc'); K.band(F, 26.05, .3, .18, 'uni', col('#aeb6ba')); F.forEach((p, i) => K.strip('crete', p, F[(i + 1) % 4], 26.35, .75, .75)); for (const [x, s] of [[u + 4.3, 1], [v - 4.3, -1]]) { K.cyl(x, zP - 4.9, .5, .4, 26.2, .7, 'or', W); K.put('or', statue(true).scale(s * 1.35, 1.35, 1.35).translate(x, 26.9, zP - 4.9)); } }
  // terrasse : balustrades basses de part et d'autre de l'entrée, parterres
  for (const [u, v] of [[131, 145.5], [179, 193.5]]) { K.balustrade([u, -114.2], [v, -114.2], 0, PIERRE, .5); city.addSeg(u, -114.2, v, -114.2, 1.4, 1); } for (const x of [145.8, 157, 167.6, 178.7]) { K.cyl(x, -114.2, .55, .5, 0, 1.7, 'granit', GRA, 4); K.cyl(x, -114.2, .3, .62, 1.7, .55, 'uni', PIERRE, 12); K.put('leaf0', new THREE.SphereGeometry(.55, 8, 6).translate(x, 2.45, -114.2), col('#cfe0a8')); city.addCirc(x, -114.2, .6); }
  city.parl = { x: 162.3, z: -128 };
}

const PORTE = 1.95; // demi-largeur des grandes portes
function halles(city) {
  city.halls = []; city.layer('_halle', 'kerb', 3, .045); city.M._halle.color.set('#b8ae9c');
  for (const b of city.D.b) {
    if (!/^Halles Martenot/.test(b.n || '')) continue; const ring = b.r.slice().reverse(), cx = (b.bb[0] + b.bb[2]) / 2, cz = (b.bb[1] + b.bb[3]) / 2, K = new Kit(city, cx, cz), fer2 = FER.map((v) => v * .7), bois = col('#dccfb2');
    const sides = paths(ring), lg = sides.reduce((a, p) => p.L > a.L ? p : a), F = lg.frame(lg.L / 2), hall = { r: b.r, x: cx, z: cz, t: F.t, n: F.n, L: lg.L / 2, W: sides.find((p) => Math.abs(p.L - lg.L) > 3).L / 2 }; city.halls.push(hall); const at = (u, v) => [cx + F.t[0] * u + F.n[0] * v, cz + F.t[1] * u + F.n[1] * v];
    for (const P of sides) {
      const n = Math.round(P.L / 4.9) | 1, bw = P.L / n, c = P.L / 2, f0 = P.frame(c), inn = (s, d = .3) => { const q = P.at(s); return [q[0] - f0.n[0] * d, q[1] - f0.n[1] * d]; }, Q = new Path([inn(P.L), inn(0)]);
      for (const [a, e] of [[0, c - PORTE], [c + PORTE, P.L]]) { for (const [y, h, m] of [[0, .55, 'granit'], [.55, 2.3, 'briques']]) { K.wall(P, a, e, y, { h, m }); K.wall(Q, P.L - e, P.L - a, y, { h, m }); } for (const d of [0, .3]) { const p = inn(a, d), q = inn(e, d); city.addSeg(p[0], p[1], q[0], q[1], 14); } }
      K.wall(P, 0, P.L, 2.85, { h: 2.25, m: 'verriere' }); K.wall(P, 0, P.L, 5.1, { h: 1, m: 'uni', c: fer2 }); K.wall(Q, 0, P.L, 5.1, { h: 1, m: 'uni', c: fer2 }); K.box(f0, P.L, .14, .42, 0, 2.8, -.13, 'uni', FER);
      for (let i = 0; i <= n; i++) { const f = P.frame(i * bw); K.column(f.o[0] + f.n[0] * .16, f.o[1] + f.n[1] * .16, .17, .55, 4.75, FER); K.box(f, .5, .55, .5, 0, 0, .16, 'granit', GRA); K.box(f, .12, .5, 1.3, 0, 5.3, .75, 'uni', FER); if (i == n) break; const m = P.frame((i + .5) * bw), big = i == n >> 1, g = (o, t, N, w, h, x0) => K.quad('grille', [[0, 0], [w, 0], [w, h], [0, h]].map((q) => [m.o[0] + m.t[0] * (x0 + t[0] * q[0]) + m.n[0] * (o + t[1] * q[0]), q[1] + .03, m.o[1] + m.t[1] * (x0 + t[0] * q[0]) + m.n[1] * (o + t[1] * q[0])]), N, [[0, 0], [w / 1.5, 0], [w / 1.5, 1], [0, 1]], W);
        if (big) { for (const s of [-1, 1]) { K.box(m, .16, 2.85, .46, s * PORTE, 0, -.13, 'uni', FER); for (const k of [-1, 1]) g(-.35, [0, -1], [m.t[0] * k, 0, m.t[1] * k], 1.85, 2.7, s * (PORTE - .02)); const p = [m.o[0] + m.t[0] * s * PORTE - m.n[0] * .3, m.o[1] + m.t[1] * s * PORTE - m.n[1] * .3]; city.addSeg(p[0], p[1], p[0] - m.n[0] * 1.9, p[1] - m.n[1] * 1.9, 2.8, 1); } for (const s of [-.65, .65]) { const x = m.o[0] + m.n[0] * .3 + m.t[0] * s, z = m.o[1] + m.n[1] * .3 + m.t[1] * s; K.cyl(x, z, .1, .08, 0, .95, 'uni', NOIR); city.addCirc(x, z, .12); } } // portes ouvertes et potelets
        else if (i % 2 == 1) { K.box(m, 1.74, 2.85, .12, 0, 0, .02, 'uni', FER); K.box(m, 1.74, 2.85, .1, 0, 0, -.32, 'uni', FER); g(.1, [1, 0], [m.n[0], 0, m.n[1]], 1.5, 2.75, -.75); g(-.39, [1, 0], [-m.n[0], 0, -m.n[1]], 1.5, 2.75, -.75); }
        for (const k of [-1, 0, 1]) K.box(m, .09, .34, 1.1, k * bw / 4, 5.55, .6, 'uni', FER); K.box(m, bw, .16, .16, 0, 4.98, .1, 'uni', FER); }
    }
    const e = off(ring, 1.6), i1 = off(ring, -8), i2 = off(ring, -7), i3 = off(ring, -15.2), gris = col('#a9b4b5'); K.band(off(ring, .02), 5.9, .32, 1.58, 'uni', gris); K.slope(e, 6.22, i1, 8.9, 'zinc'); K.slope(off(ring, -.05), 6.1, i1, 8.78, 'uni', bois, 4, true); for (const P of paths(i1)) { K.facade(P, 0, [{ h: 1.9, m: 'verriere' }], 8.9); const n = Math.round(P.L / 3), f = P.frame(P.L / 2); for (let i = 0; i <= n; i++) K.box(P.frame(P.L * i / n), .16, 1.9, .16, 0, 8.9, .02, 'uni', FER); K.box(f, P.L, .4, .24, 0, 8.45, 0, 'uni', FER); } K.band(i1, 10.75, .3, 1, 'uni', gris); K.slope(i2, 11.05, i3, 13.2, 'zinc'); K.slope(off(i1, .05), 10.9, i3, 13.08, 'uni', bois, 4, true); K.cap(i3, 13.2, 'zinc'); K.cap(i3, 13.08, 'uni', [], bois, -1); for (const p of i3) K.lathe('uni', p[0], p[1], [[.12, 13], [.18, 13.4], [.05, 13.7], [0, 14.4]], FER, 6); b.top = 13.2;
    // charpente de fonte : poteaux, entraits et arbalétriers
    const U = hall.L - 8, V = hall.W - 8, n = Math.round(2 * U / 6); hall.U = U; hall.V = V; for (let i = 0; i <= n; i++) { const u = -U + 2 * U * i / n, p = (v, y) => { const q = at(u, v); return [q[0], y, q[1]]; }; for (const s of [-1, 1]) { const q = at(u, s * V); K.column(q[0], q[1], .16, 0, 8.6, FER); K.box({ o: q, t: F.t, n: F.n }, .5, .3, .5, 0, 0, 0, 'granit', GRA); city.addCirc(q[0], q[1], .26); K.beam(p(s * (hall.W - .2), 5.9), p(s * V, 8.5), .12, .26, FER); K.beam(p(s * (hall.W - .2), 5.5), p(s * V, 6.9), .07, .12, FER); if (i && i < n) K.beam(p(s * V, 10.75), p(s * .8, 12.95), .12, .24, FER); K.beam(p(s * V, 7.3), p(s * (V - 1.6), 8.6), .09, .12, FER); } K.beam(p(-V, 8.65), p(V, 8.65), .12, .3, FER); if (i && i < n) K.beam(p(0, 8.7), p(0, 13), .09, .09, FER); }
    city.poly('_halle', off(b.r, -.02), [], 3);
  }
}
// repère local d'une halle : u en long, v en large
const local = (h, x, z) => [(x - h.x) * h.t[0] + (z - h.z) * h.t[1], (x - h.x) * h.n[0] + (z - h.z) * h.n[1]];
export const hallAt = (city, x, z) => city.halls.find((h) => { const [u, v] = local(h, x, z); return Math.abs(u) < h.L && Math.abs(v) < h.W; });
export const plafond = (h, x, z) => { const [u, v] = local(h, x, z), d = Math.min(h.L - Math.abs(u), h.W - Math.abs(v)); return d > 8.3 ? 10.6 : 5.6 + Math.max(0, d) * .3; };

function molant(city) {
  const b = city.D.b.find((q) => /Hôtel du Molant/.test(q.n || '')); if (!b) return; const cx = (b.bb[0] + b.bb[2]) / 2, cz = (b.bb[1] + b.bb[3]) / 2, K = new Kit(city, cx, cz), cr = col('#efe3c8'), ring = b.r.slice().reverse(), g = col('#e9dcc6'); const rs = [ring, ...b.hr.map((h) => h.slice().reverse())];
  for (const r of rs) for (const P of paths(r)) { const n = P.L < 3 ? 0 : Math.max(1, Math.round(P.L / 4.6)); K.facade(P, n, [{ h: .9, m: 'granit' }, { h: 4.3, m: 'uni', c: cr, op: (i) => r == ring && P.L > 25 && i == n >> 1 ? { w: 1.7, h: 3, y: 0, g: 'porte', fm: 'granit', fc: g, f: .4, sill: 0 } : { w: 1.5, h: 2.5, y: .7, fm: 'granit', fc: g, f: .36 } }, { h: 4, m: 'uni', c: cr, op: () => ({ w: 1.5, h: 2.5, y: .75, f: .3, fc: TUF }) }]); }
  K.band(ring, 5.15, .22, .14); K.band(ring, 8.85, .4, .45); for (const P of paths(ring)) if (P.L > 25) for (const s of [.2, .8]) { const f = P.frame(P.L * s); K.box(f, 1.1, 7, 1.6, 0, 9.4, -3.2, 'uni', col('#c9b48f')); K.box(f, 1.3, .3, 1.8, 0, 16.4, -3.2, 'uni', col('#b98a66')); }
}

export function monuments(city) { mairie(city); opera(city); parlement(city); halles(city); molant(city); }

// marché couvert : [enseigne, tablier du vendeur, réplique]
const METIERS = [['LÉGUMES', '#3f6b46', 'Cocos de Paimpol, artichauts, tout vient de la région. Les carottes, elles, viennent en chantant.'], ['FROMAGES', '#e9dfc6', 'Ce fromage-là, on l’emballe deux fois. Pas pour le protéger lui. Pour vous protéger, vous.'], ['POISSONS', '#2d557c', 'Pêché cette nuit ! Regardez-le, il a l’œil plus vif que le mien.'], ['CIDRE', '#6d4a2c', 'Brut ou doux ? Attention, il y a une mauvaise réponse.'], ['FLEURS', '#7a4a7a', 'Des tulipes pour vous faire pardonner ? Prenez deux bouquets, on ne sait jamais.'], ['PAIN', '#efe6d2', 'La miche est encore tiède. Le boulanger aussi, il est debout depuis deux heures.'], ['HUÎTRES', '#2f6f78', 'Des creuses de Cancale. Avec un citron, et surtout pas de question.'], ['MIEL', '#c98f22', 'Miel de sarrasin. Les abeilles ont le permis de travailler le samedi.'], ['VOLAILLES', '#a5322c', 'Un poulet coucou de Rennes ! Une célébrité locale, un peu plate en interview.'], ['GALETTES', '#24262b', 'Blé noir, eau, sel. Celui qui ajoute du lait, je le raccompagne à la porte.']];
function etals() { // marchandises, une géométrie et une matière par métier
  const g = (l) => mergeGeometries(l.map((q) => q.index ? q.toNonIndexed() : q)), rep = (nx, nz, f) => { const o = []; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) o.push(f(-1.25 + 2.5 * (i + .5) / nx, -.12 + .7 * (k + .5) / nz, i, k)); return g(o); }, cy = (r, r2, h, s, x, y, z) => new THREE.CylinderGeometry(r, r2, h, s).translate(x, y, z), sp = (r, x, y, z, a = 1, b = 1, c = 1) => new THREE.SphereGeometry(r, 8, 6).scale(a, b, c).translate(x, y, z), Y = .86;
  return [[rep(9, 3, (x, z, i) => sp(.11, x, Y + .09, z, 1, .8 + i % 3 * .25, 1)), '#6f9a3c'], [rep(5, 2, (x, z, i, k) => cy(.2, .2, .13 + (i + k) % 2 * .1, 16, x, Y + .09, z)), '#e6bf62'], [rep(7, 2, (x, z) => sp(.09, x, Y + .07, z, 1, .6, 2.4)), '#a9bcc8', { metalness: .45, roughness: .3 }], [rep(10, 2, (x, z) => cy(.025, .055, .34, 8, x, Y + .17, z)), '#2f4a2a', { roughness: .15 }], [rep(8, 3, (x, z, i, k) => new THREE.IcosahedronGeometry(.13, 0).translate(x, Y + .26 + k % 2 * .08, z)), '#d65a86'], [rep(6, 2, (x, z) => sp(.13, x, Y + .08, z, .8, .6, 1.5)), '#b87b3c'], [rep(9, 4, (x, z, i) => sp(.075, x, Y + .04, z, 1, .45, 1.3)), '#8d8f88'], [rep(9, 2, (x, z) => cy(.075, .075, .17, 10, x, Y + .09, z)), '#d8931f', { roughness: .2 }], [rep(6, 2, (x, z) => sp(.13, x, Y + .1, z, .9, .75, 1.25)), '#e3b894'], [rep(4, 2, (x, z, i) => cy(.24, .24, .06 + i % 2 * .05, 18, x, Y + .05, z)), '#8a6034']];
}
function marcheCouvert(city, S, bx) {
  const by = METIERS.map(() => []), all = [], lampes = [], R = rng(1871); city.folk = []; let k = 0;
  for (const h of city.halls) {
    const at = (u, v) => [h.x + h.t[0] * u + h.n[0] * v, h.z + h.t[1] * u + h.n[1] * v]; let q = 0;
    for (const [v, s] of [[4, -1], [-4, 1], [h.W - 2.9, -1], [2.9 - h.W, 1]]) for (const d of [-1, 1]) for (let u = 4.6; u + 1.5 < h.L - 3.4; u += 4.1) { // s : côté des clients
      const p = at(u * d, v), yaw = Math.atan2(h.n[0] * s, h.n[1] * s), m = k++ * 3 % METIERS.length, l = [p[0], 0, p[1], yaw, 1]; by[m].push(l); all.push(l); for (const x of [-.95, 0, .95]) city.addCirc(p[0] + Math.cos(yaw) * x, p[1] - Math.sin(yaw) * x, .62); if (q++ % 3 != 2) { const w = at(u * d + (R() - .5), v - s * 1.15); city.folk.push({ x: w[0], z: w[1], yaw, apron: METIERS[m][1], who: METIERS[m][0], line: METIERS[m][2] }); }
    }
    const e = h.L - 2, w = h.W - 5.6; for (const sg of [1, -1]) for (let i = 0; i < 4; i++) { const loop = [[-e + .5, 0], [0, 0], [e - .5, 0], [e, w * sg], [0, w * sg], [-e, w * sg]].map((c) => at(...c)); city.folk.push({ loop, i: (i * 2 + (sg > 0 ? 0 : 1)) % 6, off: (R() - .5) * 1.4, sp: .8 + R() * .5 }); }
    for (const v of [-1, 0, 1]) for (let u = -h.L + 6; u <= h.L - 5; u += (h.L * 2 - 12) / 4) { const p = at(u, v * (h.W - 5.6)); lampes.push([p[0], v ? 4.4 : 5.4, p[1], 0, 1]); }
  }
  city.inst(mergeGeometries([bx(2.9, .06, 1.15, 0, .82, .22), bx(2.9, .8, .04, 0, .41, .78), bx(.04, .8, 1, -1.43, .41, .22), bx(.04, .8, 1, 1.43, .41, .22)]), S(0xb89468), all); city.inst(mergeGeometries([-1.4, 1.4].map((x) => new THREE.CylinderGeometry(.025, .025, 2.55, 5).translate(x, 1.27, -.3))), S(0x3b4745, { metalness: .5 }), all);
  etals().forEach(([g, c, o], i) => { if (!by[i].length) return; city.inst(g, S(c, o), by[i]); city.inst(mergeGeometries([bx(2.96, .3, .03, 0, .72, .82), bx(2.96, .02, .3, 0, .86, .68), ...Array.from({ length: 8 }, (_, a) => new THREE.CylinderGeometry(.18, .18, .03, 12).rotateX(H2).translate(-1.3 + a * .371, .57, .82))]), S(METIERS[i][1], { roughness: .95 }), by[i]); if (METIERS[i][0] == 'FLEURS') city.inst(mergeGeometries(Array.from({ length: 24 }, (_, a) => new THREE.CylinderGeometry(.09, .06, .24, 7).translate(-1.25 + 2.5 * ((a >> 2) + .5) / 6, .98, -.12 + .7 * (a % 4 + .5) / 4))), S(0x4d7a3d), by[i]); const cv = mk(512, 96), x = cv.getContext('2d'); x.fillStyle = METIERS[i][1]; x.fillRect(0, 0, 512, 96); const clair = /^#(e|f)/.test(METIERS[i][1]); x.fillStyle = x.strokeStyle = clair ? '#3a2c1e' : '#fdf3da'; x.lineWidth = 4; x.strokeRect(8, 8, 496, 80); x.font = '700 58px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(METIERS[i][0], 256, 51, 460); const t = tex(cv); city.inst(mergeGeometries([new THREE.PlaneGeometry(2.7, .5).translate(0, 2.35, -.27), new THREE.PlaneGeometry(2.7, .5).rotateY(Math.PI).translate(0, 2.35, -.33)]), new THREE.MeshStandardMaterial({ map: t, roughness: .8 }), by[i], false); });
  city.inst(mergeGeometries([new THREE.CylinderGeometry(.06, .34, .24, 14, 1, true).translate(0, .12, 0), new THREE.CylinderGeometry(.012, .012, 1.6, 4).translate(0, 1, 0)]), S(0x24413b, { side: 2, metalness: .4 }), lampes, false); city.inst(new THREE.SphereGeometry(.11, 10, 8), city.M.lamp, lampes, false); return lampes;
}

// marché du samedi autour des halles et lampadaires à deux lanternes sur les places
export function placesLife(city) {
  const R = rng(1622), S = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o }), bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const ok = (x, z, r, rd) => { const o = { x, z }; return !city.inBuilding(x, z) && !city.onRoad(x, z, rd) && !city.push(o, r); };
  const st = [], cs = ['#b5352e', '#2f6b4a', '#2b5b8c', '#d99a2b'], by = cs.map(() => []);
  for (const b of city.D.b) if (/^Halles Martenot/.test(b.n || '')) for (const d of [5.2, 10.6, 16]) for (const P of paths(off(b.r.slice().reverse(), d))) for (let s = 3; s < P.L - 3; s += 4.2) { const f = P.frame(s), [x, z] = f.o; if (Math.abs(s - P.L / 2) < 4.2 || hallAt(city, x, z) || Math.hypot(x + 316, z + 158) < 17 || st.length > 44 || st.some((q) => Math.hypot(q[0] - x, q[2] - z) < 3.9) || !ok(x, z, 1.7, 2.3)) continue; const l = [x, 0, z, Math.atan2(f.n[0], f.n[1]), 1]; st.push(l); by[R() * 4 | 0].push(l); }
  for (const l of st) for (const u of [-.9, .9]) city.addCirc(l[0] + Math.cos(l[3]) * u, l[2] - Math.sin(l[3]) * u, .75);
  if (st.length) {
    const poles = [[-1.5, -1], [1.5, -1], [-1.5, 1], [1.5, 1]].map(([x, z]) => new THREE.CylinderGeometry(.03, .03, 2.3, 5).translate(x, 1.15, z)); city.inst(mergeGeometries(poles), S(0xc9ccce, { metalness: .5, roughness: .4 }), st); city.inst(mergeGeometries([bx(2.9, .06, 1.1, 0, .82, .25), bx(2.9, .75, .03, 0, .42, .78)]), S(0xd9cdb2), st);
    by.forEach((l, i) => { if (!l.length) return; const c = mk(256, 32), g = c.getContext('2d'); for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f4eedd' : cs[i]; g.fillRect(k * 32, 0, 32, 32); } const roof = mergeGeometries([new THREE.PlaneGeometry(3.4, 1.5).rotateX(-H2 + .3).translate(0, 2.45, .68), new THREE.PlaneGeometry(3.4, 1.5).rotateX(-H2 - .3).translate(0, 2.45, -.68), new THREE.PlaneGeometry(3.4, .3).translate(0, 2.1, 1.4), new THREE.PlaneGeometry(3.4, .3).rotateY(Math.PI).translate(0, 2.1, -1.4)]); city.inst(roof, new THREE.MeshStandardMaterial({ map: tex(c), side: 2, roughness: .9 }), l); });
    const goods = [0xc8402f, 0xe08a2c, 0x5f8f3a, 0xe3c65a, 0x7a4a7a].map((c, i) => [S(c), i]); for (const [m, i] of goods) { const g = []; for (let a = 0; a < 5; a++) for (let q = 0; q < 2; q++) g.push(new THREE.IcosahedronGeometry(.1, 0).translate(-1.16 + i * .56 + (a % 3) * .16, 1.02 + (a > 2 ? .1 : 0), .02 + q * .34 + (a > 2 ? .08 : 0))); city.inst(mergeGeometries(g), m, st); } city.inst(mergeGeometries([0, 1, 2, 3, 4].map((i) => bx(.52, .12, .75, -1.12 + i * .56, .91, .2))), S(0xa9834f), st);
  }
  const L = []; for (const [x, z] of [[24, 28], [24, -42], [44, 28], [44, -42], [70, 24], [70, -40], [136, -118], [188, -118], [149, -132], [176, -132], [-345, -152], [-325, -165], [-270, -196], [-300, -90], [-262, -122]]) { const o = city.free(x, z, .7); if (!ok(o.x, o.z, .6, 1) || city.lamps.some((q) => Math.hypot(q[0] - o.x, q[2] - o.z) < 6)) continue; L.push([o.x, 0, o.z, R() * 3, 1]); city.addCirc(o.x, o.z, .2); }
  const arm = (s) => [new THREE.TorusGeometry(.42, .035, 5, 10, Math.PI).translate(s * .42, 4.7, 0), new THREE.CylinderGeometry(.3, .05, .1, 6).translate(s * .84, 4.72, 0), new THREE.ConeGeometry(.3, .28, 6).translate(s * .84, 4.68, 0)];
  city.inst(mergeGeometries([new THREE.CylinderGeometry(.06, .1, 4.9, 8).translate(0, 2.45, 0), new THREE.CylinderGeometry(.16, .24, 1, 8).translate(0, .5, 0), new THREE.SphereGeometry(.1, 8, 6).translate(0, 4.95, 0), ...arm(1), ...arm(-1)]), S(0x1f3a34, { metalness: .5, roughness: .5 }), L); city.inst(mergeGeometries([-1, 1].map((s) => new THREE.CylinderGeometry(.22, .12, .56, 6).translate(s * .84, 4.3, 0))), city.M.lamp, L, false);
  city.lamps.push(...marcheCouvert(city, S, bx));
}
