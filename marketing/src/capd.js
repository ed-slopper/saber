const fs=require('fs');module.exports=async p=>{const [I,N]=(process.env.JOB||'0/1').split('/').map(Number);await p.waitForFunction(()=>window.DUELISTS);await p.evaluate(fs.readFileSync(__dirname+'/../duel_inc.js','utf8'));
const D=JSON.parse(fs.readFileSync(__dirname+'/duel_400.json'));console.log('kill',D.kt,D.cut0,D.r);
await p.evaluate(S=>{window.__cam=1;window.__u=0;window.SS=S;FILM.fixed=true;closeModal();document.getElementById('hud').style.display='none';for(const q of ['wm','status','ui','help','home','tView','bMenu'])if(document.getElementById(q))document.getElementById(q).style.opacity=0;
 duelInit(1);goreClear();drip=()=>{};heartMat.visible=false;trailHist=[];window.__real=film.render;
 placeCamera=(orig=>(S,me,a)=>{const c=__cam;if(c===9){view='fp';orig(S,me,a);camera.fov=64;camera.updateProjectionMatrix();return}
  const q=i=>new THREE.Vector3(S.f[i].p[9],0,S.f[i].p[11]),A=q(0),B=q(1),m=A.clone().lerp(B,.5),d=B.clone().sub(A).normalize(),n=new THREE.Vector3(-d.z,0,d.x);if(window.__ls!==c){window.__ls=c;window.__m=m.clone();window.__n=n.clone();}__m.lerp(m,.14);__n.lerp(n,.07).normalize();const D=new THREE.Vector3(__n.z,0,-__n.x),u=__u;
  const s={1:[.95,-2.75+u*.5,.62,1.22,.7,56],2:[3.5-u*.4,-.6+u*1.0,1.0,1.10,0,54],3:[-2.9+u*.3,.35-u*.7,.55,1.12,0,55],4:[-.95,2.6-u*.4,1.75,1.05,-.5,56],5:[3.0-u*.7,.55-u*.45,.85+u*.1,1.12,.12,50]}[c]||[3,0,1,1,0,50];
  camera.fov=s[5];camera.aspect=a;camera.position.copy(__m).addScaledVector(__n,s[0]).addScaledVector(D,s[1]);camera.position.y=s[2];camera.lookAt(__m.x+D.x*s[4],s[3],__m.z+D.z*s[4]);camera.updateProjectionMatrix();camera.updateMatrixWorld();})(placeCamera);
 // [camera, first step, frames, steps per frame]
 window.PLAN=[[1,48,24,10],[2,288,23,10],[3,518,22,10],[4,738,22,10],[5,1000,60,2.5]];window.LOG=[];
 const seq=[];PLAN.forEach(([c,s0,n,sp],k)=>{for(let i=0;i<n;i++)seq.push([c,s0+(i+1)*sp,i/n,sp/10,i===0])});window.frames=seq.length;let q=0,at=0;
 window.vf=draw=>{const [c,i,u,ts,cut]=seq[q++];__cam=c;__u=u;__now+=1000/24;const i1=Math.min(SS.length-1,Math.floor(i));if(cut){at=Math.max(0,i1-3);trailHist=[];}const S=JSON.parse(SS[i1]),ev=[];for(;at<i1;at++)ev.push(...(JSON.parse(SS[at+1]).ev||[]));
  for(const e of ev)if(e.k==='sp')LOG.push([(q-1)/24,e.k,e.n||0,e.f]);S.ev=ev;ev.filter(e=>e.k!=='bl').forEach(handleEvent);S.over=null;S.ts=ts;view='tp';film.render=draw?__real:()=>{};render(S,1/24);return draw?renderer.domElement.toDataURL('image/jpeg',.94):null;};
},D.S);
const n=await p.evaluate(()=>frames),only=process.env.ONLY&&process.env.ONLY.split(',').map(Number),lo=Math.floor(n*I/N),hi=Math.floor(n*(I+1)/N),dir=__dirname+'/g_duel';fs.mkdirSync(dir,{recursive:true});
for(let k=0;k<(only?Math.max(...only)+1:hi);k++){const f=dir+'/'+String(k).padStart(4,'0')+'.jpg';const u=await p.evaluate(d=>vf(d),only?only.includes(k):k>=lo&&!(process.env.KEEP&&fs.existsSync(f)));if(u)fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64'));}
if(I===N-1)fs.writeFileSync(__dirname+'/log_duel.json',await p.evaluate(()=>JSON.stringify(LOG)));console.log('duel',n);};
