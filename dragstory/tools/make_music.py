# Night Quarter music, made here: slow neon-noir story loop and a driving race loop.  py -3 dragstory/tools/make_music.py (after make_sfx)
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'audio', 'tools'))
import music_lib as M
D = os.path.join(os.path.dirname(__file__), '..', 'sfx'); M.OUT = D; N = M.NOTES
M.add(D, 'music.story', M.render(66, 8, [N['Am'], N['F'], N['Dm'], N['E']], 0, 0, 0.14, 0.09, 'music-story'), gain=0.22, loop=True, bus='music')
print('music ok')
