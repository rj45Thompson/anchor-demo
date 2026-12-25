"""Smashed TV: gunner_warn, a 0.3 s audible warning for the gunner glow, from RECORDED sounds only (reversed china-cymbal swell, metal ring-out ping, crossbow latch click).
py -3 audio/scenes/tools/build_gunnerwarn.py <audio folder>  -> <audio>/smashed/gunner_warn-1..3.mp3 + event in sfx.json"""
import sys, os, json
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def hit(x, w, k=0):
    n = int(w * SR); e = np.convolve(np.abs(x), np.ones(max(1, n // 4)), 'same'); order = np.argsort(-e)[::max(1, n // 2)]; s = max(0, int(order[min(k, len(order) - 1)]) - n // 8); return x[s:s + n]
CY = ld('China Bowl Bowed'); RO = ld('Metal_Ringout_MKH8060_14'); NK = ld('crossbow1,composite,string,functions')
for k, f in enumerate((1.0, 1.2, .85)):
    sw = bp(spd(CY[int(.3 * SR):int(1.5 * SR)], f)[:int(.3 * SR)][::-1], 1500, 9000) * np.linspace(.2, 1, int(.3 * SR)) ** 1.5
    ping = hp(spd(hit(RO, .3, k), 1.6 * f), 1200); click = hp(hit(NK, .06, 1 + k), 1500)
    x = mix((sw, 0, 1), (click, .2, .9), (ping[:int(.1 * SR)], .21, .6)); x = x[:int(.3 * SR)]
    take('smashed', 'gunner_warn', k, fade(x, .002, .04), -22)
p = os.path.join(ROOT, 'smashed', 'sfx.json'); j = json.load(open(p)); j['events']['gunner_warn'] = dict(files=['gunner_warn-%d.mp3' % i for i in (1, 2, 3)], gain=.6, pitch=.03, max=2); json.dump(j, open(p, 'w'), indent=1)
print('ok', sorted(USED))
