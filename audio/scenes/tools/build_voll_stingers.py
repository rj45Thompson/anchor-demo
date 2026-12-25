"""Saltwater Slam (volley): recorded stingers for the three phrase() jingles: win (rising run), lose (sagging line), riser (fast rise).
py -3 audio/scenes/tools/build_voll_stingers.py <audio folder>   -> <audio>/../volley/sfx? NO: writes <folder>/stinger_*-N.mp3 into the folder given and events in <folder>/sfx.json"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
import soundfile as sf
MA = ld('Marimba Gliss Up Down Flourish Slow 04'); XY = ld('Xylophone Gliss Up Down Flourish Slow 01'); BG = ld('Bell Guitar Gliss Up 01')
DB = ld('Double Bass, Bowed, Slide Down'); PM = ld('Piano_MalletStrike_Metal_Damped_G_Full')
on = int(np.argmax(np.abs(PM) > .1 * np.abs(PM).max())); m = PM[max(0, on - 160):][:int(1.0 * SR)]
for k, src in enumerate((MA, XY)): take('.', 'stinger_win', k, fade(src[:int(1.6 * SR)], .004, .5), -22)
for k, f in enumerate((.8, .7)):
    notes = mix(*[(spd(m, r)[:int(.5 * SR)], i * .22, .7) for i, r in enumerate((1.5, 1.19, 1.0, .75))])
    take('.', 'stinger_lose', k, fade(mix((spd(DB[:int(1.4 * SR)], f), 0, .8), (notes, 0, 1))[:int(1.5 * SR)], .004, .4), -22)
for k, (src, f) in enumerate(((BG, 1.0), (MA, 1.9))): take('.', 'stinger_riser', k, fade(spd(src[:int(.7 * SR)], f)[:int(.4 * SR)], .003, .15), -24)
p = os.path.join(ROOT, 'sfx.json'); j = json.load(open(p)); j.setdefault('events', {})
for n, g in (('win', .5), ('lose', .45), ('riser', .35)): j['events']['stinger_' + n] = dict(files=['stinger_%s-%d.mp3' % (n, i) for i in (1, 2)], gain=g, pitch=0, max=1)
json.dump(j, open(p, 'w'), indent=1); print('ok', sorted(USED))
