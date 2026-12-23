# night Earth: Natural Earth land and cities (public domain), city lights sized by population
import json,sys,numpy as np,os
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import map_coordinates,gaussian_filter
TW,TH=4096,2048
def tex():
    if os.path.exists('earth.npz'): z=np.load('earth.npz'); return z['land'],z['lit']
    im=Image.new('L',(TW,TH)); d=ImageDraw.Draw(im); xy=lambda r:[((x+180)/360*TW,(90-y)/180*TH) for x,y in r]
    for f in json.load(open('geo/50m_land.json'))['features']:
        g=f['geometry']; 
        for P in (g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]):
            d.polygon(xy(P[0]),fill=255)
            for h in P[1:]: d.polygon(xy(h),fill=0)
    land=np.asarray(im,np.float32)/255; lit=np.zeros((TH,TW),np.float32); rng=np.random.default_rng(1)
    for f in json.load(open('geo/10m_populated_places_simple.json'))['features']:
        p=f['properties']; x,y=f['geometry']['coordinates']; n=max(p.get('pop_max') or 0,2e4); k=int(4+(n/2.2e4)**.62); r=.10+.42*(n/1e7)**.5
        a=rng.normal(size=(k,2))*np.abs(rng.normal(size=(k,1)))**.6*r*1.5; X=((x+a[:,0]/max(.3,np.cos(np.radians(y)))+180)/360*TW).astype(int)%TW; Y=np.clip((90-y-a[:,1])/180*TH,0,TH-1).astype(int); np.add.at(lit,(Y,X),rng.uniform(.25,1,k)*(.5+.5*min(1,n/3e6)))
    lit*=np.clip(gaussian_filter(land,1)*1.6,0,1); lit=np.clip(lit,0,2.2)*.9+gaussian_filter(lit,1.6)*1.1+gaussian_filter(lit,6)*.9
    np.savez('earth.npz',land=gaussian_filter(land,.7),lit=lit); return land,lit
LAND,LIT=tex()
def ll(lon,lat): a,b=np.radians(lon),np.radians(lat); return np.array([np.cos(b)*np.sin(a),np.sin(b),np.cos(b)*np.cos(a)])
def basis(lon,lat,roll=0): z=ll(lon,lat); x=np.cross([0,1,0],z); x/=np.linalg.norm(x); y=np.cross(z,x); c,s=np.cos(roll),np.sin(roll); return np.stack([c*x+s*y,-s*x+c*y,z])
def noise(P,f,seed):
    rng=np.random.default_rng(seed); v=0
    for k in range(5): w=rng.normal(size=(3,3))*f*1.7**k; ph=rng.uniform(0,6.28,3); v=v+(np.sin(P@w[0]+ph[0]+1.3*np.sin(P@w[1]+ph[1]))*np.sin(P@w[2]+ph[2]))/1.6**k
    return v
STAR=None
def frame(W,H,lon,lat,R,A,Bp,prog,cy=.5,roll=0,t=0.,pulse=0):
    """R: globe radius in screen heights. A,Bp: (lon,lat) ends of the arc, prog 0..1"""
    global STAR
    M=basis(lon,lat,roll); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); X=(xx-W/2)/(R*H); Y=(H*cy-yy)/(R*H); r2=X*X+Y*Y; r=np.sqrt(r2); hit=r2<1; Z=np.sqrt(np.clip(1-r2,0,1)); P=np.stack([X,Y,Z],-1)@M
    img=np.zeros((H,W,3),np.float32)
    if STAR is None: g=np.random.default_rng(2); s=np.zeros((H*2,W*2),np.float32); s[g.integers(0,H*2,900),g.integers(0,W*2,900)]=g.random(900)**4*1.6; STAR=gaussian_filter(s,.6)*2.4
    ox=int(lon*1.2)%W; img+=STAR[H//2:H//2+H,ox:ox+W,None]*np.array([.8,.9,1.])*(~hit)[...,None]
    u=(np.degrees(np.arctan2(P[...,0],P[...,2]))+180)/360*TW-.5; v=(90-np.degrees(np.arcsin(np.clip(P[...,1],-1,1))))/180*TH-.5; q=np.stack([v.ravel(),u.ravel()]); mc=lambda T:map_coordinates(T,q,order=1,mode='wrap').reshape(H,W)
    land,lit=mc(LAND),mc(LIT); L=M.T@np.array([-.75,.45,-.25]); L/=np.linalg.norm(L); day=np.clip(P@L*1.3+.10,0,1); rim=(1-Z)**2.6
    sea=np.array([.0022,.0075,.026]); ld=np.array([.0085,.014,.027]); tx=1+.10*np.clip(noise(P,9,3),-1,1); base=sea+(ld*tx[...,None]-sea)*land[...,None]; base=base*(1+day[...,None]*np.array([3.,4.6,7.]))
    cl=np.clip(noise(P+np.array([t*.01,0,0]),3.2,7)*.8-.12,0,1)**1.4; col=base*(1-cl[...,None]*.5)+cl[...,None]*np.array([.012,.018,.034])*(.5+day[...,None]*5); col=col+lit[...,None]*np.array([1.,.56,.20])*(1-.65*cl[...,None])*(1-.4*day[...,None])*1.9
    spec=np.clip(P@(L+M[2])/np.linalg.norm(L+M[2]),0,1)**60*(1-land); col+=spec[...,None]*np.array([.15,.3,.6]); col+=rim[...,None]*np.array([.05,.22,.75])*(.5+day[...,None]*1.5)
    img=np.where(hit[...,None],col,img); d=np.clip((r-1)*R*9,0,None); sd=np.clip(-X*.7+Y*.45+.45,.12,1.2)/np.maximum(r,1); img+=((np.exp(-d*9)+.16*np.exp(-d*2.2))*(~hit)*sd)[...,None]*np.array([.12,.42,1.])*1.25
    # the link between the two players
    if prog>0:
        a,b=ll(*A),ll(*Bp); w=np.arccos(a@b); N=420; s=np.linspace(0,1,N); pt=(np.sin((1-s)*w)[:,None]*a+np.sin(s*w)[:,None]*b)/np.sin(w)*(1+.26*np.sin(np.pi*s))[:,None]; S=pt@M.T; vis=(S[:,2]>0)|(np.hypot(S[:,0],S[:,1])>1); im=Image.new('F',(W,H)); dr=ImageDraw.Draw(im); lay=np.zeros((H,W),np.float32); m=int(prog*(N-1)); sx=S[:,0]*R*H+W/2; sy=H*cy-S[:,1]*R*H
        for i in range(m):
            if vis[i] and vis[i+1]: dr.line([(sx[i],sy[i]),(sx[i+1],sy[i+1])],fill=float(.55+.45*(i/max(1,m))**2),width=max(2,int(H*.0035)))
        lay=np.asarray(im); g=gaussian_filter(lay,1.0)*1.6+gaussian_filter(lay,H*.006)*2.2+gaussian_filter(lay,H*.02)*1.8; ax,ay=sx[-1]-sx[0],sy[-1]-sy[0]; mix=np.clip(((xx-sx[0])*ax+(yy-sy[0])*ay)/(ax*ax+ay*ay+1),0,1)[...,None]; img+=g[...,None]*((1-mix)*np.array([.22,.55,1.])+mix*np.array([1.,.20,.12]))
        if m>2 and vis[m]: img+=(np.exp(-((xx-sx[m])**2+(yy-sy[m])**2)/(2*(H*.006)**2))*3)[...,None]
    for (p,c,on) in ((A,(.25,.6,1.),1),(Bp,(1.,.25,.15),prog>=.99)):
        S=ll(*p)@M.T
        if on and S[2]>0:
            x0,y0=S[0]*R*H+W/2,H*cy-S[1]*R*H; dd=np.hypot(xx-x0,yy-y0)/H; ph=(pulse*1.5)%1; img+=(np.exp(-(dd/.005)**2)*4+np.exp(-dd/.018)*.9+np.exp(-((dd-.012-.05*ph)/.0016)**2)*(1-ph)*1.6)[...,None]*np.array(c)
    return img
def tone(x): x=np.clip(x,0,None); return np.clip(1-np.exp(-x*1.35),0,1)**(1/2.2)
if __name__=='__main__':
    import time; t=time.time(); A,Bp=(-74.,40.7),(139.7,35.7); I=[]
    for lon,lat,R,pr,cy in ((-74,40.7,2.6,0,.5),(-100,40,.62,.15,.5),(-160,50,.26,.55,.5),(170,46,.27,.9,.5)): I.append(Image.fromarray((tone(frame(360,640,lon,lat,R,A,Bp,pr,cy))*255).astype(np.uint8)))
    print(time.time()-t); w=Image.new('RGB',(1440,640)); [w.paste(i,(360*k,0)) for k,i in enumerate(I)]; w.save('t.png')
