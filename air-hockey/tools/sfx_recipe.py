# Every sound in Air Hockey, and what it is cut from. Rebuild:  py -3 audio/tools/make_sfx.py air-hockey/tools/sfx_recipe.py air-hockey/sfx
# Sources are professional recordings (Sonniss GDC 2019 bundle) and clips already cut for other games in this repo.
S = 'D:/_sonniss/raw/*/**/'
R = 'D:/code/anchor-demo/'
SRC = {
    'flog': S + 'MELEE - CK - FLOG Leather Hit Smack 01.wav',
    'low': S + 'Explosive Hit 10 Filtered, Low End.wav',
    'chime': S + 'Impact,Sound Design,Hit,Chime,Resonant Hit,Chime Accent,Tinkle,Fast.wav',
    'snow': S + 'Snowball_Impact_Snow_Single_Fienup_004_SIS2.wav',
    'power': S + 'Power Whoosh Large 05.wav',
    'cheer': R + 'jukebox/sfx/cheer.wav', 'crowd': R + 'void-titan/sfx/crowd_cheer.wav',
    'victory': R + 'games/assets/audio/musicVictory.ogg',
}
FLOG = [0.02, 2.79, 5.49, 8.20, 10.89, 13.54]
EVENTS = {}
def ev(name, takes, **kw): EVENTS[name] = dict(takes=takes, **kw)
def smack(t, **kw): return L('flog', t, 0.30, **kw)
ev('puck', [[smack(t, pitch=4, lp=7000)] for t in FLOG], gain=0.6)
ev('wall', [[smack(t, pitch=-3, lp=2600)] for t in FLOG[:4]], gain=0.45)
ev('goal', [[L('low', 0, 0.9, gain=-3), L('crowd', 0.2, 1.2, gain=-6, delay=0.05)], [L('low', 0, 0.9, pitch=-2, gain=-3), L('cheer', 0.1, 1.1, gain=-6, delay=0.05)]], gain=0.9)
ev('pick', [[L('chime', 0, 0.8)], [L('chime', 0, 0.8, pitch=3)]], gain=0.6)
ev('freeze', [[L('snow', 0, 0.6, gain=-2), L('chime', 0, 0.7, pitch=7, gain=-4, delay=0.04)]], gain=0.7)
ev('win', [[L('victory', 0, 3.0, gain=-2)], [L('cheer', 0, 2.5), L('chime', 0, 1.0, pitch=5, gain=-4, delay=0.1)]], gain=0.8)
