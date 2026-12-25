"""Join-screen sounds from the professional bank: py -3 audio/scenes/tools/build_join.py <audio folder>  -> <audio>/join/*.mp3 + sfx.json
join_1..4 (one per fruit: a recorded piano-string mallet note up a chord), lost, back, all_in, start."""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
os.makedirs(os.path.join(ROOT, 'join'), exist_ok=True)
M = ld('Piano_MalletStrike_Metal_Damped_G_Full', .8, auto=True); st = lambda n: 2 ** (n / 12)   # recorded piano string, metal mallet
for i, n in enumerate([0, 4, 7, 12]):
    take('join', 'join', i, fade(spd(M, st(n)), .002, .12), -24)
take('join', 'lost', 0, fade(ld('Piano_MetalMallet_Gliss_VeryHigh_Desc_Leg_6', .8, auto=True), .002, .15), -25)
take('join', 'back', 0, mix((spd(M, st(0)), 0, .8), (spd(M, st(7)), .14, 1)), -25)
take('join', 'all_in', 0, fade(ld('Piano_MetalMallet_Gliss_Mid_Asc_Leg_Damp_14', 1.0, auto=True), .002, .2), -23)
take('join', 'start', 0, mix((ld('Piano_MetalMallet_Gliss_Mid_Asc_Leg_Damp_14', 1.0, auto=True), 0, .8), (spd(M, st(12)), .6, 1), (spd(M, st(7)), .6, .7)), -22)
ev = {}
for i in range(1, 5): ev['join_%d' % i] = dict(files=['join-%d.mp3' % i], gain=.6, max=3)
for n, g in dict(lost=.55, back=.55, all_in=.65, start=.7).items(): ev[n] = dict(files=[n + '-1.mp3'], gain=g, max=1)
json.dump(dict(events=ev), open(os.path.join(ROOT, 'join', 'sfx.json'), 'w'), indent=1)
open(os.path.join(ROOT, 'join', 'CREDITS.md'), 'w').write('Join-screen sounds, cut from: ' + '; '.join(sorted(USED)) + '\n'); print('ok')
