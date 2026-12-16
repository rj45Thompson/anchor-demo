# Draws the game's UI plates: stitched denim buttons, a laundry-ticket panel, and the sewn shirt buttons of the touch pad.
# py -3 brawler/ui/make_plates.py   (needs Pillow)
import math, os, random
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__))
S = 3  # drawn large, scaled down for smooth edges
INK = (20, 16, 28, 255)

def denim(name, base, thread, press=0, grey=False):
    W, H = 240, 96
    im = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    r = random.Random(7)
    def cut(o, c):  # a patch with clipped corners, not a rounded one
        x0, y0, x1, y1 = o; k = 13 * S
        d.polygon([(x0 + k, y0), (x1 - k, y0), (x1, y0 + k), (x1, y1 - k), (x1 - k, y1), (x0 + k, y1), (x0, y1 - k), (x0, y0 + k)], fill=c)
    off = press * S
    if not press: cut((0, 6 * S, W * S, H * S), INK)
    cut((0, off, W * S, (H - 6) * S + off), INK)
    cut((4 * S, 4 * S + off, (W - 4) * S, (H - 10) * S + off), base + (255,))
    for _ in range(700):   # weave
        x, y = r.randint(6, W - 12) * S, r.randint(14, H - 26) * S + off
        v = r.randint(-22, 26)
        c = tuple(max(0, min(255, b + v)) for b in base) + (255,)
        d.line([(x, y), (x + 5 * S, y + 5 * S)], fill=c, width=S)
    def dash(a, b):
        n = int(math.dist(a, b) / (15 * S)) or 1
        for i in range(n):
            t0, t1 = i / n, (i + 0.58) / n
            d.line([(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)], fill=thread + (255,), width=3 * S)
    m = 13 * S; x0, y0, x1, y1 = m, m + off, W * S - m, (H - 6) * S - m + off
    dash((x0 + 8 * S, y0), (x1 - 8 * S, y0)); dash((x0 + 8 * S, y1), (x1 - 8 * S, y1))
    dash((x0, y0 + 8 * S), (x0, y1 - 8 * S)); dash((x1, y0 + 8 * S), (x1, y1 - 8 * S))
    for cx, cy in [(x0, y0), (x1, y0), (x0, y1), (x1, y1)]:   # copper rivets
        d.ellipse((cx - 6 * S, cy - 6 * S, cx + 6 * S, cy + 6 * S), fill=(120, 120, 128, 255) if grey else (217, 122, 43, 255), outline=INK, width=2 * S)
    im.resize((W, H), Image.LANCZOS).save(os.path.join(here, name))

denim('btn.png', (38, 74, 134), (255, 196, 61))
denim('btn-hover.png', (52, 100, 174), (255, 226, 130))
denim('btn-press.png', (26, 52, 100), (255, 196, 61), press=5)
denim('btn-off.png', (96, 100, 112), (168, 170, 178), grey=True)
denim('btn-red.png', (178, 52, 58), (255, 226, 130))

def ticket(name):
    W, H = 300, 300
    im = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pts = []; n = 15; tooth = 9 * S; top, bot = 0, H * S
    for i in range(n + 1): pts.append((i * W * S / n, top + (tooth if i % 2 else 0)))
    for i in range(n, -1, -1): pts.append((i * W * S / n, bot - (tooth if i % 2 else 0)))
    d.polygon(pts, fill=(246, 238, 216, 255))
    d.line(pts + [pts[0]], fill=INK, width=4 * S)
    d.rectangle((13 * S, 20 * S, (W - 13) * S, (H - 20) * S), outline=(178, 52, 58, 255), width=3 * S)
    for x in (24, W - 24):
        for y in (31, H - 31):
            d.ellipse(((x - 5) * S, (y - 5) * S, (x + 5) * S, (y + 5) * S), fill=(178, 52, 58, 255))
    im.resize((W, H), Image.LANCZOS).save(os.path.join(here, name))
ticket('ticket.png')

def pad(name, base, icon, press=False):
    N = 160
    im = Image.new('RGBA', (N * S, N * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = N * S / 2
    def disc(r, fill): d.ellipse((c - r * S, c - r * S, c + r * S, c + r * S), fill=fill)
    b = tuple(int(x * (0.72 if press else 1)) for x in base)
    disc(79, INK); disc(74, b + (255,)); disc(63, tuple(int(x * 0.82) for x in b) + (255,)); disc(59, b + (255,))
    for a in range(4):   # the four thread holes
        x, y = c + math.cos(a * math.pi / 2 + math.pi / 4) * 68 * S, c + math.sin(a * math.pi / 2 + math.pi / 4) * 68 * S
        d.ellipse((x - 4 * S, y - 4 * S, x + 4 * S, y + 4 * S), fill=INK)
    w = (255, 248, 231, 255)
    def P(pts): d.polygon([(x * S, y * S) for x, y in pts], fill=w, outline=INK, width=3 * S)
    def R(x0, y0, x1, y1): d.rectangle((x0 * S, y0 * S, x1 * S, y1 * S), fill=w, outline=INK, width=3 * S)
    if icon == 'punch':
        R(48, 52, 112, 108)
        for i in range(4): R(48 + i * 16, 38, 64 + i * 16, 66)
        R(40, 70, 90, 90); R(58, 108, 102, 122)
    elif icon == 'kick':
        P([(52, 34), (84, 34), (84, 84), (124, 92), (124, 122), (44, 122), (52, 80)]); R(44, 108, 124, 124)
    elif icon == 'jump':
        P([(80, 28), (122, 76), (97, 76), (97, 126), (63, 126), (63, 76), (38, 76)])
    elif icon == 'block':
        P([(38, 36), (122, 36), (122, 82), (80, 128), (38, 82)])
    elif icon == 'grab':
        R(52, 72, 110, 122)
        for i, t in enumerate([40, 30, 34, 46]): R(52 + i * 15, t, 66 + i * 15, 78)
        P([(52, 92), (30, 66), (42, 56), (60, 78)])
    elif icon == 'special':
        P([(94, 24), (42, 90), (76, 90), (64, 136), (120, 64), (84, 64)])
    elif icon == 'pause':
        R(50, 40, 72, 120); R(88, 40, 110, 120)
    im.resize((N, N), Image.LANCZOS).save(os.path.join(here, name))

for k, col in {'punch': (214, 64, 69), 'kick': (38, 110, 190), 'jump': (44, 160, 96), 'block': (110, 90, 180), 'grab': (226, 140, 34), 'special': (200, 66, 160), 'pause': (70, 74, 96)}.items():
    pad(f'pad-{k}.png', col, k); pad(f'pad-{k}-press.png', col, k, True)

def stick(name, r0, fill, ring):
    N = 200
    im = Image.new('RGBA', (N * S, N * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = N * S / 2
    d.ellipse((c - r0 * S, c - r0 * S, c + r0 * S, c + r0 * S), fill=fill, outline=INK, width=4 * S)
    n = 28
    for i in range(n):
        a0, a1 = i / n * 360, (i + 0.55) / n * 360; rr = (r0 - 12) * S
        d.arc((c - rr, c - rr, c + rr, c + rr), a0, a1, fill=ring, width=3 * S)
    im.resize((N, N), Image.LANCZOS).save(os.path.join(here, name))
stick('stick-base.png', 98, (38, 74, 134, 130), (255, 196, 61, 230))
stick('stick-knob.png', 98, (246, 238, 216, 225), (178, 52, 58, 255))

def coin(name):
    N = 64
    im = Image.new('RGBA', (N * S, N * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((2 * S, 2 * S, 62 * S, 62 * S), fill=(255, 200, 50, 255), outline=INK, width=3 * S)
    d.ellipse((12 * S, 12 * S, 52 * S, 52 * S), outline=(176, 116, 12, 255), width=3 * S)
    d.polygon([(32 * S, 17 * S), (44 * S, 36 * S), (32 * S, 47 * S), (20 * S, 36 * S)], fill=(176, 116, 12, 255))
    im.resize((N, N), Image.LANCZOS).save(os.path.join(here, name))
coin('quarter.png')
print('ok')
