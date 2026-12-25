"""Suds 'not enough cash' refusal, 2 takes, from the professional bank: py -3 audio/scenes/tools/build_cashno.py <audio folder> (adds cash_no to audio/sudsprops/sfx.json)"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def cut(x, d, r=.04): return fade(x[:int(d * SR)], .002, r)
take('sudsprops', 'cash_no', 0, cut(mix((spd(ld('Analog Synthesized UI - Bend Cancel Disengage', .4, auto=True), .8), 0, 1), (lp(ld('bodyfall_Wood_Rustic', .3, auto=True), 600), .02, .6)), .4), -27)
take('sudsprops', 'cash_no', 1, cut(mix((lp(spd(ld('Analog Synthesized UI - Button Click Tone 1', .2, auto=True), .6), 1800), 0, 1), (lp(ld('bodyfall_Dirt_M4', .3, auto=True), 700), .03, .6)), .3), -27)
p = os.path.join(ROOT, 'sudsprops', 'sfx.json'); j = json.load(open(p)); j['events']['cash_no'] = dict(files=['cash_no-1.mp3', 'cash_no-2.mp3'], gain=.5, pitch=.03, max=2); json.dump(j, open(p, 'w'), indent=1)
open(os.path.join(ROOT, 'sudsprops', 'CREDITS.md'), 'a').write('- cash_no: ' + '; '.join(sorted(USED)) + '\n')
print('ok')
