# Sound for the puzzle games (Pop Stack, Gem Brawl, Word Wheel). Rebuild:  py -3 audio/tools/make_sfx.py audio/puzzle/tools/sfx_recipe.py audio/puzzle/sfx   then   py -3 audio/puzzle/tools/make_music.py
S = 'D:/_sonniss/raw/*/**/'
K = 'D:/_tidewall/art_in/sound/'
H = 'D:/_houseofcars/research/sfx_in/kenney/x/Audio/'
SRC = {
    'marimba': S + 'marimba_tone_007.wav', 'glass1': K + 'interface-sounds/Audio/glass_001.ogg', 'glass2': K + 'interface-sounds/Audio/glass_002.ogg', 'glass3': K + 'interface-sounds/Audio/glass_003.ogg',
    'drop1': H + 'drop_001.ogg', 'drop2': H + 'drop_002.ogg', 'click1': H + 'click_001.ogg', 'click2': H + 'click_002.ogg', 'click3': H + 'click_003.ogg',
    'bell0': K + 'impact-sounds/Audio/impactBell_heavy_000.ogg', 'bell1': K + 'impact-sounds/Audio/impactBell_heavy_001.ogg', 'bell2': K + 'impact-sounds/Audio/impactBell_heavy_002.ogg',
    'rock1': 'D:/code/anchor-demo/shatterbelt/assets/sound/rock.ogg', 'rock2': 'D:/code/anchor-demo/shatterbelt/assets/sound/rock_2.ogg', 'rock3': 'D:/code/anchor-demo/shatterbelt/assets/sound/rock_3.ogg',
    'crystal': S + 'Misc_Glass_Crystal_Shatter.wav', 'magic': S + 'Magic_Teleport.wav', 'chime': S + 'Impact,Sound Design,Hit,Chime,Resonant Hit,Chime Accent,Tinkle,Fast.wav',
    'succ': S + 'Success 2a.wav', 'confirm': S + 'Menu Confirm.wav', 'muff': K + 'oga/NenadSimic_-_Muffled_Distant_Explosion.wav', 'rise': S + 'Misc_TechRise.wav',
    'soft0': K + 'impact-sounds/Audio/impactSoft_heavy_000.ogg', 'soft1': K + 'impact-sounds/Audio/impactSoft_heavy_001.ogg',
}
EVENTS = {}
def ev(name, takes, **kw): EVENTS[name] = dict(takes=takes, **kw)
ev('move', [[L('click1', pitch=p, lp=4000)] for p in (0, 2, -2)], gain=0.3, pitch=0.04, lufs=-28)
ev('swap', [[L('click2', pitch=p), L('drop1', gain=-8, pitch=p + 2)] for p in (0, 3, -2)], gain=0.5, pitch=0.04, lufs=-23)
ev('rot', [[L('click3', pitch=p, lp=5000)] for p in (3, 5, 1)], gain=0.35, pitch=0.04, lufs=-27)
ev('drop', [[L('drop1', pitch=p), L('soft0', gain=-9, pitch=-4)] for p in (-2, 0, -4)], gain=0.55, pitch=0.05, lufs=-22)
ev('match', [[L('marimba', 0.0, 0.5, pitch=p)] for p in (0, 0, 0)], gain=0.5, pitch=0.01, lufs=-22)     # played at rising rates: one rung of the ladder
ev('clear', [[L('glass1', pitch=p), L('marimba', 0.0, 0.4, gain=-6, pitch=p + 7)] for p in (0, 2, 4)], gain=0.5, pitch=0.03, lufs=-22)
ev('chain', [[L('chime', 0.0, 1.3, gain=-2), L('bell0', gain=-8, pitch=3)], [L('crystal', 0.0, 1.2, gain=-5), L('bell1', gain=-8, pitch=5)]], gain=0.55, lufs=-20, verb=0.2)
ev('spell', [[L('magic', 0.0, 1.4, gain=-2), L('rise', 0.0, 1.0, gain=-10)]], gain=0.5, lufs=-21, verb=0.2)
ev('hit', [[L('rock1', pitch=-3), L('soft1', gain=-3, pitch=-6)], [L('rock2', pitch=-2), L('muff', 0.0, 0.5, gain=-8)]], gain=0.6, pitch=0.05, lufs=-19)
ev('rocks', [[L('rock1', pitch=p), L('rock3', gain=-5, pitch=p - 2, delay=0.05)] for p in (0, -3, 2)], gain=0.55, pitch=0.05, lufs=-20)
ev('word', [[L('marimba', 0.0, 0.5, pitch=2), L('chime', 0.0, 0.9, gain=-10, delay=0.08)]], gain=0.5, lufs=-22)
ev('bad', [[L('soft0', pitch=-5, lp=1800), L('click1', gain=-8, pitch=-9)]], gain=0.45, pitch=0.04, lufs=-26)
ev('warn', [[L('bell2', pitch=2), L('bell0', gain=-3, pitch=2, delay=0.18)]], gain=0.45, lufs=-21)
ev('beat_me', [[L('soft0', pitch=-7, lp=500), L('soft1', 0.0, 0.2, gain=-3, pitch=-8, lp=500, delay=0.17)]], gain=0.45, lufs=-26)
ev('beat_foe', [[L('click2', pitch=7, lp=3000)]], gain=0.2, lufs=-32)
ev('win', [[L('succ', 0.0, 2.4), L('marimba', 0.0, 0.5, gain=-4, pitch=4, delay=0.4), L('marimba', 0.0, 0.5, gain=-4, pitch=7, delay=0.6), L('marimba', 0.0, 0.6, gain=-4, pitch=12, delay=0.8)]], gain=0.6, lufs=-18, verb=0.25)
ev('lose', [[L('muff', 0.0, 2.0, pitch=-4), L('bell0', gain=-8, pitch=-9, delay=0.1)]], gain=0.55, lufs=-21, verb=0.35)
ev('ui', [[L('click2', pitch=p)] for p in (0, 1, -1)], gain=0.4, pitch=0.03, lufs=-25)
