# 1. blender -b -P valley_bake.py   (Blender 5, CPU, 2 min): mesh.npz, light.npy, props.json beside this file (not in git)
import bpy,bmesh,sys,os,json,math
import numpy as np
D=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,D)
import importlib,layout;from layout import *
FAST='--fast' in sys.argv
TRIS=11500
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
def mesh(name,v,f):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);return o
r=10;xs=np.arange(X0,X1+1e-6,1/r);zs=np.arange(Z0,Z1+1e-6,1/r);x,z=np.meshgrid(xs,zs);H,rock,d,cd=field(x,z)
ny,nx=x.shape;V=np.stack([x,-z,H],-1).reshape(-1,3)
idx=np.arange(nx*ny).reshape(ny,nx);q=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4)
ter=mesh('terrain',V.tolist(),q.tolist())
bpy.context.view_layer.objects.active=ter;ter.select_set(True)
# keep detail where it is seen: vertex weights, less for the outer ring
vg=ter.vertex_groups.new(name='w');far=np.maximum(np.abs(x)-9.2,np.abs(z)-13.6).reshape(-1);w=np.clip(far/2.5,0,1)
for lvl in range(5):
    a=np.where((w>=lvl/5)&(w<(lvl+1)/5+(lvl==4)))[0];vg.add([int(i) for i in a],0.05+lvl*.2375,'REPLACE')
m=ter.modifiers.new('d','DECIMATE');m.ratio=TRIS/(len(q)*2);m.vertex_group='w';m.vertex_group_factor=3.0;m.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='d')
me=ter.data;print('tris',len(me.polygons),'verts',len(me.vertices))
for p in me.polygons:p.use_smooth=True
wm=bpy.data.materials.new('w');wm.use_nodes=True;wm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.5,.5,.5,1);wm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=1
wm.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
ter.data.materials.append(wm)
# proxies that only cast shade
def hof(px,pz):
    a,b,c,e=field(np.array([[px]]),np.array([[pz]]));return float(a[0,0])
P=props();out=[];HOUSES=[]
def proxy(o):
    o.visible_camera=False;o.data.materials.append(wm);return o
def ico(px,py,pz,rad,sy=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=rad,location=(px,-pz,py));o=bpy.context.object;o.scale=(1,1,sy);proxy(o)
def cone(px,py,pz,rad,h):
    bpy.ops.mesh.primitive_cone_add(radius1=rad,depth=h,location=(px,-pz,py+h/2));proxy(bpy.context.object)
MOD=os.environ.get('OGTD_MODELS') or os.path.join(D,'../../assets/models/')
def house(k,s,px,py,pz,ry,mx):          # the game's own model, one mesh per house
    bpy.ops.object.select_all(action='DESELECT');bpy.ops.import_scene.gltf(filepath=MOD+{'houseA':'house_a','houseB':'house_b'}[k]+'.glb')
    ms=[o for o in bpy.context.selected_objects if o.type=='MESH'];rest=[o for o in bpy.context.selected_objects if o.type!='MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active=ms[0]
    if len(ms)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM');bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    for q in rest: bpy.data.objects.remove(q)
    v=np.empty(len(o.data.vertices)*3,'f');o.data.vertices.foreach_get('co',v);v=v.reshape(-1,3);lo,hi=v.min(0),v.max(0);dm=hi-lo;f=min(s/dm[2],mx/max(dm[0],dm[1]))
    v=(v-np.array([(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]]))*f;c,si=math.cos(ry),math.sin(ry);v=np.stack([v[:,0]*c-v[:,1]*si+px,v[:,0]*si+v[:,1]*c-pz,v[:,2]+py],-1);o.data.vertices.foreach_set('co',v.astype('f').ravel());o.data.update()
    for m in o.data.materials:
        b=m.node_tree.nodes.get('Principled BSDF')
        if b: b.inputs['Metallic'].default_value=0;b.inputs['Roughness'].default_value=1;b.inputs['Specular IOR Level'].default_value=0;b.inputs['IOR'].default_value=1.45
    return o
def box(px,py,pz,sx,sy,sz,ry=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(px,-pz,py+sy/2),rotation=(0,0,ry));o=bpy.context.object;o.scale=(sx,sz,sy);proxy(o)
for k,s,px,pz,ry,mx in P:
    y=0 if k=='portal' else hof(px,pz)
    if k in('pine','broadleaf') and (y<-.15): continue
    out.append([k,round(s,2),round(px,2),round(y-.03,2),round(pz,2),round(ry,2),mx])
    if k=='pine': cone(px,y,pz,s*.36,s*.95)
    elif k=='broadleaf': ico(px,y+s*.62,pz,s*.42)
    elif k=='bushes': ico(px,y+.12,pz,s*.6,.7)
    elif k=='rocks': ico(px,y+.1,pz,s*.5,.8)
    elif k[:5]=='house': HOUSES.append(house(k,s,px,y-.03,pz,ry,mx))
    elif k=='portal':
        for q in(-.55,.55): box(px+q,0,pz,.32,1.,.4)
        box(px,.95,pz,1.3,.3,.4)
    elif k in('obelisk','shrine','stump'): box(px,y,pz,s*.3,s*.8,s*.3,ry)
for a,b in((-.8,-.7),(.8,-.7),(-.8,.7),(.8,.7)): cone(2.5+a,0,9.12+b,.24,1.35)
for a,b,c,e in((0,-.7,1.6,.16),(0,.7,1.6,.16),(-.8,0,.16,1.4),(.8,0,.16,1.4)): box(2.5+a,0,9.12+b,c,.55,e)
box(2.5,0,9.2,.6,1.1,.6)
json.dump(out,open(D+'/props.json','w'))
# light: sun from the lower left in portrait, warm; blue sky fill
W=bpy.data.worlds.new('w');sc.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.55,.72,1,1);W.node_tree.nodes['Background'].inputs[1].default_value=1.25
L=bpy.data.lights.new('s','SUN');L.energy=3.4;L.color=(1,.88,.66);L.angle=.035;lo=bpy.data.objects.new('s',L);sc.collection.objects.link(lo)
from mathutils import Vector
lo.rotation_euler=Vector((-9,-9,13)).to_track_quat('Z','Y').to_euler()
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=16 if FAST else 96;sc.cycles.max_bounces=4;sc.cycles.use_denoising=True
sc.view_settings.view_transform='Raw'
# vertex light for the cliffs
ca=me.color_attributes.new('lit','FLOAT_COLOR','POINT');me.color_attributes.active_color=ca
bpy.ops.object.select_all(action='DESELECT');ter.select_set(True);bpy.context.view_layer.objects.active=ter
sc.render.bake.target='VERTEX_COLORS'
bpy.ops.object.bake(type='COMBINED',target='VERTEX_COLORS')
co=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
lit=np.empty(len(me.vertices)*4,'f');me.color_attributes['lit'].data.foreach_get('color',lit);lit=lit.reshape(-1,4)
no=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',no);no=no.reshape(-1,3)
tri=np.empty(len(me.polygons)*3,'i');me.loops.foreach_get('vertex_index',tri);tri=tri.reshape(-1,3)
np.savez(D+'/mesh.npz',co=co,lit=lit,no=no,tri=tri)
# the houses: light baked in, one picture and one mesh for all three
bpy.ops.object.select_all(action='DESELECT')
for o in HOUSES: o.select_set(True)
bpy.context.view_layer.objects.active=HOUSES[0];bpy.ops.object.join();ho=bpy.context.view_layer.objects.active
m=ho.modifiers.new('w','WELD');m.merge_threshold=.002;bpy.ops.object.modifier_apply(modifier='w')
m=ho.modifiers.new('d','DECIMATE');m.ratio=min(1,3000/max(1,sum(len(p.vertices)-2 for p in ho.data.polygons)));bpy.ops.object.modifier_apply(modifier='d')
m=ho.modifiers.new('t','TRIANGULATE');bpy.ops.object.modifier_apply(modifier='t')
uv=ho.data.uv_layers.new(name='bake');uv.active=True
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.004);bpy.ops.object.mode_set(mode='OBJECT')
im=bpy.data.images.new('hb',1024,1024,float_buffer=True)
for m in ho.data.materials:
    n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n;n.select=True
sc.render.bake.target='IMAGE_TEXTURES';sc.render.bake.margin=6
bpy.ops.object.bake(type='COMBINED',target='IMAGE_TEXTURES')
a=np.empty(1024*1024*4,'f');im.pixels.foreach_get(a);hd=ho.data;uvs=np.empty(len(hd.loops)*2,'f');hd.uv_layers['bake'].data.foreach_get('uv',uvs);hv=np.empty(len(hd.vertices)*3,'f');hd.vertices.foreach_get('co',hv);hl=np.empty(len(hd.loops),'i');hd.loops.foreach_get('vertex_index',hl)
np.savez(D+'/houses.npz',img=a.reshape(1024,1024,4)[::-1],uv=uvs.reshape(-1,2),co=hv.reshape(-1,3),li=hl);print('house tris',len(hd.polygons))
ho.visible_camera=False
# light seen from above
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=Z1-Z0;c=bpy.data.objects.new('c',cam);c.location=(0,0,30);sc.collection.objects.link(c);sc.camera=c
sc.render.resolution_x=1024;sc.render.resolution_y=1265;sc.render.resolution_percentage=100;sc.cycles.samples=16 if FAST else 128
sc.render.image_settings.file_format='OPEN_EXR';sc.render.filepath=D+'/light.exr';bpy.ops.render.render(write_still=True)
im=bpy.data.images.load(D+'/light.exr');a=np.empty(1024*1265*4,'f');im.pixels.foreach_get(a);np.save(D+'/light.npy',a.reshape(1265,1024,4)[::-1,:,:3])
