"""Suds & Thunder weapon sounds (pipe, bottle, bin lid, street sign, breaking): NEW files only, added to audio/sudsprops/ beside the existing set (nothing existing is rewritten).
py -3 audio/scenes/tools/build_sudsweapons.py <audio folder>   Sources: Sonniss #GameAudioGDC 2019 (D:/_sonniss/raw), cut/pitched/layered/loudness-matched. Synthesis: none."""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
A = 'sudsprops'; os.makedirs(os.path.join(ROOT, A), exist_ok=True); EV = {}
def put(name, takes, t):
    for k, x in enumerate(takes): take(A, name, k, x, t)
    EV[name] = len(takes)
def cut(x, d, r=.03): return fade(x[:int(d * SR)], .001, r)
body = lambda: lp(ld('bodyfall_Dirt_M4', .25, auto=True), 900)
# pipe on a body or wall: a dull steel ring, short
put('pipe_hit', [cut(mix((spd(ld('metal_hit_004', .5, auto=True), f), 0, 1), (lp(spd(ld('Metal_Sheets_Sledgehammer_Hit_02', .5, auto=True), f * .9), 1800), 0, .5), (body(), 0, .35)), .5, .12) for f in (.8, .9, 1.0)], -24)
# bottle on a head: the first knock of the glass (no shatter) over a body thump
put('bottle_hit', [cut(mix((spd(ld('glass_bottle_smash_005', .12, start=0.0), f), 0, 1), (body(), 0, .5)), .16, .04) for f in (1.0, 1.1, .92)], -26)
# bottle shatter: the full smash, three pitches, plus a pint-glass debris tail
put('bottle_smash', [cut(mix((spd(ld('glass_bottle_smash_005', 1.0, auto=(k == 0), start=0.0), f), 0, 1), (spd(hp(ld('Pint Glass,Break,Debris', .7, auto=True), 1500), f), .05, .3)), 1.0, .12) for k, f in enumerate((1.0, 1.12, .9))], -23)
# bin lid clang: a flat steel clang
put('binlid_clang', [cut(mix((spd(ld("Captain's Shield Metal Hit 5", .6, auto=True), f), 0, 1), (spd(hp(ld('Metal,Crash,Concrete,Sheet Metal', .4, auto=True), 900), f), 0, .35)), .6, .1) for f in (1.25, 1.1, 1.0)], -24)
# street sign slapping a body: a flat metal slap with a wooden thud
put('sign_thud', [cut(mix((lp(spd(ld('layered_material_hit_035', .4, auto=True), f), 3500), 0, 1), (ld('WoodenFence_Thud_Multi_1', .35, auto=True), 0, .7), (body(), 0, .4)), .4, .08) for f in (1.0, 1.1, .9)], -25)
# a wooden or metal thing snapping
put('weapon_break', [cut(mix((spd(ld('wood_breaking_cracking_snapping', .8, start=s), f), 0, 1), (lp(ld('metal_hit_004', .25, auto=True), 2500), .05, .25)), .8, .12) for s, f in ((0.0, 1.0), (0.4, 1.1), (0.8, .92))], -24)
open(os.path.join(ROOT, A, 'CREDITS.weapons.md'), 'w').write('# Suds & Thunder: weapon sounds (pipe_hit, bottle_hit, bottle_smash, binlid_clang, sign_thud, weapon_break)\nCut, pitched, layered and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources:\n' + ''.join('- %s\n' % u for u in sorted(USED)) + 'Terms: see audio/THIRD_PARTY_AUDIO.md (edited cuts only, no raw files in the repo).\n')
print(json.dumps(EV), len(USED))
