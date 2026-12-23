# Shared "arcade cabinet" pack for the camera/touch party games (Whomp Hollow, Rim Riot, Ring Roll, Grab Night). Rebuild:
#   py -3 audio/tools/make_sfx.py audio/arcade/tools/sfx_recipe.py audio/arcade/sfx   then   py -3 audio/arcade/tools/make_music.py
S = 'D:/_sonniss/raw/*/**/'
K = 'D:/_tidewall/art_in/sound/'
V = 'D:/code/anchor-demo/void-titan/sfx/'
SRC = {
    'soft0': K + 'impact-sounds/Audio/impactSoft_heavy_000.ogg', 'soft1': K + 'impact-sounds/Audio/impactSoft_heavy_001.ogg', 'soft2': K + 'impact-sounds/Audio/impactSoft_heavy_002.ogg',
    'wood0': K + 'impact-sounds/Audio/footstep_wood_000.ogg', 'wood1': K + 'impact-sounds/Audio/footstep_wood_001.ogg', 'wood2': K + 'impact-sounds/Audio/footstep_wood_002.ogg',
    'pot1': K + 'rpg-audio/Audio/metalPot1.ogg', 'pot2': K + 'rpg-audio/Audio/metalPot2.ogg', 'mclick': K + 'rpg-audio/Audio/metalClick.ogg',
    'coin1': V + 'coin_1.ogg', 'coin2': V + 'coin_2.ogg', 'cheer': V + 'crowd_cheer.wav',
    'whoosh': S + 'Power Whoosh Large 05.wav', 'whooshS': S + 'Whoosh Vacuum Movement Medium.wav', 'whooshB': S + 'Bluezone_BC0248_098_whoosh_hit.wav',
    'motor': S + 'motor_long_006.wav', 'rot': S + 'rotator_motor_012.wav', 'mech': S + 'UI_Mechanical_Confirm_04_FX.wav',
    'succ': S + 'Success 2a.wav', 'confirm': S + 'Menu Confirm.wav', 'rise': S + 'Misc_TechRise.wav', 'impact': S + 'mixed_impact_013.wav', 'metalimp': S + 'Bluezone_BC0250_impact_metal_01.wav',
    'muff': S + 'Bluezone_BC0244_explosion_009_01.wav', 'click': 'D:/_houseofcars/research/sfx_in/kenney/x/Audio/click_002.ogg',
}
EVENTS = {}
def ev(name, takes, **kw): EVENTS[name] = dict(takes=takes, **kw)
def LM(*a, **k):
    k.setdefault('lp', 1500); return L('muff', *a, **k)   # a muffled, distant version of a Sonniss explosion (replaces the unlicensed Nenad Simic clip)

ev('thump', [[L('soft0', pitch=p), L('wood0', gain=-6, pitch=p)] for p in (0, -2, 1)] + [[L('soft1', pitch=-1)], [L('soft2', pitch=-3), L('wood1', gain=-8)]], gain=0.6, pitch=0.07, lufs=-20)
ev('whomp', [[L('soft0', pitch=-2), L('wood1', gain=-3), L('whooshS', 0.0, 0.3, gain=-10)], [L('soft2', pitch=-3), L('wood2', gain=-4), L('whoosh', 0.0, 0.3, gain=-12)], [L('soft1', pitch=-4), L('wood0', gain=-3, pitch=-2), L('whooshB', 0.0, 0.3, gain=-12)], [L('soft0', pitch=-5), L('wood2', gain=-2)]], gain=0.65, pitch=0.06, lufs=-19)
ev('gold', [[L('succ', 0.0, 1.4, gain=-3), L('coin1', gain=-4, delay=0.05, pitch=5), L('coin2', gain=-5, delay=0.18, pitch=9)], [L('confirm', 0.0, 1.1), L('coin2', gain=-4, delay=0.1, pitch=7)]], gain=0.6, lufs=-19, verb=0.15)
ev('wrong', [[L('metalimp', 0.0, 0.8, pitch=-6), LM(0.0, 0.8, gain=-5)], [L('impact', 0.0, 0.7, pitch=-5), L('pot1', gain=-6, pitch=-9)]], gain=0.7, pitch=0.04, lufs=-18, verb=0.15)
ev('dink', [[L('pot1', pitch=p), L('mclick', gain=-6)] for p in (4, 6, 2)] + [[L('pot2', pitch=5)]], gain=0.45, pitch=0.06, lufs=-22)
ev('pop', [[L('coin1', 0.0, 0.25, pitch=p, gain=-2)] for p in (0, 2, -2)] + [[L('click', pitch=3), L('mclick', gain=-5)]], gain=0.45, pitch=0.08, lufs=-22)
ev('swish', [[L('whooshS', 0.0, 0.55, pitch=p, gain=-4)] for p in (2, 0, 4)], gain=0.4, pitch=0.06, lufs=-23)
ev('rim', [[L('pot2', pitch=p), L('mclick', gain=-5)] for p in (-3, -1, -5)], gain=0.55, pitch=0.05, lufs=-21)
ev('motor', [[L('motor', 0.0, 1.6, gain=-2)], [L('rot', 0.0, 1.4)]], gain=0.35, lufs=-24)
ev('grab', [[L('mech', 0.0, 0.9), L('mclick', gain=-5, delay=0.05)]], gain=0.5, lufs=-21)
ev('cheer', [[L('cheer', 0.0, 2.6, gain=-2)]], gain=0.45, lufs=-22)
ev('win', [[L('succ', 0.0, 2.4), L('coin2', gain=-5, delay=0.7, pitch=5), L('coin1', gain=-5, delay=1.0, pitch=9), L('cheer', 0.0, 2.0, gain=-12, delay=0.3)]], gain=0.65, lufs=-17, verb=0.25)
ev('lose', [[LM(0.0, 2.0, pitch=-3), L('metalimp', 0.0, 0.8, gain=-7, pitch=-8, delay=0.1)]], gain=0.6, lufs=-19, verb=0.3)
ev('streak', [[L('rise', 0.0, 1.0, gain=-5), L('coin2', gain=-3, delay=0.5, pitch=7)]], gain=0.5, lufs=-20)
ev('ui', [[L('click', pitch=p)] for p in (0, 1, -1)], gain=0.5, pitch=0.03, lufs=-24)
