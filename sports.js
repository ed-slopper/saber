// Table tennis and bowling: two quick test versions, both in the saber duel's hall, to see whether they are fun
// before they get places of their own. SPORT is 'pong', 'bowl' or ''. One player (against the AI, or alone at
// bowling). They work from how the phone turns and leave the saber's hand tracking alone.
const SP = (() => {
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = x => { x = clamp(x, 0, 1); return x*x*(3 - 2*x); }, rand = (a, b) => a + Math.random()*(b - a);
const GAMES = {
  // y: height of the playing surface; L, W: half its length and width; net: height over the surface; at: where a ball is met; T: flight time, soft and hard
  // early, late: how far off (seconds) a swing may be; swing: how fast the phone must turn (rad/s); stand: where players stand; run: their speed
  pong:{y:.76, L:1.37, W:.7625, net:.1525, r:.021, e:.87, at:1.62, T:[.66, .40], early:.26, late:.15, swing:3.2, stand:2.02, run:3.2, side:.30, depth:[.70, 1.18], out:.62, head:.135},};
const LAG = .05;                                             // a swing reaches this screen about this late
const LANE = {foul:5.6, head:-6.9, end:-8.5, w:.525, br:.108};
const Q = {ph:'serve', t:0, wait:0, sc:[0, 0], srv:0, turn:0, b:0, hit:null, tc:0, cp:null, ai:true, aiT:0, msg:'', msgT:-9, ball:{p:{x:0, y:-5, z:0}, v:{x:0, y:0, z:0}}, rally:0};
const B = {ph:'aim', rolls:[], pins:[], p:{x:0, y:0, z:0}, v:{x:0, y:0, z:0}, t:0, hook:0, gutter:false, cam:0, spin:0, tilt:0};
const HOOK = .0112;                                          // how hard a full twist curls the ball: about the width of the lane, however fast it goes
const cfg = () => GAMES[SPORT];

// ---- the phone ---------------------------------------------------------------------------------------------------
const wrap = a => a - 2*Math.PI*Math.round(a/(2*Math.PI));
const turned = (v, c) => { const q = Math.cos(c), s = Math.sin(c); return V(v.x*q - v.y*s, v.z, -(v.x*s + v.y*q)); };      // phone (earth) directions → the hall, with the screen straight ahead
// table tennis: the phone is the paddle. Lined up once with its back flat towards the screen; from there the paddle turns exactly as the phone does
const flat = () => { const z = phoneNow().z, b = V(-z.x, -z.y, -z.z); return {flat:1, yaw:Math.atan2(b.x, b.y), tip:Math.asin(clamp(b.z, -1, 1))}; };
const face = (v, g) => { const w = turned(v, g.yaw), q = Math.cos(g.tip), s = Math.sin(g.tip); return V(w.x, w.y*q + w.z*s, w.z*q - w.y*s); };
function ctrl(){
  if (curSlot === 1 && TOUCH.on && !usingPhone()){ const t = SP.tp || {n:0, x:0}; return {have:1, touch:1, n:t.n, w:9, aim:t.x, hook:0, d:V(.25, .9, -.35), f:V(0, .2, -1), lh:lefty}; }
  if (!usingPhone()) return {have:0, lh:lefty};
  const R = phoneNow(), c = phone.g0 ? phone.g0.yaw : Math.atan2(R.y.x, R.y.y), pg = SPORT === 'pong', ok = !!phone.g0 && !(pg && phone.re), d = pg ? ok ? face(R.y, phone.g0) : V(0, 1, 0) : turned(R.y, c), f = pg ? ok ? face(R.z, phone.g0) : V(0, 0, 1) : turned(R.z, c), av = phone.av || V(), w = len(av), now = performance.now(), s = phone.sp || (phone.sp = {n:0, at:0, arm:true, pk:0, aim:0, hook:0, hang:0, tw:0});
  s.pk = Math.max(w, s.pk*.93);
  if (SPORT === 'bowl'){      // let it hang, then swing it forward: it goes as the phone comes up past the bottom of the swing
    if (d.y < -.62) s.hang = now;
    const tw = dot(av, R.y); s.tw = Math.abs(tw) > Math.abs(s.tw) ? tw : s.tw*.94; if (now - s.at < 450 && Math.abs(tw) > Math.abs(s.hook)) s.hook = tw;      // twisting the wrist, just before or just after letting go, spins the ball
    if (phone.g0 && s.hang && now - s.hang < 700 && d.y > -.42 && d.z < -.45 && w > 2.2 && now - s.at > 1200){ s.n++; s.at = now; s.hang = 0; s.pw = s.pk; s.aim = Math.atan2(d.x, -d.z); s.hook = s.tw; }
  } else { const need = cfg().swing; if (w < need*.55) s.arm = true; if (ok && s.arm && w > need && now - s.at > 260){ s.arm = false; s.at = now; s.n++; } }
  return {have:1, cal:ok, n:s.n, w:SPORT === 'bowl' ? s.pw || 0 : s.pk, aim:s.aim, hook:s.hook, d, f, lh:lefty};
}
function phoneTap(again){ if (SPORT === 'pong'){ if (!usingPhone() || curSlot > 1) return; if (phone.g0 && !phone.re){ if (again) phone.re = true; return; } const p = flat(); if (Math.abs(p.tip) > .8) return; phone.g0 = p; phone.re = false; if (phone.sp) phone.sp.at = performance.now(); buzzPhone(0, 'hit', .6); SO.sfxClick(); return; }      // (a thumb on the screen while you play changes nothing: only the Recalibrate button does)
  if (!usingPhone() || curSlot > 1) return; const p = SO.read(); if (Math.abs(p.pitch) > .9) return; phone.g0 = p; if (phone.sp) phone.sp.hang = 0; buzzPhone(0, 'hit', .6); SO.sfxClick(); }
function tap(e){ const t = SP.tp || (SP.tp = {n:0, x:0}); t.n++; t.x = SPORT === 'bowl' ? (e.clientX/innerWidth*2 - 1)*.5 : 0; }
function phoneTell(){ withSlot(1, () => { if (!phoneConn || !phoneConn.open) return;
  const pg = SPORT === 'pong', s = pg && (!phone.g0 || phone.re) ? ['Hold it up like a paddle, its back flat towards the TV', 'aim flat', 'Calibrate'] : !phone.g0 ? ['Point your phone at the screen', 'aim', 'Calibrate'] : SPORT === 'bowl' ? [B.ph === 'aim' ? 'Point it at the floor, then swing it up at the screen. Twist your wrist to spin the ball. Keep hold of it!' : 'Rolling…', 'aim', ''] : [Q.ph === 'serve' && Q.srv === 0 ? 'Swing to serve' : Q.ph === 'over' ? 'Game over' : 'Swing!', pg ? 'aim flat' : 'aim', '', pg ? 'Recalibrate' : ''];
  const k = 'p' + s.join('|'); if (phone.gk === k) return; phone.gk = k; phoneConn.send({t:'gun', on:1, s:s[0], c:s[1], b:s[2], a:s[3]}); }); }

// ---- sounds ------------------------------------------------------------------------------------------------------
const snd = {
  hit:k => SPORT === 'pong' ? (SO.tone(1250, 980, .55*k, .05), SO.burst('bandpass', 2400, 1500, .5*k, .03)) : (SO.tone(300, 150, .8*k, .09), SO.burst('bandpass', 1300, 600, .9*k, .06), SO.tone(690, 640, .14*k, .16)),
  bounce:k => SPORT === 'pong' ? (SO.tone(1750, 1500, .35*k, .035), SO.burst('highpass', 3000, 2000, .2*k, .02)) : (SO.tone(190, 95, .6*k, .07), SO.burst('lowpass', 900, 300, .4*k, .05)),
  swish:() => SO.burst('bandpass', 500, 1400, .22, .16), net:() => SO.burst('lowpass', 700, 200, .5, .14),
  pin:k => { SO.tone(rand(780, 1150), rand(600, 800), .30*k, .09, 'triangle'); SO.burst('bandpass', rand(1500, 2600), 900, .5*k, .06); },
  roll:() => { SO.burst('lowpass', 170, 120, .9, .9); SO.burst('lowpass', 240, 140, .5, 1.9, .25); }, drop:() => { SO.tone(120, 50, .9, .14); SO.burst('lowpass', 500, 150, .6, .10); },
  win:() => [523, 659, 784].forEach((f, i) => SO.tone(f, f, .22, .35, 'triangle', i*.09)), lose:() => [330, 262].forEach((f, i) => SO.tone(f, f*.98, .18, .3, 'triangle', i*.12))};
const say = s => { Q.msg = s; Q.msgT = Q.t; };

// ---- table tennis ---------------------------------------------------------------------------------------
// one step of the ball; tells what it did
function fly(b, dt, g){
  const z0 = b.p.z; b.v.y -= 9.8*dt; b.p = add(b.p, mul(b.v, dt)); let ev = '';
  if (z0*b.p.z <= 0 && z0 !== b.p.z && b.p.y < g.y + g.net + g.r*.5 && b.p.y > g.y - .05 && Math.abs(b.p.x) < g.W + .12){ b.p.z = z0; b.v.z *= -.10; b.v.x *= .3; ev = 'net'; }
  const over = SPORT === 'tennis' || (Math.abs(b.p.x) < g.W + .015 && Math.abs(b.p.z) < g.L + .015);
  if (b.v.y < 0 && over && b.p.y <= g.y + g.r && b.p.y > g.y - .12){ b.p.y = g.y + g.r; b.v.y *= -g.e; b.v.x *= .92; b.v.z *= .92; ev = 'bounce'; }
  else if (b.v.y < 0 && b.p.y <= g.r){ b.p.y = g.r; b.v.y *= -.6; b.v.x *= .7; b.v.z *= .7; ev = 'floor'; }
  return ev;
}
const inside = (p, g) => Math.abs(p.x) <= g.W + g.r && Math.abs(p.z) <= g.L + g.r;
// hit it from p so that it lands at (x, z): the flight is made longer (higher) until it clears the net
function send(from, p, x, z, T){
  const g = cfg(), b = Q.ball; for (let i = 0; i < 60; i++, T += .02){ const vy = (g.y + g.r - p.y + 4.9*T*T)/T, tn = -p.z/((z - p.z)/T); b.v = V((x - p.x)/T, vy, (z - p.z)/T); if (p.y + vy*tn - 4.9*tn*tn > g.y + g.net + g.r + (SPORT === 'pong' ? .035 : .16)) break; }
  b.p = {...p}; Q.turn = 1 - from; Q.b = 0; Q.ph = 'rally'; Q.hit = null; Q.rally++;
  // when and where the other player meets it
  const c = {p:{...b.p}, v:{...b.v}}, s = Q.turn ? -1 : 1; let n = 0, t = 0; Q.cp = null;
  for (; t < 4; t += 1/240){ const e = fly(c, 1/240, g); if (e === 'net' || e === 'floor') break; if (e === 'bounce' && ++n > 1) break; if (n && (c.p.z*s >= g.at || (c.v.y < 0 && c.p.y < g.y + (SPORT === 'pong' ? .10 : .55) && t > .2))) { Q.cp = {...c.p}; break; } }
  Q.tc = Q.t + t; const k = AI.skill, wide = Q.cp ? Math.abs(Q.cp.x - fighters[1].pos.x)/g.W : 0; Q.ai = Math.random() < .80 + .19*k - .13*clamp(wide - .5, 0, 1.4)*(1 - .6*k) - .10*clamp((g.T[0] - T)/(g.T[0] - g.T[1]), 0, 1)*(1 - k);
}
function point(w, why){
  if (Q.ph !== 'rally') return; Q.ph = 'point'; Q.wait = 1.8; Q.sc[w]++; Q.cp = null; const a = Q.sc[w], b = Q.sc[1 - w], need = SPORT === 'pong' ? 7 : 4; Q.n = (Q.n || 0) + 1;
  if (a >= need && a - b >= 2){ Q.ph = 'over'; Q.wait = 4.5; say(w ? 'AI wins' : 'You win!'); } else say(why || (w ? 'AI\'s point' : 'Your point')); w ? snd.lose() : snd.win();
}
function serve(){ Q.ph = 'serve'; Q.srv = ((Q.n || 0) >> 1)%2; Q.wait = 1.1; Q.cp = null; Q.hit = null; Q.rally = 0; Q.b = 0; }
const calls = ['0', '15', '30', '40'];
function scoreText(){ const [a, b] = Q.sc; if (SPORT === 'pong') return `You ${a} – ${b} AI`; if (a >= 3 && b >= 3) return a === b ? 'Deuce' : a > b ? 'Advantage you' : 'Advantage AI'; return `You ${calls[Math.min(a, 3)]} – ${calls[Math.min(b, 3)]} AI`; }
function stepBall(dt, c){
  const g = cfg(), b = Q.ball, F = fighters[0], O = fighters[1], sd = c.lh ? -1 : 1; Q.t += dt;
  const swung = c.have && F.sn !== null && c.n > F.sn; if (c.have && (F.sn === null || swung)) F.sn = c.n; if (swung){ F.swT = Q.t; F.pw = 0; snd.swish(); } if (Q.t - (F.swT ?? -9) < .35) F.pw = Math.max(F.pw || 0, c.w || 0);
  if (Q.ph === 'serve'){
    const me = Q.srv === 0, S = me ? F : O, z = me ? 1 : -1; b.p = V(S.pos.x + (me ? sd*g.side*.7 : -g.side*.7), SPORT === 'pong' ? 1.02 + .02*Math.sin(Q.t*4) : 1.25 + .04*Math.sin(Q.t*3), z*(g.stand - (SPORT === 'pong' ? .42 : .55))); b.v = V(); Q.wait -= dt;
    if (me ? swung && Q.wait < .7 : Q.wait < 0 && c.have && (c.cal || c.touch)){ snd.hit(.9); S.swT = Q.t; send(me ? 0 : 1, b.p, rand(-.5, .5)*g.W, -z*rand(...g.depth), g.T[0]); if (me) buzzPhone(0, 'hit', .7); }
  } else {
    if (swung && Q.ph === 'rally' && Q.turn === 0 && Q.cp && !Q.hit){ const off = Q.t - LAG - Q.tc; if (off > -g.early && off < g.late) Q.hit = {u:off < 0 ? off/g.early : off/g.late, at:Math.max(Q.t, Q.tc - .03)}; }
    if (Q.hit && Q.t >= Q.hit.at && Q.ph === 'rally'){ const u = Q.hit.u, pw = clamp(((F.pw || 5) - g.swing)/12, 0, 1); snd.hit(.7 + .3*pw); lastBuzz = 0; buzzPhone(0, 'hit', .6 + .4*pw); send(0, b.p, sd*u*g.W*1.03 + rand(-.08, .08)*g.W, -rand(...g.depth), g.T[0] + (g.T[1] - g.T[0])*pw); }      // early goes across you, late goes to your racket side
    else if (Q.ph === 'rally' && Q.turn === 1 && Q.cp && Q.ai && Q.t >= Q.tc){ const k = AI.skill; O.swT = Q.t; snd.hit(.6); send(1, b.p, rand(-1, 1)*g.W*(.35 + .5*k), rand(...g.depth), g.T[0] + (g.T[1] - g.T[0])*rand(0, .15 + .75*k)); }
    const e = fly(b, dt, g); if (e === 'net') snd.net(); else if (e && Math.abs(b.v.y) > .5) snd.bounce(clamp(Math.abs(b.v.y)/4, .15, 1));
    if (Q.ph === 'rally' && e){ const hitter = 1 - Q.turn, side = b.p.z > 0 ? 0 : 1;
      if (e === 'net') point(Q.turn, 'Net'); else if (Q.b) point(hitter, Q.turn ? '' : 'Missed'); else if (e === 'floor' || side !== Q.turn || !inside(b.p, g)) point(Q.turn, 'Out'); else Q.b = 1; }
    if (Q.ph === 'rally' && Math.abs(b.p.z) > g.at + (SPORT === 'pong' ? 2.6 : 3.5)) point(Q.b ? 1 - Q.turn : Q.turn, Q.b ? '' : 'Out');
    if (Q.ph === 'point' || Q.ph === 'over'){ Q.wait -= dt; if (Q.wait < 0){ if (Q.ph === 'over'){ Q.sc = [0, 0]; Q.n = 0; } serve(); } }
  }
  // the players run to the ball by themselves
  for (const [P, i, s] of [[F, 0, sd], [O, 1, -1]]){ const mine = Q.cp && Q.turn === i && Q.ph === 'rally', want = mine && (i === 0 || Q.ai || Math.abs(Q.cp.x) < g.W*.6) ? Q.cp.x - s*g.side : 0, lim = g.W + g.out, d = clamp(want, -lim, lim) - P.pos.x, v = g.run*(mine ? 1 : .55); P.pos.x += clamp(d*8, -v, v)*dt; P.pos.z = (i ? -1 : 1)*g.stand; }
}
// the arm: rests by the side, reaches for the ball as it comes, and the racket turns with the phone
function arm(P, i, c, dt){
  const g = cfg(), s = i ? 1 : c.lh ? -1 : 1, Bs = basisOf(P), o = P.pos, W = (x, y, z) => toWorld(Bs, o, V(x, y, z)), since = Q.t - (P.swT ?? -9), sw = since < .32 ? Math.sin(Math.PI*since/.32) : 0;
  let d, n; if (!i && c.have && c.d){ d = c.d; n = c.f; } else { const a = i ? -.5 + (since < .32 ? 1.7*sm(since/.32) : 0) : 0; d = norm(add(add(mul(Bs.r, s*(.75 - .6*a)), mul(UP, .55)), mul(Bs.f, .35 + .5*a))); n = norm(cross(d, cross(Bs.f, d))); }
  let h = W(s*(.30 - .10*sw), SPORT === 'pong' ? 1.06 : 1.0, .30 + .16*sw); const near = Q.cp && Q.turn === i ? sm(1 - Math.abs(Q.t - Q.tc)/.38) : 0;
  if (near > 0) h = lerpV(h, sub(Q.cp, mul(d, g.head)), near*.85);
  P.ah = P.ah ? lerpV(P.ah, h, 1 - Math.exp(-dt*22)) : h; P.ad = P.ad ? norm(lerpV(P.ad, d, 1 - Math.exp(-dt*(i ? 30 : 45)))) : d; let x = cross(P.ad, n); x = len(x) < .05 ? Bs.r : norm(x); P.rn = norm(cross(x, P.ad)); reach(P, P.ah, P.ad, s);
}
function reach(P, h, d, s){ const q = P.saber; q.hand = s > 0 ? 6 : 9; q.d = d; q.v = V(); q.dv = V(); const S = P.pose[s > 0 ? 4 : 7]; if (S){ const off = sub(h, S), l = len(off); if (l > REACH) h = add(S, mul(off, REACH/l)); } q.h = h; }

// ---- bowling ---------------------------------------------------------------------------------------------------------
function rack(){ B.pins = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) B.pins.push({x:(i - r/2)*.3048, z:LANE.head - r*.264, vx:0, vz:0, a:0, dx:0, dz:-1, down:false, gone:false, y:0}); }
function frames(){      // ordinary ten-pin scoring
  const r = B.rolls, out = []; let i = 0, sum = 0, ok = true;
  for (let f = 0; f < 10; f++){ const a = r[i], b = r[i + 1], c = r[i + 2], m = []; let pts = null, n;
    if (f < 9){ if (a === 10){ m.push('X'); n = 1; if (c !== undefined) pts = 10 + b + c; } else { n = 2; if (a !== undefined) m.push(a || '–'); if (b !== undefined){ m.push(a + b === 10 ? '/' : b || '–'); if (a + b < 10) pts = a + b; else if (c !== undefined) pts = 10 + c; } } }
    else { n = 3; const k = r.slice(i, i + 3); k.forEach((v, q) => { const fresh = q === 0 || (q === 1 && k[0] === 10) || (q === 2 && (k[1] === 10 && k[0] === 10 || k[0] !== 10)); m.push(v === 10 && fresh ? 'X' : !fresh && v + k[q - 1] === 10 ? '/' : v || '–'); }); if (k.length === 3 || (k.length === 2 && a + b < 10)) pts = k.reduce((x, y) => x + y, 0); }
    if (pts === null) ok = false; if (ok) sum += pts; out.push({m, sum:ok ? sum : null, open:pts === null && i <= r.length && (i === r.length || i + n > r.length)}); i = Math.min(i + n, 1e3); if (a === undefined) i = 1e3; }
  return out;
}
function afterRoll(){      // 'next' ball at the same pins, 'fresh' pins, or 'done'
  const r = B.rolls; let i = 0; for (let f = 0; f < 9; f++){ if (i >= r.length) return 'fresh'; if (r[i] === 10) i++; else { if (i + 1 >= r.length) return 'next'; i += 2; } }
  const k = r.slice(i); if (!k.length) return 'fresh'; if (k.length === 1) return k[0] === 10 ? 'fresh' : 'next'; if (k.length === 2) return k[0] === 10 ? (k[1] === 10 ? 'fresh' : 'next') : k[0] + k[1] === 10 ? 'fresh' : 'done'; return 'done';
}
function knock(p, vx, vz, k = 1){ const v = Math.hypot(vx, vz); p.vx += vx; p.vz += vz; if (!p.down && v > .22){ p.down = true; p.dx = vx/v; p.dz = vz/v; p.w = clamp(v*1.4, 1.5, 7); if (performance.now() - (B.clk || 0) > 22){ B.clk = performance.now(); snd.pin(clamp(v/3, .3, 1)*k); } } }
function stepBowl(dt, c){
  Q.t += dt; B.t += dt; const F = fighters[0], s = c.lh ? -1 : 1, go = c.have && F.sn !== null && c.n > F.sn; if (c.have && (F.sn === null || go)) F.sn = c.n;
  if (B.ph === 'aim' && go){ const sp = 5.2 + 4.6*clamp((c.w - 2.5)/10, 0, 1), a = clamp(c.aim, -.6, .6)*.08; F.swT = Q.t; B.ph = 'roll'; B.t = 0; B.pinT = 0; B.gutter = false; B.p = V(0, LANE.br, LANE.foul - .1); B.v = V(Math.sin(a)*sp, 0, -Math.cos(a)*sp); B.hook = 0; B.sp = sp; B.was = B.pins.filter(p => p.down).length; snd.drop(); snd.roll(); }
  if (B.ph === 'roll'){
    if (B.t < .5) B.hook = Math.sign(c.hook || 0)*clamp((Math.abs(c.hook || 0) - 2.5)/8, 0, 1);      // -1 curls hard left, 1 hard right
    const b = B.p; if (!B.gutter && b.z > LANE.end){ B.v.x += B.hook*HOOK*B.sp*B.sp*dt*sm((LANE.foul - b.z)/9); if (Math.abs(b.x) > LANE.w){ B.gutter = true; B.v.x = 0; b.x = Math.sign(b.x)*(LANE.w + .13); b.y = .03; snd.drop(); } }
    B.p = add(b, mul(B.v, dt)); if (B.p.z < LANE.end){ B.v.y -= 9.8*dt; } B.spin += len(B.v)*dt/LANE.br; B.tilt += B.hook*16*dt;
    if (!B.gutter && B.p.z < LANE.head + .5) for (const p of B.pins){ if (p.gone || p.a > .9) continue; const dx = p.x - B.p.x, dz = p.z - B.p.z, d = Math.hypot(dx, dz); if (d < LANE.br + .058 && d > 1e-4){ const nx = dx/d, nz = dz/d, rel = (B.v.x - p.vx)*nx + (B.v.z - p.vz)*nz; if (rel > 0){ const j = 1.85*rel*(6.6*1.5)/(6.6 + 1.5); knock(p, nx*j/1.5, nz*j/1.5); B.v.x -= nx*j/6.6; B.v.z -= nz*j/6.6; } } }
    if (B.p.z < LANE.head || B.t > 6) B.pinT += dt; if (B.pinT > 2.4){ const n = B.pins.filter(p => p.down).length - B.was, first = B.was === 0; B.rolls.push(n); const all = B.pins.every(p => p.down); say(all ? first ? 'Strike!' : 'Spare!' : B.gutter && !n ? 'Gutter' : n ? String(n) : 'Missed'); all ? snd.win() : 0; B.ph = 'score'; B.t = 0; B.nxt = afterRoll(); }
  } else if (B.ph === 'score' && B.t > 1.5){ if (B.nxt === 'done'){ B.ph = 'over'; B.t = 0; say(`Game over: ${frames()[9].sum}`); } else { if (B.nxt === 'fresh') rack(); else B.pins.forEach(p => { if (p.down) p.gone = true; }); B.ph = 'aim'; B.t = 0; } }
  else if (B.ph === 'over' && B.t > 6){ B.rolls = []; rack(); B.ph = 'aim'; B.t = 0; }
  // the pins: they slide, tip over and take others with them
  const P = B.pins; for (const p of P){ if (p.gone) continue; if (p.down && p.a < 1.5708) p.a = Math.min(1.5708, p.a + (p.w += 9*dt)*dt); const v = Math.hypot(p.vx, p.vz); if (v){ const k = Math.max(0, v - 2.0*dt)/v; p.vx *= k; p.vz *= k; p.x += p.vx*dt; p.z += p.vz*dt; } if (p.z < LANE.end || Math.abs(p.x) > .82){ p.y -= 3*dt; if (p.y < -1.5) p.gone = p.down = true; } }
  for (const p of P){ if (p.gone || !p.down) continue; const l = .36*Math.sin(p.a); for (const q of P){ if (q === p || q.gone || q.down) continue; const t = clamp((q.x - p.x)*p.dx + (q.z - p.z)*p.dz, 0, l), dx = q.x - p.x - p.dx*t, dz = q.z - p.z - p.dz*t, d = Math.hypot(dx, dz); if (d < .135){ const v = Math.max(Math.hypot(p.vx, p.vz), l ? p.w*.13 : 0), nx = d > .01 ? dx/d : p.dx, nz = d > .01 ? dz/d : p.dz; if (v > .2){ knock(q, (nx*.7 + p.dx*.3)*v*.9, (nz*.7 + p.dz*.3)*v*.9, .7); p.vx *= .7; p.vz *= .7; } } } }
  // you, with the ball in your hand
  const d = c.have && c.d ? c.d : V(0, -1, -.05), S = F.pose[s > 0 ? 4 : 7] || V(s*.18, 1.4, F.pos.z), dn = norm(lerpV(V(0, -1, -.1), d, .85)); F.pos.x = -s*.22; F.pos.z = LANE.foul + .75; F.ah = F.ah ? lerpV(F.ah, add(S, mul(dn, .54)), 1 - Math.exp(-dt*25)) : add(S, mul(dn, .54)); F.rn = V(0, 0, -1); reach(F, F.ah, V(s, .05, 0), s);
}

// ---- each round, each step ---------------------------------------------------------------------------------------------
function setup(){ const g = cfg() || null, z = g ? g.stand : LANE.foul + .75, c = colOf(1) || '#3aa0ff'; fighters = [makeFighter(0, V(0, 0, z), nameOf(1), c, 1, V(0, 0, -1)), makeFighter(1, g ? V(0, 0, -z) : V(-2.4, 0, 4.6), 'AI', c === '#ff3a3a' ? '#3aa0ff' : '#ff3a3a', 0, g ? V(0, 0, 1) : norm(V(1, 0, -1.2)))]; }
function reset(){
  READY.on = false; Object.assign(Q, {t:0, wait:0, sc:[0, 0], n:0, msg:'', msgT:-9}); for (const F of fighters){ F.sn = null; F.swT = -9; F.pw = 0; F.ah = F.ad = null; F.rn = V(0, 0, 1); F.rdy = true; F.saber.on = false; }
  Q.ball.p = V(0, -5, 0); Q.ball.v = V(); if (SPORT === 'bowl'){ B.ph = 'aim'; B.rolls = []; B.t = 0; rack(); } else serve();
}
function step(dt, ctrls){
  if (!(dt > 0)) return; gameTime += dt; stepCount++; const ratio = lastSdt > 0 ? dt/lastSdt : 1; lastSdt = dt; const c = ctrls[0] || {}, F = fighters[0], O = fighters[1];
  if (SPORT === 'bowl'){ stepBowl(dt, c); O.saber.h = toWorld(basisOf(O), O.pos, V(.3, .84, .05)); O.saber.d = V(0, 1, 0); O.saber.held = false; } else { O.saber.held = true; const n = Math.max(1, Math.ceil(dt/.004)); for (let i = 0; i < n; i++) stepBall(dt/n, i ? {...c, n:F.sn === null ? c.n : F.sn} : c); arm(F, 0, c, dt); arm(O, 1, {}, dt); }
  for (const P of fighters){ computePose(P); bodyStep(P, dt, ratio); }
}
const snapR = F => ({sp:1, n:P3(F.rn || V(0, 0, 1))}), snap = () => ({k:SPORT});

// ---- what it looks like: plain shapes in the hall for now -----------------------------------------------------------------
let G = null; const sets = {}, bats = {}, X = {};
function build(){
  if (G) return; G = new THREE.Group(); scene.add(G); const top = new THREE.DirectionalLight(0xfff0dc, .35), low = new THREE.HemisphereLight(0xa8c4ff, 0x402a1c, .22); top.position.set(2.5, 8, 5); G.add(top, low);
  const mat = (c, r = .6, m = 0, s = '') => FILM.filmMat({color:new THREE.Color(c).multiplyScalar(.42), roughness:r, metalness:m}, s), box = (to, m, x, y, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const white = mat(0xc8ccd2, .5), steel = mat(0x23262c, .4, .8), netM = new THREE.MeshBasicMaterial({transparent:true, side:THREE.DoubleSide, depthWrite:false});
  { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.strokeStyle = '#cfd6e0'; q.lineWidth = 7; q.strokeRect(0, 0, 64, 64); const t = netM.map = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; netM.opacity = .75; }
  const net = (to, w, y, h, cell) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i)*w/cell, u.getY(i)*h/cell); const o = new THREE.Mesh(g, netM); o.position.set(0, y + h/2, 0); o.renderOrder = 2; to.add(o); box(to, white, 0, y + h, 0, w, SPORT === 'x' ? 0 : h*.07, .012); };
  { const g = sets.pong = new THREE.Group(), c = GAMES.pong, blue = mat(0x08244c, .8); box(g, blue, 0, c.y - .015, 0, c.W*2, .03, c.L*2); for (const s of [-1, 1]){ box(g, white, s*(c.W - .01), c.y + .001, 0, .02, .003, c.L*2); box(g, white, 0, c.y + .001, s*(c.L - .01), c.W*2, .003, .02); for (const k of [-1, 1]) box(g, steel, s*(c.W - .12), c.y/2 - .02, k*(c.L - .25), .05, c.y - .03, .05); box(g, steel, s*(c.W + .07), c.y + .06, 0, .02, .19, .02); } box(g, white, 0, c.y + .001, 0, .004, .003, c.L*2); net(g, c.W*2 + .15, c.y, c.net, .022); G.add(g); }
  { const g = sets.bowl = new THREE.Group(), wood = mat(0x7a4a22, .95, 0, '{ float b = floor(vWPos.x/.027), n = n3(vec3(b*7.3, vWPos.z*.7, 2.)), s = n3(vec3(vWPos.x*160., vWPos.z*3., b)); diffuseColor.rgb *= .62 + .5*n + .2*s; fRough = .95; }'), len = LANE.foul - LANE.end; box(g, wood, 0, -.03, (LANE.foul + LANE.end)/2, LANE.w*2, .066, len); box(g, mat(0x6d4523, .3), 0, -.035, LANE.foul + 1.2, 3.2, .072, 2.4); box(g, white, 0, .004, LANE.foul, LANE.w*2, .004, .05);
    for (const s of [-1, 1]){ box(g, mat(0x08090b, .5, .5), s*(LANE.w + .13), -.02, (LANE.foul + LANE.end)/2, .25, .03, len); box(g, steel, s*(LANE.w + .29), .05, (LANE.foul + LANE.end)/2, .06, .16, len); box(g, steel, s*.95, .7, LANE.end + .5, .12, 1.4, 1.9); for (let i = 0; i < 3; i++) box(g, mat(0x3a1408, .4), s*(.12 + i*.12), .0045, LANE.foul - 3.6 - (2 - i)*.28, .03, .003, .16); } box(g, steel, 0, 1.35, LANE.end + .5, 2.0, .5, 1.9); const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .06), new THREE.MeshBasicMaterial({color:new THREE.Color(1.2, 3, 7)})); glow.position.set(0, 1.12, LANE.end + 1.46); g.add(glow); box(g, mat(0x050608, .9), 0, .5, LANE.end - .5, 1.8, 1.4, .05);
    const pin = new THREE.LatheGeometry([[0, 0], [.026, 0], [.031, .012], [.046, .06], [.0605, .115], [.055, .17], [.036, .22], [.024, .255], [.0235, .275], [.029, .31], [.0325, .342], [.027, .368], [.012, .380], [0, .381]].map(p => new THREE.Vector2(...p)), 24), pm = mat(0xffffff, .22, 0, '{ float y = vRest.y, s = step(.232, y)*step(y, .243) + step(.256, y)*step(y, .267); diffuseColor.rgb = mix(vec3(.34, .33, .31), vec3(.22, .008, .006), s); }');
    X.pins = Array.from({length:10}, () => { const o = new THREE.Mesh(pin, pm); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = true; g.add(o); return o; }); X.bowl = new THREE.Mesh(new THREE.SphereGeometry(LANE.br, 40, 28), mat(0xffffff, .10, .1, '{ float n = n3(vRest*22.), m = n3(vRest*55.); diffuseColor.rgb = mix(vec3(.010, .025, .10), vec3(.03, .12, .30), smoothstep(.35, .8, n*.7 + m*.3)); vec3 h = normalize(vRest); if (h.y > .5 && (length(h.xz - vec2(.12, 0.)) < .11 || length(h.xz + vec2(.13, .13)) < .10 || length(h.xz - vec2(-.13, .13)) < .10)) diffuseColor.rgb = vec3(.002); }')); X.bowl.castShadow = true; g.add(X.bowl); G.add(g); }
  X.ball = {pong:new THREE.Mesh(new THREE.SphereGeometry(GAMES.pong.r, 20, 14), new THREE.MeshStandardMaterial({color:0xffffff, emissive:0xffb060, emissiveIntensity:.55, roughness:.4}))}; for (const k in X.ball) G.add(X.ball[k]);
  X.shade = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0, transparent:true, opacity:.55, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4})); X.shade.renderOrder = 1; G.add(X.shade);
  X.trail = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(42), 3)).setAttribute('color', new THREE.BufferAttribute(new Float32Array(42), 3)), new THREE.LineBasicMaterial({vertexColors:true, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false})); X.trail.frustumCulled = false; G.add(X.trail); X.tr = [];
  X.mat = mat; X.netM = netM;
}
function bat(i){      // handle at 0, the head along +y, its face along z
  const k = SPORT + i; if (bats[k]) return bats[k]; const g = bats[k] = new THREE.Group(), add = (geo, m, y, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, z); o.castShadow = true; g.add(o); return o; }, M = X.mat;
  if (SPORT === 'pong'){ const disc = r => new THREE.CylinderGeometry(r, r, .0035, 36).rotateX(Math.PI/2); add(disc(.078), M(0xa8743c, .6), .135).scale.z = 2; add(disc(.076), M(0x9c0c0a, .7), .135, .0045); add(disc(.076), M(0x0a0a0c, .7), .135, -.0045); add(new THREE.BoxGeometry(.028, .11, .022), M(0x8a5a2c, .6), .01); }
  else { const c = M(i ? 0x9c1410 : 0x1450a0, .3, .3), h = add(new THREE.TorusGeometry(.13, .0095, 10, 44), c, .50); h.scale.y = 1.28; const s = add(new THREE.CircleGeometry(.128, 36), X.netM.clone(), .50); s.scale.y = 1.28; const u = s.geometry.attributes.uv; for (let q = 0; q < u.count; q++) u.setXY(q, u.getX(q)*14, u.getY(q)*14); for (const e of [-1, 1]){ const r = add(new THREE.CylinderGeometry(.0075, .0075, .17, 8), c, .275); r.position.x = e*.032; r.rotation.z = -e*.40; } add(new THREE.CylinderGeometry(.013, .012, .13, 12), c, .15); add(new THREE.CylinderGeometry(.0165, .0175, .19, 12), M(0x0c0c0e, .85), .0); }
  scene.add(g); return g;
}
function racket(fv, s, i){
  for (const k of ['hilt', 'core', 'glow', 'trail']) fv[k].visible = false; if (typeof i !== 'number' || SPORT === 'bowl' || !X.mat) return; const g = bat(i); g.visible = !!s.held;
  const y = v3(...s.d).normalize(), z = v3(...(s.n || [0, 0, 1])); z.addScaledVector(y, -z.dot(y)).normalize(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3().crossVectors(y, z), y, z)); g.position.set(...s.h);
}
function tick(){      // every frame, after the round has moved on
  for (const k in bats) if (!SPORT || !k.startsWith(SPORT)) bats[k].visible = false; if (!SPORT || !film){ if (G) G.visible = false; return; }
  build(); G.visible = true; for (const k in sets) sets[k].visible = k === SPORT; for (const k in X.ball) X.ball[k].visible = k === SPORT; X.trail.visible = !!cfg(); phoneTell();
  if (SPORT === 'bowl'){
    X.shade.visible = false; X.pins.forEach((o, i) => { const p = B.pins[i]; o.visible = !!p && !p.gone; if (!o.visible) return; o.position.set(p.x, .003 + p.y + .045*Math.sin(p.a), p.z); o.quaternion.setFromAxisAngle(v3(p.dz, 0, -p.dx), p.a); });
    const F = fighters[0], hand = B.ph !== 'roll'; X.bowl.visible = B.ph === 'aim' || (B.ph === 'roll' && B.p.y > -2); if (hand) X.bowl.position.set(F.saber.h.x, F.saber.h.y - .11, F.saber.h.z); else { X.bowl.position.set(B.p.x, B.p.y, B.p.z); X.bowl.rotateOnWorldAxis(v3(1, 0, 0), (X.s0 || 0) - B.spin); X.bowl.rotateOnWorldAxis(v3(0, 0, -1), B.tilt - (X.t0 || 0)); } X.s0 = B.spin; X.t0 = B.tilt; return; }
  const g = cfg(), p = Q.ball.p; X.ball[SPORT].position.set(p.x, p.y, p.z); const onT = SPORT === 'tennis' || (Math.abs(p.x) < g.W && Math.abs(p.z) < g.L), h = p.y - (onT ? g.y : 0); X.shade.visible = h > 0; X.shade.position.set(p.x, (onT ? g.y : 0) + .006, p.z); X.shade.scale.setScalar(g.r*(1.1 + h*.7)); X.shade.material.opacity = .6/(1 + h*1.2);
  X.tr.unshift([p.x, p.y, p.z]); X.tr.length = Math.min(X.tr.length, 14); const a = X.trail.geometry.attributes, live = Q.ph === 'rally'; for (let i = 0; i < 14; i++){ const q = X.tr[Math.min(i, X.tr.length - 1)], k = live ? .5*(1 - i/13) : 0; a.position.setXYZ(i, ...q); a.color.setXYZ(i, k, k*.8, k*.5); } a.position.needsUpdate = a.color.needsUpdate = true;
}
function cam(S, me, aspect){
  const F = fighters[0], tall = aspect < .8 ? 14 : 0; let p, l, f; X.cx = (X.cx || 0) + ((F ? F.pos.x : 0) - (X.cx || 0))*.12;
  if (SPORT === 'pong'){ const e = S.f[me].p; p = v3(X.cx*.75, 1.78, GAMES.pong.stand + .72); l = v3(X.cx*.45, .70, -.35); f = 54; }
  else { const go = B.ph === 'roll' || B.ph === 'score' ? 1 : 0; B.cam += (go - B.cam)*(go ? .02 : .08); const k = sm(B.cam); p = v3(0, 1.70 - .35*k, LANE.foul + .85 - k*8.2); l = v3(0, .25 + .05*k, -3.6 - 3.4*k); f = 50; }
  f += tall; if (camera.fov !== f){ camera.fov = f; camera.updateProjectionMatrix(); } camera.position.copy(p); camera.lookAt(l);
}
function hudDraw(c, Wd, Hd){
  const u = Math.min(Hd, Wd), text = (s, big, size, y, a = 1) => { c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.font = `${big ? '400' : '500'} ${size}px ${big ? 'Italiana, Georgia, serif' : 'Jost, system-ui'}`; c.shadowColor = '#000'; c.shadowBlur = 12; c.fillStyle = '#f3f1ec'; fitText(c, s, Wd/2, y, Wd); c.restore(); };
  if (!TOUCH.on && !withSlot(1, usingPhone)) return;
  if (!TOUCH.on && withSlot(1, () => !phone.g0 || (SPORT === 'pong' && phone.re))){ const y = Hd*(SPORT === 'pong' ? .86 : .74); text('Get ready', 1, u*.09, y); text(SPORT === 'pong' ? 'Hold your phone up like a paddle, its back flat towards the TV, then tap Calibrate' : 'Point your phone at the middle of the screen and tap Calibrate', 0, 22, y + 36); return; }
  if (SPORT === 'bowl'){
    const fr = frames(), w = Math.min(64, (Wd - 24)/10), x0 = Wd/2 - w*5, y0 = TOUCH.on ? 8 : 54, h = 50; c.save(); c.textAlign = 'center'; fr.forEach((f, i) => { const x = x0 + i*w; c.fillStyle = '#05070dc0'; c.fillRect(x, y0, w - 2, h); c.fillStyle = '#f3f1ec'; c.font = '500 16px Jost, system-ui'; c.fillText(f.m.join(' '), x + w/2 - 1, y0 + 19); c.font = '400 18px Jost, system-ui'; if (f.sum !== null) c.fillText(f.sum, x + w/2 - 1, y0 + 42); }); c.restore();
    if (B.ph === 'aim' && B.rolls.length < 3) text(TOUCH.on ? 'Tap to bowl: tap left or right to aim' : 'Point your phone at the floor, then swing it up at the screen. Twist your wrist as you do to spin the ball', 0, 22, Hd*.88);
    if (B.ph === 'roll' && B.t < 1.8 && Math.abs(B.hook) > .12) text(`${Math.abs(B.hook) > .6 ? 'Big spin' : 'Spin'} ${B.hook < 0 ? 'left' : 'right'}`, 0, 24, Hd*.88, clamp((1.8 - B.t)*2, 0, 1)); }
  else { text(scoreText(), 1, 40, TOUCH.on ? 44 : 92); if (Q.ph === 'serve' && Q.srv === 0) text(TOUCH.on ? 'Tap to serve' : 'Swing to serve', 0, 24, Hd*.88); else if (Q.sc[0] + Q.sc[1] < 2 && Q.ph === 'rally' && Q.turn === 0) text(TOUCH.on ? 'Tap as the ball reaches you' : 'Swing as the ball reaches you', 0, 24, Hd*.88); }
  const age = Q.t - Q.msgT; if (Q.msg && age < 1.6) text(Q.msg, 1, u*.13, Hd*.40, clamp((1.6 - age)*2, 0, 1));
}
return {GAMES, ctrl, phoneTap, tap, setup, reset, step, snapR, snap, racket, tick, cam, hud:hudDraw, frames, afterRoll, Q, B, NAMES:{pong:'Table tennis', bowl:'Bowling'}};
})();
