"""Bakes tex/<name>.webp, -n.webp (normal) and -h.webp (height) from the SDXL pictures.  py this.py <png folder> <out folder>"""
import sys, os, glob
import numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
for f in sorted(glob.glob(src + '/*.png')):
    k = os.path.splitext(os.path.basename(f))[0]
    im = Image.open(f).convert('RGB')
    im.save(f'{out}/{k}.webp', 'WEBP', quality=76, method=6)
    g = im.convert('L').resize((512, 512))
    big = Image.new('L', (512 * 3, 512 * 3))
    for i in range(3):
        for j in range(3): big.paste(g, (i * 512, j * 512))
    h = np.asarray(big.filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 255
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 3.2
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 3.2
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n[512:1024, 512:1024] * 0.5 + 0.5) * 255).astype('uint8')).save(f'{out}/{k}-n.webp', 'WEBP', quality=72, method=6)
    hh = big.filter(ImageFilter.GaussianBlur(5)).crop((512, 512, 1024, 1024)).resize((256, 256))
    a = np.asarray(hh, np.float32); a = (a - a.min()) / max(1, a.max() - a.min()) * 255
    Image.fromarray(a.astype('uint8')).save(f'{out}/{k}-h.webp', 'WEBP', quality=70, method=6)
print(sum(os.path.getsize(x) for x in glob.glob(out + '/*.webp')) // 1024, 'KB')
