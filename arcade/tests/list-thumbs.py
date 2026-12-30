# makes the small FIND A GAME pictures (arcade/ui/list/<id>.webp, 128x72): the game's own picture when we have one (ui/cam-, ui/scr-, thumbs/), else the picture of its area.   python arcade/tests/list-thumbs.py
import os, re, sys
from PIL import Image
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(R + '/arcade/floor.js', encoding='utf8').read()
ids = re.findall(r"(?:^|[\s,{])'?([a-z0-9]+)'?: '([a-z]+)'", src.split('export const GAME_AREA')[1].split('delete GAME_AREA')[0])
ids += [('popstackgarden', 'puzzle')]
ALIAS = {'partygames': 'party-games', 'hurdle': 'party-hurdle', 'coinrain': 'party-coinrain', 'whack': 'party-whack', 'airhockey': 'airhockey', 'tidewall': 'tidewall', 'starfighter': 'starfighter', 'bossripper': 'void-titan', 'engine': 'engine'}
os.makedirs(R + '/arcade/ui/list', exist_ok=True)
def cover(im, w=128, h=72):
    r = max(w / im.width, h / im.height); im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    l, t = (im.width - w) // 2, (im.height - h) // 2; return im.crop((l, t, l + w, t + h))
n = {'own': 0, 'area': 0}
for gid, area in ids:
    cands = [f'arcade/ui/cam-{gid}.webp', f'arcade/ui/scr-{gid}.webp', f'thumbs/{ALIAS.get(gid, gid)}.jpg', f'thumbs/{gid}.jpg']
    p = next((R + '/' + c for c in cands if os.path.exists(R + '/' + c)), None)
    kind = 'own' if p else 'area'; p = p or next(q for q in (R + f'/arcade/ui/area-{area}.webp', R + '/arcade/arcade-carpet.webp') if os.path.exists(q))
    cover(Image.open(p).convert('RGB')).save(R + f'/arcade/ui/list/{gid}.webp', 'WEBP', quality=72); n[kind] += 1
    if kind == 'area': print('area picture for', gid)
print(n)
