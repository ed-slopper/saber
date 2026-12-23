import room as RM,sys,os,time
from room import *
job,n=int(sys.argv[1]),int(sys.argv[2]); W,H,SPP=[int(x) for x in os.environ.get('RES','432,768,8').split(',')]; only=os.environ.get('ONLY')
HERE=os.getcwd(); os.makedirs('r',exist_ok=True); ez=lambda x:(lambda u:u*u*(3-2*u))(min(1,max(0,x))); mix=lambda a,b,t:tuple(p+(q-p)*t for p,q in zip(a,b))
def tvimg(tex,p):
    p=os.path.abspath(p); old=tex.image; tex.image=bpy.data.images.load(p); 
    if old and old.filepath!=p: bpy.data.images.remove(old)
def person_t(k): return scan(2+k/24) if k<29 else swing((k-29)/24)      # same clock as the picture on the TV
SH={'A':list(range(48,192)),'B':list(range(384,444)),'C':list(range(480,556))}
for kind in (os.environ.get('KIND') or 'ABC'):
    RM.reset(W,H,SPP); tex=RM.build_room(kind); fr=[f for i,f in enumerate(SH[kind]) if i%n==job]
    if only: fr=[f for f in map(int,only.split(',')) if f in SH[kind]]
    if kind=='A': a=Person('a',(-.30,0,0))
    if kind=='B': a=Person('b',(-.26,0,0),scale=.95,red=1)
    if kind=='C': a=Person('a',(-.47,0,.05)); b=Person('c',(.47,0,-.05),red=1)
    for f in fr:
        out=f'{HERE}/r/{f:04d}.png'
        if os.path.exists(out) and not only: continue
        t0=time.time()
        if kind=='A':
            k=f-96
            if k<0: tvimg(tex,'tv/qr.png'); h,d=scan((f-48)/24)
            else: tvimg(tex,f'g_tv1/{k:04d}.jpg'); h,d=person_t(k)
            a.pose(h,d,ez((k-1)/9),look=(-.12,-.05))
            for o in RM.SOFA: o.hide_render=f>=132
            if f<132: u=ez((f-48)/84); camera(mix((.95,-2.35,1.62),(.52,-1.75,1.55),u),mix((-.02,2,1.10),(-.03,2,1.20),u),20,3.2,5.6)
            else: u=(f-132)/60; camera(mix((-1.25,-1.95,.72),(-.55,-2.45,.95),u),mix((.02,1.4,1.30),(-.10,1.6,1.22),u),19,3.0,5.6,.05-.05*u)
        elif kind=='B':
            k=36+f-384; tvimg(tex,f'g_tv2/{min(k,107):04d}.jpg'); a.pose(*person_t(k),1,look=(-.1,-.05)); u=(f-384)/60; camera(mix((.75,-2.1,1.25),(.45,-2.55,1.45),u),mix((-.12,1.6,1.22),(-.06,1.8,1.18),u),19,3.0,5.6)
        else:
            k=f-480; tvimg(tex,f'g_split/{k:04d}.jpg'); a.pose(*swing(k/24),1,look=(-.05,-.04)); j=k*10+252; b.pose(*swing((j if j<=600 else j-600)/240),1,look=(.05,-.04)); u=k/76; camera(mix((.35,-3.15,1.75),(-.20,-2.75,1.62),u),(0,2,1.10),20,3.4,5.6)
        RM.sc.render.filepath=out; bpy.ops.render.render(write_still=True); print('TIME',kind,f,round(time.time()-t0,1),flush=True)
