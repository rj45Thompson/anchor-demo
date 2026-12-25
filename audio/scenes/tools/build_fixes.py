"""Fix-set sounds from the professional bank (Sonniss GDC 2019, D:/_sonniss/raw): town footsteps and NPC greeting (-> void-titan/sfx), Drag Race perfect shift + launch takes (-> audio/dragrace), Number Rush tile sounds need no new file.
py -3 audio/scenes/tools/build_fixes.py <audio folder>"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def cut(x, d, r=.03): return fade(x[:int(d * SR)], .002, r)
VT = os.path.join(ROOT, '..', 'void-titan', 'sfx')
def vt(name, i, x, t):
    os.makedirs(os.path.join(ROOT, '_tmp'), exist_ok=True); sv('_tmp', 'x', x, t)
    import shutil; shutil.move(os.path.join(ROOT, '_tmp', 'x.mp3'), os.path.join(VT, '%s_%d.mp3' % (name, i)))
a = ld('PM_SDNG_Single_Step_Footstep_19', .45, auto=True); b = ld('PM_SDNG_Single_Step_Footstep_46', .45, auto=True)
for k, (x, f) in enumerate(((a, 1.0), (b, 1.0), (a, 1.1), (b, .92))): vt('town_step', k + 1, cut(spd(x, f), .35, .06), -30)
vt('npc_greet', 1, cut(mix((ld('Impact,Sound Design,Hit,Chime,Resonant Hit', .8, auto=True), 0, .8), (ld('Whoosh,Organic,Fabric,Glove', .4, auto=True), 0, .4)), .8, .12), -28)
vt('npc_greet', 2, cut(mix((spd(ld('Piano_MetalMallet_Gliss_VeryHigh_Desc', .7, auto=True), 1.1), 0, .8), (ld('Marimba tone_007' if False else 'marimba_tone_007', .4, auto=True), .05, .6)), .8, .12), -28)
D = 'dragrace'; os.makedirs(os.path.join(ROOT, D), exist_ok=True)
cat = ld('arctic_cat_m_8000_t15_ext_start_fast_reverse_up_rev_off', 6.0, start=0)
for k, st in enumerate((.3, 1.4, 2.6)): take(D, 'launch', k, cut(cat[int(st * SR):int((st + 1.2) * SR)], 1.1, .25), -24)
for k, f in enumerate((1.0, 1.2)): take(D, 'perfect_shift', k, cut(mix((ld('Piano_MalletStrike_Metal_Damped_G_Full', .5, auto=True), 0, .9), (hp(ld('metal_hit_004', .15, auto=True), 1500), 0, .5)), .35, .06), -26)
json.dump(dict(events={'launch': dict(files=['launch-%d.mp3' % i for i in (1, 2, 3)], gain=.5, pitch=.05, max=1), 'perfect_shift': dict(files=['perfect_shift-1.mp3', 'perfect_shift-2.mp3'], gain=.5, pitch=.03, max=1)}, trimDb=0), open(os.path.join(ROOT, D, 'sfx.json'), 'w'), indent=1)
open(os.path.join(ROOT, D, 'CREDITS.md'), 'w').write('# Drag Race: launch takes and perfect shift\nCut from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources:\n' + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
print('ok', len(USED))
