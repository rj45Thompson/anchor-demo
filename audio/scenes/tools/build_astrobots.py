"""Astro Miner little miner bots + harvester, from the professional bank (Sonniss GDC 2019, D:/_sonniss/raw): py -3 audio/scenes/tools/build_astrobots.py <audio folder> -> <audio>/astrobots/"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
A = 'astrobots'; os.makedirs(os.path.join(ROOT, A), exist_ok=True); EV = {}
def put(name, takes, gain, t, loop=False, **kw):
    fs = []
    for k, x in enumerate(takes): take(A, name, k, x, t, loop); fs.append('%s-%d.mp3' % (name, k + 1))
    e = dict(files=fs, gain=gain, pitch=kw.pop('pitch', .05), max=kw.pop('max', 3))
    if loop: e['loop'] = True; e['bus'] = 'amb'
    EV[name] = e
def cut(x, d, r=.03): return fade(x[:int(d * SR)], .002, r)
pl = ld('Scatter Plops 04', .3, auto=True); tn = ld('Tiny-Transitions-2_281', .35, auto=True); tw = ld('Whoosh,Sound Design,Cartoon,Thin,Very High', .4, auto=True)
put('hop_out', [cut(mix((spd(pl, f), 0, 1), (spd(tw, f), .02, .45)), .35) for f in (1.0, 1.2, 1.45)], .4, -29, max=4)
bul = ld('key_hit_single_bulbul_011', .3, auto=True); mar = ld('marimba_tone_007', .3, auto=True)
put('chirp', [cut(mix((spd(bul, f), 0, 1), (spd(mar, f * .9), .03, .4)), .16, .05) for f in (1.0, 1.15, 1.3, 1.5, 1.75)], .3, -32, max=3, pitch=.08)    # five pitches, short, quiet: eight bots do not pile up
mal = ld('Piano_MalletStrike_Metal_Damped_G_Full', .3, auto=True); dg = ld('digi_hit_008', .2, auto=True)
put('pick_hit', [cut(mix((spd(mal, f), 0, 1), (spd(dg, f), 0, .35)), .18, .05) for f in (1.6, 1.85, 2.1, 2.4)], .3, -31, max=4, pitch=.06)
put('got_gem', [cut(mix((ld(a, .6, auto=True), 0, 1), (ld(b, .5, auto=True), .05, .5)), .55) for a, b in (('Coin02', 'Menu Confirm'), ('Success 2a', 'Coin02'), ('Magic_Teleport', 'marimba_tone_007'))], .4, -27, max=3)
put('hand_over', [cut(mix((ld('UI_Mechanical_Confirm_04_FX', .4, auto=True), 0, 1), (ld('Coin02', .4, auto=True), .12, .8), (spd(ld('Coin02', .4, auto=True), 1.2), .24, .6)), .7), cut(mix((ld('Menu Confirm', .5, auto=True), 0, 1), (ld('Coin02', .4, auto=True), .15, .8)), .7)], .45, -26, max=2)
put('boing', [cut(mix((ld('Whoosh,Sound Design,Cartoon,Whir', .5, auto=True), 0, .9), (ld('toon_hit_022', .3, auto=True), 0, .7)), .45), cut(mix((ld('Marimba Gliss Down Fast 01', .5, auto=True), 0, 1), (spd(ld('toon_hit_022', .3, auto=True), 1.3), .05, .6)), .45)], .4, -28, max=3)
put('harvester_down', [cut(mix((lp(ld('Bluezone_BC0251_heavy_metal_impact_steel_barrel_01', 1.0, auto=True), 2500), 0, 1), (lp(ld('rotator_motor_012', 1.0, start=0), 800), .1, .5)), 1.0, .08)], .6, -24, max=1)
mt = lp(ld('rotator_motor_012', 3.0, start=.4), 700); xf = int(.4 * SR)
lpx = np.concatenate([mt[:-xf], mt[-xf:] * np.linspace(1, 0, xf) + mt[:xf] * np.linspace(0, 1, xf)])[xf:]
put('harvester_loop', [lpx], .25, -36, loop=True, max=1)
bp_ = ld('Whoosh Electronic Short Beep', .3, auto=True); lk = ld('Analog Synthesized UI - Lock On Engage', .3, auto=True)
put('harvester_alarm', [cut(mix(*[((spd(bp_, 1.0 if i % 2 == 0 else 1.3), i * .24, 1) if i < 4 else (spd(lk, 1.1), i * .24, .8)) for i in range(6)]), 1.6)], .55, -24, max=1)
json.dump(dict(events=EV, trimDb=0), open(os.path.join(ROOT, A, 'sfx.json'), 'w'), indent=1)
open(os.path.join(ROOT, A, 'CREDITS.md'), 'w').write('# Astro Miner: miner bots and harvester\nCut, pitched, layered and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources:\n' + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
print('ok', len(USED))
