// Table tennis, tennis, bowling and boxing: four quick test versions, all in the saber duel's hall, to see whether they are fun
// before they get places of their own. SPORT is 'pong', 'tennis', 'bowl', 'box' or ''. One player (against the AI, or alone at
// bowling). The ball games work from how the phone turns; boxing reads the saber's hand tracking and never changes it.
const SP = (() => {
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = x => { x = clamp(x, 0, 1); return x*x*(3 - 2*x); }, rand = (a, b) => a + Math.random()*(b - a);
const GAMES = {
  // y: height of the playing surface; L, W: half its length and width; net: height over the surface; at: where a ball is met; T: flight time, soft and hard
  // early, late: how far off (seconds) a swing may be; swing: how fast the phone must turn (rad/s); stand: where players stand; run: their speed
  pong:{y:.76, L:1.37, W:.7625, net:.1525, r:.021, e:.87, at:1.62, T:[.66, .40], early:.26, late:.15, swing:3.2, stand:2.02, run:3.2, side:.30, depth:[.70, 1.18], out:.62, head:.135},
  tennis:{y:.02, L:7.4, W:3.2, net:.90, r:.05, e:.76, at:7.5, T:[1.30, .78], early:.32, late:.18, swing:4.2, stand:7.85, run:5.6, side:.55, depth:[3.8, 6.5], out:.9, head:.50}};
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
  if (SPORT === 'box') return boxCtrl();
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
  if (SPORT === 'box'){ if (usingPhone() && !phone.g0){ phone.g0 = SO.read(); recenterPhone(); buzzPhone(0, 'hit', .6); SO.sfxClick(); } else if (usingPhone() && K.ph === 'wait') recenterPhone(); return; } if (!usingPhone() || curSlot > 1) return; const p = SO.read(); if (Math.abs(p.pitch) > .9) return; phone.g0 = p; if (phone.sp) phone.sp.hang = 0; buzzPhone(0, 'hit', .6); SO.sfxClick(); }
function tap(e){ const t = SP.tp || (SP.tp = {n:0, x:0}); t.n++; if (SPORT === 'box'){ const x = e.clientX/innerWidth - .5, y = e.clientY/innerHeight; t.x = x; t.z = y > .62 ? x < -.06 ? 'liver' : 'body' : y > .50 ? 'upper' : Math.abs(x) > .10 ? 'temple' : 'nose'; return; } t.x = SPORT === 'bowl' ? (e.clientX/innerWidth*2 - 1)*.5 : 0; }
function phoneTell(){ if (SPORT === 'box') for (const sl of [1, 3]) withSlot(sl, () => { if (!phoneConn || !phoneConn.open) return;
  const s = !phone.g0 ? [`Hold it upright in your fist, screen facing ${holdSide(sl === 3 ? !lefty : lefty)}`, 'aim', 'Ready'] : [K.ph === 'down' && K.down === 0 ? 'Punch to get up!' : K.ph === 'over' ? 'Punch to fight again' : K.ph === 'fight' ? 'Punch!' : 'Get ready', 'aim', ''], k = 'b' + s.join('|');
  if (phone.gk !== k){ phone.gk = k; phoneConn.send({t:'gun', on:1, s:s[0], c:s[1], b:s[2]}); } }); else withSlot(1, () => { if (!phoneConn || !phoneConn.open) return;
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

// ---- table tennis and tennis ---------------------------------------------------------------------------------------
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

// ---- boxing ------------------------------------------------------------------------------------------------------------
// The glove follows the phone (the saber's hand reading, used as it is). A quick push throws a punch: pushed ahead it is
// straight, across it is a hook to the temple, up it is an uppercut to the chin, and from a low hand it goes to the body.
// A slow reach counts too: it is a light punch, and the glove stays out there, body leaning in, until the hand comes back.
// The AI's gloves only cover part of him, so the open place is the one to hit. A second phone is the other glove.
const K = {ph:'wait', t:0, rd:1, clk:0, th:0, turn:1, down:-1, n:0, need:0, up:0, next:2, slow:0, eye:0, last:null};
const BOX = {rounds:3, len:60, near:.86, need:.18, REACH:.565, out:.16};
const COVER = {high:['nose', 'chin'], wide:['temple'], low:['body', 'liver', 'upper']}, HARM = {nose:.80, chin:1.15, upper:1.60, temple:1.35, body:.55, liver:1.0};
const WORDS = {nose:'In the face', chin:'On the chin!', upper:'Under the chin!', temple:'Temple!', body:'Body shot', liver:'Liver shot!', block:'Blocked'};
const thud = (k, soft) => { SO.burst('lowpass', soft ? 420 : 900, 120, .9*k + .2, .10); SO.tone(soft ? 95 : 140, 45, .9*k + .1, .13); if (!soft) SO.burst('bandpass', 1900, 700, .55*k, .045); }, bell = (n = 1) => { for (let i = 0; i < n; i++) for (const [f, a] of [[1180, .4], [2660, .18], [4100, .07]]) SO.tone(f, f*.996, a, .9, 'sine', i*.28); };
function boxCtrl(){
  if (curSlot === 1 && TOUCH.on && !usingPhone()){ const t = SP.tp || {n:0, x:0, y:0}; return {have:1, cal:1, touch:1, n:t.n, pk:.75, z:t.z || 'nose', sd:t.x < 0 ? -1 : 1, h:V(lefty ? -.12 : .12, .10, .24), lh:lefty}; }
  if (!usingPhone()) return {have:0, h:V(lefty ? -.12 : .12, .10, .24), lh:lefty};
  const h = phoneCtrl().h, now = performance.now(), s = phone.bx || (phone.bx = {n:0, at:0, arm:true, pk:0, H:[], L:[], mv:V(), low:0}), pw = phone.sw ? phonePower(phone.sw) : 0, hard = phone.sw ? clamp(Math.max((phone.sw.a - 6)/52, (phone.sw.g - 4)/24), .06, 1.15) : 0, at = add(phone.w ? phoneLocal(phone.w.I) : V(), mul(h, .5));
  s.H.push({t:now, p:at, y:h.y}); while (s.H.length > 2 && now - s.H[0].t > 130) s.H.shift();
  if (s.LR !== phone.R0){ s.LR = phone.R0; s.L = []; s.out = false; }
  s.L.push({t:now, p:at, y:h.y}); while (s.L.length > 2 && now - s.L[0].t > 450) s.L.shift();
  if (s.out){ const u = dot(sub(at, s.o), s.dir); s.top = Math.max(s.top, u); if (u < s.top - .07 || now - s.at > 1200){ s.out = false; s.off = now; s.L = [s.L[s.L.length - 1]]; } }
  const d = sub(at, s.H[0].p), l = len(d), home = l > .015 && (dot(d, s.dir || V(0, 0, 1)) < -.6*l || d.z < -.7*l);      // on its way back. The pushes added up drift, so this only holds a punch off for a moment: an extra tap is better than a lost punch
  if (home) s.back = now;
  const back = s.L.reduce((a, b) => b.p.z < a.p.z ? b : a), go = sub(at, back.p), reach = !s.out && now - (s.back || 0) > 500 && go.z > BOX.out && go.z > Math.abs(go.x) && go.z > Math.abs(go.y);      // the arm went out, however gently
  if (pw < BOX.need*.6) s.arm = true;
  if (phone.g0 && (reach || s.arm && !(s.out && now - s.at < 480) && !(home && now - (s.off || 0) < 250) && l > .025 && pw > BOX.need) && now - s.at > 360){ const o = reach ? back : s.H[0]; s.arm = false; s.at = now; s.n++; s.pk = 0; s.from = o.p; s.low = o.y < -.06 ? 1 : 0; s.R0 = phone.R0; s.out = true; s.o = o.p; s.dir = V(0, 0, 1); s.top = 0; }
  if (s.from && now - s.at < 170){ s.pk = Math.max(s.pk, hard); if (s.R0 === phone.R0){ s.mv = sub(at, s.from); if (len(s.mv) > .03) s.dir = norm(s.mv); } }
  return {have:1, cal:!!phone.g0, n:s.n, pk:s.pk, mv:s.mv, low:s.low, h:V(h.x, h.y, h.z > .24 ? .24 + (h.z - .24)*1.7 : h.z), lh:lefty};      // a comfortable reach is the boxer's whole arm
}
const boxReady = c => c.have && c.cal;
// which punch a push is: across = hook, up = uppercut, otherwise straight. s: the hand (1 right, -1 left)
function kind(c, s){
  if (c.touch) return c.z; const m = c.mv || V(), inn = -s*m.x, z = Math.max(m.z, 0);
  if (m.y > .045 && m.y > z*.75 && m.y > inn) return 'upper';
  if (c.low || m.y < -.05 - z*.45) return inn > z*.6 && s < 0 ? 'liver' : 'body';
  if (inn > .045 && inn > z*.80) return 'temple';
  return m.y < -.01 ? 'chin' : 'nose';
}
function spot(O, zone, s){      // where a punch from hand s lands, and which way the glove comes in
  const b = basisOf(O), hd = V(O.pts[0].x, O.pts[0].y, O.pts[0].z), bd = V(O.pts[2].x, O.pts[2].y, O.pts[2].z), at = (o, x, y, z) => toWorld(b, o, V(x, y, z)), k = -s;
  return zone === 'temple' ? at(hd, k*.19, .02, .06) : zone === 'upper' ? at(hd, k*.01, -.19, .11) : zone === 'chin' ? at(hd, 0, -.08, .19) : zone === 'body' ? at(bd, 0, .02, .23) : zone === 'liver' ? at(bd, k*.20, .0, .13) : at(hd, 0, .0, .20);
}
function throwP(F, s, zone, pk, tel){ if (F.pun[s]) return; const tired = .45 + .55*F.st; F.pun[s] = {s, zone, pk, tired, t:-tel, tel, tf:F.idx ? .17 : clamp(.17 - .05*pk, .10, .17)}; F.st = Math.max(0, F.st - .10 - .08*pk); }
function guardAt(F, s, c){      // where a glove is when it isn't punching
  const b = basisOf(F), o = F.anchor || add(F.pos, V(0, 1.36, 0)), bob = .008*Math.sin(gameTime*3.1 + s + F.idx*2), L = (x, y, z) => toWorld(b, o, V(x, y + bob, z));
  if (F.idx === 0){ if (K.ph === 'down' || K.ph === 'over' || K.ph === 'rest') return L(s*.27, -.24, .26); const main = s === (c.lh ? -1 : 1), q = main ? c : c.c2; if (q && q.h){ const g = L(q.h.x + s*.03, q.h.y - .05, q.h.z + .15), E = fighters[1], over = E && !E.fallen ? dot(sub(g, E.pos), b.f) + .21 : 0; return over > 0 ? add(g, mul(b.f, -over)) : g; } return L(s*.17, -.04, .33); }
  if (F.daze > .6 || K.ph !== 'fight') return L(s*.19, -.10, .24);
  return F.gd === 'wide' ? L(s*.165, .20, .13) : F.gd === 'low' ? L(s*.11, -.17, .25) : L(s*.068, .16, .25);
}
function glove(F, s, c, dt){      // moves one glove and tells when a punch arrives
  const g = guardAt(F, s, c), q = s > 0 === (F.saber.hand === 6) ? F.saber : F.saber2, p = F.pun[s], O = fighters[1 - F.idx], key = 'gl' + s; let h = F[key] ? lerpV(F[key], g, 1 - Math.exp(-dt*(F.idx ? 13 : 30))) : g, hit = false;
  if (p){ p.t += dt; const src = p.from || (p.from = {...h}), b = basisOf(F);
    if (p.t < 0){ const u = sm(1 + p.t/p.tel); h = lerpV(src, add(g, add(mul(b.f, -.10), mul(b.r, s*(p.zone === 'temple' || p.zone === 'liver' ? .20 : .05)))), u); p.a = {...h}; }      // the wind-up shows what is coming
    else { const a = p.a || src, T = spot(O, p.zone, s), mid = add(lerpV(a, T, .5), p.zone === 'temple' || p.zone === 'liver' ? mul(b.r, s*.24) : p.zone === 'upper' ? mul(UP, -.24) : V()), u = Math.min(1, p.t/p.tf), e = u*u*(1.6 - .6*u);
      if (p.t <= p.tf){ h = lerpV(lerpV(a, mid, e), lerpV(mid, T, e), e); p.end = h; } if (u >= 1 && !p.done){ p.done = hit = true; p.T = T; p.end = h = T; }
      if (p.t > p.tf){ const w = sm((p.t - p.tf - .05)/.22); h = lerpV(p.end, g, w); if (w >= 1) F.pun[s] = null; } } }
  const S = F.pose[s > 0 ? 4 : 7]; if (S){ const off = sub(h, S), l = len(off); if (l > BOX.REACH) h = add(S, mul(off, BOX.REACH/l)); } F[key] = q.h = h; const el = F.pose[s > 0 ? 5 : 8] || S || F.pos, f = norm(sub(h, el)), dd = sub(UP, mul(f, f.y)); q.d = len(dd) > .15 ? norm(dd) : norm(mul(F.fwd, -1)); q.v = V(); q.dv = V(); q.fa = f; return hit ? p : null;
}
function land(F, O, p){      // a punch has arrived
  const me = F.idx === 0, stun = O.daze > .6; let blocked = false; if (O.fallen || K.ph !== 'fight') return;
  if (O.idx === 1){ const free = !stun && !O.pun[1] && !O.pun[-1]; blocked = free && COVER[O.gd].includes(p.zone); if (free && !blocked && Math.random() < .55*AI.skill){ blocked = true; O.gd = Object.keys(COVER).find(k => COVER[k].includes(p.zone)); O.gdT = .8; } } else { const A = p.T, Bq = add(A, mul(sub(F.pose[p.s > 0 ? 4 : 7], A), .4)); for (const s of [1, -1]) if (!O.pun[s] && O['gl' + s]){ const g = O['gl' + s], d = sub(Bq, A), t = clamp(dot(sub(g, A), d)/dot(d, d), 0, 1); if (dist(g, add(A, mul(d, t))) < .185) blocked = true; } }
  const head = p.zone !== 'body' && p.zone !== 'liver', force = (.25 + p.pk)*p.tired, imp = force*HARM[p.zone]*(blocked ? .14 : 1)*(me ? 1 : .85 + .45*AI.skill), dir = norm(sub(O.pos, F.pos)), side = basisOf(F).r;
  thud(clamp(.25 + imp*.5, .2, 1), blocked || !head); if (me){ F.pts2 += blocked ? 0 : 1; lastBuzz = 0; withSlot(p.s === (lefty ? -1 : 1) ? 1 : 3, () => buzzPhone(0, 'hit', clamp(.35 + imp*.5, 0, 1))); K.last = {z:blocked ? 'block' : p.zone, imp}; } else { shake(blocked ? .25 : .45 + .4*imp); if (!blocked){ hurtT = performance.now(); hurtA = clamp(.3 + .5*imp, 0, 1); F.pts2++; } lastBuzz = 0; withSlot(1, () => buzzPhone(0, blocked ? 'parry' : 'hurt', .8)); }
  O.daze = Math.min(1.2, O.daze + imp*(head ? .27 : .12)); O.dmg = Math.min(1, O.dmg + imp*(head ? .055 : .07)); if (!head) O.st = Math.max(0, O.st - imp*.22);
  const push = p.zone === 'temple' ? mul(side, -p.s) : p.zone === 'upper' ? norm(add(UP, mul(dir, .7))) : dir; if (head) O.snv = add(O.snv, mul(push, clamp(imp, .1, 1.6)*2.0)); else O.dip = clamp(imp*.5, .1, .6);
  if (!blocked && O.idx === 1 && Math.random() < .25 + .55*AI.skill){ O.gd = p.zone === 'temple' ? 'wide' : head && p.zone !== 'upper' ? 'high' : 'low'; O.gdT = rand(.7, 1.5); }
  if (me && !blocked && imp > .55) say(WORDS[p.zone]);
  const limit = 1.60 - .65*O.dmg - (stun ? .35 : 0); if (!blocked && (head ? imp > limit || O.daze >= 1.15 : p.zone === 'liver' && imp > 1.12 - .4*O.dmg)) O.drop = {t:head ? 0 : .45, push, imp, head};      // a liver shot takes a moment
}
function fall(O, d){
  O.fallen = true; O.drop = null; O.kd++; O.pun = {}; fighters[1 - O.idx].pun = {}; K.ph = 'down'; K.t = 0; K.down = O.idx; K.n = 0; K.slow = .9; K.up = 0; O.free = true; const k = clamp(d.imp, .6, 2.2)*.0085;
  for (const p of O.pts){ p.ctl = false; const w = p.j === 0 ? 1.7 : p.y > 1 ? 1 : p.y > .6 ? .4 : 0; p.px = p.x - d.push.x*k*w; p.py = p.y - Math.max(0, d.push.y)*k*w*.4; p.pz = p.z - d.push.z*k*w; }
  thud(1); K.at = O.kd >= 3 || d.imp > 2.35 ? 99 : 3 + 4.5*O.dmg + d.imp*1.1 + rand(-.5, 1.5); if (O.idx === 1 && K.at < 99 && K.at > 9.4) K.at = Math.random() < .5 ? 9 : 99; K.need = 4 + Math.round(5*O.dmg) + O.kd; K.up = 0; say(O.idx ? 'He\'s down!' : 'You\'re down!'); SO.burst('lowpass', 260, 70, 1, .22, .45);
}
function rise(O){ O.fallen = false; O.rise = 0; O.lie = O.pts.slice(0, 16).map(p => V(p.x, p.y, p.z)); const m = O.pts[3], r = Math.hypot(m.x, m.z), k = r > 6 ? 6/r : 1; O.pos = V(m.x*k, 0, m.z*k); O.feet = null; for (const p of O.pts) p.ctl = true; O.daze = .45; O.st = Math.max(O.st, .5); O.snv = V(); O.sn = V(); K.ph = 'walk'; K.t = 0; K.down = -1; }
function finish(w, why){ K.ph = 'over'; K.t = 0; K.win = w; K.why = why; bell(3); w === 0 ? snd.win() : 0; }
function boxReset(){
  Object.assign(K, {ph:'wait', t:0, rd:1, clk:BOX.len, th:0, down:-1, slow:0, up:0, next:2, last:null, eye:0, lk:null, seen:0});
  for (const F of fighters){ Object.assign(F, {dmg:0, daze:0, st:1, kd:0, pts2:0, pun:{}, gd:'high', gdT:1, sn:V(), snv:V(), dip:0, drop:null, fallen:false, free:false, rise:1, lie:null, gl1:null, 'gl-1':null, bn:[null, null]}); const m = F.idx === 0 && lefty ? 9 : 6; F.saber.hand = m; F.saber.held = true; F.saber2 = {h:V(), v:V(), d:V(0, 1, 0), dv:V(), held:true, on:false, hand:m === 6 ? 9 : 6, free:null, dropT:0}; }
}
function stepBox(dt, c){
  const F = fighters[0], O = fighters[1], sk = AI.skill; if (K.slow > 0){ K.slow -= dt; dt *= .35; } Q.t += dt; K.t += dt; const main = c.lh ? -1 : 1, before = K.ph;
  if (K.ph === 'wait' && boxReady(c)){ K.ph = 'walk'; K.t = 0; }
  // how far apart they want to be; they walk there by themselves, and circle a little while they fight
  const gap = K.ph === 'wait' ? 6.6 : K.ph === 'down' || K.ph === 'rest' || K.ph === 'over' ? 2.3 : BOX.near; if (K.ph === 'fight'){ if (Math.random() < dt*.15) K.turn *= -1; K.th += K.turn*.10*dt; }
  const ax = V(Math.sin(K.th), 0, Math.cos(K.th)); let reached = true;
  for (const P of fighters){ if (P.fallen || P.rise < 1) { reached = false; continue; } const E = fighters[1 - P.idx], to = E.fallen ? add(V(E.pts[3].x, 0, E.pts[3].z), mul(ax, (P.idx ? -1 : 1)*gap)) : mul(ax, (P.idx ? -1 : 1)*gap/2), d = sub(to, P.pos); d.y = 0; const l = len(d), v = Math.min(K.ph === 'walk' && K.t > .1 ? 1.45 : 1.1, l*7); if (l > .002) P.pos = add(P.pos, mul(d, Math.min(1, v*dt/l))); P.pos.y = 0; if (l > .07) reached = false; }
  for (const P of fighters){ const E = fighters[1 - P.idx], d = E.fallen ? sub(V(E.pts[3].x, 0, E.pts[3].z), P.pos) : sub(E.pos, P.pos); d.y = 0; if (!P.fallen && len(d) > .1) P.fwd = norm(lerpV(P.fwd, norm(d), 1 - Math.exp(-dt*9))); }
  if (K.ph === 'walk' && reached && K.t > .8){ K.ph = 'fight'; K.t = 0; K.next = rand(1.3, 2.2); if (K.seen !== K.rd){ K.seen = K.rd; bell(); say(`Round ${K.rd}`); } }
  // your punches
  [[c, main], [c.c2, -main]].forEach(([q, s], i) => { if (!q || !q.have) return; const was = F.bn[i]; F.bn[i] = q.n; if (was === null || q.n <= was) { const p = F.pun[s]; if (p && !p.done && !q.touch && p.t < p.tf*.75){ p.pk = Math.max(p.pk, q.pk); p.zone = kind(q, s); if (q.mv && q.mv.z < -.05 && Math.abs(q.mv.x) < .05 && q.mv.y < .04) F.pun[s] = null; } return; }      // pulling the hand back is not a punch
    if (K.ph === 'fight'){ const h = q.touch ? q.sd : s; throwP(F, h, kind(q, h), q.pk || .25, 0); snd.swish(); } else if (K.ph === 'down' && K.down === 0 && K.t > 1) K.up++; else if (K.ph === 'over' && K.t > 2.5) boxReset(); });
  // the AI: moves his guard about, and punches with a wind-up you can see
  O.gdT -= dt; if (O.gdT < 0){ O.gd = ['high', 'wide', 'low'][Math.floor(Math.random()*3)]; O.gdT = rand(.9, 2.0) - .6*sk; }
  if (K.ph === 'fight'){ K.clk -= dt; K.next -= dt*(O.daze > .6 ? .2 : 1); if (K.next < 0 && !O.pun[1] && !O.pun[-1]){ const r = Math.random(), s = Math.random() < .6 ? -1 : 1; throwP(O, s, r < .45 ? 'nose' : r < .72 ? 'temple' : r < .85 ? 'upper' : s < 0 ? 'liver' : 'body', .15 + rand(.05, .55) + .40*sk, .52 - .24*sk); K.next = Math.random() < .25 + .3*sk ? .12 : rand(1.0, 2.0) - .85*sk; }
    if (K.clk <= 0){ bell(2); if (K.rd >= BOX.rounds){ const a = F.pts2 - 4*F.kd, b = O.pts2 - 4*O.kd; finish(a === b ? -1 : a > b ? 0 : 1, 'on points'); } else { K.ph = 'rest'; K.t = 0; K.rd++; K.clk = BOX.len; } } }
  else if (K.ph === 'rest' && K.t > 5){ K.ph = 'walk'; K.t = 0; }
  else if (K.ph === 'down'){ const n = Math.max(0, Math.floor((K.t - 1)/.95)), D = fighters[K.down]; if (n > K.n && n <= 10){ K.n = n; SO.tone(n === 10 ? 330 : 520, 500, .16, .10, 'triangle'); } if (K.n >= 10) finish(1 - K.down, 'by knockout'); else if (D.kd >= 3 && K.t > 2.2) finish(1 - K.down, 'three knockdowns'); else if (K.down ? K.t > 1 + K.at*.95 : K.up >= K.need && K.t > 2.2) rise(D); }
  else if (K.ph === 'over' && K.t > 9) boxReset();
  if (K.ph !== 'fight' && before === 'fight') for (const P of fighters) P.pun = {};
  for (const P of fighters){
    P.st = Math.min(1, P.st + dt*(K.ph === 'fight' ? .16 : .4)); P.daze = Math.max(0, P.daze - dt*(K.ph === 'fight' ? .17 : .3)); P.dip = Math.max(0, P.dip - dt*1.6); P.crouch = P.fallen ? 0 : P.dip + (K.ph === 'fight' ? .10 : 0);
    if (P.drop && !P.fallen){ P.drop.t -= dt; if (P.drop.t <= 0 && K.ph === 'fight') fall(P, P.drop); }
    P.snv = add(P.snv, mul(add(mul(P.sn, 190), mul(P.snv, 17)), -dt)); P.sn = add(P.sn, mul(P.snv, dt)); const m = len(P.sn); if (m > .16) P.sn = mul(P.sn, .16/m);
    if (P.fallen){ const h6 = P.pts[P.saber.hand], h9 = P.pts[P.saber2.hand]; for (const [q, h, e] of [[P.saber, h6, P.pts[P.saber.hand - 1]], [P.saber2, h9, P.pts[P.saber2.hand - 1]]]){ q.h = V(h.x, h.y, h.z); q.fa = norm(sub(h, e)); const d = sub(UP, mul(q.fa, q.fa.y)); q.d = len(d) > .15 ? norm(d) : V(1, 0, 0); } bodyStep(P, dt, P.ratio || 1); continue; }
    const hits = [1, -1].map(s => glove(P, s, c, dt)), pu = P.pun[1] || P.pun[-1], lean = P.idx || K.ph !== 'fight' ? 0 : .27*sm(clamp((Math.max(c.h ? c.h.z : 0, c.c2 && c.c2.h ? c.c2.h.z : 0) - .28)/.30, 0, 1)), jab = pu && pu.t > 0 ? (P.idx ? .20 : .27)*Math.sin(Math.PI*clamp(pu.t/(pu.tf*2 + .1), 0, 1)) : 0, o = P.pos; P.ln = (P.ln || 0) + (lean - (P.ln || 0))*(1 - Math.exp(-dt*14)); const lunge = Math.max(jab, P.ln); P.pos = add(o, mul(P.fwd, lunge)); computePose(P); P.pos = o;
    const wob = P.daze > .6 && K.ph === 'fight' ? .035 : 0, sw = add(P.sn, V(wob*Math.sin(gameTime*5), 0, wob*Math.cos(gameTime*4.1))); P.pose[0] = add(P.pose[0], sw); P.pose[1] = add(P.pose[1], mul(sw, .3));
    if (P.rise < 1){ P.rise = Math.min(1, P.rise + dt/1.5); const e = sm(P.rise); for (let j = 0; j < 16; j++) P.pose[j] = lerpV(P.lie[j], P.pose[j], e); for (const q of [P.saber, P.saber2]) q.h = {...P.pose[q.hand]}; }
    bodyStep(P, dt, 1); for (const p of hits) if (p) land(P, fighters[1 - P.idx], p);
  }
}
const handled = () => { const F = fighters[0]; return F && F.fallen ? 1 : 0; };
function boxCam(S, me, tall){
  const a = S.f[me].p, b = S.f[1 - me].p, F = fighters[0], O = fighters[1]; K.eye += (handled() - K.eye)*.07; const e = sm(K.eye), up = F.rise < 1 ? sm(F.rise) : 1;
  const p = v3(a[0], a[1] + .05, a[2]).addScaledVector(v3(F.fwd.x, 0, F.fwd.z), .03); if (e > .002){ const low = v3(F.pos.x - F.fwd.x*.5, .30, F.pos.z - F.fwd.z*.5); p.lerp(low, e); }
  const t = v3(b[0], b[1] - (O.fallen ? 0 : .10), b[2]).lerp(v3(O.pos.x, 1.5, O.pos.z), e); K.lk = K.lk && K.lk.distanceTo(t) < 3 ? K.lk.lerp(t, .16) : t; const f = 74 + tall; if (camera.fov !== f){ camera.fov = f; camera.updateProjectionMatrix(); } camera.position.copy(p); camera.lookAt(K.lk); if (e > .002) camera.rotateZ(.30*e*up);
}
function boxHud(c, Wd, Hd, text, u){
  const F = fighters[0], O = fighters[1]; if (!F || !O || !O.pun) return; const w = Math.min(300, Wd*.30), y = Wd < 620 ? 84 : TOUCH.on ? 30 : 74, bar = (x, P, name, right) => { const k = clamp(1 - P.dmg*.62 - P.daze*.38, 0, 1); c.save(); c.fillStyle = '#05070da0'; c.fillRect(x, y, w, 7); c.fillStyle = k < .35 ? '#ff5a3a' : '#f3f1ec'; c.fillRect(right ? x + w*(1 - k) : x, y, w*k, 7); c.fillStyle = '#f3f1ec70'; c.fillRect(right ? x + w*(1 - P.st) : x, y + 10, w*P.st, 2); c.font = '500 17px Jost, system-ui'; c.textAlign = right ? 'right' : 'left'; c.fillStyle = '#f3f1ec'; c.shadowColor = '#000'; c.shadowBlur = 8; c.fillText(name, right ? x + w : x, y - 8); c.restore(); };
  bar(Wd/2 - w - 60, F, 'You', true); bar(Wd/2 + 60, O, 'AI', false); const cl = Math.max(0, Math.ceil(K.clk)); text(`${Math.floor(cl/60)}:${String(cl%60).padStart(2, '0')}`, 1, 34, y + 10);
  if (K.ph === 'down'){ if (K.n) text(String(K.n), 1, u*.24, Hd*.46); if (K.down === 0 && K.t > 1) text(TOUCH.on ? 'Tap to get up!' : 'Punch to get up!', 0, 28, Hd*.80); }
  else if (K.ph === 'rest') text(`Round ${K.rd}`, 1, u*.12, Hd*.42); else if (K.ph === 'over'){ text(K.win < 0 ? 'Draw' : K.win ? 'AI wins' : 'You win!', 1, u*.14, Hd*.42); text(K.win < 0 ? '' : K.why, 0, 24, Hd*.42 + 40); if (K.t > 2.5) text(TOUCH.on ? 'Tap to fight again' : 'Punch to fight again', 0, 24, Hd*.88); }
  else if (K.ph === 'fight' && K.rd === 1 && K.clk > BOX.len - 9) text(TOUCH.on ? 'Tap where you want to hit him' : 'Hit him where his gloves aren\'t', 0, 24, Hd*.90);
}

// ---- each round, each step ---------------------------------------------------------------------------------------------
function setup(){ const g = cfg() || (SPORT === 'box' ? {stand:3.3} : null), z = g ? g.stand : LANE.foul + .75, c = colOf(1) || '#3aa0ff'; fighters = [makeFighter(0, V(0, 0, z), nameOf(1), c, 1, V(0, 0, -1)), makeFighter(1, g ? V(0, 0, -z) : V(-2.4, 0, 4.6), 'AI', c === '#ff3a3a' ? '#3aa0ff' : '#ff3a3a', 0, g ? V(0, 0, 1) : norm(V(1, 0, -1.2)))]; }
function reset(){
  READY.on = false; Object.assign(Q, {t:0, wait:0, sc:[0, 0], n:0, msg:'', msgT:-9}); for (const F of fighters){ F.sn = null; F.swT = -9; F.pw = 0; F.ah = F.ad = null; F.rn = V(0, 0, 1); F.rdy = true; F.saber.on = false; }
  Q.ball.p = V(0, -5, 0); Q.ball.v = V(); if (SPORT === 'box') boxReset(); else if (SPORT === 'bowl'){ B.ph = 'aim'; B.rolls = []; B.t = 0; rack(); } else serve();
}
function step(dt, ctrls){
  if (!(dt > 0)) return; gameTime += dt; stepCount++; const ratio = lastSdt > 0 ? dt/lastSdt : 1; lastSdt = dt; const c = ctrls[0] || {}, F = fighters[0], O = fighters[1];
  if (SPORT === 'box') return stepBox(dt, c);
  if (SPORT === 'bowl'){ stepBowl(dt, c); O.saber.h = toWorld(basisOf(O), O.pos, V(.3, .84, .05)); O.saber.d = V(0, 1, 0); O.saber.held = false; } else { O.saber.held = true; const n = Math.max(1, Math.ceil(dt/.004)); for (let i = 0; i < n; i++) stepBall(dt/n, i ? {...c, n:F.sn === null ? c.n : F.sn} : c); arm(F, 0, c, dt); arm(O, 1, {}, dt); }
  for (const P of fighters){ computePose(P); bodyStep(P, dt, ratio); }
}
const snapR = (F, q) => SPORT === 'box' ? {sp:1, n:P3((q || F.saber).fa || V(0, 0, 1))} : ({sp:1, n:P3(F.rn || V(0, 0, 1))}), snap = () => ({k:SPORT});

// ---- what it looks like: plain shapes in the hall for now -----------------------------------------------------------------
let G = null; const sets = {}, bats = {}, X = {};
function build(){
  if (G) return; G = new THREE.Group(); scene.add(G); const top = new THREE.DirectionalLight(0xfff0dc, .35), low = new THREE.HemisphereLight(0xa8c4ff, 0x402a1c, .22); top.position.set(2.5, 8, 5); G.add(top, low);
  const mat = (c, r = .6, m = 0, s = '') => FILM.filmMat({color:new THREE.Color(c).multiplyScalar(.42), roughness:r, metalness:m}, s), box = (to, m, x, y, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const white = mat(0xc8ccd2, .5), steel = mat(0x23262c, .4, .8), netM = new THREE.MeshBasicMaterial({transparent:true, side:THREE.DoubleSide, depthWrite:false});
  { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.strokeStyle = '#cfd6e0'; q.lineWidth = 7; q.strokeRect(0, 0, 64, 64); const t = netM.map = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; netM.opacity = .75; }
  const net = (to, w, y, h, cell) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i)*w/cell, u.getY(i)*h/cell); const o = new THREE.Mesh(g, netM); o.position.set(0, y + h/2, 0); o.renderOrder = 2; to.add(o); box(to, white, 0, y + h, 0, w, SPORT === 'x' ? 0 : h*.07, .012); };
  { const g = sets.pong = new THREE.Group(), c = GAMES.pong, blue = mat(0x08244c, .8); box(g, blue, 0, c.y - .015, 0, c.W*2, .03, c.L*2); for (const s of [-1, 1]){ box(g, white, s*(c.W - .01), c.y + .001, 0, .02, .003, c.L*2); box(g, white, 0, c.y + .001, s*(c.L - .01), c.W*2, .003, .02); for (const k of [-1, 1]) box(g, steel, s*(c.W - .12), c.y/2 - .02, k*(c.L - .25), .05, c.y - .03, .05); box(g, steel, s*(c.W + .07), c.y + .06, 0, .02, .19, .02); } box(g, white, 0, c.y + .001, 0, .004, .003, c.L*2); net(g, c.W*2 + .15, c.y, c.net, .022); G.add(g); }
  { const g = sets.tennis = new THREE.Group(), c = GAMES.tennis, y = c.y, l = .06; box(g, mat(0x12402f, .8), 0, y - .012, 0, c.W*2 + 1.6, .012, c.L*2 + 2.0); box(g, mat(0x123a70, .8), 0, y - .006, 0, c.W*2, .012, c.L*2); for (const s of [-1, 1]){ box(g, white, s*c.W, y + .003, 0, l, .006, c.L*2 + l); box(g, white, 0, y + .003, s*c.L, c.W*2, .006, l); box(g, white, 0, y + .003, s*c.L*.54, c.W*2, .006, l); box(g, steel, s*(c.W + .35), .5, 0, .07, 1.0, .07); } box(g, white, 0, y + .003, 0, l, .006, c.L*1.08); net(g, c.W*2 + .7, y, c.net, .075); G.add(g); }
  { const g = sets.bowl = new THREE.Group(), wood = mat(0x7a4a22, .95, 0, '{ float b = floor(vWPos.x/.027), n = n3(vec3(b*7.3, vWPos.z*.7, 2.)), s = n3(vec3(vWPos.x*160., vWPos.z*3., b)); diffuseColor.rgb *= .62 + .5*n + .2*s; fRough = .95; }'), len = LANE.foul - LANE.end; box(g, wood, 0, -.03, (LANE.foul + LANE.end)/2, LANE.w*2, .066, len); box(g, mat(0x6d4523, .3), 0, -.035, LANE.foul + 1.2, 3.2, .072, 2.4); box(g, white, 0, .004, LANE.foul, LANE.w*2, .004, .05);
    for (const s of [-1, 1]){ box(g, mat(0x08090b, .5, .5), s*(LANE.w + .13), -.02, (LANE.foul + LANE.end)/2, .25, .03, len); box(g, steel, s*(LANE.w + .29), .05, (LANE.foul + LANE.end)/2, .06, .16, len); box(g, steel, s*.95, .7, LANE.end + .5, .12, 1.4, 1.9); for (let i = 0; i < 3; i++) box(g, mat(0x3a1408, .4), s*(.12 + i*.12), .0045, LANE.foul - 3.6 - (2 - i)*.28, .03, .003, .16); } box(g, steel, 0, 1.35, LANE.end + .5, 2.0, .5, 1.9); const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .06), new THREE.MeshBasicMaterial({color:new THREE.Color(1.2, 3, 7)})); glow.position.set(0, 1.12, LANE.end + 1.46); g.add(glow); box(g, mat(0x050608, .9), 0, .5, LANE.end - .5, 1.8, 1.4, .05);
    const pin = new THREE.LatheGeometry([[0, 0], [.026, 0], [.031, .012], [.046, .06], [.0605, .115], [.055, .17], [.036, .22], [.024, .255], [.0235, .275], [.029, .31], [.0325, .342], [.027, .368], [.012, .380], [0, .381]].map(p => new THREE.Vector2(...p)), 24), pm = mat(0xffffff, .22, 0, '{ float y = vRest.y, s = step(.232, y)*step(y, .243) + step(.256, y)*step(y, .267); diffuseColor.rgb = mix(vec3(.34, .33, .31), vec3(.22, .008, .006), s); }');
    X.pins = Array.from({length:10}, () => { const o = new THREE.Mesh(pin, pm); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = true; g.add(o); return o; }); X.bowl = new THREE.Mesh(new THREE.SphereGeometry(LANE.br, 40, 28), mat(0xffffff, .10, .1, '{ float n = n3(vRest*22.), m = n3(vRest*55.); diffuseColor.rgb = mix(vec3(.010, .025, .10), vec3(.03, .12, .30), smoothstep(.35, .8, n*.7 + m*.3)); vec3 h = normalize(vRest); if (h.y > .5 && (length(h.xz - vec2(.12, 0.)) < .11 || length(h.xz + vec2(.13, .13)) < .10 || length(h.xz - vec2(-.13, .13)) < .10)) diffuseColor.rgb = vec3(.002); }')); X.bowl.castShadow = true; g.add(X.bowl); G.add(g); }
  X.ball = {pong:new THREE.Mesh(new THREE.SphereGeometry(GAMES.pong.r, 20, 14), new THREE.MeshStandardMaterial({color:0xffffff, emissive:0xffb060, emissiveIntensity:.55, roughness:.4})), tennis:new THREE.Mesh(new THREE.SphereGeometry(GAMES.tennis.r, 20, 14), new THREE.MeshStandardMaterial({color:0xc8e020, emissive:0x9ab010, emissiveIntensity:.5, roughness:.8}))}; for (const k in X.ball) G.add(X.ball[k]);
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
function mitt(i, s){      // a boxing glove: the fist along +z, the thumb side up
  const k = 'box' + i, F = fighters[+String(i).replace('b', '')], sig = F ? F.color + F.saber.hand : ''; let g = bats[k]; if (g && g.userData.sig !== sig){ scene.remove(g); g = null; } if (!g){ g = bats[k] = new THREE.Group(); g.userData.sig = sig; const M = X.mat, main = String(i)[0] !== 'b', red = F && /^#(ff|b0)/.test(F.color), hand = main === (F.saber.hand === 6) ? 1 : -1, c = M(red ? 0xa01008 : 0x0c3c9a, .34), ball = (x, y, z, a, b, d) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 22), c); o.position.set(x, y, z); o.scale.set(a, b, d); o.castShadow = true; g.add(o); return o; }, cuff = (z, r0, r1, l, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 28).rotateX(Math.PI/2), m); o.position.z = z; o.castShadow = true; g.add(o); };
    ball(0, 0, .038, .074, .084, .088); ball(0, -.004, -.018, .066, .074, .075); ball(-hand*.012, .068, .018, .030, .030, .056).rotation.x = -.25; cuff(-.095, .054, .060, .085, c); cuff(-.082, .0575, .0575, .022, M(0xc8ccd2, .6)); scene.add(g); }
  g.visible = !!s.held; const z = v3(...s.n).normalize(), y = v3(...s.d); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < 1e-4) y.set(1, 0, 0); y.normalize(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3().crossVectors(y, z), y, z)); g.position.set(...s.h); g.scale.setScalar(+String(i).replace('b', '') === 0 ? .98 : 1);
}
function racket(fv, s, i){
  for (const k of ['hilt', 'core', 'glow', 'trail']) fv[k].visible = false; if (SPORT === 'box'){ if (X.mat) mitt(i, s); return; } if (typeof i !== 'number' || SPORT === 'bowl' || !X.mat) return; const g = bat(i); g.visible = !!s.held;
  const y = v3(...s.d).normalize(), z = v3(...(s.n || [0, 0, 1])); z.addScaledVector(y, -z.dot(y)).normalize(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3().crossVectors(y, z), y, z)); g.position.set(...s.h);
}
function tick(){      // every frame, after the round has moved on
  for (const k in bats) if (!SPORT || !k.startsWith(SPORT)) bats[k].visible = false; if (!SPORT || !film){ if (G) G.visible = false; return; }
  build(); G.visible = true; for (const k in sets) sets[k].visible = k === SPORT; for (const k in X.ball) X.ball[k].visible = k === SPORT; X.trail.visible = !!cfg(); phoneTell(); if (SPORT === 'box'){ X.shade.visible = false; return; }
  if (SPORT === 'bowl'){
    X.shade.visible = false; X.pins.forEach((o, i) => { const p = B.pins[i]; o.visible = !!p && !p.gone; if (!o.visible) return; o.position.set(p.x, .003 + p.y + .045*Math.sin(p.a), p.z); o.quaternion.setFromAxisAngle(v3(p.dz, 0, -p.dx), p.a); });
    const F = fighters[0], hand = B.ph !== 'roll'; X.bowl.visible = B.ph === 'aim' || (B.ph === 'roll' && B.p.y > -2); if (hand) X.bowl.position.set(F.saber.h.x, F.saber.h.y - .11, F.saber.h.z); else { X.bowl.position.set(B.p.x, B.p.y, B.p.z); X.bowl.rotateOnWorldAxis(v3(1, 0, 0), (X.s0 || 0) - B.spin); X.bowl.rotateOnWorldAxis(v3(0, 0, -1), B.tilt - (X.t0 || 0)); } X.s0 = B.spin; X.t0 = B.tilt; return; }
  const g = cfg(), p = Q.ball.p; X.ball[SPORT].position.set(p.x, p.y, p.z); const onT = SPORT === 'tennis' || (Math.abs(p.x) < g.W && Math.abs(p.z) < g.L), h = p.y - (onT ? g.y : 0); X.shade.visible = h > 0; X.shade.position.set(p.x, (onT ? g.y : 0) + .006, p.z); X.shade.scale.setScalar(g.r*(1.1 + h*.7)); X.shade.material.opacity = .6/(1 + h*1.2);
  X.tr.unshift([p.x, p.y, p.z]); X.tr.length = Math.min(X.tr.length, 14); const a = X.trail.geometry.attributes, live = Q.ph === 'rally'; for (let i = 0; i < 14; i++){ const q = X.tr[Math.min(i, X.tr.length - 1)], k = live ? .5*(1 - i/13) : 0; a.position.setXYZ(i, ...q); a.color.setXYZ(i, k, k*.8, k*.5); } a.position.needsUpdate = a.color.needsUpdate = true;
}
function cam(S, me, aspect){
  const F = fighters[0], tall = aspect < .8 ? 14 : 0; if (SPORT === 'box') return boxCam(S, me, tall); let p, l, f; X.cx = (X.cx || 0) + ((F ? F.pos.x : 0) - (X.cx || 0))*.12;
  if (SPORT === 'pong'){ const e = S.f[me].p; p = v3(X.cx*.75, 1.78, GAMES.pong.stand + .72); l = v3(X.cx*.45, .70, -.35); f = 54; }
  else if (SPORT === 'tennis'){ p = v3(X.cx*.55, 3.0, 11.6); l = v3(X.cx*.35, .75, -1.2); f = 46; }
  else { const go = B.ph === 'roll' || B.ph === 'score' ? 1 : 0; B.cam += (go - B.cam)*(go ? .02 : .08); const k = sm(B.cam); p = v3(0, 1.70 - .35*k, LANE.foul + .85 - k*8.2); l = v3(0, .25 + .05*k, -3.6 - 3.4*k); f = 50; }
  f += tall; if (camera.fov !== f){ camera.fov = f; camera.updateProjectionMatrix(); } camera.position.copy(p); camera.lookAt(l);
}
function hudDraw(c, Wd, Hd){
  const u = Math.min(Hd, Wd), text = (s, big, size, y, a = 1) => { c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.font = `${big ? '400' : '500'} ${size}px ${big ? 'Italiana, Georgia, serif' : 'Jost, system-ui'}`; c.shadowColor = '#000'; c.shadowBlur = 12; c.fillStyle = '#f3f1ec'; fitText(c, s, Wd/2, y, Wd); c.restore(); };
  if (!TOUCH.on && !withSlot(1, usingPhone)) return;
  if (!TOUCH.on && withSlot(1, () => !phone.g0 || (SPORT === 'pong' && phone.re))){ const y = Hd*(SPORT === 'pong' ? .86 : .74); text('Get ready', 1, u*.09, y); text(SPORT === 'box' ? 'Hold your phone upright in your fist, then tap it' : SPORT === 'pong' ? 'Hold your phone up like a paddle, its back flat towards the TV, then tap Calibrate' : 'Point your phone at the middle of the screen and tap Calibrate', 0, 22, y + 36); if (SPORT === 'box' && !withSlot(3, usingPhone)) text('For two gloves, add a second phone in Options on your phone', 0, 17, Hd*.74 + 66, .75); return; }
  if (SPORT === 'box') boxHud(c, Wd, Hd, text, u); else
  if (SPORT === 'bowl'){
    const fr = frames(), w = Math.min(64, (Wd - 24)/10), x0 = Wd/2 - w*5, y0 = TOUCH.on ? 8 : 54, h = 50; c.save(); c.textAlign = 'center'; fr.forEach((f, i) => { const x = x0 + i*w; c.fillStyle = '#05070dc0'; c.fillRect(x, y0, w - 2, h); c.fillStyle = '#f3f1ec'; c.font = '500 16px Jost, system-ui'; c.fillText(f.m.join(' '), x + w/2 - 1, y0 + 19); c.font = '400 18px Jost, system-ui'; if (f.sum !== null) c.fillText(f.sum, x + w/2 - 1, y0 + 42); }); c.restore();
    if (B.ph === 'aim' && B.rolls.length < 3) text(TOUCH.on ? 'Tap to bowl: tap left or right to aim' : 'Point your phone at the floor, then swing it up at the screen. Twist your wrist as you do to spin the ball', 0, 22, Hd*.88);
    if (B.ph === 'roll' && B.t < 1.8 && Math.abs(B.hook) > .12) text(`${Math.abs(B.hook) > .6 ? 'Big spin' : 'Spin'} ${B.hook < 0 ? 'left' : 'right'}`, 0, 24, Hd*.88, clamp((1.8 - B.t)*2, 0, 1)); }
  else { text(scoreText(), 1, 40, TOUCH.on ? 44 : 92); if (Q.ph === 'serve' && Q.srv === 0) text(TOUCH.on ? 'Tap to serve' : 'Swing to serve', 0, 24, Hd*.88); else if (Q.sc[0] + Q.sc[1] < 2 && Q.ph === 'rally' && Q.turn === 0) text(TOUCH.on ? 'Tap as the ball reaches you' : 'Swing as the ball reaches you', 0, 24, Hd*.88); }
  const age = Q.t - Q.msgT; if (Q.msg && age < 1.6) text(Q.msg, 1, u*.13, Hd*.40, clamp((1.6 - age)*2, 0, 1));
}
return {GAMES, ctrl, phoneTap, tap, setup, reset, step, snapR, snap, racket, tick, cam, hud:hudDraw, third:() => SPORT === 'tennis', frames, afterRoll, Q, B, K, NAMES:{pong:'Table tennis', tennis:'Tennis', bowl:'Bowling', box:'Boxing'}};
})();
