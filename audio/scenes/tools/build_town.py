"""Boss Ripper town set and Party Room juice-bar set from the professional bank (Sonniss GDC 2019, D:/_sonniss/raw): py -3 audio/scenes/tools/build_town.py <audio folder> -> <audio>/town and <audio>/juice"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
EV = {}; U = {}
def put(folder, name, takes, gain, t, loop=False, **kw):
    os.makedirs(os.path.join(ROOT, folder), exist_ok=True); fs = []
    for k, x in enumerate(takes): take(folder, name, k, x, t, loop); fs.append('%s-%d.mp3' % (name, k + 1))
    e = dict(files=fs, gain=gain, pitch=kw.pop('pitch', .04), max=kw.pop('max', 3))
    if loop: e['loop'] = True; e['bus'] = 'amb'
    EV.setdefault(folder, {})[name] = e
def cut(x, d, r=.03): return fade(x[:int(d * SR)], .002, r)
T = 'town'
# ambience: a quiet town in the rain (rain bed from a close-rain recording, low-passed, seamless)
rain = lp(ld('Thunder_Very-Close_Rain_08', 14.0, start=2.0), 3500); xf = int(1.5 * SR)
rl = np.concatenate([rain[:-xf], rain[-xf:] * np.linspace(1, 0, xf) + rain[:xf] * np.linspace(0, 1, xf)])[xf:]
put(T, 'ambience', [rl], .3, -38, loop=True, max=1)
put(T, 'door', [cut(mix((ld('Destruction_Wooden_2', .5, auto=True), 0, .8), (spd(ld('METAL CHAIN Old Barn', .9, auto=True), .8), .05, .6)), 1.0, .08), cut(mix((ld('WoodenFence_Thud_Multi_1', .4, auto=True), 0, 1), (lp(ld('Boom 005', .5, auto=True), 600), 0, .5)), .6)], .6, -26, max=2)
put(T, 'shop_bell', [cut(mix((ld('Impact,Sound Design,Hit,Chime,Resonant Hit', 1.0, auto=True), 0, 1), (spd(ld('Piano_MetalMallet_Gliss_VeryHigh_Desc', .8, auto=True), 1.0 + .2 * k), .02, .5)), 1.1, .1) for k in range(2)], .5, -26, max=1)
put(T, 'purchase', [cut(mix((ld('Coin02', .5, auto=True), 0, 1), (ld(a, .6, auto=True), .1, .7)), .7) for a in ('Menu Confirm', 'UI_Mechanical_Confirm_04_FX', 'Success 2a')], .5, -26, max=2)
J = 'juice'
put(J, 'glass_slide', [cut(mix((spd(ld('Icicle_Sliding on Ice', .6, auto=True), f), 0, .8), (ld('Glass,Pint Glass,Break,Debris', .5, start=.1 * k), .3, .15)), .7) for k, f in enumerate((1.0, 1.15, .9))], .45, -28)
put(J, 'juice_slurp', [cut(mix((spd(ld('hydrophone,submerged', 1.0, start=.8 * k), 1.3 + .2 * k), 0, 1), (ld('Scatter Plops 04', .3, auto=True), .5, .5)), 1.0, .08) for k in range(2)], .5, -27, max=2)
put(J, 'cheer_small', [cut(mix((spd(ld('VO_001_Female_Laugh_03', 1.0, auto=True), f), 0, .9), (ld('Success 2a', .6, auto=True), .1, .5)), 1.0, .1) for f in (1.0, 1.1, .95)], .4, -27, max=2)
for f, e in EV.items():
    json.dump(dict(events=e, trimDb=0), open(os.path.join(ROOT, f, 'sfx.json'), 'w'), indent=1)
    open(os.path.join(ROOT, f, 'CREDITS.md'), 'w').write('# %s sounds\nCut, pitched, layered and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources (this build):\n' % f + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
print('ok', len(USED))
