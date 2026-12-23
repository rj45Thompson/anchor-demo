# Painted arcade buttons for the six attack pads: a domed plastic disc with a lit top edge and a dark underside, a ring that gets thicker and brighter with strength
# (light, medium, heavy), the white fist or boot taken from the old pad art and drawn bigger with strength. Pressed: the dome sinks, darker, the icon drops 3 px.
#   py -3 brawler/ui/make_mv.py
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math, os
HERE = os.path.dirname(os.path.abspath(__file__)); S = 320; OUT = 160
def icon_mask(name):   # the white shape of the old pad icon
    im = Image.open(os.path.join(HERE, name)).convert('RGBA'); px = im.load(); w, h = im.size; m = Image.new('L', (w, h), 0); mp = m.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 200 and min(r, g, b) > 215: mp[x, y] = 255
    return m.crop(m.getbbox())
def disc(base, rim, ring_w, ring_col, pressed):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); cx = cy = S // 2; R = S // 2 - 8
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse((cx - R + 4, cy - R + (6 if not pressed else 2), cx + R + 4, cy + R + (10 if not pressed else 4)), fill=(0, 0, 0, 150)); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(7)))
    d.ellipse((cx - R, cy - R, cx + R, cy + R), fill=rim)   # the rim (dark edge)
    oy = 4 if pressed else 0
    # the dome: a radial gradient, lit from the top left
    dome = Image.new('RGBA', (S, S), (0, 0, 0, 0)); dp = dome.load(); r2 = R - ring_w - 6
    for y in range(S):
        for x in range(S):
            dx, dy = x - cx, y - cy - oy
            dist = math.hypot(dx, dy)
            if dist <= r2:
                t = dist / r2; lx, ly = -0.45, -0.55; lit = max(0.0, 1 - math.hypot(dx / r2 - lx, dy / r2 - ly) / 1.25)
                k = (0.62 if pressed else 0.8) + 0.5 * lit * (0.6 if pressed else 1.0) - 0.28 * t * t
                dp[x, y] = (min(255, int(base[0] * k)), min(255, int(base[1] * k)), min(255, int(base[2] * k)), 255)
    mask = Image.new('L', (S, S), 0); ImageDraw.Draw(mask).ellipse((cx - r2, cy - r2 + oy, cx + r2, cy + r2 + oy), fill=255)
    im.alpha_composite(dome)
    ring = Image.new('RGBA', (S, S), (0, 0, 0, 0)); rd = ImageDraw.Draw(ring); rd.ellipse((cx - R + 4, cy - R + 4, cx + R - 4, cy + R - 4), outline=ring_col, width=ring_w)   # strength ring
    im.alpha_composite(ring)
    if not pressed:   # the lit edge on the top left of the dome and a small specular spot
        hl = Image.new('RGBA', (S, S), (0, 0, 0, 0)); hd = ImageDraw.Draw(hl); hd.arc((cx - r2, cy - r2, cx + r2, cy + r2), 195, 285, fill=(255, 255, 255, 190), width=7); hd.ellipse((cx - r2 * 0.55, cy - r2 * 0.72, cx - r2 * 0.12, cy - r2 * 0.42), fill=(255, 255, 255, 120)); im.alpha_composite(hl.filter(ImageFilter.GaussianBlur(2.2)))
    return im, oy
def button(kind, strength, pressed):
    base = {'punch': (214, 52, 70), 'kick': (36, 112, 214)}[kind]; rim = (24, 16, 34, 255)
    ring_w, ring_col, isz = {1: (5, (255, 236, 200, 230), 0.46), 2: (11, (255, 214, 110, 245), 0.58), 3: (18, (255, 196, 40, 255), 0.72)}[strength]
    im, oy = disc(base, rim, ring_w, ring_col, pressed)
    ic = icon_mask('pad-punch.png' if kind == 'punch' else 'pad-kick.png'); r2 = S // 2 - 8 - ring_w - 6
    sc = (2 * r2 * isz) / max(ic.size); ic = ic.resize((max(1, int(ic.size[0] * sc)), max(1, int(ic.size[1] * sc))), Image.LANCZOS)
    glyph = Image.new('RGBA', ic.size, (255, 248, 231, 255)); glyph.putalpha(ic)
    shadow = Image.new('RGBA', ic.size, (20, 16, 28, 230)); shadow.putalpha(ic)
    x = (S - ic.size[0]) // 2; y = (S - ic.size[1]) // 2 + oy - 6
    im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(1.5)), (x + 3, y + 5)); im.alpha_composite(glyph, (x, y))
    return im.resize((OUT, OUT), Image.LANCZOS)
for kind, names in (('punch', ['jab', 'hook', 'upper']), ('kick', ['front', 'kick', 'heavykick'])):
    for i, n in enumerate(names):
        for pressed in (False, True): button(kind, i + 1, pressed).save(os.path.join(HERE, f'mv-{n}{"-press" if pressed else ""}.png'))
print('made', [f for f in os.listdir(HERE) if f.startswith('mv-')])
