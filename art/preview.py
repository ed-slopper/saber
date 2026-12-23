"""Path-traced turntable of the sculpts, to judge them in Blender: python preview.py out.png"""
import bpy,sys,os,numpy as np
TMP=os.environ.get('SCULPT_TMP','/tmp/sculpt'); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def add(name,loc,rot,only=None):
    z=np.load(f'{TMP}/{name}.npz'); P=z['P']; me=bpy.data.meshes.new(name); me.from_pydata(np.stack([P[:,0],-P[:,2],P[:,1]],1).tolist(),[],z['T'].tolist())
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); ca=me.color_attributes.new('c','FLOAT_COLOR','POINT'); m=z['m']; ca.data.foreach_set('color',np.column_stack([m[:,:3],m[:,6]]).astype(np.float32).ravel())
    ra=me.color_attributes.new('r','FLOAT_COLOR','POINT'); ra.data.foreach_set('color',np.column_stack([m[:,3],m[:,4],m[:,6],m[:,6]]).astype(np.float32).ravel())
    ob=bpy.data.objects.new(name,me); ob.location=loc; ob.rotation_euler=(0,0,rot); sc.collection.objects.link(ob)
    mt=bpy.data.materials.new(name); mt.use_nodes=True; nt=mt.node_tree; b=nt.nodes['Principled BSDF']; c=nt.nodes.new('ShaderNodeVertexColor'); c.layer_name='c'; r=nt.nodes.new('ShaderNodeVertexColor'); r.layer_name='r'; sp=nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(c.outputs[0],b.inputs['Base Color']); nt.links.new(r.outputs[0],sp.inputs[0]); nt.links.new(sp.outputs[0],b.inputs['Roughness']); nt.links.new(sp.outputs[1],b.inputs['Metallic']); nt.links.new(c.outputs[0],b.inputs['Emission Color']); nt.links.new(sp.outputs[2],b.inputs['Emission Strength']); me.materials.append(mt)
for i,(c,r) in enumerate((('w',3.5),('w',.5),('d',3.5),('d',.5))):
    for p in ('body','head'): add(f'{c}_{p}',(i*1.25,0,0),r)
for i,c in enumerate('wd'): add(f'{c}_fist',(1.2+i*2.5,-.6,1.85),2.6)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.25,.3,.4,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
for loc,col,e in (((-2,-4,4),(1,.9,.8),350),((4,4,4),(.4,.6,1),500)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=2; l.color=col; o=bpy.data.objects.new('l',l); o.location=loc; sc.collection.objects.link(o); import mathutils; o.rotation_euler=(mathutils.Vector((1.9,0,1))-o.location).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=5.1; o=bpy.data.objects.new('c',cam); o.location=(1.88,-6,.95); o.rotation_euler=(1.5708,0,0); sc.collection.objects.link(o); sc.camera=o
sc.render.engine='CYCLES'; sc.cycles.samples=20; sc.cycles.use_denoising=False; sc.render.resolution_x=1700; sc.render.resolution_y=740; sc.render.filepath=os.path.abspath(sys.argv[1]); bpy.ops.render.render(write_still=True)
