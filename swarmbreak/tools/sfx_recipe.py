# Every sound effect in Smashed TV. Rebuild:  py -3 audio/tools/make_sfx.py swarmbreak/tools/sfx_recipe.py swarmbreak/sfx
S = 'D:/_sonniss/raw/*/**/'
B = 'D:/_tidewall/art_in/sound/oga/bangs/'
V = 'D:/code/anchor-demo/void-titan/sfx/'
SRC = {
    'laser': V + 'laser_1.ogg',
    'bz': S + 'Bluezone_BC0244_explosion_009_01.wav',
    'fw1': B + 'fw_01.ogg', 'fw2': B + 'fw_02.ogg', 'fw3': B + 'fw_03.ogg',
    'planet': S + 'Planet_Explosion_High-12.wav',
    'coin1': V + 'coin_1.ogg', 'coin2': V + 'coin_2.ogg', 'coin3': V + 'coin_3.ogg',
    'cheer': 'D:/code/anchor-demo/jukebox/sfx/cheer.wav',
    'over': 'D:/code/anchor-demo/tidewall/assets/sound/gameOver.ogg',
    'crowd2': V + 'crowd_cheer.wav',   # Sonniss GDC 2019 cut (asset-index find.py --usable)
    'whoosh': S + 'Impact,Sound Design,Whoosh to Hit,Glitch,Whoosh Up*.wav',
}
FLOG = [0.02, 2.79, 5.49, 8.20, 10.89, 13.54]
BAT = [0.09, 2.36, 4.42, 6.55, 9.24]
ROPE = [(0.10, 0.28), (1.54, 0.28), (3.02, 0.37), (4.60, 0.28), (6.10, 0.27), (7.50, 0.28)]
STEPS = [0.59, 1.11, 1.68, 2.83, 3.37, 5.53, 8.72, 10.31]
BEATS = [0.77, 1.56, 2.34, 3.13, 3.91, 4.70]
EVENTS = {}

def ev(name, takes, **kw):
    EVENTS[name] = dict(takes=takes, **kw)

ev('shot', [[L('laser', 0, 0.22, pitch=p, fade=(0.002, 0.08))] for p in [0, -1, 1, -2]], gain=0.16, pitch=0.06, max=4, lufs=-24)
ev('boom', [[L('bz', 0, 0.7, pitch=-1)], [L('fw1', 0, 0.75)], [L('fw2', 0, 0.75)], [L('fw3', 0, 0.75)]], gain=0.38, pitch=0.08, max=4)
ev('big', [[L('planet', 0, 2.6, fade=(0.005, 0.9))], [L('planet', 0, 2.2, pitch=-3, fade=(0.005, 0.8))]], gain=0.6, pitch=0.04, max=2)
ev('get', [[L(k, 0, 0.4)] for k in ['coin1', 'coin2', 'coin3']], gain=0.32, pitch=0.05)
ev('cheer', [[L('cheer', 0, 3.0, fade=(0.05, 0.9))], [L('cheer', 0.2, 2.6, pitch=1, fade=(0.08, 0.8))]], gain=0.4, pitch=0.03, max=1)
ev('over', [[L('over', 0, 1.7)], [L('over', 0, 1.7, pitch=-2)]], gain=0.5, pitch=0, max=1)

# audience votes: the crowd roars as the meter tips, a heavy whoosh-and-hit when the winner slams on screen
ev('votetip', [[L('crowd2', 0, 0.9, fade=(0.03, 0.5))], [L('crowd2', 0.4, 0.9, pitch=2, fade=(0.03, 0.5))]], gain=0.3, pitch=0.03, max=1)
ev('voteslam', [[L('whoosh', 0, 1.1, fade=(0.002, 0.4))]], gain=0.45, pitch=0.02, max=1)
