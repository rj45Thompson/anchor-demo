import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'tools'))
import music_lib as M
D = os.path.join(os.path.dirname(__file__), '..', 'sfx'); M.OUT = D; N = M.NOTES
M.add(D, 'music.menu', M.render(72, 8, [N['C'], N['Am'], N['F'], N['G']], 1, 0, 0.10, 0.0, 'music-menu'), gain=0.2, loop=True, bus='music')
M.add(D, 'music.play', M.render(88, 8, [N['Am'], N['F'], N['C'], N['G']], 1, 0, 0.08, 0.06, 'music-play'), gain=0.17, loop=True, bus='music')
M.add(D, 'music.danger', M.render(116, 8, [N['Am'], N['Dm'], N['Am'], N['E']], 2, 1, 0.07, 0.1, 'music-danger'), gain=0.17, loop=True, bus='music')
print('music ok')
