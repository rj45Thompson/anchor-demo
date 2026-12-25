"""Air Hockey: goal-3.mp3 (RECORDED Sonniss, new file; goal-1/-2 stay). py -3 audio/scenes/tools/build_ahgoal.py <existing scratch folder> -> <scratch>/ah/goal-3.mp3"""
import sys, os
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
os.makedirs(ROOT + '/ah', exist_ok=True)
x = ld('Boom 036', 2.0, 0.0, True)[:int(1.6 * SR)]; x = lp(spd(x, 1.15), 5000); sv('ah', 'goal-3', fade(x, .004, .3), -22)
print('USED', sorted(USED))
