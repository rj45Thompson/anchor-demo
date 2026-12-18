# Paints ui/logo.png: the SUDS & THUNDER title lettering (hot pink SUDS, cyan THUNDER, ink outline, neon glow, a bolt).  py -3 make_title.py
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import math, random
random.seed(7)
W, H = 1400, 620
imp = 'C:/Windows/Fonts/impact.ttf'
def lettering(txt, size, grad, y, track=6):
    f = ImageFont.truetype(imp, size)
    ws = [f.getlength(c) for c in txt]; tw = sum(ws) + track * (len(txt) - 1)
    x = (W - tw) / 2
    mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
    for c, w in zip(txt, ws): d.text((x, y), c, font=f, fill=255); x += w + track
    # vertical gradient fill
    bbox = mask.getbbox(); g = Image.new('RGB', (W, H))
    gd = ImageDraw.Draw(g)
    for yy in range(bbox[1], bbox[3] + 1):
        t = (yy - bbox[1]) / max(1, bbox[3] - bbox[1])
        stops = grad; i = min(len(stops) - 2, int(t * (len(stops) - 1)))
        lt = t * (len(stops) - 1) - i
        col = tuple(int(stops[i][k] * (1 - lt) + stops[i + 1][k] * lt) for k in range(3))
        gd.line([(0, yy), (W, yy)], fill=col)
    return mask, g
out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
def place(mask, grad, glow, outline=14):
    global out
    gl = mask.filter(ImageFilter.MaxFilter(21)).filter(ImageFilter.GaussianBlur(26))
    glow_l = Image.new('RGBA', (W, H), glow + (0,)); glow_l.putalpha(gl.point(lambda v: int(v * .85)))
    out = Image.alpha_composite(out, glow_l)
    ink = mask.filter(ImageFilter.MaxFilter(outline * 2 + 1))
    shadow = ImageChops.offset(ink, 10, 12)
    sl = Image.new('RGBA', (W, H), (8, 4, 14, 255)); sl.putalpha(shadow); out = Image.alpha_composite(out, sl)
    il = Image.new('RGBA', (W, H), (14, 8, 22, 255)); il.putalpha(ink); out = Image.alpha_composite(out, il)
    fl = grad.convert('RGBA'); fl.putalpha(mask); out = Image.alpha_composite(out, fl)
    # scratched wear
    wear = Image.new('L', (W, H), 0); wd = ImageDraw.Draw(wear)
    for _ in range(140):
        x = random.randint(0, W); y = random.randint(0, H); wd.line([(x, y), (x + random.randint(10, 60), y + random.randint(-3, 3))], fill=random.randint(60, 200), width=random.randint(1, 2))
    wear = ImageChops.multiply(wear, mask); wl = Image.new('RGBA', (W, H), (20, 10, 28, 255)); wl.putalpha(wear.point(lambda v: v // 2)); out = Image.alpha_composite(out, wl)
# bolt behind everything
bolt = Image.new('L', (W, H), 0); bd = ImageDraw.Draw(bolt)
bd.polygon([(760, 20), (560, 330), (690, 330), (610, 600), (900, 250), (760, 250), (840, 20)], fill=255)
place(bolt, Image.new('RGB', (W, H), (255, 214, 64)), (255, 190, 40), 6)
m1, g1 = lettering('SUDS', 330, [(255, 120, 170), (255, 45, 111), (190, 10, 70)], 10, 10)
place(m1, g1, (255, 45, 111))
m2, g2 = lettering('& THUNDER', 190, [(170, 250, 255), (34, 228, 255), (10, 130, 200)], 365, 6)
place(m2, g2, (34, 228, 255))
out = out.crop(out.getbbox()); out.save('logo.png', optimize=True); print(out.size)
