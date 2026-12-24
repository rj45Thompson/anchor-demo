"""Astro Miner shooting sounds from the professional bank (Sonniss #GameAudioGDC 2019 on D:/_sonniss/raw, not in the repo): py -3 audio/scenes/tools/build_astro.py <audio folder> -> <audio>/astroshots/"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
A = 'astroshots'; os.makedirs(os.path.join(ROOT, A), exist_ok=True); EV = {}
def put(name, takes, gain, t, loop=False, **kw):
    fs = []
    for k, x in enumerate(takes): take(A, name, k, x, t, loop); fs.append('%s-%d.mp3' % (name, k + 1))
    e = dict(files=fs, gain=gain, pitch=kw.pop('pitch', .04), max=kw.pop('max', 3)); 
    if loop: e['loop'] = True; e['bus'] = 'amb'
    EV[name] = e
def cut(x, d): return fade(x[:int(d * SR)], .002, .03)
# cannon: retro game edge (bank 8-bit FX) + the low body of a sci-fi shotgun + a sub thump; five variations from different slices and pitches
retro = [ld('Retro Video Game FX (2)', .3, auto=True), ld('Retro Video Game FX (8)', .3, auto=True)]
gun = ld('PM_FSSF_GUN_SHOTGUN_2', .6, auto=True); sub = lp(ld('Explosive Hit 10 Filtered', .4, auto=True), 160)
put('cannon', [cut(mix((spd(retro[k % 2], [1, 1.12, .9, 1.25, .8][k]), 0, .8), (lp(spd(gun, [1.1, 1.0, 1.2, .95, 1.3][k]), 1800), 0, .7), (sub, 0, .5)), .3) for k in range(5)], gain=.55, t=-27, max=3)
# mining beam: start = tech rise, loop = motor + electric buzz (seamless cross-fade), end = reversed fizz drop
rise = ld('Misc_TechRise', .8, auto=True)
put('beam_start', [cut(mix((rise, 0, .9), (lp(ld('Electric,Arc,Buzz,Resonant,Fizzle', .5, start=.2), 4000), .25, .5)), .8)], gain=.5, t=-28, max=1)
mot = ld('motor_long_006', 3.0, start=.5); buz = bp(ld('Electric,Buzz,Resonant,Frayed Buzz', 3.0, auto=True), 200, 3000)
n = min(len(mot), len(buz)); loopx = mix((lp(mot[:n], 1500), 0, 1), (buz[:n], 0, .55)); xf = int(.35 * SR)
loopx = np.concatenate([loopx[:-xf], loopx[-xf:] * np.linspace(1, 0, xf) + loopx[:xf] * np.linspace(0, 1, xf)])[xf:]
put('beam_loop', [loopx], gain=.35, t=-32, loop=True, max=1)
put('beam_end', [cut(mix((spd(rise[::-1], .9), 0, .7), (hp(ld('Electric,Arc,Buzz,Resonant,Fizzle', .3, start=1.2), 2500), 0, .3)), .5)], gain=.45, t=-28, max=1)
# enemy shot: clearly different: an energy-bow whistle/sizzle and a web shot, higher, thinner
put('enemy_shot', [cut(hp(ld('Pinakabow,mythic,midflight', .5, auto=True) if False else ld('Nocked,archery,firing,loose,Pinakabow', .5, auto=True), 400), .45), cut(hp(ld('Nocked,archery,firing,loose,Vaeyanbow', .5, auto=True), 500), .45), cut(hp(spd(ld('The Web Slinger Shoots 4', .5, auto=True), 1.15), 600), .45)], gain=.5, t=-28)
# hit on rock: falling rock / debris impact slices
put('hit_rock', [cut(lp(ld('GROUND IMPACT Large, Falling Rocks', .4, start=.3 * k), 3500), .3) if k < 2 else cut(ld('impact_wood_debris_fall_hit_02', .4, auto=True), .3) for k in range(3)], gain=.5, t=-27)
# hit on shield: bright metal/energy ring
put('hit_shield', [cut(ld("The Captain's Shield Metal Hit 5", .5, auto=True), .45), cut(ld('Impact,Sound Design,Hit,Chime,Resonant Hit', .6, auto=True), .5), cut(ld('Metal_Ringout_MKH8060_14', .5, auto=True), .45)], gain=.5, t=-27)
# explosions
put('boom_small', [cut(lp(ld('Bluezone_BC0244_explosion_009_01', .7, auto=True), 4500), .6), cut(ld('Smash B', .6, auto=True), .55), cut(lp(ld('Boom 005', .6, auto=True), 2500), .55)], gain=.6, t=-24, max=2)
put('boom_large', [cut(ld('Planet_Explosion_High-12', 1.6, auto=True), 1.5), cut(mix((ld('Boom 036', 1.4, auto=True), 0, 1), (ld('Explosive Hit 10 Filtered', 1.0, auto=True), 0, .6)), 1.4)], gain=.7, t=-22, max=1)
json.dump(dict(events=EV, trimDb=0), open(os.path.join(ROOT, A, 'sfx.json'), 'w'), indent=1)
open(os.path.join(ROOT, A, 'CREDITS.md'), 'w').write('# Astro Miner shooting sounds\nCut, pitched, layered and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources:\n' + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
print('ok', len(USED))
