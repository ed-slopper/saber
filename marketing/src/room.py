import bpy,sys,numpy as np,math,os,json
from mathutils import Vector
from mo import swing,scan
sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../art')); from sculpt import J,STICKS,D
A=np.array; n1=lambda v:v/np.linalg.norm(v)
def B(p): p=np.asarray(p); return np.stack([p[...,0],-p[...,2],p[...,1]],-1)      # y-up, facing -z  ->  Blender
sc=bpy.context.scene
def reset(w,h,spp):
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=2; c.diffuse_bounces=1; c.glossy_bounces=1; c.use_light_tree=True; c.transmission_bounces=2; c.sample_clamp_indirect=3; c.caustics_reflective=c.caustics_refractive=False; c.use_adaptive_sampling=True; c.adaptive_threshold=.05
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.image_settings.file_format='PNG'; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.render.use_persistent_data=True; sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ.get('TH','4'))
    sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True
MC={}
def mat(name,rgb,rough=.6,metal=0,emit=0,noise=None):
    if name in MC and MC[name][0]==id(sc): return MC[name][1]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*rgb,1); b.inputs['Emission Strength'].default_value=emit
    if noise:
        kind,scale,amt=noise; co=n.nodes.new('ShaderNodeTexCoord'); mp=n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; t=n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1; t.inputs['Detail'].default_value=5
        r=n.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value=1-amt; r.inputs[4].default_value=1+amt; mx=n.nodes.new('ShaderNodeVectorMath'); mx.operation='SCALE'; mx.inputs[0].default_value=rgb
        n.links.new(co.outputs['Object'],mp.inputs[0]); n.links.new(mp.outputs[0],t.inputs['Vector']); n.links.new(t.outputs[0],r.inputs[0]); n.links.new(r.outputs[0],mx.inputs['Scale']); n.links.new(mx.outputs[0],b.inputs['Base Color'])
        bp=n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.15; n.links.new(t.outputs[0],bp.inputs['Height']); n.links.new(bp.outputs[0],b.inputs['Normal'])
    MC[name]=(id(sc),m); return m
def add(ob,m):
    ob.data.materials.append(m); return ob
def box(c,s,m,bev=.012,rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=(0,0,rot)); o=bpy.context.object; o.scale=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=min(bev,min(s)*.45); q.segments=3; bpy.ops.object.shade_smooth()
    return add(o,m)
def cyl(a,b,r,m,r2=None):
    a,b=Vector(a),Vector(b); bpy.ops.mesh.primitive_cone_add(vertices=28,radius1=r,radius2=r if r2 is None else r2,depth=(b-a).length,location=(a+b)/2); o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=(b-a).to_track_quat('Z','Y'); bpy.ops.object.shade_smooth(); return add(o,m)
def light(kind,loc,energy,col,size=.5,at=None):
    l=bpy.data.lights.new('l',kind); l.energy=energy; l.color=col; o=bpy.data.objects.new('l',l); o.location=loc; bpy.context.collection.objects.link(o)
    if kind=='AREA': l.size=size
    elif kind=='SUN': l.angle=.03
    else: l.shadow_soft_size=size
    if at is not None: o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return o
def screen(c,w,h,path,strength):
    bpy.ops.mesh.primitive_plane_add(size=1,location=c,rotation=(math.pi/2,0,0)); o=bpy.context.object; o.scale=(w,h,1); m=bpy.data.materials.new('tv'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); t=n.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(path); e=n.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value=strength; u=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(t.outputs[0],e.inputs[0]); n.links.new(e.outputs[0],u.inputs[0]); add(o,m); return t
def city(loc,w,h,rot,m0,day):
    # window with something outside it: lit towers at night, a pale sky in the morning
    rng=np.random.default_rng(3); im=np.zeros((256,192,4),np.float32); im[...,3]=1; y=np.linspace(0,1,256)[:,None]
    a,b=(A([1.,.62,.34]),A([.40,.62,.95])) if day else (A([.10,.09,.20]),A([.008,.014,.045])); im[...,:3]=a*(1-y)[...,None]+b*y[...,None]
    for k in range(26):
        x=rng.integers(0,180); ww=rng.integers(10,30); hh=int(rng.integers(30,150)*(1-.3*(k<10))); im[:hh,x:x+ww,:3]=A([.30,.33,.42])*(.6+.02*k) if day else A([.012,.016,.03])*(1+.05*k)
        if not day:
            for yy in range(4,hh-3,6):
                for xx in range(x+2,min(x+ww-2,190),4):
                    if rng.random()<.4: im[yy:yy+3,xx:xx+2,:3]=A([1.,.68,.32])*rng.uniform(.3,1.1) if rng.random()<.75 else A([.4,.7,1.])*rng.uniform(.3,.9)
    I=bpy.data.images.new('city',192,256,float_buffer=True); I.pixels.foreach_set(im.ravel()); I.pack()
    bpy.ops.mesh.primitive_plane_add(size=1,location=loc,rotation=(math.pi/2,0,rot)); o=bpy.context.object; o.scale=(w,h,1); m=bpy.data.materials.new('win'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); t=n.nodes.new('ShaderNodeTexImage'); t.image=I; e=n.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value=2.6 if day else 1.1; u=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(t.outputs[0],e.inputs[0]); n.links.new(e.outputs[0],u.inputs[0]); add(o,m)
TVY,TVZ=2.18,1.22; SOFA=[]
def build_room(kind):
    day=kind=='B'; wall=mat('wall',(.30,.25,.20) if day else (.10,.115,.155),.9,noise=('n',(9,9,9),.06)); fl=mat('floor',(.30,.17,.085) if day else (.13,.070,.036),.38,noise=('n',(14,1.1,14),.35)); wood=mat('wood',(.42,.26,.14) if day else (.10,.052,.028),.45,noise=('n',(2,18,18),.3)); blk=mat('blk',(.012,.012,.014),.35); wht=mat('wht',(.62,.60,.56),.6); fab=mat('fab',(.10,.20,.19) if day else (.11,.085,.10),.95,noise=('n',(60,60,60),.12))
    W=2.15; box((0,0,-.05),(2*W+.2,6,.1),fl,0); box((0,2.32,1.4),(2*W+.2,.1,2.9),wall,0); box((-W-.05,0,1.4),(.1,6,2.9),wall,0); box((W+.05,0,1.4),(.1,6,2.9),wall,0); box((0,0,2.75),(2*W+.2,6,.1),wall,0); box((0,2.25,.05),(2*W,.03,.1),wht if day else wood,.004)
    bpy.ops.mesh.primitive_cylinder_add(vertices=80,radius=1.25,depth=.02,location=(0,.15,.01)); add(bpy.context.object,mat('rug',(.50,.42,.32) if day else (.16,.045,.040),1,noise=('n',(40,40,40),.2)))
    box((0,2.02,.30),(1.9,.42,.36),wood,.01); [box((x,1.80,.30),(.60,.012,.29),mat('door',(.50,.32,.18) if day else (.13,.068,.036),.5),.004) for x in (-.62,0,.62)]
    s=1.0 if not day else .92; tw,th=1.56*s,.8775*s
    box((0,TVY+.03,TVZ),(tw+.035,.045,th+.035),blk,.008); box((0,TVY-.02,.50),(.7,.10,.06),blk,.02)
    tex=screen((0,TVY-.002,TVZ),tw,th,os.path.abspath('tv/qr.png'),3.2)
    glow=(1,.42,.12) if not day else (.2,.8,.75)
    for x in (-1,1): box((x*tw*.42,TVY+.075,TVZ),(.012,.01,th*.8),mat('led',glow,1,0,22 if not day else 5),0)
    side=-1 if not day else 1
    city((side*(W-.012),.75,1.42),1.35,1.5,-side*math.pi/2,None,day)
    for z in (.65,1.42,2.19): box((side*(W-.02),.75,z),(.05,1.42,.045),wht if day else blk,.006)
    for y in (.06,.75,1.44): box((side*(W-.02),y,1.42),(.05,.045,1.56),wht if day else blk,.006)
    # shelf with books, pictures
    rng=np.random.default_rng(8 if day else 5); sx=-side*(W-.17)
    for z in (1.05,1.45,1.85):
        box((sx,1.35,z),(.26,1.1,.03),wood,.004); y=.86
        while y<1.8:
            w=rng.uniform(.02,.05); h=rng.uniform(.17,.27)
            if rng.random()<.82: box((sx,y,z+.015+h/2),(.17,w*.9,h),mat('bk%d'%rng.integers(7),tuple(rng.uniform(.03,.35,3)),.7),.003)
            y+=w
    px=side*1.52; pot=mat('pot',(.55,.30,.18) if not day else (.7,.68,.62),.7); cyl((px,1.75,0),(px,1.75,.34),.13,pot,.17); lf=mat('leaf',(.03,.11,.035),.5)
    for k in range(26):
        a=k*2.4; r=.16+.30*(k/26); z0=.36; z1=.55+1.05*(1-k/30); p0=Vector((px,1.75,z0)); p1=Vector((px+math.cos(a)*r,1.75+math.sin(a)*r*.7,z1)); bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1,location=p1); o=bpy.context.object; o.scale=(.055,.012,.16); o.rotation_euler=(.5*math.sin(a),.7*math.cos(a),a); bpy.ops.object.shade_smooth(); add(o,lf); cyl(p0,p1,.004,lf)
    lx=-side*1.55; cyl((lx,1.7,0),(lx,1.7,.02),.13,blk); cyl((lx,1.7,0),(lx,1.7,1.5),.011,blk); cyl((lx,1.7,1.42),(lx,1.7,1.72),.17,mat('shade',(1,.62,.28),1,0,5 if not day else .8),.11)
    # back of a sofa at the very front, out of focus
    if kind!='B': SOFA[:]=[box((.0,-1.12,.36),(1.9,.24,.62),fab,.09)]+[box((x,-1.10,.62),(.86,.20,.34),fab,.09) for x in (-.46,.46)]
    else: box((-1.35,-.3,.42),(.62,.66,.16),fab,.07); box((-1.62,-.3,.62),(.16,.66,.56),fab,.07)
    if day: light('SUN',(3,-.5,3),4.2,(1,.72,.45),at=(-1.2,1.0,0)); light('AREA',(W-.15,.75,1.5),55,(.75,.86,1),1.3,at=(0,.4,1)); light('AREA',(0,-2.6,2.4),20,(1,.9,.8),1.5,at=(0,1,1))
    else: light('POINT',(lx,1.55,1.60),60,(1,.52,.20),.12); light('AREA',(side*(W-.2),.75,1.5),70,(.26,.42,1),1.2,at=(0,.3,1)); light('AREA',(-side*1.7,-2.3,2.5),75,(1,.62,.36),.8,at=(-.2,.0,1.1)); [light('AREA',(q,TVY-.03+.06,TVZ+z),14,(1,.34,.08),.5,at=(q*1.6,2.4,TVZ+z*2)) for q,z in ((-.95,0),(.95,0),(0,.62))]
    sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.05,.06,.09,1) if not day else (.5,.6,.75,1); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.25
    return tex
# ---------------- people ----------------
def rotto(a,b):
    a,b=n1(a),n1(b); v=np.cross(a,b); c=a@b; K=A([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c+1e-9)
def Ry(a): c,s=math.cos(a),math.sin(a); return A([[c,0,s],[0,1,0],[-s,0,c]])
def Rx(a): c,s=math.cos(a),math.sin(a); return A([[1,0,0],[0,c,-s],[0,s,c]])
def Rz(a): c,s=math.cos(a),math.sin(a); return A([[c,-s,0],[s,c,0],[0,0,1]])
def ik(a,t,l1,l2,pole):
    d=t-a; L=min(np.linalg.norm(d),(l1+l2)*.998); u=n1(d); x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(0,l1*l1-x*x)); p=n1(pole-u*(pole@u)); return a+u*x+p*h,a+u*L
R0h=[]
for g in (1,-1):
    d=D*A([g,1,1]); z=-d; y=A([0,0,-1.]); y=n1(y-z*(y@z)); R0h.append(np.stack([np.cross(y,z),y,z],1))
class Person:
    def __init__(s,k,pos,yaw=0,scale=1.,red=0):
        z=np.load(f'p_{k}.npz'); s.P,s.T,s.idx,s.w=z['P'],z['T'],z['idx'].astype(int),z['w']; s.pos=A(pos,float); s.yaw=yaw; s.sc=scale; m=z['m']
        me=bpy.data.meshes.new('p'); n=len(s.P); me.from_pydata(B(s.P).tolist(),[],s.T.tolist()); at=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.column_stack([m[:,:3],m[:,3]]).astype(np.float32).ravel()); me.shade_smooth()
        o=s.ob=bpy.data.objects.new('p',me); bpy.context.collection.objects.link(o); q=bpy.data.materials.new('skin'); q.use_nodes=True; t=q.node_tree; b=t.nodes['Principled BSDF']; v=t.nodes.new('ShaderNodeVertexColor'); v.layer_name='Col'; t.links.new(v.outputs[0],b.inputs['Base Color']); t.links.new(v.outputs[1],b.inputs['Roughness']); b.inputs['Sheen Weight'].default_value=.25; me.materials.append(q)
        blk=mat('ph',(.015,.015,.018),.2); s.phone=box((0,0,0),(.072,.0085,.150),blk,.008); s.face=box((0,0,0),(.066,.001,.143),mat('phs',(.35,.65,1),.3,0,3.0),0); s.blade=cyl((0,0,0),(0,0,1),.011,mat('blr',(1,.05,.03),1,0,8) if red else mat('bl',(.05,.28,1),1,0,9)); s.core=cyl((0,0,0),(0,0,1),.0055,mat('bcr',(1,.62,.50),1,0,12) if red else mat('bc',(.55,.80,1),1,0,14))
    def pose(s,h,d,ghost=0,lh=None,look=None,breathe=0.,step=0.):
        """h: hand (x right, y above the chest, z forward); d: blade direction, same axes"""
        f=lambda v:A([v[0],v[1],-v[2]],float); h,d=f(h),n1(f(d)); J2={}
        tw=np.clip(-h[0]*.9,-.45,.45); lean=-.10+.10*np.clip(h[1],-.5,.5)-.10*max(0,-h[2]-.3); drop=.018+.03*abs(tw)+.02*breathe; pel=A([h[0]*.12,.955-drop,-.02-.10*step]); RP=Ry(tw*.35); RC=Ry(tw)@Rx(lean); M=[None]*20; O=[None]*20; rest=lambda i:J[i]
        P={3:pel,2:pel+RP@Rx(lean*.5)@(J[2]-J[3])}; P[1]=P[2]+RC@(J[1]-J[2]); P[0]=P[1]+Ry(tw*.3)@Rx(lean*.4)@(J[0]-J[1]); P[4]=P[1]+RC@(J[4]-J[1]); P[7]=P[1]+RC@(J[7]-J[1]); P[10]=pel+RP@(J[10]-J[3]); P[13]=pel+RP@(J[13]-J[3])
        P[4]=P[4]+A([0,max(0,h[1])*.12,-max(0,-h[2]-.3)*.3])
        t=A([h[0],1.31+h[1],h[2]]); P[5],P[6]=ik(P[4],t,.30,.28,A([.55,-1,.35]))
        l=f(lh) if lh is not None else A([-.34,-.36,-.10]); P[8],P[9]=ik(P[7],A([l[0],1.31+l[1],l[2]]),.30,.28,A([-.6,-.8,.5]))
        for hp,kn,an,x,z,px in ((10,11,12,.19,.10,.15),(13,14,15,-.17,-.20-.12*step,-.15)): P[kn],P[an]=ik(P[hp],A([x,.075,z]),.4501,.4502,A([px,0,-1.]))
        base={0:RP,1:RC,2:Ry(tw*.3)@Rx(lean*.4),3:RC,6:RC}
        for i,(a,b) in enumerate(STICKS):
            r0=J[b]-J[a]; Q=base.get(i); par=RC if i in(4,5,7,8) else RP
            if Q is None: Q=rotto(par@r0,P[b]-P[a])@par
            M[i]=Q; O[i]=(J[a],P[a])
        fore=n1(P[5]-P[6]); y=n1(d-fore*0); z=n1(fore-y*(fore@y)); RH=np.stack([np.cross(y,z),y,z],1); R1=RH@R0h[0].T; M[15]=R1; O[15]=(J[6],P[6])
        M[16]=M[8]; O[16]=(J[9],P[9]); 
        for i,an,ya in ((17,12,.0),(18,15,.12)): M[i]=Ry(ya-(.25 if i==17 else 0)); O[i]=(J[an],P[an])
        yaw,pit=(look if look is not None else (0,0)); M[19]=Ry(yaw)@Rx(pit); O[19]=(J[0],P[0])
        Ms=np.stack(M); a=np.stack([o[0] for o in O]); b=np.stack([o[1] for o in O]); V=np.zeros_like(s.P)
        for k in range(4):
            i=s.idx[:,k]; V+=s.w[:,k:k+1]*(np.einsum('nij,nj->ni',Ms[i],s.P-a[i])+b[i])
        G=Ry(s.yaw)*s.sc; V=V@G.T+s.pos; s.ob.data.vertices.foreach_set('co',B(V).astype(np.float32).ravel()); s.ob.data.update()
        # the phone sits in the fist, its long side along the blade
        import sculpt; g=P[6]-n1(P[6]-P[5])*0+RH@A([0,0,-.052]); w2=lambda p:Vector(B(G@p+s.pos)); X=RH[:,2]; N=RH[:,0]
        R=np.stack([B(G@n1(X)),B(G@n1(N)),B(G@y)],1)/s.sc; from mathutils import Matrix
        def put(o,p,S=(1,1,1)): o.matrix_world=Matrix.Translation(w2(p))@Matrix(R.tolist()).to_4x4()@Matrix.Diagonal((*S,1))
        c=g+y*.045; put(s.phone,c); put(s.face,c+N*.0047)
        s.tip=w2(g+y*1.05); s.top=w2(g+y*.125); s.dir=y
        for o,r in ((s.blade,1),(s.core,1)):
            o.hide_render=ghost<=.01
            if ghost>.01: put(o,g+y*(.125+.46*ghost),(1,1,.92*ghost))
def camera(loc,at,lens=24,focus=None,fstop=2.2,roll=0):
    if not sc.camera: c=bpy.data.cameras.new('c'); sc.camera=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(sc.camera); c.sensor_fit='VERTICAL'; c.sensor_height=24
    o=sc.camera; o.location=loc; q=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.rotation_euler=q; o.rotation_euler.rotate_axis('Z',roll); o.data.lens=lens; o.data.dof.use_dof=True; o.data.dof.focus_distance=focus or (Vector(at)-Vector(loc)).length; o.data.dof.aperture_fstop=fstop
