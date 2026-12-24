"""Suds & Thunder prop and shop sounds from the professional bank (Sonniss GDC 2019, D:/_sonniss/raw): py -3 audio/scenes/tools/build_sudsprops.py <audio folder> -> <audio>/sudsprops/"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
A = 'sudsprops'; os.makedirs(os.path.join(ROOT, A), exist_ok=True); EV = {}
def put(name, takes, gain, t, **kw):
    fs = []
    for k, x in enumerate(takes): take(A, name, k, x, t); fs.append('%s-%d.mp3' % (name, k + 1))
    EV[name] = dict(files=fs, gain=gain, pitch=kw.pop('pitch', .04), max=kw.pop('max', 3))
def cut(x, d, r=.03): return fade(x[:int(d * SR)], .002, r)
# brass knuckles: a hard punch with a bright metal ring
put('brass_knuckles', [cut(mix((ld(a, .5, auto=True), 0, 1), (spd(ld('metal_hit_004', .35, auto=True), f), 0, .55)), .5) for a, f in (('MELEE - DESIGNED - HEADBUTT Crack', 1.2), ('MELEE - CK - FLOG Leather Hit Smack', 1.0), ('MELEE - DESIGNED - BASEBALL BAT Aluminum Hit Head', 1.4))], .8, -22)
# rubber chicken squeak: friction squeaks pitched up
ic = ld('Icicle_Sliding on Ice', .5, auto=True)
put('chicken_squeak', [cut(mix((spd(ic, f), 0, 1), (spd(ld('Whoosh,Sound Design,Cartoon,Thin,Very High', .3, auto=True), f), 0, .4)), .35) for f in (1.6, 1.9, 2.3)], .5, -28)
# whoopee cushion: a wobbling bass raspberry
bw = ld('Bass Gritty Wobble', 1.2, auto=True)
put('whoopee', [cut(lp(spd(bw, f), 1800), .8, .08) for f in (1.0, 1.25)], .55, -25, max=2)
# foam finger flop: soft body fall and fabric
put('foam_flop', [cut(mix((lp(ld(s, .5, auto=True), 900), 0, 1), (ld('Whoosh,Organic,Fabric,Glove', .4, auto=True), 0, .4)), .5) for s in ('bodyfall_Wood_Rustic', 'Snowball_Impact_Snow')], .55, -27, max=2)
# bandage: velcro/strap rip and a soft pat
put('bandage', [cut(mix((ld('Fabric,Strap,Zip', .7, start=.1 * k, auto=(k == 0)), 0, 1), (lp(ld('bodyfall_Dirt_M4', .3, auto=True), 700), .6, .5)), .9) for k in range(2)], .55, -26, max=2)
# soup slurp: water gurgle with plops
put('slurp', [cut(mix((spd(ld('hydrophone,submerged', 1.0, start=.8 * k), 1.3 + .2 * k), 0, 1), (ld('Scatter Plops 04', .3, auto=True), .5, .5)), 1.0, .08) for k in range(2)], .5, -27, max=2)
# coin pick-up
put('coin', [cut(spd(ld('Coin02', .5, auto=True), f), .45) for f in (1.0, 1.12, 1.26)], .5, -26)
# shop bell: a bright door-bell tinkle
put('shop_bell', [cut(mix((ld('Impact,Sound Design,Hit,Chime,Resonant Hit', 1.0, auto=True), 0, 1), (spd(ld('Piano_MetalMallet_Gliss_VeryHigh_Desc', .8, auto=True), 1.0 + .2 * k), .02, .5)), 1.1, .1) for k in range(2)], .5, -26, max=1)
# shutter rattling up: sheet-metal and chain rattle
put('shutter_up', [cut(mix((ld('Metal,Crash,Concrete,Sheet Metal', 2.2, auto=True), 0, 1), (spd(ld('METAL CHAIN Old Barn', 2.0, auto=True), 1.3), 0, .6)), 2.2, .15)], .6, -23, max=1)
# heavy door
put('heavy_door', [cut(echo(mix((ld('WoodenFence_Thud_Multi_1', .6, auto=True), 0, 1), (spd(ld('Boom 005' if k == 0 else 'Boom 036', .9, auto=True), .8), 0, .8), (ld('metal_hit_004', .3, auto=True), 0, .3)), .12, .3, 2), 1.4) for k in range(2)], .75, -22, max=2)
json.dump(dict(events=EV, trimDb=0), open(os.path.join(ROOT, A, 'sfx.json'), 'w'), indent=1)
open(os.path.join(ROOT, A, 'CREDITS.md'), 'w').write('# Suds & Thunder: props and shop\nCut, pitched, layered and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources:\n' + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
print('ok', len(USED))
