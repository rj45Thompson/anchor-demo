# The models-and-pictures sweep's items, one per argument: hawk (Hawk's avatar portrait is her, not exploded triangles fanned across the
# left of the frame), amp (no "Meshy" lettering painted on Juke Box's amp stacks: the white script in the texture), thumb (the Memory
# Sentinel card picture has no black strip baked under it).
import io, json, pathlib, struct, sys
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[4]; what = sys.argv[1]
if what == 'hawk':
    im = Image.open(ROOT / 'arcade/avatars/hawk.webp').convert('RGBA'); w, h = im.size
    a = im.getchannel('A').crop((0, int(h * .5), int(w * .2), h)); n = sum(a.histogram()[128:]) / (a.width * a.height)
    good, info = n < .55, f'{n:.0%} of the lower left fifth is drawn on'
elif what == 'amp':
    b = (ROOT / 'jukebox/models/venue_amp.glb').read_bytes()
    n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + n]); o = 20 + n + 8
    v = j['bufferViews'][j['images'][0]['bufferView']]; s = o + v.get('byteOffset', 0)
    im = Image.open(io.BytesIO(b[s:s + v['byteLength']])).convert('RGB')
    k = sum(1 for p in im.getdata() if min(p) > 150 and max(p) - min(p) < 40) / (im.width * im.height)
    good, info = k < .004, f'{k:.2%} of the amp texture is white lettering'
else:
    im = Image.open(ROOT / 'thumbs/memsentinel.jpg').convert('RGB'); w, h = im.size; rows = 0
    for y in range(h - 1, -1, -1):
        if max(max(p) for p in im.crop((0, y, w, y + 1)).getdata()) < 40: rows += 1
        else: break
    good, info = rows < 6, f'{rows} black rows under the picture'
print(('ok   ' if good else 'FAIL ') + what + ': ' + info); sys.exit(0 if good else 1)
