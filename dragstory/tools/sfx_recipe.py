# Night Quarter (dragstory) sounds. Rebuild:  py -3 audio/tools/make_sfx.py dragstory/tools/sfx_recipe.py dragstory/sfx  then  py -3 dragstory/tools/make_music.py
S = 'D:/_sonniss/raw/*/**/'
K = 'D:/_tidewall/art_in/sound/'
SRC = {
    'click': 'D:/_houseofcars/research/sfx_in/kenney/x/Audio/click_002.ogg', 'click3': 'D:/_houseofcars/research/sfx_in/kenney/x/Audio/click_004.ogg',
    'confirm': S + 'Menu Confirm.wav', 'succ': S + 'Success 2a.wav', 'rise': S + 'Misc_TechRise.wav', 'move': S + 'Sci-FI_Movement_02.wav',
    'impact': S + 'mixed_impact_013.wav', 'metalimp': S + 'Bluezone_BC0250_impact_metal_01.wav', 'muff': S + 'Bluezone_BC0244_explosion_009_01.wav',
    'coin1': 'D:/code/anchor-demo/void-titan/sfx/coin_1.ogg', 'coin2': 'D:/code/anchor-demo/void-titan/sfx/coin_2.ogg',
    'pot1': K + 'rpg-audio/Audio/metalPot1.ogg', 'creak1': K + 'rpg-audio/Audio/creak1.ogg', 'door': K + 'rpg-audio/Audio/doorOpen_1.ogg',
}
EVENTS = {}
def ev(name, takes, **kw): EVENTS[name] = dict(takes=takes, **kw)
def LM(*a, **k):
    k.setdefault('lp', 1500); return L('muff', *a, **k)   # a muffled, distant version of a Sonniss explosion (replaces the unlicensed Nenad Simic clip)

ev('choice', [[L('click', pitch=p)] for p in (0, 2, -2)], gain=0.5, pitch=0.03, lufs=-24)
ev('page', [[L('click3', pitch=p, lp=3000)] for p in (-3, -5, -1)], gain=0.35, pitch=0.04, lufs=-27)
ev('tick', [[L('click3', pitch=p, lp=2600, hp=700)] for p in (4, 6, 2, 5)], gain=0.12, pitch=0.1, lufs=-32)
ev('car_start', [[L('move', 0.0, 1.2, pitch=-8), L('impact', 0.0, 0.4, gain=-9, pitch=-9)]], gain=0.5, lufs=-19, verb=0.2)
ev('launch', [[L('rise', 0.0, 1.4, pitch=2), L('move', 0.0, 1.6, pitch=-2, gain=-5)]], gain=0.55, lufs=-18)
ev('win', [[L('succ', 0.0, 2.4), L('coin2', gain=-5, delay=0.7, pitch=5), L('coin1', gain=-5, delay=1.0, pitch=9)]], gain=0.65, lufs=-18, verb=0.25)
ev('lose', [[LM(0.0, 2.0, pitch=-4), L('metalimp', 0.0, 0.8, gain=-7, pitch=-8, delay=0.1)]], gain=0.65, lufs=-19, verb=0.35)
ev('chapter', [[L('confirm', 0.0, 1.0), L('rise', 0.0, 1.3, gain=-9, delay=0.25)], [L('succ', 0.0, 1.6, pitch=-3)]], gain=0.5, lufs=-20, verb=0.2)
ev('cash', [[L('coin1', pitch=p), L('coin2', gain=-5, pitch=p + 3, delay=0.07)] for p in (0, 2)], gain=0.5, lufs=-21)
