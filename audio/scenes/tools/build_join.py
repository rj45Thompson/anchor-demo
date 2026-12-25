"""Join-screen sounds from the professional bank: py -3 audio/scenes/tools/build_join.py <audio folder>  -> <audio>/join/*.mp3 + sfx.json
join_1..8 (one per fruit: the same marimba note up a pentatonic scale), lost, back, all_in, start."""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
os.makedirs(os.path.join(ROOT, 'join'), exist_ok=True)
M = ld('marimba_tone_007', .7); st = lambda n: 2 ** (n / 12)
for i, n in enumerate([0, 2, 4, 7, 9, 12, 14, 16]):
    take('join', 'join', i, fade(spd(M, st(n)) * 1, .002, .12) + 0, -24)
take('join', 'lost', 0, mix((lp(spd(ld('Bend Cancel Disengage', .5, auto=True), .85), 3000), 0, 1)), -25)
take('join', 'back', 0, mix((ld('Lock On Engage', .45, auto=True), 0, 1), (spd(M, st(7)), .12, .6)), -25)
take('join', 'all_in', 0, mix((ld('PowerUp01', 1.0), 0, 1), (spd(M, st(12)), .5, .5)), -23)
take('join', 'start', 0, mix((ld('Warp02', 1.0, auto=True), 0, .8), (ld('Select_heavy_complex', .6, auto=True), 0, .7)), -22)
ev = {}
for i in range(1, 9): ev['join_%d' % i] = dict(files=['join-%d.mp3' % i], gain=.6, max=3)
for n, g in dict(lost=.55, back=.55, all_in=.65, start=.7).items(): ev[n] = dict(files=[n + '-1.mp3'], gain=g, max=1)
json.dump(dict(events=ev), open(os.path.join(ROOT, 'join', 'sfx.json'), 'w'), indent=1)
open(os.path.join(ROOT, 'join', 'CREDITS.md'), 'w').write('Join-screen sounds, cut from: ' + '; '.join(sorted(USED)) + '\n'); print('ok')
