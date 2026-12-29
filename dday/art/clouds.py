"""Makes the three pictures the night shaders read (js/world.js): cloud-deck.webp (how high the cloud tops are), cloud-light.webp (how the moon lights them) and sea.webp (the height of the swell).
Pure arithmetic, no photograph and no model. Each repeats without a seam. The light is baked for the moon of js/world.js: x grows to the right of the picture, z downwards.
py -3 dday/art/clouds.py [preview folder]"""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
HERE = pathlib.Path(__file__).parent; N = 768; TILE = 6000.0; PX = TILE / N; MOON = np.array([-0.756, 0.282, -0.591]); rnd = np.random.default_rng(1944)
blur = lambda a, m: gaussian_filter(a, m / PX, mode='wrap')
def noise(m): a = blur(rnd.standard_normal((N, N)), m); return a / a.std()
# heaps on heaps: each size of round top sits on the ones before it
base = noise(620) * 70 + noise(1500) * 60
h = base - base.min() * .5
for r, n, up, sink in ((760, 46, .42, .5), (400, 190, .55, .45), (210, 800, .62, .4), (105, 3300, .66, .45), (52, 13000, .66, .5), (27, 42000, .6, .55)):
    was = h.copy(); mean = blur(was, r * 1.5)
    for x, y, k in zip(rnd.uniform(0, N, n), rnd.uniform(0, N, n), rnd.uniform(.55, 1.15, n)):
        R = r * k / PX; i = np.arange(int(np.floor(x - R)), int(np.ceil(x + R)) + 1); j = np.arange(int(np.floor(y - R)), int(np.ceil(y + R)) + 1)
        c = was[int(y) % N, int(x) % N]
        if r < 700 and c < mean[int(y) % N, int(x) % N] - r * .12: continue   # nothing grows in the hollows
        d2 = ((i - x) ** 2)[None, :] + ((j - y) ** 2)[:, None]; dome = c + (np.sqrt(np.clip(1 - d2 / R ** 2, 0, 1)) - sink) * r * k * up; ix = np.ix_(j % N, i % N)
        h[ix] = np.where(d2 < R * R, np.maximum(h[ix], dome), h[ix])
yy, xx = np.mgrid[0:N, 0:N].astype(float); h = map_coordinates(h, [yy + noise(60) * 14 / PX, xx + noise(60) * 14 / PX], order=1, mode='grid-wrap'); h = blur(h, 11)
lo, hi = np.percentile(h, (.8, 100)); h = np.clip((h - lo) / (hi - lo), 0, 1); HIGH = 520.0; H = h * HIGH   # metres
soft = .45 * blur(H, 14) + .55 * blur(H, 40)   # vapour, not rock: the small lumps count for less
gy, gx = (np.roll(soft, -1, 0) - np.roll(soft, 1, 0)) / (2 * PX), (np.roll(soft, -1, 1) - np.roll(soft, 1, 1)) / (2 * PX)
face = np.clip((-gx * MOON[0] + MOON[1] * 1.6 - gy * MOON[2]) / np.sqrt(gx ** 2 + gy ** 2 + 1), 0, 1)
flat = np.hypot(MOON[0], MOON[2]); over = np.zeros_like(H)
for s in np.geomspace(PX * 1.5, HIGH * flat / MOON[1] * .75, 46): over = np.maximum(over, map_coordinates(H, [yy + MOON[2] / flat * s / PX, xx + MOON[0] / flat * s / PX], order=1, mode='grid-wrap') - soft - s * MOON[1] / flat)
direct = face * np.exp(-over / 60)   # soft: the light comes through the rims
open_sky = np.clip(.5 + (H - blur(H, 60)) / 120 + (H - blur(H, 240)) / 420, 0, 1)
L = blur(.42 * direct + .3 * blur(direct, 40) + .2 * blur(direct, 150) + .34 * open_sky, 7); a, b = np.percentile(L, (.4, 99.8)); L = np.clip((L - a) / (b - a), 0, 1)
save = lambda a, name, q: Image.fromarray(np.uint8(np.round(np.clip(a, 0, 1) * 255))).convert('RGB').save(HERE / name, 'WEBP', quality=q, method=6)
save(h, 'cloud-deck.webp', 82); save(L, 'cloud-light.webp', 80)
# the swell: long waves out of the west, a shorter sea across them, wind ripples
M = 512; v, u = np.mgrid[0:M, 0:M] / M * 2 * np.pi; s = np.zeros((M, M))
for _ in range(420):
    k = rnd.uniform(9, 16) if rnd.random() < .15 else 10 * 2 ** rnd.uniform(0, 3.6); t = (.5 if k < 17 else 1.0) * rnd.standard_normal() * .55 + .75; kx, ky = round(k * np.cos(t)), round(k * np.sin(t))
    if kx or ky: s += np.cos(kx * u + ky * v + rnd.uniform(0, 6.283)) / np.hypot(kx, ky) ** 1.15
s = (s - s.mean()) / s.std(); s = np.sign(s) * np.abs(s) ** 1.0 * .17 + .5
Image.fromarray(np.uint8(np.clip(s, 0, 1) * 255)).convert('RGB').save(HERE / 'sea.webp', 'WEBP', quality=84, method=6)
if len(sys.argv) > 1: o = pathlib.Path(sys.argv[1]); [Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255)).save(o / f'bake-{n}.png') for n, a in (('height', h), ('light', np.roll(L, (200, 200), (0, 1))), ('sea', s))]
for n in ('cloud-deck.webp', 'cloud-light.webp', 'sea.webp'): print(n, (HERE / n).stat().st_size)
