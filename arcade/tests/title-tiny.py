"""Puts a tiny blurred copy (under 1 KB) of art/title-up.webp and art/title-side.webp into the page of Ring Roll, Rim Riot and Whomp Hollow, between <!--tiny--> and <!--/tiny-->: the first frame has a picture before any file has come. Run after title-pics.mjs.   python arcade/tests/title-tiny.py"""
import base64, io, os, re
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
for g in ('ringroll', 'rimriot', 'whomp'):
    uri = {}
    for k, w in (('up', 30), ('side', 56)):
        im = Image.open(os.path.join(root, g, 'art', f'title-{k}.webp')).convert('RGB'); im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'WEBP', quality=45, method=6); uri[k] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    p = os.path.join(root, g, 'index.html'); s = open(p, encoding='utf-8', newline='').read()
    new = f'<!--tiny--><style>#tpic{{background-image:url({uri["up"]})}}@media (min-aspect-ratio:11/10){{#tpic{{background-image:url({uri["side"]})}}}}</style><div id="tpic"></div><!--/tiny-->'
    s, n = re.subn(r'<!--tiny-->.*?<!--/tiny-->', lambda m: new, s, flags=re.S); assert n == 1
    open(p, 'w', encoding='utf-8', newline='').write(s); print(g, len(new), 'bytes')
