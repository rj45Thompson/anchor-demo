# Makes tex/rope-albedo.png and tex/rope-normal.png: a twisted three-ply lock with fuzz. Own work, no source art, tiles along v (the length).
# py -3 core/cloth/tools/make_rope_tex.py
import numpy as np, os
from PIL import Image
W, H, PLY, TWISTS = 128, 512, 3, 5     # width = round the lock, height = along it; plies, twists per tile
rng = np.random.default_rng(11)
u = np.linspace(0, 1, W, endpoint=False)[None, :]; v = np.linspace(0, 1, H, endpoint=False)[:, None]
q = (u * PLY + v * TWISTS) % 1.0                       # coordinate across one twisting ply (tiles in both directions)
ridge = np.sin(np.pi * q) ** 0.8                       # a rounded ply
groove = 1 - ridge
def tile_noise(w, h, scale, seed):                     # tileable value noise
    r = np.random.default_rng(seed); g = r.random((h // scale + 1, w // scale + 1)); g[-1] = g[0]; g[:, -1] = g[:, 0]
    big = np.kron(g[:-1, :-1], np.ones((scale, scale)))
    k = np.ones(scale) / scale; sm = np.apply_along_axis(lambda x: np.convolve(np.r_[x[-scale:], x, x[:scale]], k, 'same')[scale:-scale], 1, big)
    return np.apply_along_axis(lambda x: np.convolve(np.r_[x[-scale:], x, x[:scale]], k, 'same')[scale:-scale], 0, sm)
fibre = np.sin((u * 140 + v * TWISTS * 140 / PLY + tile_noise(W, H, 8, 1) * 6) * 2 * np.pi) * 0.5 + 0.5   # fine hairs that follow the twist
fuzz = rng.random((H, W)); fuzz = (fuzz > 0.93) * rng.random((H, W))                                      # stray fibres
height = ridge * 0.75 + fibre * 0.12 + tile_noise(W, H, 4, 2) * 0.18 + fuzz * 0.15
# normal map from the height field (wraps, so it tiles)
dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5; dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5
s = 5.5; n = np.dstack([-dx * s, -dy * s, np.ones_like(height)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
normal = ((n * 0.5 + 0.5) * 255).astype(np.uint8)
# albedo: grey, light on the ridges, dark in the grooves (the material colour tints it), a little unevenness
alb = 0.38 + 0.55 * ridge ** 1.4 + 0.1 * fibre; alb *= 0.9 + 0.2 * tile_noise(W, H, 16, 3); alb -= 0.18 * groove ** 2
alb = (np.clip(alb, 0, 1) * 255).astype(np.uint8)
os.makedirs(os.path.join(os.path.dirname(__file__), '..', 'tex'), exist_ok=True)
Image.fromarray(normal).save(os.path.join(os.path.dirname(__file__), '..', 'tex', 'rope-normal.png'), optimize=True)
Image.fromarray(alb).save(os.path.join(os.path.dirname(__file__), '..', 'tex', 'rope-albedo.png'), optimize=True)
print('ok', W, H)
