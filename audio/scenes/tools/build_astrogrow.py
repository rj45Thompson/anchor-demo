"""Astro Miner 'grows' sounds from the professional bank (Sonniss GDC 2019 on D:/_sonniss/raw, not in the repo): py -3 audio/scenes/tools/build_astrogrow.py <audio folder> -> <audio>/astrogrow/"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
A = 'astrogrow'; os.makedirs(os.path.join(ROOT, A), exist_ok=True); EV = {}
def put(name, takes, gain, t, **kw):
    fs = []
    for k, x in enumerate(takes): take(A, name, k, x, t); fs.append('%s-%d.mp3' % (name, k + 1))
    EV[name] = dict(files=fs, gain=gain, pitch=kw.pop('pitch', .03), max=kw.pop('max', 3))
def cut(x, d): return fade(x[:int(d * SR)], .002, .04)
# a giant rock cracking: sharp wood/ice snaps; then it breaks: deep boom with falling rock
put('giant_crack', [cut(mix((hp(ld('wood_breaking_cracking', .9, start=.4 * k), 300), 0, 1), (ld('Ice_Impact_Debris_Heavy', .7, auto=True), .08, .6)), .9) for k in range(3)], .6, -24)
put('giant_break', [cut(echo(mix((lp(ld('Boom 036' if k != 1 else 'Boom 005', 1.5, auto=True), 900), 0, 1), (ld('GROUND IMPACT Large, Falling Rocks', 1.4, start=.3 * k, auto=True), .05, .8), (lp(ld('Explosive Hit 10 Filtered', 1.0, auto=True), 200), 0, .7)), .15, .25, 2), 1.8) for k in range(3)], .8, -22, max=1)
# block pop under the beam: a tiny pluck, five pitch steps (rises as the cut goes on)
pop = ld('Scatter Plops 04', .25, auto=True); alt = ld('Tiny-Transitions-2_281', .25, auto=True)
put('block_pop', [cut(mix((spd(pop, f), 0, 1), (spd(alt, f), 0, .35)), .2) for f in (.9, 1.0, 1.12, 1.26, 1.42)], .45, -29, max=4, pitch=.01)
# a gem pulled in: rising whoosh with a chime
put('gem_pull', [cut(mix((ld(a, .7, auto=True), 0, 1), (ld(b, .6, auto=True), .15, .6)), .7) for a, b in (('Magic_Teleport', 'Marimba Gliss Up Down Flourish Slow 04'), ('Reverse Flutter Riser', 'Bell Guitar Gliss Up 01'), ('Hovers 03', 'Success 2a'), ('PowerUp01', 'Xylophone Gliss Up Down Flourish Slow 01'))], .5, -26)
# alert: a giant is coming: low horn (steam blast + beast) twice
horn = mix((lp(ld('166000 - Steam Blasts', 1.2, auto=True), 1400), 0, 1), (spd(ld('Alien Beast Deep - Medium 5', 1.2, auto=True), .75), 0, .6))
put('alert_horn', [cut(mix((horn, 0, 1), (horn, .75, .85)), 2.2)], .7, -22, max=1)
# arrow switches to the biggest deposit: a short clean blip
put('arrow_switch', [cut(ld('UI_Mechanical_Confirm_04_FX', .3, auto=True), .3), cut(ld('Select_heavy_complex_hi-tech_tone_01', .3, auto=True), .3)], .45, -28, max=2)
json.dump(dict(events=EV, trimDb=0), open(os.path.join(ROOT, A, 'sfx.json'), 'w'), indent=1)
open(os.path.join(ROOT, A, 'CREDITS.md'), 'w').write('# Astro Miner: giants and cutting sounds\nCut, pitched, layered and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources:\n' + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
print('ok', len(USED))
