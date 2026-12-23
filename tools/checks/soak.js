module.exports=async(p,out,b,port)=>{await p.waitForFunction(()=>window.DUELISTS);
 const r=await p.evaluate(()=>{requestAnimationFrame=()=>0;closeModal();FILM.fixed=true;let cuts=0,ms=0,n=0,rounds=0,bad=0,verts=0,build=0,maxB=0;const T0=performance.now();
  while(rounds<60&&performance.now()-T0<25000){resetRound();READY.on=false;rounds++;
   for(let k=0;k<14;k++){for(let i=0;i<8;i++){const a=aiThink(fighters[1],fighters[0],1/240);step(1/240,[null,a.c],[null,a.mv],[1,1]);}
    if(k%2){const F=fighters[Math.random()*2|0],si=Math.random()*F.sticks.length|0;splitStick(F,si,.15+.7*Math.random(),Math.random()<.8,{x:.01,y:0,z:0});cuts++;updateTopology(F);}
    const S=JSON.parse(JSON.stringify(makeSnap(events.splice(0))));            // as an online guest would get it
    const t=performance.now();S.f.forEach((f,i)=>drawFighter(f,i,i===0));const d=performance.now()-t;if(k%2)maxB=Math.max(maxB,d);else{ms+=d;n++;}
    for(const v of fviews)if(v.skin){const B=v.skin;for(const x of B.sk.boneMatrices)if(!isFinite(x)){bad++;break;}const w=B.body.geometry.attributes.skinWeight.array;for(let i=0;i<w.length;i+=4)if(!(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<.01)){bad++;break;}verts=Math.max(verts,w.length/4);}
   }} return {rounds,cuts,bad,cpuMsPerFrame:+(ms/n).toFixed(2),cutFrameMsMax:+maxB.toFixed(1),verts}});
 console.log(JSON.stringify(r));
 const q=await b.newPage({viewport:{width:390,height:800}}),req=[],err=[];q.on('request',x=>req.push(x.url()));q.on('pageerror',e=>err.push(e.message));
 await q.route('**/*',x=>{const u=x.request().url();const f=/three\.min/.test(u)?'/three-0.149.0/package/build/three.min.js':/peerjs\.min/.test(u)?'/peerjs-1.5.4/package/dist/peerjs.min.js':/qrcode\.js/.test(u)?'/qrcode-generator-1.4.4/package/qrcode.js':0;return u.includes('localhost')?x.continue():f?x.fulfill({path:__dirname+'/v'+f,contentType:'text/javascript'}):x.abort()});
 await q.goto(`http://localhost:${port}/index.html#phone=ABCDE`);await q.waitForTimeout(2500);console.log('phone page: errors',JSON.stringify(err),'loads models:',req.some(u=>/duelists/.test(u)),'phone UI:',await q.evaluate(()=>getComputedStyle(document.getElementById('phone')).display));
};
