// The Range: a shooting range for practice, on Standoff's map. You stand where the main street ends, with a lever-action
// rifle, and shoot at steel, bottles and fruit for fun. index.html and standoff.js hand over to this file while RANGE is
// true (GUN is true as well: same street, same people, same way of reading the phone). One player, no rounds, no score to beat.
//
// The phone is held sideways in both hands, its top end towards the screen, and sighted along its upper edge.
// Tap to shoot; tip it upright to work the lever. Lined up once, on the red spot in the middle of the picture.
const RG = (() => {
const Z0 = -19, MID = {x:0, y:1.52, z:Z0 - 18};          // where you stand; the red spot, always the exact middle of the picture
const TILT = 0.70, BACK = 0.45, LEVER = 0.46;            // tipped this far up (radians) works the lever; back below this arms it again; how long the lever takes
const SIGHT = .102, EYE = .20;                           // how high the sights stand over the shooting hand; how far that hand is from your eye when you aim
const FORGIVE = 0.0055;                                  // a near miss this small (about a third of a degree) still counts
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = x => { x = clamp(x, 0, 1); return x*x*(3 - 2*x); };
const rnd = s => { let a = s*7919 + 13; return () => { a = (a*16807 + 7) % 2147483647; return a/2147483647; }; };
const Q = {hits:0, shots:0, load:1, lever:0, emptyT:0, taught:0, spent:0};
let set = null, T = [], later = [];

// ---- the ground: flat by the firing line, then up a hillside ---------------------------------------------------
const hill = (x, z) => { const d = Z0 - z; if (d < 24) return 0; const t = sm((d - 24)/64)*(1 - sm((Math.abs(x) - 36)/26))*(1 - sm((d - 94)/34)); return t*(10.5 + Math.sin(x*.16 + 1)*.7 + Math.sin(x*.07 - z*.09)*.8) + t*(1 - t)*Math.sin(x*.31 + z*.23)*.9; };

// ---- trees -------------------------------------------------------------------------------------------------------
function treeGeo(kind, seed, lite){
  const r = rnd(seed), P = [], N = [], I = [], LP = [], LN = [], t = v3(), a = v3(), b = v3(), j = k => (r() - .5)*k;
  const tube = (pts, r0, r1, n) => { const base = P.length/3; pts.forEach((p, i) => { t.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize(); a.set(1, 0, .01).cross(t).normalize(); b.copy(t).cross(a); const R = r0 + (r1 - r0)*i/(pts.length - 1); for (let k = 0; k < n; k++){ const c = Math.cos(k/n*6.2832), s = Math.sin(k/n*6.2832), x = a.x*c + b.x*s, y = a.y*c + b.y*s, z = a.z*c + b.z*s; P.push(p.x + x*R, p.y + y*R, p.z + z*R); N.push(x, y, z); } if (i) for (let k = 0; k < n; k++){ const q = base + (i - 1)*n, k2 = (k + 1)%n; I.push(q + k, q + k2, q + n + k, q + k2, q + n + k2, q + n + k); } }); };
  const leaf = (c, w, l, dir, nrm) => { a.set(j(1), j(1), j(1)).cross(dir).normalize().multiplyScalar(w/2); const e = c.clone().addScaledVector(dir, l), m = c.clone().addScaledVector(dir, l*.45), A = m.clone().add(a), B = m.clone().sub(a); for (const q of [c, A, e, c, e, B]){ LP.push(q.x, q.y, q.z); LN.push(nrm.x, nrm.y, nrm.z); } };
  if (kind === 'pine'){
    const H = 8.5 + r()*2.5, bend = j(.5); tube([0, .25, .5, .75, 1].map(u => v3(bend*u*u, H*u - .3, 0)), .19, .02, 8);
    for (let y = 1.5 + r(); y < H - .3; y += .34 + r()*.20){ const u = y/H, n = 4 + (r()*3|0), a0 = r()*6.28; for (let k = 0; k < n; k++){ const an = a0 + k/n*6.28 + j(.7), L = (.35 + (1 - u)*2.3)*(.7 + r()*.5), dir = v3(Math.cos(an), .10 - (1 - u)*.30, Math.sin(an)), p0 = v3(bend*u*u, y, 0), end = p0.clone().addScaledVector(dir, L); tube([p0, end], .025*(1.3 - u), .006, 4);
      const m = Math.round((lite ? 5 : 9)*L) + 3; for (let i = 0; i < m; i++){ const c = p0.clone().lerp(end, .18 + .84*(i + r())/m), d = v3(dir.x*.6 + j(1.2), j(.5) + .05, dir.z*.6 + j(1.2)).normalize(); leaf(c, .17 + r()*.14, .30 + r()*.28, d, v3(dir.x*.7, .75, dir.z*.7).normalize()); } } }
  } else {
    const tips = [], grow = (p, dir, L, rad, depth) => { const pts = [p.clone()], d = dir.clone(); for (let i = 0; i < 4; i++){ d.add(v3(j(.34), j(.18) + .07, j(.34))).normalize(); pts.push(pts[pts.length - 1].clone().addScaledVector(d, L/4)); } tube(pts, rad, rad*.62, depth ? 5 : 9); if (depth > 1) tips.push(pts[2], pts[3]); if (depth === 3){ tips.push(pts[4]); return; }
      const n = depth ? 3 : 4; for (let k = 0; k < n; k++){ const an = k/n*6.28 + j(1.2), w = depth ? .75 : .62; grow(pts[k && depth ? 3 : 4], d.clone().add(v3(Math.cos(an)*w, .12, Math.sin(an)*w)).normalize(), L*(depth ? .70 : .86), rad*.58, depth + 1); } };
    grow(v3(0, -.2, 0), v3(j(.2), 1, j(.2)).normalize(), 2.5 + r()*.8, .20 + r()*.08, 0); const mid = tips.reduce((m, p) => m.add(p), v3()).multiplyScalar(1/tips.length), per = Math.max(3, Math.round((lite ? 900 : 3300)/tips.length));
    for (const p of tips) for (let i = 0; i < per; i++){ const c = p.clone().add(v3(j(1.15), j(.95), j(1.15))), nn = c.clone().sub(mid).normalize(); nn.y += .35; leaf(c, (lite ? 1.4 : 1)*(.075 + r()*.06), (lite ? 1.4 : 1)*(.10 + r()*.07), v3(j(1), j(1) - .3, j(1)).normalize(), nn.normalize()); }
  }
  const g = (p, n, i) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); if (i) q.setIndex(i); return q; };
  return {wood:g(P, N, I), leaf:g(LP, LN)};
}

// ---- outlines cut from steel plate (metres, standing on y = 0) ----------------------------------------------------
const mirror = h => h.concat(h.slice().reverse().map(([x, y]) => [-x, y]));
const MAN = mirror([[.17, 0], [.18, .45], [.16, .86], [.25, .80], [.29, .96], [.31, 1.25], [.27, 1.45], [.12, 1.53], [.08, 1.56], [.105, 1.67], [.29, 1.69], [.30, 1.725], [.135, 1.75], [.115, 1.88], [.045, 1.91]]);
const BUFFALO = [[-1.02, .50], [-1.16, .60], [-1.12, .98], [-.96, 1.15], [-.55, 1.22], [-.12, 1.38], [.28, 1.63], [.60, 1.60], [.84, 1.32], [1.0, 1.23], [.99, 1.34], [1.10, 1.28], [1.13, 1.06], [1.24, .72], [1.12, .50], [.98, .44], [.94, .24], [.80, .40], [.68, .42], [.64, 0], [.50, 0], [.47, .42], [.10, .46], [-.35, .52], [-.68, .50], [-.72, 0], [-.87, 0], [-.92, .46]];
const polySD = pts => (x, y) => { let d = 1e9, s = 1; for (let i = 0, k = pts.length - 1; i < pts.length; k = i++){ const [ax, ay] = pts[i], [bx, by] = pts[k], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx*ex + wy*ey)/(ex*ex + ey*ey), 0, 1); d = Math.min(d, Math.hypot(wx - ex*t, wy - ey*t)); if ((ay > y) !== (by > y) && x < (bx - ax)*(y - ay)/(by - ay) + ax) s = -s; } return s*d; };
const disc = r => (x, y) => Math.hypot(x, y) - r, oval = (a, b) => (x, y) => (Math.hypot(x/a, y/b) - 1)*Math.min(a, b);

// ---- building it (once, the first time the range is opened) --------------------------------------------------------
function build(root, W, K){
  const {filmMat, lite, M4} = K, {B, C, barrel, mats, flush, groundMat} = W.kit, G = set = new THREE.Group(); root.add(G); G.userData.kit = K;
  const M = (o, s) => filmMat(o, s), add = (geo, mat, to, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  // the hillside behind the targets
  { const nx = lite ? 60 : 110, nz = lite ? 50 : 90, g = new THREE.PlaneGeometry(132, 132, nx, nz); g.rotateX(-Math.PI/2); g.translate(0, 0, Z0 - 68); const p = g.attributes.position; for (let i = 0; i < p.count; i++){ const h = hill(p.getX(i), p.getZ(i)); p.setY(i, Math.max(h, .012)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, groundMat(true)); m.receiveShadow = true; G.add(m); }
  // brush on the hillside, trees down both sides
  { const R = rnd(77), kinds = [['cotton', 5], ['cotton', 23], ['pine', 11], ['pine', 31], ['cotton', 47]], bark = [M({color:0x4d3f31, roughness:.95}, '{ float n = n3(vec3(vWPos.x*16., vWPos.y*3., vWPos.z*16.)); diffuseColor.rgb *= .45 + .8*n; fBump = n*.02; }'), M({color:0x5a3b28, roughness:.95}, '{ float n = n3(vec3(vWPos.x*18., vWPos.y*4., vWPos.z*18.)); diffuseColor.rgb *= .45 + .8*n; fBump = n*.02; }')];
    const leaves = [M({color:0xffffff, roughness:.75, side:THREE.DoubleSide}, '{ float a = n3(vWPos*.22 + 3.), b = n3(vWPos*2.1); diffuseColor.rgb = mix(vec3(.46, .235, .030), vec3(.23, .22, .045), smoothstep(.35, .75, a)); diffuseColor.rgb *= .60 + .75*b; }'), M({color:0xffffff, roughness:.85, side:THREE.DoubleSide}, '{ float b = n3(vWPos*2.4); diffuseColor.rgb = mix(vec3(.075, .115, .045), vec3(.15, .175, .065), n3(vWPos*.3))*(.55 + .85*b); }')];
    const spots = kinds.map(() => []), all = []; let guard = 0;
    while (all.length < (lite ? 34 : 74) && guard++ < 4000){ const d = 9 + Math.pow(R(), .8)*92, side = R() < .5 ? -1 : 1, edge = 9.6 + d*.13, x = side*(edge + Math.pow(R(), 1.6)*30), z = Z0 - d; if (d < 14 && Math.abs(x) < 14) continue; if (Math.hypot(x - 14.5, z + 29) < 4.5 || all.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.4)) continue; all.push([x, z]); const k = R()*kinds.length|0, s = .78 + R()*.5; spots[k].push(new THREE.Matrix4().compose(v3(x, hill(x, z) - .05, z), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), R()*6.28), v3(s, s*(.9 + R()*.25), s))); }
    kinds.forEach(([k, seed], i) => { if (!spots[i].length) return; const g = treeGeo(k, seed, lite), p = k === 'pine' ? 1 : 0; for (const [geo, mat] of [[g.wood, bark[p]], [g.leaf, leaves[p]]]){ const m = new THREE.InstancedMesh(geo, mat, spots[i].length); spots[i].forEach((q, n) => m.setMatrixAt(n, q)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); } });
  }
  { const R = rnd(41), L = [], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, .25, .7, 1, .1, 0, -1, 0, 0, 1, .1, 0, 0, .2, -.7], 3)); g.computeVertexNormals(); const n = lite ? 1800 : 6500, col = new THREE.Color();
    const lm = M({color:0xffffff, roughness:.85, side:THREE.DoubleSide}, ''), im = new THREE.InstancedMesh(g, lm, n), tint = [0x7a4a10, 0x5a2c0c, 0x8a6a1a, 0x40240e, 0x9a5a10]; for (let i = 0; i < n; i++){ const d = 1 + Math.pow(R(), 1.25)*62, w = 6 + d*.22, x = (R() < .74 ? (R() < .5 ? -1 : 1)*(2.2 + Math.pow(R(), .7)*w*1.5) : (R() - .5)*w), z = Z0 - d, s = .020 + R()*.026; im.setMatrixAt(i, M4([x, hill(x, z) + .020, z], [(R() - .5)*.7, R()*6.28, (R() - .5)*.7], [s, s, s])); im.setColorAt(i, col.set(tint[R()*5|0]).convertSRGBToLinear().multiplyScalar(.8 + R()*.9)); } im.receiveShadow = true; im.frustumCulled = false; G.add(im);
    const gp = [], gn = [], q = rnd(9); for (let i = 0; i < 26; i++){ const a = q()*6.28, l = .16 + q()*.26, ln = .05 + q()*.16, wx = -Math.sin(a)*.006, wz = Math.cos(a)*.006, ox = (q() - .5)*.16, oz = (q() - .5)*.16; gp.push(ox - wx, 0, oz - wz, ox + wx, 0, oz + wz, ox + Math.cos(a)*ln, l, oz + Math.sin(a)*ln); for (let k = 0; k < 3; k++) gn.push(0, 1, .2); } const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(gn, 3)); const m = lite ? 260 : 900, gi = new THREE.InstancedMesh(gg, M({color:0x6e5a26, roughness:.95, side:THREE.DoubleSide}, '{ diffuseColor.rgb *= .55 + .9*n3(vWPos*.7); }'), m); for (let i = 0; i < m; i++){ const d = 5 + R()*78, x = (R() < .8 ? (R() < .5 ? -1 : 1)*(3.6 + d*.05 + R()*26) : (R() - .5)*12), z = Z0 - d, s = .7 + R()*1.0; gi.setMatrixAt(i, M4([x, hill(x, z) - .01, z], [0, R()*6.28, 0], [s, Math.abs(x) < 6 ? s*.45 : s, s])); } gi.receiveShadow = true; gi.frustumCulled = false; G.add(gi); }
  // steel, paint
  const wear = 'float n = n3(vWPos*vec3(9., 9., 3.)), f = n3(vWPos*70.);', steel = M({color:0x3a3633, roughness:.5, metalness:.75}, `{ ${wear} diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .075, .03), smoothstep(.45, .8, n)*.7); fRough = .42 + .35*n; }`);
  const paint = (r, g, b) => M({color:0xffffff, roughness:.6}, `{ ${wear} diffuseColor.rgb = vec3(${r}, ${g}, ${b})*(.82 + .25*n); float chip = smoothstep(.86, .90, f*.6 + n*.45); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .075, .065), chip); fRough = .55 + .2*n; }`);
  const white = paint('.78', '.75', '.68'), red = paint('.42', '.020', '.012'), black = paint('.022', '.020', '.021'), lead = new THREE.MeshStandardMaterial({color:0x8d8f93, roughness:.35, metalness:.8, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3}), leadG = new THREE.CircleGeometry(.022, 9);
  const plate = (r, th = .016) => new THREE.CylinderGeometry(r, r, th, 40).rotateX(Math.PI/2), cut = pts => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, {depth:.014, bevelEnabled:false}).translate(0, 0, -.007); };
  const mk = o => { o.a = o.va = 0; o.sd = o.sd || disc(o.r); o.marks = []; o.mark = (dx, dy) => { let m = o.marks.length < 14 ? new THREE.Mesh(leadG, lead) : o.marks.shift(); m.position.set(o.cx + dx, o.cy + dy, .011); const s = .8 + Math.random()*.7; m.scale.set(s, s, 1); m.rotation.z = Math.random()*6; if (o.kind === 'flip' && o.side < 0) m.position.z = -.011; o.piv.add(m); o.marks.push(m); }; T.push(o); return o; };
  // a gong on chains, in a timber frame
  const gong = (x, d, y, r, mat, tone, spot) => { const z = Z0 - d, h = hill(x, z), top = y + r + .34, w = r + .30, piv = new THREE.Group(); piv.position.set(x, top, z); G.add(piv); const L = top - y;
    for (const s of [-1, 1]){ B('trim', x + s*w, (top + h)/2 - .05, z, .12, top - h + .3, .12, [0, 0, 0]); const ch = add(new THREE.CylinderGeometry(.009, .009, L - r*.62, 6), steel, piv, s*r*.62, -(L - r*.62)/2, 0); ch.castShadow = false; } B('trim', x, top + .05, z, w*2 + .42, .13, .15);
    add(plate(r), mat, piv, 0, -L, 0); if (spot) add(plate(r*spot, .022), red, piv, 0, -L, 0); return mk({kind:'hang', x, y, z, r, piv, cx:0, cy:-L, w:Math.sqrt(9.8/L), tone, push:1.5*Math.min(1, .35/r)}); };
  gong(MID.x, 18, MID.y, .46, white, 620, .36);                                                    // the one you line up on
  gong(-4.6, 38, hill(-4.6, Z0 - 38) + 1.35, .42, red, 760); gong(3.1, 47, hill(3.1, Z0 - 47) + 1.4, .46, black, 700, .4); gong(-10.5, 56, hill(-10.5, Z0 - 56) + 1.4, .50, red, 660); gong(-1.4, 72, hill(-1.4, Z0 - 72) + 1.5, .62, red, 540);
  // plates in a row: they fall flat, and stand up again once they're all down
  { const z = Z0 - 14, x0 = 2.25; B('trim', x0 + 1.5, 1.12, z, 3.6, .12, .14); for (const k of [0, 1.5, 3]) B('trim', x0 + k, .56, z + .02, .13, 1.12, .13); for (let i = 0; i < 6; i++){ const x = x0 + i*.6, r = .15, piv = new THREE.Group(); piv.position.set(x, 1.19, z); G.add(piv); add(new THREE.BoxGeometry(.05, .10, .012), steel, piv, 0, .04, 0); add(plate(r), i%2 ? red : black, piv, 0, .09 + r, 0); mk({kind:'plate', grp:'rack', x, y:1.28 + r, z, r, piv, cx:0, cy:.09 + r, tone:1150 + i*90, down:false}); } }
  // a post with paddles that swing from one side to the other
  { const x = -3.7, z = Z0 - 14; add(new THREE.CylinderGeometry(.035, .035, 2.4, 12), steel, G, x, 1.1, z); for (let i = 0; i < 5; i++){ const y = .72 + i*.33, r = .125, s = i%2 ? -1 : 1, piv = new THREE.Group(); piv.position.set(x, y, z); G.add(piv); add(new THREE.BoxGeometry(.16, .035, .012), steel, piv, .10, 0, 0); add(plate(r), i%2 ? black : red, piv, .15 + r, 0, 0); mk({kind:'flip', px:x, x:x + s*(.15 + r), y, z, r, piv, cx:.15 + r, cy:0, tone:1420 - i*70, side:s, want:s > 0 ? 0 : Math.PI, a0:1}); T[T.length - 1].a = T[T.length - 1].want; piv.rotation.y = T[T.length - 1].a; } }
  // men in hats, and a buffalo up on the hill
  { const mg = cut(MAN), sd = polySD(MAN); for (const [x, d, m, m2] of [[-7.4, 21, black, white], [7.9, 23, black, white], [-4.9, 28, red, white], [5.2, 31, black, red]]){ const z = Z0 - d, h = hill(x, z) + .16, piv = new THREE.Group(); piv.position.set(x, h, z); G.add(piv); add(mg, m, piv); add(plate(.10, .02), m2, piv, 0, 1.24, 0); B('trim', x, h - .10, z, .8, .16, .34); mk({kind:'rock', x, y:h, z, r:.9, sd, piv, cx:0, cy:0, w:9, tone:880 - d*6, push:-1.1}); }
    const x = 7.2, z = Z0 - 60, h = hill(x, z) + .35, piv = new THREE.Group(); piv.position.set(x, h, z); piv.scale.setScalar(1.25); G.add(piv); add(cut(BUFFALO), black, piv); for (const k of [-.72, .72]) B('trim', x + k, h - .25, z, .16, .9, .16); mk({kind:'rock', x, y:h, z, r:1.5, sd:(a, b) => polySD(BUFFALO)(a/1.25, b/1.25)*1.25, piv, cx:0, cy:0, w:7, tone:430, push:-.5, ms:1/1.25}); }
  // bottles on a plank, fruit on a rail, melons on a bench: all of it breaks, and fresh ones are put out when a row is gone
  const glassM = c => filmMat({color:c, roughness:.09, metalness:0, transparent:true, opacity:.90}, '{ float n = n3(vRest*60.); fRough = .06 + .06*n; diffuseColor.rgb *= .7 + .7*smoothstep(.02, .20, vRest.y); }'), amber = glassM(0x1f0901), green = glassM(0x061604), clear = glassM(0x2c3d34), label = M({color:0x86693c, roughness:.9}, '{ float y = vRest.y; diffuseColor.rgb *= .75 + .4*n3(vRest*90.); float l = step(.5, fract(y*62.))*smoothstep(.45, .55, n3(vec3(atan(vRest.x, vRest.z)*9., floor(y*62.), 1.))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .035, .02), l*.85); }');
  for (const m of [amber, green, clear]) m.envMapIntensity = 1.3;
  const bottleG = new THREE.LatheGeometry([[0, 0], [.030, 0], [.034, .006], [.034, .135], [.031, .155], [.017, .185], [.0135, .205], [.0135, .238], [.0165, .240], [.0165, .252], [.012, .254], [0, .254]].map(p => new THREE.Vector2(...p)), 26), labelG = new THREE.CylinderGeometry(.0346, .0346, .062, 26, 1, true).translate(0, .078, 0);
  const soft = o => { o.kind = 'soft'; o.piv.traverse(q => { q.castShadow = q.receiveShadow = true; }); mk(o); o.gone = false; o.born = 1; };
  { const z = Z0 - 7; B('trim', -2.15, .83, z, 2.7, .05, .26); barrel(-3.05, z, .94); barrel(-1.25, z, .94); for (let i = 0; i < 8; i++){ const x = -3.32 + i*.335, piv = new THREE.Group(), s = 1.12; piv.position.set(x, .855, z + (i%3 - 1)*.025); piv.scale.setScalar(s); G.add(piv); const k = [0, 1, 0, 2, 0, 0, 1, 0][i]; add(bottleG, [amber, green, clear][k], piv); add(labelG, label, piv); soft({grp:'bottles', what:'glass', col:[0x7a3208, 0x2c5a1e, 0x9ab8a6][k], x, y:.855 + .127*s, z, r:.14, sd:(a, b) => b > .06 ? Math.max(Math.abs(a) - .020, b - .145) : Math.max(Math.abs(a) - .040, Math.abs(b) - .145), piv, cx:0, cy:.12}); } }
  const appleG = new THREE.LatheGeometry([[0, .008], [.012, .002], [.026, .004], [.043, .024], [.050, .048], [.047, .070], [.034, .086], [.018, .088], [.006, .080], [0, .076]].map(p => new THREE.Vector2(...p)), 24), appleM = M({color:0xffffff, roughness:.3}, '{ float a = atan(vRest.x, vRest.z), n = n3(vec3(a*3., vRest.y*12., 2.)), s = n3(vec3(a*22., vRest.y*8., 5.)); diffuseColor.rgb = mix(vec3(.30, .010, .008), vec3(.36, .17, .02), smoothstep(.55, .9, n)*.8); diffuseColor.rgb *= .75 + .45*s; fRough = .24 + .12*n; }'), stemG = new THREE.CylinderGeometry(.002, .003, .028, 5).translate(.003, .090, 0);
  const orangeG = new THREE.SphereGeometry(.052, 24, 18).translate(0, .050, 0), orangeM = M({color:0x8a2e02, roughness:.45}, '{ float n = n3(vRest*260.); fBump = -n*.0009; diffuseColor.rgb *= .85 + .3*n3(vRest*30.); }'), pearG = new THREE.LatheGeometry([[0, 0], [.018, .001], [.040, .020], [.049, .046], [.042, .074], [.028, .098], [.021, .116], [.012, .126], [0, .128]].map(p => new THREE.Vector2(...p)), 22), pearM = M({color:0x5a5c10, roughness:.45}, '{ float n = n3(vRest*22.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.45, .20, .04), smoothstep(.45, .8, n)*.6); }');
  { const z = Z0 - 6.6, y = .88; B('trim', 2.35, y - .06, z, 2.7, .11, .17); for (const k of [-1.2, 0, 1.2]) C('trim', 2.35 + k, (y - .08)/2, z, .075, y - .06); B('trim', 2.35, .42, z, 2.7, .10, .06); for (let i = 0; i < 7; i++){ const x = 1.22 + i*.375, piv = new THREE.Group(), k = [0, 1, 0, 2, 0, 1, 0][i], s = 1.15; piv.position.set(x, y - .006, z); piv.scale.setScalar(s); piv.rotation.y = i*1.7; G.add(piv); add([appleG, orangeG, pearG][k], [appleM, orangeM, pearM][k], piv); add(stemG, mats.trim, piv).position.y = k === 1 ? -.012 : k === 2 ? .035 : 0; soft({grp:'fruit', what:'fruit', col:[0xe8d9a0, 0xf07a10, 0xe6dfa0][k], skin:[0x9c1408, 0xc05006, 0x8a8a1c][k], x, y:y + .055, z, r:.06, sd:k === 2 ? oval(.056, .076) : disc(.058), piv, cx:0, cy:.05}); } }
  const melonG = new THREE.SphereGeometry(.155, 36, 26).scale(1.32, 1, 1), melonM = M({color:0xffffff, roughness:.35}, '{ float a = atan(vRest.y, vRest.z), x = vRest.x, w = n3(vec3(x*26., a*3.2, 1.))*1.6 + n3(vec3(x*70., a*8., 3.))*.7, s = smoothstep(-.1, .45, sin(a*8. + w)); diffuseColor.rgb = mix(vec3(.010, .042, .008), vec3(.10, .19, .045), s)*(.8 + .4*n3(vRest*40.)); fRough = .30 + .15*s; }');
  const gourdG = new THREE.SphereGeometry(.17, 48, 24), gourdM = M({color:0x7c2703, roughness:.5}, '{ float a = atan(vRest.x, vRest.z); diffuseColor.rgb *= (.55 + .5*smoothstep(-1., .4, cos(a*10.)))*(.85 + .3*n3(vRest*30.)); }'); { const p = gourdG.attributes.position; for (let i = 0; i < p.count; i++){ const x = p.getX(i), z = p.getZ(i), k = .93 + .07*Math.sqrt(.5 + .5*Math.cos(Math.atan2(x, z)*10)); p.setXYZ(i, x*k, p.getY(i)*.78, z*k); } gourdG.computeVertexNormals(); }
  { const z = Z0 - 11, y = .52; B('trim', 0, y - .04, z, 3.3, .08, .42); for (const k of [-1.35, 1.35]) for (const e of [-.13, .13]) B('trim', k, (y - .08)/2, z + e, .10, y - .06, .10); for (let i = 0; i < 5; i++){ const x = -1.3 + i*.65, pk = i === 1 || i === 3, piv = new THREE.Group(); piv.position.set(x, y + (pk ? .13 : .152), z); piv.rotation.y = pk ? i : (i - 2)*.22; G.add(piv); add(pk ? gourdG : melonG, pk ? gourdM : melonM, piv); if (pk) add(new THREE.CylinderGeometry(.012, .020, .07, 7).translate(0, .15, 0), mats.trim, piv); soft({grp:'melons', what:'melon', col:pk ? 0xe08a28 : 0xd42a2a, skin:pk ? 0xa8400a : 0x1c4a12, x, y:piv.position.y, z, r:.2, sd:pk ? oval(.17, .14) : oval(.20, .155), piv, cx:0, cy:0}); } }
  // a rail at the firing line, with the box of cartridges on a barrel beside you
  B('trim', 0, .80, Z0 - 1.55, 5.4, .10, .14); for (const k of [-2.6, 0, 2.6]) C('trim', k, .40, Z0 - 1.55, .07, .82); barrel(2.15, Z0 - .9, 1); barrel(-5.6, Z0 - 8.4, 1); barrel(6.1, Z0 - 9.6, 1); flush(G);
  debris(G, M); G.visible = false;
}

// ---- broken pieces and empty cartridges -----------------------------------------------------------------------------
const D = {glass:null, bits:null, shell:null}, live = {glass:[], bits:[], shell:[]}, cap = {glass:170, bits:190, shell:14}, turn = {glass:0, bits:0, shell:0};
function debris(G, M){
  const lump = new THREE.IcosahedronGeometry(1, 0), shard = new THREE.BufferGeometry(); shard.setAttribute('position', new THREE.Float32BufferAttribute([-1, -.6, 0, 1, -.35, .12, .1, 1, -.05, -1, -.6, -.1, .1, 1, -.15, 1, -.35, .02], 3)); shard.computeVertexNormals();
  const shellG = new THREE.LatheGeometry([[0, 0], [.0068, 0], [.0068, .002], [.0058, .003], [.0058, .030], [.0046, .034], [.0040, .034], [.0040, .006], [0, .006]].map(p => new THREE.Vector2(...p)), 16);
  const make = (n, geo, mat) => { const m = D[n] = new THREE.InstancedMesh(geo, mat, cap[n]); m.setColorAt(0, new THREE.Color(1, 1, 1)); for (let i = 0; i < cap[n]; i++){ m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); m.setColorAt(i, new THREE.Color(1, 1, 1)); live[n].push({on:false}); } m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; G.add(m); };
  const gm = M({color:0xffffff, roughness:.08, side:THREE.DoubleSide}, ''); gm.envMapIntensity = 1.6; make('glass', shard, gm); make('bits', lump, M({color:0xffffff, roughness:.45}, '')); const bm = M({color:0xb98a3a, roughness:.22, metalness:1}, ''); bm.envMapIntensity = 1.3; make('shell', shellG, bm);
}
function toss(n, p, v, s, col, life){
  const i = turn[n] = (turn[n] + 1)%cap[n], q = live[n][i], k = () => (Math.random() - .5)*2;
  Object.assign(q, {on:true, t:0, life, p:p.clone(), v, s, ax:v3(k(), k(), k()).normalize(), sp:6 + Math.random()*22, q:new THREE.Quaternion().setFromAxisAngle(v3(k(), k(), k()).normalize(), Math.random()*6), still:false});
  D[n].setColorAt(i, new THREE.Color(col).convertSRGBToLinear()); D[n].instanceColor.needsUpdate = true;
}
const m4 = new THREE.Matrix4(), dq = new THREE.Quaternion(), sc = v3();
function moveBits(dt){
  for (const n in live){ let any = false; live[n].forEach((q, i) => { if (!q.on) return; any = true; q.t += dt; if (q.t > q.life){ q.on = false; D[n].setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }
      if (!q.still){ q.v.y -= 9.8*dt; q.p.addScaledVector(q.v, dt); q.q.premultiply(dq.setFromAxisAngle(q.ax, q.sp*dt)); const g = hill(q.p.x, q.p.z) + Math.min(.02, q.s.y*.4) + .004; if (q.p.y < g){ q.p.y = g; if (n === 'shell' && q.v.y < -1) sfxCase(); q.v.y *= n === 'bits' ? -.18 : -.32; q.v.x *= .5; q.v.z *= .5; q.sp *= .45; if (Math.abs(q.v.y) < .35 && Math.hypot(q.v.x, q.v.z) < .25) q.still = true; } }
      sc.copy(q.s).multiplyScalar(Math.min(1, (q.life - q.t)*2.5)); D[n].setMatrixAt(i, m4.compose(q.p, q.q, sc)); }); if (any) D[n].instanceMatrix.needsUpdate = true; }
}
function smash(o, p, d){
  const k = () => Math.random() - .5, out = (a, b) => v3(k()*a + d.x*b, k()*a + .8 + Math.random()*1.6, k()*a + d.z*b), c = v3(o.x, o.y, o.z), hx = o.what === 'melon' ? .17 : .035, hy = o.what === 'glass' ? .12 : o.what === 'melon' ? .13 : .035;
  const at = () => c.clone().add(v3(k()*2*hx, k()*2*hy, k()*2*Math.min(hx, .13)));
  if (o.what === 'glass') for (let i = 0; i < 26; i++){ const s = .006 + Math.random()*.020; toss('glass', at(), out(4.2, 1.4), v3(s, s*(.7 + Math.random()), s), o.col, 5 + Math.random()*4); }
  else { const big = o.what === 'melon', n = big ? 46 : 15; for (let i = 0; i < n; i++){ const s = (big ? .010 + Math.pow(Math.random(), 2)*.045 : .005 + Math.random()*.014), skin = Math.random() < .3; toss('bits', at(), out(big ? 5 : 3.6, big ? 1.8 : 1.2), v3(s, s*(skin ? .35 : .8), s*(.7 + Math.random()*.6)), skin ? o.skin : o.col, 5 + Math.random()*4); } }
}

// ---- sounds: a bell of a ping off steel, glass, fruit, the lever ----------------------------------------------------
const audio = () => SFX.ctx && SFX.ctx.state === 'running' ? SFX.ctx : null;
function ping(f0, amp){      // struck steel: overtones that don't line up, the high ones dying first
  const C = audio(); if (!C) return; const t = C.currentTime + .004, out = C.createGain(); out.gain.value = amp; out.connect(SFX.out);
  for (const [k, a, d] of [[1, .50, 1.9], [1.006, .30, 1.6], [1.58, .30, 1.15], [2.41, .34, .85], [3.36, .20, .55], [4.62, .14, .34], [6.1, .09, .18]]){ const f = f0*k*(1 + (Math.random() - .5)*.006); if (f > 14000) continue; const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(f*1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); sfxEnv(g, t, .0015, a*.6, d*Math.pow(700/f0, .35)); o.connect(g).connect(out); o.start(t); o.stop(t + d*1.6 + .2); }
  SO.burst('highpass', 5200, 3000, .45*amp, .025); SO.burst('bandpass', f0*3, f0*2, .4*amp, .05);
}
function sfxGlass(a){ SO.burst('highpass', 6500, 3200, .85*a, .16); SO.burst('highpass', 9000, 5000, .35*a, .42, .03); for (let i = 0; i < 9; i++) SO.tone(2600 + Math.random()*5200, 2400 + Math.random()*4200, .085*a, .06 + Math.random()*.22, 'sine', Math.random()*.26); }
function sfxSplat(a, big){ SO.burst('lowpass', big ? 1500 : 2600, big ? 220 : 500, 1.0*a, big ? .22 : .10); SO.burst('bandpass', 900, 300, .5*a, big ? .34 : .12, .03); SO.tone(big ? 170 : 320, big ? 55 : 120, .7*a, big ? .16 : .07); if (big) for (let i = 0; i < 5; i++) SO.burst('lowpass', 1300, 400, .16*a, .05, .12 + Math.random()*.4); }
function sfxLever(){ SO.burst('bandpass', 2300, 1500, .55, .05); SO.burst('highpass', 4200, 2600, .3, .03, .015); SO.tone(420, 210, .16, .05); SO.burst('bandpass', 1500, 2600, .16, .13, .07); SO.burst('bandpass', 1900, 1100, .75, .06, .25); SO.burst('highpass', 3600, 2200, .42, .035, .265); SO.tone(300, 130, .28, .07, 'sine', .25); }
let caseT = 0; function sfxCase(){ const t = performance.now(); if (t - caseT < 70) return; caseT = t; SO.tone(5200 + Math.random()*900, 5000, .05, .16); SO.tone(7600, 7400, .025, .1); }
function sfxRifle(){ SO.sfxShot(.95); SO.burst('bandpass', 2600, 700, .7, .09); SO.burst('lowpass', 700, 120, .30, 1.9, .16); }

// ---- the rifle: an 1860s lever gun. Barrel along +z, top along +y, the shooting hand at 0. Metres. ------------------
let gun = null;
function rifle(){
  if (gun) return gun; const m = {...SO.parts()}, g = gun = new THREE.Group(), H = Math.PI/2, V2 = p => new THREE.Vector2(...p), wood = FILM.filmMat({color:0x260b04, roughness:.38}, '{ float g = n3(vec3(vRest.x*120., vRest.y*95. + n3(vRest*9.)*5., vRest.z*7.)), f = n3(vec3(vRest.x*400., vRest.y*420., vRest.z*30.)); diffuseColor.rgb *= .50 + .75*g + .15*f; fRough = .28 + .18*g; }'); wood.envMapIntensity = .8; m.brass = FILM.filmMat({color:0x6e4a16, roughness:.30, metalness:1}, '{ float n = n3(vRest*42.), f = n3(vRest*vec3(300., 60., 60.)), k = n3(vRest*11. + 4.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .075, .025), smoothstep(.40, .80, k)*.6); fRough = .24 + .22*n + .06*f; }'); m.brass.envMapIntensity = 1.1;
  const put = (geo, mat, to = g) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const cut = (pts, w, bv, o = {}) => { const v = pts.map(V2), s = new THREE.Shape(o.curved ? new THREE.SplineCurve(v).getPoints(56) : v); if (o.hole) s.holes.push(new THREE.Path(new THREE.SplineCurve(o.hole.concat([o.hole[0]]).map(V2)).getPoints(44))); const bt = o.round || bv, q = new THREE.ExtrudeGeometry(s, {depth:Math.max(.0004, w - 2*bt), bevelEnabled:true, bevelThickness:bt, bevelSize:bv, bevelOffset:-bv, bevelSegments:o.round ? 7 : 2, curveSegments:12}); q.translate(0, 0, -Math.max(.0004, w - 2*bt)/2); q.rotateY(-H); return q; };      // outlines are [along the barrel, up]
  const rod = (z0, z1, y, r0, r1, mat, n = 24) => { const o = put(new THREE.CylinderGeometry(r1, r0, z1 - z0, n), mat); o.rotation.x = H; o.position.set(0, y, (z0 + z1)/2); return o; };
  const Y = .066; { const b = rod(.225, .86, Y, .0138, .0118, m.blue, 8); b.geometry = b.geometry.toNonIndexed(); b.geometry.computeVertexNormals(); b.rotation.y = 0; b.geometry.rotateY(Math.PI/8); }                       // eight-sided barrel
  rod(.8598, .8606, Y, .0062, .0062, m.dark); rod(.225, .815, Y - .0268, .0098, .0098, m.blue); rod(.812, .824, Y - .0268, .0108, .0108, m.brass);                                          // the magazine tube under it
  for (const z of [.505, .775]) put(cut([[z, Y - .040], [z + .013, Y - .040], [z + .013, Y + .014], [z, Y + .014]], .031, .004), m.brass);                                                  // barrel bands
  put(cut([[.232, Y - .044], [.50, Y - .041], [.50, Y - .008], [.232, Y - .004]], .036, .009, {round:.012}), wood);                                                                          // fore-end
  put(cut([[.036, .022], [.060, .012], [.232, .012], [.232, Y + .015], [.205, Y + .021], [.075, Y + .021], [.052, Y + .010], [.030, .044]], .033, .0055), m.brass);                          // the brass receiver
  put(cut([[.120, .028], [.170, .028], [.170, .044], [.120, .044]], .0352, .002), m.dark); for (const [z, y] of [[.070, .030], [.198, .026], [.205, .068]]){ const s = put(new THREE.CylinderGeometry(.0040, .0040, .0358, 16), m.blue); s.rotation.z = H; s.position.set(0, y, z); }      // loading gate, screws
  const bolt = put(new THREE.CylinderGeometry(.0068, .0068, .080, 20), m.blue); bolt.rotation.x = H; bolt.position.set(0, Y + .0195, .118);
  put(cut([[.050, .048], [.030, .044], [.000, .026], [-.050, .010], [-.180, .006], [-.318, .002], [-.330, -.004], [-.326, -.062], [-.338, -.126], [-.300, -.122], [-.180, -.078], [-.075, -.034], [-.020, -.014], [.030, .010], [.052, .018]], .040, .010, {curved:true, round:.015}), wood);      // stock
  put(cut([[-.316, .004], [-.334, .006], [-.332, -.030], [-.326, -.062], [-.332, -.096], [-.344, -.130], [-.322, -.128], [-.314, -.096], [-.310, -.062], [-.314, -.030]], .042, .003), m.brass);                                                                     // butt plate
  put(cut([[.310, Y + .008], [.350, Y + .008], [.350, Y + .012], [.332, Y + .018], [.322, Y + .018]], .012, .001), m.blue);      // sights: a notched leaf at the back, a brass post at the front, both exactly SIGHT high
  { const a = .012, n = .0042, q = new THREE.Shape([[-a, Y + .014], [a, Y + .014], [a, SIGHT - .002], [a - .002, SIGHT], [n, SIGHT], [n*.8, SIGHT - .0075], [-n*.8, SIGHT - .0075], [-n, SIGHT], [-a + .002, SIGHT], [-a, SIGHT - .002]].map(V2)), o = new THREE.ExtrudeGeometry(q, {depth:.003, bevelEnabled:false}); o.translate(0, 0, .322); put(o, m.dark); }
  put(cut([[.826, Y + .008], [.856, Y + .008], [.850, Y + .016], [.834, Y + .016]], .007, .001), m.blue); put(cut([[.836, Y + .012], [.846, Y + .012], [.846, SIGHT], [.838, SIGHT]], .0040, .0004), new THREE.MeshBasicMaterial({color:new THREE.Color(0xffc04a).convertSRGBToLinear()}));
  const ham = new THREE.Group(); ham.position.set(0, .052, .052); g.add(ham); put(cut([[-.004, -.010], [.010, -.010], [.012, .022], [.020, .034], [.012, .037], [-.012, .044], [-.020, .040], [-.006, .030]], .009, .001), m.hard, ham);
  put(cut([[.074, .014], [.081, .014], [.080, -.006], [.070, -.020], [.066, -.018], [.073, -.004]], .005, .0008), m.dark);                                                                    // trigger
  const lev = new THREE.Group(); lev.position.set(0, .016, .118); g.add(lev);      // the lever: a guard and a finger loop in one, hinged at the front
  put(cut([[.010, .004], [.004, -.010], [-.020, -.030], [-.050, -.036], [-.066, -.030], [-.078, -.046], [-.112, -.066], [-.160, -.066], [-.186, -.042], [-.176, -.018], [-.140, -.002], [-.100, .002], [-.066, .004], [-.040, .006]], .011, .002, {curved:true, hole:[[-.082, -.020], [-.092, -.040], [-.116, -.056], [-.156, -.056], [-.175, -.040], [-.168, -.024], [-.138, -.012], [-.104, -.008]]}), m.hard, lev);
  g.userData = {lev, ham, bolt}; g.visible = false; scene.add(g); return g;
}
function draw(s){      // called with the shooter's snapshot, after the revolver has been put in its holster
  const g = rifle(); g.visible = true; SO.place(g, v3(...s.h), v3(...s.b), v3(...s.t));
  const u = Q.lever, k = u <= 0 ? 0 : u < .45 ? sm(u/.45) : u < .55 ? 1 : 1 - sm((u - .55)/.45), w = g.userData; w.lev.rotation.x = -1.0*k; w.bolt.position.z = .118 - .055*k; w.ham.rotation.x = Q.load || u > .3 ? -.75 : 0;
}

function sight(){      // called once the first-person camera is in place: the sights line up with that eye exactly, with nothing rounded off
  const F = fighters[0]; if (!gun || !gun.visible || !F || !F.aim) return; const c = camera.position, h = lerpV(add(V(c.x, c.y, c.z), F.aim), F.saber.h, F.away); SO.place(gun, v3(h.x, h.y, h.z), v3(F.bd.x, F.bd.y, F.bd.z), v3(F.gt.x, F.gt.y, F.gt.z));
}

// ---- where you look, where the rifle points ---------------------------------------------------------------------------
const eyeOf = F => { const e = F.pose[0], h = norm(V(MID.x - e.x, 0, MID.z - e.z)); return add(e, add(mul(h, .06), V(0, .03, 0))); };      // the same place as the first-person camera
const dirOf = (y, p) => V(Math.sin(y)*Math.cos(p), Math.sin(p), -Math.cos(y)*Math.cos(p));
const home = F => { const e = eyeOf(F), d = norm(V(MID.x - e.x, MID.y - e.y, MID.z - e.z)); return {eye:e, y:Math.atan2(d.x, -d.z), p:Math.asin(d.y)}; };
function hold(F){
  const s = F.saber, side = s.hand === 6 ? 1 : -1; if (!F.pose[0]) computePose(F); const o = home(F), p = o.p + F.gy, y = o.y + F.gx, k = F.kick;
  const bd = dirOf(y, Math.min(1.5, p + k*.11)), r = V(Math.cos(y), 0, Math.sin(y)), up = norm(cross(r, bd)), t = sm((F.over || 0)/.40), low = sm(-(F.over || 0)/.6), f0 = dirOf(y, 0);
  // at the shoulder while it's level; out in front, where you can see the lever work, once it's tipped up; lower when it points at the ground
  const fw = .205 + .29*t + .06*low - k*.035, rt = side*(.115 + .045*t), dn = -.162 + .02*t - .16*low, turn = -side*1.05*t, top = norm(add(mul(up, Math.cos(turn)), mul(r, Math.sin(turn))));      // tipped up, it turns its side to you
  // level, the rifle comes up to your eye: the line over both sights runs from the eye to wherever it points, so what the front post touches is what you hit
  F.away = Math.max(t, low); F.aim = add(mul(bd, EYE - k*.035), mul(up, -SIGHT)); s.h = lerpV(add(o.eye, F.aim), add(add(o.eye, mul(f0, fw)), add(mul(r, rt), V(0, dn, 0))), F.away);
  F.bd = bd; F.gt = top; s.d = norm(add(mul(bd, .62), mul(top, .78))); s.v = V(); s.dv = V();
  // (the other hand lets go while this one works the lever)
  const s2 = F.saber2; if (s2){ s2.hand = s.hand === 6 ? 9 : 6; const free = sm((F.over || 0)/.30), at = add(add(s.h, mul(bd, .262)), mul(up, .040)), hang = add(F.pos, V(-side*.34, .82, -.10)); s2.h = lerpV(at, hang, free); s2.d = norm(lerpV(bd, V(0, .25, -1), free)); s2.v = V(); s2.dv = V(); }
}
const muzzle = F => add(add(F.saber.h, mul(F.bd, .87)), mul(F.gt, .066));

// ---- a shot -------------------------------------------------------------------------------------------------------------
function find(e, d){      // what's on the line: a clean hit on the nearest thing, or else the closest near miss
  let best = null; for (const o of T){ if (o.down || o.gone) continue; const t = (o.z - e.z)/d.z; if (!(t > 1)) continue; const dx = e.x + d.x*t - o.x, dy = e.y + d.y*t - o.y, sd = o.sd(dx, dy); if (sd > FORGIVE*t) continue; const k = sd <= 0 ? t : 1000 + sd/t*1e4; if (!best || k < best.k) best = {k, o, t, dx, dy}; }
  return best;
}
function shoot(F, y, p){
  F.gx = y; F.gy = p; hold(F); const o = home(F), d = dirOf(o.y + y, o.p + p), hit = find(o.eye, d), m = muzzle(F), e = o.eye; let L = 0, end = null;
  if (hit) L = hit.t; else for (let t = 2; t < 150; t += .4){ const x = e.x + d.x*t, yy = e.y + d.y*t, z = e.z + d.z*t; if (yy <= hill(x, z)){ L = t; break; } }
  end = add(e, mul(d, L || 60)); F.kick = 1; Q.shots++; Q.load = 0; Q.spent = 1; Q.emptyT = 0;
  SO.flash(P3(m), P3(end), 1); sfxRifle(); shake(.22); withSlot(1, () => { lastBuzz = 0; buzzPhone(0, 'parry', 1); });
  const now = performance.now(), fly = L/420*1000; if (hit) later.push({at:now + fly, f:() => strike(hit.o, end, d, hit)}, {at:now + fly + L/340*1000, f:() => ring(hit.o, L)});
  else if (L) later.push({at:now + fly, f:() => { const W = film.west, s = .5 + L*.012; if (W){ for (let i = 0; i < 3; i++) W.puff(end.x + (Math.random() - .5)*.2, end.y + .10 + i*.16*s, end.z, s*(.6 + i*.25), .55, 1.5, .3); } SO.burst('lowpass', 700, 200, .25*clamp(9/L, .1, 1), .08); }});
}
function strike(o, p, d, h){
  if (o.gone || o.down) return; Q.hits++; const l = Math.hypot(h.dx, h.dy), fit = o.sd(h.dx, h.dy) > 0 ? .9 : 1, dx = h.dx*fit, dy = h.dy*fit;
  withSlot(1, () => { lastBuzz = 0; buzzPhone(0, 'hit', .7); });
  if (o.kind === 'soft'){ o.gone = true; o.piv.visible = false; smash(o, p, d); const g = T.filter(q => q.grp === o.grp); if (g.every(q => q.gone)) later.push({at:performance.now() + 2600, f:() => g.forEach((q, i) => { q.gone = false; q.piv.visible = true; q.born = -i*.09; })}); return; }
  o.mark((o.kind === 'flip' && o.side < 0 ? -dx : dx)*(o.ms || 1), dy*(o.ms || 1)); if (film) film.flash(P3(p), 2, new THREE.Color('#ffd9a0'));
  for (let i = 0; i < 12 && particles.length < MAXP; i++) particles.push({x:p.x, y:p.y, z:p.z + .03, v:v3((Math.random() - .5)*5, (Math.random() - .3)*4, Math.random()*2.5), life:.08 + Math.random()*.2, c:new THREE.Color(1, .78, .45)});
  if (film.west) film.west.puff(p.x, p.y, p.z + .05, .32, .5, .7, .2);
  if (o.kind === 'hang' || o.kind === 'rock'){ o.va += o.push*(o.kind === 'hang' ? clamp(1 - dy/(o.r*2.2), .5, 1.5) : clamp(.4 + dy*.7, .4, 1.6)); }
  else if (o.kind === 'plate'){ o.down = true; const g = T.filter(q => q.grp === o.grp); if (g.every(q => q.down)) later.push({at:performance.now() + 1700, f:() => { g.forEach(q => { q.down = false; }); SO.burst('bandpass', 1500, 900, .4, .06); SO.tone(520, 480, .1, .12); }}); }
  else if (o.kind === 'flip'){ o.side = -o.side; o.want = o.side > 0 ? 0 : Math.PI; o.x = o.px + o.side*o.cx; }
}
function ring(o, L){ const a = clamp(1.15 - L*.0085, .5, 1.1); if (o.kind !== 'soft') ping(o.tone, .62*a); else if (o.what === 'glass') sfxGlass(.9*a); else sfxSplat(.9*a, o.what === 'melon'); }

// ---- each step ------------------------------------------------------------------------------------------------------------
function lineup(F){ return fighters[F] ? home(fighters[F]) : null; }
function setup(){      // from resetRound: you at the line, the man in black beside you
  const n = nameOf(1), F = makeFighter(0, V(0, 0, Z0), n, colOf(1) || '#3aa0ff', 1, V(0, 0, -1)), O = makeFighter(1, V(-1.9, 0, Z0 + .55), '', colOf(1) === '#ff3a3a' ? '#3aa0ff' : '#ff3a3a', 0, V(0, 0, -1)); fighters = [F, O];
}
function reset(){
  Object.assign(Q, {hits:0, shots:0, load:1, lever:0, emptyT:0, spent:0}); later = []; READY.on = false;
  for (const F of fighters){ F.gu = 0; F.gx = F.gy = F.over = 0; F.kick = 0; F.sn = F.ln = null; F.jam = F.fired = false; F.rdy = true; F.saber.on = false; F.bd = V(0, -1, 0); }
  const F = fighters[0]; F.saber2 = {h:V(0, 1.4, Z0 - .5), v:V(), d:V(0, 0, -1), dv:V(), held:true, on:false, hand:9, free:null, dropT:0, second:true};
  for (const o of T){ o.gone = o.down = false; o.a = o.kind === 'flip' ? o.want : 0; o.va = 0; o.piv.visible = true; o.born = 1; for (const m of o.marks) o.piv.remove(m); o.marks.length = 0; }
}
function step(dt, ctrls){
  if (!(dt > 0)) return; gameTime += dt; stepCount++; const ratio = lastSdt > 0 ? dt/lastSdt : 1; lastSdt = dt;
  const F = fighters[0], c = ctrls[0] || {}, O = fighters[1], e = k => 1 - Math.exp(-dt*k);
  F.fwd = V(0, 0, -1); F.kick *= Math.exp(-dt*8); F.saber.hand = c.lh ? 9 : 6; if (F.sn === null && c.have){ F.sn = +c.n || 0; F.ln = +c.lev || 0; }
  F.gx += ((c.have ? c.y : .10) - F.gx)*e(45); F.gy += ((c.have ? c.p : -.55) - F.gy)*e(c.have ? 45 : 6); F.over = (F.over || 0) + ((c.have ? c.over || 0 : -.2) - (F.over || 0))*e(c.have ? 45 : 6);
  hold(F); computePose(F); hold(F);
  if (Q.lever > 0){ const u = Q.lever; Q.lever += dt/LEVER; if (u < .4 && Q.lever >= .4 && Q.spent) eject(F); if (Q.lever >= 1){ Q.lever = 0; Q.load = 1; } }
  if (!Q.load) Q.emptyT += dt;
  if (c.have && F.sn !== null){
    if (c.lev > F.ln){ F.ln = c.lev; if (!Q.load && !Q.lever){ Q.lever = .001; Q.taught++; sfxLever(); withSlot(1, () => { lastBuzz = 0; buzzPhone(0, 'hit', .5); }); } }
    if (c.n > F.sn){ F.sn = c.n; if (Q.load && !Q.lever){ if (c.p < TILT - .1 && !(c.over > .2)) shoot(F, clamp(c.y, -1.2, 1.2), clamp(c.p, -1.2, 1.2)); } else if (!Q.lever) SO.sfxClick(); }
  }
  O.fwd = V(0, 0, -1); SO.hold(O); computePose(O); SO.hold(O);
  for (const q of fighters) bodyStep(q, dt, ratio);
}
function eject(F){ Q.spent = 0; const p = add(add(F.saber.h, mul(F.bd, .13)), mul(F.gt, .09)), r = V(Math.cos(home(F).y), 0, Math.sin(home(F).y)); toss('shell', v3(p.x, p.y, p.z), v3(r.x*(.7 + Math.random()*.5) - F.bd.x*.4, 1.5 + Math.random()*.6, r.z + .35), v3(1, 1, 1), '#ffffff', 14); }
function tick(dt){      // every frame: things that swing, fall and fly
  const on = RANGE && set; if (!on){ if (gun) gun.visible = false; return; }
  const now = performance.now(); if (later.length){ const due = later.filter(q => q.at <= now); later = later.filter(q => q.at > now); due.sort((a, b) => a.at - b.at).forEach(q => q.f()); }
  dt = Math.min(dt, .05); for (let k = 0; k < 2; k++){ const h = dt/2; for (const o of T){
    if (o.kind === 'hang' || o.kind === 'rock'){ if (!o.va && !o.a) continue; o.va += (-o.w*o.w*o.a - (o.kind === 'hang' ? .55 : 2.4)*o.va)*h; o.a += o.va*h; if (Math.abs(o.a) + Math.abs(o.va) < 1e-4) o.a = o.va = 0; o.piv.rotation.x = o.a; }
    else if (o.kind === 'plate'){ const w = o.down ? -1.5 : 0; if (o.a === w) continue; o.va += o.down ? -26*h : 9*h; o.a += o.va*h; if (o.down ? o.a <= w : o.a >= w){ if (Math.abs(o.va) > 1.2) o.va *= -.22; else { o.a = w; o.va = 0; } o.a = clamp(o.a, -1.5, 0); } o.piv.rotation.x = o.a; }
    else if (o.kind === 'flip'){ if (o.a === o.want) continue; o.a += (o.want - o.a)*(1 - Math.exp(-h*13)); if (Math.abs(o.want - o.a) < .003) o.a = o.want; o.piv.rotation.y = o.a; }
    else if (o.born < 1){ o.born = Math.min(1, o.born + h*4.5); o.piv.visible = o.born > 0; o.piv.scale.setScalar((o.sc || (o.sc = o.piv.scale.x))*sm(Math.max(.02, o.born))); if (o.born === 1) o.piv.scale.setScalar(o.sc); } } }
  moveBits(dt);
}

// ---- the phone, held sideways like a rifle -------------------------------------------------------------------------------
const wrap = a => a - 2*Math.PI*Math.round(a/(2*Math.PI));
// Lining up: the middle, the four sides and the corners, in turn. How far the phone turns to reach the edge of the picture
// depends on how big the screen is and how far away you stand, so it is measured instead of guessed.
const SX = .88, SY = .84, SPOTS = [[0, 0, 'in the middle'], [-SX, 0, 'on the left'], [SX, 0, 'on the right'], [0, SY, 'at the top'], [0, -SY, 'at the bottom'], [-SX, SY, 'top left'], [SX, SY, 'top right'], [-SX, -SY, 'bottom left'], [SX, -SY, 'bottom right']];
const lining = () => !phone.g0 || !!phone.re || !phone.rk, stepOf = () => phone.g0 && phone.re ? phone.cs || 0 : 0;
const rel = (p, c) => { const w = wrap(p.yaw - c.yaw), y = Math.sin(p.pitch), z = Math.cos(w)*Math.cos(p.pitch), q = Math.cos(c.pitch), s = Math.sin(c.pitch); return V(Math.sin(w)*Math.cos(p.pitch), y*q - z*s, z*q + y*s); };      // where the phone points, seen from where it pointed at the middle
function solve(A, b){ const n = b.length; for (let i = 0; i < n; i++){ let k = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[k][i])) k = j; [A[i], A[k]] = [A[k], A[i]]; [b[i], b[k]] = [b[k], b[i]]; for (let j = 0; j < n; j++) if (j !== i){ const f = A[j][i]/A[i][i]; for (let m = i; m < n; m++) A[j][m] -= f*A[i][m]; b[j] -= f*b[i]; } } return b.map((v, i) => v/A[i][i]); }
const plane = (h, v) => { const d = Math.max(.15, v.z + h[6]*v.x + h[7]*v.y); return [(h[0]*v.x + h[1]*v.y + h[2]*v.z)/d, (h[3]*v.x + h[4]*v.y + h[5]*v.z)/d]; };
function fit(pts){      // the picture is a flat plane seen from where you stand (from any angle); what's left over at each spot is then taken off nearby
  const c = pts[0], A = Array.from({length:8}, (_, i) => Array.from({length:8}, (_, j) => i === j ? i > 5 ? .004 : 1e-9 : 0)), b = Array(8).fill(0);
  pts.forEach((p, i) => { const v = rel(p, c), [x, y] = SPOTS[i]; for (const [r, t] of [[[v.x, v.y, v.z, 0, 0, 0, -x*v.x, -x*v.y], x*v.z], [[0, 0, 0, v.x, v.y, v.z, -y*v.x, -y*v.y], y*v.z]]) for (let j = 0; j < 8; j++){ b[j] += r[j]*t; for (let k = 0; k < 8; k++) A[j][k] += r[j]*r[k]; } });
  const h = solve(A, b), at = pts.map(p => plane(h, rel(p, c))), q = pts.map(p => p.pitch - c.pitch), w = pts.map(p => wrap(p.yaw - c.yaw));
  return {h, at, off:at.map((a, i) => [SPOTS[i][0] - a[0], SPOTS[i][1] - a[1]]), q0:Math.min(...q) - .10, q1:Math.max(...q) + .10, w0:Math.min(...w) - .15, w1:Math.max(...w) + .15};
}
function onScreen(m, v){ const a = plane(m.h, v); let W = 0, x = 0, y = 0; m.at.forEach((s, i) => { const k = 1/((s[0] - a[0])**2 + (s[1] - a[1])**2 + .01); W += k; x += k*m.off[i][0]; y += k*m.off[i][1]; }); return [a[0] + x/W, a[1] + y/W]; }
function toAim(sx, sy){      // a place in the picture (-1 to 1 each way) → how far the rifle turns from the red spot
  const k = Math.tan(camera.fov*Math.PI/360), F = fighters[0], o = F ? home(F) : {y:0, p:0}, f = dirOf(o.y, o.p), r = norm(cross(f, UP)), u = cross(r, f), d = norm(add(f, add(mul(r, sx*k*camera.aspect), mul(u, sy*k)))); return {y:Math.atan2(d.x, -d.z) - o.y, p:Math.asin(d.y) - o.p};
}
function aimOf(p, c){      // the phone → the rifle; over: how far it is tipped up past the picture (or down, below it)
  const w = wrap(p.yaw - c.yaw), q = p.pitch - c.pitch, m = phone.map; if (!m) return {y:clamp(w, -1.2, 1.2), p:clamp(q, -1.45, 1.45), over:q > .42 ? q - .42 : q < -.42 ? q + .42 : 0};
  const wc = clamp(w, m.w0, m.w1), qc = clamp(q, m.q0, m.q1), a = toAim(...onScreen(m, rel({yaw:c.yaw + wc, pitch:c.pitch + qc}, c)).map(v => clamp(v, -1.8, 1.8))); return {y:clamp(a.y + w - wc, -1.4, 1.4), p:clamp(a.p + q - qc, -1.45, 1.45), over:q - qc};
}
function ctrl(){
  if (curSlot === 1 && TOUCH.on && !usingPhone()){ const t = RG.t || {n:0, y:0, p:0, lev:0}; if (t.n && !Q.load && !Q.lever && Q.emptyT > .35 && t.for !== Q.shots){ t.lev++; t.for = Q.shots; } const lift = Q.lever > 0 ? Math.sin(Math.PI*Q.lever)*.9 : 0; return {g:1, have:1, y:t.y, p:t.p + lift, over:Math.max(0, lift - .15), n:t.n, lev:t.lev, lh:lefty}; }
  if (!usingPhone()) return {g:1, have:0, lh:lefty};
  const p = SO.read(), c = phone.g0, up = Math.abs(p.pitch) > TILT; if (up !== !!phone.tip && (up || Math.abs(p.pitch) < BACK)){ phone.tip = up; if (up) phone.lev = (phone.lev || 0) + 1; }
  // pointed nearly straight up or down a phone has no heading: keep the one it had
  if (Math.abs(p.pitch) < 1.0 || phone.yk === undefined) phone.yk = p.yaw;
  phone.rh = (phone.rh || []).filter(q => performance.now() - q.t < 200); phone.rh.push({t:performance.now(), ...p});
  if (lining()){ const [x, y] = SPOTS[stepOf()], a = x || y ? toAim(x, y) : {y:0, p:0}; return {g:1, have:1, y:a.y, p:a.p, over:0, n:(phone.shot || {}).n || 0, lev:phone.lev || 0, lh:lefty}; }      // lining up: the rifle shows how it should look, sights on the red spot
  const s = phone.shot || {n:0}, held = s.at && performance.now() - s.at < 160, a = aimOf({yaw:phone.yk, pitch:p.pitch}, c);
  return {g:1, have:1, y:held && s.y !== undefined ? s.y : a.y, p:held && s.p !== undefined ? s.p : a.p, over:a.over, n:s.n, lev:phone.lev || 0, lh:lefty};
}
function phoneShot(again){      // a tap on the phone
  if (!usingPhone() || curSlot > 1) return;
  if (lining()) return again ? skip() : lineUp();
  if (again){ phone.re = true; phone.cs = 0; phone.bad = 0; return; }
  const c = ctrl(); phone.shot = {n:((phone.shot || {}).n || 0) + 1, y:c.y, p:c.p, at:performance.now()};
}
function skip(){ if (!phone.g0) return; if (!phone.rk && !stepOf()) return; phone.re = false; phone.rk = true; SO.sfxClick(); }      // keeps the sides as they were; the middle is whatever was tapped last
function lineUp(){      // a tap while lining up: where the phone pointed just before the tap shook it
  const now = performance.now(), h = (phone.rh || []).filter(q => now - q.t > 40), n = h.length, l = h[n - 1] || SO.read(), p = n ? {yaw:l.yaw + h.reduce((s, q) => s + wrap(q.yaw - l.yaw), 0)/n, pitch:h.reduce((s, q) => s + q.pitch, 0)/n} : l, i = stepOf();
  if (Math.abs(p.pitch) > (i ? 1.1 : .6)) return;
  if (!i){ phone.g0 = p; phone.yk = p.yaw; phone.re = true; phone.cs = 1; phone.cp = [p]; }
  else { const c = phone.cp[0], x = wrap(p.yaw - c.yaw), y = p.pitch - c.pitch, [sx, sy] = SPOTS[i], bad = (sx && x*Math.sign(sx) < .035) || (sy && y*Math.sign(sy) < .025) || (!sy && Math.abs(y) > Math.abs(x)) || (!sx && Math.abs(x) > Math.abs(y)) || Math.abs(x) > 1.3;
    if (bad){ phone.bad = i; buzzPhone(0, 'parry', .6); return; }      // that wasn't towards this spot: ask again
    phone.cp.push(p); phone.cs = i + 1; if (phone.cs === SPOTS.length){ phone.map = fit(phone.cp); phone.re = false; phone.rk = true; SO.tone(660, 660, .16, .25, 'triangle'); SO.tone(880, 880, .16, .35, 'triangle', .1); } }
  phone.bad = 0; buzzPhone(0, 'hit', .6); SO.sfxClick();
}
function tap(e){      // playing on the phone itself: tap what you want to shoot
  if (!Q.load) return; const t = RG.t || (RG.t = {n:0, y:0, p:0, lev:0}); t.n++; const a = toAim(e.clientX/innerWidth*2 - 1, 1 - e.clientY/innerHeight*2); t.y = a.y; t.p = a.p;
}
function phoneTell(){
  withSlot(1, () => { if (!phoneConn || !phoneConn.open) return;
    const i = stepOf(), s = lining() ? [i ? `${phone.bad === i ? 'Not quite. ' : ''}Look along the top edge at the red spot ${SPOTS[i][2]}, then tap` : 'Hold it sideways, like a rifle. Look along the top edge at the red spot in the middle, then tap', 'aim', `Tap: ${i + 1} of ${SPOTS.length}`, i || (phone.g0 && phone.rk) ? 'Skip the rest' : ''] : Q.load ? ['Tap to shoot', 'shoot', '', 'Recalibrate'] : ['Tilt up to reload', 'load', '', 'Recalibrate'];
    const k = 'r' + s.join('|') + lefty; if (phone.gk === k) return; phone.gk = k; phoneConn.send({t:'gun', on:1, s:s[0], c:s[1], b:s[2], r:lefty ? -1 : 1, a:s[3]}); });
}

// ---- on the screen ----------------------------------------------------------------------------------------------------------
function hudDraw(c, S, Wd, Hd){
  const u = Math.min(Hd, Wd), text = (s, font, size, y, col = '#1c110a') => { c.save(); c.textAlign = 'center'; c.font = `${font === 'big' ? '400' : '500'} ${size}px ${font === 'big' ? 'Italiana, Georgia, serif' : 'Jost, system-ui'}`; c.shadowColor = '#fff1d8'; c.shadowBlur = 16; c.fillStyle = col; fitText(c, s, Wd/2, y, Wd); c.restore(); };
  const here = TOUCH.on || withSlot(1, usingPhone); if (!here) return; const lined = TOUCH.on || withSlot(1, () => !lining());
  if (!lined){ const i = withSlot(1, stepOf), [x, y, where] = SPOTS[i], ty = y < 0 ? .20 : .80;
    if (i){ const X = (x + 1)/2*Wd, Y = (1 - y)/2*Hd, r = u*.030; for (const [k, col] of [[1, '#f6efe2'], [.42, '#c8261c']]){ c.save(); c.beginPath(); c.arc(X, Y, r*k, 0, 7); c.fillStyle = col; if (k === 1){ c.shadowColor = '#0008'; c.shadowBlur = 12; } c.fill(); c.restore(); } }
    text('Line up your sights', 'big', u*.10, Hd*ty, '#2b1509'); text(i ? `Point at the red spot ${where} and tap. ${i + 1} of ${SPOTS.length}` : 'Hold your phone sideways in both hands, like a rifle. Look along its top edge at the red spot, then tap', 'small', 22, Hd*ty + 38); return; }
  if (Q.shots) text(`${Q.hits} ${Q.hits === 1 ? 'hit' : 'hits'} from ${Q.shots}`, 'small', 20, 44);
  if (!TOUCH.on && !Q.load && !Q.lever && (Q.taught < 3 || Q.emptyT > 2.5)) text('Tilt your phone up to reload', 'small', 24, Hd*.16);
}
const snap = () => ({ph:'range', rg:1, id:0, j:[0, 0], sh:[0, 0], rd:[1, 1]});
return {build, draw, sight, setup, reset, step, tick, ctrl, tap, phoneShot, phoneTell, hud:hudDraw, snap, Z0, MID, Q, find, home, dirOf, hill, SPOTS, targets:() => T, hideGun:() => { if (gun) gun.visible = false; }, show:on => { if (set) set.visible = on; }, built:() => !!set};
})();
