"""Sculpts the two duelists (original designs) and writes ../duelists.js.
  pip install bpy scikit-image scipy ;  python sculpt.py part <name>  (x6, can run in parallel) ;  python sculpt.py pack
Each figure is a signed-distance sculpt, meshed with marching cubes, then reduced in Blender (bpy).
Rest pose: faces -z, right hand = +x, y up, metres, same bone lengths as the game."""
import sys, os, json, base64
import numpy as np
TMP = os.environ.get('SCULPT_TMP', '/tmp/sculpt'); os.makedirs(TMP, exist_ok=True)
A = np.array
D = A([0.5, -0.866, 0.0]); M = A([-1., 1., 1.])
J = {0:A([0,1.56,-.04]),1:A([0,1.36,-.02]),2:A([0,1.11,-.01]),3:A([0,.86,0.]),4:A([.18,1.33,0]),10:A([.1,.83,0]),11:A([.11,.38,0]),12:A([.12,-.07,0])}
J[5] = J[4] + D*.30; J[6] = J[5] + D*.28
for a, b in ((4,7),(5,8),(6,9),(10,13),(11,14),(12,15)): J[b] = J[a]*M
STICKS = [(3,2),(2,1),(1,0),(1,4),(4,5),(5,6),(1,7),(7,8),(8,9),(3,10),(10,11),(11,12),(3,13),(13,14),(14,15)]
HAND_R, HAND_L, FOOT_R, FOOT_L, HEAD = 15, 16, 17, 18, 19
# material: r,g,b (linear), rough, metal, detail (0 smooth, 1 cloth, 2 leather, 3 worn metal, 4 quilted), glow
IRON=(.050,.052,.058,.36,.9,3,0); BRONZE=(.20,.115,.05,.38,.95,3,0); BLACKC=(.016,.016,.02,.86,0,1,0); OX=(.085,.012,.014,.8,0,1,0)
LEATH=(.03,.022,.018,.5,0,2,0); GLOW=(1,.22,.03,.5,0,0,1); MESHM=(.022,.022,.026,.5,.5,1,0)
COAT=(.05,.058,.075,.85,0,4,0); COATD=(.026,.03,.04,.88,0,1,0); SCARF=(.17,.075,.03,.92,0,1,0); TROUS=(.05,.041,.032,.88,0,1,0)
GLOVE=(.040,.024,.014,.6,0,2,0); TAN=(.13,.07,.035,.55,0,2,0); CERAM=(.075,.17,.145,.34,.15,3,0); STEEL=(.34,.35,.37,.3,1,3,0); LENS=(.05,.42,1.,.3,0,0,.75); DARKM=(.012,.014,.017,.42,.3,2,0); WRAP=(.13,.105,.075,.9,0,1,0)

class Sculpt:
    def __init__(s, lo, hi, h):
        s.lo = A(lo, float); s.h = h; s.n = np.ceil((A(hi)-s.lo)/h).astype(int)+1
        s.d = np.full(s.n, .2, np.float32); s.c = np.zeros(s.n, np.uint8); s.mats = []
    def put(s, lo, hi, fn, mat, k=.0, bone=-1, fp=0, op='u'):
        """fn(p)->distance over the box lo..hi. k = blend. bone = rigid binding. fp=1: hidden from the wearer's own eyes."""
        i0 = np.clip(((A(lo)-.03-s.lo)/s.h).astype(int), 0, s.n-1); i1 = np.clip(((A(hi)+.03-s.lo)/s.h).astype(int)+2, 1, s.n)
        if (i1 <= i0).any(): return
        g = np.meshgrid(*[np.arange(a, b)*s.h+l for a, b, l in zip(i0, i1, s.lo)], indexing='ij'); p = np.stack(g, -1).astype(np.float32)
        sl = tuple(slice(a, b) for a, b in zip(i0, i1)); d = fn(p).astype(np.float32); o = s.d[sl]
        if op == 'cut': s.d[sl] = np.maximum(o, -d); return
        s.mats.append((mat, bone, fp)); idx = len(s.mats)-1
        s.c[sl] = np.where(d < o, idx, s.c[sl])
        if k > 0: e = np.maximum(k-np.abs(d-o), 0)/k; s.d[sl] = np.minimum(d, o)-e*e*k*.25
        else: s.d[sl] = np.minimum(d, o)
def ln(v): return np.sqrt((v*v).sum(-1))
def seg(p, a, b):
    ab = b-a; t = np.clip(((p-a)@ab)/(ab@ab), 0, 1); return ln(p-a-t[..., None]*ab), t
def folds(p, amp, f=38, s=0.):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    w = np.sin(x*17+y*9+s)*.9+np.sin(z*21-y*13+s*2)*.8
    return amp*(np.abs(np.sin(y*f+x*f*.45+w*1.3+s))-.6+.5*np.sin(y*f*.43-z*f*.5+w*2+s*3))
def limb(s, a, b, r0, r1, mat, k=.02, fold=0, f=38, sd=0, squash=None, bulge=0, **kw):
    def fn(p):
        q, aa, bb = p, a, b
        d, t = seg(q, aa, bb); d = d-(r0+(r1-r0)*t+bulge*np.sin(np.pi*np.clip(t*1.25, 0, 1)))
        return d+(folds(p, fold, f, sd) if fold else 0)
    m = max(r0, r1)+bulge+fold*2; s.put(np.minimum(a, b)-m, np.maximum(a, b)+m, fn, mat, k, **kw)
def cone(s, a, b, r0, r1, mat, k=0., **kw):            # flat-ended tube: cuffs, bands, greaves
    u = (b-a)/np.linalg.norm(b-a); L = np.linalg.norm(b-a)
    def fn(p):
        q = p-a; h = q@u; return np.maximum.reduce([(ln(q-h[..., None]*u)-(r0+(r1-r0)*np.clip(h/L, 0, 1)))*.96, -h, h-L])
    m = max(r0, r1)+.01; s.put(np.minimum(a, b)-m, np.maximum(a, b)+m, fn, mat, k, **kw)
def ell(s, c, r, mat, k=.02, fold=0, f=38, sd=0, shell=0, clip=None, **kw):
    c, r = A(c, float), A(r, float)
    def fn(p):
        q = (p-c)/r; l = ln(q); d = l*(l-1)/np.maximum(ln(q/r), 1e-6)
        if fold: d = d+folds(p, fold, f, sd)
        if shell: d = np.abs(d)-shell
        if clip: d = np.maximum(d, clip(p))
        return d
    s.put(c-r-shell-fold*2, c+r+shell+fold*2, fn, mat, k, **kw)
def frame(y, x=A([1.,0,0])):
    y = A(y, float)/np.linalg.norm(y); x = x-y*(x@y); x = x/np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)])
def box(s, c, half, mat, rd=.006, k=.0, R=None, **kw):
    c, half = A(c, float), A(half, float); R = np.eye(3) if R is None else R
    def fn(p):
        q = np.abs((p-c)@R.T)-(half-rd); return ln(np.maximum(q, 0))+np.minimum(q.max(-1), 0)-rd
    e = np.linalg.norm(half); s.put(c-e, c+e, fn, mat, k, **kw)
def both(f):
    for sg in (1, -1): f(sg)
def mir(v, sg): return A(v, float)*A([sg, 1, 1])
def j(i, sg): return J[i]*A([sg, 1, 1])

def warlord_body():
    s = Sculpt((-.62,-.12,-.32),(.62,1.6,.32),.0058)
    ell(s,(0,1.17,0),(.175,.235,.128),BLACKC,0,.002); ell(s,(0,.93,0),(.15,.17,.115),BLACKC,.04,.002)
    limb(s,A([0,1.33,0]),A([0,1.47,-.02]),.066,.058,MESHM,.03)
    # lamellar cuirass: rows of overlapping iron plates, each row lapping over the one below, bronze along the hems
    def cuir(lo,hi,mat,dr):
        def fn(p):
            y=p[...,1]+.05*np.abs(p[...,0]); r=(y*14.5)%1; q=(p-A([0,1.15,-.002]))/A([.205,.30,.146]); q[...,1]*=.72; l=ln(q)
            a=np.arctan2(p[...,0],-p[...,2]+1e-6); row=np.floor(y*14.5); pl=np.abs(((a*3.4+row*.5)%1)-.5)
            d=(l-1)*.15-dr+.010*r-.0035*np.clip((.5-pl)*14,0,1); d=np.maximum(d,-(l-1)*.15-.012)
            return np.maximum.reduce([d,.965-p[...,1],p[...,1]-1.345+.25*np.abs(p[...,0]),lo-r,r-hi])
        s.put((-.26,.95,-.2),(.26,1.36,.2),fn,mat,0)
    cuir(-1,2,IRON,.0); cuir(-1,.14,BRONZE,.0022)
    ell(s,(0,1.235,-.10),(.075,.085,.062),BRONZE,.004); ell(s,(0,1.235,-.118),(.056,.066,.054),IRON,0)
    limb(s,A([0,1.275,-.171]),A([0,1.20,-.172]),.0045,.0045,GLOW,0)
    # high split collar
    ell(s,(0,1.41,.015),(.135,.15,.125),IRON,0,shell=.006,clip=lambda p: np.maximum(np.maximum(1.37-p[...,1],p[...,1]-1.475-.42*p[...,2]),-(p[...,2]+.045)),fp=1)
    both(lambda g:box(s,mir((.085,1.36,-.085),g),(.05,.012,.02),BRONZE,fp=1))
    # belt and split skirt of plates
    ell(s,(0,.945,0),(.168,.055,.135),LEATH,0,shell=.008,clip=lambda p:np.abs(p[...,1]-.945)-.027)
    box(s,(0,.945,-.142),(.034,.034,.012),BRONZE,R=frame((1,1,0),A([1.,-1,0])))
    def leg(g):
        h,kn,ft=j(10,g),j(11,g),j(12,g); b=0 if g>0 else 3
        limb(s,h,kn,.098,.074,BLACKC,.04,.004,sd=g); limb(s,kn,ft+A([0,.08,0]),.064,.05,LEATH,.02,.002)
        for n in range(3): box(s,mir((.118+.012*n,.86-n*.085,-.075-.004*n),g),(.062,.052,.007),IRON if n!=1 else BRONZE,R=frame((g*.12,1,.1),A([1.,0,-.5*g])),bone=10+b)
        for n in range(3): box(s,mir((.176+.006*n,.85-n*.085,.012),g),(.007,.052,.055),IRON,R=frame((-g*.1,1,0)),bone=10+b)
        ell(s,kn+A([0,.015,-.038]),(.056,.07,.048),BRONZE,0,bone=11+b)
        limb(s,kn+A([0,-.09,-.018]),ft+A([0,.13,-.012]),.058,.05,IRON,0,bone=11+b)
        limb(s,kn+A([0,-.08,-.074]),ft+A([0,.14,-.062]),.008,.006,BRONZE,0,bone=11+b)
        foot(s,ft,g,LEATH,IRON)
    both(leg)
    def arm(g):
        sh,el,ha=j(4,g),j(5,g),j(6,g); d=mir(D,g); b=0 if g>0 else 3; R=frame(d,A([0,0,1.]))
        ell(s,sh+A([-g*.01,0,0]),(.082,.08,.082),BLACKC,.04)
        limb(s,sh,el,.073,.060,BLACKC,.03,.004,55,g); limb(s,el,ha-d*.03,.054,.036,BLACKC,.02,.003,60,g)
        # stacked pauldron, larger on the left (asymmetric)
        for n in range(4 if g<0 else 3):
            c=sh+d*(.004+.05*n)+A([g*.012,.022,0]); r=(.120 if g<0 else .106)-.005*n
            ell(s,c,(r,r*.9,r*1.02),IRON if n%2==0 else BRONZE,0,shell=.005,clip=lambda p,c=c,d=d:np.maximum(((p-c)@d)-.028,-(((p-c)@A([g*.8,.6,0]))-.018)),bone=4+b if n else 3+b)
        cone(s,el+d*.035,ha-d*.040,.062,.044,IRON,.002,bone=5+b)              # vambrace, banded and flared at the elbow
        for t,q in ((.035,.069),(.105,.0615),(.165,.0555)): cone(s,el+d*t,el+d*(t+.013),q,q-.002,BRONZE,0,bone=5+b)
        cone(s,ha-d*.058,ha-d*.036,.047,.050,BRONZE,0,bone=5+b)
    both(arm)
    def tab(p):
        y,z=p[...,1],p[...,2]; t=np.clip((.93-y)/.55,0,1); w=.072+.022*t; f=1 if True else 0
        out=.146+.055*t+.010*np.sin(p[...,0]*70+t*3)*t; d=np.abs(np.abs(z)-out)-.0052
        return np.maximum.reduce([d,np.abs(p[...,0])-w-.006*np.sin(y*40),y-.95,.37-y+.03*np.sin(p[...,0]*60)])
    s.put((-.13,.34,-.23),(.13,.96,.23),tab,OX,.002,bone=-3)
    def cuisse(g):
        b=0 if g>0 else 3
        ell(s,mir((.112,.60,-.012),g),(.092,.16,.092),IRON,0,shell=.005,clip=lambda p:np.maximum(np.abs(p[...,1]-.60)-.085,p[...,2]-.03),bone=10+b)
    both(cuisse); return s, 34000
def foot(s,ft,g,sole,cap):
    b=FOOT_R if g>0 else FOOT_L
    ell(s,ft+A([0,.07,.005]),(.052,.075,.062),sole,.03,bone=b)
    ell(s,ft+A([g*.006,.036,-.075]),(.047,.044,.115),sole,.03,bone=b)
    ell(s,ft+A([g*.006,.04,-.125]),(.049,.044,.072),cap,.004,bone=b)
    box(s,ft+A([g*.004,.008,-.055]),(.041,.009,.112),sole,.008,.006,bone=b)
def warlord_head():
    s = Sculpt((-.2,1.36,-.25),(.2,1.84,.26),.003); kw=dict(bone=HEAD,fp=1); c=J[0]
    ell(s,c+A([0,.014,.014]),(.090,.118,.108),IRON,0,**kw)
    def mask(p):                                            # long tapering faceplate, two raked planes meeting in a keel
        q=p-c; x=np.abs(q[...,0]); y,z=q[...,1],q[...,2]
        return np.maximum.reduce([-(z+.120-.16*np.clip(-y-.03,0,.2)-.35*np.clip(y-.03,0,.1))*.86+x*.62, x-.076-.20*np.clip(y,-.14,.0)*1.0, y-.074, -y-.132+x*.9, z+.02])
    s.put(c-.2,c+.2,mask,BRONZE,.004,**kw)
    both(lambda g:limb(s,c+mir((.012,.026,-.126),g),c+mir((.064,.043,-.084),g),.0062,.0032,GLOW,0,**kw))
    limb(s,c+A([0,.012,-.1235]),c+A([0,-.072,-.112]),.0026,.0022,GLOW,0,**kw)
    both(lambda g:limb(s,c+mir((.004,.048,-.128),g),c+mir((.088,.072,-.066),g),.0115,.007,IRON,.003,**kw))       # brow
    for n in range(4): both(lambda g:box(s,c+mir((.040-.005*n,-.020-.021*n,-.094+.004*n),g),(.022,.003,.028),IRON,.002,R=frame((g*.35,1,0),A([1.,0,.8*g])),**kw))
    ell(s,c+A([0,.012,.012]),(.098,.126,.116),IRON,.0,shell=.0045,clip=lambda p:np.maximum(-(p[...,2]-c[2]+.045-.5*(p[...,1]-c[1]-.02)),-(p[...,1]-c[1]+.09)),**kw)      # skull plate
    for n in range(-2,3):                                   # crown: five low fins raking back over the skull
        a=n*.40; o=A([np.sin(a),np.cos(a),0]); b0=c+o*.100+A([0,.010,-.058]); b1=c+o*A([.150,.165,0])+A([0,.012,.125]); R=frame(b1-b0,A([np.cos(a),-np.sin(a),0]))
        box(s,(b0+b1)/2,(.0050,np.linalg.norm(b1-b0)/2,.017),IRON if n%2 else BRONZE,.003,R=R,**kw)
    for n in range(3):                                      # lapped neck guard
        ell(s,c+A([0,-.030-.030*n,.022]),(.104+.008*n,.085,.106+.008*n),IRON if n%2==0 else BRONZE,0,shell=.0042,clip=lambda p,n=n:np.maximum(np.maximum(p[...,1]-c[1]+.030+.026*n,-(p[...,1]-c[1]+.072+.026*n)),-(p[...,2]-c[2]+.012)),**kw)
    return s, 13000
def drifter_body():
    s = Sculpt((-.6,-.12,-.3),(.6,1.56,.3),.0056)
    ell(s,(0,1.17,0),(.182,.24,.124),COAT,0,.005,30); ell(s,(0,.93,.0),(.155,.17,.12),COAT,.05,.006,34)
    limb(s,A([0,1.33,0]),A([0,1.47,-.02]),.06,.052,COATD,.03)
    # overlapping coat front, fastened on one side
    limb(s,A([.045,1.34,-.112]),A([.085,.95,-.128]),.013,.013,COATD,.006,.002)
    for n in range(4): ell(s,(.055+.01*n,1.27-.085*n,-.137-.004*(n%2)),(.011,.011,.008),STEEL,0)
    # knee-length coat skirts, split front and back
    def tail(g):
        b=0 if g>0 else 3
        def fn(p):
            t=np.clip((.93-p[...,1])/.52,0,1); r=.142+.095*t; x=p[...,0]-g*.012; q=np.sqrt((x/1.08)**2+(p[...,2]/.93)**2)
            d=np.abs(q-r-.010*np.sin(np.arctan2(p[...,2],x)*9+t*2+g)*t)-.006
            return np.maximum.reduce([d*.8,p[...,1]-.95,.41-p[...,1]+.02*np.sin(p[...,2]*20),.012+.05*t-g*p[...,0]])
        s.put((-.29 if g<0 else 0,.39,-.27),(0 if g<0 else .29,.96,.27),fn,COATD,.006,bone=-2)
    both(tail)
    # shoulder mantle and a loose scarf inside it
    def mantle(p):
        y=p[...,1]; t=np.clip((1.47-y)/.20,0,1.2); a=np.arctan2(p[...,2],p[...,0]); R=.072+.150*t**.85; q=np.sqrt((p[...,0]/1.22)**2+(p[...,2]/.90)**2)
        d=np.abs(q-R-(.004+.011*t)*np.sin(a*8+1.5*np.sin(a*3)+t*1.5))-.0055; hem=1.285+.022*np.sin(a*5+1)-.055*np.cos(a*2+np.pi)
        return np.maximum.reduce([d*.75,hem-y,y-1.475])
    s.put((-.31,1.2,-.24),(.31,1.49,.24),mantle,COATD,.004,fp=1)
    for n,(y,r,w) in enumerate(((1.415,.082,.026),(1.44,.074,.022))):
        def fn(p,y=y,r=r,w=w,n=n):
            a=np.arctan2(p[...,2],p[...,0]); q=np.sqrt(p[...,0]**2+(p[...,2]*1.08)**2)
            return np.sqrt(((q-r)*1.25)**2+((p[...,1]-y-.020*np.sin(a+n*2)+.018*np.cos(a-np.pi/2))*.95)**2)-w-folds(p,.005,80,n)
        s.put((-.2,1.33,-.2),(.2,1.5,.2),fn,SCARF,.006,fp=1)
    ell(s,(0,.955,0),(.172,.06,.138),TAN,0,shell=.009,clip=lambda p:np.abs(p[...,1]-.955)-.03)
    ell(s,(0,.965,0),(.178,.05,.143),STEEL,0,shell=.006,clip=lambda p:np.maximum(np.abs(p[...,1]-.955)-.024,ln(p-A([-.03,.955,-.14]))-.032))
    def strap(p):
        t=p[...,1]-1.15; pl=np.abs(p[...,0]*.80+t*.60)-.019; q=(p-A([0,1.17,0]))/A([.19,.248,.132]); l=ln(q); return np.maximum(np.maximum(pl,np.abs(l-1)*.13-.006),.96-p[...,1])
    s.put((-.22,.94,-.16),(.22,1.42,.16),strap,TAN,0)
    box(s,(.178,.90,.03),(.022,.05,.05),TAN,.012,bone=0); box(s,(.19,.915,.03),(.014,.03,.052),LEATH,.008,bone=0)
    def leg(g):
        h,kn,ft=j(10,g),j(11,g),j(12,g); b=0 if g>0 else 3
        limb(s,h,kn,.09,.066,TROUS,.04,.006,42,g*2); limb(s,kn,ft+A([0,.1,0]),.066,.054,TROUS,.03,.006,55,g)
        limb(s,kn+A([0,-.1,0]),ft+A([0,.08,0]),.064,.052,TAN,.006,.0015)
        for n in range(5):
            y=kn[1]-.12-n*.05; ell(s,(kn[0]+g*.004,y,0),(.068-.003*n,.012,.068-.003*n),WRAP,.004,.001)
        ell(s,kn+A([0,.0,-.04]),(.046,.058,.036),TAN,.004,bone=11+b)
        foot(s,ft,g,LEATH,TAN)
    both(leg)
    def arm(g):
        sh,el,ha=j(4,g),j(5,g),j(6,g); d=mir(D,g); b=0 if g>0 else 3
        ell(s,sh+A([-g*.012,-.003,0]),(.078,.078,.076),COAT,.05,.003)
        limb(s,sh,el,.066,.057,COAT,.04,.006,60,g*2); limb(s,el,ha-d*.03,.058,.036,COAT,.03,.007,70,g)
        cone(s,el+d*.085,ha-d*.040,.056,.040,TAN,.004)
        for n in range(6): c=el+d*(.095+.022*n); cone(s,c,c+d*.012+A([0,.002,0]),.0575-.0026*n,.0565-.0026*n,WRAP if n%2 else TAN,.001)
        cone(s,ha-d*.056,ha-d*.036,.043,.046,STEEL,0)
        if g>0:                                                      # one ceramic shoulder guard
            for n in range(3):
                c=sh+d*(.006+.045*n)+A([.012,.018,0]); ell(s,c,(.094-.005*n,.088,.096),CERAM if n!=1 else STEEL,0,shell=.005,clip=lambda p,c=c,d=d:np.maximum(((p-c)@d)-.026,-(((p-c)@A([.8,.6,0]))-.02)),bone=4 if n else 3)
    both(arm); return s, 32000
def drifter_head():
    s = Sculpt((-.2,1.34,-.25),(.2,1.86,.27),.003); kw=dict(bone=HEAD,fp=1); c=J[0]
    ell(s,c+A([0,.0,.008]),(.074,.104,.088),DARKM,0,**kw)
    # a lean mask: brow plate, cheek planes meeting in a keel, two slanted eye slits
    def mask(p):
        q=p-c; x=np.abs(q[...,0]); y,z=q[...,1],q[...,2]
        jaw=.070+.10*np.clip(y,-.12,0)+.0
        return np.maximum.reduce([-(z+.104-.10*np.abs(y+.01))*.93+x*.52-.0, x-jaw, y-.064+x*.18, -y-.104+x*.55, z+.018])
    s.put(c-.2,c+.2,mask,CERAM,.005,**kw)
    def slit(p):
        q=p-c; x=np.abs(q[...,0]); y=q[...,1]-.016-(x-.03)*.30; return np.maximum(np.maximum(np.abs(y)-.0062+.05*np.abs(x-.034),np.abs(x-.036)-.023),q[...,2]+.03)
    s.put(c-A([.08,.03,.13]),c+A([.08,.06,-.02]),slit,LENS,0,op='cut',**kw)
    both(lambda g:limb(s,c+mir((.016,.0135,-.082),g),c+mir((.056,.0245,-.064),g),.0055,.0045,LENS,0,**kw))
    both(lambda g:limb(s,c+mir((.010,.052,-.100),g),c+mir((.060,.036,-.078),g),.006,.004,CERAM,.004,**kw))
    for n in range(3): both(lambda g:box(s,c+mir((.030-.003*n,-.038-.017*n,-.086),g),(.017,.0024,.02),DARKM,R=frame((g*.25,1,0),A([1.,0,.6*g])),op='cut',**kw))
    # hood: deep, creased, drawn to a soft point that falls back
    def hood(p):
        q=p-c-A([0,.012,.022]); x,y,z=q[...,0],q[...,1],q[...,2]; up=np.clip(y-.02,0,.3)
        z=z-up*.95; nar=1-np.clip(up*2.6,0,.62); q=np.stack([x/(.112*nar),y/.185,z/(.128*(1-np.clip(up*1.5,0,.4)))],-1); l=ln(q)
        d=np.abs((l-1)*.115+folds(p,.0036,30,1.))-.0058; zz=p[...,2]-c[2]; yy=p[...,1]-c[1]
        return np.maximum.reduce([d*.8,-(zz+.046-.34*np.clip(yy,-.02,.2))*.9,-yy-.15])
    s.put(c-.21,c+.29,hood,COATD,.004,**kw)
    def rim(p):                                             # rolled edge, following the hood's own opening
        q=p-c-A([0,.012,.022]); x,y,z=q[...,0],q[...,1],q[...,2]; up=np.clip(y-.02,0,.3); z=z-up*.95; nar=1-np.clip(up*2.6,0,.62)
        d=(ln(np.stack([x/(.112*nar),y/.185,z/(.128*(1-np.clip(up*1.5,0,.4)))],-1))-1)*.115; yy=p[...,1]-c[1]
        return np.maximum(np.sqrt(d**2+(p[...,2]-c[2]+.046-.34*np.clip(yy,-.02,.2))**2)-.0085,-yy-.15)*.8
    s.put(c-A([.14,.15,.14]),c+A([.14,.18,.02]),rim,COATD,.008,**kw)
    return s, 12000
def fist(g, main, cuff):
    """hand closed round a hilt running along y; the forearm comes in from +z; g=+1 right hand (fingers wrap toward the thumb side)"""
    s = Sculpt((-.075,-.075,-.075),(.075,.075,.135),.0022); b=HAND_R if g>0 else HAND_L; kw=dict(bone=b)
    ell(s,(g*.022,0,.030),(.021,.041,.036),main,0,**kw)
    limb(s,A([g*.016,0,.045]),A([g*.004,0,.075]),.029,.030,main,.03,**kw)
    limb(s,A([g*.005,0,.058]),A([g*.003,0,.066]),.031,.031,cuff,.004,**kw)
    for n in range(4):
        y=.0335-n*.0215; r=.0115-.0008*(n==3)
        pts=[A([g*.036,y,.012]),A([g*.034,y,-.022]),A([g*.004,y-.001,-.036]),A([-g*.026,y-.001,-.016]),A([-g*.022,y,.010])]
        for a,q in zip(pts,pts[1:]): limb(s,a,q,r,r*.95,main,.004,**kw)
        ell(s,pts[1]+A([g*.006,0,.002]),(.010,.0095,.012),cuff,.003,**kw)
    limb(s,A([g*.012,.034,.036]),A([-g*.022,.046,.012]),.0135,.012,main,.008,**kw); limb(s,A([-g*.022,.046,.012]),A([-g*.020,.043,-.020]),.012,.010,main,.004,**kw)
    return s, 3600
PARTS={'w_body':warlord_body,'w_head':warlord_head,'d_body':drifter_body,'d_head':drifter_head,'w_fist':None,'d_fist':None}

def mesh(s, tris):
    from skimage.measure import marching_cubes
    from scipy.ndimage import map_coordinates
    import bpy
    v,f,_,_ = marching_cubes(s.d,0.); 
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me=bpy.data.meshes.new('m'); me.from_pydata((v*s.h+s.lo).tolist(),[],f.tolist()); ob=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(ob)
    m=ob.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/len(f)); ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    ev.calc_loop_triangles(); n=len(ev.vertices); P=np.empty(n*3,np.float32); ev.vertices.foreach_get('co',P); P=P.reshape(-1,3)
    T=np.empty(len(ev.loop_triangles)*3,np.int32); ev.loop_triangles.foreach_get('vertices',T); T=T.reshape(-1,3)
    g=(P-s.lo)/s.h; samp=lambda q:map_coordinates(s.d,q.T,order=1,mode='nearest')
    e=1.; N=np.stack([samp(g+e*np.eye(3)[i])-samp(g-e*np.eye(3)[i]) for i in range(3)],-1); N/=np.maximum(ln(N)[:,None],1e-9)
    # triangles must wind to match the outward normals
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); 
    if ((fn*N[T].mean(1)).sum(-1)>0).mean()<.5: T=T[:,::-1]
    ao=np.zeros(n)
    for k,r in enumerate((.012,.03,.06)): ao+=np.clip(samp(g+N*r/s.h)/r,0,1)*(.4,.35,.25)[k]
    ci=np.rint(g-N*.6).astype(int); ci=np.clip(ci,0,s.n-1); c=s.c[ci[:,0],ci[:,1],ci[:,2]]
    return P,N,T,np.clip(ao,.0,1),[s.mats[i] for i in c]
def weights(P, mats):
    d=np.stack([seg(P,J[a],J[b])[0] for a,b in STICKS],1); t=np.stack([seg(P,J[a],J[b])[1] for a,b in STICKS],1)
    d[:,[3,6]]+=.03; d[:,[9,12]]+=.035; 
    for i in (4,5,3): d[P[:,0]<.02,i]=9
    for i in (7,8,6): d[P[:,0]>-.02,i]=9
    for i in (10,11,9): d[P[:,0]<0,i]=9
    for i in (13,14,12): d[P[:,0]>0,i]=9
    d[P[:,1]>1.0][:,[10,13]]=9
    W=np.exp(-(d-d.min(1,keepdims=True))/.022); W[W<.03]=0
    idx=np.zeros((len(P),4),np.uint8); w=np.zeros((len(P),4)); home=np.zeros(len(P),np.uint8); ht=np.zeros(len(P))
    parent={HAND_R:5,HAND_L:8,FOOT_R:11,FOOT_L:14,HEAD:2}
    for i,(m,b,fp) in enumerate(mats):
        if b==-3:                                                    # tabard: follows both thighs
            q=np.clip((.93-P[i,1])/.4,0,1)*.7; idx[i,:3]=(0,10,13); w[i,:3]=(1-q,q/2,q/2); home[i]=0; ht[i]=0; continue
        if b==-2:                                                    # coat skirts: pelvis at the belt, thigh lower down
            q=np.clip((.93-P[i,1])/.34,0,1)*.62; th=10 if P[i,0]>0 else 13; idx[i,:2]=(0,th); w[i,:2]=(1-q,q); home[i]=0; ht[i]=0; continue
        if b>=0: idx[i,0]=b; w[i,0]=1; home[i]=parent.get(b,b); ht[i]=(1 if b in parent else t[i,home[i]]); continue
        o=np.argsort(-W[i])[:4]; idx[i]=o; w[i]=W[i,o]/W[i,o].sum(); home[i]=o[0]; ht[i]=t[i,o[0]]
    return idx,w,home,ht
def run(name):
    if name.endswith('fist'):
        out=[]
        for g in (1,-1):
            s,t=fist(g,*((LEATH,IRON) if name[0]=='w' else (GLOVE,TAN))); out.append(mesh(s,t))
        P=np.concatenate([o[0] for o in out]); N=np.concatenate([o[1] for o in out]); T=np.concatenate([out[0][2],out[1][2]+len(out[0][0])]); ao=np.concatenate([o[3] for o in out]); mats=out[0][4]+out[1][4]
    else: P,N,T,ao,mats=mesh(*PARTS[name]())
    idx,w,home,ht=weights(P,mats); m=A([x[0] for x in mats],float); fp=A([x[2] for x in mats])
    np.savez(f'{TMP}/{name}.npz',P=P,N=N,T=T,ao=ao,m=m,idx=idx,w=w,home=home,ht=ht,fp=fp); print(name,len(P),len(T))
def pack():
    out={'rest':[list(map(float,J[i])) for i in range(16)]}
    for ch,nm in (('w','warlord'),('d','drifter')):
        z=[np.load(f'{TMP}/{ch}_{p}.npz') for p in ('body','head','fist')]; off=np.cumsum([0]+[len(q['P']) for q in z])
        cat=lambda k:np.concatenate([q[k] for q in z]); T=np.concatenate([q['T']+o for q,o in zip(z,off)]); fp=cat('fp'); hide=fp[T].sum(1)>=2; T=np.concatenate([T[~hide],T[hide]])
        u8=lambda a:np.clip(np.rint(a*255),0,255).astype(np.uint8); P=cat('P'); n=len(P); m=cat('m')
        if n>65535: raise SystemExit('too many vertices')
        ww=u8(cat('w')); ww[np.arange(n),ww.argmax(1)]+=(255-ww.sum(1,dtype=int)).astype(np.uint8)
        q=np.rint((P-A([0,.9,0]))/1.1*32767).astype('<i2')
        blobs=[q.tobytes(),np.rint(cat('N')*127).astype(np.int8).tobytes(),u8(np.column_stack([np.sqrt(m[:,:3]),m[:,3]])).tobytes(),
               np.column_stack([u8(m[:,4]),(m[:,5]*40).astype(np.uint8),u8(cat('ao')),u8(m[:,6])]).tobytes(),cat('idx').tobytes(),ww.tobytes(),cat('home').tobytes(),u8(cat('ht')).tobytes(),T.astype('<u2').tobytes()]
        out[nm]={'n':n,'tris':len(T),'body':int((~hide).sum()),'b64':base64.b64encode(b''.join(blobs)).decode()}; print(nm,n,len(T))
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','duelists.js'),'w').write('// Generated by art/sculpt.py: the two duelists\nwindow.DUELISTS = '+json.dumps(out)+';\n')
if __name__=='__main__': run(sys.argv[2]) if sys.argv[1]=='part' else pack()
