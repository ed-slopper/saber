const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const sc=process.argv[2];
const p=await b.newPage({viewport:{width:390,height:763},hasTouch:true});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.addInitScript(()=>{for(const E of [window.DeviceOrientationEvent,window.DeviceMotionEvent])if(E)E.requestPermission=undefined});
await p.goto('file://'+require('path').resolve(__dirname,'../../swing.html')+'');
if(sc==='none'){await p.screenshot({path:'sw_start.png'});await p.click('#go');await p.waitForTimeout(7500);console.log(sc,await p.textContent('#msg'),err);return b.close()}
const [ios,grip,head]=({plain:[0,0,0],ios:[1,0,137],sword:[0,1,60]})[sc];
// earth-frame simulation: base attitude, facing direction, moves in player axes, turns as earth rotation matrices -> euler
await p.evaluate(([ios,grip,head])=>{const D=Math.PI/180,mj=u=>{u=Math.max(0,Math.min(1,u));return u*u*u*(10-15*u+6*u*u)};
 const f=[-Math.sin(head*D),Math.cos(head*D),0],r=[f[1],-f[0],0],up=[0,0,1];const neg=v=>v.map(x=>-x);
 const base=grip?{x:neg(f),y:up,z:neg(r)}:{x:r,y:up,z:neg(f)};   // sword grip: screen to the left
 const rot=(v,k,a)=>{const c=Math.cos(a),s=Math.sin(a),d=v[0]*k[0]+v[1]*k[1]+v[2]*k[2],x=[k[1]*v[2]-k[2]*v[1],k[2]*v[0]-k[0]*v[2],k[0]*v[1]-k[1]*v[0]];return v.map((q,i)=>q*c+x[i]*s+k[i]*d*(1-c))};
 window.S={path:()=>[0,0,0],turn:()=>null};const T0=performance.now();let last=T0,pa=0;
 setInterval(()=>{const n=performance.now(),h=.01,X=S.path(n),A=S.path(n+10),C=S.path(n-10),ac=X.map((x,i)=>(A[i]-2*x+C[i])/h/h);const t=S.turn(n);let B=base,an=0;if(t){const k=t.axis==='pitch'?r:t.axis==='yaw'?up:f;an=t.a;B={x:rot(base.x,k,an*D),y:rot(base.y,k,an*D),z:rot(base.z,k,an*D)}}
  const beta=Math.asin(Math.max(-1,Math.min(1,B.y[2]))),cb=Math.cos(beta);let al,ga;if(cb>1e-3){al=Math.atan2(-B.y[0],B.y[1]);ga=Math.atan2(-B.x[2],B.z[2])}else{al=Math.atan2(B.x[1],B.x[0]);ga=0}
  if(beta===beta)dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha:al/D,beta:beta/D,gamma:ga/D}));
  const e=[0,1,2].map(i=>r[i]*ac[0]+up[i]*ac[1]+f[i]*ac[2]),dv=(v)=>({x:v[0]*B.x[0]+v[1]*B.x[1]+v[2]*B.x[2],y:v[0]*B.y[0]+v[1]*B.y[1]+v[2]*B.y[2],z:v[0]*B.z[0]+v[1]*B.z[1]+v[2]*B.z[2]}),s=ios?-1:1,m=q=>({x:q.x*s,y:q.y*s,z:q.z*s});
  const gy=Math.abs(an-pa)/((n-last)/1000||1);pa=an;last=n;
  dispatchEvent(Object.assign(new Event('devicemotion'),{acceleration:m(dv(e)),accelerationIncludingGravity:m(dv([e[0],e[1],e[2]+9.81])),rotationRate:{alpha:gy,beta:0,gamma:0}}))},16);
 window.go=(d,T=400)=>new Promise(res=>{const s=performance.now(),b=S.path(s);S.path=n=>{const k=mj((n-s)/T);return b.map((x,i)=>x+d[i]*k)};setTimeout(res,T+450)});
 window.tn=(axis,a,T=250)=>new Promise(res=>{const s=performance.now(),o=S.turn(s),b=o&&o.axis===axis?o.a:0;S.turn=n=>({axis,a:b+(a-b)*mj((n-s)/T)});setTimeout(res,T+450)});
},[ios,grip,head]);
await p.waitForTimeout(700);await p.click('#go');await p.waitForTimeout(900);if(grip){await p.click('#grip');await p.waitForTimeout(100)}

await p.evaluate(()=>{window.F=(axis,a,T)=>tn(axis,a,T)});const st=()=>p.evaluate(()=>[__t.hits,+(__t.best*3.6).toFixed(0),__t.marks.length]);const out=[];
out.push(['rest',await st()]);await p.screenshot({path:'hp_'+sc+'_0.png'});
await p.evaluate(()=>go([.2,0,0]));out.push(['moved right 20',await st()]);await p.screenshot({path:'hp_'+sc+'_1.png'});await p.evaluate(()=>go([-.2,0,0]));await p.evaluate(()=>go([-.4,0,-.08],500));await p.screenshot({path:'hp_'+sc+'_5.png'});await p.click('#far');await p.waitForTimeout(300);await p.screenshot({path:'hp_'+sc+'_7.png'});out.push([await p.textContent('#far'),0]);await p.click('#far');await p.evaluate(()=>tn('pitch',-65,300));await p.waitForTimeout(200);await p.screenshot({path:'hp_'+sc+'_6.png'});await p.evaluate(()=>go([.4,0,.08],300));out.push(['slash from far left',await st()]);await p.evaluate(()=>tn('pitch',0,300));
await p.evaluate(()=>{tn('pitch',-95,300)});await p.waitForTimeout(190);await p.screenshot({path:'hp_'+sc+'_2.png'});await p.waitForTimeout(600);out.push(['chop down',await st()]);
await p.evaluate(()=>tn('pitch',0,300));out.push(['back up',await st()]);
// lean 60 forward then sweep hand+yaw right to left through it
await p.evaluate(()=>tn("pitch",-70,300));await p.waitForTimeout(100);await p.evaluate(()=>go([.3,0,0],300));out.push(["pulled right",await st()]);await p.evaluate(()=>{go([-.5,0,0],300)});await p.waitForTimeout(170);await p.screenshot({path:"hp_"+sc+"_4.png"});await p.waitForTimeout(600);out.push(["slash left",await st()]);const h0=(await st())[0];
await p.waitForTimeout(3200);await p.screenshot({path:'hp_'+sc+'_3.png'});
console.log(sc,JSON.stringify(out),'held still in it adds',(await st())[0]-h0,'errors',JSON.stringify(err));await b.close()})();