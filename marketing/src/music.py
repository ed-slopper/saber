# original soundtrack, all synthesised: 120 bpm, drop at 8 s
import numpy as np,json,wave
from scipy.signal import butter,sosfilt,fftconvolve
R=44100; D=30.0; N=int(R*D); g=np.random.default_rng(3); L=np.zeros(N+R*3); Rr=np.zeros(N+R*3); wet=np.zeros((2,N+R*3)); duck=np.ones(N+R*3)
F=lambda f:f/24
def put(t,x,v=1.,pan=0.,rv=0.):
    i=int(t*R); m=min(len(x),len(L)-i); 
    if m<=0 or i<0: return
    x=x[:m]*v; L[i:i+m]+=x*min(1,1-pan); Rr[i:i+m]+=x*min(1,1+pan)
    if rv: wet[0,i:i+m]+=x*rv*(1-pan*.5); wet[1,i:i+m]+=x*rv*(1+pan*.5)
T=lambda d:np.arange(int(d*R))/R
def flt(x,kind,f,o=2): return sosfilt(butter(o,np.array(f)/(R/2),kind,output='sos'),x)
def kick(): t=T(.42); return np.sin(2*np.pi*(46*t+ (150/28)*(1-np.exp(-28*t))))*np.exp(-t*7)*1.0+flt(g.normal(size=len(t)),'high',3000)*np.exp(-t*220)*.35
def snare(): t=T(.32); n=g.normal(size=len(t)); return flt(n,'band',[900,9000])*np.exp(-t*15)*.55+np.sin(2*np.pi*190*t)*np.exp(-t*22)*.6
def hat(o=0): t=T(.22 if o else .06); return flt(g.normal(size=len(t)),'high',7500)*np.exp(-t*(16 if o else 70))*.28
def saw(f,d,det=(-.10,-.04,0,.05,.11)):
    t=T(d); x=0
    for k,c in enumerate(det): p=(f*2**(c/12)*t+g.random())%1; x=x+(2*p-1)
    return x/len(det)
def env(x,a,r): n=len(x); e=np.ones(n); A=int(a*R); B=int(r*R); e[:A]=np.linspace(0,1,A); e[-B:]*=np.linspace(1,0,B)**1.5; return x*e
note=lambda m:440*2**((m-69)/12)
def boom(d=2.2): t=T(d); return np.tanh((np.sin(2*np.pi*(34*t+ (90/9)*(1-np.exp(-9*t))))*np.exp(-t*2.0)*1.5+flt(g.normal(size=len(t)),'low',400)*np.exp(-t*4)*.9))
for _ in (0,):
    def riser(d):
        t=T(d); u=t/d; n=g.normal(size=len(t)); a=flt(n,'low',900); b=flt(n,'band',[900,4000]); c=flt(n,'high',4000); return (a*(1-u)*.5+b*u*(.7)+c*u**2*.6)*u**1.6*.6+np.sin(2*np.pi*np.cumsum(180*2**(u*2.2))/R)*u**2*.16
def whoosh(d=.34,f=900): t=T(d); u=t/d; n=g.normal(size=len(t)); return (flt(n,'band',[f*.5,f*1.6])*np.sin(np.pi*u)**2*1.0+np.sin(2*np.pi*np.cumsum(95+70*np.sin(np.pi*u))/R)*np.sin(np.pi*u)*.35)
def clash(): t=T(.6); n=g.normal(size=len(t)); return flt(n,'high',1800)*np.exp(-t*10)*(.6+.4*np.sign(np.sin(2*np.pi*61*t)))*.7+np.sin(2*np.pi*(420*t-240*t*t))*np.exp(-t*12)*.4
def ignite(): t=T(1.1); u=np.minimum(1,t/.35); return flt(g.normal(size=len(t)),'band',[300,3000])*np.exp(-t*5)*.7+(np.sin(2*np.pi*np.cumsum(50+48*u)/R)+.6*np.sin(4*np.pi*np.cumsum(50+48*u)/R)+.4*np.sin(6.02*np.pi*np.cumsum(50+48*u)/R))*u*np.exp(-np.clip(t-.4,0,9)*2.2)*.5
def ding(ms): return sum(np.concatenate([np.zeros(int(k*.08*R)),np.sin(2*np.pi*note(m)*T(.7))*np.exp(-T(.7)*7)*.35])[:int(.7*R)] for k,m in enumerate(ms))
def drone(t0,t1,m,v): x=env(flt(saw(note(m),t1-t0)+.7*saw(note(m+7),t1-t0),'low',420),.4,.5); put(t0,x,v,rv=.3)
bar=2.0; CH=[(38,(62,65,69)),(34,(58,62,65)),(41,(60,65,69)),(36,(60,64,67))]
def bass(m,d,v): x=saw(note(m),d,(-.06,0,.06)); x=np.tanh(flt(x,'low',520)*2.4)+.8*np.sin(2*np.pi*note(m)*T(d)); return env(x,.004,.05)*v
def stab(ch,d,cut): return env(flt(sum(saw(note(m+12),d) for m in ch),'low',cut),.005,min(.18,d*.7))
def drums(b0,b1,full=1):
    for b in range(int(b0*8),int(b1*8)):               # eighths of a bar
        t=b*.25; q=b%8
        if q in (0,3,6) if full else q in (0,4): put(t,kick(),.95); i=int(t*R); m=int(.22*R); duck[i:i+m]=np.minimum(duck[i:i+m],np.linspace(.25,1,m))
        if q in (2,6) and full: put(t,snare(),.62,rv=.18)
        put(t,hat(),.55,.25); put(t+.125,hat(),.3,-.25)
        if q==7: put(t,hat(1),.6,.1)
mus=np.zeros((2,N+R*3))
def mput(t,x,v): i=int(t*R); m=min(len(x),mus.shape[1]-i); mus[0,i:i+m]+=x[:m]*v; mus[1,i:i+m]+=np.roll(x,260)[:m]*v
def groove(b0,b1,hi=1.):
    for b in range(b0,b1):
        root,ch=CH[(b-b0)%4]
        for q,l in ((0,.25),(1.5,.25),(3,.25),(4,.25),(5.5,.25),(6,.25),(7,.25)): mput(b*bar+q*.25,bass(root if q!=7 else root+12,l*.95,1),.34)
        for q in (0,3,6): mput(b*bar+q*.25,stab(ch,.42,2600*hi),.20)
        arp=(0,1,2,1,2,1,0,2,0,1,2,1,2,0,1,2)
        for s,a in enumerate(arp): x=env(flt(saw(note(ch[a]+24),.12,(0,.07)),'low',3800*hi),.002,.09); mput(b*bar+s*.125,x,.075)
# 0-2 hook
drone(0,8,38,.20); put(F(9),ignite(),.9,rv=.4); put(0,boom(),.55,rv=.3); put(F(30),whoosh(.4),.8,-.3,.3); put(F(41),whoosh(.35,1200),.7,.4,.3); put(2.0,boom(),.75,rv=.35)
# 2-8 living room, building up
for b in range(8,32): put(b*.25,hat(),.22+.012*(b-8),.3 if b%2 else -.3)
for b in (8,12,16,20,24,26,28,29,30,31): put(b*.25,kick(),.5)
for k,b in enumerate(np.arange(4,16)): mput(b*.5,bass(38 if b<12 else 34,.22,1),.16+.012*k)
put(F(84),ding((81,88)),.9,rv=.4); put(F(96),ignite(),.8,rv=.3); put(F(96),boom(1.4),.6)
for f,p in ((139,-.4),(156,.4),(176,0)): put(F(f),whoosh(.38),.9,p,.25)
put(5.0,riser(2.92),.8,rv=.2)
# drop
put(8,boom(),1.,rv=.35); drums(4,6); groove(4,6)
lg=json.load(open('log_duel.json')); last=-1
for t,k,n,f in lg:
    t=t-29/24+8
    if k=='sp' and f==-1 and 8<=t<11.78 and t-last>.16: last=t; put(t,clash(),.55,g.uniform(-.4,.4),.3)
for f in (216,239,261): put(F(f)-.12,whoosh(.3,1400),.5,0,.2)
# globe: drums fall away, wide chords, then build to the other player
put(F(283),whoosh(1.0,500),1.2,0,.5); put(12,boom(),.8,rv=.6)
for k,(root,ch) in enumerate(CH[:2]): x=env(flt(sum(saw(note(m+j),2.1) for m in ch for j in (0,12)),'low',1700),.25,.5); put(12+2*k,x,.20,rv=.6); mput(12+2*k,bass(root,1.9,1),.20)
for s in range(32): put(12+s*.125,ding((86+(0,3,7,12)[s%4],)),.12+.004*s,.5*(-1)**s,.5)
put(F(300),np.sin(2*np.pi*np.cumsum(400*2**(T(2.6)/2.6*1.6))/R)*np.sin(np.pi*T(2.6)/2.6)*.12,1,0,.5); put(F(368),ding((74,81,86)),1.,0,.5); put(14,riser(1.95),.75,rv=.2)
put(16,boom(),1.,rv=.35); drums(8,11.55); groove(8,11,1.2); groove(11,12,1.2)
for f,p in ((391,-.4),(408,.4),(428,0),(450,-.4),(462,.4),(488,-.3),(497,.3),(513,.3),(536,0)): put(F(f),whoosh(.34),.6,p,.2)
put(F(472),clash(),.8,rv=.4); put(20,boom(1.5),.8,rv=.3)
# slow motion, final blow, title
i0,i1=int(F(556)*R),int(26*R); mus[:,i0:]*=0; put(F(556),boom(2.6),1.,rv=.8); t=T(2.8); put(F(556),np.sin(2*np.pi*np.cumsum(70*2**(-t/2.8))/R)*np.exp(-t*.5)*.5,1,rv=.3); put(F(556),riser(F(624)-F(556)),.9,rv=.3); put(F(584),whoosh(.9,420),1.1,0,.7); put(F(600),clash(),.9,0,.8)
put(26,boom(3),1.25,rv=.7); put(26,kick(),1)
for m in (38,45,50,57,62,65,69,74): put(26,env(flt(saw(note(m),3.9),'low',1500),.01,2.8),.085,.3*(-1)**m,.6)
put(26.05,ignite(),.6,rv=.5)
for k,m in enumerate((74,77,81,86)): put(27+k*.25,ding((m,)),.5,.3*(-1)**k,.6)
# mix
L[:]+=mus[0]*duck; Rr[:]+=mus[1]*duck
ir=g.normal(size=(2,int(1.9*R)))*np.exp(-T(1.9)*3.4)*.035; ir[:, :300]=0
for c,ch in enumerate((L,Rr)): ch+=fftconvolve(wet[c],flt(ir[c],'band',[180,6500]))[:len(ch)]
X=np.stack([L,Rr])[:,:N]; X=flt(X,'high',28); X/=np.percentile(np.abs(X),99.7); X=np.tanh(X*1.05)*.88; X[:,-int(.5*R):]*=np.linspace(1,0,int(.5*R))
w=wave.open('music.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((X.T*32767).astype('<i2').tobytes()); print('music',X.std(axis=1),[round(float(X[:,int(a*R):int((a+2)*R)].std()),2) for a in range(0,30,2)])
