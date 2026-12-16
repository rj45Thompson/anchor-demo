"""Draws Saltwater Slam's UI art into volley/ui/. py -3 volley/tests/make_ui.py (Pillow, Windows fonts)"""
import json, math, random, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ui')
INK = (38, 22, 14, 255)
S = 2  # supersample

def wood(w, h, base, seed, jag=10):
    r = random.Random(seed)
    W, H = w*S, h*S
    im = Image.new('RGBA', (W, H))
    m = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(m)
    pts = []
    n = 12
    for i in range(n+1): pts.append((jag*S + (W-2*jag*S)*i/n, (6 + r.random()*5)*S))
    for i in range(1, 4): pts.append((W - (4 + r.random()*jag)*S, H*i/4))
    for i in range(n+1): pts.append((W-jag*S - (W-2*jag*S)*i/n, H-(8 + r.random()*5)*S))
    for i in range(3, 0, -1): pts.append(((4 + r.random()*jag)*S, H*i/4))
    d.polygon(pts, fill=255)
    fill = Image.new('RGBA', (W, H), base + (255,))
    g = ImageDraw.Draw(fill)
    for _ in range(int(h*0.9)):
        y = r.random()*H; k = r.uniform(-38, 34)
        c = tuple(max(0, min(255, int(v+k))) for v in base) + (255,)
        ph = r.random()*6; a = r.uniform(1, 5)*S
        line = [(x, y + math.sin(x/(60*S)+ph)*a) for x in range(0, W+20, 16)]
        g.line(line, fill=c, width=r.randint(1, 3)*S)
    for _ in range(3):
        x, y = r.random()*W, r.random()*H; rx = r.uniform(8, 18)*S
        for k in range(3):
            g.ellipse((x-rx-k*6*S, y-rx*.4-k*3*S, x+rx+k*6*S, y+rx*.4+k*3*S), outline=tuple(int(v*.62) for v in base)+(255,), width=S)
    # lit top edge, shaded bottom edge
    g.rectangle((0, 0, W, 16*S), fill=None)
    im.paste(fill, (0, 0), m)
    edge = m.filter(ImageFilter.MinFilter(4*S+1))
    out = Image.new('RGBA', (W, H)); out.paste(Image.new('RGBA', (W, H), INK), (0, 0), m); out.paste(im, (0, 0), edge)
    return out

def nail(im, x, y):
    d = ImageDraw.Draw(im); x*=S; y*=S; q = 7*S
    d.ellipse((x-q, y-q, x+q, y+q), fill=(120, 130, 140, 255), outline=INK, width=2*S)
    d.ellipse((x-q*.5, y-q*.6, x, y-q*.1), fill=(225, 235, 240, 255))

def rope(im, x, h):
    d = ImageDraw.Draw(im)
    for i, y in enumerate(range(0, h, 12)):
        d.ellipse(((x-11)*S, (y-2)*S, (x+11)*S, (y+15)*S), fill=(226, 190, 120, 255) if i%2 else (205, 160, 92, 255), outline=INK, width=2*S)

def fin(im, name, w, h): im.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)

W_, H_ = 440, 100
states = {'plank': ((176, 122, 66), False), 'plank-hot': ((226, 150, 52), True), 'plank-down': ((128, 82, 42), True), 'plank-off': ((142, 138, 128), False)}
for name, (col, hot) in states.items():
    im = wood(W_, H_, col, 7)
    rope(im, 44, H_); rope(im, W_-44, H_)
    nail(im, 82, H_/2); nail(im, W_-82, H_/2)
    fin(im, name + '.png', W_, H_)

# sign board for menus
im = wood(720, 560, (156, 106, 58), 21, jag=16)
for x, y in ((40, 40), (680, 40), (40, 518), (680, 518)): nail(im, x, y)
fin(im, 'board.png', 720, 560)
# scoreboard
im = wood(520, 110, (120, 78, 40), 5)
nail(im, 24, 55); nail(im, 496, 55)
fin(im, 'score.png', 520, 110)

# touch buttons: buoys
def buoy(name, body, icon, down=False):
    n = 220*S; im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im)
    c = tuple(int(v*(.72 if down else 1)) for v in body)
    d.ellipse((4*S, 4*S, n-4*S, n-4*S), fill=(246, 236, 210, 255), outline=INK, width=6*S)
    for a in range(0, 360, 60):
        d.pieslice((4*S, 4*S, n-4*S, n-4*S), a, a+30, fill=c+(255,), outline=INK, width=4*S)
    k = 34*S
    d.ellipse((k, k, n-k, n-k), fill=c+(255,), outline=INK, width=6*S)
    d.arc((k+14*S, k+14*S, n-k-14*S, n-k-14*S), 195, 265, fill=(255, 255, 255, 190), width=9*S)
    m = n/2; u = S
    if icon == 'hit':
        d.ellipse((m-48*u, m-48*u, m+48*u, m+48*u), fill=(255, 250, 235, 255), outline=INK, width=6*u)
        d.arc((m-110*u, m-48*u, m-8*u, m+48*u), -55, 55, fill=INK, width=6*u)
        d.arc((m+8*u, m-48*u, m+110*u, m+48*u), 125, 235, fill=INK, width=6*u)
        d.line((m-44*u, m, m+44*u, m), fill=INK, width=6*u)
    else:
        P = [(0, -56), (54, 0), (24, 0), (24, 50), (-24, 50), (-24, 0), (-54, 0)]
        q = [(m+x*u, m+y*u) for x, y in P]
        d.polygon(q, fill=(255, 250, 235, 255)); d.line(q+q[:2], fill=INK, width=6*u, joint='curve')
    fin(im, name, 220, 220)
for dn in (False, True):
    s = '-down' if dn else ''
    buoy(f'hit{s}.png', (230, 57, 70), 'hit', dn)
    buoy(f'jump{s}.png', (30, 136, 190), 'jump', dn)

# stick: a life ring and a shell knob
n = 280*S; im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im)
d.ellipse((4*S, 4*S, n-4*S, n-4*S), fill=(246, 236, 210, 190), outline=INK, width=5*S)
for a in range(20, 360, 90): d.pieslice((4*S, 4*S, n-4*S, n-4*S), a, a+42, fill=(230, 57, 70, 200), outline=INK, width=4*S)
hole = Image.new('L', (n, n), 255); ImageDraw.Draw(hole).ellipse((58*S, 58*S, n-58*S, n-58*S), fill=60)
a = im.getchannel('A'); from PIL import ImageChops; im.putalpha(ImageChops.multiply(a, hole))
ImageDraw.Draw(im).ellipse((58*S, 58*S, n-58*S, n-58*S), outline=INK, width=5*S)
fin(im, 'stick.png', 280, 280)
n = 130*S; im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im)
pts = [(n/2, n-10*S)] + [(n/2 + math.cos(math.radians(t))*58*S, n/2 - math.sin(math.radians(t))*(52+5*math.cos(t/180*math.pi*7))*S) for t in range(-25, 206, 5)]
d.polygon(pts, fill=(255, 196, 160, 255)); d.line(pts+pts[:2], fill=INK, width=5*S, joint='curve')
for t in range(10, 180, 26): d.line((n/2, n-16*S, n/2+math.cos(math.radians(t))*48*S, n/2-math.sin(math.radians(t))*44*S), fill=(190, 110, 90, 255), width=4*S)
fin(im, 'knob.png', 130, 130)
# pause: a small plank square
for name, col in (('pause.png', (176, 122, 66)), ('pause-down.png', (128, 82, 42))):
    im = wood(110, 110, col, 3, jag=7); d = ImageDraw.Draw(im)
    for x in (34, 62): d.rectangle((x*S, 30*S, (x+15)*S, 80*S), fill=(255, 248, 225, 255), outline=INK, width=3*S)
    fin(im, name, 110, 110)

# bitmap font atlases: chunky capitals with an ink outline, one per colour
chars = " !\"#%&'()*+,-./0123456789:?ABCDEFGHIJKLMNOPQRSTUVWXYZ<>·"
F = ImageFont.truetype('C:/Windows/Fonts/impact.ttf', 72)
cell = 112; cols = 12; rows = (len(chars)+cols-1)//cols
for name, col in (('white', (255, 250, 232)), ('gold', (255, 204, 51)), ('coral', (255, 92, 80)), ('aqua', (72, 222, 220))):
    at = Image.new('RGBA', (cols*cell, rows*cell)); d = ImageDraw.Draw(at); adv = {}
    for i, ch in enumerate(chars):
        x, y = (i%cols)*cell, (i//cols)*cell
        d.text((x+16, y+14), ch, font=F, fill=col+(255,), stroke_width=7, stroke_fill=INK)
        adv[ch] = round(F.getlength(ch), 1)
    at.save(os.path.join(OUT, f'font-{name}.png'), optimize=True)
json.dump({'cell': cell, 'cols': cols, 'size': 72, 'pad': 16, 'top': 14, 'chars': chars, 'adv': adv}, open(os.path.join(OUT, 'font.json'), 'w'))

# the logo
W2, H2 = 1000, 470
im = Image.new('RGBA', (W2, H2)); d = ImageDraw.Draw(im)
d.ellipse((330, 10, 670, 350), fill=(255, 190, 40, 255), outline=INK, width=9)
for i in range(3):
    y = 385 + i*26
    d.line([(90+i*40 + x, y + math.sin(x/38)*11) for x in range(0, 820-i*80, 6)], fill=[(72, 222, 220, 255), (30, 160, 200, 255), (20, 100, 160, 255)][i], width=18, joint='curve')
def word(t, y, size, fill):
    f = ImageFont.truetype('C:/Windows/Fonts/impact.ttf', size)
    w = f.getlength(t); lay = Image.new('RGBA', (W2, H2)); ld = ImageDraw.Draw(lay)
    for k in range(18, 0, -2): ld.text(((W2-w)/2+k*.7, y+k), t, font=f, fill=INK, stroke_width=9, stroke_fill=INK)
    ld.text(((W2-w)/2, y), t, font=f, fill=fill, stroke_width=9, stroke_fill=INK)
    ld.text(((W2-w)/2, y), t, font=f, fill=fill, stroke_width=3, stroke_fill=(255, 250, 232, 255))
    im.alpha_composite(lay.rotate(4, resample=Image.BICUBIC, center=(W2/2, y+size/2)))
word('SALTWATER', 45, 168, (30, 190, 205, 255))
word('SLAM', 195, 205, (240, 62, 60, 255))
im.save(os.path.join(OUT, 'logo.png'), optimize=True)
print('ok', sorted(os.listdir(OUT)))
