"""2048 win / game over / refused from RECORDED sounds only (piano mallet, marimba/xylophone/bell guitar, cymbal, double bass, wood/dirt thud, metal latch tick): py -3 audio/scenes/tools/build_rec2.py games/2048"""
import sys, os
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def cut(x, d, r=.05): return fade(x[:int(d * SR)], .003, r)
def hit(x, w, k=0):
    n = int(w * SR); e = np.convolve(np.abs(x), np.ones(max(1, n // 4)), 'same'); order = np.argsort(-e)[::max(1, n // 2)]; s = max(0, int(order[min(k, len(order) - 1)]) - n // 8); return x[s:s + n]
S = 'sfx'
PG = ld('Piano_MetalMallet_Gliss_Mid_Asc'); PM = ld('Piano_MalletStrike_Metal_Damped_G_Full'); MA = ld('Marimba Gliss Up Down Flourish Slow 04'); XY = ld('Xylophone Gliss Up Down Flourish Slow 01'); BG = ld('Bell Guitar Gliss Up 01')
CY = ld('China Bowl Bowed'); DB = ld('Double Bass, Bowed, Slide Down'); RO = ld('Metal_Ringout_MKH8060_14'); CH = ld('METAL CHAIN Old Barn')
take(S, 'win', 0, cut(mix((PG[:int(1.6 * SR)], 0, 1), (MA[:int(1.5 * SR)], .1, .5), (fade(spd(hit(RO, .6, 0), 2.0), .002, .3), .3, .5)), 1.8, .15), -24)
take(S, 'win', 1, cut(mix((spd(PG[:int(1.6 * SR)], 1.12), 0, 1), (XY[:int(1.5 * SR)], .1, .5), (BG[:int(1.0 * SR)], .2, .4)), 1.8, .15), -24)
take(S, 'over', 0, cut(mix((DB[:int(1.8 * SR)], 0, 1), (lp(ld('Boom 005', 1.2, auto=True), 500), .1, .6), (spd(CY[:int(1.5 * SR)], .6), .05, .3)), 1.8, .2), -24)
take(S, 'refused', 0, cut(mix((lp(ld('bodyfall_Wood_Rustic', .3, auto=True), 600), 0, 1), (lp(spd(hit(ld('Metal Tool Drawer Punch'), .3, 1), .8), 1000), 0, .4)), .35), -27)
take(S, 'refused', 1, cut(mix((lp(ld('bodyfall_Dirt_M4', .25, auto=True), 700), 0, 1), (spd(hp(hit(CH, .15, 2), 600), .7), 0, .5)), .25), -27)
open(os.path.join(ROOT, S, 'SOURCES.md'), 'a').write('\n- win-1..2, over-1, refused-1..2 re-cut from RECORDED sounds only (Sonniss #GameAudioGDC 2019, edited form): ' + '; '.join(sorted(USED)) + '\n')
print('ok', len(USED))
