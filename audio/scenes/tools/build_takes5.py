"""More takes for the most-repeated sounds, RECORDED sources only, new files only (nothing existing changes):
 Suds / Boss Ripper menu tap  ui_click-2,3   (crossbow nock click, clock tick)
 Bakudan item pick-up         item-1..2      (UI_Mechanical_Confirm_04 at two pitches)
 Party balloon pump `step`    step-1..4      (dirt/gravel footstep recordings, short soft taps)
py -3 audio/scenes/tools/build_takes5.py <scratch folder>  -> <scratch>/t5click, t5item, party"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def hit(x, w, k=0):
    n = int(w * SR); e = np.convolve(np.abs(x), np.ones(max(1, n // 4)), 'same'); order = np.argsort(-e)[::max(1, n // 2)]; s = max(0, int(order[min(k, len(order) - 1)]) - n // 8); return x[s:s + n]
NK = ld('crossbow1,composite,string,functions'); CK = ld('Clock 023')
for k, (src, w, kk, f) in enumerate(((NK, .09, 3, 1.0), (CK, .09, 1, 1.0))):
    x = hp(spd(hit(src, w, kk), f), 900); take('t5click', 'ui_click', k + 1, fade(x, .004, .03), -22)
M4 = ld('UI_Mechanical_Confirm_04')
for k, f in enumerate((1.12, .9)):
    M = spd(M4, f)
    take('t5item', 'item', k + 1, fade(M[:int(.54 * SR)], .002, .08), -17)
S = [ld('PM_SDNG_Single_Step_Footstep_19'), ld('PM_SDNG_Single_Step_Footstep_46')]
for k, (i, f) in enumerate(((0, 1.0), (0, 1.12), (1, 1.0), (1, .9))):
    x = hp(spd(hit(S[i], .16, 0), f), 150); take('party', 'step', k, fade(x, .002, .05), -26)
print('ok', sorted(USED))
