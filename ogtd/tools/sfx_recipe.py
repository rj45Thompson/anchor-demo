# OG Tower Defense monster sounds, 12-22: death pops, coins, roars, wave banners, mends, ward breaks, dives. Rebuild:
#   py -3 audio/tools/make_sfx.py ogtd/tools/sfx_recipe.py ogtd/sfx
# Sources are professional recordings (Sonniss GDC 2019 bundle) and clips already cut for other games in this repo.
S = 'D:/_sonniss/raw/*/**/'
R = 'D:/code/anchor-demo/'
SRC = {
    'splat': S + 'Smash_Gore_Juicy_Smash_07.wav',
    'beast': S + 'Alien Beast Deep - Medium 5.wav',
    'beastS': S + 'Alien Beast Small - Short 7.wav',
    'tele': S + 'Magic_Teleport.wav',
    'chime': S + 'Impact,Sound Design,Hit,Chime,Resonant Hit,Chime Accent,Tinkle,Fast.wav',
    'glass': S + 'Glass,Plate Glass,Thick,Break,Topple,Schoeps.wav',
    'power': S + 'Power Whoosh Large 05.wav',
    'vac': S + 'Whoosh Vacuum Movement Medium.wav',
    'low': S + 'Explosive Hit 10 Filtered, Low End.wav',
    'coin': S + 'Coin02.wav',
    'coin1': R + 'void-titan/sfx/coin_1.ogg', 'coin2': R + 'void-titan/sfx/coin_2.ogg', 'coin3': R + 'void-titan/sfx/coin_3.ogg',
}
EVENTS = {}
def ev(name, takes, **kw): EVENTS[name] = dict(takes=takes, **kw)
ev('pop', [[L('splat', 0, 0.35, pitch=p, lp=6500, gain=-2), L('chime', 0, 0.3, pitch=12 + p, gain=-12, delay=0.02)] for p in (2, 4, 6)], gain=0.5)
ev('squish', [[L('splat', 0.05, 0.3, pitch=9, lp=5000), L('tele', 0, 0.25, pitch=5, gain=-10)], [L('splat', 0.1, 0.3, pitch=11, lp=5000)]], gain=0.5)
ev('coin', [[L('coin', 0, 0.4, pitch=p)] for p in (0, 3, 5)] + [[L('coin1', 0, 0.3)], [L('coin2', 0, 0.35)], [L('coin3', 0, 0.35)]], gain=0.45)
ev('roar', [[L('beast', 0, 1.8, pitch=-4, gain=-1), L('low', 0, 0.9, gain=-6)], [L('beast', 0.4, 1.8, pitch=-6), L('low', 0, 0.9, pitch=-2, gain=-6)]], gain=0.8)
ev('squeak', [[L('beastS', 0, 0.5, pitch=7, gain=-4)], [L('beastS', 0.3, 0.5, pitch=10, gain=-4)]], gain=0.35)
ev('banner', [[L('power', 0.2, 1.2, pitch=-3, gain=-3), L('chime', 0, 1.0, pitch=-5, gain=-8, delay=0.15)]], gain=0.6)
ev('mend', [[L('tele', 0, 0.9, pitch=7, gain=-3), L('chime', 0, 0.6, pitch=7, gain=-9, delay=0.05)]], gain=0.35)
ev('unshield', [[L('glass', 0.2, 0.7, pitch=2, lp=9000), L('chime', 0, 0.5, pitch=3, gain=-8)]], gain=0.5)
ev('dive', [[L('vac', 0, 0.6, pitch=-5, lp=3000)]], gain=0.4)
ev('surface', [[L('vac', 0, 0.5, pitch=-1, rev=True, lp=3500), L('splat', 0, 0.12, pitch=-2, gain=-8, delay=0.35)]], gain=0.4)
ev('flap', [[L('power', 0.4, 0.5, pitch=6, lp=4500, gain=-6)]], gain=0.25)
ev('bossfall', [[L('low', 0, 1.0, gain=-1), L('splat', 0, 0.5, pitch=-6, gain=-3), L('beast', 0, 1.4, pitch=-9, gain=-8, delay=0.1)]], gain=0.9)
