"""Build ui/pip_on.webp and ui/pip_off.webp (rj-ui-boss-star-pips): a carved five-point star for boss difficulty.

    py void-titan/polish/tools/build_pips.py

The metal is sampled from the game's own painted button plate (ui/btn.webp), so the pips match the plates beside them;
the carving is a bevel lit from the top left with a dark cut line around the star."""
import math, numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

UI = Path(__file__).resolve().parents[2] / "ui"
N, SS = 72, 4
S = N * SS

def star(r_out, r_in):
    c = S / 2; cy = c + S * .03
    pts = [(c + (r_out if k % 2 == 0 else r_in) * math.sin(k * math.pi / 5), cy - (r_out if k % 2 == 0 else r_in) * math.cos(k * math.pi / 5)) for k in range(10)]
    m = Image.new("L", (S, S), 0); ImageDraw.Draw(m).polygon(pts, fill=255)
    return m, pts, (c, cy)

body, pts, (cx, cy) = star(S * .465, S * .225)
rim = body.filter(ImageFilter.MaxFilter(13))

# facets: each of the ten triangles (centre, point, point) takes its brightness from how it faces the top-left light
light = Image.new("L", (S, S), 0); d = ImageDraw.Draw(light)
for k in range(10):
    a, b = pts[k], pts[(k + 1) % 10]
    mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy
    tip, valley = (a, b) if k % 2 == 0 else (b, a)
    nx, ny = -(tip[1] - cy), tip[0] - cx
    if nx * (valley[0] - cx) + ny * (valley[1] - cy) < 0: nx, ny = -nx, -ny
    f = (-.6 * nx - .8 * ny) / math.hypot(nx, ny)
    d.polygon([(cx, cy), a, b], fill=int(140 + 105 * f))
L = np.asarray(light.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 140

plate = Image.open(UI / "btn.webp").convert("RGBA")
p = np.asarray(plate).astype(np.float32)
rgb, al = p[..., :3], p[..., 3]
warm = (al > 250) & (rgb[..., 0] > rgb[..., 2] + 40) & (rgb[..., 0] > 110)
assert warm.sum() > 200, "no brass pixels found in btn.webp"
brass = np.median(rgb[warm], axis=0)
grain = plate.convert("L").resize((S, S)).filter(ImageFilter.GaussianBlur(2))
g = np.asarray(grain).astype(np.float32); g = 1 + (g - g.mean()) / 900

def make(name, base, gain):
    col = np.clip(base[None, None, :] * (L * g * gain)[..., None], 0, 255)
    out = np.zeros((S, S, 4), np.float32)
    r = np.asarray(rim).astype(np.float32) / 255; m = np.asarray(body).astype(np.float32)[..., None] / 255
    out[..., :3] = np.array([14, 9, 5]) * (1 - m) + col * m
    out[..., 3] = r * 255
    Image.fromarray(out.astype(np.uint8), "RGBA").resize((N, N), Image.LANCZOS).save(UI / name, quality=92, method=6)
    print(UI / name, (UI / name).stat().st_size, "bytes")

make("pip_on.webp", np.clip(brass * np.array([1.38, 1.28, .85]), 0, 255), 1.08)
make("pip_off.webp", brass * np.array([.58, .58, .66]), .9)
