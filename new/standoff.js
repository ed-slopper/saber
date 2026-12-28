// Standoff: the cowboy game mode. Same site, same phones, same fighters and hall as the saber duel; index.html
// switches to this file's code while GUN is true. (Everything here runs after index.html has loaded, so it can use its names.)
//
// A round: 1. 'ready'   everyone holds their phone down at their side, still. (First time: sight along the phone's edge at the enemy's head and tap Calibrate.)
//          2. 'steady'  the ref says Steady, then waits 2 to 6 seconds. Raising the gun now is a misfire, and the round starts again.
//          3. 'fire'    raise, aim, tap. One shot each. Head or chest wins; anywhere else they survive the round.
// Draw times are measured on each player's own screen, so a slow connection doesn't decide who was first.
const SO = (() => {
const DIST = 3.4, FOV = 52, FOV_UP = 40, AIM_Y = 1.56;        // how far from the middle each player stands; the view, and zoomed in with the gun up; the middle of the picture is the enemy's head, so it stays put while the view zooms
const DOWN = -0.8, UPISH = -0.5;                              // how far down the phone points (-1 = straight down): holstered / raised
const GAIN = 1;                                               // the aim turns exactly as far as the phone. Calibrated by sighting along the phone's edge at the head, so sighting the same way hits it again
const LIMIT = 8, STILL = 0.8;                                 // seconds to shoot after FIRE; seconds to hold still at your side
const PARTS = {head:0.135, neck:0.09, upperTorso:0.19, lowerTorso:0.15, shoulderR:0.09, shoulderL:0.09};
const VITAL = {head:1, neck:1, upperTorso:1};
const Q = {ph:'ready', t:0, id:0, wait:0, fireT:0, pend:[], endT:0};
const L = {fireSeen:0, bigT:0, big:'', shots:{}, kill:null, replayAt:0, phone:{}};      // this screen's own state (also on a guest)
const nearV = (a, b, u) => norm(lerpV(a, b, u));
const live = () => role === 'guest' ? latestSnap && latestSnap.so : Q;

// ---- choosing the mode ---------------------------------------------------------------------------------------
function set(on, quiet){
  on = !!on; const was = GUN; GUN = on; if (!quiet) store.set('saber.mode', on ? 'gun' : 'saber');
  document.body.classList.toggle('gun', on);
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('sel', (b.dataset.mode === 'gun') === on));
  const hp = document.getElementById('homeSub'); if (hp && !hash.get('join')) hp.textContent = on ? 'Shoot when the ref says fire' : '';
  const t = (id, a, b) => { const el = document.getElementById(id); if (el) el.textContent = on ? a : b; }; t('hPC', 'Use phone as gun', 'Use phone as saber'); t('hPCt', 'Your phone is the gun', 'Your phone is the saber');
  if (was !== on) L.phone = {};
}
const pickRow = () => `<div class="modes"><button data-mode="saber" class="${GUN ? '' : 'sel'}">Saber duel</button><button data-mode="gun" class="${GUN ? 'sel' : ''}">Standoff</button></div>`;
function pick(on){
  if (role === 'guest'){ pushMsg('The player who invited you picks the game.'); messages.push({s:'The player who invited you picks the game.', t:performance.now()}); return; }
  if (on === GUN) return;
  if (REPLAY) stopReplay(); if (typeof CR !== 'undefined' && CR.active) crStop();
  lobbyRelease(); LB.state = 'idle'; set(on);
  if (gameMode === 'practice' || gameMode === 'calib') gameMode = 'duel';
  if (film){ matchReset(); goreClear(); resetRound(); }
  if (document.getElementById('qr') && !document.getElementById('sGo')) document.getElementById('bPhone').click();      // redraw the window with the code
}

// ---- the round (host or solo) --------------------------------------------------------------------------------
function reset(){
  Object.assign(Q, {ph:'ready', t:0, id:Q.id + 1, wait:2 + Math.random()*4, fireT:0, pend:[], endT:0}); READY.on = false;
  for (const F of fighters){ F.gu = 0; F.gx = F.gy = 0; F.kick = 0; F.jam = F.fired = F.rdy = false; F.rdyT = 0; F.sn = null; F.saber.on = false; F.bd = V(0, -1, 0); }
  AIM.t = 0;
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
function shoot(F, c){
  const O = foeOf(F), ray = rayOf(F, F.gx, F.gy), hit = O.alive ? hitTest(O, ray) : null, m = muzzle(F), far = hit ? hit.p : add(ray.o, mul(ray.d, 24));
  if (!hit && far.y < 0.02 && ray.d.y < 0){ const t = -ray.o.y/ray.d.y; Object.assign(far, add(ray.o, mul(ray.d, t))); }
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
  if (!(dt > 0)) return;
  gameTime += dt; stepCount++; const ratio = lastSdt > 0 ? dt/lastSdt : 1; lastSdt = dt; Q.t += dt;
  const C = fighters.map(F => isAI(F.idx) ? aiCtrl(F, dt) : ctrls[F.idx] || {}), up = c => c.have && c.el > UPISH;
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
      if (Q.ph === 'fire' && !F.fired && !F.jam){ F.gx = clamp(+c.tx || 0, -1.2, 1.2); F.gy = clamp(+c.ty || 0, -0.8, 0.8); F.gu = Math.max(F.gu, 0.9); hold(F); shoot(F, c); } }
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
  const hip = W(side*0.27, 0.84, 0.03), up = add(add(eye, mul(aim, 0.44)), add(mul(S.r, side*0.13), V(0, -0.15 + F.kick*0.03, 0)));
  s.h = lerpV(hip, up, u); const sh = F.pose[s.hand === 6 ? 4 : 7]; if (sh){ const off = sub(s.h, sh); if (len(off) > REACH) s.h = add(sh, mul(norm(off), REACH)); }
  // the fist closes round the grip, which leans back from the barrel
  const top = norm(add(mul(B.f, -bd.y), mul(UP, Math.max(0.02, dot(bd, B.f))))), g = norm(sub(top, mul(bd, dot(top, bd))));
  F.bd = bd; F.gt = g; s.d = norm(add(g, mul(bd, 0.28))); s.v = V(); s.dv = V();
}
const muzzle = F => add(add(F.saber.h, mul(F.bd, 0.30)), mul(F.gt, 0.075));

// what everyone's screen needs to know
const snap = () => ({ph:Q.ph, id:Q.id, j:fighters.map(F => F.jam ? 1 : 0), sh:fighters.map(F => F.fired ? 1 : 0), rd:fighters.map(F => F.rdy ? 1 : 0)});
const snapGun = F => ({g:1, b:P3(F.bd || V(0, -1, 0)), t:P3(F.gt || V(0, 0, 1)), u:r3(F.gu || 0), x:r3(F.gx || 0), y:r3(F.gy || 0)});

// ---- the phone as a gun (runs on the screen it is connected to) ------------------------------------------------
const wrap = a => a - 2*Math.PI*Math.round(a/(2*Math.PI));
function read(){      // where this phone points: heading and height, in radians
  const R = phoneNow(), y = R.y; return {yaw:Math.atan2(y.x, y.y), pitch:Math.asin(clamp(y.z, -1, 1)), el:y.z};
}
function ctrl(){
  const S = live(), T = curSlot === 1 && TOUCH.on && !usingPhone();
  if (T){ const t = L.tap || {n:0, tx:0, ty:0, rt:0}; return {g:1, have:1, hs:1, el:S && S.ph === 'fire' && t.id === S.id ? -0.1 : -1, tx:r3(t.tx), ty:r3(t.ty), n:t.n, rt:t.rt, jm:L.tapJam, lh:lefty}; }
  if (!usingPhone()) return {g:1, have:0, lh:lefty};
  const p = read(), c = phone.g0, raised = p.el > UPISH;
  if (S && S.ph === 'steady' && raised && L.fireSeen !== S.id) phone.jm = S.id;      // up before this screen said FIRE
  const g = phone.shot || {n:0, rt:0}, held = g.at && performance.now() - g.at < 160;       // the tap nudges the phone: keep the aim it had at the tap
  const tx = c ? Math.tan(clamp(wrap(p.yaw - c.yaw)*GAIN, -1, 1)) : 0, ty = c ? Math.tan(clamp((p.pitch - c.pitch)*GAIN, -0.8, 0.8)) : 0;
  return {g:1, have:1, hs:c && p.el < DOWN && len(phone.av || V()) < 1.2 ? 1 : 0, el:r3(p.el), tx:r3(held ? g.tx : tx), ty:r3(held ? g.ty : ty), n:g.n, rt:g.rt, jm:phone.jm, lh:lefty};
}
function phoneShot(){      // a tap on the phone
  if (!usingPhone() || curSlot > 2) return; const S = live(), p = read(); if (!S) return;
  if (S.ph === 'ready' || S.ph === 'done'){
    if (p.el > UPISH){ phone.g0 = p; buzzPhone(0, 'hit', 0.6); if (role !== 'guest') sfxClick(); }
    return;
  }
  if (S.ph !== 'fire' || p.el <= UPISH || !phone.g0 || L.fireSeen !== S.id) return;
  const c = ctrl(); phone.shot = {n:((phone.shot || {}).n || 0) + 1, rt:Math.round(performance.now() - L.fireT), tx:c.tx, ty:c.ty, at:performance.now()};
}
// playing on the phone itself: tap where you want to shoot, once the ref says fire
function tap(e){
  const S = live(); if (!S || REPLAY) return;
  if (S.ph === 'steady' && L.fireSeen !== S.id){ L.tapJam = S.id; return; }
  if (S.ph !== 'fire' || (L.tap && L.tap.id === S.id)) return;
  const k = Math.tan(camera.fov*Math.PI/360);
  L.tap = {n:((L.tap || {}).n || 0) + 1, id:S.id, tx:(e.clientX/innerWidth*2 - 1)*k*camera.aspect, ty:-(e.clientY/innerHeight*2 - 1)*k, rt:Math.round(performance.now() - L.fireT)};
}
// what the phone shows: one line, sent when it changes
function phoneTell(S){
  if (!S || !S.so) return;
  for (const slot of [1, 2]) withSlot(slot, () => {
    if (!phoneConn || !phoneConn.open || (slot === 2 && gameMode !== 'split')) return;
    const i = slot === 2 ? 1 : myIdx(), o = S.so, up = usingPhone() && read().el > UPISH;
    const s = o.j[i] ? ['Misfire', 'bad'] : !phone.g0 ? [`Look along the ${lefty ? 'left' : 'right'} side of your phone at their head`, 'aim', 'Calibrate'] : S.over ? up ? ['Sights on their head?', 'aim', 'Calibrate again'] : ['Round over', ''] : o.sh[i] ? ['Shot fired', ''] :
      o.ph === 'ready' ? (o.rd[i] ? ['Ready. Stay still', ''] : up ? ['Sights on their head? Then lower it to your side', 'aim', 'Calibrate again'] : ['Hold it down at your side', 'down']) : o.ph === 'steady' ? ['Steady…', 'down'] : o.ph === 'fire' ? ['FIRE!', 'fire'] : ['', ''];
    const k = s.join('|'); if (phone.gk === k) return; phone.gk = k; phoneConn.send({t:'gun', on:1, s:s[0], c:s[1], b:s[2] || ''});
  });
}
const phoneOff = () => { for (const slot of [1, 2]) withSlot(slot, () => { if (phone.gk && phoneConn && phoneConn.open){ phone.gk = ''; phoneConn.send({t:'gun', on:0}); } }); };
// on the phone's own page
function phoneUI(d, send){
  const P = document.getElementById('phone'); let g = document.getElementById('pgun');
  if (!g){ g = document.createElement('div'); g.id = 'pgun'; g.innerHTML = '<svg viewBox="0 0 120 200" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="38" y="60" width="44" height="86" rx="8"/><path d="M60 48V12M46 26l14-14 14 14"/></svg><div></div><span></span>'; P.appendChild(g);
    g.addEventListener('pointerdown', e => { e.preventDefault(); sfxInit(); send({t:'shot'}); if (g.className === 'fire'){ try { if (navigator.vibrate) navigator.vibrate(60); } catch(_){} g.classList.add('shot'); setTimeout(() => g.classList.remove('shot'), 160); } }); }
  P.classList.toggle('gunmode', !!d.on); g.hidden = !d.on; if (!d.on) return;
  g.className = d.c || ''; g.children[1].textContent = d.s || ''; g.lastChild.textContent = d.b || ''; g.lastChild.hidden = !d.b; if (d.c === 'fire' || d.c === 'bad') try { if (navigator.vibrate) navigator.vibrate(d.c === 'bad' ? [60, 40, 60] : 30); } catch(_){}
}

// ---- sounds ----------------------------------------------------------------------------------------------------
const audio = () => SFX.ctx && SFX.ctx.state === 'running' ? SFX.ctx : null;
function burst(type, f0, f1, a, dec, delay = 0){ const C = audio(); if (!C) return; const t = C.currentTime + 0.005 + delay, f = C.createBiquadFilter(), g = C.createGain(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dec); sfxEnv(g, t, 0.002, a, dec); sfxNoise(SFX.noise, t, dec + 0.05).connect(f).connect(g).connect(SFX.out); }
function tone(f0, f1, a, dec, type = 'sine', delay = 0){ const C = audio(); if (!C) return; const t = C.currentTime + 0.005 + delay, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec); sfxEnv(g, t, 0.003, a, dec); o.connect(g).connect(SFX.out); o.start(t); o.stop(t + dec + 0.1); }
function sfxShot(k = 1){ burst('lowpass', 7000, 300, 1.2*k, 0.32); burst('highpass', 1800, 900, 0.5*k, 0.07); tone(150, 38, 1.0*k, 0.3); burst('lowpass', 900, 160, 0.35*k, 1.2, 0.09); }
function sfxClick(){ burst('highpass', 3500, 2500, 0.35, 0.03); burst('bandpass', 1700, 1200, 0.3, 0.05, 0.05); }
function sfxBell(){ for (const [f, a] of [[880, 0.5], [2217, 0.22], [3520, 0.12]]) tone(f, f*0.995, a, 1.1); }
function say(s){ try { if (SFX.vol <= 0 || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'en-US'; u.rate = s === 'Fire!' ? 1.3 : 0.85; u.pitch = 0.6; u.volume = clamp(SFX.vol*1.4, 0, 1); speechSynthesis.speak(u); } catch(_){} }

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
  if (G) return G; const M = (c, r, m) => new THREE.MeshStandardMaterial({color:c, roughness:r, metalness:m}), steel = M(0x7d838c, 0.32, 0.85), dark = M(0x2a2c31, 0.4, 0.8), wood = M(0x5a2d14, 0.55, 0);
  return G = {steel, dark, wood, brass:M(0xc98a3a, 0.28, 0.9)};
}
// built with the barrel along +z, the top of the gun along +y, and the hand at the origin
function revolver(){
  const m = parts(), g = new THREE.Group(), put = (geo, mat, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; }, H = Math.PI/2;
  put(new THREE.CylinderGeometry(0.0095, 0.0105, 0.185, 14), m.steel, 0, 0.075, 0.205, H); put(new THREE.CylinderGeometry(0.0055, 0.0055, 0.002, 12), m.dark, 0, 0.075, 0.2985, H);      // barrel, bore
  put(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 8), m.dark, 0, 0.057, 0.165, H); put(new THREE.BoxGeometry(0.003, 0.012, 0.012), m.dark, 0, 0.09, 0.288);      // ejector rod, front sight
  put(new THREE.BoxGeometry(0.014, 0.012, 0.125), m.steel, 0, 0.098, 0.065); put(new THREE.BoxGeometry(0.016, 0.02, 0.12), m.steel, 0, 0.036, 0.06); put(new THREE.BoxGeometry(0.02, 0.07, 0.022), m.steel, 0, 0.066, 0.006);      // frame
  const drum = new THREE.Group(); drum.position.set(0, 0.067, 0.066); const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.058, 18), m.steel); dr.rotation.x = H; dr.castShadow = true; drum.add(dr);
  for (let i = 0; i < 6; i++){ const a = i*Math.PI/3, c = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.0595, 10), m.dark); c.rotation.x = H; c.position.set(Math.cos(a)*0.0155, Math.sin(a)*0.0155, 0); drum.add(c); } g.add(drum);
  const ham = new THREE.Group(); ham.position.set(0, 0.078, -0.006); const hm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.034, 0.01), m.dark); hm.position.y = 0.015; ham.add(hm); g.add(ham);
  put(new THREE.TorusGeometry(0.02, 0.0028, 8, 18), m.steel, 0, 0.012, 0.045).rotation.y = H; put(new THREE.BoxGeometry(0.004, 0.02, 0.005), m.dark, 0, 0.018, 0.043);      // trigger guard, trigger
  put(new THREE.BoxGeometry(0.026, 0.115, 0.036), m.wood, 0, -0.012, -0.014, 0.28);      // grip
  g.userData = {drum, ham}; g.visible = false; scene.add(g); return g;
}
const mat4 = () => new THREE.Matrix4(), vec = a => new THREE.Vector3(a[0], a[1], a[2]);
function place(o, at, z, y){ const Z = z.clone().normalize(), X = new THREE.Vector3().crossVectors(y, Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); const YY = new THREE.Vector3().crossVectors(Z, X); o.quaternion.setFromRotationMatrix(mat4().makeBasis(X, YY, Z)); o.position.copy(at); }
function drawGun(fv, s, fr, i){
  for (const k of ['hilt', 'core', 'glow', 'trail']) fv[k].visible = false; if (fv.x2) for (const k of ['core', 'glow', 'trail']) fv.x2[k].visible = false; trailHist[i] = [];
  const g = guns[i] || (guns[i] = revolver()); g.visible = true;
  if (s.held) place(g, vec(s.h), vec(s.b), vec(s.t));
  else if (fr){ const a = vec(fr.slice(0, 3)), b = vec(fr.slice(3)); const at = a.clone().lerp(b, 0.3); at.y = Math.max(at.y, 0.03); place(g, at, b.sub(a), new THREE.Vector3(1, 0.15, 0)); }
  else g.visible = false;
  const c = REPLAY && REPLAY.gun && REPLAY.sh.e.f === i ? REPLAY.cock : 0; g.userData.ham.rotation.x = -0.9*c; g.userData.drum.rotation.z = c*Math.PI/3;
}
function hide(){ for (const k in guns) guns[k].visible = false; if (bullet) bullet.visible = false; }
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
  if (role === 'guest'){ const on = !!(S && S.so); if (S && on !== GUN) set(on, true); }
  if (!GUN){ phoneOff(); if (Object.keys(guns).length) hide(); return; }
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
  g.font = '14px Jost, system-ui'; g.fillStyle = '#bbb'; g.fillText(TOUCH.on || document.body.classList.contains('display') ? 'Tap to skip' : 'Click or press Space to skip', W/2, H - bar/2); g.textBaseline = 'alphabetic';
}

// ---- on the screen ---------------------------------------------------------------------------------------------
const camFov = f => FOV + (FOV_UP - FOV)*clamp((f.sb && f.sb.u) || 0, 0, 1) + (camera.aspect < 0.8 ? 10 : 0);
function hudDraw(c, S, me, Wd, Hd, part){
  const o = S.so, now = performance.now(), slot = part === 2 ? 2 : 1, f = S.f[me]; if (!o || !f) return;
  const big = (s, col, size, y) => { c.save(); c.textAlign = 'center'; c.font = `400 ${size}px Italiana, Georgia, serif`; c.shadowColor = '#000'; c.shadowBlur = 18; c.fillStyle = col; fitText(c, s, Wd/2, y, Wd); c.restore(); }, u = Math.min(Hd, Wd);
  const small = (s, y) => { c.save(); c.textAlign = 'center'; c.font = `400 ${part ? 18 : 22}px Jost, system-ui`; c.shadowColor = '#000'; c.shadowBlur = 8; c.fillStyle = '#f3f1ec'; fitText(c, s, Wd/2, y, Wd); c.restore(); };
  const lined = TOUCH.on || withSlot(slot, () => !!phone.g0), here = TOUCH.on || withSlot(slot, usingPhone);
  // the crosshair: only for lining up, before Steady. In the duel itself you aim by feel. (Not lined up yet: it marks their head, to sight at.)
  if (!TOUCH.on && here && f.al && o.ph === 'ready' && !S.over && (f.sb.u > 0.5 || !lined)){ const k = lined ? 1/Math.tan(camera.fov*Math.PI/360) : 0, x = Wd/2 + f.sb.x*k/camera.aspect*Wd/2, y = Hd/2 - f.sb.y*k*Hd/2; hudDraw.sight = now;
    c.save(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.shadowColor = '#000'; c.shadowBlur = 5; c.beginPath(); c.arc(x, y, 11, 0, 7); c.moveTo(x + 2, y); c.arc(x, y, 1.5, 0, 7); c.stroke(); c.restore(); }
  if (S.over || !here) return;
  if (o.ph === 'ready'){
    if (!lined){ big('Line up your sights', '#f4ead6', u*0.10, Hd*0.76); small(`Look along the ${lefty ? 'left' : 'right'} side of your phone at their head, then tap Calibrate`, Hd*0.76 + 38); }
    else { big(o.rd[me] ? 'Ready' : TOUCH.on ? 'Get ready' : 'Holster', '#f4ead6', u*0.10, Hd*0.76); small(o.rd[me] ? (o.rd.every(x => x) ? '' : 'Waiting for the other player') : 'Hold your phone down at your side, and keep it still', Hd*0.76 + 38); }
  }
  else if (o.ph === 'steady') big('Steady…', '#f4ead6', u*0.10, Hd*0.3);
  else if (o.ph === 'fire' && now - L.bigT < 1100){ const q = (now - L.bigT)/1100; c.globalAlpha = 1 - q*q; big('FIRE!', '#fff', u*(0.24 + 0.05*q), Hd*0.34); c.globalAlpha = 1; }
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-mode]'); if (b){ e.stopPropagation(); pick(b.dataset.mode === 'gun'); } });
const test = (F, x, y) => { const h = hitTest(foeOf(F), rayOf(F, x, y)); return h ? h.part + (VITAL[h.part] ? "*" : "") : "miss"; };
return {test, sightAt:() => hudDraw.sight || 0, set, pick, pickRow, reset, step, ctrl, tap, phoneShot, phoneUI, event, drawGun, hide, tick, replayFrame, hud:hudDraw, snap, snapGun, camFov, DIST, AIM_Y, Q, L, say};
})();
