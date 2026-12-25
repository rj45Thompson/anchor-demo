"""Suds: replace the three computer-made cues with RECORDED cuts (new files, nothing existing changes).
 growl_1,2 (boss wind-up): void-titan roar_2 (Zombie Groan Pitched Down 6) and roar_3 (Alien Beast Small 7), slowed, ~1.4 s
 counter_1,2 (counter-hit ping, < 0.25 s): Metal_Ringout_MKH8060_14 transients, high-passed
py -3 audio/scenes/tools/build_sudscues.py <scratch>  -> <scratch>/sc/*.mp3   (scratch/sc must exist)"""
import sys, os
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
import soundfile as sf
def hit(x, w, k=0):
    n = int(w * SR); e = np.convolve(np.abs(x), np.ones(max(1, n // 4)), 'same'); order = np.argsort(-e)[::max(1, n // 2)]; s = max(0, int(order[min(k, len(order) - 1)]) - n // 8); return x[s:s + n]
V = 'D:/_audio_wt2/void-titan/sfx/'
R2 = sf.read(V + 'roar_2.mp3')[0]; R3 = sf.read(V + 'roar_3.mp3')[0]
for k, (src, f, n) in enumerate(((R2, .85, 1.5), (R3, .9, 1.5))):
    x = spd(src, f)[:int(n * SR)]; take('sc', 'growl', k, fade(x, .03, .25), -19)
RO = ld('Metal_Ringout_MKH8060_14')
for k, f in enumerate((1.7, 2.0)):
    p = hp(spd(hit(RO, .4, k), f), 1800)[:int(.22 * SR)]; take('sc', 'counter', k, fade(p, .004, .1), -24)
print('ok', sorted(USED))
