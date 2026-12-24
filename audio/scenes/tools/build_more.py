"""Suds game-over/boss-down/parry/round-end, the shared UI cues (click, back, confirm, pause, resume) and Party juice-bar copies named for void-titan/sfx, all from the professional bank (Sonniss GDC 2019, D:/_sonniss/raw): py -3 audio/scenes/tools/build_more.py <audio folder>"""
import sys, os, json, shutil
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def cut(x, d, r=.04): return fade(x[:int(d * SR)], .002, r)
def put(folder, name, takes, t, ev):
    os.makedirs(os.path.join(ROOT, folder), exist_ok=True); fs = []
    for k, x in enumerate(takes): take(folder, name, k, x, t); fs.append('%s-%d.mp3' % (name, k + 1))
    ev[name] = dict(files=fs, gain=ev.pop('_g', .5), pitch=.03, max=2)
# ---- Suds additions (appended to audio/sudsprops/sfx.json)
sp = os.path.join(ROOT, 'sudsprops', 'sfx.json'); j = json.load(open(sp)); ev = j['events']
def sput(name, takes, g, t): ev['_g'] = g; put('sudsprops', name, takes, t, ev)
sput('game_over', [cut(mix((ld(a, 1.8, auto=True), 0, 1), (lp(ld('Boom 005', 1.2, auto=True), 500), .1, .6)), 1.8, .2) for a in ('GameOver01', 'Retro Video Game FX (2)', 'Dark_Spell_Life_Tap_03')], .8, -23)
sput('boss_down', [cut(echo(mix((spd(ld('Planet_Explosion_High-12', 1.6, auto=True), f), 0, 1), (lp(ld('Boom 036', 1.4, auto=True), 600), 0, .8), (spd(ld('Alien Beast Deep - Medium 5', 1.4, auto=True), .7), .2, .6)), .15, .25, 2), 2.2, .2) for f in (1.0, .85)] + [cut(mix((ld('Bluezone_BC0244_explosion_009_01', 1.4, auto=True), 0, 1), (lp(ld('Explosive Hit 10 Filtered', 1.0, auto=True), 200), 0, .8), (spd(ld('Zombie Groan Pitched Down (6)', 1.4, auto=True), .8), .1, .5)), 2.0, .2)], .85, -22)
sput('parry', [cut(mix((ld(a, .45, auto=True), 0, 1), (hp(ld('Electric,Arc,Buzz,Resonant,Fizzle', .25, start=.5 * k), 3000), 0, .35)), .45) for k, a in enumerate(("The Captain's Shield Metal Hit 5", 'Metal_Ringout_MKH8060_14', 'Bluezone_BC0250_impact_metal_01'))], .65, -24)
sput('round_end', [cut(mix((ld(a, 1.2, auto=True), 0, 1), (lp(ld('WoodenFence_Thud_Multi_1', .5, auto=True), 900), 0, .5)), 1.2, .15) for a in ('Impact,Sound Design,Hit,Chime,Resonant Hit', 'UI_Level_Up', 'Success 2a')], .6, -25)
ev.pop('_g', None); json.dump(j, open(sp, 'w'), indent=1)
# ---- shared UI cues for core/sound: events ui.click, ui.back, ui.confirm, ui.pause, ui.resume
U = {}; os.makedirs(os.path.join(ROOT, 'ui'), exist_ok=True)
def uput(name, takes, g, t):
    U['_g'] = g; fs = []
    for k, x in enumerate(takes): take('ui', name.replace('.', '_'), k, x, t); fs.append('%s-%d.mp3' % (name.replace('.', '_'), k + 1))
    U[name] = dict(files=fs, gain=U.pop('_g'), pitch=.02, max=2)
uput('ui.click', [cut(ld(a, .12, auto=True), .1, .02) for a in ('Analog Synthesized UI - Button Click Tone 1', 'UI_Mechanical_Confirm_04_FX', 'Select_heavy_complex_hi-tech_tone_01')], .4, -30)
uput('ui.back', [cut(ld('Analog Synthesized UI - Bend Cancel Disengage', .3, auto=True), .25, .04), cut(spd(ld('Analog Synthesized UI - Button Click Tone 1', .15, auto=True), .8), .15, .03)], .4, -30)
uput('ui.confirm', [cut(mix((ld('Menu Confirm', .4, auto=True), 0, 1), (ld('Analog Synthesized UI - Lock On Engage', .3, auto=True), 0, .4)), .4), cut(ld('Success 2a', .4, auto=True), .35)], .45, -28)
uput('ui.pause', [cut(ld('Hovers 03', .5, auto=True), .35, .1)], .4, -30)
uput('ui.resume', [cut(spd(ld('Hovers 03', .5, auto=True), 1.25), .3, .08)], .4, -30)
json.dump(dict(events=U, trimDb=0), open(os.path.join(ROOT, 'ui', 'sfx.json'), 'w'), indent=1)
open(os.path.join(ROOT, 'ui', 'CREDITS.md'), 'w').write('# Shared UI cues\nCut and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only, royalty-free licence text ships with that bundle). Synthesis: none.\nSources:\n' + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
# ---- Party juice-bar copies for void-titan/sfx (bar_slide/bar_slurp/bar_cheer), mp3 named <key>_<n>.mp3
vt = os.path.join(ROOT, '..', 'void-titan', 'sfx')
for src, dst, n in (('glass_slide', 'bar_slide', 3), ('juice_slurp', 'bar_slurp', 2), ('cheer_small', 'bar_cheer', 3)):
    for k in range(1, n + 1): shutil.copy(os.path.join(ROOT, 'juice', '%s-%d.mp3' % (src, k)), os.path.join(vt, '%s_%d.mp3' % (dst, k)))
print('ok', len(USED))
