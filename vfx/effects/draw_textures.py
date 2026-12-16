# Draws the sample effects' textures from nothing (no source images): python draw_textures.py
import math, os, random
from PIL import Image, ImageFilter
here = os.path.dirname(os.path.abspath(__file__))
N = 128
def save(name, alpha):
    im = Image.new('RGBA', (N, N), (255, 255, 255, 0)); im.putalpha(alpha)
    im.save(os.path.join(here, name), 'WEBP', quality=88)
def field(fn):
    a = Image.new('L', (N, N)); c = (N - 1) / 2
    a.putdata([int(255 * min(1, max(0, fn((x - c) / c, (y - c) / c)))) for y in range(N) for x in range(N)]); return a
save('glow.webp', field(lambda x, y: max(0, 1 - math.hypot(x, y)) ** 2))
save('spark.webp', field(lambda x, y: max(0, 1 - abs(x)) ** 1.5 * max(0, 1 - abs(y) * 4) ** 2))
random.seed(5)
blobs = [(random.uniform(-.45, .45), random.uniform(-.45, .45), random.uniform(.25, .5)) for _ in range(14)]
puff = field(lambda x, y: sum(.45 * max(0, 1 - math.hypot(x - a, y - b) / r) ** 2 for a, b, r in blobs) * max(0, 1 - math.hypot(x, y) ** 3))
save('puff.webp', puff.filter(ImageFilter.GaussianBlur(2)))
