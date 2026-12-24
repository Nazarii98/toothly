"""Preview renders of the GLB with Blender (bpy). usage: render.py model.glb outdir [views]"""
import bpy,sys,math,os,time
from mathutils import Vector,Euler
glb,out=sys.argv[1:3]; want=sys.argv[3].split(',') if len(sys.argv)>3 else None; RES=int(os.environ.get('RES',1100))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glb); O=bpy.data.objects; sc=bpy.context.scene
for m in bpy.data.materials:
    nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    if not b.inputs['Base Color'].is_linked:
        a=nt.nodes.new('ShaderNodeVertexColor'); a.layer_name=O['tooth_11'].data.color_attributes[0].name; nt.links.new(a.outputs[0],b.inputs['Base Color'])
    en=m.name=='enamel'; b.inputs['Roughness'].default_value=.24 if en else .36
sc.render.engine='CYCLES'; sc.cycles.samples=40; sc.cycles.use_denoising=True; sc.render.threads_mode='FIXED'; sc.render.threads=4
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.8,.88,1); w.node_tree.nodes['Background'].inputs[1].default_value=.45
sc.view_settings.view_transform='Standard'; sc.render.resolution_x=RES; sc.render.resolution_y=int(RES*.72); sc.render.film_transparent=False
def area(p,e,s):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=s; o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=p; o.rotation_euler=(Vector((0,0,0))-Vector(p)).to_track_quat('-Z','Y').to_euler(); return o
# blender axes: x right, -y toward viewer, z up
K=[area((-90,-150,110),190000,60),area((130,-120,30),70000,80),area((0,60,150),60000,80)]
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.lens=85
def view(n,pos,tgt,op=0,hide=(),lens=85,only=None):
    if want and n not in want: return
    pos,tgt=Vector(pos),Vector(tgt); O['upper'].rotation_mode=O['lower'].rotation_mode='XYZ'
    for o in O:
        if o.type=='MESH': o.hide_render=(o.name in hide) or (only is not None and not (o.parent and o.parent.name==only))
    O['upper'].rotation_euler=O['lower'].rotation_euler=(0,0,0); O['upper'].location=O['lower'].location=(0,0,0)
    if op:   # hinge behind the last molars
        h=Vector((0,38,4))
        for nme,a in(('lower',-op*.75),('upper',op*.25)):
            e=Euler((-math.radians(a),0,0)); O[nme].rotation_euler=e; O[nme].location=h-e.to_matrix()@h
    cam.data.lens=lens; cam.location=pos; cam.rotation_euler=(tgt-pos).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=f'{out}/{n}.png'; t=time.time(); bpy.ops.render.render(write_still=True); print(n,round(time.time()-t,1),'s')
view('front',(0,-175,10),(0,0,2))
view('open34',(-90,-165,42),(-1,2,-3),24,lens=70)
def flip(on):   # light the palate from below
    for l,z in zip(K,(110,30,150)): l.location.z=-z if on else z; l.rotation_euler=(-l.location).to_track_quat('-Z','Y').to_euler()
flip(True); view('upper',(0,-30,-190),(0,3,2),only='upper',lens=80); flip(False)
view('lower',(0,-50,185),(0,3,0),only='lower',lens=80)
view('molars',(-5,-50,62),(-21,10,-2),only='lower',lens=80)
view('closeup',(-60,-95,14),(-9,-18,1),lens=125)
view('sockets',(0,-70,180),(0,3,0),only='lower',hide=('tooth_36','tooth_41','tooth_44'),lens=80)
view('back',(60,150,90),(0,5,4),only='upper',lens=70)
