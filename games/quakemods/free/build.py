# Makes this folder's *.gz from LibreQuake's own release (lite.zip, v0.10-beta, unpacked):
#   py -I build.py <unpacked lite/id1> <LibreQuake source tag v0.10-beta>
# Kept: the program (progs.dat, unchanged), art, models, sounds and the nine levels of episode 0. Left out: demos, .lit colour lights (this engine has none),
# music, the QuakeWorld program and the test level. Changed: sounds above 22,050 samples a second are brought down to that. The levels are files of their own, so
# the first PLAY loads the common part and one level, and the rest comes while you play.
import collections, gzip, io, json, pathlib, struct, sys, tarfile
import numpy as np
from scipy.signal import resample_poly
SRC, QC, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(__file__).resolve().parent
LEVELS = ['start'] + [f'lq_e0m{i}' for i in range(1, 9)]
F = {}
for p in ('pak0.pak', 'pak1.pak'):
    b = (SRC / p).read_bytes(); at, n = struct.unpack('<ii', b[4:12])
    for i in range(n // 64):
        name, a, l = struct.unpack('<56sii', b[at + i * 64:at + i * 64 + 64]); F[name.split(b'\0')[0].decode().lower()] = b[a:a + l]

def wav(name, d):
    at, C = 12, {}
    while at + 8 <= len(d):
        n = struct.unpack('<I', d[at + 4:at + 8])[0]; C.setdefault(d[at:at + 4], d[at + 8:at + 8 + n]); at += 8 + n + (n & 1)
    kind, ch, rate, _, _, bits = struct.unpack('<HHIIHH', C[b'fmt '][:16]); assert kind == 1 and ch == 1, name
    if rate <= 22050: return d
    x = np.frombuffer(C[b'data'], '<i2').astype(float) if bits == 16 else (np.frombuffer(C[b'data'], 'u1').astype(float) - 128) * 256
    g = np.gcd(22050, rate); y = resample_poly(x, 22050 // g, rate // g); y = np.clip(np.round(y if bits == 16 else y / 256), -32768 if bits == 16 else -128, 32767 if bits == 16 else 127)
    raw = y.astype('<i2').tobytes() if bits == 16 else (y + 128).astype('u1').tobytes()
    chunk = lambda k, v: k + struct.pack('<I', len(v)) + v + b'\0' * (len(v) & 1)
    body = b'WAVE' + chunk(b'fmt ', struct.pack('<HHIIHH', 1, 1, 22050, 22050 * bits // 8, bits // 8, bits)) + chunk(b'data', raw)
    if b'cue ' in C:   # where a sound that repeats starts again
        s = round(struct.unpack('<I', C[b'cue '][24:28])[0] * 22050 / rate); body += chunk(b'cue ', struct.pack('<IIIIIII', 1, 1, s, 0x61746164, 0, 0, s))
        if b'LIST' in C and b'ltxt' in C[b'LIST']: print('note: the loop length of', name, 'is dropped')
    return b'RIFF' + struct.pack('<I', len(body)) + body

def pak(files):
    data = b''; table = b''
    for n, d in files: table += struct.pack('<56sii', n.encode(), 12 + len(data), len(d)); data += d
    return b'PACK' + struct.pack('<ii', 12 + len(data), len(table)) + data + table
def put(name, d):
    z = gzip.compress(d, 9, mtime=0); (OUT / name).write_bytes(z); sizes[name] = len(z); print(f'{len(d):>10} {len(z):>10} {name}')

sizes = {}
leave = lambda n: n.endswith(('.lit', '.dem')) or n in ('qwprogs.dat', 'maps/dev.bsp', 'default_fte.cfg', 'default_darkplaces.cfg', 'default_$generic.cfg', 'gfx/mainmenu2.lmp') or n[5:-4] in LEVELS and n.startswith('maps/')
put('base.gz', pak([(n, wav(n, d) if n.endswith('.wav') else d) for n, d in sorted(F.items()) if not leave(n)]))
for m in LEVELS: put(m + '.gz', F[f'maps/{m}.bsp'])
(OUT / 'sizes.json').write_text(json.dumps(sizes, indent=1) + '\n', newline='\n')
# the source of the program, as the GPL asks: beside the program, not a link
b = io.BytesIO()
with tarfile.open(fileobj=b, mode='w') as t:
    for p in sorted((QC / 'qcsrc').rglob('*')):
        if p.is_file(): i = tarfile.TarInfo(str(p.relative_to(QC)).replace('\\', '/')); i.size = p.stat().st_size; t.addfile(i, p.open('rb'))
(OUT / 'progs-source.tar.gz').write_bytes(gzip.compress(b.getvalue(), 9, mtime=0))
