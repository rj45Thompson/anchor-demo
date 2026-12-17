# blender -b -P letters.py -- <out folder> <bone texture png> [only]
# Title lettering for DON'T MOVE: extruded, bevelled, wet bone and blood, lit and rendered in Cycles with alpha.
import bpy, sys, math
a = sys.argv[sys.argv.index('--') + 1:]
out, tex = a[0], a[1]
only = a[2] if len(a) > 2 else None
WORDS = {'dont-move': ("DON'T MOVE", 'blood'), 'freeze': ('FREEZE', 'blood'), 'now': ('NOW', 'bone'), 'you-moved': ('YOU MOVED', 'blood'),
         'waking': ("IT'S WAKING UP", 'bone'), 'leaving': ("IT'S LEAVING", 'bone'), 'above-you': ('ABOVE YOU', 'blood'),
         'it-heard-you': ('IT HEARD YOU', 'blood'), 'it-reached-you': ('IT REACHED YOU', 'blood'), 'they-got-on-you': ('THEY GOT ON YOU', 'blood')}
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.01, 0.01, 1)
def material(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    coord = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.28, 0.28, 0.28)
    img = nt.nodes.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(tex); img.projection = 'BOX'
    nt.links.new(coord.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], img.inputs['Vector'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
    mix.inputs[7].default_value = (0.5, 0.006, 0.006, 1) if kind == 'blood' else (0.95, 0.86, 0.66, 1)
    nt.links.new(img.outputs['Color'], mix.inputs[6]); nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.55; bump.inputs['Distance'].default_value = 0.08
    nt.links.new(img.outputs['Color'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Roughness'].default_value = 0.28
    bsdf.inputs['Coat Weight'].default_value = 0.9; bsdf.inputs['Coat Roughness'].default_value = 0.08
    return m
mats = {k: material(k) for k in ('blood', 'bone')}
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'
def lamp(name, loc, energy, color, size):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color; l.size = size
    o = bpy.data.objects.new(name, l); o.location = loc; sc.collection.objects.link(o)
    d = o.location.copy(); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
lamp('key', (-3, 5, 6), 560, (1, 0.88, 0.72), 4)
lamp('rim', (5, -4, 2.2), 1300, (1, 0.12, 0.08), 3)
lamp('low', (0, -6, 4), 250, (0.7, 0.75, 1), 6)
font = bpy.data.fonts.load('C:/Windows/Fonts/impact.ttf')
for key, (word, kind) in WORDS.items():
    if only and key != only: continue
    cu = bpy.data.curves.new(key, 'FONT'); cu.body = word; cu.font = font
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_character = 1.16
    cu.extrude = 0.14; cu.bevel_depth = 0.02; cu.bevel_resolution = 3; cu.offset = -0.022 if key != 'waking' else -0.006
    ob = bpy.data.objects.new(key, cu); sc.collection.objects.link(ob)
    ob.rotation_euler = (math.radians(-14), 0, 0)
    cu.materials.append(mats[kind])
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = 0.007; r.use_smooth_shade = True
    t1 = bpy.data.textures.new('big' + key, 'CLOUDS'); t1.noise_scale = 0.22
    d1 = ob.modifiers.new('d1', 'DISPLACE'); d1.texture = t1; d1.strength = 0.032; d1.mid_level = 0.55
    t2 = bpy.data.textures.new('fine' + key, 'CLOUDS'); t2.noise_scale = 0.05
    d2 = ob.modifiers.new('d2', 'DISPLACE'); d2.texture = t2; d2.strength = 0.014; d2.mid_level = 0.5
    bpy.context.view_layer.update()
    w, h = ob.dimensions.x * 1.08, ob.dimensions.y * 1.5
    cam.location = (0, 0, 10); cam.rotation_euler = (0, 0, 0)
    cam.data.ortho_scale = w
    sc.render.resolution_x = 1200; sc.render.resolution_y = max(160, int(1200 * h / w))
    sc.render.filepath = f'{out}/{key}.png'
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(ob)
    print('rendered', key)
