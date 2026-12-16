# Every sound in Saltwater Slam, and what it is cut from. Rebuild:  py -3 audio/tools/make_sfx.py volley/tools/sfx_recipe.py volley/sfx
S = 'D:/_sonniss/raw/*/**/'
R = 'D:/code/anchor-demo/'
K = 'D:/_tidewall/art_in/sound/'
SRC = {
    'flog': S + 'MELEE - CK - FLOG Leather Hit Smack 01.wav',
    'rope': S + 'MELEE - CK - ROPE WHOOSH Fast Light 01.wav',
    'glove': S + 'Whoosh,Organic,Fabric,Glove,Airy,Breathy,Punchy.wav',
    'power': S + 'Power Whoosh Large 05.wav',
    'low': S + 'Explosive Hit 10 Filtered, Low End.wav',
    'chime': S + 'Impact,Sound Design,Hit,Chime,Resonant Hit,Chime Accent,Tinkle,Fast.wav',
    'fallD': S + 'RL_bodyfall_Dirt_M4_Close_Stereo_Hard_Impact_10.wav',
    'snow': S + 'Snowball_Impact_Snow_Single_Fienup_004_SIS2.wav',
    'step19': S + 'PM_SDNG_Single_Step_Footstep_19.wav',
    'step46': S + 'PM_SDNG_Single_Step_Footstep_46.wav',
    'p1': R + 'void-titan/sfx/punch_1.ogg', 'p2': R + 'void-titan/sfx/punch_2.ogg',
    'p3': R + 'void-titan/sfx/punch_3.ogg', 'p4': R + 'void-titan/sfx/punch_4.ogg',
    'cheer': R + 'jukebox/sfx/cheer.wav', 'crowd': R + 'void-titan/sfx/crowd_cheer.wav',
    'cloth1': K + 'rpg-audio/Audio/cloth1.ogg', 'cloth2': K + 'rpg-audio/Audio/cloth2.ogg',
    'cloth3': K + 'rpg-audio/Audio/cloth3.ogg', 'cloth4': K + 'rpg-audio/Audio/cloth4.ogg',
    'wave1': K + 'oga/wave_01_cc0-11505__transitking__wavesound.flac', 'wave2': K + 'oga/wave_02_cc0-11505__transitking__wavesound.flac',
    'click1': R + 'void-titan/sfx/ui_click_1.ogg',
    'title': R + 'tidewall/assets/sound/musicTitle.ogg', 'battle': R + 'tidewall/assets/sound/musicBattle.ogg',
    'victory': R + 'games/assets/audio/musicVictory.ogg',
}
FLOG = [0.02, 2.79, 5.49, 8.20, 10.89, 13.54]
ROPE = [(0.10, 0.28), (1.54, 0.28), (3.02, 0.37), (4.60, 0.28), (6.10, 0.27), (7.50, 0.28)]
EVENTS = {}

def ev(name, takes, **kw):
    EVENTS[name] = dict(takes=takes, **kw)

def smack(t, **kw): return L('flog', t, 0.42, **kw)
ev('bump',  [[smack(t, pitch=2)] for t in FLOG], gain=0.6)
ev('set',   [[smack(t, pitch=6, lp=5200)] for t in FLOG], gain=0.38)
ev('free',  [[smack(t, pitch=0)] for t in FLOG], gain=0.55)
ev('shank', [[smack(t, pitch=-4)] for t in FLOG[:4]], gain=0.55)
ev('dig',   [[smack(t, pitch=-1), L('step19', 0, 0.5, gain=-8, delay=0.03)] for t in FLOG], gain=0.7)
ev('spike', [[smack(t, pitch=-2), L(p, gain=-4)] for t, p in zip(FLOG, ['p1', 'p2', 'p3', 'p4', 'p1', 'p3'])], gain=0.95)
ev('super', [[smack(t, pitch=-5), L('low', 0, 1.2, gain=-5), L('power', 0, 1.3, gain=-4)] for t in FLOG[:3]], gain=1.0)
ev('block', [[L(p, pitch=-1), smack(t, pitch=-3, gain=-5)] for p, t in zip(['p1', 'p2', 'p3', 'p4'], FLOG)], gain=0.8)
ev('crush', [[L('fallD', 0, 1.1), L(p, pitch=-4, gain=-3)] for p in ['p2', 'p4']], gain=0.95)
ev('dive',  [[L('fallD', 0, 0.9, pitch=q)] for q in [0, 2, -2]], gain=0.55)
ev('jump',  [[L('rope', a, n, pitch=3)] for a, n in ROPE], gain=0.2)
ev('toss',  [[L('glove', 0, 0.5, pitch=q)] for q in [0, 2, 4]], gain=0.26)
ev('land',  [[L('snow', gain=0), L(s, 0, 0.6, pitch=q, gain=-4)] for s, q in [('step19', 0), ('step46', 0), ('step19', -3), ('step46', -3), ('step19', 3), ('step46', 3)]], gain=0.8)
ev('net',   [[L(c, pitch=-2)] for c in ['cloth1', 'cloth2', 'cloth3', 'cloth4']], gain=0.6)
ev('perfect', [[L('chime', 0, 1.4, pitch=q)] for q in [3, 5]], gain=0.35)
ev('point', [[L('cheer', 0, 2.4)], [L('crowd', 0, 2.4)], [L('cheer', 0.3, 2.3, pitch=1)]], gain=0.42, max=2)
ev('roar',  [[L('crowd', 0, 2.8), L('cheer', 0, 2.8, gain=-3, delay=0.08)], [L('cheer', 0, 2.8), L('crowd', 0, 2.6, pitch=2, gain=-4, delay=0.12)]], gain=0.75, max=2)
ev('ohh',   [[L('crowd', 0.2, 1.5, pitch=-5, lp=1100, fade=(0.08, 0.6))], [L('cheer', 0.3, 1.5, pitch=-6, lp=1000, fade=(0.08, 0.6))]], gain=0.55, max=1)
ev('over',  [[L('victory'), L('cheer', 0, 3.0, gain=-5)]], gain=0.6, max=1)
ev('ui',    [[L('click1', pitch=q)] for q in [0, 2, -2]], gain=0.35)
ev('sea',   [[L('wave2', 0, 3.25, fade=(0.6, 1.0)), L('wave1', 0, 1.75, gain=-3, delay=2.6, fade=(0.4, 0.7)), L('wave2', 0, 3.25, pitch=-3, gain=-2, delay=4.6, fade=(0.8, 1.2))]], gain=0.14, loop=True, bus='amb')
ev('music.menu',  [[L('title', fade=(0.05, 0.6))]], gain=0.26, loop=True, bus='music')
ev('music.match', [[L('battle', fade=(0.01, 0.01))]], gain=0.2, loop=True, bus='music')
