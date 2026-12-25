"""Tidewall sounds for events that had none + the water leak through the wall hole, from the professional bank (Sonniss GDC 2019, D:/_sonniss/raw): py -3 audio/scenes/tools/build_tidewall.py <audio folder> -> <audio>/tidewall/*.ogg and .mp3 (same names)"""
import sys, os, json, subprocess
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def cut(x, d, r=.04): return fade(x[:int(d * SR)], .002, r)
OUT = os.path.join(ROOT, 'tidewall'); os.makedirs(OUT, exist_ok=True)
def put(name, x, t, loop=False):
    sv('tidewall', name, x, t, loop)          # mp3 via the shared helper
    w = os.path.join(OUT, name + '.mp3'); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-c:a', 'libvorbis', '-q:a', '3', os.path.join(OUT, name + '.ogg')], check=True)
put('lifeLost', cut(mix((lp(ld('bodyfall_Concrete_Generic', .6, auto=True), 900), 0, 1), (spd(ld('Alien Beast Deep - Medium 5', 1.2, auto=True), .6), .05, .5)), 1.3, .2), -24)
put('cannonDestroyed', cut(mix((ld('Bluezone_BC0244_explosion_009_01', 1.0, auto=True), 0, 1), (ld('Metal,Crash,Concrete,Sheet Metal', 1.2, auto=True), .05, .6)), 1.4, .15), -23)
put('placementRejected', cut(ld('Analog Synthesized UI - Bend Cancel Disengage', .35, auto=True), .3), -28)
put('commandRejected', cut(spd(ld('Analog Synthesized UI - Button Click Tone 1', .15, auto=True), .7), .15, .03), -29)
put('victory', cut(mix((ld('UI_Level_Up', 1.6, auto=True), 0, 1), (ld('Marimba Gliss Up Down Flourish Slow 04', 1.5, auto=True), .1, .5)), 1.8, .15), -24)
w = hp(ld('hydrophone,submerged', 6.0, start=.5), 200); xf = int(1.0 * SR)
leak = np.concatenate([w[:-xf], w[-xf:] * np.linspace(1, 0, xf) + w[:xf] * np.linspace(0, 1, xf)])[xf:]
put('leakTrickle', leak, -36, loop=True)
put('leakClosed', cut(mix((lp(ld('WoodenFence_Thud_Multi_1', .6, auto=True), 700), 0, 1), (lp(ld('Boom 005', .8, auto=True), 300), 0, .8), (ld('Rocks Falling from the Sky', .5, start=1.0), .05, .4)), 1.0, .15), -24)
put('leakSting', cut(mix((ld('Impact,Sound Design,Hit,Chime,Resonant Hit', 1.0, auto=True), 0, 1), (ld('Success 2a', .8, auto=True), .1, .5)), 1.1, .15), -26)
open(os.path.join(OUT, 'CREDITS.md'), 'w').write('# Tidewall: new event sounds and the wall-hole leak\nCut and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (edited form only). Synthesis: none.\nSources:\n' + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
print('ok', len(USED))
