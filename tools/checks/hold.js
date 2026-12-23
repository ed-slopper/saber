module.exports=async(p,out)=>{const K=process.env.K;await p.waitForTimeout(500);
if(K==='phone'||K==='phoneL'){await p.waitForTimeout(1200);if(K==='phoneL')await p.evaluate(()=>document.getElementById('pLefty').onclick());await p.screenshot({path:out+K+'.png'});return}
await p.waitForFunction(()=>window.DUELISTS&&frameNo>3);
if(K==='qr'){await p.evaluate(()=>{peerReady=true;myCode='ABCDE';document.getElementById('bPhone').onclick()});await p.waitForTimeout(400);await p.screenshot({path:out+K+'.png'});return}
const r=await p.evaluate(async K=>{lefty=K==='left';if(K!=='tut')localStorage.setItem('saber.tutSeen','1');closeModal();for(let i=0;i<900&&READY.on;i++)step(1/240,[{h:guardH(false),d:V(0,1,0)},{h:guardH(false),d:V(0,1,0)}],[{f:0,s:0},{f:0,s:0}],[1,1]);const fightOn=!READY.on;
 const mk=()=>{const h={},c={open:true,sent:[],send(d){this.sent.push(d.t)},on(k,f){(h[k]=h[k]||[]).push(f)},fire(k){(h[k]||[]).forEach(f=>f())},close(){}};return c};
 if(K==='split'){gameMode='split';resetRound()}
 const up=()=>{const T={R:{x:V(0,0,-1),y:V(0,0,1),z:V(-1,0,0)}};return T.R};
 const go=s=>withSlot(s,()=>{const c=mk();setupPhone(c);phone.R=up();phone.last=performance.now()+1e7;c.fire('open')});go(1);if(K==='split')go(2);
 return {fightOn,after:READY.on,rw:fighters[0].rwait,modal:!document.getElementById('modal').hidden}},K);
console.log(K,JSON.stringify(r));
await p.waitForFunction(k=>frameNo>k+2,await p.evaluate(()=>frameNo),{polling:50});await p.screenshot({path:out+K+'.png'});
console.log(K,'game seconds shown',JSON.stringify(await p.evaluate(K=>{let t=0;const c={h:guardH(lefty),d:V(0,1,0),up:1,lh:lefty};const go=n=>{let i=0;while(READY.on&&i<n){step(1/240,[c,c],[{f:0,s:0},{f:0,s:0}],[1,1]);i++}return +(i/240).toFixed(2)};
 if(K==='tut'){const a=go(2400);closeModal();return {whileVideo:a,afterClose:go(2400)}} const a=go(2400);resetRound();return {first:a,later:go(2400)}},K)));};
