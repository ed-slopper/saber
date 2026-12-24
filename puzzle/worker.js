importScripts('core.js');
let lib = [], taught = null, tracks = [], frame = 0, edges = null, auto = null, poor = 0; // auto: table colours locked in while live, so an arm at the edge is not learnt as table
const watch = Core.watcher();
const descOf = (px, S) => { const lab = Core.toLab(px, S * S); let n = 0, x = 0, y = 0; for (let j = 0; j < S * S; j++) if (px[j * 4 + 3] > 127) { n++; x += j % S; y += j / S | 0; } return Core.describe(lab, S, S, j => px[j * 4 + 3] > 127, { x: x / n, y: y / n, area: n }); };
onmessage = ({ data: m }) => {
  try {
    if (m.type === 'lib') { lib = m.items.map(e => ({ n: e.n, d: descOf(e.px, 128), px: e.px })); edges = null; watch.reset(); tracks = []; frame = 0; return; }
    if (m.type === 'drop') { watch.drop(); return; }
    if (m.type === 'mates') { edges ||= lib.map(e => Core.sides(e.px, 128)); const i = lib.findIndex(e => e.n === m.n); postMessage({ type: 'mates', n: m.n, list: i < 0 ? [] : Core.partners(edges, i).slice(0, 4).map(p => lib[p.j].n) }); return; }
    if (m.type === 'forget') { taught = auto = null; watch.reset(); tracks = []; frame = 0; return; }
    if (m.type === 'solve') { const r = Core.solve(Core.toLab(m.px, m.w * m.h), m.w, m.h, m.cols, m.rows, lib.map(e => e.d)); postMessage({ type: 'solved', id: m.id, cols: m.cols, rows: m.rows, places: lib.map((e, i) => r[i] && { n: e.n, ...r[i] }).filter(Boolean) }); return; }
    const { w, h } = m, lab = Core.toLab(m.px, w * h);
    if (m.tap) { const r = Math.min(w, h) * .035, t = Core.learnTable(lab, w, h, [[m.tap[0] * w - r, m.tap[1] * h - r, m.tap[0] * w + r, m.tap[1] * h + r]]); if (taught) for (let i = 0; i < t.length; i++) taught[i] |= t[i]; else taught = t; frame = 0; }
    const table = taught || (m.live && auto) || Core.learnTable(lab, w, h, Core.borderRects(w, h));
    const s = Core.segment(lab, w, h, table), B = s.blobs.slice(0, 220);
    const old = B.map(b => { let q = null, d = Math.sqrt(b.area) * .5; for (const t of tracks) { const e = Math.hypot(t.x - b.x, t.y - b.y); if (e < d) { d = e; q = t; } } return q; });
    let hit = old.map(t => t && t.hit);
    if (!m.live || frame++ % 6 === 0 || old.filter(t => !t).length > B.length * .15) {
      const now = Core.identify(B.map(b => Core.describe(lab, w, h, i => s.id[i] === b.tag, b)), lib);
      hit = now.length ? now : B.map(() => null);
    }
    if (m.live && !taught) { const k = hit.filter(Boolean).length; if (!auto) { if (k >= 5) auto = table; } else if (k < 3) { if (++poor > 12) { auto = null; poor = 0; } } else poor = 0; }
    tracks = B.map((b, i) => ({ x: b.x, y: b.y, hit: hit[i] }));
    let held = null;
    if (m.live) { const bare = (x, y, r) => { let n = 0, t = 0; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const X = Math.round(x + u * r / 3), Y = Math.round(y + v * r / 3); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; t++; if (!s.id[Y * w + X]) n++; } return t ? n / t : 0; };
      held = watch.step(B.map((b, i) => ({ x: b.x, y: b.y, r: Math.sqrt(b.area / Math.PI), n: hit[i] ? hit[i].n : null })), w, h, bare); }
    postMessage({ type: 'scan', id: m.id, held, w, h, blobs: B.map((b, i) => { const o = { x: b.x / w, y: b.y / h, r: Math.sqrt(b.area / Math.PI) / w, touching: b.touching, hit: hit[i] };
      if (!m.live) { const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, k = new Uint8Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) k[y * bw + x] = s.id[(y + b.y0) * w + x + b.x0] === b.tag ? 255 : 0; Object.assign(o, { box: [b.x0, b.y0, bw, bh], mask: k }); }
      return o; }) });
  } catch (e) { postMessage({ type: 'oops', id: m.id, text: String(e) }); }
};
