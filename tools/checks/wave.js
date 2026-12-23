// simulated real hands: a phone moved and turned along a known path, noisy sensors → where the game thinks the hand is
module.exports=async p=>{await p.evaluate(v=>Object.assign(WAVE,v),JSON.parse(process.env.V||'{}'));console.log(await p.evaluate(()=>{requestAnimationFrame=()=>0;let now=1e6;performance.now=()=>now;const g=()=>{let s=0;for(let i=0;i<6;i++)s+=Math.random();return(s-3)*1.41};
 const mj=u=>{u=clamp(u,0,1);return u*u*u*(10-15*u+6*u*u)},out={};
 // path: list of [t0,dur,dx,dy,dz (player frame), dbeta/dyaw/droll deg]
 const run=(segs,T,o={})=>{lefty=false;Object.assign(phone,{R:null,R0:null,Rs:null,av:null,last:0,w:null,t:{x:0,y:0,fr:'joy',au:1},th:0,wv:1});const m=newImu(),hz=60,dt=1/hz,sign=o.ios?-1:1,bias=V(g()*.05,g()*.05,g()*.05),tilt=[g()*1.2,g()*1.2,g()*1.2];
  const at=t=>{let x=V(),a=[0,0,0];for(const s of segs){const k=mj((t-s[0])/s[1]);x=add(x,mul(V(s[2],s[3],s[4]),k));if(s[5])a=a.map((v,i)=>v+s[5][i]*k)}return{x,a}};
  // player frame (x right,y up,z forward) -> earth: with alpha 0 beta 90 gamma 0 phone x=(1,0,0) points back at the player, y up
  const E=v=>V(-v.z,v.x,v.y);const R0=phoneMatrix(0,90,0);phone.R0=R0;
  const RT=(t,n)=>{const a=at(t).a;return phoneMatrix(a[0]+(n?tilt[0]+g()*.15:0),90+a[1]+(n?tilt[1]+g()*.15:0),a[2]+(n?tilt[2]+g()*.15:0))};
  const rec=[];let pk={f:0,b:0,l:0,r:0};fighters[0].pos=V(0,0,.7);fighters[1].pos=V(0,0,-.7);
  for(let i=0;i<T*hz;i++){const t=i*dt;now+=dt*1000;const h=.004,a=mul(add(sub(at(t+h).x,mul(at(t).x,2)),at(t-h).x),1/(h*h)),R=RT(t,0),ae=E(a),dv=v=>V(dot(v,R.x),dot(v,R.y),dot(v,R.z));
   const n=V(g()*.12,g()*.12,g()*.12),acc=add(add(dv(ae),n),bias),inc=add(acc,mul(dv(V(0,0,1)),9.81)),Rp=RT(t-.02),gy=[0,1,2].reduce((s,q)=>s+((at(t).a[q]-at(t-dt).a[q])/dt)**2,0)**.5+Math.abs(g()*1.5);
   const Rm=RT(t-.012,1);imuStep(m,o.noacc?null:mul(acc,sign),mul(inc,sign),Rm,gy,dt);phoneTrack(Rm,now);phone.R=Rm;phone.last=now;if(i===20){phone.R0=Rm;phone.w=null}if(i>=20){waveTrack({ip:[m.I.x,m.I.y,m.I.z],gy,mt:m.T},now);const q=phoneCtrl().h,w=waveWalk();rec.push({t,q,x:at(t).x,w});pk.f=Math.max(pk.f,w.f);pk.b=Math.max(pk.b,-w.f);pk.r=Math.max(pk.r,w.s);pk.l=Math.max(pk.l,-w.s)}}
  return{rec,pk}};
 const avg=(name,segs,T,tm,o)=>{let e=0,mx=0,mv=V(),pk={f:0,b:0,l:0,r:0},cnt={f:0,b:0,l:0,r:0};const N=40;let tr;for(let k=0;k<N;k++){const r=run(segs,T,o),z=r.rec[Math.round((.6)*60-20)].q,q=r.rec.find(x=>x.t>=tm);tr=q.x;const d=sub(q.q,z);const er=len(sub(d,q.x));e+=er/N;mx=Math.max(mx,er);mv=add(mv,mul(d,1/N));for(const c in pk){pk[c]+=r.pk[c]/N;if(r.pk[c]>.5)cnt[c]++}}
  const f=v=>[v.x,v.y,v.z].map(x=>Math.round(x*100)).join(',');out[name]=`real ${f(tr)} game ${f(mv)} cm · avg err ${(e*100).toFixed(1)} worst ${(mx*100).toFixed(1)} · walks% f${cnt.f*2.5} b${cnt.b*2.5} l${cnt.l*2.5} r${cnt.r*2.5}`};
 for(const [k,d] of [['right',[.25,0,0]],['left',[-.25,0,0]],['up',[0,.25,0]],['down',[0,-.25,0]],['push',[0,0,.25]],['pull',[0,0,-.22]]])avg(k,[[1,.4,...d]],3,1.6);
 avg('right, held 2 s',[[1,.4,.25,0,0]],4,3.4);avg('right slow 1.2s',[[1,1.2,.25,0,0]],4,2.4);avg('push, back, right',[[1,.35,0,0,.25],[1.6,.35,0,0,-.25],[2.2,.4,.25,0,0]],4,2.8);
 avg('right iphone',[[1,.4,.25,0,0]],3,1.6,{ios:1});avg('push iphone',[[1,.4,0,0,.25]],3,1.6,{ios:1});avg('right no-accel phone',[[1,.4,.25,0,0]],3,1.6,{noacc:1});
 avg('stand still 5s',[],6,5.5);avg('wrist tilt only',[[1,.35,0,0,0,[0,0,0]],[1,.4,0,0,0,[0,-35,0]]],3,1.7);
 avg('swing fwd+back',[[1,.25,.30,0,.05,[-70,0,0]],[1.4,.25,-.5,0,0,[110,0,0]],[1.9,.3,.2,0,-.05,[-40,0,0]]],4,3.2);
 avg('10 swings',Array.from({length:10},(_,i)=>[1+i*.35,.28,i%2?-.5:.5,0,0,[i%2?95:-95,0,0]]),6,5.6);
 return JSON.stringify(out,null,1)}));};
