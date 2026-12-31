"""Cuts OpenArena 0.8.8 (https://openarena.ws, openarena-0.8.8.zip, GPL-2.0) down to what this page plays. No file of it is changed, except two short lists
written here (scripts/bots.txt, scripts/arenas.txt) so only the fighters and arenas that are here can be asked for.
  python -I build.py <unpacked openarena-0.8.8 folder>     writes base.pk3, one <map>.pk3 for each arena, sizes.json, COPYING.txt, CREDITS.txt
files.json holds, for each arena, every file the engine opened in a test match with all fighters and all guns."""
import glob, json, os, shutil, sys, zipfile
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
OA = sys.argv[1].rstrip('/\\') + '/'
MAPS = ['oa_rpg3dm2', 'wrackdm17']
PLAYERS = ['sarge', 'skelebot', 'smarine']   # a soldier, a robot skeleton, a space marine. No others: some of OpenArena's people wear very little
BOTS = [('Sarge', 'sarge', 'sarge'), ('Andriy', 'sarge/indigo', 'sarge'), ('Grism', 'sarge/classic', 'grism'), ('Skelebot', 'skelebot', 'skelebot'),
        ('Metalbot', 'skelebot/metal', 'skelebot'), ('Grunt', 'smarine', 'grunt'), ('S_Marine', 'smarine/orange', 'grunt')]
have = {}
for pk in sorted(glob.glob(OA + 'baseoa/*.pk3')):   # a later pak wins, as in the game
    if 'mature' in pk: continue
    z = zipfile.ZipFile(pk)
    for n in z.namelist():
        if not n.endswith('/'): have[n.lower()] = (z, n)
own = {'scripts/bots.txt': ''.join('{\nname\t%s\nmodel\t%s\naifile\tbots/%s_c.c\n}\n' % b for b in BOTS),
       'scripts/arenas.txt': ''.join('{\nmap "%s"\nbots "Skelebot Sarge Grunt"\nlongname "%s"\nfraglimit 10\ntype "ffa"\n}\n' % m for m in zip(MAPS, ['The base', 'Over the moon']))}
used = {m: {f.lower() for f in fs} for m, fs in json.load(open(HERE + 'files.json')).items()}
def ok(f):
    if f in own or f not in have or f.startswith('video/'): return False
    p = f.split('/')
    if f.startswith(('models/players/', 'sound/player/')) and len(p) > 3 and p[2] not in PLAYERS + ['announce', 'footsteps', 'grism']: return False
    return True
every = {f for f in set.intersection(*used.values()) if ok(f)}
# things that only come up now and then in a match: both arenas get them
for f in have:
    if f.startswith(('gfx/2d/', 'gfx/damage/', 'sound/feedback/', 'models/gibs/')) and f.endswith(('.tga', '.jpg', '.png', '.wav', '.md3', '.ogg')) and any(f in u for u in used.values()): every.add(f)
    for p in PLAYERS:
        if f.startswith((f'models/players/{p}/', f'sound/player/{p}/')) and any(f in u for u in used.values()): every.add(f)
def write(name, files, extra={}):
    with zipfile.ZipFile(HERE + name, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in sorted(files): z.writestr(zipfile.ZipInfo(have[f][1], (2011, 12, 15, 0, 0, 0)), have[f][0].read(have[f][1]), zipfile.ZIP_DEFLATED, 9)
        for f, t in extra.items(): z.writestr(zipfile.ZipInfo(f, (2026, 12, 31, 0, 0, 0)), t, zipfile.ZIP_DEFLATED, 9)
text = lambda f: have.get(f) and have[f][0].read(have[f][1])
write('base.pk3', every, own)
for m in MAPS: write(m + '.pk3', {f for f in used[m] if ok(f)} - every)
names = ['base.pk3'] + [m + '.pk3' for m in MAPS]
json.dump({n: os.path.getsize(HERE + n) for n in names}, open(HERE + 'sizes.json', 'w'), indent=1)
for a in ('COPYING', 'CREDITS'): shutil.copyfile(OA + a, HERE + a + '.txt')
print(json.load(open(HERE + 'sizes.json')))
