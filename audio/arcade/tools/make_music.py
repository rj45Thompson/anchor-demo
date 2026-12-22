import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'tools'))
import music_lib as M
D = os.path.join(os.path.dirname(__file__), '..', 'sfx'); M.OUT = D; N = M.NOTES
M.add(D, 'music.menu', M.render(104, 8, [N['C'], N['G'], N['Am'], N['F']], 1, 0, 0.09, 0.0, 'music-menu'), gain=0.2, loop=True, bus='music')
M.add(D, 'music.play', M.render(126, 8, [N['C'], N['Am'], N['F'], N['G']], 2, 2, 0.06, 0.1, 'music-play'), gain=0.18, loop=True, bus='music')
print('music ok')
