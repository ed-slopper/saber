// Puzzle piece vision: find pieces on a table, describe them, recognise them again.
// Plain functions, no DOM, so this file runs in the page, in a worker and in node.
const Core = (() => {
  const NA = 48, NR = 9, NC = 4;            // polar grid: angles, radii, channels (mask,L,a,b)
  const LUT = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  const CB = new Float32Array(1101).map((_, i) => { const t = i / 1000; return t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; });
  function toLab(px, n) {
    const o = new Float32Array(n * 3);
    for (let i = 0, p = 0, q = 0; i < n; i++, p += 4, q += 3) {
      const r = LUT[px[p]], g = LUT[px[p + 1]], b = LUT[px[p + 2]];
      const x = CB[((r * .4124 + g * .3576 + b * .1805) / .9505 * 1000) | 0], y = CB[((r * .2126 + g * .7152 + b * .0722) * 1000) | 0], z = CB[((r * .0193 + g * .1192 + b * .9505) / 1.089 * 1000) | 0];
      o[q] = 116 * y - 16; o[q + 1] = 500 * (x - y); o[q + 2] = 200 * (y - z);
    }
    return o;
  }
  // box blur, c interleaved channels
  function blur(src, w, h, c, r) {
    if (r < 1) return src;
    const t = new Float32Array(src.length), o = new Float32Array(src.length), d = 2 * r + 1;
    for (let k = 0; k < c; k++) {
      for (let y = 0; y < h; y++) {
        let s = 0; const at = x => src[(y * w + Math.max(0, Math.min(w - 1, x))) * c + k];
        for (let x = -r; x <= r; x++) s += at(x);
        for (let x = 0; x < w; x++) { t[(y * w + x) * c + k] = s / d; s += at(x + r + 1) - at(x - r); }
      }
      for (let x = 0; x < w; x++) {
        let s = 0; const at = y => t[(Math.max(0, Math.min(h - 1, y)) * w + x) * c + k];
        for (let y = -r; y <= r; y++) s += at(y);
        for (let y = 0; y < h; y++) { o[(y * w + x) * c + k] = s / d; s += at(y + r + 1) - at(y - r); }
      }
    }
    return o;
  }
  // The table is a colour histogram learnt from sample rectangles [x0,y0,x1,y1].
  const BL = 5, BC = 4, HL = 21, HC = 40;
  const bin = (L, a, b) => Math.min(HL - 1, L / BL | 0) * HC * HC + Math.max(0, Math.min(HC - 1, (a / BC + HC / 2) | 0)) * HC + Math.max(0, Math.min(HC - 1, (b / BC + HC / 2) | 0));
  function learnTable(lab, w, h, rects) {
    const H = new Float32Array(HL * HC * HC); let n = 0;
    for (const [x0, y0, x1, y1] of rects)
      for (let y = Math.max(0, y0 | 0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(w, x1); x++) { const i = (y * w + x) * 3; H[bin(lab[i], lab[i + 1], lab[i + 2])]++; n++; }
    // spread each bin to its neighbours, keep the bins holding most of the samples
    let G = H; const step = [HC * HC, HC, 1];
    for (const s of step) { const t = new Float32Array(G.length); for (let i = s; i < G.length - s; i++) t[i] = G[i] * .5 + (G[i - s] + G[i + s]) * .25; G = t; }
    const m = new Uint8Array(G.length); for (let i = 0; i < m.length; i++) m[i] = G[i] > n * .0006 ? 1 : 0;
    return m;
  }
  const borderRects = (w, h) => { const b = Math.min(w, h) * .03; return [[0, 0, w, b], [0, h - b, w, h], [0, 0, b, h], [w - b, 0, w, h]]; };
  function segment(lab, w, h, table, o = {}) {
    const r = o.blur ?? Math.max(1, Math.round(w / 700)), n = w * h;
    const f = new Float32Array(n);
    for (let i = 0; i < n; i++) f[i] = table[bin(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2])] ? 0 : 1;
    const s = blur(f, w, h, 1, r), m = new Uint8Array(n);
    for (let i = 0; i < n; i++) m[i] = s[i] > .5 ? 1 : 0;
    // fill holes: table-coloured areas not connected to the outside and small
    const id = new Int32Array(n), st = new Int32Array(n);
    const flood = (i0, val, tag) => { let sp = 0, c = 0; st[sp++] = i0; id[i0] = tag; const px = [];
      while (sp) { const i = st[--sp], x = i % w; c++; px.push(i);
        if (x > 0 && !id[i - 1] && m[i - 1] === val) { id[i - 1] = tag; st[sp++] = i - 1; } if (x < w - 1 && !id[i + 1] && m[i + 1] === val) { id[i + 1] = tag; st[sp++] = i + 1; }
        if (i >= w && !id[i - w] && m[i - w] === val) { id[i - w] = tag; st[sp++] = i - w; } if (i < n - w && !id[i + w] && m[i + w] === val) { id[i + w] = tag; st[sp++] = i + w; } }
      return px; };
    const minA = o.minArea ?? n * .00035, maxA = o.maxArea ?? n * .06;
    for (let i = 0; i < n; i++) if (!id[i] && !m[i]) { const p = flood(i, 0, 1); if (p.length < minA * .5) for (const j of p) { m[j] = 1; } }
    id.fill(0);
    const out = [];
    for (let i = 0; i < n; i++) if (!id[i] && m[i]) { const p = flood(i, 1, out.length + 2); let sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      for (const j of p) { const x = j % w, y = j / w | 0; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      out.push({ tag: out.length + 2, area: p.length, x: sx / p.length, y: sy / p.length, x0, y0, x1, y1 }); }
    let c = out.filter(b => b.area > minA && b.area < maxA && b.x0 > 0 && b.y0 > 0 && b.x1 < w - 1 && b.y1 < h - 1 && b.area > .28 * (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1));
    const med = c.map(b => b.area).sort((a, b) => a - b)[c.length >> 1] || 0;
    c = c.filter(b => b.area > med * .4); for (const b of c) b.touching = b.area > med * 1.7;
    return { blobs: c, id, median: med };
  }
  function describe(lab, w, h, inside, b) {
    const R = Math.sqrt(b.area / Math.PI) * 1.65, d = new Float32Array(NA * NR * NC);
    for (let a = 0; a < NA; a++) { const ca = Math.cos(a / NA * 2 * Math.PI), sa = Math.sin(a / NA * 2 * Math.PI);
      for (let k = 0; k < NR; k++) { const q = (a * NR + k) * NC; let c = 0, L = 0, A = 0, B = 0, t = 0;
        for (let u = 0; u < 3; u++) for (let v = -1; v < 2; v++) { const rr = R * (k + .2 + u * .3) / NR, tx = v * .33 * rr * 2 * Math.PI / NA;
          const x = Math.round(b.x + rr * ca - tx * sa), y = Math.round(b.y + rr * sa + tx * ca); t++;
          if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y * w + x; if (!inside(i)) continue; c++; L += lab[i * 3]; A += lab[i * 3 + 1]; B += lab[i * 3 + 2]; }
        d[q] = c / t; if (c) { d[q + 1] = L / c; d[q + 2] = A / c; d[q + 3] = B / c; } } }
    return d;
  }
  // distance between two descriptors at every rotation; colour fix maps d's colours to the library's
  const ID = { g: 1, l: 0, a: 0, b: 0 };
  function compare(d, e, fix = ID, step = 1, from = 0, to = NA) {
    let best = 1e9, rot = 0;
    for (let s = from; s < to; s += step) { const sh = (s + NA) % NA; let cs = 0, ws = 0, ms = 0, mw = 0;
      for (let a = 0; a < NA; a++) { let p = a * NR * NC, q = ((a + sh) % NA) * NR * NC;
        for (let k = 0; k < NR; k++, p += NC, q += NC) { const r = k + .7, m = d[p], n = e[q], dm = m - n; ms += r * dm * dm; mw += r;
          const u = m * n * r; if (u > .01) { const l = d[p + 1] * fix.g + fix.l - e[q + 1], x = d[p + 2] + fix.a - e[q + 2], y = d[p + 3] + fix.b - e[q + 3]; cs += u * Math.min(1600, l * l * .45 + x * x + y * y); ws += u; } }
        if (a === 11 && cs / (ws + 1e-6) > best * 4) break; }
      const v = cs / (ws + 1e-6) + 1500 * ms / mw; if (v < best) { best = v; rot = sh; } }
    return { cost: best, rot };
  }
  const full = (d, e, fix) => { const c = compare(d, e, fix, 3); const r = compare(d, e, fix, 1, c.rot - 2, c.rot + 3); return r.cost < c.cost ? r : c; };
  function colourFix(pairs) { // pairs of [desc, libDesc, rot]
    const D = [[], [], []]; for (const [d, e, rot] of pairs) { const s = [0, 0, 0]; let n = 0;
      for (let a = 0; a < NA; a++) for (let k = 0; k < NR - 2; k++) { const p = (a * NR + k) * NC, q = (((a + rot) % NA) * NR + k) * NC; if (d[p] > .8 && e[q] > .8) { for (let c = 0; c < 3; c++) s[c] += e[q + 1 + c] - d[p + 1 + c]; n++; } }
      if (n) for (let c = 0; c < 3; c++) D[c].push(s[c] / n); }
    const med = v => v.sort((a, b) => a - b)[v.length >> 1] || 0; return { g: 1, l: med(D[0]), a: med(D[1]), b: med(D[2]) };
  }
  // Hungarian assignment, rows<=cols
  function assign(C) { const n = C.length, m = C[0].length, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const mv = Array(m + 1).fill(Infinity), us = Array(m + 1).fill(false);
      do { us[j0] = true; const i0 = p[j0]; let de = Infinity, j1 = 0; for (let j = 1; j <= m; j++) if (!us[j]) { const c = C[i0 - 1][j - 1] - u[i0] - v[j]; if (c < mv[j]) { mv[j] = c; way[j] = j0; } if (mv[j] < de) { de = mv[j]; j1 = j; } }
        for (let j = 0; j <= m; j++) if (us[j]) { u[p[j]] += de; v[j] -= de; } else mv[j] -= de; j0 = j1; } while (p[j0]);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
    const r = Array(n).fill(-1); for (let j = 1; j <= m; j++) if (p[j]) r[p[j] - 1] = j - 1; return r; }
  // Which library piece is each descriptor? lib: [{n,d}]. Each number is used once.
  const NOPE = 330;
  function identify(descs, lib) {
    if (!descs.length || !lib.length) return [];
    let M = descs.map(d => lib.map(e => full(d, e.d, ID)));
    const top = M.map((r, i) => { let b = 0; r.forEach((c, j) => { if (c.cost < r[b].cost) b = j; }); return [i, b, r[b]]; }).sort((x, y) => x[2].cost - y[2].cost).slice(0, Math.max(3, descs.length * .6 | 0));
    const fix = colourFix(top.map(([i, j, c]) => [descs[i], lib[j].d, c.rot]));
    if (Math.abs(fix.l) + Math.abs(fix.a) + Math.abs(fix.b) > 3) M = descs.map(d => lib.map(e => full(d, e.d, fix)));
    const C = M.map(r => [...r.map(c => c.cost), ...descs.map(() => NOPE)]), A = assign(C);
    return A.map((j, i) => { if (j < 0 || j >= lib.length) return null; const c = M[i][j]; let second = Infinity; M[i].forEach((x, k) => { if (k !== j && x.cost < second) second = x.cost; });
      return { k: j, n: lib[j].n, cost: c.cost, sure: c.cost < 220 && second > c.cost * 1.25, turn: c.rot / NA * 360 }; });
  }
  // Where does each piece go? ref = lid picture in Lab, cut into cols x rows cells. Returns {cell,rot,sure} per piece.
  function solve(ref, w, h, cols, rows, descs) {
    const cw = w / cols, ch = h / rows, cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push(describe(ref, w, h, () => true, { x: (c + .5) * cw, y: (r + .5) * ch, area: cw * ch }));
    let fix = ID, M;
    for (let pass = 0; pass < 3; pass++) {
      M = descs.map(d => cells.map(e => full(d, e, fix)));
      const best = M.map((r, i) => { let j = 0; r.forEach((c, k) => { if (c.cost < r[j].cost) j = k; }); return [i, j, r[j]]; }).sort((a, b) => a[2].cost - b[2].cost).slice(0, Math.max(4, descs.length * .5 | 0));
      const f = colourFix(best.map(([i, j, c]) => [descs[i], cells[j], c.rot])); if (Math.abs(f.l - fix.l) + Math.abs(f.a - fix.a) + Math.abs(f.b - fix.b) < 1) break; fix = f;
    }
    const n = Math.max(descs.length, cells.length), C = descs.map((_, i) => Array.from({ length: n }, (_, j) => j < cells.length ? M[i][j].cost : 5000)), A = assign(C);
    return A.map((j, i) => { if (j >= cells.length) return null; const s = M[i].map(c => c.cost).sort((a, b) => a - b); return { cell: j, turn: M[i][j].rot / NA * 360, sure: M[i][j].cost <= s[0] * 1.001 && s[1] > s[0] * 1.05 }; });
  }
  // ---- edges: split a cut-out piece (S x S, alpha mask) into its four sides
  function sides(px, S) {
    const on = (x, y) => x >= 0 && y >= 0 && x < S && y < S && px[(y * S + x) * 4 + 3] > 127, lab = toLab(px, S * S);
    let sx = -1, sy = 0; for (let y = 0; y < S && sx < 0; y++) for (let x = 0; x < S; x++) if (on(x, y)) { sx = x; sy = y; break; }
    if (sx < 0) return null;
    const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], P = []; let x = sx, y = sy, d = 0;
    do { P.push([x, y]); let k = 0; for (; k < 8; k++) { const e = (d + 6 + k) % 8; if (on(x + D[e][0], y + D[e][1])) { x += D[e][0]; y += D[e][1]; d = e; break; } } if (k === 8) return null; } while ((x !== sx || y !== sy) && P.length < 4000);
    // even spacing, then light smoothing; clockwise on screen
    const N = 160, L = [0]; for (let i = 1; i <= P.length; i++) { const a = P[i - 1], b = P[i % P.length]; L.push(L[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); }
    if (P.length < 60) return null; let j = 0; let Q = Array.from({ length: N }, (_, i) => { const t = i / N * L[P.length]; while (L[j + 1] < t) j++; const f = (t - L[j]) / (L[j + 1] - L[j] || 1), a = P[j], b = P[(j + 1) % P.length]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; });
    const at = i => Q[(i + N) % N]; Q = Q.map((_, i) => [0, 1].map(c => (at(i - 1)[c] + 2 * at(i)[c] + at(i + 1)[c]) / 4));
    // corners: sharp convex points that together make the squarest, largest four-sided shape
    const turn = Q.map((p, i) => { const a = at(i - 6), b = at(i + 6), u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]]; return Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]); });
    let K = []; for (let i = 0; i < N; i++) { let top = turn[i] > .6; for (let k = -3; k <= 3 && top; k++) if (turn[(i + k + N) % N] > turn[i] || (k < 0 && turn[(i + k + N) % N] === turn[i])) top = false; if (top) K.push(i); }
    K = K.sort((a, b) => turn[b] - turn[a]).slice(0, 16).sort((a, b) => a - b);
    let area = 0; for (let i = 0; i < N; i++) area += Q[i][0] * at(i + 1)[1] - at(i + 1)[0] * Q[i][1]; area /= 2;
    let best = null, bs = -1e9;
    for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) for (let c = b + 1; c < K.length; c++) for (let e = c + 1; e < K.length; e++) {
      const q = [K[a], K[b], K[c], K[e]], v = q.map(i => Q[i]); let bad = 0, ar = 0, sharp = 0; const len = v.map((p, i) => Math.hypot(p[0] - v[(i + 1) % 4][0], p[1] - v[(i + 1) % 4][1]));
      for (let i = 0; i < 4; i++) { const p = v[i], n = v[(i + 1) % 4], m = v[(i + 3) % 4]; bad += Math.abs(((n[0] - p[0]) * (m[0] - p[0]) + (n[1] - p[1]) * (m[1] - p[1])) / (len[i] * len[(i + 3) % 4] + 1e-6)); ar += p[0] * n[1] - n[0] * p[1]; sharp += Math.min(1.6, turn[q[i]]); }
      const r = ar / 2 / area; if (r < .55 || r > 1.35) continue; const sc = sharp * .5 - bad * 1.6 - Math.abs(r - 1) * 2 - (Math.max(...len) / Math.min(...len) - 1) * 1.5; if (sc > bs) { bs = sc; best = q; } }
    if (!best) return null;
    const M = 24, out = [];
    for (let s = 0; s < 4; s++) { const i0 = best[s], i1 = best[(s + 1) % 4] + (s === 3 ? N : 0), a = Q[i0], b = at(i1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, pts = [], col = [];
      for (let k = 0; k < M; k++) { const f = i0 + (i1 - i0) * (k + .5) / M, i = Math.floor(f), g = f - i, p = [0, 1].map(c => at(i)[c] * (1 - g) + at(i + 1)[c] * g), dx = p[0] - a[0], dy = p[1] - a[1]; pts.push([(dx * ux + dy * uy) / l, (dx * uy - dy * ux) / l]);
        const t = at(i + 2), z = at(i - 2), tl = Math.hypot(t[0] - z[0], t[1] - z[1]) || 1, nx = -(t[1] - z[1]) / tl, ny = (t[0] - z[0]) / tl; let c = [0, 0, 0], n = 0;
        for (let r = 3; r <= 6; r++) { const X = Math.round(p[0] + nx * r), Y = Math.round(p[1] + ny * r); if (on(X, Y)) { for (let h = 0; h < 3; h++) c[h] += lab[(Y * S + X) * 3 + h]; n++; } } col.push(n ? c.map(v => v / n) : null); }
      const hi = Math.max(...pts.map(p => p[1])), lo = Math.min(...pts.map(p => p[1])); out.push({ pts, col, kind: hi > .13 && hi > -lo ? 1 : lo < -.13 ? -1 : 0 }); }
    return out;
  }
  function edgeCost(a, b) { if (!a.kind || a.kind !== -b.kind) return Infinity; const M = a.pts.length; let s = 0, c = 0, n = 0;
    for (let k = 0; k < M; k++) { const p = a.pts[k], q = b.pts[M - 1 - k]; s += Math.hypot(p[0] - 1 + q[0], p[1] + q[1]); const u = a.col[k], v = b.col[M - 1 - k]; if (u && v) { c += Math.min(45, Math.hypot((u[0] - v[0]) * .8, u[1] - v[1], u[2] - v[2])); n++; } }
    return s / M * 110 + c / (n || 1); }
  // most likely partners of piece i, best first. all: list of sides() results
  function partners(all, i) { const r = []; if (!all[i]) return r; all.forEach((o, j) => { if (j === i || !o) return; let b = Infinity, side = 0; all[i].forEach((p, s) => { for (const q of o) { const c = edgeCost(p, q); if (c < b) { b = c; side = s; } } }); if (b < Infinity) r.push({ j, side, cost: b }); }); return r.sort((a, b) => a.cost - b.cost); }
  // Notices a piece being lifted: its spot has turned into bare table and its number is nowhere else.
  function watcher() {
    let spots = new Map(), held = null, back = 0;
    return { get held() { return held; }, drop() { held = null; }, reset() { spots = new Map(); held = null; back = 0; },
      step(blobs, w, h, bare) { // blobs [{x,y,r,n}] in pixels, bare(x,y,r) = share of table there
        const seen = new Map(blobs.filter(b => b.n != null).map(b => [b.n, b])), pr = []; for (const [n, b] of seen) { const s = spots.get(n); if (s && s.gone === 0) pr.push([s, b]); }
        let T = null; // how the camera moved: shift, turn, zoom, from pieces that stayed put
        if (pr.length >= 3) { let use = pr; for (let it = 0; it < 3; it++) { let ax = 0, ay = 0, bx = 0, by = 0; for (const [s, b] of use) { ax += s.x; ay += s.y; bx += b.x; by += b.y; } const n = use.length; ax /= n; ay /= n; bx /= n; by /= n; let c = 0, d = 0, e = 1e-6; for (const [s, b] of use) { const px = s.x - ax, py = s.y - ay, qx = b.x - bx, qy = b.y - by; c += px * qx + py * qy; d += px * qy - py * qx; e += px * px + py * py; } c /= e; d /= e; T = (x, y) => [bx + c * (x - ax) - d * (y - ay), by + d * (x - ax) + c * (y - ay)];
            const er = pr.map(([s, b]) => { const [x, y] = T(s.x, s.y); return Math.hypot(x - b.x, y - b.y); }), m = [...er].sort((a, b) => a - b)[er.length >> 1]; use = pr.filter((_, i) => er[i] <= m * 2.5 + 1); if (use.length < 3) break; } }
        if (!T) { if (seen.size >= 3) { spots = new Map(); for (const [n, b] of seen) spots.set(n, { x: b.x, y: b.y, r: b.r, ok: 1, gone: 0 }); } return held; }
        let lifted = null;
        for (const [n, s] of spots) { [s.x, s.y] = T(s.x, s.y); const b = seen.get(n); if (b) { s.x = b.x; s.y = b.y; s.r = b.r; s.ok++; s.gone = 0; continue; }
          if (s.x < s.r || s.y < s.r || s.x > w - s.r || s.y > h - s.r) { spots.delete(n); continue; }
          if (s.ok >= 3 && bare(s.x, s.y, s.r) > .85) { if (++s.gone >= 3) { lifted = n; spots.delete(n); } } else s.gone = 0; }
        for (const [n, b] of seen) if (!spots.has(n)) spots.set(n, { x: b.x, y: b.y, r: b.r, ok: 1, gone: 0 });
        if (lifted != null) { held = lifted; back = 0; } else if (held != null) { back = seen.has(held) ? back + 1 : 0; if (back >= 3) held = null; }
        return held; } };
  }
  return { sides, partners, watcher, solve, NA, NR, NC, toLab, blur, learnTable, borderRects, segment, describe, compare, full, assign, identify, colourFix };
})();
if (typeof module !== 'undefined') module.exports = Core;
