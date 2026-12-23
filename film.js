'use strict';
// =====================================================================================
// The look: film-style renderer, the turbine foundry, and the two duelists (duelists.js).
// Used by index.html on the PC only. Needs three.js (global THREE).
// =====================================================================================
const FILM = (() => {
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const DECK_R = 9.4;                       // the round deck you fight on; past its edge is the pit
const NB = 4;                             // blades that can light the scene
// shared by every lit material and by the haze: where the blades are and how bright
const U = {
  uBA:{value:Array.from({length:NB}, () => v3(0, -99, 0))}, uBB:{value:Array.from({length:NB}, () => v3(0, -98, 0))},
  uBC:{value:Array.from({length:NB}, () => v3(0, 0, 0))}, uTime:{value:0}, uFlash:{value:v3(0, 0, 0)}, uFlashP:{value:v3(0, 0, 0)},
};
const NOISE = `
float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
`;
const BLADE_GLSL = `
uniform vec3 uBA[${NB}]; uniform vec3 uBB[${NB}]; uniform vec3 uBC[${NB}]; uniform vec3 uFlash; uniform vec3 uFlashP; uniform float uTime;
`;
// each blade is a glowing line: diffuse light from its nearest point, a highlight from the point nearest the mirror ray
const BLADE_LIGHT = `
{ vec3 wP = vWPos, wN = inverseTransformDirection(geometry.normal, viewMatrix), wV = normalize(cameraPosition - wP), wR = reflect(-wV, wN);
  float nv = saturate(dot(wN, wV));
  for (int i = 0; i < ${NB}; i++){
    if (uBC[i].x + uBC[i].y + uBC[i].z < .001) continue;
    vec3 a = uBA[i] - wP, ab = uBB[i] - uBA[i]; float ll = dot(ab, ab);
    vec3 L = a + ab*clamp(-dot(a, ab)/ll, 0., 1.), Lm = a + ab*.5;
    float d2 = dot(L, L) + .012; float df = .5*saturate(dot(normalize(L), wN)) + .5*saturate(dot(normalize(Lm), wN));
    vec3 E = uBC[i]/d2*(1./(1. + d2*.25));
    reflectedLight.directDiffuse += E*df*BRDF_Lambert(material.diffuseColor);
    float rd = dot(wR, ab), den = ll - rd*rd, t = clamp((dot(wR, a)*rd - dot(a, ab))/max(den, 1e-4), 0., 1.);
    vec3 S = a + ab*t; float sd = length(S); vec3 Ld = S/sd; vec3 Hh = normalize(Ld + wV);
    float al = max(material.roughness*material.roughness, .02), al2 = min(1., al + .03/sd), nh = saturate(dot(wN, Hh)), q = nh*nh*(al*al - 1.) + 1.;
    vec3 F = material.specularColor + (1. - material.specularColor)*pow(1. - saturate(dot(Hh, wV)), 5.);
    reflectedLight.directSpecular += uBC[i]/(sd*sd + .05)*saturate(dot(wN, Ld)*1.5 + .1)*F*(al/al2)*al*al/(3.14*q*q + 1e-4)*.35;
  }
  vec3 fl = uFlashP - wP; float fd = dot(fl, fl) + .05; reflectedLight.directDiffuse += uFlash/fd*saturate(dot(normalize(fl), wN))*BRDF_Lambert(material.diffuseColor);
}`;
// surf: optional GLSL run after the colour is known; it may change diffuseColor, and set fRough, fMetal, fGlow, fBump (a height, for bump mapping)
function filmMat(params, surf, attr){
  const m = new THREE.MeshStandardMaterial(params);
  m.envMapIntensity = 0.42;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; varying vec3 vRest; ${attr ? 'attribute vec4 aMat; attribute vec4 aCol; varying vec4 vMat; varying vec4 vCol2;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vRest = position; ${attr ? 'vMat = aMat; vCol2 = aCol;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp4 = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wp4 = instanceMatrix*wp4; vRest = wp4.xyz;
      #endif
        vWPos = (modelMatrix*wp4).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; varying vec3 vRest; ${attr ? 'varying vec4 vMat; varying vec4 vCol2;' : ''} ${BLADE_GLSL} ${NOISE}
      float fRough, fMetal, fGlow = 0., fBump = 0., fAO = 1.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      fRough = roughness; fMetal = metalness; ${surf || ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(fRough, .06, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fMetal;')
      .replace('#include <normal_fragment_maps>', `
      { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
        vec3 g = sign(dt)*(dFdx(fBump)*r1 + dFdy(fBump)*r2); vec3 nn = abs(dt)*normal + g; if (dot(nn, nn) > 1e-16 && abs(dt) > 1e-14) normal = normalize(mix(normal, normalize(nn), .85)); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fGlow*diffuseColor.rgb;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + BLADE_LIGHT)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= fAO; reflectedLight.indirectSpecular *= fAO; reflectedLight.directSpecular *= mix(.35, 1., fAO); reflectedLight.directDiffuse *= mix(.55, 1., fAO);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <output_fragment>', `#include <output_fragment>
      gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0., 80.); if (!(gl_FragColor.r + gl_FragColor.g + gl_FragColor.b >= 0.)) gl_FragColor.rgb = FILM_BAD;`).replace('#include <common>', '#include <common>\n#ifndef FILM_BAD\n#define FILM_BAD vec3(0.)\n#endif');   // one bad pixel would spread through the bloom
  };
  m.customProgramCacheKey = () => (surf || '') + !!attr;
  return m;
}
// ---- the duelists' surfaces: weave, leather grain, quilting, scratched metal ----
const SKIN_SURF = `
{ vec3 p = vRest; float det = vMat.y*6.375, g = n3(p*90.), g2 = n3(p*26.), fine = n3(p*420.);
  diffuseColor.rgb = vCol2.rgb*vCol2.rgb; fRough = vCol2.a; fMetal = vMat.x; fAO = vMat.z; fGlow = vMat.w*9.;
  float near = 1. - smoothstep(1.2, 4.5, length(vViewPosition));
  if (det > 3.5){ vec2 q = vec2(p.x + p.y, p.x - p.y)*26. + p.z*12.; vec2 c = abs(fract(q) - .5); float st = smoothstep(.5, .36, max(c.x, c.y)); fBump = st*.0035 + fine*.0004*near + g2*.002; diffuseColor.rgb *= .62 + .38*st; diffuseColor.rgb *= .7 + .55*g2; }
  else if (det > 2.5){ float sc = smoothstep(.62, .8, n3(p*vec3(300., 24., 160.))), dirt = smoothstep(.35, .75, g2*.6 + g*.4); fBump = g*.0006 + sc*.0004*near; fRough += dirt*.3 - sc*.08; diffuseColor.rgb *= mix(1.25, .4, dirt) + sc*.8; fMetal *= 1. - dirt*.35;
    float edge = smoothstep(.75, 1., fAO); diffuseColor.rgb *= .75 + .6*edge; }
  else if (det > 1.5){ fBump = g*.0014 + fine*.0005*near; fRough += (g2 - .5)*.35; diffuseColor.rgb *= .6 + .8*g2; }
  else if (det > .5){ float w = sin((p.x + p.z)*1500.)*sin(p.y*1500.); fBump = (w*.0003 + fine*.0005)*near + g*.0016; diffuseColor.rgb *= .6 + .5*g2 + .2*g; }
  diffuseColor.rgb *= mix(.45, 1., fAO); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .045, .035), .55*smoothstep(-.15, -.95, p.y*1.)*g2*(1. - vMat.w)); }`;

// ---- skinned duelists that can be cut anywhere ----
const PARTS = [[3,2],[2,1],[1,0],[1,4],[4,5],[5,6],[1,7],[7,8],[8,9],[3,10],[10,11],[11,12],[3,13],[13,14],[14,15]];
const EXTRA = {15:5, 16:8, 17:11, 18:14, 19:2};      // hands, feet, head hang off these parts
const PARENT = [-1, 0, 1, 1, 1, 4, 1, 1, 7, 0, 0, 10, 0, 0, 13], NSLOT = 64;
let REST = null; const MODELS = {};
function decode(){
  if (REST || !window.DUELISTS) return !!REST;
  for (const k of ['warlord', 'drifter']){
    const d = DUELISTS[k], s = atob(d.b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    let o = 0; const n = d.n, take = b => { const r = u.slice(o, o + b); o += b; return r; };
    const q = new Int16Array(take(n*6).buffer), pos = new Float32Array(n*3); for (let i = 0; i < n*3; i++) pos[i] = q[i]/32767*1.1 + (i%3 === 1 ? 0.9 : 0);
    const nb = new Int8Array(take(n*3).buffer), nor = new Float32Array(n*3); for (let i = 0; i < n*3; i++) nor[i] = nb[i]/127;
    MODELS[k] = {n, pos, nor, col:take(n*4), mat:take(n*4), idx:take(n*4), w:take(n*4), home:take(n), ht:take(n), tri:new Uint16Array(take(d.tris*6).buffer), body:d.body};
  }
  REST = DUELISTS.rest.map(p => v3(...p)); return true;
}
const bodyMat = filmMat({side:THREE.DoubleSide}, SKIN_SURF, true);
function makeBody(scene, kind){
  const M = MODELS[kind], sk = new THREE.Skeleton(Array.from({length:NSLOT}, () => new THREE.Bone())), mats = Array.from({length:NSLOT}, () => new THREE.Matrix4());
  sk.computeBoneTexture(); sk.update = function(){};
  const mk = () => { const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), bodyMat); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  return {kind, M, sk, mats, body:mk(), head:mk(), key:'', subs:null, R:[]};
}
// the pieces of the body as it is now: which part of which limb each stick is, and which sticks still hang together
function topology(f){
  const range = {}; for (const c of f.ct || []) range[c[0]] = c;
  const subs = [], up = f.p.map((_, i) => i), find = i => up[i] === i ? i : (up[i] = find(up[i]));
  // where along the original limb is this point? (cuts can sit on an already cut piece)
  const at = (p, part, d = 0) => { const [A, B] = PARTS[part]; if (p === A) return 0; if (p === B) return 1; const c = range[p]; if (!c || d > 20) return 0.5; const a = at(c[1], part, d + 1), b = at(c[2], part, d + 1); return a + (b - a)*c[3]; };
  for (let k = 0; k < f.st.length; k += 4){ const a = f.st[k], b = f.st[k+1], part = f.st[k+3]; subs.push({a, b, part, t0:at(a, part), t1:at(b, part)}); up[find(a)] = find(b); }
  for (const s of subs) s.c = find(s.a);
  return subs.slice(0, NSLOT - 5);
}
function buildGeometry(B, subs){
  const M = B.M, byPart = PARTS.map(() => []); subs.forEach((s, i) => { s.i = i; byPart[s.part].push(s); });
  byPart.forEach(l => l.sort((x, y) => x.t0 - y.t0));
  const subAt = (part, t) => { const l = byPart[part]; for (const s of l) if (t <= s.t1 + 1e-4) return s; return l[l.length - 1]; };
  const xs = [15, 16, 17, 18, 19], slotX = k => NSLOT - 5 + (k - 15);
  const P = [], N = [], C = [], A = [], I = [], W = [], out = [[], []], seen = subs.map(() => null), compOf = new Map(); subs.forEach(s => { if (!compOf.has(s.c)) compOf.set(s.c, compOf.size); });
  const home = new Int32Array(M.n); for (let v = 0; v < M.n; v++){ const s = subAt(M.home[v], M.ht[v]/255); home[v] = s ? s.c : -1; }
  const memo = {}, inComp = (q, comp) => memo[q + '_' + comp] || (memo[q + '_' + comp] = byPart[q].filter(e => e.c === comp));
  const vert = (v, comp) => {                          // vertex v as part of the piece comp; returns [index, on the cut?]
    const ci = compOf.get(comp), row = seen[ci] || (seen[ci] = new Array(M.n)); let r = row[v]; if (r) return r;
    const part = M.home[v], t = M.ht[v]/255, s = subAt(part, t); let x = M.pos[3*v], y = M.pos[3*v+1], z = M.pos[3*v+2], cut = false;
    const bi = [0, 0, 0, 0], bw = [0, 0, 0, 0]; let sum = 0;
    if (s && s.c === comp) for (let k = 0; k < 4; k++){
      const w = M.w[4*v+k]; if (!w) continue; const b = M.idx[4*v+k], q = b >= 15 ? EXTRA[b] : b;
      const l = inComp(q, comp); if (!l.length) continue;
      if (b >= 15){ if (Math.abs(l[l.length-1].t1 - 1) > 1e-3) continue; bi[k] = slotX(b); }
      else bi[k] = (q === part ? s : PARENT[q] === part || q > part ? l[0] : l[l.length-1]).i;
      bw[k] = w; sum += w;
    }
    if (!sum){                                         // belongs to another piece: pull it back onto the cut
      let best = null, bd = 0.3; for (const e of byPart[part]) if (e.c === comp){ const d = Math.max(e.t0 - t, t - e.t1, 0); if (d < bd){ bd = d; best = e; } }
      if (best){ const [a, b] = PARTS[part], tc = Math.min(Math.max(t, best.t0), best.t1) - t; x += (REST[b].x - REST[a].x)*tc; y += (REST[b].y - REST[a].y)*tc; z += (REST[b].z - REST[a].z)*tc; bi[0] = best.i; }
      else return row[v] = [-1, true];                 // nothing of this part nearby on that piece: leave the triangle out
      bw[0] = sum = 1; cut = true;
    }
    r = [P.length/3, cut]; P.push(x, y, z); N.push(M.nor[3*v], M.nor[3*v+1], M.nor[3*v+2]);
    for (let k = 0; k < 4; k++){ C.push(cut ? 28 : M.col[4*v+k]); A.push(cut && k !== 2 ? 0 : M.mat[4*v+k]); I.push(bi[k]); W.push(bw[k]/sum); }
    row[v] = r; return r;
  };
  for (let t = 0; t < M.tri.length; t += 3){
    const vs = [M.tri[t], M.tri[t+1], M.tri[t+2]], cs = [home[vs[0]], home[vs[1]], home[vs[2]]];
    for (const c of cs[0] === cs[1] && cs[1] === cs[2] ? [cs[0]] : new Set(cs)){ if (c < 0) continue; const q = vs.map(v => vert(v, c)); if (q[0][1] && q[1][1] && q[2][1] || q[0][0] < 0 || q[1][0] < 0 || q[2][0] < 0) continue; (t < M.body*3 ? out[0] : out[1]).push(q[0][0], q[1][0], q[2][0]); }
  }
  const at = {position:new THREE.Float32BufferAttribute(P, 3), normal:new THREE.Float32BufferAttribute(N, 3), aCol:new THREE.Uint8BufferAttribute(C, 4, true), aMat:new THREE.Uint8BufferAttribute(A, 4, true), skinIndex:new THREE.Uint16BufferAttribute(I, 4), skinWeight:new THREE.Float32BufferAttribute(W, 4)};
  [B.body, B.head].forEach((m, k) => { m.geometry.dispose(); const g = m.geometry = new THREE.BufferGeometry(); for (const n in at) g.setAttribute(n, at[n]); g.setIndex(new THREE.Uint32BufferAttribute(out[k], 1)); });
}
const qa = new THREE.Quaternion(), va = v3(), vb = v3(), vc = v3(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), one = v3(1, 1, 1);
const quatFrom = (y, x) => { va.copy(y).normalize(); vb.copy(x).addScaledVector(va, -x.dot(va)); if (vb.lengthSq() < 1e-6) vb.set(va.y, -va.x, 0.01).addScaledVector(va, -0.01*va.z); vb.normalize(); vc.crossVectors(vb, va); m0.makeBasis(vb, va, vc.crossVectors(vb, va)); return new THREE.Quaternion().setFromRotationMatrix(m0); };
function poseBody(B, f, fwd, isFp){
  const pt = i => v3(f.p[3*i], f.p[3*i+1], f.p[3*i+2]);
  const key = f.st.join() + '|' + f.cu.join(); if (key !== B.key){ B.key = key; B.subs = topology(f); buildGeometry(B, B.subs); }
  const right = v3(-fwd.z, 0, fwd.x), subs = B.subs, qp = [];            // qp: how each part is turned, by part
  const first = part => { for (const s of subs) if (s.part === part) return s; return null; };
  const X = v3(1, 0, 0);
  for (let part = 0; part < 15; part++){
    const s = first(part), [a, b] = PARTS[part], rd = vb.clone().subVectors(REST[b], REST[a]).normalize(); if (!s){ qp[part] = qp[PARENT[part]] || new THREE.Quaternion(); continue; }
    for (const e of subs) if (e.part === part){
      const dir = pt(e.b).sub(pt(e.a)); if (dir.lengthSq() < 1e-8) dir.copy(rd); dir.normalize();
      let q;
      if (part < 2){ const whole = part ? [3, 6] : [9, 12], h = part ? pt(4).sub(pt(7)) : pt(10).sub(pt(13)); if (h.lengthSq() < 0.003 || !whole.every(w => subs.some(e => e.part === w && e.t0 < 1e-3 && e.t1 > 0.999))) h.copy(right); q = quatFrom(dir, h).multiply(quatFrom(rd, X).invert()); }
      else { const par = qp[PARENT[part]]; q = new THREE.Quaternion().setFromUnitVectors(rd.clone().applyQuaternion(par), dir).multiply(par); }
      e.q = q; if (e === s || !qp[part]) qp[part] = q;
      const r0 = REST[a].clone().lerp(REST[b], e.t0);
      B.mats[e.i].compose(pt(e.a), q, one).multiply(m1.makeTranslation(-r0.x, -r0.y, -r0.z));
    }
  }
  const last = part => { let r = null; for (const s of subs) if (s.part === part && Math.abs(s.t1 - 1) < 1e-3) r = s; return r; };
  // hands: closed around the hilt they hold; otherwise relaxed along the forearm
  const hold = (h, sb) => sb && sb.held && Math.hypot(sb.h[0] - f.p[3*h], sb.h[1] - f.p[3*h+1], sb.h[2] - f.p[3*h+2]) < 0.09 ? sb : null;
  for (const [slot, part, h] of [[0, 5, 6], [1, 8, 9]]){
    const s = last(part); if (!s) continue; const arm = pt(s.a).sub(pt(s.b)).normalize(), sb = hold(h, f.sb) || hold(h, f.sb2);
    const y = sb ? v3(...sb.d) : v3(0, 0.25, 0).add(fwd).normalize(); let z = arm.clone().addScaledVector(y, -arm.dot(y)); if (z.lengthSq() < 0.02) z = fwd.clone().negate().addScaledVector(y, fwd.dot(y)); z.normalize();
    m0.makeBasis(vb.crossVectors(y, z), y, z); B.mats[NSLOT - 5 + slot].copy(m0).setPosition(pt(h));
  }
  // feet stay flat on the deck while you stand
  for (const [slot, part, k] of [[2, 11, 12], [3, 14, 15]]){
    const s = last(part); if (!s) continue; const sh = pt(s.a).sub(pt(s.b)).normalize();
    if (f.al && sh.y > 0.3){ const out = k === 12 ? 0.25 : -0.45, F = fwd.clone().addScaledVector(right, out).normalize(); m0.makeBasis(vb.set(-F.z, 0, F.x), v3(0, 1, 0), F.clone().negate()); qa.setFromRotationMatrix(m0); } else qa.copy(s.q);
    const r = REST[k]; B.mats[NSLOT - 5 + slot].compose(pt(k), qa, one).multiply(m1.makeTranslation(-r.x, -r.y, -r.z));
  }
  { const s = last(2); if (s){ const u = pt(0).sub(pt(s.a)).normalize(); let q = s.q; if (f.al){ q = quatFrom(u.lerp(v3(0, 1, 0), 0.6), right); }
      const r = REST[0]; B.mats[NSLOT - 1].compose(pt(0), q, one).multiply(m1.makeTranslation(-r.x, -r.y, -r.z)); } }
  B.mats.forEach((m, i) => m.toArray(B.sk.boneMatrices, i*16)); B.sk.boneTexture.needsUpdate = true;
  B.body.visible = true; B.head.visible = !isFp;
}
function removeBody(scene, B){ for (const m of [B.body, B.head]){ scene.remove(m); m.geometry.dispose(); } B.sk.dispose(); }

// =====================================================================================
// The set: a round deck over a pit, six leaning ribs, three great backlit turbines, three furnace walls
// =====================================================================================
const FANS = [-90, 30, 150].map(a => a*Math.PI/180), KEYDIR = FANS.map(a => v3(Math.cos(a), 0.52, Math.sin(a)).normalize());
const spinners = [];
function merge(list){
  const P = [], N = [], I = []; for (const [g, m] of list){ const q = g.clone().applyMatrix4(m), o = P.length/3; for (const x of q.attributes.position.array) P.push(x); for (const x of q.attributes.normal.array) N.push(x); const ix = q.index ? q.index.array : [...Array(q.attributes.position.count).keys()]; for (const i of ix) I.push(i + o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
const M4 = (p, r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(v3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), v3(...s));
function buildSet(scene){
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), S = [], pipes = [];
  // deck: hexagonal plates, engraved rings, a wet film, and thin amber channels toward the rim
  const deckMat = filmMat({color:0x0b0c0f, roughness:0.4, metalness:0.6}, `
  { vec2 p = vWPos.xz; float r = length(p), up = smoothstep(.5, .9, abs(vRest.y) < 0. ? 0. : 1.);
    vec2 s = vec2(1., 1.7320508), q = p/.62; vec4 hc = floor(vec4(q, q - vec2(.5, 1.))/s.xyxy) + .5; vec4 h = vec4(q - hc.xy*s, q - (hc.zw + .5)*s);
    vec2 c = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw; vec2 id = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? hc.xy : hc.zw + .5; vec2 ac = abs(c); float ed = .5 - max(dot(ac, s*.5), ac.x);
    float wide = fwidth(ed)*1.2, gr = smoothstep(.012, .03 + wide, ed), rr = h31(vec3(id, 3.));
    float n1 = n3(vec3(p*1.7, 0.)), n2 = n3(vec3(p*9., 4.)), n4 = n3(vec3(p*vec2(90., 14.), 1.)), wet = smoothstep(.42, .62, n1*.75 + n2*.25);
    diffuseColor.rgb = mix(vec3(.004), vec3(.045, .047, .052)*(.55 + .7*rr)*(.7 + .6*n2), gr); fMetal = .75; fRough = mix(.40 + .22*n2 + .12*n4 + .1*rr, .11, wet*.85); fRough = max(fRough, min(.6, wide*2.5)); fBump = gr*.006 + (n2*.0012 + n4*.0005)*(1. - wet);
    float ring = min(abs(r - 2.35), min(abs(r - 5.6), abs(r - 8.75))); float rg = smoothstep(.05 + fwidth(r), .035, ring); diffuseColor.rgb *= 1. - .8*rg; fRough = mix(fRough, .7, rg);
    float a = atan(p.y, p.x), sp = abs(fract(a/6.2831853*24.) - .5)/24.*6.2831853*r; float ch = smoothstep(.028 + fwidth(sp), .016, .5/24.*6.2831853*r - sp)*step(5.75, r)*step(r, 8.6)*step(.12, abs(fract(r*1.05) - .5) );
    if (vWPos.y > -.05){ fGlow = ch*3.2*(.75 + .25*n3(vec3(p, uTime*.8))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .33, .06), ch); } }`);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(DECK_R, DECK_R - 0.5, 0.7, 120), deckMat); deck.position.y = -0.35; deck.receiveShadow = true; scene.add(deck);
  const metal = filmMat({color:0x0d0f13, roughness:0.55, metalness:0.7}, `
  { float a = n3(vWPos*2.1), b = n3(vWPos*11.), c = n3(vWPos*vec3(30., 1.5, 30.)); diffuseColor.rgb *= .5 + a + .4*b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .022, .012), smoothstep(.62, .85, c*.6 + a*.4)*.7); fRough += (b - .5)*.4; float far = 1./(1. + .05*dot(vViewPosition, vViewPosition)); fBump = (b*.004 + c*.003)*far;
    vec3 g = abs(fract(vWPos*vec3(.0, .8, .0)) - .5); fBump += smoothstep(.0, .02, g.y)*.01; }`);
  const pol = (a, r, y = 0) => [Math.cos(a)*r, y, Math.sin(a)*r];
  // six ribs, boxy and tapering, leaning in over the deck; between them bracing and hanging cables
  for (let i = 0; i < 6; i++){
    const a = (i*60)*Math.PI/180; let p0 = null;
    for (let k = 0; k <= 9; k++){
      const t = k/9, r = 14.6 + 1.6*Math.sin(t*2.2) - 9.5*t*t*t, y = -9 + 24*t, p = v3(...pol(a, r, y));
      if (p0){ const d = p.clone().sub(p0), m = new THREE.Matrix4().lookAt(p0, p, v3(-Math.sin(a), 0, Math.cos(a))), w = 1.5*(1 - 0.5*t); m.setPosition(p0.clone().lerp(p, 0.5));
        S.push([box, m.clone().multiply(new THREE.Matrix4().makeScale(w*0.55, w*1.25, d.length()*1.06))]); S.push([box, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0)).multiply(new THREE.Matrix4().makeScale(w*1.15, w*0.5, d.length()*0.8))]); }
      p0 = p;
    }
  }
  const tor = (r, t, y, seg = 90) => [new THREE.TorusGeometry(r, t, 8, seg), M4([0, y, 0], [Math.PI/2, 0, 0])];
  S.push(tor(13.4, 0.12, 5.2), tor(13.4, 0.05, 6.2), tor(14.4, 0.22, 4.9), tor(8.3, 0.35, 13.2), tor(DECK_R + 0.05, 0.09, -0.12, 120), tor(DECK_R - 0.3, 0.3, -0.9, 120));
  for (let i = 0; i < 72; i++) S.push([box, M4(pol(i/72*6.2832, 13.4, 5.7), [0, 0, 0], [0.04, 1, 0.04])]);
  for (let i = 0; i < 12; i++) S.push([cyl, M4(pol((i + 0.5)/12*6.2832, DECK_R - 1.4, -9), [0, 0, 0], [0.35, 17, 0.35])]);
  for (let i = 0; i < 48; i++){ const a = i*2.39996, r = 16.5 + (i*37%10)*0.25; if (FANS.some(f => Math.cos(a - f) > 0.86)) continue; pipes.push([cyl, M4(pol(a, r, 4), [0, 0, 0], [0.12 + (i*13%7)*0.07, 30, 0.12 + (i*13%7)*0.07])]); }
  for (let i = 0; i < 16; i++){ const a = i*2.1 + 0.4, r = 10.5 + (i%4)*0.9; const c = new THREE.CatmullRomCurve3([v3(...pol(a, r, 15)), v3(...pol(a + 0.12, r - 0.6, 8 + i%3)), v3(...pol(a + 0.35, r + 0.3, 7.2 + i%4)), v3(...pol(a + 0.5, r + 1, 15))]); pipes.push([new THREE.TubeGeometry(c, 24, 0.035 + (i%3)*0.015, 6), new THREE.Matrix4()]); }
  // turbines: a deep round mouth, slow blades, and a wall of cold light behind
  const cold = new THREE.ShaderMaterial({uniforms:U, vertexShader:'varying vec2 q; void main(){ q = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader:`varying vec2 q; uniform float uTime; ${NOISE} void main(){ float r = length(q); float n = n3(vec3(q*3., uTime*.15)); gl_FragColor = vec4(vec3(.10, .34, 1.)*(2.6*exp(-r*r*2.2) + .55)*(.7 + .6*n) + vec3(.6, .8, 1.)*1.6*exp(-r*r*14.), 1.); }`});
  FANS.forEach((a, k) => {
    const R = 5.4, c = pol(a, 18.2, 4.6), g = new THREE.Group(); g.position.set(...c); g.lookAt(0, 4.6, 0); g.updateMatrix(); const put = (geo, m) => S.push([geo, g.matrix.clone().multiply(m)]);
    put(new THREE.TorusGeometry(R + 0.25, 0.55, 10, 64), M4([0, 0, 0.6])); put(new THREE.TorusGeometry(R + 0.1, 0.2, 8, 64), M4([0, 0, 1.4])); put(new THREE.CylinderGeometry(R + 0.4, R + 0.4, 5, 64, 1, true), M4([0, 0, -1.6], [Math.PI/2, 0, 0]));
    for (let i = 0; i < 28; i++){ const b = i/28*6.2832; put(box, M4([Math.cos(b)*(R + 0.95), Math.sin(b)*(R + 0.95), 0.5], [0, 0, b], [0.7, 0.32, 0.7])); }
    for (const s of [-1, 1]) put(box, M4([0, s*(R*0.5 + 0.6), 1], [0, 0, 0], [0.32, R - 1, 0.4])); put(box, M4([0, 0, 1], [0, 0, 0], [R*2, 0.32, 0.4]));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(R + 0.3, 48), cold); disc.position.set(...c).addScaledVector(v3(Math.cos(a), 0, Math.sin(a)), 3.6); disc.lookAt(0, 4.6, 0); scene.add(disc);
    const bl = [[new THREE.CylinderGeometry(0.95, 0.95, 1, 24), M4([0, 0, 0], [Math.PI/2, 0, 0])]]; for (let i = 0; i < 7; i++){ const b = i/7*6.2832; bl.push([box, new THREE.Matrix4().makeRotationZ(b).multiply(M4([0, R*0.55, 0], [0.0, 0.55, 0], [1.25, R*0.86, 0.09]))]); }
    const fan = new THREE.Mesh(merge(bl), metal), h = new THREE.Group(); h.position.set(...c); h.lookAt(0, 4.6, 0); h.add(fan); scene.add(h); spinners.push([fan, 0.22*(k%2 ? -1 : 1)]);
  });
  // furnace walls: tall split vents, brighter low down
  const hot = filmMat({color:0xffffff}, `{ float n = n3(vec3(vWPos.x*.8, vWPos.y*.6 - uTime*.35, vWPos.z*.8)); diffuseColor.rgb = vec3(1., .27, .035); fGlow = (1.2 + 5.*n*n)*exp(-max(vWPos.y + 1., 0.)*.13); fMetal = 0.; }`);
  const H = [];
  FANS.forEach(f => { const a = f + Math.PI/3;
    for (let i = -6; i <= 6; i++){ const b = a + i*0.062, h = 4.4 + 3.2*Math.cos(i*0.36) + (i&1 ? 1.1 : 0); H.push([box, M4(pol(b, 16.7, h/2 - 1.6), [0, -b, 0], [0.1, h, 0.2])]); S.push([box, M4(pol(b + 0.031, 16.3, 3), [0, -b, 0], [1.1, 16, 0.5])]); S.push([box, M4(pol(b, 16.4, h + 3.4), [0, -b, 0], [0.8, 7.6, 0.6])]); } });
  const sm = new THREE.Mesh(merge(S), metal), pm = new THREE.Mesh(merge(pipes), metal), hm = new THREE.Mesh(merge(H), hot); scene.add(sm, pm, hm);
  scene.add(new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 60, 48, 1, true), filmMat({color:0x07090d, roughness:0.9, side:THREE.BackSide})));
  const pit = new THREE.Mesh(new THREE.CircleGeometry(24, 40), hot); pit.rotation.x = -Math.PI/2; pit.position.y = -16; scene.add(pit);
}

// =====================================================================================
// Lights, haze and film
// =====================================================================================
const QUAD_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
function create(renderer, scene, camera){
  const gl2 = renderer.capabilities.isWebGL2; renderer.outputEncoding = THREE.LinearEncoding; renderer.toneMapping = THREE.NoToneMapping; renderer.physicallyCorrectLights = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = true;
  { const had = new Set(scene.children); buildSet(scene); scene.children.forEach(o => { if (!had.has(o)) o.traverse(q => { q.userData.set = true; }); }); }      // only the set shows in reflections
  scene.add(new THREE.HemisphereLight(0x24406e, 0x5a2408, 0.22));
  const keys = KEYDIR.map(d => { const l = new THREE.DirectionalLight(0x4f8dff, 2.1); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); const c = l.shadow.camera; c.left = c.bottom = -3.4; c.right = c.top = 3.4; c.near = 1; c.far = 24; l.shadow.bias = -0.0012; l.shadow.normalBias = 0.012; l.shadow.radius = 3; l.userData.d = d; scene.add(l, l.target); return l; });
  FANS.forEach(f => { const w = new THREE.DirectionalLight(0xff6a1c, 0.55); w.position.set(-Math.cos(f)*10, 0.8, -Math.sin(f)*10); scene.add(w); });
  // reflections: the set itself, captured once
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, {type:THREE.HalfFloatType}), cc = new THREE.CubeCamera(0.1, 60, cubeRT); cc.position.set(0, 1.4, 0);
  let envDone = false; const captureEnv = () => { envDone = true; const pm = new THREE.PMREMGenerator(renderer), vis = []; scene.traverse(o => { if (o.isMesh && !o.userData.set) { vis.push([o, o.visible]); o.visible = false; } }); cc.update(renderer, scene); scene.environment = pm.fromCubemap(cubeRT.texture).texture; vis.forEach(([o, v]) => o.visible = v); };
  if (!gl2) return {render:(x, y, w, h) => { renderer.setViewport(x, y, w, h); renderer.render(scene, camera); }, frame(){}, resize(){}, setBlades(){}, flash(){}};

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const pass = (mat, rt) => { quad.material = mat; renderer.setRenderTarget(rt); renderer.render(qs, qc); };
  const mk = (fs, un) => new THREE.ShaderMaterial({uniforms:un, vertexShader:QUAD_V, fragmentShader:'varying vec2 vUv;\n' + fs, depthTest:false, depthWrite:false});
  const VP = {tD:{value:null}, uInv:{value:new THREE.Matrix4()}, uCam:{value:v3()}, uSM0:{value:null}, uSM1:{value:null}, uSM2:{value:null}, uSMx:{value:[new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]}, uKD:{value:KEYDIR}, uSeed:{value:0}, ...U};
  // haze: march from the eye to the surface, gathering turbine light (with the duelists' shadows in it), furnace glow and blade light
  const haze = mk(`#include <packing>
  uniform sampler2D tD, uSM0, uSM1, uSM2; uniform mat4 uInv, uSMx[3]; uniform vec3 uCam, uKD[3]; uniform float uSeed; ${BLADE_GLSL} ${NOISE}
  float sh(sampler2D t, mat4 m, vec3 p){ vec4 q = m*vec4(p, 1.); if (q.x < .01 || q.x > .99 || q.y < .01 || q.y > .99 || q.z > 1.) return 1.; return step(q.z - .002, unpackRGBAToDepth(texture2D(t, q.xy))); }
  float hg(float c, float g){ return (1. - g*g)/pow(1. + g*g - 2.*g*c, 1.5)*.25; }
  void main(){
    float z = texture2D(tD, vUv).x; vec4 w4 = uInv*vec4(vUv*2. - 1., z*2. - 1., 1.); vec3 wp = w4.xyz/w4.w, rd = wp - uCam; float far = length(rd); rd /= far; float mx = min(far, 26.);
    float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy + uSeed*5.588, vec2(.06711056, .00583715))));
    vec3 acc = vec3(0.); float T = 1.; const int N = 22; float prev = 0.;
    vec3 ph; for (int i = 0; i < 3; i++) ph[i] = hg(dot(rd, uKD[i]), .62) + .05;
    for (int i = 0; i < N; i++){
      float u = (float(i) + jit)/float(N), t = mx*u*u*.75 + mx*u*.25, ds = t - prev; prev = t; vec3 p = uCam + rd*t;
      float n = n3(p*vec3(.55, .9, .55) + vec3(uTime*.12, -uTime*.05, uTime*.07)); n = n*.65 + .35*n3(p*2.1 - vec3(0., uTime*.16, 0.));
      float low = exp(-max(p.y, 0.)*1.1), r = length(p.xz), den = (.010 + .085*low*smoothstep(.38, .8, n) + .030*smoothstep(8., 16., r))*(.45 + 1.1*n);
      vec3 L = vec3(.16, .40, 1.)*(ph.x*sh(uSM0, uSMx[0], p) + ph.y*sh(uSM1, uSMx[1], p) + ph.z*sh(uSM2, uSMx[2], p))*.60;
      L += vec3(1., .26, .05)*(.05 + .75*smoothstep(7., 15., r))*exp(-max(p.y + .4, 0.)*.55)*.55 + vec3(.004, .010, .026);
      for (int b = 0; b < ${NB}; b++){ if (uBC[b].x + uBC[b].y + uBC[b].z < .001) continue; vec3 a = uBA[b] - p, ab = uBB[b] - uBA[b]; vec3 q = a + ab*clamp(-dot(a, ab)/dot(ab, ab), 0., 1.); L += uBC[b]*.11/(dot(q, q) + .03); }
      float e = exp(-den*ds); acc += T*(1. - e)*L; T *= e;
    }
    gl_FragColor = vec4(acc, T);
  }`, VP);
  const CP = {tC:{value:null}, tD:{value:null}, tV:{value:null}, uVS:{value:new THREE.Vector2()}, uNF:{value:new THREE.Vector2()}};
  const comp = mk(`uniform sampler2D tC, tD, tV; uniform vec2 uVS, uNF; float lz(float z){ return uNF.x*uNF.y/(uNF.y - z*(uNF.y - uNF.x)); }
  void main(){ float d = lz(texture2D(tD, vUv).x); vec4 s = vec4(0.); float ws = 0.;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++){ vec2 u = (floor(vUv*uVS) + .5 + vec2(x, y))/uVS; float e = lz(texture2D(tD, u).x), w = exp(-float(x*x + y*y)*.3)/(.02 + abs(e - d)/d); s += texture2D(tV, u)*w; ws += w; }
    s /= ws; vec3 c = texture2D(tC, vUv).rgb; gl_FragColor = vec4(min(c, vec3(60.))*s.a + s.rgb, 1.); }`, CP);
  const DP = {tC:{value:null}, uPx:{value:new THREE.Vector2()}, uFirst:{value:0}};
  const down = mk(`uniform sampler2D tC; uniform vec2 uPx; uniform float uFirst; vec3 s(vec2 o){ vec3 c = texture2D(tC, vUv + o*uPx).rgb; if (uFirst > .5){ float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.5, 2.2, l); c /= 1. + l*.03; } return c; }
  void main(){ vec3 c = s(vec2(0.))*.25; c += (s(vec2(1., 1.)) + s(vec2(-1., 1.)) + s(vec2(1., -1.)) + s(vec2(-1., -1.)))*.125; c += (s(vec2(2., 0.)) + s(vec2(-2., 0.)) + s(vec2(0., 2.)) + s(vec2(0., -2.)))*.0625; gl_FragColor = vec4(c, 1.); }`, DP);
  const UP = {tC:{value:null}, tB:{value:null}, uPx:{value:new THREE.Vector2()}, uK:{value:1}};
  const upm = mk(`uniform sampler2D tC, tB; uniform vec2 uPx; uniform float uK; void main(){ vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(tC, vUv + vec2(x, y)*uPx).rgb*(x == 0 ? 2. : 1.)*(y == 0 ? 2. : 1.)/16.; gl_FragColor = vec4(texture2D(tB, vUv).rgb + c*uK, 1.); }`, UP);
  const FP = {tC:{value:null}, tB:{value:null}, uPx:{value:new THREE.Vector2()}, uT:{value:0}};
  // the print: soft lens, halation, filmic curve, cold shadows / warm highlights, vignette, grain
  const film = mk(`uniform sampler2D tC, tB; uniform vec2 uPx; uniform float uT; ${NOISE}
  vec3 aces(vec3 x){ return clamp(x*(2.51*x + .03)/(x*(2.43*x + .59) + .14), 0., 1.); }
  void main(){ vec2 q = vUv - .5; float r2 = dot(q, q); vec2 ca = q*r2*.006;
    vec3 c = vec3(texture2D(tC, vUv + ca).r, texture2D(tC, vUv).g, texture2D(tC, vUv - ca).b);
    vec3 sf = (texture2D(tC, vUv + uPx).rgb + texture2D(tC, vUv - uPx).rgb + texture2D(tC, vUv + uPx*vec2(1., -1.)).rgb + texture2D(tC, vUv - uPx*vec2(1., -1.)).rgb)*.25; c = mix(c, sf, .3);
    vec3 b = texture2D(tB, vUv).rgb; c += b*vec3(.12, .095, .095); c *= 1. - r2*.85; c = aces(c*.74); c = mix(c, c*c*(3. - 2.*c), .75);
    float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, .94); c = mix(c, c*vec3(1.05, 1., .93), smoothstep(.3, .9, l)); c = max(c, vec3(.0)) + vec3(.004, .006, .011)*(1. - l);
    c = pow(c, vec3(1./2.2)); vec2 gp = gl_FragCoord.xy; float g = h31(vec3(gp, uT)) + h31(vec3(floor(gp*.5), uT + 7.)) - 1.; c += g*.034*(1. - .6*l); gl_FragColor = vec4(c, 1.); }`, FP);

  const sets = new Map(); let scale = 1, dpr = 1, slow = 0, seed = 0;
  function targets(w, h){
    const key = w + 'x' + h; let t = sets.get(key); if (t) return t;
    if (sets.size > 1){ for (const s of sets.values()) s.all.forEach(r => r.dispose()); sets.clear(); }
    const o = {type:THREE.HalfFloatType, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, depthBuffer:false}, all = [], R = (a, b, x) => { const r = new THREE.WebGLRenderTarget(Math.max(1, a|0), Math.max(1, b|0), {...o, ...x}); all.push(r); return r; };
    const main = R(w, h, {depthBuffer:true, samples:4}); main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    t = {all, main, vol:R(w/3, h/3, {minFilter:THREE.NearestFilter, magFilter:THREE.NearestFilter}), hdr:R(w, h), dn:[], up:[]}; for (let i = 1; i <= 6; i++){ t.dn.push(R(w >> i, h >> i)); t.up.push(R(w >> i, h >> i)); }
    sets.set(key, t); return t;
  }
  // x, y, w, h in CSS pixels (a half of the screen in split screen)
  function render(x, y, w, h){
    if (!envDone && renderer.getContext()) captureEnv();
    const W = Math.max(64, Math.round(w*dpr*scale)), H = Math.max(64, Math.round(h*dpr*scale)), t = targets(W, H);
    renderer.setScissorTest(false); renderer.setRenderTarget(t.main); renderer.render(scene, camera);
    keys.forEach((l, i) => { VP['uSM' + i].value = l.shadow.map ? l.shadow.map.texture : null; VP.uSMx.value[i].copy(l.shadow.matrix); });
    VP.tD.value = t.main.depthTexture; VP.uInv.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); VP.uCam.value.setFromMatrixPosition(camera.matrixWorld); VP.uSeed.value = seed = (seed + 1)%8; pass(haze, t.vol);
    CP.tC.value = t.main.texture; CP.tD.value = t.main.depthTexture; CP.tV.value = t.vol.texture; CP.uVS.value.set(t.vol.width, t.vol.height); CP.uNF.value.set(camera.near, camera.far); pass(comp, t.hdr);
    let src = t.hdr; t.dn.forEach((d, i) => { DP.tC.value = src.texture; DP.uPx.value.set(1/src.width, 1/src.height); DP.uFirst.value = i ? 0 : 1; pass(down, d); src = d; });
    for (let i = t.dn.length - 2; i >= 0; i--){ UP.tC.value = src.texture; UP.tB.value = t.dn[i].texture; UP.uPx.value.set(1/src.width, 1/src.height); UP.uK.value = 0.85; pass(upm, t.up[i]); src = t.up[i]; }
    FP.tC.value = t.hdr.texture; FP.tB.value = src.texture; FP.uPx.value.set(0.6/W, 0.6/H); FP.uT.value = (performance.now()*0.024|0)%97;
    renderer.setRenderTarget(null); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true); quad.material = film; renderer.render(qs, qc); renderer.setScissorTest(false);
  }
  const flashV = U.uFlash.value;
  return {render,
    resize(){ dpr = renderer.getPixelRatio(); },
    // once per frame: time, shadow area follows the duel, and drop the resolution if this computer can't keep up
    frame(dt, centre){
      U.uTime.value = (performance.now()/1000)%3600; flashV.multiplyScalar(Math.exp(-dt*14)); for (const [m, s] of spinners) m.rotation.z += s*dt;
      keys.forEach(l => { l.target.position.copy(centre); l.position.copy(centre).addScaledVector(l.userData.d, 12); });
      if (document.hidden || dt <= 0 || FILM.fixed) return; slow = slow*0.97 + dt*0.03;
      if (slow > 1/42 && scale > 0.4 && performance.now() > (render.next || 4000)){ scale = Math.max(0.4, scale*0.85); render.next = performance.now() + 1500; slow = 1/60; }
    },
    setBlades(list){ for (let i = 0; i < NB; i++){ const b = list[i]; if (b){ U.uBA.value[i].copy(b.a); U.uBB.value[i].copy(b.b); U.uBC.value[i].set(b.c.r, b.c.g, b.c.b); } else U.uBC.value[i].set(0, 0, 0); } },
    flash(p, k, c){ U.uFlashP.value.set(...p); flashV.set(1, .75, .5).lerp(v3(c.r, c.g, c.b), .3).multiplyScalar(k); },
    get scale(){ return scale; }, get sets(){ return sets; }};
}
return {DECK_R, filmMat, decode, makeBody, poseBody, removeBody, create, MODELS, fixed:false};
})();
