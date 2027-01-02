// Standoff: the cowboy game mode. Same site, same phones, same fighters and hall as the saber duel; index.html
// switches to this file's code while GUN is true. (Everything here runs after index.html has loaded, so it can use its names.)
//
// A round: 1. 'ready'   everyone holds their phone down at their side, still. (First time: sight along the phone's edge at the enemy's head and tap Calibrate.)
//          2. 'steady'  the ref says Steady, then waits 5 to 20 seconds. Raising the gun now is a misfire, and the round starts again.
//          3. 'fire'    raise, aim, tap. One shot each. Head or chest wins; anywhere else they survive the round.
// Draw times are measured on each player's own screen, so a slow connection doesn't decide who was first.
const SO = (() => {
const DIST = 3.4, FOV = 40, FOV_UP = 35, AIM_Y = 1.56;        // how far from the middle each player stands; the view, and zoomed in with the gun up; the middle of the picture is the enemy's head, so it stays put while the view zooms
const DOWN = -0.8, UPISH = -0.5;                              // how far down the phone points (-1 = straight down): holstered / raised
const BOOTS = (AIM_Y - 0.06)/(2*DIST - 0.1);                  // how far below the head the boots are in the picture (as a slope). Calibrated by sighting along the phone's edge at the enemy's head and then at their boots: the first says where the middle is, the second how far the phone turns to cross the picture, which depends on the screen and where you stand
const LIMIT = 8, STILL = 0.8;                                 // seconds to shoot after FIRE; seconds to hold still at your side
const PARTS = {head:0.135, neck:0.09, upperTorso:0.19, lowerTorso:0.15, shoulderR:0.09, shoulderL:0.09};
const VITAL = {head:1, neck:1, upperTorso:1};
const Q = {ph:'ready', t:0, id:0, wait:0, fireT:0, pend:[], endT:0};
const L = {fireSeen:0, bigT:0, big:'', shots:{}, kill:null, replayAt:0, phone:{}};      // this screen's own state (also on a guest)
const nearV = (a, b, u) => norm(lerpV(a, b, u));
const halves = () => gameMode === 'split' && role === 'solo';      // only split screen asks for the boots too. With the whole picture it is one tap at the head and the aim turns 1:1 (the owner's way: leave it)
const lined = () => !!phone.g0 && !!phone.sg;
const live = () => role === 'guest' ? latestSnap && latestSnap.so : Q;

// ---- choosing the mode ---------------------------------------------------------------------------------------
function set(mode, quiet){      // 'saber', 'gun' (Standoff) or 'range' (true and false work too)
  // (table tennis lines the phone up its own way, so it is asked for again)
  if (mode === 'tennis' || mode === 'box') mode = 'saber';      // two games that were taken out; a browser may still remember them
  const was = GUN, wasR = RANGE; const wasS = SPORT; RANGE = mode === 'range'; SPORT = SP.NAMES[mode] ? mode : ''; if ((wasS === 'pong') !== (SPORT === 'pong')) for (const sl of [1, 2, 3]) withSlot(sl, () => { phone.g0 = null; phone.re = false; }); const on = GUN = !!mode && mode !== 'saber' && !SPORT; if (!quiet) store.set('saber.mode', modeNow());
  if (SPORT !== wasS) phoneOff();
  document.body.classList.toggle('gun', on); document.body.classList.toggle('range', RANGE); document.body.classList.toggle('sport', !!SPORT);
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('sel', b.dataset.mode === modeNow()));
  const hp = document.getElementById('homeSub'); if (hp && !hash.get('join')) hp.textContent = SPORT ? 'A first try, in the saber hall' : RANGE ? 'Bottles, melons and steel' : on ? 'Shoot when the ref says fire' : '';
  const t = (id, a, b) => { const el = document.getElementById(id); if (el) el.textContent = on ? a : b; }; t('hPC', 'Use phone as gun', 'Use phone as saber'); t('hPCt', 'Your phone is the gun', 'Your phone is the saber'); if (!hash.get('join')) t('hPlay', RANGE ? 'Shoot' : 'Fight', SPORT ? 'Play' : 'Fight'); if (SPORT){ t('hPC', '', 'Use phone as controller'); t('hPCt', '', 'Your phone is the controller'); }
  document.querySelectorAll('[data-title]').forEach(e => { e.innerHTML = SPORT ? {pong:'Table<br> Tennis', bowl:'Bowling'}[SPORT] : RANGE ? 'The<br> Range' : on ? 'Standoff' : 'Saber<br> Duel'; });
  if (was !== on) L.phone = {};
  if (wasR && !RANGE) hide();
  if (typeof film !== 'undefined' && film){ film.look(on); film.range(RANGE); figLoad(); }
}
const modeNow = () => SPORT || (RANGE ? 'range' : GUN ? 'gun' : 'saber'), MODES = [['saber', 'Saber duel'], ['gun', 'Standoff'], ['range', 'Range'], ...Object.entries(SP.NAMES)], LINKS = {gun:'standoff', range:'range', pong:'tabletennis', bowl:'bowling'};      // LINKS: …/#standoff and so on open straight in that game
const linked = h => h.has('aimtest') ? 'gun' : Object.keys(LINKS).find(m => h.has(LINKS[m]));
const pickRow = () => `<div class="modes">${MODES.map(([m, n]) => `<button data-mode="${m}" class="${m === modeNow() ? 'sel' : ''}">${n}</button>`).join('')}</div>`;
function pick(mode){
  mode = mode === true ? 'gun' : mode || 'saber';
  if (role === 'guest'){ pushMsg('The player who invited you picks the game.'); messages.push({s:'The player who invited you picks the game.', t:performance.now()}); return; }
  if ((mode === 'range' || SP.NAMES[mode]) && role === 'host'){ pushMsg('That game is for one player. Leave the match to go there.'); return; }
  if (L.test || (m => m && m !== mode)(linked(new URLSearchParams(location.hash.slice(1))))) history.replaceState(null, '', location.pathname + location.search);      // they chose another game than the link's: a refresh keeps it
  if (L.test) testOff(); else if (mode === modeNow()) return;
  if (REPLAY) stopReplay(); if (typeof CR !== 'undefined' && CR.active) crStop();
  lobbyRelease(); LB.state = 'idle'; set(mode);
  if (gameMode === 'practice' || gameMode === 'calib' || gameMode === 'range' || RANGE || SPORT) gameMode = 'duel';
  if (film){ matchReset(); goreClear(); resetRound(); }
  if (document.getElementById('qr') && !document.getElementById('sGo')) document.getElementById('bPhone').click();      // redraw the window with the code
}

// ---- the round (host or solo) --------------------------------------------------------------------------------
function reset(){
  if (RANGE){ Q.ph = 'ready'; Q.pend = []; AIM.t = 0; return RG.reset(); }
  Object.assign(Q, {ph:'ready', t:0, id:Q.id + 1, wait:5 + Math.random()*15, fireT:0, pend:[], endT:0}); READY.on = false;
  for (const F of fighters){ F.gu = 0; F.gx = F.gy = 0; F.kick = 0; F.jam = F.fired = F.rdy = false; F.rdyT = 0; F.sn = null; F.saber.on = false; F.bd = V(0, -1, 0); }
  AIM.t = 0; if (L.test) Q.ph = 'test';
}
const AIM = {t:0};
function aiCtrl(F, dt){
  const k = AI.skill, c = {have:1, hs:1, el:-1, tx:0, ty:0, n:0, rt:0};
  if (Q.ph !== 'fire'){ AIM.t = 0; return c; }
  if (!AIM.t){ const sd = 0.36 - 0.25*k, g = () => (Math.random() + Math.random() + Math.random() - 1.5)*1.15;
    AIM.t = 1.35 - 0.7*k + Math.random()*0.35; AIM.x = g()*sd/(2*DIST); AIM.y = (g()*sd - 0.3)/(2*DIST); AIM.r = 0.34 - 0.12*k; }
  const t = Q.t; c.el = t > AIM.t - AIM.r ? -0.1 : -1; c.tx = AIM.x; c.ty = AIM.y;
  if (t >= AIM.t){ c.n = 1; c.rt = AIM.t*1000; }
  return c;
}
// where the player's eye is, and the way they look (matches the first-person camera)
function sight(F){
  const O = foeOf(F), e0 = F.pose[0], c = V(O.pos.x, AIM_Y, O.pos.z), h = norm(V(c.x - e0.x, 0, c.z - e0.z)), eye = add(e0, add(mul(h, 0.06), V(0, 0.03, 0)));
  const f = norm(sub(c, eye)), r = norm(cross(f, UP)); return {eye, f, r, u:cross(r, f)};
}
const rayOf = (F, tx, ty) => { const s = sight(F); return {o:s.eye, d:norm(add(s.f, add(mul(s.r, tx), mul(s.u, ty))))}; };
// the first body part on the line, if any: the one the line goes deepest into
function hitTest(O, ray){
  const end = add(ray.o, mul(ray.d, 30)); let best = null;
  const tryPart = (part, d, r, at) => { const k = d/r; if (k < 1 && (!best || k < best.k)) best = {k, part, ...at}; };
  { const h = ptSeg(O.pts[0], ray.o, end); tryPart('head', h.d, PARTS.head, {a:1, b:0, t:0.95, p:h.c || add(ray.o, mul(ray.d, h.t*30))}); }
  for (const s of O.sticks){ if (s.part === 'neck') { /* small, sits between head and chest */ }
    const q = segSeg(ray.o, end, O.pts[s.a], O.pts[s.b]); tryPart(s.part, q.d, PARTS[s.part] || partR(s.part) + 0.035, {a:s.a, b:s.b, t:q.t, p:q.c1}); }
  return best;
}
const partName = p => p === 'head' ? 'head' : PART_NAME[p] || p;
function line(F){      // what the gun points at right now
  const O = foeOf(F), ray = rayOf(F, F.gx, F.gy), hit = O.alive ? hitTest(O, ray) : null, far = hit ? hit.p : add(ray.o, mul(ray.d, 24));
  if (!hit && far.y < 0.02 && ray.d.y < 0){ const t = -ray.o.y/ray.d.y; Object.assign(far, add(ray.o, mul(ray.d, t))); }
  return {O, ray, hit, far};
}
function shoot(F, c){
  const {O, ray, hit, far} = line(F), m = muzzle(F);
  F.fired = true; F.kick = 1; F.rt = clamp(+c.rt || 0, 0, 20000);
  const v = !!(hit && VITAL[hit.part]);
  pushEv({k:'gs', f:F.idx, m:P3(m), h:P3(far), hit:hit ? 1 : 0, v:v ? 1 : 0, rt:Math.round(F.rt)});
  if (v) Q.pend.push({F, O, rt:F.rt, hit, d:ray.d, at:performance.now()});
  else if (hit){ mark(O, hit, ray.d); pushMsg(`${O.name} is hit in the ${partName(hit.part)} and survives.`); }
  else pushMsg(`${F.name} misses!`);
}
function mark(O, hit, d){ addWound(O, hit.a, hit.b, clamp(hit.t, 0.02, 0.98), mul(d, -1), BASE_STICKS.some(s => s[2] === hit.part) ? hit.part : 'neck', 'stab'); gore(hit.p, d, 14, 1); }
const grace = () => role === 'host' ? 250 : gameMode === 'split' ? 60 : 0;      // a moment for a quicker shot that is still on its way
function settle(){
  if (!Q.pend.length) return; const now = performance.now(), first = Q.pend[0];
  if (now - first.at < grace() && !fighters.every(F => F.fired || F.jam)) return;
  const w = Q.pend.sort((a, b) => a.rt - b.rt)[0], O = w.O, d = w.d; Q.pend = []; Q.ph = 'done';
  mark(O, w.hit, d); kill(O, `was shot in the ${partName(w.hit.part)}`); DEATH_SLOW.at = 0;
  for (const p of O.pts){ const k = 0.004 + 0.007*clamp(1 - dist(p, w.hit.p)/0.6, 0, 1); p.px -= d.x*k; p.pz -= d.z*k; }
  if (over) over.r += ` · ${w.F.name} drew in ${(w.rt/1000).toFixed(2)} s`;
  pushEv({k:'gk', f:O.idx, s:w.F.idx, rt:Math.round(w.rt), ort:O.fired ? Math.round(O.rt) : -1});
}
function nobody(why){
  Q.ph = 'done'; const m = matchOn() && MATCH.ph === 'match';
  over = {t:m ? `ROUND ${MATCH.wins[0] + MATCH.wins[1] + 1}: NOBODY WINS` : 'NOBODY WINS', r:why, at:performance.now()};
}
function step(dt, ctrls){
  if (RANGE) return RG.step(dt, ctrls);
  if (!(dt > 0)) return;
  gameTime += dt; stepCount++; const ratio = lastSdt > 0 ? dt/lastSdt : 1; lastSdt = dt; Q.t += dt;
  const C = L.test ? testCtrls(ctrls) : fighters.map(F => isAI(F.idx) ? aiCtrl(F, dt) : ctrls[F.idx] || {}), up = c => c.have && c.el > UPISH;
  if (Q.ph === 'ready'){
    fighters.forEach((F, i) => { F.rdyT = C[i].hs ? F.rdyT + dt : 0; F.rdy = F.rdyT > STILL; });
    const covered = role === 'solo' && !modal.hidden && !document.getElementById('qr');
    if (Q.t > 1.6 && !covered && fighters.every(F => F.rdy)){
      Q.ph = 'steady'; Q.t = 0; pushEv({k:'gy'});
      if (matchOn() && MATCH.ph === 'warmup'){ MATCH.ph = 'match'; MATCH.wins = [0, 0]; pushMsg('Best of 7: first to 4 round wins.'); }
    }
  } else if (Q.ph === 'steady' || Q.ph === 'fire'){
    fighters.forEach((F, i) => { if (!F.jam && !F.fired && (C[i].jm === Q.id || (Q.ph === 'steady' && role !== 'host' && up(C[i])))){ F.jam = true; pushEv({k:'gj', f:F.idx}); } });
    const early = fighters.filter(F => F.jam);
    if (early.length){ Q.pend = []; Q.ph = 'done'; over = {t:'MISFIRE', r:`${early.map(F => F.name).join(' and ')} drew too early`, at:performance.now() - 900}; }      // no shot, no point: the round starts again
    else if (Q.ph === 'steady' && Q.t > Q.wait){ Q.ph = 'fire'; Q.t = 0; pushEv({k:'gf'}); }
  }
  for (const F of fighters){
    if (!F.alive){ updateSaber(F, null, dt); computePose(F); continue; }
    const c = C[F.idx], O = foeOf(F), d = sub(O.pos, F.pos); d.y = 0; F.fwd = norm(d);
    if (F.sn === null && c.have) F.sn = +c.n || 0;
    // the arm follows the phone up; the barrel then points where they aim
    const want = c.have ? clamp((c.el + 0.85)/0.5, 0, 1) : 0, k = 1 - Math.exp(-dt*24); F.gu += (want - F.gu)*k; F.kick *= Math.exp(-dt*7);
    F.gx += ((+c.tx || 0) - F.gx)*(1 - Math.exp(-dt*45)); F.gy += ((+c.ty || 0) - F.gy)*(1 - Math.exp(-dt*45));
    F.saber.hand = c.lh ? 9 : 6; hold(F); computePose(F); hold(F);
    if (c.have && F.sn !== null && c.n > F.sn){ F.sn = +c.n;
      if (Q.ph === 'fire' && !F.fired && !F.jam){ F.gx = clamp(+c.tx || 0, -1.2, 1.2); F.gy = clamp(+c.ty || 0, -0.8, 0.8); F.gu = Math.max(F.gu, 0.9); hold(F); shoot(F, c); }
      else if (L.test){ F.gx = +c.tx || 0; F.gy = +c.ty || 0; hold(F); testShot(F); } }
  }
  settle();
  if (Q.ph === 'fire' && !Q.pend.length){
    if (fighters.every(F => F.fired || F.jam)){ Q.endT += dt; if (Q.endT > 1) nobody('Both players survive'); }
    else if (Q.t > LIMIT) nobody('Nobody finished it in time');
  }
  for (const F of fighters) bodyStep(F, dt, ratio);
}
// put the hand, the grip and the barrel where the arm has got to
function hold(F){
  const s = F.saber, side = s.hand === 6 ? 1 : -1, B = basisOf(F), u = F.gu*F.gu*(3 - 2*F.gu), o = F.pos, W = (x, y, z) => toWorld(B, o, V(x, y, z));
  const eye = F.pose[0] || W(0, 1.56, 0.04), S = F.pose[1] ? sight(F) : {f:B.f, r:B.r, u:UP}, kick = F.kick*0.42;
  const aim = norm(add(S.f, add(mul(S.r, F.gx), mul(S.u, F.gy + kick)))), down = norm(add(mul(B.f, 0.12), V(0, -1, 0)));
  const bd = u < 0.02 ? down : norm(add(add(mul(down, Math.cos(u*Math.PI/2)), mul(B.f, 0.55*Math.sin(u*Math.PI))), mul(aim, Math.sin(u*Math.PI/2))));
  const hip = W(side*0.315, 0.77, 0.06), up = add(add(eye, mul(aim, 0.44)), add(mul(S.r, side*0.13), V(0, -0.15 + F.kick*0.03, 0)));
  s.h = lerpV(hip, up, u); const sh = F.pose[s.hand === 6 ? 4 : 7]; if (sh){ const off = sub(s.h, sh); if (len(off) > REACH) s.h = add(sh, mul(norm(off), REACH)); }
  // the fist closes round the grip, which leans back from the barrel
  const top = norm(add(mul(B.f, -bd.y), mul(UP, Math.max(0.02, dot(bd, B.f))))), g = norm(sub(top, mul(bd, dot(top, bd))));
  F.bd = bd; F.gt = g; s.d = norm(add(g, mul(bd, 0.28))); s.v = V(); s.dv = V();
}
const muzzle = F => add(add(F.saber.h, mul(F.bd, 0.30)), mul(F.gt, 0.075));

// what everyone's screen needs to know
const snap = () => RANGE ? RG.snap() : ({ph:Q.ph, id:Q.id, j:fighters.map(F => F.jam ? 1 : 0), sh:fighters.map(F => F.fired ? 1 : 0), rd:fighters.map(F => F.rdy ? 1 : 0)});
const snapGun = F => RANGE && F.idx === 0 ? {g:1, rf:1, b:P3(F.bd || V(0, 0, -1)), t:P3(F.gt || UP), u:1, x:0, y:0} : ({g:1, b:P3(F.bd || V(0, -1, 0)), t:P3(F.gt || V(0, 0, 1)), u:r3(F.gu || 0), x:r3(F.gx || 0), y:r3(F.gy || 0)});

// ---- the phone as a gun (runs on the screen it is connected to) ------------------------------------------------
// ---- the aim test: split screen without a duel. A laser shows where each gun points, and the bullets are slow enough to see.
// One phone is enough: it plays either half (Other side, on the phone) while the other half plays itself. #aimtest opens it.
const TS = {bul:[], las:[], t:0, k:0, n:0, on:[0, 0]}, two = () => withSlot(2, usingPhone);
const SPOTS = [[0, 0], [0, -.035], [.045, -.01], [-.02, -.075], [0, -.15], [-.06, .015]];      // what the half that plays itself aims at
function testOn(){ L.test = true; L.side = 0; TS.bul.length = 0; gameMode = 'split'; matchReset(); resetRound(); pushMsg('Aim test. Pick any game in the menu to leave.'); }
function testOff(){ L.test = false; if (gameMode === 'split') gameMode = 'duel'; matchReset(); resetRound(); }
function testCtrls(c){
  const a = c[0] || {}, side = two() ? 0 : L.side, C = [], who = two() + '|' + side; if (TS.who !== who){ TS.who = who; TS.bul.length = 0; for (const F of fighters) F.sn = null; }      // someone else has this gun now: count its shots afresh
  C[side] = a; C[1 - side] = two() ? c[1] || {} : testSelf();
  TS.on = [0, 1].map(i => i !== side && !two() ? 1 : withSlot(i === side ? 1 : 2, () => usingPhone() && lined()) ? 1 : 0); return C;
}
function testSelf(){
  const now = performance.now()/1000; if (!TS.t || now - TS.t > 3.2){ TS.t = now; TS.from = SPOTS[TS.k % SPOTS.length]; TS.k++; TS.shot = false; } const q = now - TS.t, to = SPOTS[TS.k % SPOTS.length], e = clamp(q/1.4, 0, 1), s = e*e*(3 - 2*e);
  if (q > 2 && !TS.shot){ TS.shot = true; TS.n++; } return {have:1, hs:0, el:-0.1, tx:TS.from[0] + (to[0] - TS.from[0])*s, ty:TS.from[1] + (to[1] - TS.from[1])*s, n:TS.n, rt:0};
}
function testShot(F){
  const l = line(F), m = muzzle(F); F.kick = .5; sfxShot(.5); flash(P3(m), P3(add(m, mul(F.bd, .05))), .6);
  TS.bul.push({f:F.idx, at:performance.now(), m, h:l.far, part:l.hit ? partName(l.hit.part) : 'miss', v:!!(l.hit && VITAL[l.hit.part])}); if (TS.bul.length > 14) TS.bul.shift();
  withSlot(two() ? F.idx + 1 : F.idx === L.side ? 1 : 0, () => { lastBuzz = 0; buzzPhone(0, 'hit', .6); });
}
const SPEED = 9;      // metres a second, for the bullets in the test
function testParts(){
  if (TS.g) return TS; const g = TS.g = new THREE.Group(), bm = (c, o = 1, top) => new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:o, depthWrite:false, depthTest:!top, fog:false}), put = (geo, m, r) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = r; g.add(o); return o; };
  const ball = new THREE.SphereGeometry(1, 16, 12), rod = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, .5, 0).rotateX(Math.PI/2);
  for (let i = 0; i < 2; i++) TS.las.push({beam:put(rod, bm(0xff1208, .55), 8), halo:put(ball, bm(0xff1208, .30, 1), 9), dot:put(ball, bm(0xff2a18, 1, 1), 10)});
  TS.mesh = Array.from({length:14}, () => ({shell:put(ball, bm(0xffc040, 1), 11), tail:put(rod, bm(0xffa030, .55), 8), spot:put(ball, bm(0x14100c, 1, 1), 9)})); scene.add(g); return TS;
}
function testDraw(me){      // once for each half, after its camera is in place
  const p = testParts(), now = performance.now(); p.g.visible = !!L.test; if (!L.test) return;
  const rod = (o, a, b, r) => { o.position.set(a.x, a.y, a.z); o.scale.set(r, r, Math.max(.001, dist(a, b))); o.lookAt(b.x, b.y, b.z); }, away = q => camera.position.distanceTo(v3t.set(q.x, q.y, q.z));
  p.las.forEach((l, i) => { const on = i === me && TS.on[i] && fighters[i] && fighters[i].gu > .9; l.beam.visible = l.dot.visible = l.halo.visible = !!on; if (!on) return; const F = fighters[i], q = line(F).far, k = away(q); rod(l.beam, muzzle(F), q, .0035); for (const [o, r] of [[l.dot, .0034], [l.halo, .0075]]){ o.position.set(q.x, q.y, q.z); o.scale.setScalar(k*r); } });
  p.mesh.forEach((o, i) => { const b = TS.bul[i], D = b ? dist(b.m, b.h) : 0, s = b ? (now - b.at)/1000*SPEED : 0, fly = !!b && s < D, hit = !!b && !fly && now - b.at < 7000; o.shell.visible = o.tail.visible = fly; o.spot.visible = hit && b.f === me;
    if (fly){ const d = norm(sub(b.h, b.m)), q = add(b.m, mul(d, s)); o.shell.position.set(q.x, q.y, q.z); o.shell.scale.set(.016, .016, .034); o.shell.lookAt(b.h.x, b.h.y, b.h.z); rod(o.tail, add(b.m, mul(d, Math.max(0, s - .7))), q, .007); }
    if (hit){ o.spot.position.set(b.h.x, b.h.y, b.h.z); o.spot.scale.setScalar(away(b.h)*.0042); if (!b.rung){ b.rung = true; tone(b.part === 'miss' ? 160 : b.v ? 880 : 520, b.part === 'miss' ? 90 : b.v ? 860 : 500, .25, .18); } } });
}
const v3t = new THREE.Vector3();
function testHud(c, me, big, small, Wd, Hd, u){
  const side = two() ? me : L.side, mine = two() || me === side, slot = two() ? me + 1 : 1, F = fighters[me]; if (!F) return;
  if (mine && !withSlot(slot, usingPhone)){ small('Connect your phone to aim here', Hd*.14); return; }
  if (mine && !TS.on[me]) return calHud(slot, me, big, small, Hd, u);
  const l = line(F).hit, last = TS.bul.filter(b => b.f === me && b.rung).pop(); small(`${mine ? 'Laser on' : 'Plays by itself. Laser on'}: ${l ? partName(l.part) : 'nothing'}`, Hd*.14); if (last) small(`Last bullet: ${last.part}`, Hd*.14 + 26);
}

const wrap = a => a - 2*Math.PI*Math.round(a/(2*Math.PI));
function read(){      // where this phone points: heading and height, in radians
  const R = phoneNow(), y = R.y; return {yaw:Math.atan2(y.x, y.y), pitch:Math.asin(clamp(y.z, -1, 1)), el:y.z};
}
function ctrl(){
  if (RANGE) return RG.ctrl();
  const S = live(), T = curSlot === 1 && TOUCH.on && !usingPhone();
  if (T){ const t = L.tap || {n:0, tx:0, ty:0, rt:0}; return {g:1, have:1, hs:1, el:S && S.ph === 'fire' && t.id === S.id ? -0.1 : -1, tx:r3(t.tx), ty:r3(t.ty), n:t.n, rt:t.rt, jm:L.tapJam, lh:lefty}; }
  if (!usingPhone()) return {g:1, have:0, lh:lefty};
  const p = read(), c = phone.g0, raised = p.el > UPISH;
  if (S && S.ph === 'steady' && raised && L.fireSeen !== S.id) phone.jm = S.id;      // up before this screen said FIRE
  const g = phone.shot || {n:0, rt:0}, held = g.at && performance.now() - g.at < 160;       // the tap nudges the phone: keep the aim it had at the tap
  const ok = lined(), tx = ok ? clamp(Math.tan(clamp(wrap(p.yaw - c.yaw), -1, 1))*phone.sg, -1.5, 1.5) : 0, ty = ok ? clamp(Math.tan(clamp(p.pitch - c.pitch, -1, 1))*phone.sg, -1, 1) : c ? -BOOTS : 0;      // (while lining up, the gun shows where to point)
  return {g:1, have:1, hs:ok && p.el < DOWN && len(phone.av || V()) < 1.2 ? 1 : 0, el:r3(p.el), tx:r3(held ? g.tx : tx), ty:r3(held ? g.ty : ty), n:g.n, rt:g.rt, jm:phone.jm, lh:lefty};
}
function unline(){ phone.g0 = null; phone.sg = 0; phone.re = phone.rk = false; phone.bad = 0; }
function lineUp(p){      // the enemy's head first, then their boots
  if (p.el <= UPISH) return; if (!halves()){ phone.g0 = p; phone.sg = 1; phone.bad = 0; }
  else if (!phone.g0){ phone.g0 = p; phone.sg = 0; phone.bad = 0; }
  else { const a = Math.tan(clamp(phone.g0.pitch - p.pitch, -1, 1)); if (!(a > .03) || Math.abs(wrap(p.yaw - phone.g0.yaw)) > Math.max(.10, a)){ phone.bad = 1; buzzPhone(0, 'parry', .6); return; } phone.sg = clamp(BOOTS/a, .25, 6); phone.bad = 0; }
  phone.shot = {...(phone.shot || {n:0, rt:0}), at:0}; buzzPhone(0, 'hit', 0.6); if (role !== 'guest') sfxClick();
}
function phoneShot(again, cal){      // a tap on the phone (again: on its second button; cal: on the white one)
  if (RANGE) return RG.phoneShot(again);
  if (L.test){ if (!usingPhone() || curSlot > 2) return; const p = read(); if (again && curSlot === 1 && !two()){ L.side = 1 - L.side; unline(); for (const F of fighters) F.sn = null; return; } if (!lined()) return lineUp(p); if (cal) return unline(); if (p.el <= UPISH) return; const c = ctrl(); phone.shot = {n:((phone.shot || {}).n || 0) + 1, rt:0, tx:c.tx, ty:c.ty, at:performance.now()}; return; }
  if (REPLAY){ if (REPLAY.gun){ L.skipAt = performance.now(); stopReplay(); } return; }      // skips the replay
  if (L.replayAt || performance.now() - (L.skipAt || 0) < 600) return;                       // a second tap right after the shot or the skip must not move the aim
  if (!usingPhone() || curSlot > 2) return; const S = live(), p = read(); if (!S) return;
  if (S.ph === 'ready' || S.ph === 'done'){
    if (!lined() || (!halves() && (cal || S.ph === 'ready'))) lineUp(p); else if (cal) unline();      // once lined up, only the button starts it over: a stray tap (skipping the replay, or firing a moment late) must not move the aim
    return;
  }
  if (S.ph !== 'fire' || p.el <= UPISH || !lined() || L.fireSeen !== S.id) return;
  const c = ctrl(); phone.shot = {n:((phone.shot || {}).n || 0) + 1, rt:Math.round(performance.now() - L.fireT), tx:c.tx, ty:c.ty, at:performance.now()};
}
// playing on the phone itself: tap where you want to shoot, once the ref says fire
function tap(e){
  if (RANGE) return RG.tap(e);
  const S = live(); if (!S || REPLAY) return;
  if (S.ph === 'steady' && L.fireSeen !== S.id){ L.tapJam = S.id; return; }
  if (S.ph !== 'fire' || (L.tap && L.tap.id === S.id)) return;
  const k = Math.tan(camera.fov*Math.PI/360);
  L.tap = {n:((L.tap || {}).n || 0) + 1, id:S.id, tx:(e.clientX/innerWidth*2 - 1)*k*camera.aspect, ty:-(e.clientY/innerHeight*2 - 1)*k, rt:Math.round(performance.now() - L.fireT)};
}
const calText = half => { const s = lefty ? 'left' : 'right'; if (!halves()) return `Look along the ${s} side of your phone at their head`; const on = half === undefined ? '' : ` on the ${half ? 'right' : 'left'} half of the screen`; return phone.g0 ? `${phone.bad ? 'Not quite. ' : ''}Now look along it at their boots` : `Look along the ${s} side of your phone at the head of the man${on}`; };      // what to point at while lining up
// what the phone shows: one line, sent when it changes
function phoneTell(S){
  if (!S || !S.so) return; if (S.so.rg) return RG.phoneTell();
  for (const slot of [1, 2]) withSlot(slot, () => {
    if (!phoneConn || !phoneConn.open || (slot === 2 && gameMode !== 'split')) return;
    const i = slot === 2 ? 1 : myIdx(), o = S.so, up = usingPhone() && read().el > UPISH;
    const half = gameMode === 'split' ? L.test && !two() ? L.side : i : undefined, cal = [calText(half), 'aim', !halves() ? 'Calibrate' : phone.g0 ? 'Calibrate: 2 of 2' : 'Calibrate: 1 of 2'];
    const s = L.test ? [...(lined() ? ['Tap to shoot', 'shoot', 'Calibrate again'] : cal), slot === 1 && !two() ? 'Other side' : ''] : REPLAY && REPLAY.gun ? ['Replay', '', 'Skip'] : o.j[i] ? ['Misfire', 'bad'] : !lined() ? cal : S.over ? up ? [halves() ? 'Keep your aim, or line up again' : 'Sights on their head?', 'aim', 'Calibrate again'] : ['Round over', ''] : o.sh[i] ? ['Shot fired', ''] :
      o.ph === 'ready' ? (o.rd[i] ? ['Ready. Stay still', ''] : up ? [halves() ? 'Lower it to your side' : 'Sights on their head? Then lower it to your side', 'aim', 'Calibrate again'] : ['Hold it down at your side', 'down']) : o.ph === 'steady' ? ['Steady…', 'down'] : o.ph === 'fire' ? ['FIRE!', 'fire'] : ['', ''];
    const k = s.join('|'); if (phone.gk === k) return; phone.gk = k; phoneConn.send({t:'gun', on:1, s:s[0], c:s[1], b:s[2] || '', a:s[3] || ''});
  });
}
const phoneOff = () => { for (const slot of [1, 2, 3]) withSlot(slot, () => { if (phone.gk && phoneConn && phoneConn.open){ phone.gk = ''; phoneConn.send({t:'gun', on:0}); } }); };
// on the phone's own page
function phoneUI(d, send){
  const P = document.getElementById('phone'); let g = document.getElementById('pgun');
  if (!g){ g = document.createElement('div'); g.id = 'pgun'; g.innerHTML = '<svg viewBox="0 0 120 200" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="38" y="60" width="44" height="86" rx="8"/><path d="M60 48V12M46 26l14-14 14 14"/></svg><div></div><span></span><b></b>'; P.appendChild(g);
    g.addEventListener('pointerdown', e => { e.preventDefault(); sfxInit(); if (e.target === g.lastChild){ send({t:'shot', re:1}); return; } send({t:'shot', cal:e.target === g.children[2] ? 1 : 0}); if (/fire|shoot/.test(g.className)){ try { if (navigator.vibrate) navigator.vibrate(60); } catch(_){} g.classList.add('shot'); setTimeout(() => g.classList.remove('shot'), 160); } }); }
  P.classList.toggle('gunmode', !!d.on); g.hidden = !d.on; if (!d.on) return;
  g.className = (d.c || '') + (d.r ? d.r < 0 ? ' rifle left' : ' rifle' : ''); g.children[1].textContent = d.s || ''; g.children[2].textContent = d.b || ''; g.children[2].hidden = !d.b; g.lastChild.textContent = d.a || ''; g.lastChild.hidden = !d.a; if (d.c === 'fire' || d.c === 'bad') try { if (navigator.vibrate) navigator.vibrate(d.c === 'bad' ? [60, 40, 60] : 30); } catch(_){}
}

// ---- sounds ----------------------------------------------------------------------------------------------------
const audio = () => SFX.ctx && SFX.ctx.state === 'running' ? SFX.ctx : null;
function burst(type, f0, f1, a, dec, delay = 0){ const C = audio(); if (!C) return; const t = C.currentTime + 0.005 + delay, f = C.createBiquadFilter(), g = C.createGain(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dec); sfxEnv(g, t, 0.002, a, dec); sfxNoise(SFX.noise, t, dec + 0.05).connect(f).connect(g).connect(SFX.out); }
function tone(f0, f1, a, dec, type = 'sine', delay = 0){ const C = audio(); if (!C) return; const t = C.currentTime + 0.005 + delay, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec); sfxEnv(g, t, 0.003, a, dec); o.connect(g).connect(SFX.out); o.start(t); o.stop(t + dec + 0.1); }
function sfxShot(k = 1){ burst('lowpass', 7000, 300, 1.2*k, 0.32); burst('highpass', 1800, 900, 0.5*k, 0.07); tone(150, 38, 1.0*k, 0.3); burst('lowpass', 900, 160, 0.35*k, 1.2, 0.09); }
function sfxClick(){ burst('highpass', 3500, 2500, 0.35, 0.03); burst('bandpass', 1700, 1200, 0.3, 0.05, 0.05); }
function sfxBell(){ for (const [f, a] of [[880, 0.5], [2217, 0.22], [3520, 0.12]]) tone(f, f*0.995, a, 1.1); }
function say(s){ try { if (SFX.vol <= 0 || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'en-US'; u.rate = s === 'Fire!' ? 1.3 : 0.85; u.pitch = 0.6; u.volume = clamp(SFX.vol*1.4, 0, 1); speechSynthesis.speak(u); } catch(_){} }

// The song: loops under the whole mode on the game screen, never on the phone in your hand. It dips for the ref's
// FIRE and the shots, and follows the Sound volume setting.
const SONG = {url:'art/standoff.m4a', end:53, vol:0.5, buf:null, src:null, gain:null, busy:false};
function music(){
  const C = audio(), home = document.getElementById('home'), on = GUN && !RANGE && C && film && SFX.vol > 0 && !document.hidden && (!home || home.hidden || !home.offsetParent && getComputedStyle(home).display === 'none') && !document.getElementById('tutVid');
  if (!C) return;
  if (on && !SONG.buf && !SONG.busy){ SONG.busy = true; fetch(SONG.url).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => C.decodeAudioData(b, ok, no))).then(b => { SONG.buf = b; }).catch(e => console.warn('no music', e)); }
  if (on && SONG.buf && !SONG.src){
    const g = SONG.gain = C.createGain(), s = SONG.src = C.createBufferSource(); g.gain.value = 0.0001; g.connect(C.destination);
    s.buffer = SONG.buf; s.loop = true; s.loopEnd = Math.min(SONG.end, SONG.buf.duration); s.connect(g); s.start(); }
  if (!SONG.src) return;
  const since = performance.now() - (L.bigT || -1e9), k = on ? SONG.vol*SFX.vol*(since < 1800 ? 0.35 : 1) : 0;
  SONG.gain.gain.setTargetAtTime(k, C.currentTime, since < 1800 ? 0.05 : 0.4);
  if (!on && !SONG.off) SONG.off = performance.now(); if (on) SONG.off = 0;
  if (SONG.off && performance.now() - SONG.off > 2500 && (!GUN || RANGE)){ SONG.src.stop(); SONG.src = null; SONG.off = 0; }      // back to the saber duel: next time it starts from the top
}
setInterval(music, 100);

// ---- events (every screen) -------------------------------------------------------------------------------------
function event(e){
  const now = performance.now();
  if (e.k === 'gy'){ say('Steady'); L.big = ''; }
  else if (e.k === 'gf'){ const S = role === 'guest' ? null : Q; L.fireT = now; L.fireSeen = S ? S.id : latestSnap && latestSnap.so ? latestSnap.so.id : -1; L.bigT = now; sfxBell(); say('Fire!'); }
  else if (e.k === 'gj') sfxClick();
  else if (e.k === 'gs'){
    L.shots[e.f] = {e, t:REC.clock}; flash(e.m, e.h, 1); sfxShot(e.f === myIdx() ? 1 : 0.8); shake(e.f === myIdx() ? 0.35 : 0.2);
    if (e.hit) burst('lowpass', 500, 120, 0.5, 0.12, 0.05);
    const slot = e.f === myIdx() ? 1 : gameMode === 'split' ? 2 : 0; if (slot) withSlot(slot, () => { lastBuzz = 0; buzzPhone(0, 'parry', 1); });
  }
  else if (e.k === 'gk'){ L.kill = {e, t:REC.clock}; L.replayAt = now + 1300; if (e.f === myIdx() && gameMode !== 'split'){ hurtT = now; hurtA = 1; } }
  else if (e.k === 'rs'){ L.kill = null; L.replayAt = 0; L.shots = {}; if (REPLAY && REPLAY.gun) stopReplay(); }
}
function flash(m, h, k){
  const d = norm(sub(V(...h), V(...m)));
  if (film) film.flash(m, 16*k, new THREE.Color('#ffb45a'));
  for (let i = 0; i < 26 && particles.length < MAXP; i++){ const s = 1.5 + Math.random()*6, j = () => (Math.random() - 0.5)*1.6; particles.push({x:m[0], y:m[1], z:m[2], v:new THREE.Vector3(d.x*s + j(), d.y*s + j(), d.z*s + j()), life:0.05 + Math.random()*0.16, c:new THREE.Color(1, 0.72, 0.32)}); }
  for (let i = 0; i < 9; i++) puff(m[0] + d.x*0.03*i, m[1] + d.y*0.03*i, m[2] + d.z*0.03*i);
}

// ---- the revolver, the bullet ----------------------------------------------------------------------------------
let G = null; const guns = {};
function parts(){
  if (G) return G; const M = (o, fx) => { const m = FILM.filmMat(o, fx && '{ float n = n3(vRest*70.), f = n3(vRest*vec3(400., 400., 60.)); ' + fx + ' }'); m.envMapIntensity = 1.2; return m; };
  return G = {
    blue: M({color:0x11141b, roughness:.28, metalness:.85}, 'diffuseColor.rgb *= .75 + .6*n; fRough = .20 + .16*n + .06*f;'),
    drum: M({color:0x12151c, roughness:.3, metalness:.85}, 'float e = smoothstep(.50, .56, n3(vRest*420.))*smoothstep(.35, .6, n3(vRest*95.)); diffuseColor.rgb *= .8 + .4*n + .45*e; fRough = .22 + .10*e; fBump = -e*.00008;'),      // with its engraved scene
    hard: M({color:0x4d4636, roughness:.32, metalness:.85}, 'float q = n3(vRest*115. + n*2.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.040, .050, .070), smoothstep(.35, .85, q)*.65); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .075, .04), smoothstep(.5, .9, n)*.45); fRough = .26 + .2*q;'),      // colour-hardened steel
    brass: M({color:0xb98a3a, roughness:.24, metalness:1}, 'fRough = .18 + .2*n;'),
    wood: M({color:0x340b04, roughness:.35, metalness:0}, 'float g = n3(vec3(vRest.x*150., (vRest.y + vRest.z*.45)*30., (vRest.z - vRest.y*.45)*330.)); diffuseColor.rgb *= .62 + .55*g; fRough = .26 + .16*g;'),
    dark: M({color:0x0b0b0d, roughness:.35, metalness:.7})};
}
// The revolver: an 1860s percussion revolver, traced from a side-on photo of one. Points are in that photo's
// pixels (barrel to the left); pt() turns them into the gun's own space: barrel along +z, top along +y, hand at 0.
const PX = 0.00033, pt = (x, y) => [(965 - x)*PX, (362 - y)*PX];
function slab(pts, w, bv, o = {}){      // an outline given thickness w and edges rounded by bv; curved: a smooth line, closed by a straight one
  const v = pts.map(p => new THREE.Vector2(...pt(...p))), s = new THREE.Shape(o.curved ? new THREE.SplineCurve(v).getPoints(48) : v);
  if (o.hole) s.holes.push(new THREE.Path(new THREE.SplineCurve(o.hole.concat([o.hole[0]]).map(p => new THREE.Vector2(...pt(...p)))).getPoints(40)));
  const bt = o.round || bv, g = new THREE.ExtrudeGeometry(s, {depth:Math.max(.0004, w - 2*bt), bevelEnabled:true, bevelThickness:bt, bevelSize:bv, bevelOffset:-bv, bevelSegments:o.round ? 7 : 2, curveSegments:12});
  g.translate(0, 0, -Math.max(.0004, w - 2*bt)/2); g.rotateY(-Math.PI/2); return g;
}
function revolver(){
  const m = parts(), g = new THREE.Group(), H = Math.PI/2;
  const put = (geo, mat, to = g) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const rod = (x0, x1, y, r0, r1, mat, n = 28) => { const [z0, h] = pt(x0, y), [z1] = pt(x1, y), o = put(new THREE.CylinderGeometry(r0, r1, z0 - z1, n), mat); o.rotation.x = H; o.position.set(0, h, (z0 + z1)/2); return o; };      // x0 is the end nearer the muzzle
  const screw = (x, y, r, w) => { const [z, h] = pt(x, y), o = put(new THREE.CylinderGeometry(r*PX, r*PX, w, 18), m.blue), k = put(new THREE.BoxGeometry(r*PX*.35, w + .0004, r*PX*1.7), m.dark); o.rotation.z = k.rotation.z = H; o.position.set(0, h, z); k.position.copy(o.position); k.rotation.set(.6, 0, H); };
  rod(37, 480, 131, .0087, .0094, m.blue, 36); rod(36.4, 40, 131, .0056, .0056, m.dark); rod(35.6, 37.5, 131, .0076, .0087, m.blue, 36);                                                  // barrel and bore
  { const [z, h] = pt(82, 101), b = put(new THREE.CapsuleGeometry(.0014, .0034, 5, 12), m.brass); b.position.set(0, h, z); }                                                              // bead sight
  put(slab([[473, 103], [634, 98], [634, 250], [612, 250], [600, 226], [588, 206], [496, 197], [480, 184], [473, 166]], .0205, .0028), m.hard);                                          // barrel lug
  rod(92, 415, 172, .0043, .0050, m.hard); put(slab([[84, 156], [98, 150], [101, 184], [86, 187]], .0085, .0012), m.blue); rod(492, 596, 214, .0040, .0040, m.hard);                      // loading lever
  put(slab([[392, 182], [410, 166], [476, 163], [491, 188], [491, 222], [474, 241], [456, 236], [441, 208], [412, 192]], .0125, .0018), m.brass);
  put(slab([[562, 165], [608, 163], [608, 187], [566, 187]], .0262, .0014), m.dark); screw(503, 169, 11, .0212); screw(587, 154, 9, .0212); screw(466, 215, 6, .0130);
  rod(628, 650, 172, .0080, .0080, m.dark);
  const drum = new THREE.Group(), [dz, dy] = pt(726.5, 169.5), L = 157*PX, R = .0205; drum.position.set(0, dy, dz); g.add(drum);
  { const c = put(new THREE.LatheGeometry([[0, -L/2], [R - .0006, -L/2], [R, -L/2 + .0006], [R, L/2 - .0012], [R - .0012, L/2], [0, L/2]].map(p => new THREE.Vector2(...p)), 48), m.drum, drum); c.rotation.x = H; }
  for (let i = 0; i < 6; i++){ const a = H + i*Math.PI/3, c = put(new THREE.CylinderGeometry(.0048, .0048, .001, 16), m.dark, drum); c.rotation.x = H; c.position.set(Math.cos(a)*.0127, Math.sin(a)*.0127, L/2); }
  { const [z, h] = pt(807, 168), o = put(new THREE.SphereGeometry(1, 32, 20, 0, Math.PI*2, 0, H).scale(.0203, 76*PX, .0203), m.hard); o.rotation.x = -H; o.position.set(0, h, z); }      // round recoil shield
  put(slab([[636, 235], [800, 232], [842, 206], [862, 193], [888, 193], [892, 292], [842, 292], [670, 268], [638, 252]], .0180, .0016), m.hard); screw(868, 235, 11, .0188); screw(793, 256, 9, .0188); screw(816, 263, 9, .0188);      // frame
  const ham = new THREE.Group(), [hz, hy] = pt(868, 235); ham.position.set(0, hy, hz); g.add(ham);
  { const o = put(slab([[858, 225], [860, 150], [872, 122], [886, 108], [890, 92], [908, 83], [904, 96], [901, 114], [890, 132], [882, 150], [884, 225]], .0078, .0011), m.hard, ham); o.position.set(0, -hy, -hz); }
  put(slab([[886, 199], [902, 203], [914, 222], [922, 246], [886, 248]], .0190, .0022), m.brass); put(slab([[664, 266], [892, 290], [892, 322], [862, 317], [728, 286], [668, 273]], .0120, .0012), m.brass);
  put(slab([[728, 284], [730, 318], [742, 346], [768, 365], [806, 371], [838, 360], [860, 334], [876, 312], [892, 300]], .0100, .0012, {curved:true, hole:[[740, 296], [741, 318], [752, 340], [774, 355], [806, 360], [832, 350], [848, 328], [852, 308], [800, 298]]}), m.brass);      // trigger guard
  put(slab([[818, 290], [831, 290], [832, 324], [814, 358], [806, 356], [820, 324]], .0048, .0008), m.dark);
  put(slab([[956, 537], [964, 470], [961, 405], [936, 350], [889, 314], [889, 245], [928, 243], [985, 262], [1040, 310], [1090, 390], [1155, 543]], .0300, .0085, {curved:true, round:.0118}), m.wood);      // grip
  put(slab([[886, 308], [932, 340], [962, 398], [968, 470], [962, 537], [943, 531], [950, 470], [947, 405], [924, 358], [886, 325]], .0150, .0016), m.brass);
  { const [z, h] = pt(1052, 552), s = put(new THREE.SphereGeometry(.0042, 16, 12), m.dark), r = put(new THREE.TorusGeometry(.0128, .0020, 12, 36), m.dark), [z2, h2] = pt(1043, 595); s.position.set(0, h, z); r.position.set(0, h2, z2); r.rotation.y = H; }      // lanyard ring
  g.userData = {drum, ham}; g.visible = false; scene.add(g); return g;
}
const M_HOL = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0.10, -0.995), new THREE.Vector3(0, -0.995, -0.10));
const mat4 = () => new THREE.Matrix4(), vec = a => new THREE.Vector3(a[0], a[1], a[2]);
function place(o, at, z, y){ const Z = z.clone().normalize(), X = new THREE.Vector3().crossVectors(y, Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); const YY = new THREE.Vector3().crossVectors(Z, X); o.quaternion.setFromRotationMatrix(mat4().makeBasis(X, YY, Z)); o.position.copy(at); }
function drawGun(fv, s, fr, i){
  for (const k of ['hilt', 'core', 'glow', 'trail']) fv[k].visible = false; if (fv.x2) for (const k of ['core', 'glow', 'trail']) fv.x2[k].visible = false; trailHist[i] = [];
  if (typeof i !== 'number') return;      // (the second hand on the rifle)
  const g = guns[i] || (guns[i] = revolver()); g.visible = true; if (s.rf) RG.draw(s);
  const th = s.held && (s.rf || s.u < FILM.HOLSTERED) && fv.skin && fv.skin.thigh;
  if (th){ g.position.set(0.212, 0.925, 0.088); g.quaternion.setFromRotationMatrix(M_HOL); g.updateMatrix(); g.matrix.premultiply(th); g.matrix.decompose(g.position, g.quaternion, g.scale); g.scale.set(1, 1, 1); }      // in its holster: barrel down, butt to the back
  else if (s.held && !s.rf) place(g, vec(s.h), vec(s.b), vec(s.t));
  else if (fr){ const a = vec(fr.slice(0, 3)), b = vec(fr.slice(3)); const at = a.clone().lerp(b, 0.3); at.y = Math.max(at.y, 0.03); place(g, at, b.sub(a), new THREE.Vector3(1, 0.15, 0)); }
  else g.visible = false;
  const c = REPLAY && REPLAY.gun && REPLAY.sh.e.f === i ? REPLAY.cock : 0; g.userData.ham.rotation.x = -0.9*c; g.userData.drum.rotation.z = c*Math.PI/3;
}
function hide(){ RG.hideGun(); for (const k in guns) guns[k].visible = false; if (bullet) bullet.visible = false; }
let bullet = null;
function bulletMesh(){
  if (bullet) return bullet; const m = parts(); bullet = new THREE.Group(); const H = Math.PI/2;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.011, 18), m.brass), tip = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 18, 12), m.brass); body.rotation.x = H; tip.scale.z = 1.7; tip.position.z = 0.0055; bullet.add(body, tip);
  const air = (r0, r1, l, z, o) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 20, 1, true), new THREE.MeshBasicMaterial({color:0xbfd8ff, transparent:true, opacity:o, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending})); a.rotation.x = H; a.position.z = z; bullet.add(a); };
  air(0.004, 0.026, 0.045, -0.010, 0.05); air(0.0035, 0.0005, 0.42, -0.215, 0.07); air(0.01, 0.045, 0.08, -0.045, 0.02);      // the shock wave and the wake
  scene.add(bullet); return bullet;
}

// ---- the replay: hammer, muzzle, then riding behind the bullet to where it lands ---------------------------------
const TA = 1.15, TB = 0.55, TC = 2.3, TD = 1.9;      // seconds: the hammer / out of the barrel / the flight / the hit
function tick(S){
  if (role === 'guest'){ const on = !!(S && S.so); if (S && (on !== GUN || RANGE || SPORT)) set(on, true); }
  const lay = modeNow() + (gameMode === 'split' ? 2 : ''); if (L.lay && L.lay !== lay) for (const sl of [1, 2]) withSlot(sl, unline); L.lay = lay;      // another game, or a picture cut in half: what was lined up no longer fits
  if (L.test && (gameMode !== 'split' || !GUN || role !== 'solo')) L.test = false; if (TS.g && !L.test) TS.g.visible = false;
  if (RANGE && role === 'host') set('gun', true); if (SPORT && role === 'host') set('saber', true);      // a friend came in: that's a Standoff
  if (!GUN){ if (!SPORT) phoneOff(); if (Object.keys(guns).length) hide(); return; }
  phoneTell(S);
  if (L.replayAt && performance.now() > L.replayAt && !REPLAY){ L.replayAt = 0; startReplayGun(); }
}
function startReplayGun(){
  const K = L.kill, sh = K && L.shots[K.e.s]; if (!sh || REC.cur.length < 5) return;
  const fr = REC.cur.filter(f => f.t > sh.t - 1.2); if (fr.length < 3) return;
  REPLAY = {gun:1, sh, K, frames:fr.slice(), T:0, cock:0, clips:[], names:fr[fr.length - 1].s.f.map(f => f.n)}; document.body.classList.add('replaying'); messages = [];
}
function at(R, t){ const F = R.frames; let k = 0; while (k < F.length - 2 && F[k + 1].t <= t) k++; const A = F[k], B = F[k + 1] || A; return lerpSnap(A.s, B.s, B.t > A.t ? clamp((t - A.t)/(B.t - A.t), 0, 1) : 0); }
function replayFrame(rdt){
  const R = REPLAY, e = R.sh.e, T0 = R.T; R.T += rdt; const T = R.T, ease = x => { x = clamp(x, 0, 1); return x*x*(3 - 2*x); };
  if (T > TA + TB + TC + TD){ hide(); stopReplay(); return false; }
  const m = vec(e.m), h = vec(e.h), d = h.clone().sub(m), D = d.length(); d.normalize(); const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3().crossVectors(d, up).normalize(), t1 = TA + TB, t2 = t1 + TC;
  // game time: slows to a stop at the shot, waits for the bullet, then goes on slowly from the hit
  const gt = T < TA ? R.sh.t - 0.01 - 0.16*(1 - T/TA) : T < t2 ? R.sh.t - 0.01 : R.K.t + 0.01 + (T - t2)*0.32, S = at(R, gt); S.ts = T < t2 ? 0.05 : 0.32;
  R.cock = T < TA*0.55 ? ease(T/(TA*0.5)) : T < TA - 0.05 ? 1 : T < TA ? (TA - T)/0.05 : 0;
  if (T0 < TA*0.3 && T >= TA*0.3) sfxClick();
  if (T0 < TA && T >= TA){ flash(e.m, e.h, 1.2); sfxShot(1); tone(70, 26, 0.9, 1.4); }
  if (T0 < t1 && T >= t1){ burst('bandpass', 500, 1500, 0.4, TC*0.9); }
  if (T0 < t2 && T >= t2){ tone(110, 30, 1, 0.6); burst('lowpass', 900, 100, 0.8, 0.3); shake(0.5); for (let i = 0; i < 16 && particles.length < MAXP; i++) particles.push({x:h.x, y:h.y, z:h.z, v:new THREE.Vector3(Math.random() - 0.5, Math.random()*0.8, Math.random() - 0.5).multiplyScalar(2.4), life:0.1 + Math.random()*0.3, c:new THREE.Color(1, 0.7, 0.4)}); }
  updateEffects(S, rdt); drawPass = 0; litBlades = []; S.f.forEach((f, i) => drawFighter(f, i, false)); for (let i = S.f.length; i < fviews.length; i++) hideView(fviews[i]);
  const b = bulletMesh(), out = Math.min(0.4, D*0.2), s = T < TA ? 0 : T < t1 ? out*Math.pow((T - TA)/TB, 0.7) : out + (D - out)*Math.pow(clamp((T - t1)/TC, 0, 1), 1.25), p = m.clone().addScaledVector(d, s);
  b.visible = T >= TA && T < t2; if (b.visible){ place(b, p, d, up); b.rotateZ(T*30); }
  const cam = new THREE.Vector3(), look = new THREE.Vector3(), a = {c:m.clone().addScaledVector(side, 0.34).addScaledVector(d, 0.10).addScaledVector(up, 0.06), l:m.clone().addScaledVector(d, -0.10)};
  const rise = clamp((D - s)/0.8, 0, 1), f = {c:p.clone().addScaledVector(d, -0.26).addScaledVector(side, 0.05 + 0.07*(1 - rise)).addScaledVector(up, 0.045), l:p.clone().addScaledVector(d, 0.35)}, w = ease((T - TA)/(TB + 0.35));
  if (T < t2){ cam.lerpVectors(a.c, f.c, w); look.lerpVectors(a.l, f.l, w); }
  else { const v = S.f[R.K.e.f], ch = vec([v.p[6], v.p[7], v.p[8]]), q = ease((T - t2)/TD); cam.copy(h).addScaledVector(d, -1.5 - q*0.5).addScaledVector(side, 1.25).addScaledVector(up, 0.12 + q*0.25); look.copy(ch).lerp(h, 0.4*(1 - q)); }
  const aspect = innerWidth/innerHeight, fv = T < t2 ? 42 + 8*w : 46; camera.aspect = aspect; camera.fov = fv; camera.updateProjectionMatrix(); camera.position.copy(cam); camera.lookAt(look);
  if (T > t2) shakeCam(rdt);
  filmFrame(S, rdt); film.render(0, 0, innerWidth, innerHeight); replayHud(R); return true;
}
function replayHud(R){
  const g = hctx, dpr = devicePixelRatio, W = hud.width/dpr, H = hud.height/dpr, bar = Math.round(H*0.09), k = R.K.e, sec = x => x < 0 ? 'no shot' : (x/1000).toFixed(2) + ' s';
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar); g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillStyle = '#f4ead6'; g.font = `400 ${Math.min(30, W*0.05)}px Italiana, Georgia, serif`; g.fillText(`${R.names[k.s]}  ${sec(k.rt)}     ${R.names[k.f]}  ${sec(k.ort)}`, W/2, bar/2);
  g.font = '14px Jost, system-ui'; g.fillStyle = '#bbb'; g.fillText(TOUCH.on || document.body.classList.contains('display') ? 'Tap to skip' : withSlot(1, usingPhone) ? 'Tap your phone to skip' : 'Click or press Space to skip', W/2, H - bar/2); g.textBaseline = 'alphabetic';
}

// ---- on the screen ----------------------------------------------------------------------------------------------
const camFov = f => FOV + (FOV_UP - FOV)*clamp((f.sb && f.sb.u) || 0, 0, 1) + (camera.aspect < 0.8 ? 10 : 0);
function calHud(slot, half, big, small, Hd, u){ const two = withSlot(slot, () => !!phone.g0), y = Hd*(two ? .15 : .76); big('Line up your sights', '#2b1509', u*0.10, y); small(two ? 'Now the boots: look along your phone at them, then tap' : `Look along the ${withSlot(slot, () => lefty) ? 'left' : 'right'} side of your phone at ${halves() ? 'his head, then tap' : 'their head, then tap Calibrate'}`, y + 38); }
function hudDraw(c, S, me, Wd, Hd, part){
  if (S.so && S.so.rg) return RG.hud(c, S, Wd, Hd);
  const o = S.so, now = performance.now(), slot = part === 2 ? 2 : 1, f = S.f[me]; if (!o || !f) return;
  const big = (s, col, size, y) => { c.save(); c.textAlign = 'center'; c.font = `400 ${size}px Italiana, Georgia, serif`; c.shadowColor = '#fff1d8'; c.shadowBlur = 26; c.fillStyle = col; fitText(c, s, Wd/2, y, Wd); c.restore(); }, u = Math.min(Hd, Wd);
  const small = (s, y) => { c.save(); c.textAlign = 'center'; c.font = `400 ${part ? 18 : 22}px Jost, system-ui`; c.shadowColor = '#fff1d8'; c.shadowBlur = 12; c.fillStyle = '#1c110a'; fitText(c, s, Wd/2, y, Wd); c.restore(); };
  if (L.test) return testHud(c, me, big, small, Wd, Hd, u);
  const isLined = TOUCH.on || withSlot(slot, lined), here = TOUCH.on || withSlot(slot, usingPhone);
  // (no crosshair, ever: the side of the phone is the sights)
  if (S.over || !here) return;
  if (o.ph === 'ready'){
    if (!isLined) calHud(slot, part ? me : undefined, big, small, Hd, u);
    else { big(o.rd[me] ? 'Ready' : TOUCH.on ? 'Get ready' : 'Holster', '#2b1509', u*0.10, Hd*0.76); small(o.rd[me] ? (o.rd.every(x => x) ? '' : 'Waiting for the other player') : 'Hold your phone down at your side, and keep it still', Hd*0.76 + 38); }
  }
  else if (o.ph === 'steady') big('Steady…', '#2b1509', u*0.10, Hd*0.3);
  else if (o.ph === 'fire' && now - L.bigT < 1100){ const q = (now - L.bigT)/1100; c.globalAlpha = 1 - q*q; big('FIRE!', '#7a1208', u*(0.24 + 0.05*q), Hd*0.34); c.globalAlpha = 1; }
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-mode]'); if (b){ e.stopPropagation(); pick(b.dataset.mode); } });
const test = (F, x, y) => { const h = hitTest(foeOf(F), rayOf(F, x, y)); return h ? h.part + (VITAL[h.part] ? "*" : "") : "miss"; };
return {parts, place, flash, burst, tone, sfxShot, sfxClick, hold, read, linked, gq:() => SPORT ? '&g=' + SPORT : RANGE ? '&g=range' : GUN ? '&g=1' : '', SONG, test, testOn, testDraw, testing:() => !!L.test, lastBullet:i => (TS.bul.filter(b => b.f === i).pop() || {}).part, leave:() => { L.test = false; }, set, pick, pickRow, reset, step, ctrl, tap, phoneShot, phoneUI, event, drawGun, hide, tick, replayFrame, hud:hudDraw, snap, snapGun, camFov, DIST, AIM_Y, Q, L, say};
})();
