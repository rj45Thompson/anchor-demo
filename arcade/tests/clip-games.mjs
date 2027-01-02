// how clip-film.mjs gets each game into real play. Anything not here: press the start buttons, then the arrow keys and Space.
//   url: another address (from the site's root, e.g. a bot demo)   hand: keys run swipe tap aim drive watch   load/warm: ms before / hand moves before filming
export const FILM = {
  gembrawl: {url: 'puzzle/fight/?demo', hand: 'watch', load: 12000, rounds: 0}, popstack: {hand: 'keys'}, wordwheel: {hand: 'swipe'},
  swarmbreak: {url: 'swarmbreak/?room=2', hand: 'aim'}, brawler: {hand: 'run', warm: 30}, '2048': {hand: 'swipe', warm: 10, gap: 200}, cairn: {hand: 'keys', warm: 40, gap: 200, rounds: 0},
  claw: {hand: 'tap'}, whack: {hand: 'tap', warm: 8}, skee: {hand: 'swipe', warm: 3, gap: 120}, hoops: {hand: 'swipe', warm: 3, gap: 120},
  coconuts: {hand: 'swipe', warm: 6, rounds: 0, at: [[320, 425]]}, beachkeeper: {hand: 'swipe', warm: 6, rounds: 0, at: [[320, 425]]}, whomp: {hand: 'tap', warm: 10}, rimriot: {hand: 'swipe', warm: 4}, ringroll: {hand: 'swipe', warm: 4}, grabnight: {hand: 'tap'},
  dragrace: {hand: 'drive', warm: 14, gap: 200}, airhockey: {hand: 'watch', rounds: 0, click: ['button:has-text("WATCH BOTS")'], warm: 30}, hockey: {hand: 'run', click: ['button:has-text("PICK PLAYERS")', 'button:has-text("PLAY")', 'button:has-text("DROP THE PUCK")', 'button:has-text("START")'], warm: 30}, partygames: {url: 'party/?game=swim&cpu=1', hand: 'keys', warm: 26}, volley: {hand: 'run'}, bomber: {hand: 'keys'}, tidewall: {hand: 'tap', keys: ['Space'], warm: 40}, ogtd: {hand: 'tap'},
  undertow: {hand: 'aim'}, dday: {hand: 'aim', load: 9000, rounds: 8}, bossripper: {hand: 'aim', load: 9000}, severance: {hand: 'swipe', rounds: 0, noEnter: true, at: [[735, 415]], again: 4, warm: 40},
  doom: {load: 12000, hand: 'keys', keys: ['Escape', 'Enter', 'Enter', 'Enter']}, doommods: {load: 14000, hand: 'keys', keys: ['Escape', 'Enter', 'Enter', 'Enter']}, quake: {load: 16000, rounds: 1, noEnter: true, keys: ['Enter', 'Enter', 'Enter'], warm: 30},
  tyrian: {load: 10000, rounds: 1, keys: ['Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter'], warm: 12, hand: 'keys'}, omf: {load: 10000, rounds: 1, keys: ['Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter', 'Enter'], warm: 30},
  jukebox: {hand: 'watch', load: 8000, rounds: 2, at: [[620, 503]], warm: 44}, guitar: {rounds: 0, click: ['#demo'], scroll: 540, hand: 'watch', warm: 36},
  starfighter: {at: [[770, 54]], warm: 30},
  headhunt: {rounds: 0, noEnter: true, hand: 'lesson', view: [640, 360], warm: 2, gap: 380},
  gatefly: {rounds: 0, noEnter: true, hand: 'lesson', view: [640, 360], warm: 2, gap: 380},
  vecscope: {rounds: 0, noEnter: true, hand: 'lesson', view: [640, 360], warm: 2, gap: 380},
  priorgpt: {rounds: 0, noEnter: true, hand: 'lesson', view: [640, 360], warm: 2, gap: 380},
  engine: {rounds: 0, noEnter: true, hand: 'lesson', view: [640, 360], warm: 2, gap: 380},
  arena: {rounds: 0, noEnter: true, hand: 'lesson', view: [640, 360], warm: 2, gap: 380},
  fly: {rounds: 0, noEnter: true, hand: 'lesson', view: [640, 360], warm: 2, gap: 380},
  snipershot: {rounds: 0, noEnter: true, hand: 'lesson', view: [640, 360], warm: 2, gap: 380},
};
