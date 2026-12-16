#!/usr/bin/env python3
"""Bakes vfx/lib/: one packed atlas + one JSON per effect family, from the owner's own purchased copies of the packs.

    py -I vfx/lib/bake.py "<folder that holds Hovl Studio, Piloto Studio, Lana Studio, Vefects>" [family ...]

Only what an effect draws goes in: the chosen emitters, at phone-to-desktop sizes, long flipbooks cut to 16 frames, textures
shared inside a family, packed into one image. No pack file is copied into the repo; this script only says how the atlases
are made. Writes <family>.json, <family>.webp and a half-size <family>.phone.webp next to itself.
"""
import fnmatch, hashlib, json, math, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import unity2vfx as U
from PIL import Image, ImageChops

A = sys.argv[1].rstrip('/\\') + '/'
ONLY = set(sys.argv[2:])
P = 'Piloto Studio/Elemental VFX Mega Bundle/'
H = 'Hovl Studio/'
HA = H + 'AAA Projectiles Vol 1/Prefabs/Flash and hits/'
HR = H + 'RPG VFX Bundle/Random effect prefabs/'
L = 'Lana Studio/Environment VFX pack/Prefabs/'
V = 'Vefects/Pixel Craft VFX URP/VFX/'
TEX = A + 'Piloto Studio/Textures/'


def E(src, unit, peak, keep=None, drop=(), loop=None, patch=None, fade=None, custom=None):
    return dict(src=src, unit=unit, peak=peak, keep=keep, drop=drop, loop=loop, patch=patch or {}, custom=custom)


# ---------------------------------------------------------------- two effects put together by hand from pack textures
def K(*pts):
    return {'k': [[t, v, 0, 0] for t, v in pts], 's': 1}


def fade(*a):
    return {'g': {'c': [[0, 1, 1, 1], [1, 1, 1, 1]], 'a': [[t, v] for t, v in a]}}


UP = [-0.7071, 0, 0, 0.7071]


def em(tex, grid, *, count, life, size, speed=0, color=(1, 1, 1, 1), shape=None, mode='billboard', pivot=None, gravity=0,
       size_life=None, color_life=None, delay=0, drag=None, frames=True, random_frame=False, rot=0, q=UP):
    e = {'duration': 1, 'loop': False, 'delay': delay, 'max': 128, 'life': life, 'speed': speed, 'size': size, 'rot': rot, 'color': list(color),
         't': {'p': [0, 0, 0], 'q': q, 's': [1, 1, 1], 'ss': 1, 'vs': 1},
         'bursts': [{'time': 0, 'count': count, 'cycles': 1, 'interval': 0.01, 'p': 1}],
         'render': {'mode': mode, 'blend': 'alpha', 'order': 0}, '_img': tex[0], '_key': tex[1]}
    if shape: e['shape'] = shape
    if pivot: e['render']['pivot'] = pivot
    if gravity: e['gravity'] = gravity
    if size_life: e['sizeLife'] = size_life
    if color_life: e['colorLife'] = color_life
    if drag: e['limit'] = {'max': drag, 'dampen': 0.12}
    if grid != (1, 1):
        e['sheet'] = {'x': grid[0], 'y': grid[1]}
        if random_frame:
            e['sheet'].update(frame=0, start={'r': [0, 0.999]})
    return e


def whiten(path, lift, gain):
    im = Image.open(path).convert('RGBA')
    l = im.convert('RGB').convert('L').point(lambda v: min(255, int(lift + v * (255 - lift) / 190)))
    return Image.merge('RGBA', (l, l, l, im.getchannel('A').point(lambda v: min(255, int(v * gain)))))


def dot(n=64):
    im = Image.new('RGBA', (n, n), (255, 255, 255, 255))
    im.putalpha(U.soft_disc(n).point(lambda v: min(255, int(v * 2.4))))
    return im


def splash():
    col = whiten(TEX + 'WaterFlipBooks/Water_Splash_1.png', 150, 2.0), 'splash-column'
    crown = whiten(TEX + 'WaterFlipBooks/Water_Splash_5.png', 165, 2.0), 'splash-crown'
    foam = Image.open(TEX + 'T_Splash.png').convert('RGBA')
    fl = foam.convert('RGB').convert('L')
    foam = Image.merge('RGBA', (fl.point(lambda v: 160 + v * 95 // 255),) * 3 + (ImageChops.multiply(fl, foam.getchannel('A')),)), 'splash-foam'
    d = dot(), 'dot'
    out = fade((0, 0), (0.06, 1), (0.7, 0.9), (1, 0))
    return [
        em(foam, (1, 1), count=1, life=1.3, size=2.6, mode='horizontal', color=(0.85, 0.95, 1, 0.75), size_life=K((0, 0.35), (0.35, 0.8), (1, 1.25)), color_life=fade((0, 0), (0.1, 1), (1, 0))),
        em(crown, (5, 5), count=1, life=0.95, size=3.6, color=(0.86, 0.95, 1, 1), pivot=[0, -0.22], color_life=out, delay=0.04),
        em(col, (5, 5), count=1, life=1.05, size=3.4, color=(0.93, 0.98, 1, 1), pivot=[0, -0.3], color_life=out),
        em(d, (1, 1), count=34, life={'r': [0.5, 1.0]}, size={'r': [0.05, 0.13]}, speed={'r': [2.2, 5.2]}, gravity=1.35, color=(0.88, 0.96, 1, 1),
           shape={'type': 'cone', 'radius': 0.25, 'angle': 34, 'arc': 360, 'thickness': 1}, color_life=fade((0, 1), (0.75, 0.9), (1, 0))),
    ]


def dust():
    puff = Image.open(TEX + 'SmokePuff_Quad.png').convert('RGBA'), 'puff'
    a = puff[0].convert('RGB').convert('L')
    puff = Image.merge('RGBA', (a.point(lambda v: 140 + v * 115 // 255),) * 3 + (ImageChops.multiply(a.point(lambda v: min(255, v * 2)), puff[0].getchannel('A')),)), 'puff'
    d = dot(), 'dot'
    fl = fade((0, 0), (0.08, 1), (0.45, 0.75), (1, 0))
    return [
        em(puff, (2, 2), count=12, life={'r': [0.8, 1.35]}, size={'r': [0.9, 1.6]}, speed={'r': [1.4, 3.4]}, color=(0.86, 0.72, 0.51, 0.85), random_frame=True, rot={'r': [-3, 3]},
           shape={'type': 'cone', 'radius': 0.25, 'angle': 72, 'arc': 360, 'thickness': 1}, size_life=K((0, 0.45), (0.4, 0.95), (1, 1.3)), color_life=fl, drag=0.35),
        em(puff, (2, 2), count=4, life={'r': [0.7, 1.1]}, size={'r': [1.1, 1.7]}, speed={'r': [1.2, 2.4]}, color=(0.93, 0.82, 0.62, 0.8), random_frame=True, rot={'r': [-3, 3]},
           shape={'type': 'cone', 'radius': 0.15, 'angle': 18, 'arc': 360, 'thickness': 1}, size_life=K((0, 0.4), (0.4, 0.95), (1, 1.25)), color_life=fl, drag=0.3),
        em(d, (1, 1), count=38, life={'r': [0.45, 0.95]}, size={'r': [0.04, 0.1]}, speed={'r': [2, 5]}, gravity=1.5, color=(0.8, 0.64, 0.42, 1),
           shape={'type': 'cone', 'radius': 0.2, 'angle': 50, 'arc': 360, 'thickness': 1}, color_life=fade((0, 1), (0.8, 1), (1, 0))),
    ]


def smoke():
    im = Image.open(TEX + 'SmokePuff_Quad.png').convert('RGBA')
    a = im.convert('RGB').convert('L')
    puff = Image.merge('RGBA', (a.point(lambda v: 120 + v * 135 // 255),) * 3 + (ImageChops.multiply(a.point(lambda v: min(255, v * 2)), im.getchannel('A')),)), 'smoke-puff'
    e = em(puff, (2, 2), count=0, life={'r': [1.7, 2.6]}, size={'r': [0.55, 0.85]}, speed={'r': [0.75, 1.2]}, color=(0.46, 0.46, 0.49, 0.62), random_frame=True, rot={'r': [-3, 3]},
           shape={'type': 'cone', 'radius': 0.12, 'angle': 11, 'arc': 360, 'thickness': 1}, size_life=K((0, 0.55), (0.5, 1.45), (1, 2.1)), color_life=fade((0, 0), (0.15, 1), (0.55, 0.7), (1, 0)))
    e.update(loop=True, rate=9, bursts=[], spin={'r': [-0.6, 0.6]})
    return [e]


# ---------------------------------------------------------------- what is in each family
# unit: multiplies the effect so that scale 1 is about 2 world units across. peak: the second the demo freezes it at.
FAMILIES = {
    'fire': {
        'explosion': E(P + 'Fire/ExplosionAttacks_Fire', .32, .22, keep=[0, 3, 4, 5, 6, 9, 10, 16, 19, 20, 22, 24],
                       patch={3: {'alpha': .6}, 4: {'alpha': .5}, 10: {'alpha': .6}}),
        'explosion-small': E(HA + 'Hit 25 orange explosion', .42, .12, drop=[5]),
        'flak': E(P + 'Fire/Impact_Fire', .42, .2),
        'muzzle': E(P + 'Fire/MuzzleFlash_Fire', .75, .09),
        'fire': E(P + 'Fire/FireMagic_FireTorch', .78, 1.6),
        'smoke': E(None, .72, 2.6, custom=smoke),
    },
    'impact': {
        'sparks': E(HA + 'Hit 4 yellow arrow', .72, .09),
        'stars': E(HA + 'Hit 22 cute star', .72, .13),
        'blood': E(P + 'Crimson/Blood Gore Hit 1', .5, .17),
        'splash': E(None, .5, .38, custom=splash),
        'dust': E(None, .42, .38, custom=dust),
    },
    'shock': {
        'zap': E(P + 'Shock/Impact_Shock', .5, .14),
        'discharge': E(HR + 'Electro splash', .4, .12, loop=False, drop=[3]),
        'tesla': E(P + 'Shock/Orb_Shock_Blue', .55, 1.45),
        'orb': E(L + 'Orb/Orb_lightning', .7, 1.5),
    },
    'magic': {
        'hit-water': E(P + 'Water/Impact_Water', .45, .16),
        'hit-ice': E(P + 'Frost/Impact_Frost', .62, .13),
        'hit-nature': E(P + 'Nature/Impact_Nature', .42, .15),
        'hit-poison': E(P + 'Poison And Acid/Green/8_Poison_Impact', .5, .12),
        'hit-light': E(P + 'Holy/Impact_Holy', .58, .12),
        'hit-dark': E(P + 'Dark/Impact_Dark', .42, .12),
    },
    'reward': {
        'pickup': E(HR + 'Gold dot', .5, .3, loop=False, drop=[0, 1]),
        'levelup': E(P + 'Arcane/VFX_LevelUpLevelUp_Arcane', .4, .72),
        'heal': E(HR + 'Buff heal', .48, .35, loop=False, drop=[2]),
    },
    'pixel': {
        'px-explosion': E(V + 'Explosion Big/Particles/VFX_Explosion_Big_01_Color_Static', .85, .2),
        'px-hit': E(V + 'Projectile Burst Impact/Particles/VFX_Projectile_Burst_Impact_01_Color_Static', .9, .14),
        'px-splash': E(V + 'Projectile Water Impact/Particles/VFX_Projectile_Water_Impact_01_Color_Static', .9, .14),
        'px-fire': E(V + 'Fire/Particles/Loop/VFX_Fire_01_Color_Loop_Static', .9, .8),
    },
}

FRAME_PX = {1: 128, 2: 112, 3: 80, 4: 72}   # longest side of one frame, by frames per row
SOFT_PX = 48                                 # plain glows
SOFT = ('Fuzz*', 'dot', 'Flare_FatDot*', 'Flare_Glowdot', 'Point*', 'Point12cg', 'Additive', 'Alpha_Blended', 'Nokdef*', 'Flare4*', 'Circle_Generic')


def frame_list(img, tx, ty):
    w, h = img.width / tx, img.height / ty
    return [img.crop((round(x * w), round(y * h), round((x + 1) * w), round((y + 1) * h))) for y in range(ty) for x in range(tx)]


def prepare(img, key, tx, ty, pixel):
    """One texture as it goes into the atlas: (image, tx, ty)."""
    if pixel:
        return img, tx, ty
    fr = frame_list(img, tx, ty)
    if tx * ty > 16:
        fr = [fr[round(i * (len(fr) - 1) / 15)] for i in range(16)]
        tx = ty = 4
    px = FRAME_PX.get(max(tx, ty), 72)
    if any(fnmatch.fnmatch(key.replace('__mesh', ''), p) for p in SOFT):
        px = SOFT_PX
        if tx == ty == 1:   # a glow must reach zero before the edge of its quad, or the square shows
            n = max(fr[0].size)
            c = (n - 1) / 2
            m = Image.new('L', (n, n))
            m.putdata([int(255 * min(1, max(0, (1 - math.hypot(x - c, y - c) / c) / .3))) for y in range(n) for x in range(n)])
            f = fr[0].convert('RGBA'); f.putalpha(ImageChops.multiply(f.getchannel('A'), m.resize(f.size))); fr[0] = f
    w, h = fr[0].size
    k = min(1, px / max(w, h))
    fw, fh = max(4, round(w * k)), max(4, round(h * k))
    out = Image.new('RGBA', (fw * tx, fh * ty))
    for i, f in enumerate(fr[:tx * ty]):
        out.paste(f.convert('RGBa').resize((fw, fh), Image.LANCZOS).convert('RGBA'), ((i % tx) * fw, (i // tx) * fh))
    return out, tx, ty


def pack(images, pad):
    """Shelf-pack; the smallest power-of-two sheet that holds them. Returns (w, h, {key: (x, y)})."""
    order = sorted(images, key=lambda k: (-images[k].height, -images[k].width, k))
    for W, Hh in [(256, 256), (512, 256), (512, 512), (1024, 512), (1024, 1024), (2048, 1024)]:
        pos, x, y, row, ok = {}, 0, 0, 0, True
        shelves = []   # [y, height, x]
        for k in order:
            w, h = images[k].width + 2 * pad, images[k].height + 2 * pad
            for s in shelves:
                if h <= s[1] and s[2] + w <= W:
                    pos[k] = (s[2] + pad, s[0] + pad); s[2] += w; break
            else:
                top = shelves[-1][0] + shelves[-1][1] if shelves else 0
                if top + h > Hh or w > W:
                    ok = False; break
                shelves.append([top, h, w]); pos[k] = (pad, top + pad)
        if ok:
            return W, Hh, pos
    raise SystemExit('does not fit in 2048 x 1024')


def paste_padded(sheet, img, x, y, pad):
    if pad:   # smear the border outward so mipmaps do not pull in a neighbour
        w, h = img.size
        for i in range(1, pad + 1):
            sheet.paste(img.crop((0, 0, w, 1)), (x, y - i)); sheet.paste(img.crop((0, h - 1, w, h)), (x, y + h - 1 + i))
            sheet.paste(img.crop((0, 0, 1, h)), (x - i, y)); sheet.paste(img.crop((w - 1, 0, w, h)), (x + w - 1 + i, y))
    sheet.paste(img, (x, y))


def effect_emitters(name, spec, idx, tmp):
    """[(emitter, pil image, texture key, pixelated)]"""
    if spec['custom']:
        return [(e, e.pop('_img'), e.pop('_key'), False) for e in spec['custom']()]
    _, doc = U.convert(A + spec['src'] + '.prefab', idx, tmp, name, 512, {})
    out = []
    for i, e in enumerate(doc['emitters']):
        if (spec['keep'] is not None and i not in spec['keep']) or i in spec['drop']:
            continue
        for k, v in (spec['patch'].get(i) or {}).items():
            if k == 'alpha':
                t = e['render'].get('tint', [1, 1, 1, 1]); e['render']['tint'] = t[:3] + [round(t[3] * v, 4)]
        if spec['loop'] is not None:
            e['loop'] = spec['loop']
        if not e['loop'] and not e.get('rate') and not e.get('rateDistance'):   # a burst emitter is done once its last burst is out
            e['duration'] = round(min(e['duration'], max([b['time'] + (b['cycles'] - 1) * b['interval'] for b in e.get('bursts') or []] + [0]) + .05), 3)
        tid = e['render']['tex']
        img = Image.open(os.path.join(tmp, doc['textures'][tid])).convert('RGBA')
        out.append((e, img, tid, tid in doc['pixelated']))
    return out


idx = U.guid_index([A + p for p in ('Hovl Studio', 'Piloto Studio', 'Lana Studio', 'Vefects')])
report = []
for fam, effects in FAMILIES.items():
    if ONLY and fam not in ONLY:
        continue
    pixel = fam == 'pixel'
    images, byhash, doc = {}, {}, {'version': 2, 'family': fam, 'effects': {}}
    with tempfile.TemporaryDirectory() as tmp:
        for name, spec in effects.items():
            ems = []
            for e, img, key, _ in effect_emitters(name, spec, idx, tmp):
                sh = e.get('sheet') or {}
                tx, ty = sh.get('x', 1), sh.get('y', 1)
                pimg, ntx, nty = prepare(img, key, tx, ty, pixel)
                if (ntx, nty) != (tx, ty):
                    sh['x'], sh['y'] = ntx, nty; sh.pop('row', None)
                if e.get('sheet') and sh['x'] == sh['y'] == 1 and 'row' not in sh:
                    e.pop('sheet')
                h = hashlib.sha1(pimg.tobytes() + repr(pimg.size).encode()).hexdigest()
                if h not in byhash:
                    byhash[h] = len(images); images[byhash[h]] = pimg
                e['render']['rect'] = byhash[h]
                for k in ('tex', 'maxSize'):
                    if k == 'tex': e['render'].pop(k, None)
                e.pop('name', None); e.pop('lost', None)
                ems.append(e)
            ems.sort(key=lambda e: (e['render']['blend'] == 'add', e['render'].get('order', 0)))
            for e in ems:
                e['render'].pop('order', None)
            doc['effects'][name] = {'unit': spec['unit'], 'peak': spec['peak'], 'loop': all(e['loop'] for e in ems), 'emitters': ems}
    pad = 0 if pixel else 2
    W, Hh, pos = pack(images, pad)
    while W > 1024:   # phone budget: nothing bigger than 1024 x 1024
        for k, im in images.items():
            e_ = im.resize((max(4, int(im.width * .93)), max(4, int(im.height * .93))), Image.LANCZOS)
            images[k] = e_
        W, Hh, pos = pack(images, pad)
    sheet = Image.new('RGBA', (W, Hh))
    for k, img in images.items():
        paste_padded(sheet, img, *pos[k], pad)
    for fx in doc['effects'].values():
        for e in fx['emitters']:
            k = e['render']['rect']; x, y = pos[k]; w, h = images[k].size
            e['render']['rect'] = [round(x / W, 6), round(y / Hh, 6), round(w / W, 6), round(h / Hh, 6)]
    doc['atlas'] = {'file': f'{fam}.webp', 'phone': f'{fam}.webp' if pixel else f'{fam}.phone.webp', 'size': [W, Hh], 'pixelated': pixel}
    opt = dict(lossless=True) if pixel else dict(quality=80, alpha_quality=85, method=6)
    sheet.save(os.path.join(HERE, f'{fam}.webp'), 'WEBP', **opt)
    if not pixel:
        sheet.convert('RGBa').resize((W // 2, Hh // 2), Image.LANCZOS).convert('RGBA').save(os.path.join(HERE, f'{fam}.phone.webp'), 'WEBP', **opt)
    with open(os.path.join(HERE, f'{fam}.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(doc, f, separators=(',', ':'))
    kb = lambda n: os.path.getsize(os.path.join(HERE, n)) // 1024 if os.path.exists(os.path.join(HERE, n)) else 0
    report.append(f'{fam:7} {len(effects)} effects  {len(images):2} textures  {W}x{Hh}  atlas {kb(fam + ".webp"):4} KB  phone {kb(doc["atlas"]["phone"]):3} KB  json {kb(fam + ".json"):3} KB')
print('\n'.join(report))
