// The lobby greeter's brain: pre-written questions and picks, no DOM, no network, no AI. node arcade/tests/greeter.test.mjs checks it.
// Every line a visitor reads is written here by a person. The greeter says plainly that it is automated.
import {PUZZLE_IDS, CAMERA_IDS, CAMERA_ALSO_HALL, PARTY_IDS} from './puzzleroom.js';

export const NAME = 'LOBBY MASTER';
export const HELLO = "Hello, welcome to the arcade! I'm the Lobby Master, an automated helper. Tell me anything you don't like about any game, and we'll try to upgrade it automatically.";
export const FIRST_LINE = 'Welcome! Need help? Tap the robot, any time.';   // the first visit's one line (greeter.js)
export const AUTOMATED = "I'm a set of pre-written answers, not a person. This is not a live chat.";
export const COMMENT_NOTE = "Comments are read by an automated system and the developer. Nobody answers here, so there is no reply. Please don't send personal details.";
export const THANKS = "Thanks! Small fixes we try right away. Bigger ideas need the creator's OK first.";

// the questions, asked one at a time. Each answer is a few taps, never typing.
export const QUESTIONS = [
  {key: 'who', ask: 'Who is playing?', options: [{v: 'solo', label: 'JUST ME'}, {v: 'friends', label: 'ME AND FRIENDS'}]},
  {key: 'mood', ask: 'What are you in the mood for?', options: [{v: 'scary', label: 'SCARY'}, {v: 'funny', label: 'FUNNY'}, {v: 'puzzle', label: 'PUZZLE'}, {v: 'any', label: 'SURPRISE ME'}]},
  {key: 'device', ask: 'What are you playing on?', options: [{v: 'phone', label: 'PHONE'}, {v: 'pc', label: 'PC'}]},
];

// the games a visitor can be sent to. mood: what it feels like. solo / friends: plays well that way. phone: false = keyboard or mouse only.
// line: one sentence, in plain words, on why it fits. A game missing from here is never offered.
export const GAMES = {
  popstack:   {mood: ['puzzle'], solo: 1, friends: 1, phone: 1, line: 'Swap blocks, chain them, and drop rocks on your rivals.'},
  gembrawl:   {mood: ['puzzle'], solo: 1, friends: 1, phone: 1, line: 'Drop gems, crash them, and cast spells on the other player.'},
  wordwheel:  {mood: ['puzzle'], solo: 1, friends: 1, phone: 1, line: 'Swipe letters to fill the crossword before your rivals do.'},
  '2048':     {mood: ['puzzle'], solo: 1, friends: 0, phone: 1, line: 'Swipe the tide pool: two sea friends of a kind meet and grow into a bigger one, all the way to the whale.'},
  tidewall:   {mood: ['puzzle'], solo: 1, friends: 1, phone: 1, line: 'Build a castle wall, then man the cannons.'},
  ogtd:       {mood: ['puzzle', 'any'], solo: 1, friends: 1, phone: 1, line: 'Combine six elements to hold the castle for 55 waves. Co-op for up to four.'},
  severance:  {mood: ['scary'], solo: 1, friends: 0, phone: 1, line: "Something is listening for you. Hold still. Plays alone."},
  hellfall:   {mood: ['scary'], solo: 1, friends: 0, phone: 0, line: "A horror battle royale by Petr Klika, on Petr's own site. Violent."},
  doom:       {mood: ['scary'], solo: 1, friends: 0, phone: 0, line: 'The 1993 shooter, on keyboard. Violent.'},
  quake:      {mood: ['scary'], solo: 1, friends: 0, phone: 0, line: 'The 1996 shooter in its own stone room. Violent.'},
  ringroll:   {mood: ['funny'], solo: 1, friends: 1, phone: 1, line: 'Skee-ball with your own hands in front of the camera. Up to four players.'},
  whomp:      {mood: ['funny'], solo: 1, friends: 1, phone: 1, line: 'Whomp moles with your hands. Up to four players side by side.'},
  grabnight:  {mood: ['funny'], solo: 1, friends: 1, phone: 1, line: 'Grab the toy your friend wants, carry it slowly, fill your shelf. Just for fun.'},
  rimriot:    {mood: ['funny'], solo: 1, friends: 1, phone: 1, line: 'Shoot hoops with your hands in front of the camera. Up to four players.'},
  airhockey:  {mood: ['funny', 'any'], solo: 1, friends: 1, phone: 1, line: 'Air hockey for up to four. Bots fill the empty seats.'},
  sumo:       {mood: ['funny', 'any'], solo: 1, phone: 1, line: 'Pull back, let go and bump the other fruit off the ring.'},
  bomber:     {mood: ['funny', 'any'], solo: 1, friends: 1, phone: 1, line: 'Drop bombs and trap your friends.'},
  swarmbreak: {mood: ['funny', 'any'], solo: 1, friends: 1, phone: 1, line: 'Survive a wild game show. Bots fill your seats.'},
  brawler:    {mood: ['funny', 'any'], solo: 1, friends: 1, phone: 1, line: 'Punch your way across town, alone or together.'},
  hockey:     {mood: ['funny'], solo: 1, friends: 1, phone: 1, line: 'Chunky ice hockey: pass, check and shoot for the cup.'},
  beachkeeper: {mood: ['funny', 'any'], solo: 1, friends: 1, phone: 1, line: 'Catch the smashes with your bare hands, alone or in a shoot-out for two.'},
  coconuts:   {mood: ['funny', 'any'], solo: 1, friends: 1, phone: 1, line: 'Cut a whole line of coconuts with one stroke. Two can take turns.'},
  minebot:    {mood: ['any'], solo: 1, friends: 0, phone: 1, line: 'Teach a robot to mine an asteroid and build a base that holds six waves of pirates.'},
  volley:     {mood: ['funny'], solo: 1, friends: 1, phone: 1, line: 'Beach volleyball with a friend or the computer.'},
  jukebox:    {mood: ['funny', 'any'], solo: 1, friends: 1, phone: 1, line: 'A rhythm game, solo or a whole band on your phones.'},
  claw:       {mood: ['funny'], solo: 1, friends: 0, phone: 1, line: 'The free claw machine on the floor. Grab a prize.'},
  whack:      {mood: ['funny'], solo: 1, friends: 0, phone: 1, line: 'Bonk the moles in 40 seconds, right here on the floor.'},
  hoops:      {mood: ['any'], solo: 1, friends: 0, phone: 1, line: 'Sink as many hoops as you can in 45 seconds.'},
  skee:       {mood: ['any'], solo: 1, friends: 0, phone: 1, line: 'Nine balls, roll for 100.'},
  bossripper: {mood: ['any'], solo: 1, friends: 1, phone: 1, line: 'Fight giant bosses alone or with up to five friends.'},
  dragrace:   {mood: ['any'], solo: 1, friends: 0, phone: 1, line: 'A quarter mile: launch, shift, win cash.'},
  undertow:   {mood: ['any'], solo: 1, friends: 0, phone: 1, line: 'A twin-stick shooter with gravity wells.'},
  omf:        {mood: ['any'], solo: 1, friends: 1, phone: 0, line: 'The 1994 robot fighter. Two players on one keyboard.'},
  jazz:       {mood: ['any'], solo: 1, friends: 0, phone: 0, line: 'The 1994 rabbit platformer, keyboard only.'},
  tyrian:     {mood: ['any'], solo: 1, friends: 0, phone: 0, line: 'The 1995 vertical shooter, keyboard only.'},
};

// where a game stands: in the hall, or behind one of its doors. A pick behind a door sends the visitor to the door.
import {GAME_AREA, AREAS} from './floor.js';
// the rooms are on ONE floor now (arcade/floor.js says where each game stands): a game in a built area (the hall, the beach terrace) is walked to, only the rest is still behind its room's door
const BUILT = ['hall', 'beach', 'camera', 'puzzle', 'alley', 'garage', 'lab', 'stage', 'retro'];
export const AREA_NOTE = (id) => GAME_AREA[id] && GAME_AREA[id] !== 'hall' ? ' (It is on the ' + AREAS[GAME_AREA[id]].name + '.)' : '';
export const roomOf = (id) => BUILT.includes(GAME_AREA[id]) ? 'hall' : PUZZLE_IDS.includes(id) ? 'puzzleroom' : PARTY_IDS.includes(id) ? 'partyroom' : CAMERA_IDS.includes(id) && !CAMERA_ALSO_HALL.includes(id) ? 'cameraroom' : id === 'quake' ? 'quakeroom' : 'hall';
export const ROOM_NAME = {puzzleroom: 'the Puzzle Room', cameraroom: 'the Camera Room', partyroom: 'the Party Room', quakeroom: 'the Quake Room'};

/* answers {who, mood, device} -> up to 3 picks [{id, line, room, note}], best first. Always at least one: when nothing fits, the rules relax in a
   fixed order (first the crowd, then the mood) and `note` says which ('crowd' | 'mood'), so the screen can be honest. At most one pick from
   each room behind a door, so three picks are three kinds of thing. Same answers, same picks: no randomness. */
export function pick(a, count = 3, avail = () => true) {
  const want = a.mood || 'any', crowd = a.who === 'friends' ? 'friends' : 'solo', phone = a.device === 'phone';
  const rank = (id, relax) => {
    const g = GAMES[id];
    if (phone && !g.phone) return -1;
    if (!g[crowd] && relax < 1) return -1;
    const hit = want === 'any' ? (g.mood.includes('any') ? 3 : 1) : g.mood.includes(want) ? 3 : 0;
    if (relax < 2 && want !== 'any' && !hit) return -1;
    return hit * 10 + (g[crowd] ? 5 : 0) + (crowd === 'friends' && g.friends ? 1 : 0);
  };
  const ids = Object.keys(GAMES).filter(avail);
  for (const relax of [0, 1, 2]) {
    const sorted = ids.map((id, i) => ({id, r: rank(id, relax), i})).filter((x) => x.r >= 0).sort((x, y) => y.r - x.r || x.i - y.i);
    const got = [], rooms = new Set();
    for (const x of sorted) { const room = roomOf(x.id); if (room !== 'hall' && rooms.has(room)) continue; if (room !== 'hall') rooms.add(room); got.push(x); if (got.length === count) break; }
    if (got.length) return got.map((x) => ({id: x.id, line: GAMES[x.id].line, room: roomOf(x.id), note: relax === 1 ? 'crowd' : relax === 2 ? 'mood' : ''}));
  }
  return [];
}

export const CAMERA_NOTE = 'Camera games ask to use your camera. The video stays on your device.';
