// runs in the page: two independent AIs, repeatable from a seed, on a virtual clock
window.duelInit=seed=>{let s=seed>>>0;window.__seed=v=>{s=v>>>0};Math.random=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 window.__now=1000;performance.now=()=>__now;requestAnimationFrame=()=>0;
 role='solo';gameMode='duel';BOT.on=false;resetRound();READY.on=false;fighters[0].pos.z=1.5;fighters[1].pos.x=0;fighters[1].pos.z=-1.5;
 const mk=()=>({mode:'guard',t:0,next:.3+Math.random()*.5,threatT:0,skill:.75,side:1,wind:null,windD:null,aim:null,strafe:0});
 window.__br=[mk(),mk()];window.__simN=0;};
window.duelStep=()=>{const o=[0,1].map(i=>{for(const q in AI)delete AI[q];Object.assign(AI,__br[i]);AI.skill=.75;const r=aiThink(fighters[i],fighters[1-i],1/240);Object.assign(__br[i],AI);return r});
 step(1/240,o.map(x=>x.c),o.map(x=>x.mv),[1,1]);__simN++;};
