import sys; sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../art'))
import sculpt as K, numpy as np
from sculpt import *
def mt(rgb,rough=.85): return (*rgb,rough,0,1,0)
LOOK={
 'a':dict(top=(.030,.050,.115),trim=(.45,.45,.47),leg=(.020,.026,.045),shoe=(.62,.60,.56),skin=(.42,.235,.15),hair=(.030,.017,.010),hairs='short',hood=1),
 'b':dict(top=(.42,.050,.032),trim=(.50,.46,.38),leg=(.030,.030,.034),shoe=(.05,.05,.055),skin=(.50,.30,.19),hair=(.012,.009,.009),hairs='tail',hood=0),
 'c':dict(top=(.50,.27,.040),trim=(.06,.05,.04),leg=(.055,.075,.11),shoe=(.55,.55,.55),skin=(.17,.082,.045),hair=(.010,.008,.007),hairs='curly',hood=0)}
def body(L):
    T,TR,LG,SH,SK=mt(L['top']),mt(L['trim']),mt(L['leg'],.8),mt(L['shoe'],.5),mt(L['skin'],.5)
    s=Sculpt((-.62,-.12,-.3),(.62,1.60,.3),.0062); w=.93 if L['hairs']=='tail' else 1.
    ell(s,(0,1.19,0),(.150*w,.24,.112),T,0,.004,26); ell(s,(0,1.05,0),(.146,.24,.114),T,.05,.005,28); ell(s,(0,.93,0),(.150,.15,.118),T,.05,.007,32)
    ell(s,(0,.845,.012),(.148,.10,.120),LG,.03,.003)
    limb(s,A([0,1.36,0]),A([0,1.50,-.02]),.056,.052,SK,.02)
    cone(s,A([0,.855,0]),A([0,.90,0]),.148,.150,T,.01)                      # hem
    if L['hood']:
        def hood(p):
            q=(p-A([0,1.375,.070]))/A([.150,.085,.105]); l=ln(q); return np.maximum((l-1)*.085+folds(p,.004,40,1.),-(p[...,1]-1.27))
        s.put((-.2,1.24,-.1),(.2,1.5,.22),hood,T,.02)
        ell(s,(0,1.415,-.005),(.092,.045,.088),T,.02,.003)
    else: ell(s,(0,1.415,-.005),(.078,.026,.074),TR,.006)
    def leg(g):
        h,kn,ft=j(10,g),j(11,g),j(12,g)
        limb(s,h,kn,.090,.067,LG,.04,.005,40,g*2); limb(s,kn,ft+A([0,.09,0]),.067,.058,LG,.03,.006,50,g)
        limb(s,ft+A([0,.12,0]),ft+A([0,.03,0]),.045,.042,SK,.0)
        foot(s,ft,g,SH,SH)
    both(leg)
    def arm(g):
        sh,el,ha=j(4,g),j(5,g),j(6,g); d=mir(D,g)
        ell(s,sh+A([-g*.014,-.004,0]),(.066,.068,.068),T,.045,.003)
        limb(s,sh,el,.057,.050,T,.04,.006,55,g*2)
        if L['hairs']=='curly': limb(s,el,el+d*.06,.055,.052,T,.02,.006,70,g); limb(s,el,ha-d*.02,.041,.030,SK,.004)
        else: limb(s,el,el+d*.20,.050,.042,T,.03,.007,65,g); cone(s,ha-d*.075,ha-d*.040,.038,.036,T,.006); limb(s,ha-d*.06,ha-d*.01,.030,.029,SK,0)
    both(arm); return s,26000
def head(L):
    SK,HR=mt(L['skin'],.5),mt(L['hair'],.55); s=Sculpt((-.24,1.30,-.24),(.24,1.92,.34),.0036); kw=dict(bone=HEAD); c=J[0]+A([0,.03,0])
    ell(s,c+A([0,.028,.012]),(.076,.094,.095),SK,0,**kw); ell(s,c+A([0,-.045,-.022]),(.056,.066,.066),SK,.05,**kw)
    limb(s,c+A([0,-.01,.02]),c+A([0,-.14,.03]),.050,.054,SK,.03,**kw)
    limb(s,c+A([0,.02,-.082]),c+A([0,-.018,-.102]),.009,.013,SK,.02,**kw)
    ell(s,c+A([0,-.052,-.082]),(.024,.010,.012),mt(tuple(x*.75 for x in L['skin']),.45),.01,**kw)
    both(lambda g:ell(s,c+mir((.030,.012,-.082),g),(.013,.0065,.008),mt((.02,.015,.013),.2),0,**kw))
    both(lambda g:limb(s,c+mir((.017,.034,-.086),g),c+mir((.046,.034,-.072),g),.005,.004,HR,.002,**kw))
    both(lambda g:ell(s,c+mir((.080,-.004,.016),g),(.010,.030,.018),SK,.006,**kw))
    k=L['hairs']
    if k=='curly':
        rng=np.random.default_rng(4)
        for n in range(150):
            v=rng.normal(size=3); v/=np.linalg.norm(v)
            if v[1]<-.35 or (v[2]<-.45 and v[1]<.45): continue
            ell(s,c+A([0,.050,.022])+v*A([.092,.100,.106]),(.027,)*3,HR,.012,.004,90,n,**kw)
    else:
        def cap(p):
            q=p-c; x,y,z=q[...,0],q[...,1],q[...,2]; r=(q-A([0,.036,.018]))/A([.088,.104,.106]); l=ln(r)
            st=.0035*np.sin(x*210+np.sin(z*40)*2)*np.cos(z*30)+folds(p,.0022,60,2.)
            return np.maximum.reduce([(l-1)*.09+st,-(y+.010+.62*np.clip(z,-.05,.09)-.075*(z<-.02)*np.clip((-z-.02)/.03,0,1)*0),(-z-.058-.6*np.clip(y-.03,0,.1))])
        s.put(c-.16,c+.18,cap,HR,.003,**kw)
        if k=='tail':
            limb(s,c+A([0,.07,.11]),c+A([0,.075,.145]),.022,.026,mt(L['top']),.004,**kw)
            limb(s,c+A([0,.078,.140]),c+A([0,-.02,.195]),.034,.037,HR,.01,.005,70,**kw); limb(s,c+A([0,-.02,.195]),c+A([0,-.14,.175]),.037,.010,HR,.02,.005,70,**kw)
    return s,16000
def build(k):
    import hand
    L=LOOK[k]; Z=[]
    for f in (body,head):
        P,N,T,ao,ms=K.mesh(*f(L)); idx,w,_,_=K.weights(P,ms); Z.append((P,T,A([m[0] for m in ms],float),idx,w))
    sk=mt(L['skin'],.5); GP,GN,RP,RN,T0,ao0,ms,fw=hand.build('d',dict(main=sk,plate=sk,lame=sk))
    for g in (1,-1):
        d=mir(D,g); z=-d; y=A([0,0,-1.]); y=y-z*(y@z); y/=np.linalg.norm(y); R=np.stack([np.cross(y,z),y,z],1); o=j(6,g)-d*hand.WRIST+d*.0902-R@A([g*hand.WX,hand.WY,0]); f=A([g,1,1])
        P=(GP*f)@R.T+o; n=len(P); idx=np.zeros((n,4),np.uint8); w=np.zeros((n,4)); idx[:,0]=HAND_R if g>0 else HAND_L; idx[:,1]=5 if g>0 else 8; w[:,1]=fw; w[:,0]=1-fw
        m=A([list(x) for x in ms],float); m[:,:3]=L['skin']; m[:,3]=.5; Z.append((P,T0 if g>0 else T0[:,::-1],m,idx,w))
    off=np.cumsum([0]+[len(z[0]) for z in Z]); np.savez(f'p_{k}.npz',P=np.concatenate([z[0] for z in Z]),T=np.concatenate([z[1]+o for z,o in zip(Z,off)]),m=np.concatenate([z[2] for z in Z]),idx=np.concatenate([z[3] for z in Z]),w=np.concatenate([z[4] for z in Z])); print(k,off)
build(sys.argv[1])
