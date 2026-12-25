"""The scuttler (Don't Move): clicks, claw taps, dry rattles from the professional bank. Nothing voice-like, nothing baby-like.
py -3 audio/scenes/tools/build_scuttler.py <out folder>  -> <out>/scuttler/scuttler-{idle,jump,lunge,hurt,die}-1..4.mp3"""
import sys, os, numpy as np
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
os.makedirs(os.path.join(ROOT, 'scuttler'), exist_ok=True)
rng = np.random.default_rng(7)
CR = ld('bones_break_snap_crack_13')            # dry snaps: the claw taps
def tapat(k, w=.05):                            # one tap: a short window cut at a transient
    n = int(w * SR); e = np.abs(CR); idx = np.argsort(-np.convolve(e, np.ones(200), 'same'))[:40]
    s = max(0, int(sorted(idx)[(k * 7) % len(idx)]) - 40); return fade(hp(CR[s:s + n], 1400), .0005, .02)
GL = ld('Pint Glass,Break,Debris', 1.5)         # ticks and tinks
CL = ld('UI_Mechanical_Confirm_04', .4)         # a small mechanical click
RT = ld('Metallic Rattle By')                   # dry rattle
BR = ld('crushing_branches', 1.5, auto=True)    # dry crush
def taps(times, f=1., g=.7, seed=0):
    parts = []
    for i, t in enumerate(times):
        parts.append((spd(tapat(i + seed), f * (.85 + .3 * rng.random())), t, g * (.6 + .4 * rng.random())))
    return mix(*parts)
for k in range(4):
    # idle: a few slow irregular claw ticks and one small click
    t = np.cumsum(rng.uniform(.12, .38, 4 + k % 3)) - .1
    take('scuttler', 'scuttler-idle', k, mix((taps(t, 1.1 + .1 * k, .6, k), 0, 1), (fade(hp(spd(CL, 1.3 + .2 * k), 900)[:int(.1 * SR)], .001, .04), t[-1] + .1, .5)), -29)
    # jump: a dry rattle burst on a run of fast taps
    take('scuttler', 'scuttler-jump', k, mix((fade(bp(spd(RT[:int(.5 * SR)], .9 + .15 * k), 900, 7000), .002, .15), 0, .7), (taps(np.linspace(0, .35, 9), 1.2, .8, k + 3), .04, 1)), -25)
    # lunge: fast scrabble, speeding up
    t = np.cumsum(np.linspace(.07, .025, 12)); take('scuttler', 'scuttler-lunge', k, mix((taps(t, 1.3, .8, k + 8), 0, 1), (fade(hp(spd(BR[:int(.5 * SR)], 1.3), 2500), .01, .2), .05, .35)), -25)
    # hurt: a glass tick and a dry snap, a short rattle after
    take('scuttler', 'scuttler-hurt', k, mix((fade(hp(spd(GL[int((.1 + .2 * k) * SR):int((.1 + .2 * k) * SR) + 4000], 1.2), 1500), .001, .05), 0, .8), (tapat(k + 20, .06), 0, 1), (fade(bp(RT[:int(.25 * SR)], 1500, 6000), .003, .1), .08, .35)), -25)
    # die: a crunch, scattered taps dying away, a last small rattle
    t = np.cumsum(np.linspace(.05, .22, 7)); take('scuttler', 'scuttler-die', k, mix((fade(lp(spd(BR[:int(.7 * SR)], .8 + .1 * k), 5000), .005, .3), 0, .8), (taps(t, .9, .7, k + 30), .05, 1), (fade(bp(RT[int(.3 * SR):int(.8 * SR)], 1200, 5000), .01, .25), t[-1] + .1, .3)), -26)
open(os.path.join(ROOT, 'scuttler', 'CREDITS.md'), 'w').write('Scuttler sounds, cut from: ' + '; '.join(sorted(USED)) + '\n')
print('ok', sorted(USED))
