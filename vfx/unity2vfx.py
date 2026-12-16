#!/usr/bin/env python3
"""unity2vfx.py - convert a Unity Shuriken particle prefab into the JSON vfx/shuriken.js plays. No Unity needed.

    python unity2vfx.py <effect.prefab> --assets <folder> [--assets <folder> ...] --out <folder> [--name boom]
                        [--max-tex 512] [--overrides tweaks.json]

--assets  folders scanned for .meta files, to resolve material / texture / shader guids (usually the pack folders).
--out     receives <name>.json and one baked .webp per material.
--overrides  {"<emitter name glob>": {"skip": true} | {"size": 0.5, "gain": 2, "alpha": 0.7, "blend": "add"}}

Needs PyYAML and Pillow. Anything it cannot carry over is listed per emitter under "lost" and printed.
Check the licence of whatever you convert: the output contains the source pack's textures and numbers.
"""
import argparse, fnmatch, json, math, os, re, sys
import yaml
from PIL import Image, ImageChops

LOADER = getattr(yaml, 'CSafeLoader', yaml.SafeLoader)
RAD = 180 / math.pi


def docs(path):
    out = {}
    for part in re.split(r'^--- ', open(path, encoding='utf8').read(), flags=re.M)[1:]:
        head, _, body = part.partition('\n')
        m = re.match(r'!u!(\d+) &(-?\d+)( stripped)?', head)
        out[int(m[2])] = (int(m[1]), yaml.load(body, LOADER), bool(m[3]))
    return out


def guid_index(folders):
    idx = {}
    for folder in folders:
        for dp, _, files in os.walk(folder):
            for f in files:
                if f.endswith('.meta'):
                    with open(os.path.join(dp, f), errors='ignore') as fh:
                        m = re.search(r'guid: (\w+)', fh.read(400))
                    if m:
                        idx[m[1]] = os.path.join(dp, f[:-5])
    return idx


def r4(v):
    v = float(v)
    if not math.isfinite(v):   # Unity writes Infinity for "forever" lifetimes and HDR overflows
        v = 0.0 if math.isnan(v) else math.copysign(1e6, v)
    v = round(v, 4)
    return int(v) if v == int(v) else v


# ------------------------------------------------------------------ curves and gradients
def keys(curve):
    out = []
    for k in (curve or {}).get('m_Curve') or []:
        def slope(s):
            s = float(s)
            return None if math.isinf(s) or math.isnan(s) else r4(s)
        out.append([r4(k['time']), r4(k['value']), slope(k.get('inSlope', 0)), slope(k.get('outSlope', 0))])
    return out or [[0, 1, 0, 0]]


def mmcurve(c, mul=1.0):
    if not isinstance(c, dict):
        return r4(float(c or 0) * mul)
    st, s = int(c.get('minMaxState', 0)), float(c.get('scalar', 0)) * mul
    if st == 0:
        return r4(s)
    if st == 3:
        lo = float(c.get('minScalar', s)) * mul
        return r4(s) if lo == s else {'r': [r4(lo), r4(s)]}
    if st == 1:
        return {'k': keys(c.get('maxCurve')), 's': r4(s)}
    return {'k': keys(c.get('maxCurve')), 'k2': keys(c.get('minCurve')), 's': r4(s)}


def rgba(c):
    return [r4(c[k]) for k in 'rgba']


def grad(g):
    nc, na = int(g.get('m_NumColorKeys', 2)), int(g.get('m_NumAlphaKeys', 2))
    col = [[r4(g[f'ctime{i}'] / 65535)] + rgba(g[f'key{i}'])[:3] for i in range(nc)]
    al = [[r4(g[f'atime{i}'] / 65535), r4(g[f'key{i}']['a'])] for i in range(na)]
    return {'c': col, 'a': al}


def mmgrad(c):
    st = int(c.get('minMaxState', 0))
    if st == 0:
        return rgba(c['maxColor'])
    if st == 1:
        return {'g': grad(c['maxGradient'])}
    if st == 2:
        return {'two': [rgba(c['minColor']), rgba(c['maxColor'])]}
    if st == 3:
        return {'g': grad(c['maxGradient']), 'g2': grad(c['minGradient'])}
    return {'pick': grad(c['maxGradient'])}


# ------------------------------------------------------------------ transforms (Unity space)
def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (aw*bx + ax*bw + ay*bz - az*by, aw*by - ax*bz + ay*bw + az*bx,
            aw*bz + ax*by - ay*bx + az*bw, aw*bw - ax*bx - ay*by - az*bz)


def qrot(q, v):
    x, y, z, w = q
    vx, vy, vz = v
    tx, ty, tz = 2*(y*vz - z*vy), 2*(z*vx - x*vz), 2*(x*vy - y*vx)
    return (vx + w*tx + (y*tz - z*ty), vy + w*ty + (z*tx - x*tz), vz + w*tz + (x*ty - y*tx))


def world_of(go_id, D, xf_of):
    chain, t, active = [], xf_of.get(go_id), True
    while t:
        chain.append(t)
        go = D.get(t['m_GameObject']['fileID'])
        if go and not go[1]['GameObject'].get('m_IsActive', 1):
            active = False
        f = t['m_Father']['fileID']
        t = D[f][1][next(iter(D[f][1]))] if f in D else None
    p, q, s = (0, 0, 0), (0, 0, 0, 1), (1, 1, 1)
    for i, t in enumerate(reversed(chain)):
        lp = tuple(t['m_LocalPosition'][k] for k in 'xyz') if i else (0, 0, 0)   # the root spawns where the game says
        lq = tuple(t['m_LocalRotation'][k] for k in 'xyzw')
        ls = tuple(t['m_LocalScale'][k] for k in 'xyz')
        o = qrot(q, tuple(lp[j]*s[j] for j in range(3)))
        p = tuple(p[j] + o[j] for j in range(3))
        q = qmul(q, lq)
        s = tuple(s[j]*ls[j] for j in range(3))
    own = tuple(chain[0]['m_LocalScale'][k] for k in 'xyz') if chain else (1, 1, 1)
    return p, q, s, own, active


# ------------------------------------------------------------------ materials -> one baked RGBA texture + blend
MAIN_PROPS = ['_MainTex', '_MainTexture', '_BaseMap', '_BaseColorMap', '_Texture', '_MainTexture2D']


def material(path, idx):
    m = [d[1]['Material'] for d in docs(path).values() if d[0] == 21][0]
    sp = m['m_SavedProperties']
    fl, col, tex = {}, {}, {}
    for d in sp.get('m_Floats') or []:
        fl.update(d)
    for d in sp.get('m_Colors') or []:
        col.update({k: rgba(v) for k, v in d.items()})
    for d in sp.get('m_TexEnvs') or []:
        for k, v in d.items():
            g = v['m_Texture'].get('guid')
            if g in idx:
                tex[k] = idx[g]
    kw = m.get('m_ValidKeywords') or (m.get('m_ShaderKeywords') or '').split()
    shader = idx.get(m['m_Shader'].get('guid'), '')
    src = open(shader, encoding='utf8', errors='ignore').read() if shader and os.path.exists(shader) else ''
    return {'f': fl, 'c': col, 't': tex, 'kw': set(kw), 'shader': shader, 'src': src}


def dot_channels(img, w):
    bands = img.split()
    out = Image.new('L', img.size, 0)
    for b, k in zip(bands, w):
        if k > 0:
            out = ImageChops.add(out, b.point(lambda x, k=k: min(255, int(x*k))))
    return out


def soft_disc(n=128):
    im = Image.new('L', (n, n))
    c = (n - 1) / 2
    im.putdata([int(255 * max(0, 1 - math.hypot(x-c, y-c)/c) ** 2) for y in range(n) for x in range(n)])
    return im


def bake(mat, max_tex, sphere):
    f, c, t = mat['f'], mat['c'], mat['t']
    main = None
    for prop in MAIN_PROPS:
        if prop in t and (not mat['src'] or prop in mat['src']):
            main = t[prop]
            break
    pixel = False
    if main:
        img = Image.open(main).convert('RGBA')
        meta = main + '.meta'
        pixel = os.path.exists(meta) and re.search(r'filterMode: 0', open(meta, errors='ignore').read()) is not None
        if not pixel and max(img.size) > max_tex:
            k = max_tex / max(img.size)
            img = img.resize((max(1, int(img.width*k)), max(1, int(img.height*k))), Image.LANCZOS)
    else:
        img = Image.new('RGBA', (128, 128), (255, 255, 255, 255))
        img.putalpha(soft_disc())
    dst = int(f.get('_DstBlend', f.get('_Dst', f.get('_BUILTIN_DstBlend', 10))))
    blend = 'add' if dst == 1 or re.search(r'add', os.path.basename(mat['shader']), re.I) else 'alpha'
    rgb = img.convert('RGB')
    tc = c.get('_MainTextureChannel')
    if tc and sum(1 for x in tc[:3] if x > 0) == 1:
        g = dot_channels(img, tc)
        rgb = Image.merge('RGB', (g, g, g))
    if f.get('_Desaturate', 0) > 0:
        rgb = Image.blend(rgb, rgb.convert('L').convert('RGB'), min(1, f['_Desaturate']))
    ac = c.get('_MainAlphaChannel')
    alpha = dot_channels(img, ac) if ac and sum(ac) > 0 else img.getchannel('A')
    if '_USEALPHAOVERRIDE' in mat['kw'] and '_AlphaOverride' in t:
        ov = Image.open(t['_AlphaOverride']).convert('RGBA').resize(img.size)
        oc = c.get('_AlphaOverrideChannel', [1, 0, 0, 0])
        s = sum(oc) or 1
        alpha = dot_channels(ov, [x/s for x in oc])
    if main and blend == 'alpha' and alpha.getextrema() == (255, 255):
        alpha = rgb.convert('L')
    if '_USERAMP' in mat['kw'] and '_WhiteColor' in c:
        lum = rgb.convert('L')
        stops = [c.get('_LastColor', [0, 0, 0, 1]), c.get('_MidColor', [.5, .5, .5, 1]), c['_WhiteColor']]
        ch = []
        for i in range(3):
            lut = []
            for x in range(256):
                u = x / 255 * 2
                a, b, k = (stops[0], stops[1], u) if u < 1 else (stops[1], stops[2], u - 1)
                lut.append(int(255 * min(1, max(0, a[i] + (b[i]-a[i]) * k))))
            ch.append(lum.point(lut))
        rgb = Image.merge('RGB', ch)
    sat = f.get('_SaturationMultiply', 1)
    if sat != 1:
        h, s_, v = rgb.convert('HSV').split()
        rgb = Image.merge('HSV', (h, s_.point(lambda x: min(255, int(x*sat))), v)).convert('RGB')
    if sphere:   # a mesh layer is drawn as a round impostor
        disc = soft_disc(128).point(lambda x: min(255, int(x*2.2))).resize(img.size)
        alpha = ImageChops.multiply(alpha, disc)
        if '_DetailNoise' in t:   # give the dissolve something to eat
            noise = Image.open(t['_DetailNoise']).convert('RGBA').resize(img.size).getchannel('R')
            alpha = ImageChops.multiply(alpha, noise.point(lambda x: min(255, int(70 + x*1.1))))
    out = rgb.convert('RGBA')
    out.putalpha(alpha)
    tint = [1, 1, 1, 1]
    for prop in ('_OverallTint', '_TintColor', '_Color', '_BaseColor'):
        if prop in c and (not mat['src'] or prop in mat['src']):
            k = 2 if prop == '_TintColor' else 1
            tint = [r4(c[prop][0]*k), r4(c[prop][1]*k), r4(c[prop][2]*k), r4(c[prop][3]*k if prop != '_OverallTint' else 1)]
            break
    gain = f.get('_Emissive', f.get('_Emission', 1)) or 1
    return out, blend, tint, r4(min(gain, 8)), pixel


# ------------------------------------------------------------------ one ParticleSystem -> one emitter
SHAPES = {0: 'sphere', 1: 'sphere', 2: 'hemisphere', 3: 'hemisphere', 4: 'cone', 7: 'cone', 8: 'coneVolume', 9: 'coneVolume',
          5: 'box', 15: 'box', 16: 'box', 10: 'circle', 11: 'circle', 17: 'donut', 12: 'edge', 18: 'rect'}
MODES = {0: 'billboard', 1: 'stretch', 2: 'horizontal', 3: 'vertical', 4: 'billboard'}
NOT_CARRIED = {'TrailModule': 'trails', 'SubModule': 'sub-emitters', 'CollisionModule': 'collision', 'LightsModule': 'particle lights',
               'TriggerModule': 'triggers', 'ExternalForcesModule': 'external forces',
               'InheritVelocityModule': 'inherited velocity', 'LifetimeByEmitterSpeedModule': 'lifetime by emitter speed',
               'ColorBySpeedModule': 'colour by speed', 'SizeBySpeedModule': 'size by speed', 'RotationBySpeedModule': 'rotation by speed'}


def emitter(ps, rd, go, xf):
    p, q, s, own, _ = xf
    mode = int(ps.get('scalingMode', 1))
    sc = s if mode != 1 else own
    mean = abs(sc[0]*sc[1]*sc[2]) ** (1/3)
    size_scale = 1 if mode == 2 else mean
    ini = ps['InitialModule']
    lost = [label for k, label in NOT_CARRIED.items() if (ps.get(k) or {}).get('enabled')]
    e = {'name': go.get('m_Name', ''), 'duration': r4(ps.get('lengthInSec', 1)), 'loop': bool(ps.get('looping')),
         'delay': mmcurve(ps.get('startDelay', 0)), 'max': int(ini.get('maxNumParticles', 1000)),
         'life': mmcurve(ini['startLifetime']), 'speed': mmcurve(ini['startSpeed']), 'size': mmcurve(ini['startSize']),
         'rot': mmcurve(ini['startRotation']), 'color': mmgrad(ini['startColor']),
         't': {'p': [r4(x) for x in p], 'q': [r4(x) for x in q], 's': [r4(x) for x in sc], 'ss': r4(size_scale), 'vs': r4(size_scale)}}
    if float(ps.get('simulationSpeed', 1)) != 1:
        e['simSpeed'] = r4(ps['simulationSpeed'])
    if int(ps.get('moveWithTransform', 0)) == 1:
        e['space'] = 'world'
    if ps.get('prewarm'):
        lost.append('prewarm')
    if ini.get('size3D'):
        e['sizeY'] = mmcurve(ini['startSizeY'])
    if ini.get('rotation3D'):
        lost.append('3D start rotation (Z kept)')
    if float(ini.get('randomizeRotationDirection', 0)):
        e['flipRot'] = r4(ini['randomizeRotationDirection'])
    g = mmcurve(ini.get('gravityModifier', 0))
    if g:
        e['gravity'] = g
    em = ps['EmissionModule']
    if em.get('enabled'):
        e['rate'] = mmcurve(em['rateOverTime'])
        d = mmcurve(em.get('rateOverDistance', 0))
        if isinstance(d, (int, float)) and d:
            e['rateDistance'] = d
        e['bursts'] = [{'time': r4(b.get('time', 0)), 'count': mmcurve(b.get('countCurve', b.get('maxCount', 0))), 'cycles': int(b.get('cycleCount', 1)),
                        'interval': r4(b.get('repeatInterval', 0.01)), 'p': r4(b.get('probability', 1))} for b in em.get('m_Bursts') or []]
    sh = ps.get('ShapeModule') or {}
    if sh.get('enabled'):
        t = SHAPES.get(int(sh.get('type', 4)))
        if not t:
            lost.append(f"shape type {sh.get('type')} (mesh/skinned: emitted from a point)")
        else:
            val = lambda x, d: float(x.get('value', d)) if isinstance(x, dict) else float(d if x is None else x)
            S = {'type': t, 'radius': r4(val(sh.get('radius'), 1)), 'angle': r4(sh.get('angle', 25)), 'arc': r4(val(sh.get('arc'), 360)),
                 'thickness': r4(sh.get('radiusThickness', 1)), 'length': r4(sh.get('length', 5))}
            if int(sh.get('type')) in (1, 3, 7, 11):
                S['thickness'] = 0
            if t == 'donut':
                S['donut'] = r4(sh.get('donutRadius', 0.2))
            for key, field, dflt in (('pos', 'm_Position', 0), ('rot', 'm_Rotation', 0), ('scale', 'm_Scale', 1)):
                v = sh.get(field)
                if v and any(float(v[k]) != dflt for k in 'xyz'):
                    S[key] = [r4(v[k]) for k in 'xyz']
            rnd = float(sh.get('randomDirectionAmount', 0))
            if rnd:
                S['randomDir'] = r4(rnd)
            e['shape'] = S
    v = ps.get('VelocityModule') or {}
    if v.get('enabled'):
        k = size_scale
        V = {a: mmcurve(v[a], k) for a in 'xyz' if a in v}
        if not v.get('inWorldSpace') and any(abs(x) > 1e-4 for x in q[:3]):
            V['q'] = [r4(x) for x in q]
        rad = mmcurve(v.get('radial', 0), k)
        if rad:
            V['radial'] = rad
        sm = mmcurve(v.get('speedModifier', 1))
        if sm != 1:
            V['speed'] = sm
        if any(mmcurve(v.get(f'orbital{a}', 0)) for a in 'XYZ'):
            lost.append('orbital velocity')
        e['vel'] = V
    c = ps.get('ClampVelocityModule') or {}
    if c.get('enabled'):
        e['limit'] = {'max': mmcurve(c.get('magnitude', 1), size_scale), 'dampen': r4(c.get('dampen', 1))}
        drag = mmcurve(c.get('drag', 0))
        if drag:
            e['limit']['drag'] = drag
            if c.get('multiplyDragByParticleSize', True):
                e['limit']['bySize'] = True
            if c.get('multiplyDragByParticleVelocity', True):
                e['limit']['byVel'] = True
    f = ps.get('ForceModule') or {}
    if f.get('enabled'):
        e['force'] = {a: mmcurve(f[a], size_scale) for a in 'xyz'}
    z = ps.get('SizeModule') or {}
    if z.get('enabled'):
        e['sizeLife'] = mmcurve(z['curve'])
        if z.get('separateAxes'):
            e['sizeLifeY'] = mmcurve(z['y'])
    r = ps.get('RotationModule') or {}
    if r.get('enabled'):
        e['spin'] = mmcurve(r['curve'])
    cl = ps.get('ColorModule') or {}
    if cl.get('enabled'):
        e['colorLife'] = mmgrad(cl['gradient'])
    uv = ps.get('UVModule') or {}
    if uv.get('enabled'):
        e['sheet'] = {'x': int(uv.get('tilesX', 1)), 'y': int(uv.get('tilesY', 1)), 'frame': mmcurve(uv.get('frameOverTime', 0)),
                      'start': mmcurve(uv.get('startFrame', 0)), 'cycles': r4(uv.get('cycles', 1))}
        if int(uv.get('animationType', 0)) == 1:
            e['sheet']['row'] = -1 if int(uv.get('rowMode', uv.get('randomRow', 1))) else int(uv.get('rowIndex', 0))
    n = ps.get('NoiseModule') or {}
    if n.get('enabled'):
        e['noise'] = {'strength': mmcurve(n.get('strength', 1)), 'freq': r4(n.get('frequency', 0.5)), 'scroll': mmcurve(n.get('scrollSpeed', 0))}
        if isinstance(e['noise']['scroll'], dict):
            e['noise']['scroll'] = 0
        lost.append('exact noise field (approximated)')
    e['lost'] = lost
    return e


def convert(prefab, idx, out, name, max_tex, overrides):
    D = docs(prefab)
    os.makedirs(out, exist_ok=True)
    gos = {k: v[1]['GameObject'] for k, v in D.items() if v[0] == 1 and not v[2]}
    xf_of = {v[1][next(iter(v[1]))]['m_GameObject']['fileID']: v[1][next(iter(v[1]))] for v in D.values() if v[0] in (4, 224) and not v[2]}
    rend = {v[1]['ParticleSystemRenderer']['m_GameObject']['fileID']: v[1]['ParticleSystemRenderer'] for v in D.values() if v[0] == 199}
    doc = {'version': 1, 'name': name, 'textures': {}, 'pixelated': [], 'emitters': []}
    baked, notes = {}, []
    nested = sum(1 for v in D.values() if v[0] == 1001)
    if nested:
        notes.append(f'{nested} nested prefab instance(s) not expanded')
    for v in D.values():
        if v[0] != 198:
            continue
        ps = v[1]['ParticleSystem']
        g = ps['m_GameObject']['fileID']
        go, rd = gos.get(g, {}), rend.get(g)
        xf = world_of(g, D, xf_of)
        if not xf[4]:
            continue
        rm = int((rd or {}).get('m_RenderMode', 5))
        if not rd or not rd.get('m_Enabled', 1) or rm == 5:
            continue
        ov = {}
        for pat, val in overrides.items():
            if fnmatch.fnmatch(go.get('m_Name', ''), pat):
                ov.update(val)
        if ov.get('skip'):
            continue
        e = emitter(ps, rd, go, xf)
        mp = next((idx.get(m.get('guid')) for m in rd.get('m_Materials') or [] if str(idx.get(m.get('guid'), '')).endswith('.mat')), None)
        if not mp:
            notes.append(f"{e['name']}: material not found, emitter skipped")
            continue
        cd = ps.get('CustomDataModule') or {}
        if cd.get('enabled'):
            mt = material(mp, idx)
            if int(cd.get('mode0', 0)) == 1 and '_DetailDisolveChannel' in mt['c']:
                # Piloto UberFXSG reads Custom1.x as glow and Custom1.y as dissolve (0 = whole, 2 = gone)
                gl, er = mmcurve(cd.get('vector0_0', 0)), mmcurve(cd.get('vector0_1', 0))
                if gl:
                    e['glow'] = gl
                if er:
                    e['erode'] = er
                e['lost'].append('shader dissolve (approximated), UV panning and distortion (dropped)')
            else:
                e['lost'].append('custom shader data')
        sphere = rm == 4
        key = os.path.splitext(os.path.basename(mp))[0] + ('__mesh' if sphere else '')
        if key not in baked:
            img, blend, tint, gain, pixel = bake(material(mp, idx), max_tex, sphere)
            tid = re.sub(r'[^A-Za-z0-9_]+', '_', key)
            fn = f'{name}.{tid}.webp'
            img.save(os.path.join(out, fn), 'WEBP', lossless=pixel, quality=88, method=4)
            doc['textures'][tid] = fn
            if pixel:
                doc['pixelated'].append(tid)
            baked[key] = (tid, blend, tint, gain)
        tid, blend, tint, gain = baked[key]
        if sphere:
            e['lost'].append('mesh particle (drawn as a round impostor)')
        R = {'tex': tid, 'blend': ov.get('blend', blend), 'mode': MODES.get(rm, 'billboard'),
             'order': len(doc['emitters']) + (100 if blend == 'add' else 0) - int(float(rd.get('m_SortingFudge', 0))), 'maxSize': r4(rd.get('m_MaxParticleSize', 0.5))}
        if rm == 4:
            R.pop('maxSize')
            if int(rd.get('m_RenderAlignment', 0)) != 0:
                e['lost'].append('mesh orientation')
        if tint != [1, 1, 1, 1]:
            R['tint'] = list(tint)
        if gain != 1:
            R['gain'] = gain
        if rm == 1:
            R['length'] = r4(rd.get('m_LengthScale', 2))
            R['speedScale'] = r4(rd.get('m_VelocityScale', 0))
        pv = rd.get('m_Pivot') or {}
        if pv.get('x') or pv.get('y'):
            R['pivot'] = [r4(pv.get('x', 0)), r4(pv.get('y', 0))]
        if 'size' in ov:
            e['t']['ss'] = r4(e['t']['ss'] * ov['size'])
        if 'gain' in ov:
            R['gain'] = r4(R.get('gain', 1) * ov['gain'])
        if 'alpha' in ov:
            t4 = R.get('tint', [1, 1, 1, 1])
            R['tint'] = t4[:3] + [r4(t4[3] * ov['alpha'])]
        e['render'] = R
        doc['emitters'].append(e)
    if notes:
        doc['notes'] = notes
    path = os.path.join(out, name + '.json')
    with open(path, 'w', encoding='utf8', newline='\n') as fh:
        json.dump(doc, fh, separators=(',', ':'))
    return path, doc


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('prefab')
    ap.add_argument('--assets', action='append', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--name')
    ap.add_argument('--max-tex', type=int, default=512)
    ap.add_argument('--overrides')
    a = ap.parse_args()
    name = a.name or os.path.splitext(os.path.basename(a.prefab))[0]
    ov = json.load(open(a.overrides, encoding='utf8')) if a.overrides else {}
    path, doc = convert(a.prefab, guid_index(a.assets), a.out, name, a.max_tex, ov)
    size = sum(os.path.getsize(os.path.join(a.out, f)) for f in doc['textures'].values()) + os.path.getsize(path)
    print(f"{path}: {len(doc['emitters'])} emitters, {len(doc['textures'])} textures, {size//1024} KB")
    lost = {}
    for e in doc['emitters']:
        for x in e['lost']:
            lost[x] = lost.get(x, 0) + 1
    for k, n in sorted(lost.items(), key=lambda kv: -kv[1]):
        print(f'  not carried over, {n} emitter(s): {k}')
    for n in doc.get('notes', []):
        print('  note:', n)
