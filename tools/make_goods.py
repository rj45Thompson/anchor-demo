# Mick's goods in Blender: blender --background --python tools/make_goods.py -- <out dir>
import bpy, bmesh, math, sys, os
from mathutils import Vector
OUT = sys.argv[sys.argv.index('--') + 1]; os.makedirs(OUT, exist_ok=True)
def mat(name, col, met=0.0, rough=0.5, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = met; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0.4
    return m
def finish(o, m, bev=0.012, smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if bev:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bev; md.segments = 2; md.limit_method = 'ANGLE'; bpy.ops.object.modifier_apply(modifier='b')
    if smooth: bpy.ops.object.shade_smooth()
    o.select_set(False); return o
def box(n, s, loc, m, bev=0.012, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object; o.name = n; o.scale = [x / 2 for x in s]; bpy.ops.object.transform_apply(scale=True); return finish(o, m, bev)
def cyl(n, r, d, loc, m, rot=(0, 0, 0), v=24, bev=0.008):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, vertices=v, location=loc, rotation=rot); o = bpy.context.object; o.name = n; return finish(o, m, bev)
def tor(n, R, r, loc, m, rot=(0, 0, 0), s=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=16, minor_segments=7, location=loc, rotation=rot); o = bpy.context.object; o.name = n; o.scale = s; bpy.ops.object.transform_apply(scale=True); return finish(o, m, 0)
def sph(n, r, loc, m, s=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=14, ring_count=8, location=loc); o = bpy.context.object; o.name = n; o.scale = s; bpy.ops.object.transform_apply(scale=True); return finish(o, m, 0)
def prism(n, pts, depth, loc, m, bev=0.014):   # a side profile pushed out sideways (profile in x,y; depth along z)
    me = bpy.data.meshes.new(n); bm = bmesh.new(); vs = [bm.verts.new((x, y, 0)) for x, y in pts]; f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, depth), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(n, me); bpy.context.collection.objects.link(o); o.location = loc; return finish(o, m, bev)
def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name
    # put the item on y(up in glTF)=0: origin at the bottom centre
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY'); o.location.z -= min((o.matrix_world @ Vector(c)).z for c in o.bound_box); bpy.ops.object.transform_apply(location=True); return o
def export(o, name):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True)
    print(name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons))
    bpy.data.objects.remove(o, do_unlink=True)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

# 1 knuckles: standing up, the four holes face the player, daylight through each
reset(); brass = mat('brass', (1.0, 0.78, 0.25), 0.85, 0.28, (0.35, 0.22, 0.02)); P = []
for i in range(4): P.append(tor('r%d' % i, 0.085, 0.03, ((i - 1.5) * 0.2, 0, 0.17), brass, (math.pi / 2, 0, 0)))
P.append(box('palm', (0.84, 0.1, 0.07), (0, 0, 0.035), brass, 0.02))
for i in range(4): P.append(sph('stud%d' % i, 0.026, ((i - 1.5) * 0.2, 0, 0.29), brass))
for i in (-0.3, 0.3): P.append(box('post%d' % (i > 0), (0.05, 0.1, 0.1), (i, 0, 0.08), brass, 0.015))
o = join(P, 'knuckles'); o.rotation_euler.x = math.radians(-12); bpy.ops.object.transform_apply(rotation=True); export(o, 'knuckles')
# 2 boots: a pair, the front one half a step ahead, turned about 35 degrees; laces and a heel
reset(); lea = mat('leather', (0.32, 0.17, 0.08), 0, 0.5); sole = mat('sole', (0.04, 0.035, 0.03), 0, 0.9); lace = mat('lace', (0.95, 0.9, 0.75), 0, 0.8); P = []
prof = [(-0.15, 0.06), (0.27, 0.06), (0.3, 0.12), (0.26, 0.18), (0.1, 0.21), (0.07, 0.46), (-0.12, 0.47), (-0.15, 0.14)]
for z, dx in ((-0.14, 0.0), (0.14, 0.22)):
    P.append(prism('boot', [(x + dx, y) for x, y in prof], 0.13, (0, z + 0.065, 0), lea, 0.02))
    P.append(prism('sole', [(-0.16 + dx, 0), (0.31 + dx, 0), (0.32 + dx, 0.06), (-0.16 + dx, 0.06)], 0.145, (0, z + 0.0725, 0), sole, 0.01))
    P.append(prism('heel', [(-0.16 + dx, 0.06), (-0.02 + dx, 0.06), (-0.04 + dx, 0.12), (-0.15 + dx, 0.12)], 0.13, (0, z + 0.065, 0), sole, 0.01))
    for k in range(4): P.append(box('lace', (0.17, 0.014, 0.014), (0.08 + dx, z - 0.07, 0.2 + k * 0.065), lace, 0.003))
    P.append(tor('cuff', 0.065, 0.022, (-0.02 + dx, z, 0.46), sole, (0, 0, 0)))
for p in P:
    if p.name.startswith(('boot', 'sole', 'heel')): p.rotation_euler = (math.pi / 2, 0, 0)
o = join(P, 'boots'); o.rotation_euler.z = math.radians(35); bpy.ops.object.transform_apply(rotation=True); export(o, 'boots')
# 3 dark leather jacket on a hanger: collar, lapels, zip, two pockets, sleeves hanging down
reset(); lea = mat('leather', (0.07, 0.045, 0.03), 0, 0.4); zip_ = mat('zip', (0.8, 0.8, 0.82), 0.9, 0.3); stitch = mat('stitch', (0.3, 0.2, 0.1), 0, 0.6); P = []
P.append(box('body', (0.34, 0.14, 0.46), (0, 0, 0.3), lea, 0.03))
for s_ in (-1, 1):
    P.append(box('arm', (0.1, 0.12, 0.42), (s_ * 0.235, 0, 0.27), lea, 0.03, (0, s_ * 0.06, 0)))
    P.append(box('lapel', (0.07, 0.03, 0.22), (s_ * 0.055, -0.08, 0.46), lea, 0.012, (0, 0, s_ * 0.35)))
    P.append(box('pocket', (0.09, 0.03, 0.07), (s_ * 0.1, -0.08, 0.17), stitch, 0.01))
P.append(tor('collar', 0.075, 0.035, (0, 0.0, 0.55), lea, (0, 0, 0), (1.25, 1, 1))); P.append(box('zip', (0.014, 0.145, 0.4), (0, 0, 0.29), zip_, 0.003))
P.append(cyl('hbar', 0.008, 0.34, (0, 0, 0.6), zip_, (0, math.pi / 2, 0), 8, 0)); P.append(tor('hook', 0.05, 0.006, (0, 0, 0.68), zip_, (math.pi / 2, 0, 0)))
export(join(P, 'jacket'), 'jacket')
# 4 bandage roll with a red cross
reset(); wh = mat('cloth', (0.93, 0.9, 0.8), 0, 0.9); red = mat('blue', (0.1, 0.3, 0.8), 0, 0.5); core = mat('core', (0.35, 0.27, 0.2), 0, 1); P = []
P.append(cyl('roll', 0.15, 0.2, (0, 0, 0.15), wh, (math.pi / 2, 0, 0), 32, 0.01)); P.append(cyl('core', 0.05, 0.19, (0, 0, 0.15), core, (math.pi / 2, 0, 0), 16, 0))
for y in (-0.102, 0.102):
    P.append(box('cx', (0.12, 0.008, 0.03), (0, y, 0.15), red, 0)); P.append(box('cy', (0.03, 0.008, 0.12), (0, y, 0.15), red, 0))
P.append(box('tail', (0.36, 0.17, 0.012), (0.3, 0, 0.006), wh, 0.003))
export(join(P, 'bandage'), 'bandage')
# 5 soup bowl (lathe) with broth
reset(); chi = mat('china', (0.94, 0.92, 0.86), 0, 0.25); blue = mat('blue', (0.1, 0.25, 0.55), 0, 0.4); broth = mat('broth', (0.85, 0.42, 0.08), 0, 0.15); veg = [mat('g', (0.25, 0.6, 0.15)), mat('r', (0.85, 0.2, 0.08)), mat('y', (0.9, 0.75, 0.3))]
me = bpy.data.meshes.new('bowl'); bm = bmesh.new(); prof = [(0.0, 0), (0.09, 0), (0.12, 0.02), (0.2, 0.12), (0.215, 0.17), (0.2, 0.17), (0.19, 0.13), (0.1, 0.045), (0.0, 0.04)]
vs = [bm.verts.new((x, 0, y)) for x, y in prof]; es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]; bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=20); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(me); bm.free(); bowl = bpy.data.objects.new('bowl', me); bpy.context.collection.objects.link(bowl); finish(bowl, chi, 0.004); P = [bowl]
bpy.ops.mesh.primitive_cylinder_add(radius=0.19, depth=0.01, vertices=20, location=(0, 0, 0.145)); br = bpy.context.object; finish(br, broth, 0, True); P.append(br)
P.append(tor('rim', 0.207, 0.006, (0, 0, 0.165), blue))
import random; random.seed(4)
for i in range(9):
    a = i * 2.4; r = 0.03 + (i % 3) * 0.05; P.append(sph('v%d' % i, 0.022, (math.cos(a) * r, math.sin(a) * r, 0.152), veg[i % 3], (1, 1, 0.55)))
P.append(cyl('spoon', 0.008, 0.3, (0.17, 0, 0.21), mat('silver', (0.8, 0.8, 0.82), 0.9, 0.3), (0, math.radians(55), 0), 8, 0))
export(join(P, 'soup'), 'soup')
# 6 rubber duck
reset(); yel = mat('yellow', (1.0, 0.78, 0.05), 0, 0.25); org = mat('orange', (1, 0.42, 0.05), 0, 0.4); wht = mat('white', (1, 1, 1), 0, 0.3); blk = mat('black', (0, 0, 0), 0, 0.3); P = []
P.append(sph('body', 0.16, (0, 0, 0.17), yel, (1.3, 1, 0.95))); P.append(sph('head', 0.1, (0.1, 0, 0.34), yel)); P.append(sph('tail', 0.075, (-0.19, 0, 0.24), yel, (1, 0.7, 0.6)))
P.append(sph('beak', 0.06, (0.2, 0, 0.32), org, (1.3, 1, 0.45)))
for y in (-0.06, 0.06): P.append(sph('eye', 0.02, (0.16, y, 0.37), wht)); P.append(sph('pupil', 0.011, (0.176, y * 1.05, 0.37), blk))
for y in (-0.14, 0.14): P.append(sph('wing', 0.07, (-0.02, y, 0.2), yel, (1.3, 0.45, 0.7)))
export(join(P, 'duck'), 'duck')
# 7 foam finger: a full hand, thumb and curled fingers, a thick short pointing finger, "#1" big on the palm
reset(); pink = mat('pink', (1.0, 0.25, 0.6), 0, 0.95); wht = mat('white', (1, 1, 1), 0, 0.9); P = []
P.append(box('palm', (0.4, 0.14, 0.34), (0, 0, 0.2), pink, 0.05)); P.append(box('point', (0.14, 0.14, 0.3), (0.12, 0, 0.55), pink, 0.05))
for i in range(3): P.append(box('curl%d' % i, (0.1, 0.15, 0.17), (-0.15 + i * 0.1, -0.02, 0.43), pink, 0.045))
P.append(box('thumb', (0.2, 0.13, 0.12), (-0.28, -0.02, 0.26), pink, 0.045, (0, -0.5, 0.6)))
P.append(box('cuff', (0.42, 0.17, 0.09), (0, 0, 0.04), wht, 0.03))
bpy.ops.object.text_add(location=(0, -0.085, 0.14), rotation=(math.pi / 2, 0, 0)); t = bpy.context.object; t.data.body = '#1'; t.data.size = 0.2; t.data.extrude = 0.012; t.data.align_x = 'CENTER'
bpy.ops.object.convert(target='MESH'); t = bpy.context.object; t.name = 'num'; finish(t, wht, 0, False); P.append(t)
export(join(P, 'foam'), 'foam')
