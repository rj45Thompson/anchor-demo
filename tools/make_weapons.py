# Street weapons for the brawler in Blender (three wear stages each): blender --background --python tools/make_weapons.py -- <out dir>
# Models run along +Y (glTF) from the grip at y=0 to y~1.0; the game scales them with PROP_SIZE. Stage 0 = fresh, _1 = worn, _2 = nearly broken.
import bpy, bmesh, math, sys, os
HELP = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make_goods.py'), encoding='utf8').read().split('# 1 knuckles')[0]
exec(HELP)   # the same helpers (mat, box, cyl, tor, sph, prism, join, export, reset)
def vcol(r, g, b): return (r, g, b)
def rot(a): return (math.radians(a[0]), math.radians(a[1]), math.radians(a[2]))

# ---------- the pipe: stage 0 is the existing pipe.glb; here the worn and the nearly broken one
def pipe(stage):
    reset(); steel = mat('steel', (0.36, 0.2, 0.09), 0.5, 0.55); rust = mat('rust', (0.28, 0.12, 0.05), 0.2, 0.9); dark = mat('dark', (0.14, 0.09, 0.06), 0.5, 0.7); cap = mat('cap', (0.78, 0.58, 0.2), 0.7, 0.45); P = []
    L = 1.0 if stage == 1 else 0.82
    if stage == 1: P.append(cyl('tube', 0.052, L, (0, 0, L / 2), steel, (0, 0, 0), 16, 0.004))
    else:   # bent in the middle: two pieces at an angle
        P.append(cyl('tubeA', 0.052, 0.42, (0, 0, 0.21), steel, (0, 0, 0), 16, 0.004)); P.append(cyl('tubeB', 0.052, 0.42, (0.075, 0, 0.62), steel, rot((0, 10, 0)), 16, 0.004))
    P.append(cyl('cap', 0.058, 0.09, (0, 0, L - 0.03 if stage == 1 else 0.8), cap, (0, 0, 0), 16, 0.004))
    for i, z in enumerate((0.25, 0.55, 0.78)):   # rust patches
        P.append(sph('rust%d' % i, 0.06, (0.03, -0.012, z if stage == 1 else z * 0.82), rust, (1, 0.45, 2.0)))
    for i, z in enumerate((0.38, 0.66) if stage == 1 else (0.3, 0.5, 0.7)):   # dents
        P.append(sph('dent%d' % i, 0.05, (-0.045, 0, z), dark, (0.5, 0.8, 1.2)))
    if stage == 2: P.append(sph('flat', 0.07, (0.0, 0, 0.8), dark, (1.1, 0.5, 0.35)))   # the end is flattened
    export(join(P, 'pipe_%d' % stage), 'pipe_%d' % stage)

# ---------- the bottle: held by the neck (y 0..0.35), the body is the business end
def bottle(stage):
    reset(); glass = mat('glass', (0.35, 0.18, 0.06), 0.1, 0.2); shine = mat('shine', (0.95, 0.8, 0.55), 0.0, 0.2); lab = mat('label', (0.92, 0.88, 0.7), 0, 0.9); cork = mat('cap', (0.8, 0.65, 0.2), 0.6, 0.4); white = mat('crack', (0.95, 0.93, 0.85), 0, 0.3); red = mat('lbl', (0.7, 0.12, 0.1), 0, 0.8); P = []
    # a beer bottle: held by the neck, long and slim, brown glass, a label with a red band
    P.append(cyl('neck', 0.038, 0.42, (0, 0, 0.21), glass, (0, 0, 0), 16, 0.004)); P.append(cyl('lip', 0.05, 0.05, (0, 0, 0.02), cork, (0, 0, 0), 16, 0.004))
    P.append(cyl('shoulder', 0.075, 0.12, (0, 0, 0.45), glass, (0, 0, 0), 16, 0.01))
    top = 1.0 if stage < 2 else 0.72
    P.append(cyl('body', 0.105, top - 0.5, (0, 0, 0.5 + (top - 0.5) / 2), glass, (0, 0, 0), 20, 0.01))
    if stage < 2:
        P.append(cyl('label', 0.108, 0.2, (0, 0, 0.68), lab, (0, 0, 0), 20, 0.002)); P.append(cyl('band', 0.11, 0.05, (0, 0, 0.68), red, (0, 0, 0), 20, 0.002)); P.append(box('gleam', (0.018, 0.01, 0.36), (-0.065, -0.1, 0.76), shine, 0.004))
    if stage == 1:   # cracks: thin pale lines across the body
        for k, (z, a_) in enumerate(((0.58, 25), (0.84, -35), (0.92, 60))): P.append(box('crack%d' % k, (0.012, 0.012, 0.18), (0.04, -0.104, z), white, 0.002, rot((0, 0, a_))))
        P.append(box('crackb', (0.01, 0.01, 0.28), (-0.03, -0.106, 0.64), white, 0.002, rot((20, 0, 8))))
    if stage == 2:   # the broken end: a ring of glass teeth
        for k in range(9):
            a = k * 2 * math.pi / 9; h = 0.07 + 0.05 * (k % 3)
            bpy.ops.mesh.primitive_cone_add(radius1=0.035, radius2=0.0, depth=h, vertices=4, location=(0.085 * math.cos(a), 0.085 * math.sin(a), top + h / 2 - 0.02), rotation=(0.25 * math.sin(a), -0.25 * math.cos(a), 0)); t = bpy.context.object; t.name = 'tooth%d' % k; finish(t, glass, 0.0); P.append(t)
        P.append(box('crackc', (0.012, 0.012, 0.2), (0.05, -0.102, 0.58), white, 0.002, rot((0, 0, 15))))
    export(join(P, 'bottle' if stage == 0 else 'bottle_%d' % stage), 'bottle' if stage == 0 else 'bottle_%d' % stage)

# ---------- the bin lid: a handle at the grip, a round lid on edge above it
def binlid(stage):
    reset(); zinc = mat('zinc', (0.62, 0.66, 0.68), 0.8, 0.45); rim = mat('rim', (0.45, 0.49, 0.52), 0.8, 0.5); dark = mat('dent', (0.25, 0.27, 0.3), 0.6, 0.7); rust = mat('rust', (0.42, 0.2, 0.09), 0.3, 0.9); P = []
    P.append(cyl('handle', 0.03, 0.26, (0, 0, 0.13), rim, (0, 0, 0), 12, 0.004))
    sx = 1.0 if stage == 0 else 0.93 if stage == 1 else 0.8
    tilt = 0 if stage == 0 else 6 if stage == 1 else 20
    lid = cyl('lid', 0.4, 0.035, (0, 0, 0.62), zinc, rot((90, 0, 0)), 40, 0.006); lid.scale = (sx, 1, 1); lid.rotation_euler[1] = math.radians(tilt)
    P.append(lid)
    r = tor('rim', 0.4, 0.028, (0, 0, 0.62), rim, rot((90, 0, 0)), (sx, 1, 1)); r.rotation_euler[1] = math.radians(tilt); P.append(r)
    P.append(sph('boss', 0.085, (0, -0.03, 0.62), rim, (1, 0.35, 1)))
    if stage >= 1:
        for k, (x, z, s) in enumerate(((0.16, 0.8, 0.09), (-0.2, 0.52, 0.11), (0.05, 0.38, 0.07))): P.append(sph('dent%d' % k, s, (x * sx, -0.03, z), dark, (1, 0.3, 1)))
    if stage == 2:
        for k, (x, z) in enumerate(((0.25, 0.62), (-0.26, 0.74), (0.0, 0.92))): P.append(sph('rust%d' % k, 0.09, (x * sx, -0.034, z), rust, (1.2, 0.25, 0.7)))
        P.append(box('fold', (0.5, 0.03, 0.09), (0.12, -0.035, 0.4), dark, 0.004, rot((0, 14, 0))))   # a fold across the lid
    export(join(P, 'binlid' if stage == 0 else 'binlid_%d' % stage), 'binlid' if stage == 0 else 'binlid_%d' % stage)

# ---------- the street sign: a pole with a plate on top
def sign(stage):
    reset(); pole = mat('pole', (0.42, 0.44, 0.48), 0.8, 0.45); green = mat('plate', (0.07, 0.42, 0.28), 0.2, 0.55); white = mat('stripe', (0.93, 0.93, 0.88), 0, 0.5); dark = mat('dent', (0.14, 0.2, 0.17), 0.3, 0.8); rust = mat('rust', (0.4, 0.2, 0.1), 0.3, 0.9); P = []
    plen = 1.0 if stage < 2 else 0.78
    P.append(cyl('pole', 0.028, plen, (0, 0, plen / 2), pole, (0, 0, 0), 12, 0.003))
    if stage == 2: P.append(cyl('stump', 0.03, 0.12, (0.045, 0, plen + 0.03), pole, rot((0, 40, 0)), 12, 0.003))   # the top snapped and hangs
    ang = 0 if stage == 0 else 10 if stage == 1 else 38
    pl = box('plate', (0.46, 0.035, 0.3), (0.0, -0.045, 0.82 if stage < 2 else 0.7), green, 0.01, rot((0, ang, 0))); P.append(pl)
    st = box('stripe', (0.38, 0.037, 0.045), (0.0, -0.047, 0.82 if stage < 2 else 0.7), white, 0.004, rot((0, ang, 0))); P.append(st)
    if stage >= 1:
        for k, (x, z) in enumerate(((0.12, 0.88), (-0.15, 0.76))): P.append(sph('dent%d' % k, 0.05, (x, -0.065, z + (0 if stage < 2 else -0.12)), dark, (1, 0.3, 0.8)))
    if stage == 2:
        for k, (x, z) in enumerate(((0.0, 0.64), (0.14, 0.34))): P.append(sph('rust%d' % k, 0.05, (x, -0.04, z), rust, (1, 0.4, 1.3)))
    export(join(P, 'sign' if stage == 0 else 'sign_%d' % stage), 'sign' if stage == 0 else 'sign_%d' % stage)

for s in (1, 2): pipe(s)
for s in (0, 1, 2): bottle(s); binlid(s); sign(s)
