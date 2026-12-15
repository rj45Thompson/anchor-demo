# keeper-sign: the shopkeeper's model carries no lettered signs. Measured on the colour map: the two sign plates hold no dark text strokes.
import struct, json, io, sys, pathlib
from PIL import Image, ImageFilter
p = (pathlib.Path(__file__).resolve().parents[3] / 'shop' / 'keeper.glb').read_bytes()
n = struct.unpack('<I', p[12:16])[0]; j = json.loads(p[20:20 + n]); base = 20 + n + 8
bv = j['bufferViews'][j['images'][1]['bufferView']]; o = base + bv.get('byteOffset', 0)
im = Image.open(io.BytesIO(p[o:o + bv['byteLength']])).convert('L').resize((1024, 1024))
# edge energy inside each plate: lettering is full of sharp edges, a blank plate is not
res = [sum(1 for v in im.crop(box).filter(ImageFilter.FIND_EDGES).crop((2, 2, box[2] - box[0] - 2, box[3] - box[1] - 2)).get_flattened_data() if v > 60) for box in [(20, 882, 145, 928), (176, 884, 300, 990)]]
ok = max(res) < 40
print(('ok   ' if ok else 'FAIL ') + f'sharp pixels on the two sign plates: {res}'); sys.exit(0 if ok else 1)
