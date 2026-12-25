"""Suds slow-motion scene sounds from RECORDED sounds only: slowmo_in (reversed china cymbal / reversed airy whoosh + sub) and snap_back (rope/fabric whoosh into a melee hit + wood crack).
(Don't Move and Smashed TV: the cues built from synthesised packs - spark, door_lamp, charge_warn - are not played by any game, skipped.)
py -3 audio/scenes/tools/build_rec3.py <audio folder>"""
import sys, os
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
S = 'sudsslow'; sub = lambda: lp(ld('Explosive Hit 10 Filtered', .5, auto=True), 200)
for k, s in enumerate(['China Bowl Bowed', 'Whoosh,Sound Design,Airy,Full,Soft,Buffet']):
    x = spd(ld(s, 1.2, auto=True)[::-1], .7); r = np.linspace(0, 1, len(x)); x = lp(x, 6000) * (1 - r) ** .7 + lp(x, 500) * r ** .7
    take(S, 'slowmo_in', k, mix((x, 0, 1), (sub(), .05, .9)), -22)
for k, s in enumerate(['MELEE - CK - ROPE WHOOSH Fast Light', 'Whoosh,Organic,Fabric,Glove']):
    take(S, 'snap_back', k, mix((spd(ld(s, .5, auto=True), .8), 0, 1), (ld('MELEE - DESIGNED - HEADBUTT Crack' if k == 0 else 'MELEE - CK - FLOG Leather Hit', .3, auto=True), .3, 1), (hp(ld('bones_break_snap_crack_13', .25, auto=True), 1500), .42, .35)), -22)
open(os.path.join(ROOT, S, 'CREDITS.rec3.md'), 'w').write('slowmo_in, snap_back re-cut from recordings only: ' + '; '.join(sorted(USED)) + '\n'); print('ok')
