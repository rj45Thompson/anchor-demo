"""2048 win / game over / refused-move sounds from the professional bank (Sonniss GDC 2019, D:/_sonniss/raw): py -3 audio/scenes/tools/build_2048.py games/2048 -> games/2048/sfx/{win,over,refused}-N.mp3"""
import sys, os
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def cut(x, d, r=.05): return fade(x[:int(d * SR)], .003, r)
S = 'sfx'
take(S, 'win', 0, cut(mix((ld('UI_Level_Up', 1.6, auto=True), 0, 1), (ld('Marimba Gliss Up Down Flourish Slow 04', 1.5, auto=True), .1, .5), (ld('Coin02', .5, auto=True), .3, .5)), 1.8, .15), -24)
take(S, 'win', 1, cut(mix((ld('Success 2a', 1.6, auto=True), 0, 1), (ld('Xylophone Gliss Up Down Flourish Slow 01', 1.5, auto=True), .1, .5), (ld('PowerUp01', .8, auto=True), .2, .5)), 1.8, .15), -24)
take(S, 'over', 0, cut(mix((ld('GameOver01', 1.8, auto=True), 0, 1), (lp(ld('Boom 005', 1.2, auto=True), 500), .1, .6)), 1.8, .2), -24)
take(S, 'refused', 0, cut(ld('Analog Synthesized UI - Bend Cancel Disengage', .35, auto=True), .3), -27)
take(S, 'refused', 1, cut(mix((lp(ld('bodyfall_Wood_Rustic', .25, auto=True), 700), 0, 1), (ld('Analog Synthesized UI - Button Click Tone 1', .15, auto=True), 0, .4)), .25), -27)
p = os.path.join(ROOT, S, 'SOURCES.md'); open(p, 'a').write('\n- win-1..2, over-1, refused-1..2: cut and layered from Sonniss #GameAudioGDC 2019 recordings (edited form only): ' + '; '.join(sorted(USED)) + '\n')
print('ok', len(USED))
