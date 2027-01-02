// The arcade room's rules, no DOM: which cabinets stand where, where the player may walk, which cabinet is in reach.
// Floor units are metres; x runs left to right, z toward the camera. main.js draws it, arcade.test.mjs checks it.

export const CAB_SIZE = {w: 1.7, d: 1.2};
// every game in the site's Games section (RJ 12-14 "put all the games to each cabinet"), Ember Reach and the House of Cars lot with them.
// Left to right: the finished games newest first, then the prototypes (prototype: true) newest first. In the hall the best stand nearest the middle, the prototypes at the far ends of the wings (RJ 12-15): the game's first release, or for the site's own the day
// its page first went in. The order written here does not matter.
// keepEsc: the game may use Escape itself (pause, menus), so only CLOSE leaves it.
// broken: out of order. Its machine stands dimmed at the side, and a phone is told PC only instead of starting it.
export const GAP = 2.6;
const OLD_CAIRN = typeof location !== 'undefined' && /[?&]old=1(&|$)/.test(location.search);
export const CABINETS = [
  // Boss Ripper is one game among the others: its cabinet opens its own page. In the hall it stands in the middle, whatever its date
  {id: 'bossripper', released: '2026-12-09', title: 'BOSS RIPPER', url: '../void-titan/?play', keepEsc: true, color: 0xf0b429, body: 0x3a160a},
  {id: 'starfighter', prototype: true, broken: true, released: '2026-07-02', title: 'STAR FIGHTER', preAlpha: true, url: 'https://rj45thompson.github.io/starfighter/', keepEsc: true, color: 0x3b82f6, body: 0x14224a},
  // the newer space game (the Star Fighter repo's remix/ page)
  {id: 'emberreach', prototype: true, released: '2026-12-14', title: 'BROKE ASTRO MINER', url: 'https://rj45thompson.github.io/starfighter/remix/', keepEsc: true, color: 0xff7a2f, body: 0x3a1608},
  {id: 'tidewall', tabRight: 118, tabWide: [[-1, 118], [0, 110]], prototype: true, released: '2026-11-08', title: 'TIDEWALL', url: '../tidewall/', keepEsc: true, color: 0x14b8c4, body: 0x1d4a68},
  {id: 'breakout', prototype: true, released: '2026-08-26', title: 'RÉSUMÉ SQUADRON', url: '../games/resume-arkanoid.html', keepEsc: true, color: 0x8b5cf6, body: 0x2a1d5e},
  {id: 'bomber', released: '2026-12-15', title: 'BAKUDAN BASH', url: '../bomber/', keepEsc: true, color: 0xff5a7a, body: 0x3a1030},
  {id: 'brawler', prototype: true, released: '2026-12-16', title: 'SUDS & THUNDER', url: '../brawler/', keepEsc: true, color: 0xffc43d, body: 0x3a1418},
  {id: 'volley', tabUp: 150, prototype: true, released: '2026-12-16', title: 'SALTWATER SLAM', url: '../volley/', keepEsc: true, color: 0x1ebecd, body: 0x0c3a4a},
  {id: 'hockey', tabLeft: true, released: '2026-12-31', title: 'CHUNKY PUCK', url: '../hockey/', keepEsc: true, about: 'Little players, huge slap shots and a cup to win.', color: 0x35a7ff, body: 0x151a33},
  {id: 'dday', tabLeft: true, tabUp: 150, prototype: true, released: '2026-12-16', title: 'D-DAY', url: '../dday/', keepEsc: true, about: "You're the B-17 gunner. Keep those bombers alive.", color: 0xd9a441, body: 0x2a2416},
  {id: 'undertow', prototype: true, released: '2026-12-16', title: 'NEON UNDERTOW', url: '../undertow/', keepEsc: true, color: 0x4df3ff, body: 0x0a1038},
  {id: 'swarmbreak', released: '2026-12-16', title: 'SMASHED TV', url: '../swarmbreak/', keepEsc: true, color: 0xff5a1f, body: 0x3a1206},
  {id: 'sumo', prototype: true, released: '2026-12-25', title: 'FRUIT SUMO', url: '../kitgames/sumo3d/', keepEsc: true, zone: 'party', about: 'Flick the other fruit off the ring.', color: 0xe8553a, body: 0x2a0f0a},
  {id: 'airhockey', tabLeft: true, prototype: true, released: '2026-12-22', title: 'AIR HOCKEY', url: '../air-hockey/', keepEsc: true, about: "Grab a paddle. There's room for four.", color: 0x22d3ee, body: 0x0c2a3a},
  {id: 'grabnight', tabRight: 72, prototype: true, released: '2026-12-22', title: 'GRAB NIGHT', url: '../grabnight/', keepEsc: true, about: 'Win your friends the toys they asked for.', color: 0xf472b6, body: 0x2a1030},
  {id: 'rimriot', prototype: true, released: '2026-12-22', title: 'RIM RIOT', url: '../rimriot/', keepEsc: true, about: 'Camera hoops. Four can play side by side.', color: 0xf97316, body: 0x2a1408},
  {id: 'ringroll', prototype: true, released: '2026-12-21', title: 'RING ROLL', url: '../ringroll/', keepEsc: true, about: 'Roll underhand at your camera, skee ball style.', color: 0xa855f7, body: 0x1c1030},
  {id: 'severance', prototype: true, released: '2026-12-19', title: "DON'T MOVE", url: '../severance/', keepEsc: true, about: 'Horror. It hears you breathe, so hold still.', color: 0xb3121a, body: 0x1a0608},
  {id: 'whomp', prototype: true, released: '2026-12-19', title: 'WHOMP HOLLOW', url: '../whomp/', keepEsc: true, about: 'Your hands are the hammer. Video stays on your device.', color: 0xb3441f, body: 0x1c130c},
  {id: 'ogtd', prototype: true, released: '2026-12-17', title: 'OG TOWER DEFENSE', url: '../ogtd/', keepEsc: true, about: 'Mix six elements and hold out for 55 waves.', color: 0xe0a82e, body: 0x2a1c08},
  // a guest game (RJ 12-28): made by someone else and played on the maker's own site. guest: its cabinet opens a short card with a link (main.js), never a frame.
  // by: the maker's name, on the name board, the screen, the prompt and the card. mature: the card says who it is for. pcBest: it has no touch controls
  {id: 'hellfall', prototype: true, guest: true, by: 'Petr Klika', mature: true, pcBest: true, released: '2026-12-28', title: 'HELLFALL', url: 'https://hellfall.online', keepEsc: true, about: 'A violent horror battle royale.', color: 0xe2401b, body: 0x1c0604},
  {id: 'dragrace', prototype: true, released: '2026-12-13', title: 'DRAG RACE', url: '../dragrace/', color: 0xff5a1f, body: 0x3a2030},
  {id: 'jukebox', prototype: true, released: '2026-11-16', title: 'JUKE BOX LEGEND', preAlpha: true, url: '../jukebox/', keepEsc: true, about: 'Play solo or bring a whole band.', color: 0xec4899, body: 0x3b1030},
  // classics (RJ 12-14): each games/<name>/ carries its own licence file. about: said on the prompt before playing.
  // the mod platform's first cabinet: Dwasm on Freedoom with a mod picked at the start (the shareware DOOM beside it stays unmodded)
  {id: 'doommods', released: '2026-12-15', title: 'DOOM MODS', url: '../games/doommods/', keepEsc: true, color: 0xf97316, body: 0x2a1408, about: 'Pick a mod for Freedoom. It gets violent.'},
  {id: 'doom', released: '1993-12-10', title: 'DOOM', url: '../games/doom/', keepEsc: true, color: 0xdc2626, body: 0x2b0d0d, about: 'The 1993 shareware. Loud and violent.'},
  // the Puzzle room's cabinets (RJ 12-21): they stand in arcade/puzzleroom.js, not in the hall
  {id: 'popstack', released: '2026-12-21', title: 'POP STACK', url: '../puzzle/panel/', keepEsc: true, about: 'Chain your swaps and bury a rival in rocks.', color: 0xff6fa5, body: 0x5a2a6a},
  {id: 'gembrawl', released: '2026-12-21', title: 'GEM BRAWL', url: '../puzzle/fight/', keepEsc: true, about: 'Crash your gems and hex the other side.', color: 0x7c5cff, body: 0x2a1a5a},
  // Word Wheel: redone and live (12-21), graded SHIP
  {id: 'wordwheel', tabUp: 90, released: '2026-12-21', title: 'WORD WHEEL', url: '../puzzle/words/', keepEsc: true, about: 'Swipe letters into the crossword before your rivals do.', color: 0xffc93d, body: 0x5a3a10},
  // the Party Room's cabinets (12-23): they stand in arcade/puzzleroom.js (PARTY_ROOM), not in the hall
  {id: 'partygames', tabUp: 234, released: '2026-12-23', title: 'PARTY GAMES', url: '../party/?back=../partyroom/', keepEsc: true, about: 'Quick beach games for up to four.', color: 0xffc93d, body: 0x5a3a10},
  {id: 'wobbletower', prototype: true, released: '2026-12-22', title: 'WOBBLE TOWER', url: '../kitgames/tower3d/index-play.html', keepEsc: true, about: "Stack it high. Don't tip it.", color: 0x38bdf8, body: 0x0c2a3a},
  // two favourite party minigames, one cabinet each (12-23): the Party menu's direct links, 1 player against bots
  {id: 'hurdle', prototype: true, released: '2026-12-23', title: 'HURDLE', url: '../party/?game=hurdle&cpu=1&back=../partyroom/', keepEsc: true, about: 'Race the bots and try not to clip a hurdle.', color: 0xff6b3d, body: 0x2a1408},
  {id: 'coinrain', prototype: true, released: '2026-12-23', title: 'COIN RAIN', url: '../party/?game=coinrain&cpu=1&back=../partyroom/', keepEsc: true, about: 'Catch more coins than the bots.', color: 0xffc93d, body: 0x3a2a08},
  // three floor games that had no cabinet yet (lobby redo phase 2, 12-29): they stand on the beach terrace's south side (places.js BEACH_IDS), not in the hall's rows
  {id: 'beachkeeper', released: '2026-12-27', title: 'BEACH KEEPER', url: '../beachkeeper/', keepEsc: true, about: 'Catch the smashes with your bare hands.', color: 0x1ebecd, body: 0x0c3a4a},
  {id: 'coconuts', released: '2026-12-27', title: 'COCONUTS', url: '../coconuts/', keepEsc: true, about: 'One stroke can cut a whole line of coconuts.', color: 0xf59e0b, body: 0x3a2308},
  {id: 'cairn', prototype: true, released: '2014-03-09', title: 'CAIRN', url: '../games/2048/', keepEsc: true, about: 'Slide matching stones together.', color: 0xedc22e, body: 0x3a3012},
  {id: 'quake', released: '1996-06-22', title: 'QUAKE', url: '../games/quake/', keepEsc: true, color: 0xa16207, body: 0x231a10, about: 'id Software shareware. Dark and violent.'},
  // the corner cabinet is Tide Pals now (sea animals that grow when two meet); the old Cairn (a 2048 fork, MIT, Gabriele Cirulli) opens with ?old=1, its saves untouched
  {id: '2048', corner: true, released: '2014-03-09', title: OLD_CAIRN ? 'Cairn' : 'TIDE PALS', url: OLD_CAIRN ? '../games/2048/' : '../games/tidepals/', keepEsc: true, color: OLD_CAIRN ? 0xedc22e : 0x1fb0cf, body: OLD_CAIRN ? 0x3a3012 : 0x0e3f55, about: OLD_CAIRN ? 'by Gabriele Cirulli' : 'Swipe two matching pals together and watch them grow.'},
  {id: 'tyrian', released: '1995-07-01', title: 'TYRIAN', url: '../games/tyrian/', keepEsc: true, color: 0x38bdf8, body: 0x0b2538, about: '1995 shooting, shareware from Epic MegaGames.'},
  {id: 'jazz', released: '1994-08-01', title: 'JAZZ JACKRABBIT', url: '../games/jazz/', keepEsc: true, color: 0x84cc16, body: 0x23340a, about: 'A very fast rabbit. Epic MegaGames shareware.'},
  {id: 'omf', released: '1994-10-01', title: 'ONE MUST FALL 2097', url: '../games/omf/', keepEsc: true, color: 0xa855f7, body: 0x24103a, about: 'Big robot fights, freeware from Diversions Entertainment.'},
].sort((a, b) => (a.prototype ? 1 : 0) - (b.prototype ? 1 : 0) || (b.released || '').localeCompare(a.released || ''))
  .map((c, i, all) => ({...c, x: +((i - (all.length - 1) / 2) * GAP).toFixed(2), z: -3}));
// the walk area stops in front of the cabinets, so there is nothing to collide with
const END = CABINETS.at(-1).x + 0.8;   // a little past the last cabinet at each end
export const BOUNDS = {minX: -END, maxX: END, minZ: -1.9, maxZ: 3.2};
export const START = {x: 0, z: 1.4};
export const REACH = 1.2;
export const SPEED = 3.6;
export const ARRIVE = 0.08;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const clampToRoom = (x, z) => ({x: clamp(x, BOUNDS.minX, BOUNDS.maxX), z: clamp(z, BOUNDS.minZ, BOUNDS.maxZ)});

// where the player stands to play: just in front of the control deck
export const frontSpot = (cab) => clampToRoom(cab.x, cab.z + CAB_SIZE.d / 2 + 0.75);

export function cabinetInReach(x, z) {
  let best = null, bd = REACH;
  for (const c of CABINETS) {
    const s = frontSpot(c), d = Math.hypot(x - s.x, z - s.z);
    if (d <= bd) { best = c; bd = d; }
  }
  return best;
}

// keys and stick -> a direction no longer than 1. held: a Set of KeyboardEvent.code; stick: {x, y} with y down
export function inputDir(held, stick = {x: 0, y: 0}) {
  const has = (...codes) => codes.some((c) => held.has(c));
  let x = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0) + stick.x;
  let z = (has('KeyS', 'ArrowDown') ? 1 : 0) - (has('KeyW', 'ArrowUp') ? 1 : 0) + stick.y;
  const len = Math.hypot(x, z);
  if (len > 1) { x /= len; z /= len; }
  return {x, z};
}

// one step. Keys or stick win over a click target; the target is dropped on arrival.
export function step(pos, target, dir, dt) {
  const manual = Math.hypot(dir.x, dir.z) > 0.15;
  if (manual) target = null;
  let dx = 0, dz = 0;
  if (manual) { dx = dir.x * SPEED * dt; dz = dir.z * SPEED * dt; }
  else if (target) {
    const tx = target.x - pos.x, tz = target.z - pos.z, d = Math.hypot(tx, tz), go = Math.min(d, SPEED * dt);
    if (d <= ARRIVE) target = null;
    else { dx = tx / d * go; dz = tz / d * go; }
  }
  const next = clampToRoom(pos.x + dx, pos.z + dz);
  const moved = Math.hypot(next.x - pos.x, next.z - pos.z);
  return {pos: next, target, moved, heading: moved > 1e-5 ? Math.atan2(next.x - pos.x, next.z - pos.z) : null};
}
