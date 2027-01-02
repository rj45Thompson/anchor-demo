# The hall's games list became CHOOSE GAME (arcade/choose/): checked by arcade/tests/choose.mjs and choose-play.mjs.
import pathlib, subprocess, sys
sys.exit(subprocess.call(['node', str(pathlib.Path(__file__).with_name('choose.mjs'))]))
