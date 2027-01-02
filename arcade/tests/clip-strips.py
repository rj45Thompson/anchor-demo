# frames of clip-film.mjs -> one strip per game (4x4 of 320x180) arcade/choose/clips/<id>.webp, its still <id>.jpg.webp, and a check sheet.
#   python arcade/tests/clip-strips.py <framesdir> [id,id]
import glob, os, sys
from PIL import Image, ImageChops, ImageStat, ImageDraw
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
src = sys.argv[1]; out = R + '/choose/clips'; os.makedirs(out, exist_ok=True)
ids = sys.argv[2].split(',') if len(sys.argv) > 2 else sorted({os.path.basename(p).rsplit('_', 1)[0] for p in glob.glob(src + '/*_[0-9][0-9].jpg')})
BOXED = {'doom': 'low', 'doommods': 'low', 'jazz': 'mid', 'tyrian': 'mid', 'omf': 'mid'}
for g in ids:
    big = [Image.open(p).convert('RGB') for p in sorted(glob.glob(f'{src}/{g}_[0-9][0-9].jpg'))]
    if g == 'starfighter': big = [f.crop((120, 90, 840, 495)) for f in big]   # the old page's notice along the top is not the game
    if g in BOXED:   # an old 4:3 game stands in black bars with the site's buttons beside it: keep the game, as 16:9 from its lower part
        big = [f.crop((120, 24, 840, 429) if BOXED[g] == 'top' else (120, 112, 840, 517)) for f in big]
    fs = [f.resize((320, 180), Image.LANCZOS) for f in big]
    if len(fs) < 16: print('short', g); continue
    sheet = Image.new('RGB', (1280, 720))
    for i, f in enumerate(fs[:16]): sheet.paste(f, ((i % 4) * 320, (i // 4) * 180))
    move = sum(sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3 for a, b in zip(fs, fs[1:])) / 15
    sheet.save(f'{out}/{g}.webp', 'WEBP', quality=58, method=6)
    fs[int(os.environ.get('STILL', '8'))].save(f'{out}/{g}.still.webp', 'WEBP', quality=70, method=6)
    print(g, 'motion', round(move, 1), os.path.getsize(f'{out}/{g}.webp') // 1024, 'KB')
