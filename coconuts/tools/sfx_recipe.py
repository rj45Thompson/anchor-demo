# The coconuts' own sounds and what they are cut from; sea, crowd, music and signs come from volley/sfx. Rebuild:  py -3 audio/tools/make_sfx.py coconuts/tools/sfx_recipe.py coconuts/sfx
S = 'D:/_sonniss/raw/*/**/'
R = 'D:/code/anchor-demo/'
K = 'D:/_tidewall/art_in/sound/impact-sounds/Audio/impactWood_'
SRC = {
    'water': S + 'Whoosh,Sound Design,Watery,Strong,Fast,Abrupt.wav', 'splash': R + 'tidewall/assets/sound/splash.ogg', 'gurgle': S + 'Unfathomed,hydrophone,*gurgling,gentle.wav',
    'crack': S + '*bones_break_snap_crack_13.wav', 'head': S + 'MELEE - DESIGNED - HEADBUTT Crack.wav', 'break': S + 'Destruction_Wooden_2.wav',
    'juicy': S + 'Smash_Gore_Juicy_Smash_07.wav', 'buzz': S + 'Accent,Sound Design,Electric,Buzz,Resonant,Frayed Buzz,Insistent,Medium Fast.wav', 'plop': S + 'Scatter Plops 04.wav',
    'c1': R + 'void-titan/sfx/coin_1.ogg', 'c2': R + 'void-titan/sfx/coin_2.ogg', 'c3': R + 'void-titan/sfx/coin_3.ogg', 'c4': R + 'void-titan/sfx/coin_4.ogg',
    **{f'h{i}': K + f'heavy_00{i}.ogg' for i in range(5)}, **{f'l{i}': K + f'light_00{i}.ogg' for i in range(4)},
}
EVENTS = {}

def ev(name, takes, **kw):
    EVENTS[name] = dict(takes=takes, **kw)

ev('swish',  [[L('water', 0.11, 0.7, pitch=q, fade=(0.01, 0.2))] for q in [3, 5, 1, 6]], gain=0.42, max=2)
ev('dull',   [[L('water', 0.13, 0.5, pitch=q, lp=1400, fade=(0.02, 0.2))] for q in [-3, -5]], gain=0.26, max=1)
ev('nut',    [[L(f'h{i}', pitch=3), L('crack', a, 0.22, gain=-3, pitch=2), L('splash', 0, 0.45, pitch=5, gain=-9)] for i, a in zip([0, 1, 2, 3, 4], [0.16, 0.24, 0.32, 0.44, 0.6])], gain=0.6, max=4)
ev('crate',  [[L('break', a, 0.7, pitch=q), L(f'h{i}', gain=-3)] for a, q, i in [(0.0, 2, 0), (0.25, 0, 2), (0.0, 4, 3)]], gain=0.55, max=2)
ev('knock',  [[L(f'l{i}'), L('splash', 0, 0.4, pitch=3, gain=-8)] for i in range(4)], gain=0.4, max=3)
ev('pop',    [[L('plop', a, 0.3, pitch=q)] for a, q in [(0.0, 0), (0.0, 4), (0.3, 0)]], gain=0.5, max=2)
ev('coin',   [[L(c)] for c in ['c1', 'c2', 'c3', 'c4']], gain=0.4, max=3)
ev('sting',  [[L('buzz', 0, 0.8, pitch=q), L('juicy', 0, 0.7, gain=-7, pitch=3)] for q in [4, 6]], gain=0.5, max=1)
ev('breaker', [[L('splash', 0, 1.4, pitch=-5), L('gurgle', 0.2, 1.2, gain=-8, pitch=3)], [L('splash', 0, 1.4, pitch=-7), L('gurgle', 1.0, 1.2, gain=-8, pitch=2)]], gain=0.34, max=2)
