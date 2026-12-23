// MODE=duel|hook|tv1|tv2|split  JOB=i/n
const fs=require('fs');module.exports=async p=>{const M=process.env.MODE,[I,N]=(process.env.JOB||'0/1').split('/').map(Number);await p.waitForFunction(()=>window.DUELISTS);await p.evaluate(fs.readFileSync(__dirname+'/../duel_inc.js','utf8'));
await p.evaluate(([M,mo])=>{window.MO=mo;window.M=M;window.__cam=9;window.__u=0;FILM.fixed=true;closeModal();document.getElementById('hud').style.display='none';for(const q of ['wm','status','ui','help','home','tView','bMenu'])if(document.getElementById(q))document.getElementById(q).style.opacity=0;
 // the fight keeps its own random stream, so drawing can't change how it plays out
 const gen=q=>()=>{q=(q+0x6D2B79F5)|0;let t=Math.imul(q^q>>>15,1|q);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 if(M==='duel')for(let q=120;q<126;q++){duelInit(q);for(let i=0;i<240*9&&!over;i++){duelStep();events.length=0;netEvents.length=0;}}
 duelInit(126);window.simR=Math.random;window.drawR=gen(5);goreClear();trailHist=[];window.__real=film.render;window.__st=0;window.acc=0;
 const F=fighters;if(M!=='duel'){F[0].pos.z=M==='hook'?1.15:.95;F[1].pos.x=0;F[1].pos.z=M==='hook'?-1.05:-.85;if(M==='tv2'){const a=F[0].color;F[0].color=F[1].color;F[1].color=a;}view='fp';if(M==='split')gameMode='split';}
 const gc=a=>({h:{x:a[0][0],y:a[0][1],z:a[0][2]},d:{x:a[1][0],y:a[1][1],z:a[1][2]}});window.ctl=(k,i)=>gc(MO[k][Math.max(0,Math.min(MO[k].length-1,i|0))]);
 window.PLAN=M==='duel'?[[0,29,1],[1,24,1],[2,23,1],[3,22,1],[4,22,1],[5,60,.25]]:M==='hook'?[[9,50,1]]:M==='split'?[[9,76,1]]:[[9,108,1]];
 placeCamera=(orig=>(S,me,a)=>{const c=__cam;if(c===3||c===9){view='fp';orig(S,me,a);if(M==='hook'){camera.fov=66;camera.updateProjectionMatrix()}return}
  const q=i=>new THREE.Vector3(S.f[i].p[9],0,S.f[i].p[11]),A=q(0),B=q(1),m=A.clone().lerp(B,.5),d=B.clone().sub(A).normalize(),n=new THREE.Vector3(-d.z,0,d.x);if(window.__ls!==c){window.__ls=c;window.__m=m.clone();window.__n=n.clone();}__m.lerp(m,.14);__n.lerp(n,.07).normalize();const D=new THREE.Vector3(__n.z,0,-__n.x),u=__u;
  const s={1:[.95,-2.75+u*.5,.62,1.22,.7,56],2:[3.5-u*.4,-.6+u*1.0,1.0,1.10,0,54],4:[-.95,2.6-u*.4,1.75,1.05,-.5,56],5:[3.0-u*.7,.55-u*.45,.85+u*.1,1.12,.12,50]}[c]||[3,0,1,1,0,50];
  camera.fov=s[5];camera.aspect=a;camera.position.copy(__m).addScaledVector(__n,s[0]).addScaledVector(D,s[1]);camera.position.y=s[2];camera.lookAt(__m.x+D.x*s[4],s[3],__m.z+D.z*s[4]);camera.updateProjectionMatrix();camera.updateMatrixWorld();})(placeCamera);
 let pi=0,pk=0,seq=0;window.frames=PLAN.reduce((s,x)=>s+x[1],0);window.LOG=[];
 window.vf=draw=>{while(pk>=PLAN[pi][1]){pi++;pk=0}const [c,n,sp]=PLAN[pi];window.__cam=c;window.__u=pk/n;pk++;seq++;__now+=1000/24;acc+=10*sp;const ev=[];Math.random=simR;
  while(acc>=1){acc-=1;if(M==='duel')duelStep();else{const i=__simN,s=i/240;let a,b,mv={f:0,s:0};
     if(M==='hook'){a=ctl('swing',Math.max(0,(s-.72)*240*1.0));a.ig=s>.42?1:0;b=ctl('swing',0);b.d={x:.25,y:1,z:.15}}
     else if(M==='split'){a=ctl('swing',i);b=ctl('swing',i+252>600?i-348>0?i-348:0:i+252);if(i+252>600)b=ctl('swing',i+252-600)}
     else{a=i<288?ctl('scan',480+i):ctl('swing',i-288);b=ctl('swing',0);b.d={x:.35*Math.sin(s*2.2),y:1,z:.25};b.h.y=.08+.05*Math.sin(s*3)}
     F[1].hp=F[1].hp;step(1/240,[a,b],[mv,mv],[1,1]);__simN++;}
   for(const e of events.splice(0)){ev.push(e);if(e.k==='sp'||e.k==='kl'||e.k==='ig')LOG.push([seq/24,e.k,e.n||0,e.f])}netEvents.length=0}
  Math.random=drawR;if(over)over.at=1e15;ev.filter(e=>e.k!=='bl').forEach(handleEvent);const S=makeSnap(ev);S.over=null;S.ts=sp;if(c!==3&&c!==9)view='tp';film.render=draw?__real:()=>{};render(S,1/24);return draw&&c?renderer.domElement.toDataURL('image/jpeg',.94):null;};
},[M,JSON.parse(fs.readFileSync(__dirname+'/mo.json'))]);
const n=await p.evaluate(()=>frames),only=process.env.ONLY&&process.env.ONLY.split(',').map(Number),lo=Math.floor(n*I/N),hi=Math.floor(n*(I+1)/N),dir=__dirname+'/g_'+M;fs.mkdirSync(dir,{recursive:true});
for(let k=0;k<(only?Math.max(...only)+1:hi);k++){const u=await p.evaluate(d=>vf(d),only?only.includes(k):k>=lo);if(u)fs.writeFileSync(`${dir}/${String(k).padStart(4,'0')}.jpg`,Buffer.from(u.split(',')[1],'base64'));}
if(I===N-1)fs.writeFileSync(__dirname+`/log_${M}.json`,await p.evaluate(()=>JSON.stringify(LOG)));console.log(M,n,await p.evaluate(()=>JSON.stringify({over:over&&over.r,t:__simN/240})));};
