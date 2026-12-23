// =====================================================================================
// Playing on the phone (or tablet) itself: one thumb walks, the other one is the blade. Where the thumb is on the
// blade pad is where the blade points, so a swipe is a swing; a quick tap stabs; letting go returns to guard.
// =====================================================================================
const TOUCH = {on:false, mv:{f:0, s:0}, walk:null, blade:null, x:0, y:0.9, e:0, hold:0, pw:0, st:0, sx:0, sy:0, G:null, uses:0};
const menuPause = () => (TOUCH.on && document.body.classList.contains('menu')) || !!withSlot(1, () => usingPhone() && phone.mu);
function touchLayout(){
  const W = innerWidth, H = innerHeight, land = W > H, m = Math.min(W, H), R = clamp(land ? H*0.30 : W*0.27, 74, 150), r = clamp(m*0.15, 46, 74), lh = lefty;
  const bx = W - R - (land ? 44 : 16), wx = r + (land ? 54 : 24), by = H - R - (land ? 26 : 74), wy = H - r - (land ? 40 : 96);
  TOUCH.G = {R, r, bx:lh ? W - bx : bx, by, wx:lh ? W - wx : wx, wy, split:lh ? 1 - (land ? 0.42 : 0.40) : (land ? 0.42 : 0.40)};
  const put = (id, x, y, q) => { const e = document.getElementById(id); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.width = e.style.height = 2*q + 'px'; };
  put('tWalk', TOUCH.G.wx, wy, r); put('tBlade', TOUCH.G.bx, by, R);
}
function touchCtrl(){
  const T = TOUCH, s = lefty ? -1 : 1, e = T.e*T.e*(3 - 2*T.e), st = T.st > 0 ? Math.sin(Math.min(1, (0.30 - T.st)/0.30)*Math.PI) : 0;
  const g = {h:V(s*0.12, 0.15, 0.22), d:norm(V(0, 1, 0.15))};
  const x = T.x, y = T.y, a = {h:V(s*0.10 + x*0.34, -0.06 + y*0.36, 0.34), d:norm(V(x*1.15, y*1.15 + 0.22, 0.85))};
  let h = lerpV(g.h, a.h, e), d = norm(lerpV(g.d, a.d, e));
  if (T.st > 0){ h = lerpV(h, V(s*0.06 + T.sx*0.10, 0.02 + T.sy*0.14, 0.30 + 0.27*st), Math.min(1, st*1.6)); d = norm(lerpV(d, V(T.sx*0.30 - s*0.05, 0.06 + T.sy*0.35, 1.3), Math.min(1, st*1.8))); }
  return {h:{x:r3(h.x), y:r3(h.y), z:r3(h.z)}, d:{x:r3(d.x), y:r3(d.y), z:r3(d.z)}, lh:lefty, cr:0, ig:1, db:0, pw:r3(Math.max(T.pw, st*0.9)), up:1};
}
function touchTick(dt){
  const T = TOUCH; if (!T.on) return; const b = T.blade, now = performance.now();
  if (b){
    const x = clamp((b.x - T.G.bx)/T.G.R, -1.15, 1.15), y = clamp(-(b.y - T.G.by)/T.G.R, -1.15, 1.15), k = Math.min(1, dt*30), v = Math.hypot(x - T.x, y - T.y)*k/Math.max(dt, 0.008);
    if (now - b.t > 70 || b.far){ T.x += (x - T.x)*k; T.y += (y - T.y)*k; T.e = Math.min(1, T.e + dt*14); T.pw = Math.max(T.pw*Math.exp(-dt*9), clamp((v - 2.5)/8, 0, 1.4)); }
    T.hold = 0.16;
  } else { T.pw *= Math.exp(-dt*9); T.hold -= dt; if (T.hold < 0) T.e = Math.max(0, T.e - dt*4.5); if (T.e <= 0){ T.x = 0; T.y = 0.9; } }
  T.st = Math.max(0, T.st - dt);
  const w = T.walk; if (w){ const x = (w.x - w.cx)/T.G.r, y = -(w.y - w.cy)/T.G.r, m = Math.hypot(x, y), k = m < 0.14 ? 0 : Math.min(1, (m - 0.14)/0.62)/m; T.mv = {f:Math.round(y*k*100)/100, s:Math.round(x*k*100)/100}; } else T.mv = {f:0, s:0};
  const el = (id, act, x, y) => { const q = document.getElementById(id); q.classList.toggle('act', act); q.lastElementChild.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  el('tWalk', !!w, T.mv.s*T.G.r*0.8, -T.mv.f*T.G.r*0.8); el('tBlade', !!b || T.st > 0, (b ? T.x : T.st > 0 ? T.sx : 0)*T.G.R, -(b ? T.y : T.st > 0 ? T.sy : 0)*T.G.R);
  const o = !!over; if (o !== T.over){ T.over = o; document.body.classList.toggle('tover', o); }
}
function touchStart(){
  if (TOUCH.on) return; TOUCH.on = true; document.body.classList.add('touch'); touchLayout(); addEventListener('resize', touchLayout);
  TOUCH.uses = +(store.get('saber.tuses') || 0); if (TOUCH.uses > 40) document.body.classList.add('nohint');
  const c = colOf(1); if (c) document.getElementById('tBlade').style.setProperty('--c', c);
  const L = document.getElementById('touch');
  L.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return; e.preventDefault(); if (REPLAY){ stopReplay(); return; }
    try { L.setPointerCapture(e.pointerId); } catch(_){}
    const G = TOUCH.G, bladeSide = lefty ? e.clientX < innerWidth*G.split : e.clientX > innerWidth*G.split;
    if (bladeSide){ if (!TOUCH.blade) TOUCH.blade = {id:e.pointerId, x:e.clientX, y:e.clientY, x0:e.clientX, y0:e.clientY, t:performance.now()}; }
    else if (!TOUCH.walk){ TOUCH.walk = {id:e.pointerId, x:e.clientX, y:e.clientY, cx:e.clientX, cy:e.clientY}; const q = document.getElementById('tWalk'); q.style.left = e.clientX + 'px'; q.style.top = e.clientY + 'px'; }
  });
  L.addEventListener('pointermove', e => { for (const k of ['blade', 'walk']){ const q = TOUCH[k]; if (q && q.id === e.pointerId){ q.x = e.clientX; q.y = e.clientY; if (k === 'blade' && Math.hypot(q.x - q.x0, q.y - q.y0) > 10) q.far = true; } } });
  const up = e => {
    const b = TOUCH.blade; if (b && b.id === e.pointerId){ TOUCH.blade = null; if (++TOUCH.uses === 40) document.body.classList.add('nohint'); if (TOUCH.uses % 10 === 0) store.set('saber.tuses', TOUCH.uses);
      if (e.type === 'pointerup' && !b.far && performance.now() - b.t < 230 && TOUCH.st <= 0){ TOUCH.st = 0.30; TOUCH.sx = clamp((b.x - TOUCH.G.bx)/TOUCH.G.R, -1, 1); TOUCH.sy = clamp(-(b.y - TOUCH.G.by)/TOUCH.G.R, -1, 1); } }
    if (TOUCH.walk && TOUCH.walk.id === e.pointerId){ TOUCH.walk = null; touchLayout(); }
  };
  L.addEventListener('pointerup', up); L.addEventListener('pointercancel', up); L.addEventListener('contextmenu', e => e.preventDefault());
  document.getElementById('tView').onclick = () => { view = view === 'fp' ? 'tp' : 'fp'; };
  const wake = () => { if (!document.hidden && navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); }; wake(); document.addEventListener('visibilitychange', wake);
  leftyEl.addEventListener('change', touchLayout);
  if (store.get('saber.aiskill') === null || store.get('saber.tskill') === null){ setAiSkill(Math.min(+aiEl.value, 0.2)); store.set('saber.tskill', '1'); }      // thumbs start against an easier opponent
}
