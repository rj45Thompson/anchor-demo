"""Party Room menu sting from the professional bank (Sonniss GDC 2019): py -3 audio/scenes/tools/build_partysting.py <audio folder> -> adds menu_sting to <audio>/party/sfx.json"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
A = 'party'; fs = []
def cut(x, d): return fade(x[:int(d * SR)], .003, .12)
combos = [('UI_Level_Up', 'Marimba Gliss Up Down Flourish Slow 04', 'Coin02'), ('Success 2a', 'Xylophone Gliss Up Down Flourish Slow 01', 'PowerUp01'), ('Menu Confirm', 'Bell Guitar Gliss Up 01', 'Warp02')]
for k, (a, b, c) in enumerate(combos):
    x = cut(mix((ld(a, 1.6, auto=True), 0, 1), (ld(b, 1.5, auto=True), .1, .55), (ld(c, .6, auto=True), .25, .5)), 1.8); take(A, 'menu_sting', k, x, -22); fs.append('menu_sting-%d.mp3' % (k + 1))
p = os.path.join(ROOT, A, 'sfx.json'); j = json.load(open(p)); j['events']['menu_sting'] = dict(files=fs, gain=.55, pitch=.02, max=1); json.dump(j, open(p, 'w'), indent=1)
c = os.path.join(ROOT, A, 'CREDITS.md'); open(c, 'a').write('- menu_sting-1..3: cut and layered from Sonniss #GameAudioGDC 2019 recordings (edited form only): ' + '; '.join(sorted(USED)) + '\n')
print('ok', len(USED))
