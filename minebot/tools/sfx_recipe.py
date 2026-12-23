# Minebot sounds, cut from CC0 / Sonniss-licensed recordings. Rebuild:  py -3 audio/tools/make_sfx.py minebot/tools/sfx_recipe.py minebot/sfx  then  py -3 minebot/tools/make_music.py
S = 'D:/_sonniss/raw/*/**/'
K = 'D:/_tidewall/art_in/sound/'
V = 'D:/code/anchor-demo/void-titan/sfx/'
SRC = {
    'mine0': K + 'impact-sounds/Audio/impactMining_000.ogg', 'mine1': K + 'impact-sounds/Audio/impactMining_001.ogg', 'mine2': K + 'impact-sounds/Audio/impactMining_002.ogg',
    'coin1': V + 'coin_1.ogg', 'coin2': V + 'coin_2.ogg', 'laser': V + 'laser_1.ogg',
    'pot1': K + 'rpg-audio/Audio/metalPot1.ogg', 'pot2': K + 'rpg-audio/Audio/metalPot2.ogg', 'pot3': K + 'rpg-audio/Audio/metalPot3.ogg', 'mclick': K + 'rpg-audio/Audio/metalClick.ogg',
    'boomA': S + 'Bluezone_BC0244_explosion_009_01.wav', 'planet': S + 'Planet_Explosion_High-12.wav', 'muff': S + 'Bluezone_BC0244_explosion_009_01.wav',
    'rise': S + 'Misc_TechRise.wav', 'move': S + 'Sci-FI_Movement_02.wav', 'glit': S + 'scifi_glit_fx_007.wav',
    'confirm': S + 'Menu Confirm.wav', 'succ': S + 'Success 2a.wav', 'impact': S + 'mixed_impact_013.wav', 'metalimp': S + 'Bluezone_BC0250_impact_metal_01.wav',
    'click': 'D:/_houseofcars/research/sfx_in/kenney/x/Audio/click_002.ogg',
}
EVENTS = {}
def ev(name, takes, **kw): EVENTS[name] = dict(takes=takes, **kw)
def LM(*a, **k):
    k.setdefault('lp', 1500); return L('muff', *a, **k)   # a muffled, distant version of a Sonniss explosion (replaces the unlicensed Nenad Simic clip)

ev('mine', [[L('mine0', pitch=p), L('mclick', gain=-9, pitch=q)] for p, q in [(0, 0), (-2, 2), (2, -2)]] + [[L('mine1', pitch=-1)], [L('mine2', pitch=1), L('pot1', gain=-14, pitch=4, hp=1500)], [L('mine1', pitch=-3), L('mclick', gain=-8)]], gain=0.5, pitch=0.08, lufs=-24)
ev('sell', [[L('coin1', pitch=p), L('coin2', gain=-5, pitch=p + 4, delay=0.06)] for p in (0, 2, 4)] + [[L('coin2', pitch=-2), L('succ', 0.0, 0.5, gain=-12, hp=2000)]], gain=0.55, pitch=0.04, lufs=-20)
ev('shoot', [[L('laser', pitch=p)] for p in (0, -2, 2, -4, 1)], gain=0.35, pitch=0.06, lufs=-24)
ev('turret', [[L('laser', pitch=p, lp=5200), L('mclick', gain=-10, pitch=-3)] for p in (-5, -3, -6, -4)], gain=0.3, pitch=0.05, lufs=-25)
ev('spawn', [[L('move', 0.0, 0.9, pitch=p, gain=-6)] for p in (0, -3, 3)], gain=0.3, pitch=0.03, lufs=-24)
ev('pirate_hit', [[L('pot1', pitch=-2), L('mclick', gain=-6)], [L('pot2', pitch=-1)], [L('pot3', pitch=-3), L('impact', 0.0, 0.2, gain=-14)], [L('pot2', pitch=2), L('mclick', gain=-8, pitch=3)]], gain=0.45, pitch=0.07, lufs=-22)
ev('pirate_die', [[L('boomA', 0.0, 1.1, pitch=3, lp=6000), L('pot3', gain=-6)], [L('planet', 0.0, 1.0, pitch=6, gain=-3)], [LM(0.0, 1.2, pitch=4), L('metalimp', 0.0, 0.5, gain=-7)]], gain=0.6, pitch=0.05, lufs=-19, verb=0.15)
ev('base_hurt', [[L('metalimp', 0.0, 0.9, pitch=-4), L('impact', 0.0, 0.5, gain=-6)], [LM(0.0, 1.3), L('pot1', gain=-6, pitch=-6)], [L('impact', 0.0, 0.7, pitch=-3), L('mclick', gain=-9, pitch=-8)]], gain=0.75, pitch=0.04, lufs=-18, verb=0.2)
ev('drone_down', [[L('boomA', 0.0, 1.5, pitch=-3), L('glit', 0.0, 0.7, gain=-8)], [L('planet', 0.0, 1.6, pitch=-1), L('metalimp', 0.0, 0.5, gain=-6)]], gain=0.8, pitch=0.03, lufs=-17, verb=0.25)
ev('levelup', [[L('rise', 0.0, 1.4, gain=-4), L('confirm', 0.0, 1.0, gain=-2, delay=0.4)], [L('succ', 0.0, 1.8), L('coin1', gain=-6, delay=0.2, pitch=7)]], gain=0.55, lufs=-20)
ev('wave', [[L('move', 0.0, 1.6, pitch=-5), L('impact', 0.0, 0.8, gain=-4, pitch=-6, delay=0.5)], [L('glit', 0.0, 1.3, pitch=-4), L('metalimp', 0.0, 0.8, gain=-3, pitch=-7, delay=0.45)]], gain=0.6, lufs=-18, verb=0.3)
ev('win', [[L('succ', 0.0, 2.4), L('rise', 0.0, 1.6, gain=-6), L('coin2', gain=-5, delay=0.8, pitch=5), L('coin1', gain=-5, delay=1.1, pitch=9)]], gain=0.7, lufs=-17, verb=0.25)
ev('lose', [[L('planet', 0.0, 2.6, pitch=-6), LM(0.0, 2.2, gain=-3, delay=0.3), L('glit', 0.0, 1.0, gain=-8, pitch=-9, delay=0.2)]], gain=0.8, lufs=-17, verb=0.4)
ev('ui', [[L('click', pitch=p)] for p in (0, 1, -1)], gain=0.5, pitch=0.03, lufs=-24)
