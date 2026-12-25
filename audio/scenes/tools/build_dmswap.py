"""Don't Move: replacements for severance 'laugh' (female laugh, could read as a giggle) and 'whisper' (also cut from the laugh): low exhale and room creak, recorded bank only.
py -3 audio/scenes/tools/build_dmswap.py <audio folder>  -> <audio>/dmswap/{laugh,whisper}-1..4.mp3"""
import sys, os
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
os.makedirs(os.path.join(ROOT, 'dmswap'), exist_ok=True)
H = ld('Zombie Subject B Hiss (1)'); G = ld('Zombie Groan Pitched Down (6)'); BR = ld('crushing_branches', 3, auto=True); LG = ld('wood_falling_log', 3, auto=True)
def swell(x, a=.35): n = len(x); e = np.minimum(np.linspace(0, 1, n) / a, np.linspace(1, 0, n) / .5); return x * np.clip(e, 0, 1)
for k in range(4):
    d = 2.4 + .3 * k
    ex = lp(spd(H[:int(3 * SR)], .6 + .05 * k), 1800 - 150 * k)              # a low slow breath out
    take('dmswap', 'whisper', k, fade(swell(ex[:int(d * SR)]), .05, .6), -22)
    cr = lp(spd(BR, .5 + .08 * k), 700)[:int(d * SR)]                        # a room creak, slow and low
    take('dmswap', 'laugh', k, fade(mix((swell(cr, .5), 0, 1), (swell(lp(spd(G[:int(2 * SR)], .5), 500), .4), .3, .4)), .05, .6), -20)
open(os.path.join(ROOT, 'dmswap', 'CREDITS.md'), 'w').write('Replacements, cut from: ' + '; '.join(sorted(USED)) + '\n'); print('ok')
