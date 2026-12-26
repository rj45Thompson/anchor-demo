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
import random
from mathutils.bvhtree import BVHTree
def bake_ao(o, strength=0.75, tint=(1, 1, 1)):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bm.normal_update(); tree = BVHTree.FromBMesh(bm); rnd = random.Random(7)
    ao = {}
    for v in bm.verts:
        n = v.normal.normalized(); hit = 0
        for _ in range(28):
            d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
            if d.dot(n) < 0: d = -d
            if tree.ray_cast(v.co + n * 0.004, d, 0.22)[0] is not None: hit += 1
        ao[v.index] = 1 - strength * hit / 28
    if 'AO' in me.color_attributes: me.color_attributes.remove(me.color_attributes['AO'])
    ca = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); 
    for i, v in enumerate(me.vertices): k = ao[i]; ca.data[i].color = (k * tint[0], k * tint[1], k * tint[2], 1)
    me.color_attributes.active_color = ca; bm.free()
def export(o, name):
    bake_ao(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_vertex_color='ACTIVE')
    print(name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons))
    bpy.data.objects.remove(o, do_unlink=True)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

# 1 knuckles: ONE solid piece, four round holes, metal between the holes as thick as the holes are wide, flat face, a curved palm piece below
reset(); brass = mat('brass', (0.95, 0.72, 0.22), 0.8, 0.45); dark = mat('wornbrass', (0.5, 0.33, 0.08), 0.8, 0.55)
body = box('slab', (1.22, 0.12, 0.3), (0, 0, 0.55), brass, 0.03)
for i in range(4):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.075, depth=0.4, vertices=20, location=((i - 1.5) * 0.3, 0, 0.55), rotation=(math.pi / 2, 0, 0)); c = bpy.context.object
    md = body.modifiers.new('h', 'BOOLEAN'); md.object = c; md.operation = 'DIFFERENCE'; bpy.context.view_layer.objects.active = body; bpy.ops.object.modifier_apply(modifier='h'); bpy.data.objects.remove(c, do_unlink=True)
bpy.ops.mesh.primitive_cylinder_add(radius=0.7, depth=0.12, vertices=40, location=(0, 0, 0.9), rotation=(math.pi / 2, 0, 0)); ring = bpy.context.object
bpy.ops.mesh.primitive_cylinder_add(radius=0.6, depth=0.3, vertices=40, location=(0, 0, 0.9), rotation=(math.pi / 2, 0, 0)); cut = bpy.context.object
bpy.ops.mesh.primitive_cube_add(location=(0, 0, 1.7)); cap = bpy.context.object; cap.scale = (2, 1, 1.25)   # removes everything above z 0.45
for o_, op in ((cut, 'DIFFERENCE'), (cap, 'DIFFERENCE')):
    md = ring.modifiers.new('m', 'BOOLEAN'); md.object = o_; md.operation = op; bpy.context.view_layer.objects.active = ring; bpy.ops.object.modifier_apply(modifier='m')
bpy.data.objects.remove(cut, do_unlink=True); bpy.data.objects.remove(cap, do_unlink=True)
ring.name = 'palm'; finish(ring, dark, 0.02)
for o_ in (body,): o_.data.materials.clear(); o_.data.materials.append(brass)
humps = []
for i in range(4):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.14, depth=0.12, vertices=20, location=((i - 1.5) * 0.3, 0, 0.62), rotation=(math.pi / 2, 0, 0)); h = bpy.context.object; h.name = 'hump'; finish(h, brass, 0.012); humps.append(h)
o = join([body, ring] + humps, 'knuckles'); o.scale.z = 1.45; bpy.ops.object.transform_apply(scale=True); o.rotation_euler.x = math.radians(-14); export(o, 'knuckles')
# 2 boots: a pair side by side with a gap, three-quarter front, toe cap, laces lying on the boot, sole with heel
reset(); lea = mat('leather', (0.3, 0.16, 0.07), 0, 0.85); cap = mat('cap', (0.2, 0.1, 0.045), 0, 0.8); sole = mat('sole', (0.04, 0.035, 0.03), 0, 0.95); lace = mat('lace', (0.95, 0.9, 0.75), 0, 0.9); P = []
prof = [(-0.15, 0.06), (0.27, 0.06), (0.3, 0.12), (0.26, 0.18), (0.1, 0.21), (0.07, 0.46), (-0.12, 0.47), (-0.15, 0.14)]
for z in (-0.17, 0.17):
    for nm, pts, dep, mt, bv in (('boot', prof, 0.15, lea, 0.02), ('sole', [(-0.16, 0), (0.31, 0), (0.32, 0.06), (-0.16, 0.06)], 0.165, sole, 0.01), ('heel', [(-0.16, 0.06), (-0.02, 0.06), (-0.04, 0.12), (-0.15, 0.12)], 0.15, sole, 0.01)):
        q = prism(nm, pts, dep, (0, z + dep / 2, 0), mt, bv); q.rotation_euler = (math.pi / 2, 0, 0); P.append(q)
    for k in range(4): P.append(box('lace', (0.016, 0.12, 0.014), (0.094 - k * 0.003 + 0.0, z, 0.24 + k * 0.055), lace, 0.004))
    P.append(sph('toe', 0.1, (0.2, z, 0.14), cap, (1.1, 0.8, 0.7)))
    P.append(tor('cuff', 0.07, 0.022, (-0.025, z, 0.46), sole, (0, 0, 0), (1, 1.05, 1)))
o = join(P, 'boots'); o.rotation_euler.z = math.radians(-55); export(o, 'boots')

# 2b one boot for the hero's foot (toe along +x, standing on the ground), no rotation
reset(); lea = mat('leather', (0.3, 0.16, 0.07), 0, 0.85); cap = mat('cap', (0.2, 0.1, 0.045), 0, 0.8); sole = mat('sole', (0.04, 0.035, 0.03), 0, 0.95); lace = mat('lace', (0.95, 0.9, 0.75), 0, 0.9); P = []
prof = [(-0.15, 0.06), (0.27, 0.06), (0.3, 0.12), (0.26, 0.18), (0.1, 0.21), (0.07, 0.46), (-0.12, 0.47), (-0.15, 0.14)]
for nm, pts, dep, mt, bv in (('boot', prof, 0.15, lea, 0.02), ('sole', [(-0.16, 0), (0.31, 0), (0.32, 0.06), (-0.16, 0.06)], 0.165, sole, 0.01), ('heel', [(-0.16, 0.06), (-0.02, 0.06), (-0.04, 0.12), (-0.15, 0.12)], 0.15, sole, 0.01)):
    q = prism(nm, pts, dep, (0, dep / 2, 0), mt, bv); q.rotation_euler = (math.pi / 2, 0, 0); P.append(q)
for k in range(4): P.append(box('lace', (0.016, 0.12, 0.014), (0.094 - k * 0.003, 0, 0.24 + k * 0.055), lace, 0.004))
P.append(sph('toe', 0.1, (0.2, 0, 0.14), cap, (1.1, 0.8, 0.7))); P.append(tor('cuff', 0.07, 0.022, (-0.025, 0, 0.46), sole))
export(join(P, 'boot1'), 'boot1')
# 3 dark leather jacket: sloping shoulders into close, slightly bent sleeves, narrow waist, wide folded lapels with a white shirt line, a hook at the top
reset(); lea = mat('leather', (0.085, 0.05, 0.03), 0, 0.8); zip_ = mat('zip', (0.7, 0.7, 0.72), 0.8, 0.45); shirt = mat('shirt', (0.9, 0.88, 0.8), 0, 0.9); lin = mat('lining', (0.55, 0.45, 0.35), 0, 0.9); P = []
out = [(-0.14, 0.0), (0.14, 0.0), (0.155, 0.2), (0.215, 0.02), (0.275, 0.05), (0.265, 0.3), (0.2, 0.47), (0.08, 0.52), (-0.08, 0.52), (-0.2, 0.47), (-0.265, 0.3), (-0.275, 0.05), (-0.215, 0.02), (-0.155, 0.2)]
q = prism('jacket', out, 0.13, (0, 0.065, 0), lea, 0.025); q.rotation_euler = (math.pi / 2, 0, 0); P.append(q)
P.append(box('shirt', (0.09, 0.02, 0.3), (0, -0.07, 0.38), shirt, 0.004, (0, 0, 0)))
for s_ in (-1, 1):
    P.append(box('lapel', (0.1, 0.03, 0.3), (s_ * 0.08, -0.075, 0.37), lea, 0.012, (0, s_ * 0.0, s_ * 0.33)))
    P.append(box('lapelfold', (0.012, 0.034, 0.3), (s_ * 0.045, -0.078, 0.38), lin, 0.002, (0, 0, s_ * 0.33)))
    P.append(box('pocket', (0.1, 0.012, 0.012), (s_ * 0.09, -0.07, 0.19), zip_, 0.002))
P.append(tor('collar', 0.07, 0.03, (0, 0.0, 0.52), lea, (0, 0, 0), (1.3, 1, 1)))
P.append(box('zip', (0.012, 0.13, 0.28), (0, 0, 0.14), zip_, 0.002)); P.append(tor('hook', 0.045, 0.007, (0, 0, 0.6), zip_, (math.pi / 2, 0, 0)))
export(join(P, 'jacket'), 'jacket')
# 4 bandage: a tin of sticking plasters (a blue tin with a big plaster on its front, the lid ajar) and one plaster lying out on the counter: beige strip, white pad: nobody mistakes it; no cross, no plus
reset(); tin = mat('tin', (0.2, 0.42, 0.78), 0.2, 0.55); lid = mat('lid', (0.28, 0.5, 0.85), 0.2, 0.5); beige = mat('beige', (0.93, 0.74, 0.55), 0, 0.85); pad = mat('pad', (0.98, 0.96, 0.92), 0, 0.95); dot = mat('dot', (0.75, 0.55, 0.4), 0, 0.9); P = []
P.append(box('tin', (0.36, 0.2, 0.17), (0, 0, 0.085), tin, 0.015))
P.append(box('lid', (0.37, 0.21, 0.04), (0.0, 0.0, 0.19), lid, 0.012, (0.0, -0.18, 0.0)))   # the lid a little open
for sy in (-1, 1): P.append(box('plaster%d' % sy, (0.3, 0.012, 0.1), (0, sy * 0.104, 0.09), beige, 0.012)); P.append(box('padfront%d' % sy, (0.1, 0.014, 0.085), (0, sy * 0.108, 0.09), pad, 0.008))
P.append(box('toplaster', (0.34, 0.11, 0.012), (0, 0.0, 0.214), beige, 0.01)); P.append(box('toppad', (0.12, 0.09, 0.016), (0, 0.0, 0.218), pad, 0.006))
for xx in (-0.13, -0.1, 0.1, 0.13): P.append(sph('tophole', 0.009, (xx, 0.0, 0.222), dot, (1, 1, 0.5)))
P.append(box('loose', (0.34, 0.09, 0.012), (0.34, -0.14, 0.007), beige, 0.01, (0, 0, 0.1))); P.append(box('loosepad', (0.1, 0.075, 0.015), (0.34, -0.14, 0.012), pad, 0.006, (0, 0, 0.1)))
for xx in (0.215, 0.255, 0.425, 0.465): P.append(sph('lhole', 0.008, (xx, -0.14, 0.013), dot, (1, 1, 0.5)))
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
reset(); pink = mat('pink', (1.0, 0.25, 0.6), 0, 1.0); wht = mat('white', (1, 1, 1), 0, 0.9); P = []
P.append(box('palm', (0.4, 0.14, 0.34), (0, 0, 0.2), pink, 0.05)); P.append(box('point', (0.14, 0.14, 0.3), (0.12, 0, 0.55), pink, 0.05))
for i in range(3): P.append(box('curl%d' % i, (0.1, 0.15, 0.17), (-0.15 + i * 0.1, -0.02, 0.43), pink, 0.045))
P.append(box('thumb', (0.2, 0.13, 0.12), (-0.28, -0.02, 0.26), pink, 0.045, (0, -0.5, 0.6)))
P.append(box('cuff', (0.42, 0.17, 0.09), (0, 0, 0.04), wht, 0.03))
bpy.ops.object.text_add(location=(0, -0.085, 0.14), rotation=(math.pi / 2, 0, 0)); t = bpy.context.object; t.data.body = '#1'; t.data.size = 0.2; t.data.extrude = 0.012; t.data.align_x = 'CENTER'
bpy.ops.object.convert(target='MESH'); t = bpy.context.object; t.name = 'num'; finish(t, wht, 0, False); P.append(t)
export(join(P, 'foam'), 'foam')
