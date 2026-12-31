// Six made-up teams. line = how the computer picks its four bodies (0 thin, 1 middle, 2 heavy).
export const TEAMS = [
  { id: 'puf', name: 'PUFFIN PIRATES', short: 'PUF', main: 0x2b46b8, trim: 0xff8a2c, pants: 0x1a2150, glove: 0xff8a2c, line: [0, 1, 1, 0] },
  { id: 'moo', name: 'MIGHTY MOOSE', short: 'MOO', main: 0xcc3527, trim: 0xffc848, pants: 0x4c1f1c, glove: 0xffc848, line: [2, 1, 1, 2] },
  { id: 'pic', name: 'POLAR PICKLES', short: 'PIC', main: 0x3a9440, trim: 0xf4e46a, pants: 0x1c5034, glove: 0xf4e46a, line: [1, 1, 0, 1] },
  { id: 'wal', name: 'WALRUS WORKS', short: 'WAL', main: 0x7b48bd, trim: 0xf6ecd2, pants: 0x38215e, glove: 0xf6ecd2, line: [2, 2, 1, 2] },
  { id: 'fla', name: 'FLAMINGO FORCE', short: 'FLA', main: 0xea4f91, trim: 0x2c2338, pants: 0x661f4c, glove: 0x2c2338, line: [0, 0, 1, 0] },
  { id: 'yet', name: 'YETI YODELERS', short: 'YET', main: 0x1797b4, trim: 0xffffff, pants: 0x124c60, glove: 0xffffff, line: [1, 2, 0, 1] },
];
export const BODY = [{ name: 'BEANPOLE', does: 'FAST, WINS FACE-OFFS' }, { name: 'ALL-ROUND', does: 'GOOD AT EVERYTHING' }, { name: 'BIG UNIT', does: 'HARD SHOT, HARD TO MOVE' }];
export const css = (c) => '#' + c.toString(16).padStart(6, '0');
