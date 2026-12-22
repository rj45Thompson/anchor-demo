# Air Hockey 12-22: re-tone the SDXL pinhole tile to an ice-white playing surface (image processing of the existing tile, no new art):
# the grid keeps its pattern as a cool grey-blue dot lattice on pale ice so the puck and mallets pop. Run once: py -3 air-hockey/tools/ice_surface.py
import os, numpy as np
from PIL import Image
A = os.path.join(os.path.dirname(__file__), '..', 'art')
ICE = np.array([236, 243, 250], float); DOT = np.array([132, 152, 182], float)
for n in ['pinhole', 'pinhole-low']:
    im = np.asarray(Image.open(os.path.join(A, n + '.webp')).convert('L'), float)
    lo, hi = np.percentile(im, 3), np.percentile(im, 97); t = np.clip((im - lo) / (hi - lo), 0, 1)       # 0 = darkest (holes), 1 = lightest
    k = (1 - t)[..., None] * 0.62                                                                          # how much of the dark lattice shows
    out = ICE * (1 - k) + DOT * k
    Image.fromarray(out.astype(np.uint8)).save(os.path.join(A, n + '.webp'), quality=88); print(n, out.mean(axis=(0, 1)).round())
