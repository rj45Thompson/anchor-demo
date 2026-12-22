# Shared: force hits on a seat and measure how white the pixels around its mallet get. Used by play.py and feel.py.
import io
from PIL import Image
PROJ = """([s]) => { const A = window.__ah, L = window.__L, d = A.S.pads[s], [x, z] = L.t3(d.x, d.y), v = L.camera.position.clone().set(x, 3, z).project(L.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * L.H + document.getElementById('stage').getBoundingClientRect().top, px: d.x, py: d.y }; }"""
def force_hit(p, seat, n=3):
    """n full-power hits on the mallet of `seat`, rendered; returns (cx, cy) of the mallet on screen"""
    p.evaluate("([s, n]) => { const A = window.__ah, L = window.__L, d = A.S.pads[s]; for (let i = 0; i < n; i++) L.hit(d.x + (i - 1) * 2, d.y, 1, s, false); }", [seat, n])
    return p.evaluate(PROJ, [seat])
def white_frac(png, cx, cy, half=30):
    im = Image.open(io.BytesIO(png)).convert('RGB'); W, H = im.size; box = im.crop((max(0, int(cx - half)), max(0, int(cy - half)), min(W, int(cx + half)), min(H, int(cy + half)))); px = list(box.getdata())
    return sum(1 for r, g, b in px if r >= 250 and g >= 250 and b >= 250) / max(1, len(px)), box
