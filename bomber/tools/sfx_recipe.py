# Bakudan Bash's sounds with several takes each. Rebuild:  py -3 audio/tools/make_sfx.py bomber/tools/sfx_recipe.py bomber/sfx/takes
# All sources CC0: Kenney Impact Sounds (kenney.nl) and the firework bangs from opengameart.org (see tidewall/ASSETS.md).
K = 'D:/_tidewall/art_in/sound/impact-sounds/Audio/'
B = 'D:/_tidewall/art_in/sound/oga/bangs/'
SRC, EVENTS = {}, {}

def takes(name, base, stem, layers, **kw):
    out = []
    for i in range(5):
        take = []
        for root, pat, opt in layers:
            key = f'{name}{i}{len(take)}'
            SRC[key] = root + pat.format(i=i, n=i + 1)
            take.append(L(key, **opt))
        out.append(take)
    EVENTS[name] = dict(takes=out, **kw)

takes('boom', B, 'fw', [(B, 'fw_0{n}.ogg', dict(length=1.4, pitch=-3, fade=(0.002, 0.5))), (K, 'impactMining_00{i}.ogg', dict(gain=-9, pitch=-9, lp=1800))], gain=0.75)
takes('crate', K, 'wood', [(K, 'impactWood_heavy_00{i}.ogg', dict(pitch=-2)), (K, 'impactPlank_medium_00{i}.ogg', dict(gain=-5, delay=0.04))], gain=0.45)
takes('stone', K, 'rock', [(K, 'impactMining_00{i}.ogg', dict(pitch=-5)), (K, 'impactSoft_heavy_00{i}.ogg', dict(gain=-6, pitch=-4))], gain=0.5)
takes('drop', K, 'thud', [(K, 'impactSoft_medium_00{i}.ogg', dict(pitch=-1))], gain=0.55)
takes('kick', K, 'punch', [(K, 'impactPunch_medium_00{i}.ogg', dict())], gain=0.55)
takes('die', K, 'ko', [(K, 'impactPunch_heavy_00{i}.ogg', dict(pitch=-2)), (K, 'impactSoft_heavy_00{i}.ogg', dict(gain=-4, delay=0.05))], gain=0.65)
