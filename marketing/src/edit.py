import sys,os,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy.ndimage import gaussian_filter,zoom as nz
import globe as GB
W,H=1080,1920; J,NJ=int(sys.argv[1]),int(sys.argv[2]); only=[int(x) for x in os.environ.get('ONLY','').split(',') if x]; os.makedirs('o',exist_ok=True)
ez=lambda x:(lambda u:u*u*(3-2*u))(min(1.,max(0.,x))); out3=lambda x:1-(1-min(1.,max(0.,x)))**3; in3=lambda x:min(1.,max(0.,x))**3
def load(p,w=W,h=H): return Image.open(p).convert('RGB').resize((w,h),Image.LANCZOS)
arr=lambda im:np.asarray(im,np.float32)/255; img=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
def push(im,s=1.,dx=0,dy=0,rot=0):      # zoom about the middle
    if s==1 and not dx and not dy and not rot: return im
    w,h=im.size; k=1/s; return im.rotate(rot,Image.BICUBIC) .transform((w,h),Image.AFFINE,(k,0,w/2*(1-k)-dx*k,0,k,h/2*(1-k)-dy*k),Image.BICUBIC) if rot else im.transform((w,h),Image.AFFINE,(k,0,w/2*(1-k)-dx*k,0,k,h/2*(1-k)-dy*k),Image.BICUBIC)
def bloom(a,th=.72,amt=.55):
    s=a[::6,::6]; m=np.clip((s.max(-1,keepdims=True)-th)/(1-th),0,1); s=s*m; b=sum(gaussian_filter(s,(q,q,0))*v for q,v in ((2,.9),(7,.8),(20,.7))); b=np.asarray(Image.fromarray((np.clip(b/2,0,1)*255).astype(np.uint8)).resize((a.shape[1],a.shape[0]),Image.BICUBIC),np.float32)/255*2; return 1-(1-np.clip(a,0,1))*(1-np.clip(b*amt,0,1))
def smear(a,n,ax=1):                     # whip-pan blur
    if n<2: return a
    c=np.cumsum(np.concatenate([np.repeat(a.take([0],ax),n//2,ax),a,np.repeat(a.take([-1],ax),n-n//2,ax)],ax),ax); L=a.shape[ax]; return (c.take(range(n,n+L),ax)-c.take(range(0,L),ax))/n
def zoomblur(im,s,n=7): return img(sum(arr(push(im,1+(s-1)*k/(n-1))) for k in range(n))/n)
def grade(a,warm=0):
    a=np.clip(a,0,1); a=a*a*(3-2*a)*.45+a*.55; return a*np.array([1+.03*warm,1,1-.02*warm])
FT={}
def font(n,s): return FT.setdefault((n,s),ImageFont.truetype(f'{n}.ttf',s))
def text(a,t,y,age,left,size=128,face='jost-500',track=0,col=(243,241,236)):
    """one caption: snaps in on the beat, leaves quickly"""
    if age<0 or left<=0: return a
    p=out3(age/5); al=min(1,(age+1)/3)*min(1,left/3); s=1.16-.16*p; f=font(face,size); d=ImageDraw.Draw(Image.new('L',(1,1))); lines=t.split('\n'); lh=int(size*1.04)
    lay=Image.new('L',(W,H)); d=ImageDraw.Draw(lay)
    for i,l in enumerate(lines): d.text((W/2,y+(i-(len(lines)-1)/2)*lh),l,font=f,fill=255,anchor='mm')
    if s!=1: lay=lay.transform((W,H),Image.AFFINE,(1/s,0,W/2*(1-1/s),0,1/s,y*(1-1/s)),Image.BICUBIC)
    y0,y1=max(0,int(y-lh*len(lines)*.9-60)),min(H,int(y+lh*len(lines)*.9+60)); m=np.asarray(lay.crop((0,y0,W,y1)),np.float32)/255; sh=gaussian_filter(m[::4,::4],9); sh=np.asarray(Image.fromarray((np.clip(sh*1.5,0,1)*255).astype(np.uint8)).resize((W,y1-y0),Image.BICUBIC),np.float32)/255
    b=a[y0:y1]*(1-.62*sh[...,None]*al); a[y0:y1]=b*(1-m[...,None]*al)+np.array(col)/255*m[...,None]*al; return a
def ring(a,cx,cy,r,w,col,v):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); d=np.hypot(xx-cx,yy-cy); return a+(np.exp(-((d-r)/w)**2)*v)[...,None]*np.array(col)
def iris(inner,outer,cx,cy,r,soft=6):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); m=np.clip((r-np.hypot(xx-cx,yy-cy))/soft+.5,0,1)[...,None]; return inner*m+outer*(1-m)
NYC,TYO=(-74.,40.7),(139.7,35.7)
def globe(f):
    # f 288..396: pull back from one city, follow the link, fall towards the other
    u=ez((f-301)/63); lonp=-74-146.3*u; v=(f-288); R=np.exp(np.interp(v,[0,22,46,78,108],[np.log(7),np.log(.55),np.log(.262),np.log(.275),np.log(9)])); sm=np.mean([np.exp(np.interp(v+q,[0,22,46,78,108],[np.log(7),np.log(.55),np.log(.262),np.log(.275),np.log(9)])) for q in (-5,-3,-1,1,3,5)]); lat=np.interp(ez((f-304)/58),[0,.5,1],[40.7,40,35.7])
    g=GB.frame(W//2,H//2,lonp,lat,sm,NYC,TYO,ez((f-306)/56),.5,.16*np.sin(np.pi*u),t=f/24,pulse=f/24); return arr(img(GB.tone(g)).resize((W,H),Image.BICUBIC))
room=lambda f:load(f'footage/r/{f:04d}.jpg')
def beatzoom(f,amt=.05): b=(f%12)/12; return 1+amt*(1-b)**3
def compose(f):
    if f<48:
        im=load(f'footage/g_hook/{min(f+2,49):04d}.jpg'); a=arr(push(im,1.02+.10*f/48)); a=bloom(a); a*=min(1,.25+f/9)
        a=text(a,'YOUR PHONE',300,f-0,23-f); a=text(a,'IS THE SABER',300,f-24,48-f); return grade(a)
    if f<132:
        k=f-48; im=room(f); a=arr(push(im,1.0+.02*k/84)); a=bloom(a,.78,.5)
        if 78<=f<90:                                                      # the scan
            q=(f-78)/12; yy=np.arange(H)[:,None]; a+=(np.exp(-((yy-(H*(.42+.18*(.5-.5*np.cos(q*4*np.pi)))))/5)**2)*.55)[...,None]*np.array([.4,.8,1.])*np.ones((1,W,1))
        if 84<=f<92: a+=.35*(1-(f-84)/8)*np.array([.3,.7,1.])
        if 96<=f<104: a+=.6*(1-(f-96)/8)**2*np.array([.5,.75,1.])
        a=text(a,'SCAN.',330,f-60,95-f,150); a=text(a,'NO APP.\nNO CONTROLLER.',330,f-97,131-f,100); return grade(a,1)
    if f<192:
        im=room(f); s=1.03+.05*max(0,1-abs(f-142)/7)+.05*max(0,1-abs(f-159)/7)+.07*max(0,1-abs(f-179)/6); a=bloom(arr(push(im,s)),.78,.55)
        if f<136: a=smear(a,int(200*(1-(f-132)/4)))
        if f>184: a=a*(1-.85*((f-184)/8)**2)
        a=text(a,'SWING.',330,f-141,187-f,170); return grade(a,1)
    if f<283:
        im=load(f'footage/g_duel/{f-192:04d}.jpg'); s=beatzoom(f,.07)+.02; g=np.random.default_rng(f); sh=6 if (f%12)<3 else 0; a=bloom(arr(push(im,s,g.uniform(-sh,sh),g.uniform(-sh,sh))),.75,.6)
        for c in (192,216,239,261):
            if c<=f<c+3: a=a+(.55-.18*(f-c))*np.array([.75,.87,1.])
        if f>=278: a=smear(a,int(60*(f-277)),0)
        for w,t0,t1 in (('BLOCK.',204,216),('PARRY.',228,239),('STRIKE.',252,264)): a=text(a,w,360,f-t0,t1-f,170)
        return grade(a)
    if f<384:
        g=globe(max(f,288))
        if f<304:                                                         # the living room falls away into one light on the map
            u=(f-283)/21; s=1.0*(1-ez(u))**1.6+.004; src=room(150+min(41,f-283)); r=H*.62*s; ins=push(src,max(.012,min(1.,r/530))); b=iris(arr(ins),g*min(1,.2+u),W/2,H/2,r,3+8*s); b=ring(b,W/2,H/2,r,5+10*s,(.35,.7,1.),.9); a=b
        else: a=g
        if f>=372: a=img(a); a=arr(zoomblur(a,1+.10*(f-371)/12)); a=roomB(a,f)
        a=text(a,'FIGHT ANYONE.',400,f-312,346-f,118); a=text(a,'ANYWHERE.',400,f-348,380-f,150); return grade(a)
    if f<444:
        if f<390: a=roomB(globe(f),f)
        else: a=arr(push(room(f),1.02+.04*max(0,1-abs(f-401)/8)))
        return grade(bloom(a,.8,.5),.6)
    if f<480:
        # both players at once: a slanted split that slams together
        k=f-444; u=out3(k/7); q=in3((f-470)/9); off=(1-u)*W; A=arr(push(room(136+k),1.12,-50-off)); Bb=arr(push(room(396+k),1.12,50+off)); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); ln=yy-(H/2+(W/2-xx)*.30);
        m=np.clip(ln/3+.5,0,1)[...,None]; sA=np.roll(A,-int(H*.10),0); a=sA*(1-m)+np.roll(Bb,int(H*.16),0)*m; a=bloom(a,.8,.5); a+=(np.exp(-(ln/(5+26*q))**2)*1.6+np.exp(-np.abs(ln)/(40+300*q))*(.35+1.2*q))[...,None]*np.array([1.,.86,.7]); 
        if f>=476: a+=(f-475)*.13
        return grade(a,.5)
    if f<556:
        a=bloom(arr(push(room(f),beatzoom(f,.035)+.01)),.78,.5)
        if f<484: a+=(.45-.11*(f-480))
        a=text(a,'SAME COUCH.',330,f-492,526-f,132); a=text(a,'SPLIT SCREEN.',330,f-528,555-f,122); return grade(a,1)
    if f<624:
        k=min(59,(f-556)*60//68); im=load(f'footage/g_duel/{91+k:04d}.jpg'); u=(f-556)/68; a=bloom(arr(push(im,1.02+.20*u*u)),.72,.6)
        if f<560: a+=.6*(1-(f-556)/4)
        if f>=608: q=(f-608)/16; a=a*(1-q)+q*np.array([1.,1.02,1.08])*1.1
        return grade(a)
    # title
    k=f-624; bg=arr(push(load('hero_v.jpg'),1.10-.06*out3(k/60)+.0004*k,0,-10)); a=bg*(.64+.06*np.sin(k*.9)*np.exp(-k/20)); a+=max(0,1-k/12)**2*np.array([.95,1.,1.1])
    yy=np.linspace(0,1,H)[:,None,None]; a*=1-.72*np.clip((yy-.42)/.4,0,1)
    a=text(a,'Saber Duel',560,k-2,999,214,'italiana'); a=text(a,'Your phone is the saber.',735,k-14,999,58,'jost-400')
    if k>=24:
        p=out3((k-24)/8); q=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)); d=ImageDraw.Draw(q,'RGBA'); y=int(1330+60*(1-p)); d.rounded_rectangle((150,y-66,930,y+66),66,fill=(243,241,236,int(255*p))); d.text((540,y-2),'Play free in your browser',font=font('jost-500',56),fill=(11,13,18,int(255*p)),anchor='mm'); a=arr(q)
    a=text(a,'ed-slopper.github.io/saber/new',1465,k-34,999,46,'jost-400'); 
    if k>96: a*=1-(k-96)/9*.9
    return a
def roomB(a,f):
    u=(f-374)/15
    if u<=0: return a
    s=ez(u); im=arr(push(room(max(384,f)),max(.02,min(1.02,H*.62*s/530)))); b=iris(im,a,W/2,H/2,H*.62*s,4+10*s); return ring(b,W/2,H/2,H*.62*s,6+12*s,(1.,.35,.25),.9*(1-s*.6)) if s<1 else im
GR=np.random.default_rng(5).normal(size=(8,H//2,W//2)).astype(np.float32)
def finish(a,f):
    yy,xx=np.mgrid[-1:1:H*1j,-1:1:W*1j].astype(np.float32); a=a*(1-.22*np.clip(xx*xx*.6+yy*yy*.8-.35,0,1))[...,None]; g=np.kron(GR[f%8],np.ones((2,2),np.float32)); return a+g[...,None]*.013
fr=only or [f for f in range(720) if f%NJ==J and not os.path.exists(f'o/{f:04d}.jpg')]
for f in fr:
    o=f'o/{f:04d}.jpg'
    try: img(finish(compose(f),f)).save(o,quality=94)
    except FileNotFoundError as e: print('missing',f,str(e)[-22:])
