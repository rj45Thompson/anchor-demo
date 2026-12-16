"""Bakes fx/blood.webp: the only blood imagery the game ships. One packed atlas, grey + alpha, tinted red at runtime.
Source: fluid flipbooks from a purchased Unity Asset Store pack (Piloto Studio, Elemental VFX Mega Bundle), read from the
owner's own copy. The raw textures are never committed; this file only says how the atlas is made.
  py -3 severance/tools/make-blood.py "<.../Piloto Studio/Textures>"

Layout, 2048 x 2560:
  rows 0..2047   four 16-frame splashes, each a 4 x 4 block of 256 px frames: burst, wide burst, jet, web
  rows 2048..    16 splats for walls, floor and lens, 8 x 2 cells of 256 px
"""
import sys, os
from PIL import Image, ImageOps
T = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fx', 'blood.webp')
C = 256

def frames(name, n):
    im = Image.open(os.path.join(T, name)).convert('RGBA')
    w = im.width // n
    return [im.crop((x * w, y * w, (x + 1) * w, (y + 1) * w)) for y in range(n) for x in range(n)]

def grey(im):
    r, g, b, a = im.split()
    l = Image.merge('RGB', (r, g, b)).convert('L')
    vis = [v for v, k in zip(l.getdata(), a.getdata()) if k > 40] or [255]
    vis.sort()
    lo, hi = vis[len(vis) // 50], max(vis[-len(vis) // 100 - 1], vis[len(vis) // 50] + 1)
    l = l.point(lambda v: max(0, min(255, int((v - lo) * 255 / (hi - lo)))))
    return Image.merge('RGBA', (l, l, l, a))

def fit(im, pad=8):
    im.thumbnail((C - 2 * pad, C - 2 * pad), Image.LANCZOS)
    out = Image.new('RGBA', (C, C))
    out.paste(im, ((C - im.width) // 2, (C - im.height) // 2))
    return out

def flip16(name, n):
    fs = frames(name, n)
    fs = [f for f in fs if f.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()]
    pick = [fs[round(i * (len(fs) - 1) / 15)] for i in range(16)]
    box = None
    for f in pick:
        b = f.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()
        box = b if not box else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    s = max(box[2] - box[0], box[3] - box[1])
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    sq = (int(cx - s / 2), int(cy - s / 2), int(cx + s / 2), int(cy + s / 2))
    return [fit(grey(f.crop(sq)), 4) for f in pick]

def crop_content(im):
    b = im.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()
    return fit(im.crop(b))

atlas = Image.new('RGBA', (2048, 2560))
books = [('WaterFlipBooks/Water_Splash_1.png', 5), ('StickyFlipBooks/Sticky_Splash_5.png', 5),
         ('WaterFlipBooks/Water_Splash_3.png', 5), ('WaterFlipBooks/Water_Splash_7.png', 7)]
for k, (name, n) in enumerate(books):
    ox, oy = (k % 2) * 1024, (k // 2) * 1024
    for i, f in enumerate(flip16(name, n)):
        atlas.paste(f, (ox + (i % 4) * C, oy + (i // 4) * C))

splats = []
def take(name, n, idx):
    fs = frames(name, n)
    for i in idx:
        splats.append(crop_content(grey(fs[i])))
take('StickyFlipBooks/Splat_8.png', 7, [30, 44])
take('StickyFlipBooks/Splat_5.png', 8, [27, 55])
take('WaterFlipBooks/Water_Splash_1.png', 5, [17])
take('WaterFlipBooks/Water_Splash_11.png', 7, [30])
take('StickyFlipBooks/Sticky_Splash_4.png', 5, [16])
take('WaterFlipBooks/Water_Splash_9.png', 7, [33])
for name in ['BloodSmear_Pickbook.png', 'BloodSmear_Pickbook02.png']:
    im = Image.open(os.path.join(T, name)).convert('RGB')
    w = im.width // 2
    for q in range(4):
        c = im.crop(((q % 2) * w, (q // 2) * w, (q % 2 + 1) * w, (q // 2 + 1) * w)).convert('L')
        l = c.point(lambda v: 90 + v * 165 // 255)
        a = c.point(lambda v: min(255, v * 3))
        if name.endswith('02.png'):
            l, a = ImageOps.mirror(l), ImageOps.mirror(a)
        splats.append(crop_content(Image.merge('RGBA', (l, l, l, a))))
assert len(splats) == 16, len(splats)
for i, s in enumerate(splats):
    atlas.paste(s, ((i % 8) * C, 2048 + (i // 8) * C))

atlas.save(OUT, 'WEBP', quality=72, alpha_quality=80, method=6)
print(OUT, os.path.getsize(OUT) // 1024, 'KB')
if len(sys.argv) > 2:
    prev = Image.new('RGB', atlas.size, (60, 60, 60))
    red = Image.new('RGB', atlas.size, (150, 6, 8))
    prev.paste(red, (0, 0), atlas.getchannel('A'))
    prev.thumbnail((768, 960)); prev.save(sys.argv[2])
