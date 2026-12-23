# Bakudan Bash extra sounds: bomb fuse, layered blasts, round start, champion. Rebuild into a scratch folder, then copy the new files into sfx/takes/:
#   py -3 audio/tools/make_sfx.py bomber/tools/sfx_recipe_blast.py <scratch>
S = 'D:/_sonniss/raw/*/**/'
K = 'D:/_tidewall/art_in/sound/'
SRC = {
    'boomA': S + 'Bluezone_BC0244_explosion_009_01.wav', 'planet': S + 'Planet_Explosion_High-12.wav', 'muff': S + 'Bluezone_BC0244_explosion_009_01.wav',
    'rock1': 'D:/code/anchor-demo/shatterbelt/assets/sound/rock.ogg', 'rock2': 'D:/code/anchor-demo/shatterbelt/assets/sound/rock_2.ogg',
    'crack': S + 'MELEE - DESIGNED - HEADBUTT Crack.wav', 'low': S + 'Explosive Hit 10 Filtered, Low End.wav',
    'buzz': S + 'Accent,Sound Design,Electric,Arc,Buzz,Resonant,Fizzle,Surges,Long.wav', 'click': 'D:/_houseofcars/research/sfx_in/kenney/x/Audio/click_002.ogg',
    'succ': S + 'Success 2a.wav', 'confirm': S + 'Menu Confirm.wav', 'rise': S + 'Misc_TechRise.wav', 'bell0': K + 'impact-sounds/Audio/impactBell_heavy_000.ogg', 'bell1': K + 'impact-sounds/Audio/impactBell_heavy_001.ogg',
    'coin1': 'D:/code/anchor-demo/void-titan/sfx/coin_1.ogg', 'coin2': 'D:/code/anchor-demo/void-titan/sfx/coin_2.ogg', 'cheer': 'D:/code/anchor-demo/void-titan/sfx/crowd_cheer.wav',
}
EVENTS = {}
def ev(name, takes, **kw): EVENTS[name] = dict(takes=takes, **kw)
# the fuse: a sizzle that runs about as long as the fuse, three variations
def LM(*a, **k):
    k.setdefault('lp', 1500); return L('muff', *a, **k)   # a muffled, distant version of a Sonniss explosion (replaces the unlicensed Nenad Simic clip)

ev('fuse', [[L('buzz', a, 1.4, hp=2500, lp=9000, gain=-4, pitch=p)] for a, p in ((0.0, 0), (1.0, 2), (2.2, -2))], gain=0.35, pitch=0.03, lufs=-27)
# blasts, layered: a crack on top, the body, a low thump, falling debris; five takes so a chain never repeats
ev('blast', [
    [L('boomA', 0.0, 1.2, pitch=2), L('crack', 0.0, 0.3, gain=-8, delay=0.0), L('low', 0.0, 1.0, gain=-7), L('rock1', gain=-9, delay=0.15)],
    [L('planet', 0.0, 1.1, pitch=5, gain=-3), L('low', 0.0, 1.0, gain=-8, pitch=2), L('rock2', gain=-10, delay=0.12)],
    [LM(0.0, 1.3, pitch=3), L('crack', 0.0, 0.3, gain=-9, pitch=2), L('rock1', gain=-9, pitch=-2, delay=0.2)],
    [L('boomA', 0.0, 1.1, pitch=-1, gain=-2), L('planet', 0.0, 0.9, gain=-8, pitch=7), L('rock2', gain=-8, delay=0.1)],
    [L('planet', 0.0, 1.0, pitch=2), LM(0.0, 1.0, gain=-5, pitch=-2), L('crack', 0.0, 0.25, gain=-10), L('rock1', gain=-10, delay=0.18)],
], gain=0.75, pitch=0.04, lufs=-17, verb=0.18)
ev('round', [[L('bell0', pitch=-2), L('rise', 0.0, 1.0, gain=-9, delay=0.1)]], gain=0.6, lufs=-19, verb=0.2)
ev('champion', [[L('succ', 0.0, 2.6), L('bell1', gain=-5, delay=0.2, pitch=2), L('coin2', gain=-5, delay=0.8, pitch=5), L('coin1', gain=-5, delay=1.1, pitch=9), L('cheer', 0.0, 2.6, gain=-9, delay=0.5)]], gain=0.7, lufs=-16, verb=0.25)
ev('pickup', [[L('coin1', pitch=p, gain=-2), L('confirm', 0.0, 0.5, gain=-8, pitch=p)] for p in (0, 3, 5)], gain=0.5, pitch=0.04, lufs=-21)
