// Rows for the END of CHARS in arcade/chars.js (numbers are saved in profiles, never reorder). small-games pastes these in; nothing here is imported.
// Group 'SUDS CREW' is a picker group of its own. Files: this folder (phone size, 220-380 KB, 8-12k tris, faces +Z, the lobby's moves.glb gives idle/run/cheer). Portraits: arcade/avatars/<id>.webp (256x320).
// Light: these textures are dark: give them a hemisphere/key a little brighter than the toys (the proof stills used key 3.0, fill 1.1, hemisphere 1.6 against the toys' 2.2 / 0.6 / 0.9).
export const CAST1 = [
  {id: 'mags', n: 'Mags', group: 'SUDS CREW', col: '#c94a4a', file: './chars/new/mags', wide: 0.5},
  {id: 'dez', n: 'Dez', group: 'SUDS CREW', col: '#c0722b', file: './chars/new/dez', wide: 0.5},
  {id: 'wren', n: 'Wren', group: 'SUDS CREW', col: '#e0a030', file: './chars/new/wren', wide: 0.5},
  {id: 'nana-bea', n: 'Nana Bea', group: 'SUDS CREW', col: '#8a7aa0', file: './chars/new/nana-bea', wide: 0.5},
  {id: 'butcher', n: 'Butcher', group: 'SUDS CREW', col: '#9a8a70', file: './chars/new/butcher', wide: 0.5},
  {id: 'coach', n: 'Coach', group: 'SUDS CREW', col: '#d0d0d0', file: './chars/new/coach', wide: 0.5},
  {id: 'suit', n: 'Suit', group: 'SUDS CREW', col: '#556', file: './chars/new/suit', wide: 0.5},
  // Smashed TV people, unchanged (no repaint, no new faces), the nearest to "cool good looking people" we own; the grown-up group
  {id: 'show-host', n: 'Host', group: 'SHOW PEOPLE', col: '#d4af37', file: './chars/new/show-host'},
  {id: 'show-hostess', n: 'Hostess', group: 'SHOW PEOPLE', col: '#b0308a', file: './chars/new/show-hostess'},
  {id: 'show-red', n: 'Contestant Red', group: 'SHOW PEOPLE', col: '#e03030', file: './chars/new/show-red'},
  {id: 'show-blue', n: 'Contestant Blue', group: 'SHOW PEOPLE', col: '#3a6ae0', file: './chars/new/show-blue'},
  // Party runners (files already in the repo, only the rows and portraits are new)
  {id: 'runner-red', n: 'Red Runner', group: 'CUTE', col: '#e84a3a', file: '../party/shared/models/lo/runner-red'},
  {id: 'runner-blue', n: 'Blue Runner', group: 'CUTE', col: '#3a8ae8', file: '../party/shared/models/lo/runner-blue'},
  {id: 'runner-green', n: 'Green Runner', group: 'CUTE', col: '#6ac83a', file: '../party/shared/models/lo/runner-green'},
  {id: 'runner-yellow', n: 'Yellow Runner', group: 'CUTE', col: '#f0c83a', file: '../party/shared/models/lo/runner-yellow'},
];
// Toy cast (RJ 12-29): ONE look. The 13 are these ids, in the order the picker should show them, cute first. Numbers in profiles never move, so this is only a display order:
export const TOY_ORDER = ['usagi', 'neko', 'kitsune', 'tanuki', 'sprout-red', 'teddy', 'bunny', 'foxcat', 'frog', 'runner-red', 'runner-blue', 'runner-green', 'runner-yellow'];
// Picker groups after that: SUDS CREW (mags, butcher, dez, wren, nana-bea, coach, suit), SHOW PEOPLE (grown-ups).
