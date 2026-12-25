"""Shared UI cues (ui.click/back/confirm/pause/resume) from RECORDED bank sounds only: crossbow nock clicks, a clock tick, a dry bone snap, a metal hit, a fabric/glove whoosh.
py -3 audio/scenes/tools/build_ui_rec.py <audio folder>   (same names and loudness as the earlier cut; the sfx.json gains stay)"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def hit(x, w, k=0):                                # the k-th loudest transient window of length w
    n = int(w * SR); e = np.convolve(np.abs(x), np.ones(n // 4), 'same'); order = np.argsort(-e)[::n // 2]; s = max(0, int(order[k]) - n // 8); return x[s:s + n]
def cut(x, d, r=.03): return fade(x[:int(d * SR)], .0008, r)
NK = ld('crossbow1,composite,string,functions'); CK = ld('Clock 023'); BN = ld('bones_break_snap_crack_13'); MH = ld('metal_hit_004'); GW = ld('Whoosh,Organic,Fabric,Glove')
CL = lambda x: hp(x, 700)
U = {}
def uput(name, takes, g, t):
    fs = []
    for k, x in enumerate(takes): take('ui', name.replace('.', '_'), k, x, t); fs.append('%s-%d.mp3' % (name.replace('.', '_'), k + 1))
    U[name] = dict(files=fs, gain=g, pitch=.02, max=2)
uput('ui.click', [cut(CL(hit(NK, .12, 1)), .1, .02), cut(CL(hit(CK, .12, 0)), .1, .02), cut(spd(CL(hit(BN, .1, 2)), 1.4), .08, .02)], .4, -21)
uput('ui.back', [cut(spd(CL(hit(NK, .2, 3)), .75), .22, .05), cut(spd(CL(hit(CK, .2, 1)), .7), .2, .04)], .4, -21)
uput('ui.confirm', [cut(mix((CL(hit(CK, .1, 0)), 0, 1), (spd(CL(hit(NK, .15, 2)), 1.25), .1, 1), (lp(spd(hit(MH, .3, 0), 1.5), 3500), .1, .4)), .4, .12), cut(mix((CL(hit(NK, .1, 1)), 0, 1), (spd(CL(hit(BN, .1, 1)), 1.6), .09, .8), (lp(hit(MH, .3, 1), 3000), .09, .35)), .35, .12)], .45, -19)
uput('ui.pause', [cut(lp(spd(hit(GW, .5, 0), .8), 3000), .35, .12)], .4, -21)
uput('ui.resume', [cut(lp(spd(hit(GW, .5, 0), 1.25), 3500), .3, .1)], .4, -21)
for f in os.listdir(os.path.join(ROOT, 'ui')):
    if f.endswith('.mp3'): pass
print('ok', sorted(USED))
open(os.path.join(ROOT, 'ui', 'CREDITS.md'), 'w').write('# Shared UI cues\nCut and loudness-matched from RECORDED sounds in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources:\n' + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
