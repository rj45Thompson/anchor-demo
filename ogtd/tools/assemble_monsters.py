# Cuts the SDXL renders in tools/_raw out of their grey ground (u2net via rembg, cached locally; a flood-fill key if it is missing),
# crops each to its box, and packs a 4x4 sheet of 384 px cells (assets/monsters/monsters.webp) plus a 192 px phone sheet (monsters_low.webp).
# py -3 ogtd/tools/assemble_monsters.py [id=seed ...]   (default: the first render of each monster; id=seed picks another)
import sys, os, json, glob, numpy as np
from PIL import Image
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'assets', 'monsters'); RAW = os.path.join(HERE, '_raw'); os.makedirs(OUT, exist_ok=True)
IDS = ['runner', 'brute', 'flyer', 'medic', 'splitter', 'burrower', 'warden', 'mini', 'bossBrute', 'bossQueen', 'bossWyrm', 'bossWarlord', 'bossTitan', 'coin', 'puff']
_sess = None
def key(im):
    # u2net (rembg, cached locally) cuts the monster out; the flood-fill key below is the fallback
    global _sess
    try:
        from rembg import remove, new_session
        _sess = _sess or new_session('u2net')
        o = remove(im.convert('RGB'), session=_sess).convert('RGBA')
        a = np.asarray(o.getchannel('A')).astype(np.float32) / 255
        a = np.clip((a - 0.15) / 0.7, 0, 1)
        o.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
        return o
    except Exception as e:
        print('rembg unavailable, flood key:', e)
    return key_flood(im)

def key_flood(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    d = np.sqrt(((a - bg) ** 2).sum(-1))
    far = d > 38                                   # clearly not the ground
    lab, n = ndi.label(~far)                       # ground = pixels near the ground colour that touch the border
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    ground = np.isin(lab, list(edge))
    fg = ~ground
    fg = ndi.binary_opening(fg, iterations=2); fg = ndi.binary_fill_holes(fg)
    lab2, n2 = ndi.label(fg)
    if n2 > 1:
        sizes = ndi.sum(fg, lab2, range(1, n2 + 1)); keep = [i + 1 for i, s in enumerate(sizes) if s > sizes.max() * 0.04]; fg = np.isin(lab2, keep)
    alpha = ndi.gaussian_filter(fg.astype(np.float32), 1.2); alpha = np.clip((alpha - 0.35) / 0.4, 0, 1)
    rgb = a.copy()
    rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')

def crop_square(im, size, pad=0.06):
    bb = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    im = im.crop(bb); w, h = im.size; s = max(w, h); k = size * (1 - 2 * pad) / s
    im = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    cell = Image.new('RGBA', (size, size), (0, 0, 0, 0)); cell.paste(im, ((size - im.width) // 2, size - im.height - round(size * pad)), im)
    return cell


pick = dict(a.split('=') for a in sys.argv[1:] if '=' in a)
cells = {}
for mid in IDS:
    fs = sorted(glob.glob(os.path.join(RAW, mid + '_*.png')))
    f = os.path.join(RAW, f'{mid}_{pick[mid]}.png') if mid in pick else (fs[0] if fs else None)
    if not f: print('missing', mid); continue
    cells[mid] = crop_square(key(Image.open(f)), 384); print('cut', mid, os.path.basename(f), flush=True)
ids = [m for m in IDS if m in cells]
sheet = Image.new('RGBA', (1536, 1536), (0, 0, 0, 0)); low = Image.new('RGBA', (768, 768), (0, 0, 0, 0)); meta = {}
for i, mid in enumerate(ids):
    x, y = (i % 4) * 384, (i // 4) * 384; sheet.paste(cells[mid], (x, y)); low.paste(cells[mid].resize((192, 192), Image.LANCZOS), (x // 2, y // 2)); meta[mid] = [i % 4, i // 4]
sheet.save(os.path.join(OUT, 'monsters.webp'), quality=84, method=6); low.save(os.path.join(OUT, 'monsters_low.webp'), quality=80, method=6)
json.dump({'cell': 384, 'cols': 4, 'cells': meta}, open(os.path.join(OUT, 'monsters.json'), 'w'))
bg = Image.new('RGBA', sheet.size, (70, 150, 70, 255)); bg.alpha_composite(sheet); bg.convert('RGB').resize((1024, 1024)).save(os.path.join(HERE, '_sheet_preview.png'))
print('sheet', ids, os.path.getsize(os.path.join(OUT, 'monsters.webp')) // 1024, 'KB')
