"""Build ui/padlock.webp (rj-ui-boss-lock-padlock): the carved brass padlock on a locked boss tile.

    py void-titan/polish/tools/build_padlock.py

Same method as build_pips.py: the metal is sampled from the game's own button plate (ui/btn.webp); the carving is a bevel
lit from the top left with a dark cut line round the shape and a keyhole cut into the body."""
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops

UI = Path(__file__).resolve().parents[2] / "ui"
N, SS = 96, 4
S = N * SS
u = lambda v: int(S * v)

body = Image.new("L", (S, S), 0); d = ImageDraw.Draw(body)
d.ellipse([u(.23), u(.07), u(.77), u(.61)], fill=255)
d.ellipse([u(.355), u(.195), u(.645), u(.485)], fill=0)
d.rectangle([0, u(.34), S, S], fill=0)
d.rectangle([u(.23), u(.34), u(.355), u(.50)], fill=255)
d.rectangle([u(.645), u(.34), u(.77), u(.50)], fill=255)
d.rounded_rectangle([u(.13), u(.43), u(.87), u(.94)], radius=u(.09), fill=255)
hole = Image.new("L", (S, S), 0); h = ImageDraw.Draw(hole)
h.ellipse([u(.415), u(.555), u(.585), u(.725)], fill=255)
h.polygon([(u(.47), u(.66)), (u(.53), u(.66)), (u(.57), u(.84)), (u(.43), u(.84))], fill=255)
metal = ImageChops.subtract(body, hole)
rim = body.filter(ImageFilter.MaxFilter(17))

z = np.asarray(metal.filter(ImageFilter.GaussianBlur(S * .022))).astype(np.float32) / 255
gy, gx = np.gradient(z)
lit = (gx * .6 + gy * .8)
L = np.clip(1 + lit / np.abs(lit).max() * .75, .3, 1.75)

plate = Image.open(UI / "btn.webp").convert("RGBA")
p = np.asarray(plate).astype(np.float32)
rgb, al = p[..., :3], p[..., 3]
warm = (al > 250) & (rgb[..., 0] > rgb[..., 2] + 40) & (rgb[..., 0] > 110)
assert warm.sum() > 200, "no brass pixels found in btn.webp"
base = np.clip(np.median(rgb[warm], axis=0) * np.array([1.22, 1.14, .82]), 0, 255)
grain = plate.convert("L").resize((S, S)).filter(ImageFilter.GaussianBlur(2))
g = np.asarray(grain).astype(np.float32); g = 1 + (g - g.mean()) / 900

col = np.clip(base[None, None, :] * (L * g)[..., None], 0, 255)
m = np.asarray(metal).astype(np.float32)[..., None] / 255
out = np.zeros((S, S, 4), np.float32)
out[..., :3] = np.array([14, 9, 5]) * (1 - m) + col * m
out[..., 3] = np.asarray(rim).astype(np.float32)
dst = UI / "padlock.webp"
Image.fromarray(out.astype(np.uint8), "RGBA").resize((N, N), Image.LANCZOS).save(dst, quality=92, method=6)
print(dst, dst.stat().st_size, "bytes")
