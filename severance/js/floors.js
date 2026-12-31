// The way down, level by level. Data only: core.js plays it, world.js builds it.
//
// `path` is the walk, one letter per 4 m: F forward, L and R turn that way and step.
// `beats` happen at a distance (metres) along the walk:
//   fight:  things come out; slash them. kind, from (where), after (seconds in), reach (seconds to get to you)
//   still:  DON'T MOVE. it appears at arm's length. move or make a sound and it takes you
//   creep:  one is asleep. get past it slowly and silently; freeze when its head turns
//   scream: SCREAM FOR HELP. sometimes it is the wrong thing that hears you (needs the mic; a fight without it)
//   scare:  nothing to do but be scared

const m = (kind, from, after, reach) => ({ kind, from, after, reach });

// Which body each kind wears, how much it takes to put it down, how tall it stands.
// `look` [deep, pale, how much]: its own two colours, dark to light, so each is known by colour as well as by outline from across a room.
export const KINDS = {
  flayed: { model: 'flayed', hp: 7, height: 1.98, look: [0x2c0604, 0xd4694a, 0.8] },                  // the plain rule: cut it before it reaches you
  bloated: { model: 'bloated', hp: 8, height: 1.84, bursts: true, look: [0x1f2204, 0xa8b04a, 0.8] },  // bursts when it dies: the lens goes red
  hollow: { model: 'hollow', hp: 5, height: 1.74, hunts: 2.3, look: [0x241a10, 0xeadfb4, 0.75] },      // drawn by movement: flail and it comes this much faster
  gaunt: { model: 'gaunt', hp: 6, height: 2.08, ribbed: true, look: [0x04080f, 0x4f8fb4, 0.85] },      // the body feels nothing: take its limbs or its head
  cantor: { model: 'cantor', hp: 6, height: 2.1, hears: 2.4, look: [0x160720, 0xa066b8, 0.8] },       // hunts sound: fast while it hears you, slow in silence
  warden: { model: 'warden', hp: 18, height: 2.5, boss: true, look: [0x2a0202, 0xe8b468, 0.75] },
  // TYPE Z: plated, asleep. nothing cuts the plates; only the back of the neck, one cut, creeping up on it (or in the stumble after its lunge)
  armoured: { model: 'gaunt', hp: 1, height: 2.15, armoured: true, tint: 0.3 },
  // THE BLIND ONE: it cannot see; it listens. keep still while it listens, cut it while it is turned away (about eighteen cuts)
  blind: { model: 'hollow', hp: 18, height: 1.95, blind: true, tint: 0.8, look: [0x3a0c1c, 0xe89aa6, 0.85] },
  // the small ones: one good cut ends them, but they are quick and they do not come alone
  scuttler: { model: 'scuttler', hp: 2, height: 0.95, small: true, look: [0x240602, 0xe0602c, 0.8], froms: ['behind', 'low', 'side-l', 'side-r'] },
  skitter: { model: 'skitter', hp: 2, length: 0.8, small: true, look: [0x04160f, 0x54c092, 0.8], rig: 'any', froms: ['behind', 'vent', 'dark'] },
  crawler: { model: 'crawler', hp: 2, length: 1.0, small: true, look: [0x1c1002, 0xd09a34, 0.8], rig: 'any', froms: ['ceiling'] },
  worm: { model: 'worm', hp: 2, length: 1.1, small: true, look: [0x300a14, 0xe88a9c, 0.8], rig: 'any', froms: ['vent', 'behind'] },
  // the easy ones, by the dozen. one swipe takes every one it crosses, and it takes several reaching you to cost a heart
  spider: { model: 'spider', hp: 1, length: 0.66, small: true, swarm: true, rig: 'spider', froms: ['floor', 'floor', 'wall', 'wall', 'ceiling'] },      // the last one. a bite does not end it, and it makes you hold still
};

export const FLOORS = [
  {
    number: 1, name: 'THE WARD', path: 'FFFFFRFFFFLFFFFFFF', zones: [[10, 'ward'], [99, 'flesh']],
    // rooms: cells of the walk that open out to a side (or both), and what happened there (zones.js STORIES)
    rooms: [{ cells: [3, 4], side: 'both', story: 'table' }, { cells: [7, 8], side: 'right', story: 'shrine' }, { cells: [12, 13], side: 'both', story: 'nest' }],
    beats: [
      { at: 2, spiders: 8 },
      { at: 5.5, fight: [m('scuttler', 'behind', 0.2, 4.2), m('skitter', 'vent', 0.9, 4.0), m('scuttler', 'side-r', 1.6, 4.2)] },
      { at: 9, scare: 'breath' },
      { at: 12, fight: [m('flayed', 'dark', 1.2, 6.0)] },
      { at: 16, spiders: 10 },
      { at: 19, still: { kind: 'flayed', hold: 4.2 } },
      { at: 23, scare: 'door' },
      { at: 26, dark: { n: 3 } },
      { at: 31, fight: [m('flayed', 'door-l', 0.3, 4.8)], freeze: { after: 1.7, hold: 3.4 } },
      { at: 38, scare: 'repeat' },
      { at: 43, creep: { kind: 'flayed', length: 7 } },
      { at: 52, still: { kind: 'hollow', hold: 4.6 } },
      { at: 56, scare: 'blackout' },
      { at: 60, fight: [m('flayed', 'side-r', 0.2, 3.6), m('hollow', 'dark', 2.8, 4.8)] },
    ],
  },
  {
    number: 2, name: 'THE CELLAR', path: 'FFFRFFFFLFFFLFFFFRFFFF', zones: [[11, 'brick'], [99, 'rust']],
    rooms: [{ cells: [5, 6], side: 'both', story: 'barricade' }, { cells: [14, 15], side: 'both', story: 'table' }],
    beats: [
      { at: 5, scare: 'whisper' },
      { at: 10, fight: [m('hollow', 'ceiling', 0.3, 3.2), m('bloated', 'dark', 2.6, 4.6)] },
      { at: 15, spiders: 14 },
      { at: 19, scream: { kind: 'gaunt' } },
      { at: 27, fight: [m('bloated', 'door-r', 0.2, 3.6), m('cantor', 'dark', 2.2, 4.8)] },
      { at: 32, dark: { n: 4 }, freeze: { after: 6.5, hold: 3 } },
      { at: 36, scare: 'fakeout' },
      { at: 42, still: { kind: 'gaunt', hold: 5.2 } },
      { at: 50, scare: 'figure' },
      { at: 56, creep: { kind: 'bloated', length: 9 } },
      { at: 69, scare: 'repeat' },
      { at: 70.5, fight: [m('blind', 'door-r', 0.2, 30)] },
      { at: 72, spiders: 16, freeze: { after: 4.6, hold: 3 } },
      { at: 75, fight: [m('flayed', 'side-l', 0.2, 3.2), m('hollow', 'door-r', 1.8, 3.0), m('bloated', 'dark', 3.6, 3.8)] },
    ],
  },
  {
    number: 3, name: 'THE PIT', path: 'FFFFRFFFFLFFFFLFFFFRFFFFFFFFF', zones: [[10, 'hive'], [22, 'bone'], [99, 'throne']],
    rooms: [{ cells: [6, 7], side: 'both', story: 'nest' }, { cells: [16, 17], side: 'right', story: 'shrine' }],
    beats: [
      { at: 5, scare: 'eyes' },
      { at: 11, fight: [m('gaunt', 'door-l', 0.2, 3.0), m('hollow', 'door-r', 1.4, 2.8)] },
      { at: 17, spiders: 16 },
      { at: 21, still: { kind: 'hollow', hold: 6 } },
      { at: 29, fight: [m('hollow', 'ceiling', 0.1, 2.6), m('flayed', 'low', 1.4, 2.8), m('cantor', 'dark', 3.0, 4.2)] },
      { at: 41, scream: { kind: 'flayed' } },
      { at: 49, dark: { n: 5 } },
      { at: 55, creep: { kind: 'gaunt', length: 10 } },
      { at: 69, scare: 'blackout' },
      { at: 76, still: { kind: 'bloated', hold: 6.5 } },
      { at: 88, fight: [m('flayed', 'side-l', 0.1, 2.8), m('gaunt', 'side-r', 1.5, 2.8), m('hollow', 'ceiling', 3.0, 2.4), m('bloated', 'dark', 4.4, 3.2)] },
      { at: 93, spiders: 18 },
      { at: 99, fight: [{ ...m('warden', 'dark', 1.8, 16), u0: 0.68 }], freeze: { after: 4.5, hold: 3.4, again: 1 } },
    ],
  },
];
