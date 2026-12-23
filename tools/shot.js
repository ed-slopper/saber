// node shot.js outPrefix [setup js file] ; serves repo, maps CDN libs to local copies
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const V=process.env.LIBS||'',R=path.resolve(__dirname,'..');   // LIBS: folder with offline copies of the CDN libraries; without it they load from the web
(async()=>{
 const srv=http.createServer((q,s)=>{const f=path.join(R,decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/\/$/,'/index.html'));if(!fs.existsSync(f)){s.statusCode=404;return s.end()}s.setHeader('content-type',f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/octet-stream');s.end(fs.readFileSync(f))}).listen(0);
 const port=srv.address().port;
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const [w,h]=(process.env.SIZE||'1280x720').split('x').map(Number);
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});
 p.on('console',m=>{const t=m.text();if((m.type()==='error'||m.type()==='warning')&&!/GPU stall|ERR_FAILED|peerjs|PeerJS/.test(t))console.log(m.type(),t.slice(0,1500))});p.on('pageerror',e=>{console.log('PAGEERR',e.stack);process.exit(2)});
 await p.route('**/*',r=>{const u=r.request().url();if(u.includes('localhost'))return r.continue();
  const m=/three\.min\.js/.test(u)?V+'/three-0.149.0/package/build/three.min.js':/peerjs\.min/.test(u)?V+'/peerjs-1.5.4/package/dist/peerjs.min.js':/qrcode\.js/.test(u)?V+'/qrcode-generator-1.4.4/package/qrcode.js':null;
  if(!V)return r.continue();return m?r.fulfill({body:fs.readFileSync(m),contentType:'text/javascript'}):r.abort()});
 await p.goto(`http://localhost:${port}/index.html${process.env.Q||''}`);
 const out=process.argv[2];p.setDefaultTimeout(25000);
 await require(path.resolve(process.argv[3]))(p,out,b,port);
 await b.close();srv.close();process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
