"""Build the 9-slice frame set (UC-SBF20) from the Meshy text-to-image sources in polish/art_src.

    py void-titan/polish/tools/build_art.py

Source images are Nano Banana Pro renders on a flat #00FF00 ground (prompts in NIGHT_2026-12-09.md). This keys the green
out to real alpha, despills the green fringe, crops to the artwork, resizes to the density the CSS uses, makes the button's
hover and pressed variants by recolouring/darkening the same artwork, and writes webp files to void-titan/ui/.
Prints the slice numbers theme.css relies on."""
import numpy as np, json
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "polish" / "art_src"; OUT = ROOT / "ui"; OUT.mkdir(exist_ok=True)

def key(path):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    s = g - np.maximum(r, b)                      # how green beyond the other channels
    al = np.clip(1 - (s - 25) / 70, 0, 1)         # 0 for the ground, 1 for artwork, a ramp on the anti-aliased edge
    # despill: pull green down to the larger of red/blue on fringe pixels
    fringe = (s > 0) & (al > 0)
    g2 = np.where(fringe, np.minimum(g, np.maximum(r, b) + 4), g)
    out = np.dstack([r, g2, b, al * 255]).astype(np.uint8)
    im = Image.fromarray(out, "RGBA")
    # drop specks (stray alpha islands far from the artwork) by cropping to the solid-alpha bbox
    bb = Image.fromarray((al > .5).astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5)).getbbox()
    return im.crop(bb)

def save(im, name, width):
    h = round(im.height * width / im.width)
    im = im.resize((width, h), Image.LANCZOS)
    p = OUT / name; im.save(p, "WEBP", quality=88, method=6)
    print(f"{name}: {im.width}x{im.height}  {p.stat().st_size/1024:.1f} KB")
    return im

def hover(im):      # the cyan circuit lines go gold-white: the plate "wakes up"
    a = np.asarray(im).astype(np.float32); r, g, b, al = [a[..., i] for i in range(4)]
    cy = np.clip((np.minimum(g, b) - r - 10) / 60, 0, 1)     # cyan-ness
    gl = np.array([255, 196, 74], np.float32)
    for i, c in enumerate(gl): a[..., i] = a[..., i] * (1 - cy) + np.minimum(255, c * (.55 + cy * .6)) * cy
    out = Image.fromarray(a.astype(np.uint8), "RGBA")
    glow = out.filter(ImageFilter.GaussianBlur(5)); ga = np.asarray(glow).astype(np.float32); ga[..., 3] *= .0
    out = ImageEnhance.Brightness(out).enhance(1.12)
    return out

def pressed(im):    # darker, the cyan dimmed: the plate is pushed in
    a = np.asarray(im).astype(np.float32); a[..., :3] *= .62
    return Image.fromarray(a.astype(np.uint8), "RGBA")

panel = save(key(SRC / "panel_1.png"), "panel.webp", 372)
card_full = key(SRC / "panel_0.png")
card = save(card_full, "card.webp", 440)
save(hover(card), "card_hover.webp", 440)
btn_full = key(SRC / "button_1.png")
btn = btn_full.resize((520, round(btn_full.height * 520 / btn_full.width)), Image.LANCZOS)
# 9-slice for any button length (final pass 2026-12-10): the plate's top and bottom bars carry bent circuit traces next to each end cap,
# which stretched with the button. Keep each end cap WITH its rune plate and bent trace (x 0..CAP and W-CAP..W), and keep one straight
# run of the bar between them (x MID) as the only middle: theme.css tiles that run ('round'), so a long button repeats a straight
# trace instead of stretching a bent one. Numbers measured on the 520 px plate (alpha profile + zoomed crop of the top bar).
CAP, MID = 112, (220, 300)
btn = Image.fromarray(np.concatenate([np.asarray(btn)[:, :CAP], np.asarray(btn)[:, MID[0]:MID[1]], np.asarray(btn)[:, -CAP:]], axis=1), "RGBA")
w = btn.width
save(btn, "btn.webp", w); save(hover(btn), "btn_hover.webp", w); save(pressed(btn), "btn_pressed.webp", w)
print(f"theme.css button slice: 23 {CAP} 22 {CAP} (bars end at y 21 and start at y 117 of {btn.height})")
# rj-ui-touch-attack-plates: the round plate for the touch attack buttons. The straight run of the button's own top bar (brass + cyan trace) is bent
# round a circle, tiled a whole number of times so there is no seam; dark stone inside, clear outside. Same hover / pressed treatment as the plate.
def round_plate(btn, size=192, ss=3):
    bar = np.asarray(btn.crop((CAP, 0, CAP + MID[1] - MID[0], 22))).astype(np.float32)
    bh, bw = bar.shape[:2]
    S = size * ss; R = S / 2; T = S * .125
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) + .5 - R
    d = np.hypot(x, y); v = np.clip((R - d) / T * bh, 0, bh - 1).astype(int)
    reps = max(1, round(2 * np.pi * (R - T / 2) / (bw * T / bh)))
    u = (((np.arctan2(x, -y) / (2 * np.pi)) % 1) * reps * bw).astype(int) % bw
    out = bar[v, u].copy()
    inside = d < R - T * .9
    k = np.clip(d / (R - T), 0, 1)[..., None]
    stone = np.array([30, 25, 36], np.float32) * (1 - k) + np.array([10, 8, 14], np.float32) * k
    ring_a = out[..., 3:4] / 255
    under = (d < R - T * .2)[..., None]
    out[..., :3] = np.where(under, out[..., :3] * ring_a + stone * (1 - ring_a), out[..., :3])
    out[..., 3] = np.where(under[..., 0], np.maximum(out[..., 3], 218), out[..., 3])
    out[..., :3] = np.where(inside[..., None], stone, out[..., :3]); out[..., 3] = np.where(inside, 205, out[..., 3])
    out[..., 3] = np.where(d > R, 0, out[..., 3])
    return Image.fromarray(out.astype(np.uint8), "RGBA")
rnd_full = round_plate(btn)
def disabled(im):
    a = np.asarray(im).astype(np.float32); g = a[..., :3].mean(axis=2, keepdims=True); a[..., :3] = g * .55
    return Image.fromarray(a.astype(np.uint8), "RGBA")
for suf, im in (("", rnd_full), ("_hover", hover(rnd_full)), ("_pressed", pressed(rnd_full)), ("_off", disabled(rnd_full))): save(im, f"round{suf}.webp", 192)
# rj-menu-2g: the square close plate. The card's four scroll corners joined into one brass frame, dark stone inside, and a bevelled brass X.
def close_plate(card, lit=False):
    from PIL import ImageDraw
    N, K = 160, 80
    c = card.resize((440, round(card.height * 440 / card.width)), Image.LANCZOS); W, H = c.size
    im = Image.new("RGBA", (N, N))
    for sx, sy, dx, dy in ((0, 0, 0, 0), (W - K, 0, K, 0), (0, H - K, 0, K), (W - K, H - K, K, K)): im.paste(c.crop((sx, sy, sx + K, sy + K)), (dx, dy))
    g = np.linspace(0, 1, N)[:, None, None]; top, bot = ((58, 44, 20), (23, 16, 9)) if lit else ((38, 33, 44), (13, 10, 19))
    face = np.broadcast_to(np.array(top) * (1 - g) + np.array(bot) * g, (N, N, 3))
    ground = Image.fromarray(np.dstack([face, np.full((N, N), 255)]).astype(np.uint8), "RGBA")
    m = Image.new("L", (N, N)); ImageDraw.Draw(m).rectangle((10, 10, N - 11, N - 11), fill=255)
    base = Image.new("RGBA", (N, N)); base.paste(ground, (0, 0), m); im = Image.alpha_composite(base, im)
    def cross(width, fill, off=0):
        l = Image.new("RGBA", (N * 4, N * 4)); d = ImageDraw.Draw(l); a, b = 51 * 4, 109 * 4
        for p0, p1 in (((a, a), (b, b)), ((a, b), (b, a))):
            q = [(x, y + off * 4) for x, y in (p0, p1)]; d.line(q, fill=fill, width=width * 4)
            for x, y in q: r = width * 2; d.ellipse((x - r, y - r, x + r, y + r), fill=fill)
        return l.resize((N, N), Image.LANCZOS)
    for layer in (cross(25, (0, 0, 0, 215), 2), cross(17, (255, 222, 140, 255) if lit else (214, 172, 92, 255)), cross(7, (255, 246, 210, 255) if lit else (246, 222, 158, 255), -2)):
        im = Image.alpha_composite(im, layer)
    return im
save(close_plate(card_full), "close.webp", 160)
save(close_plate(hover(card_full), lit=True), "close_hover.webp", 160)
save(pressed(close_plate(card_full)), "close_pressed.webp", 160)
save(key(SRC / "banner_0.png"), "banner.webp", 560)
save(key(SRC / "divider_0.png"), "divider.webp", 640)
print(json.dumps({"panel": panel.size, "card": card.size, "btn": btn.size}))
