"""Gloved hands from the MIT-licensed WebXR generic hand (art/hand/): posed by its finger bones, once closed
round the hilt and once relaxed. Same vertices in both poses, so the game can swap one for the other."""
import json, os, struct, numpy as np
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
A=np.array; SC=1.10; HILT=.0185; WRIST=.045; WX,WY=.036,.004        # WX, WY: the wrist's middle, off the grip's axis; WRIST: how far before the end of the forearm bone the wrist sits
def glb(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; g=json.loads(b[20:20+n]); bn=b[28+n:]
    def acc(i):
        a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; dt={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0); s=np.dtype(dt).itemsize*c; st=v.get('byteStride',0) or s
        r=np.stack([np.frombuffer(bn,dt,c,o+k*st) for k in range(a['count'])]); return r.astype(float)/(np.iinfo(dt).max if a.get('normalized') else 1)
    return g,acc
def rot(ax,t):
    ax=ax/np.linalg.norm(ax); K=A([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
g,acc=glb(os.path.join(os.path.dirname(os.path.abspath(__file__)),'hand','right.glb'))
pr=g['meshes'][0]['primitives'][0]; at=pr['attributes']; sk=g['skins'][0]; NM=[g['nodes'][j]['name'] for j in sk['joints']]
# hand frame: hilt along y (thumb side up), forearm toward +z, back of the hand +x, origin in the middle of the grip
M=A([[1,0,0],[0,0,-1],[0,1,0.]]); G=A([.0035,-.026,.013])
bind=np.linalg.inv(acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)); JP={n:M@(b[:3,3]-G)*SC for n,b in zip(NM,bind)}; JX={n:M@b[:3,0] for n,b in zip(NM,bind)}
V0=(acc(at['POSITION'])-G)@M.T*SC; F0=acc(pr['indices']).astype(int).reshape(-1,3); JI=acc(at['JOINTS_0']).astype(int); W0=acc(at['WEIGHTS_0'])
_,first,inv=np.unique(np.round(V0/1e-5).astype(int),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); V0=V0[first]; JI=JI[first]; W0=W0[first]; W0/=W0.sum(1,keepdims=True); F0=inv[F0]
F0=F0[(F0[:,0]!=F0[:,1])&(F0[:,1]!=F0[:,2])&(F0[:,0]!=F0[:,2])]
FING=['index-finger','middle-finger','ring-finger','pinky-finger']; SEG=['phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']
def chain(names,rots):
    """turn each joint in a chain; returns {joint:(R,t)} acting on bind positions"""
    out={}; R=np.eye(3); t=np.zeros(3)
    for n,r in zip(names,rots): p=R@JP[n]+t; R=R@r; t=p-R@JP[n]; out[n]=(R,t)
    return out
def finger(f,a,side=0,roll=0): r=[rot(JX[f'{f}-{s}'],-x) for s,x in zip(SEG,list(a)+[0])]; r[0]=rot(A([1.,0,0]),side)@rot(A([0,0,1.]),roll)@r[0]; return chain([f'{f}-{s}' for s in SEG],r)
TH=['thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip']
def thumb(a): return chain(TH,[rot(A([1.,0,0]),a[0])@rot(A([0,1.,0]),a[1])@rot(A([0,0,1.]),a[2]),rot(JX[TH[1]],-a[3]),rot(JX[TH[2]],-a[4]),np.eye(3)])
at_=lambda c,n:c[n][0]@JP[n]+c[n][1]
def solve():
    X={}; rad=lambda p:np.hypot(p[0],p[2])
    for i,f in enumerate(FING):
        fl=(.0115,.0100,.0088) if i<3 else (.0100,.0088,.0078)
        def cost(a):
            c=finger(f,a[:3],*a[3:]); q=[at_(c,f'{f}-{s}') for s in SEG]
            return [30*(rad((q[k]+q[k+1])/2)-HILT-fl[k]) for k in range(3)]+[30*(rad(q[3])-HILT-fl[2]),.03*(a[2]-.6*a[1]),*[14*(q[k][1]-(.0275-.0192*i)) for k in (1,2,3)],.02*a[3],.02*a[4]]
        r=least_squares(cost,[1.1,1.4,.7,0,0],bounds=([0,.2,.1,-.4,-.4],[1.75,1.95,1.3,.4,.4])); X.update(finger(f,r.x[:3],*r.x[3:])); print(f,np.round(np.degrees(r.x)),round(r.cost,4))
    def cost(a):
        c=thumb(a); q=[at_(c,n) for n in TH]; goal=A([-.024,.037,-.016]); return [*(30*(q[3]-goal)),30*min(0,rad(q[2])-HILT-.013),30*min(0,rad((q[2]+q[3])/2)-HILT-.0105),30*min(0,rad(q[1])-HILT-.014),*(.05*a[:3]),.02*a[3],.02*a[4]]
    r=least_squares(cost,[0,0,0,.3,.4],bounds=([-1.1,-1.1,-1.1,-.2,-.1],[1.1,1.1,1.1,1.1,1.3])); X.update(thumb(r.x)); print('thumb',np.round(np.degrees(r.x)),round(r.cost,4)); return X
def relaxed():
    X={}
    for i,f in enumerate(FING): X.update(finger(f,np.radians([22+7*i,30+5*i,18+3*i])))
    X.update(thumb([.05,.12,0,.2,.25])); return X
def skin(X):
    P=np.zeros_like(V0); 
    for k in range(4):
        for j in range(len(NM)):
            m=JI[:,k]==j; R,t=X.get(NM[j],(np.eye(3),np.zeros(3))); P[m]+=W0[m,k:k+1]*(V0[m]@R.T+t)
    return P
def smooth(P):                                                       # one round of Loop subdivision; same order for every pose
    n=len(P); H=np.concatenate([F0[:,[0,1,2]],F0[:,[1,2,0]],F0[:,[2,0,1]]]); E,ix,ct=np.unique(np.sort(H[:,:2],1),axis=0,return_inverse=True,return_counts=True); ix=ix.ravel()
    opp=np.zeros((len(E),3)); np.add.at(opp,ix,P[H[:,2]]); mid=P[E].sum(1); ed=np.where((ct==2)[:,None],mid*3/8+opp/8,mid/2)
    deg=np.zeros(n); nb=np.zeros((n,3)); rim=np.zeros(n,bool); rn=np.zeros((n,3))
    for a,b in ((0,1),(1,0)):
        np.add.at(deg,E[:,a],1); np.add.at(nb,E[:,a],P[E[:,b]]); o=ct!=2; rim[E[o,a]]=True; np.add.at(rn,E[o,a],P[E[o,b]])
    be=((5/8-(3/8+np.cos(2*np.pi/np.maximum(deg,1))/4)**2)/np.maximum(deg,1))[:,None]; Q=np.where(rim[:,None],P*.75+rn/8,P*(1-deg[:,None]*be)+nb*be)
    a,b,c=F0.T; m=len(F0); x,y,z=(ix[k*m:(k+1)*m]+n for k in range(3))
    return np.concatenate([Q,ed]),np.concatenate([np.stack(t,1) for t in ((a,x,z),(b,y,x),(c,z,y),(x,y,z))])
def normals(P,T):
    n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); N=np.zeros_like(P)
    for k in range(3): np.add.at(N,T[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def occl(P,N):
    d,i=cKDTree(P).query(P,k=90); v=P[i]-P[:,None]; c=(v*N[:,None]).sum(-1)/np.maximum(d,1e-6); return np.clip(1.08-1.6*(np.clip(c,0,1)*np.exp(-d/.012)).mean(1)*2.2,.25,1)
def build(kind,mat):
    """-> grip P,N, relaxed P,N, T, ao, materials, forearm weight; right hand, in the hand frame"""
    Pb,T=smooth(V0); poses=[]; back=normals(Pb,T); 
    if ((Pb-Pb.mean(0))*back).sum()<0: T=T[:,::-1]; back=-back
    z,y=Pb[:,2],Pb[:,1]; bk=back[:,0]; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    plate=ss(.30,.55,bk)*ss(-.012,-.004,z)*(1-ss(.052,.060,z))                                     # back of the hand
    fz=-z; lame=ss(.30,.55,bk)*np.maximum(ss(.022,.026,fz)*(1-ss(.048,.052,fz)),ss(.066,.069,fz)*(1-ss(.084,.088,fz)))*(y<.034)     # finger plates
    puff=.0014+(.0030*plate+.0020*lame if kind=='w' else .0012*plate)
    for X in (solve(),relaxed()):
        P,_=smooth(skin(X)); N=normals(P,T); P=P+N*puff[:,None]; poses+=[P,normals(P,T)]
    e=Pb[z>.080]; print('wrist middle',np.round((e.min(0)+e.max(0))/2,4),'half',np.round((e.max(0)-e.min(0))/2,4)); ms=[]
    for i in range(len(Pb)):
        m=mat['main']
        if kind=='w': m=mat['plate'] if plate[i]>.5 else mat['lame'] if lame[i]>.5 else m
        ms.append(m)
    return (*poses,T,occl(poses[0],poses[1]),ms,ss(.062,.092,z))
