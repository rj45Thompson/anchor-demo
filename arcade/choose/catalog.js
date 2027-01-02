// THE list of games, one source of truth (CHOOSE GAME page, the same list over the lobby, and the tests).
// WHICH games there are comes from the floor itself (floor.js GAME_AREA) and their titles and links from the cabinets' own rows (room.js, school.js,
// play3d/list.js): a game put on the floor with no row here fails arcade/tests/choose.mjs. No DOM: node checks it.
import {GAME_AREA} from '../floor.js';
import {CABINETS} from '../room.js';
import {SCHOOL} from '../school.js';
import {MACHINES3D} from '../play3d/list.js';
import {GUITAR_CAB} from '../p4-map.js';

// plain words, children's and family groups first, shooting and scary last, always
export const GROUPS = [
  {id: 'together', name: 'PLAY TOGETHER'},
  {id: 'kids', name: 'FOR KIDS'},
  {id: 'move', name: 'STAND UP AND MOVE'},
  {id: 'one', name: 'ONE PLAYER'},
  {id: 'lab', name: 'HOW AI WORKS'},
  {id: 'scary', name: 'SHOOTING AND SCARY'},
];
export const ROUGH = 'scary';

// id: [group, fewest, most players, devices (p phone, k keyboard, c controller, v camera), age, what you do, how to film it (tests/clip-film.mjs)]
const T = {
  volley:      ['together', 1, 4, 'pkc', '', 'Spike it past a friend or the computer.'],
  partygames:  ['together', 1, 4, 'pkc', '', 'Quick beach games for up to four.'],
  hockey:      ['together', 1, 4, 'pkc', '', 'Ice hockey with little players and huge slap shots.'],
  airhockey:   ['together', 1, 4, 'pkcv', '', "Grab a paddle. There's room for four."],
  bomber:      ['together', 1, 4, 'pkc', '', 'Box a friend in with your bombs.'],
  popstack:    ['together', 1, 2, 'pkc', '', 'Chain your swaps and bury a rival in rocks.'],
  gembrawl:    ['together', 1, 4, 'pkc', '', 'Crash your gems and hex the other side.'],
  wordwheel:   ['together', 1, 4, 'pkc', '', 'Swipe letters into the crossword before your rivals do.'],
  tidewall:    ['together', 1, 4, 'pkc', '', 'Build a castle and man its cannons.'],
  jukebox:     ['together', 1, 4, 'pkc', '', 'Play solo or bring a whole band.'],
  ogtd:        ['together', 1, 4, 'pkc', '', 'Mix six elements and hold out for 55 waves.'],
  '2048':      ['kids', 1, 1, 'pk', '', 'Swipe two matching pals together and watch them grow.'],
  claw:        ['kids', 1, 1, 'pkc', '', 'Line up the claw and grab a prize.'],
  whack:       ['kids', 1, 1, 'pkc', '', 'Bonk the moles before they duck.'],
  skee:        ['kids', 1, 1, 'pkc', '', 'Nine balls up the ramp. Aim for 100.'],
  hoops:       ['kids', 1, 1, 'pkc', '', 'Sink all you can in 45 seconds.'],
  sumo:        ['kids', 1, 2, 'pk', '', 'Flick the other fruit off the ring.'],
  wobbletower: ['kids', 1, 2, 'pk', '', "Stack it high. Don't tip it."],
  hurdle:      ['kids', 1, 4, 'pkc', '', 'Race the bots and try not to clip a hurdle.'],
  coinrain:    ['kids', 1, 4, 'pkc', '', 'Catch more coins than the bots.'],
  coconuts:    ['kids', 1, 2, 'pkv', '', 'One stroke can cut a whole line of coconuts.'],
  beachkeeper: ['move', 1, 2, 'pkv', '', 'Catch the smashes with your bare hands.'],
  whomp:       ['move', 1, 4, 'pkv', '', 'Your hands are the hammer. Video stays on your device.'],
  grabnight:   ['move', 1, 2, 'pkv', '', 'Win your friends the toys they asked for.'],
  rimriot:     ['move', 1, 4, 'pkv', '', 'Camera hoops. Four can play side by side.'],
  ringroll:    ['move', 1, 4, 'pkv', '', 'Roll underhand at your camera, skee ball style.'],
  undertow:    ['one', 1, 1, 'pk', '', 'Steer through gravity wells and shoot neon shapes.'],
  breakout:    ['one', 1, 1, 'pk', '', 'A shooter made out of a resume.'],
  cairn:       ['one', 1, 1, 'pk', '', 'Slide matching stones together.'],
  dragrace:    ['one', 1, 1, 'pk', '', 'A quarter mile, and cash if you shift it right.'],
  emberreach:  ['one', 1, 1, 'pk', '', 'Mine enough rocks to stay ahead of the rent.'],
  starfighter: ['one', 1, 1, 'k', '', 'Open world dogfights in space.'],
  jazz:        ['one', 1, 1, 'pk', '', 'A very fast rabbit. Epic MegaGames shareware.'],
  tyrian:      ['one', 1, 2, 'pk', '', '1995 shooting, shareware from Epic MegaGames.'],
  omf:         ['one', 1, 2, 'pk', '', 'Big robot fights, freeware from Diversions Entertainment.'],
  guitar:      ['one', 1, 1, 'pkv', '', 'Play real chords on your own guitar.'],
  blueprint:   ['lab', 1, 1, 'pkc', '', "Watch a game's own code light up as it runs."],
  minebot:     ['lab', 1, 1, 'pk', '', 'Teach a robot to mine, then keep its base standing.'],
  headhunt:    ['lab', 1, 1, 'pkc', '', 'Catch an AI peeking back at an earlier word.'],
  gatefly:     ['lab', 1, 1, 'pkc', '', 'A brain made of switches. Flip two and it plays.'],
  vecscope:    ['lab', 1, 1, 'pkc', '', 'How does an AI know a kitten is like a puppy?'],
  priorgpt:    ['lab', 1, 1, 'pkc', '', 'Can you guess the next word better than it can?'],
  engine:      ['lab', 1, 1, 'pkc', '', 'Snap two facts together to answer the question.'],
  arena:       ['lab', 1, 1, 'pkc', '', 'Give a robot one rule. Does it reach the flag?'],
  fly:         ['lab', 1, 1, 'pkc', '', 'Find the untested promise before a player does.'],
  snipershot:  ['lab', 1, 1, 'pkc', '', 'Pick the cheapest move that still works.'],
  bossripper:  ['scary', 1, 5, 'pkc', '', 'The boss is huge. Bring friends.'],
  brawler:     ['scary', 1, 2, 'pkc', '', 'Punch your way across town.'],
  swarmbreak:  ['scary', 1, 4, 'pkc', '', 'Survive a wild game show. Bots fill the empty seats.'],
  dday:        ['scary', 1, 1, 'pkc', '18+', "You're the B-17 gunner. Keep those bombers alive."],
  severance:   ['scary', 1, 1, 'pkv', '', 'Horror. It hears you breathe, so hold still.'],
  quake:       ['scary', 1, 1, 'pk', '', 'id Software shareware. Dark and violent.'],
  doom:        ['scary', 1, 1, 'pk', '', 'The 1993 shareware. Loud and violent.'],
  doommods:    ['scary', 1, 1, 'pkc', '', 'Pick a mod for Freedoom. It gets violent.'],
  hellfall:    ['scary', 1, 4, 'k', '18+', 'A violent horror battle royale by Petr Klika.'],
};

const ROWS = new Map([...CABINETS, ...SCHOOL, ...MACHINES3D, GUITAR_CAB].filter(Boolean).map((c) => [c.id, c]));
const NAMES = {minebot: 'MINEBOT'};   // the machine's own short sign (its row's long title does not fit a card)
export const ARCADE = new URL('../', import.meta.url);   // every url of a row is relative to arcade/
export function makeCatalog(area = GAME_AREA, rows = ROWS, table = T) {
  return Object.keys(area).map((id) => {
    const r = rows.get(id), t = table[id];
    if (!r || !t) throw new Error('catalog: ' + id + ' stands on the floor and has no ' + (r ? 'line in arcade/choose/catalog.js' : 'cabinet row'));
    const [group, lo, hi, dev, age, line] = t;
    return {id, area: area[id], title: NAMES[id] || r.title, url: r.url, by: r.by || '', guest: !!r.guest, computer: !!r.broken || !!r.pcBest, group, players: [lo, hi], phone: dev.includes('p'), keys: dev.includes('k'), pad: dev.includes('c'), camera: dev.includes('v'), age, line};
  });
}
export const CATALOG = makeCatalog();
export const byId = (id) => CATALOG.find((g) => g.id === id) || null;

// what the page shows: the groups in their order, each by name; before them the games played last (never a shooting or scary one: nothing rough stands above a children's game)
export function sections(recent = [], list = CATALOG) {
  const last = recent.map((id) => list.find((g) => g.id === id)).filter((g) => g && g.group !== ROUGH).slice(0, 4);
  const out = GROUPS.map((gr) => ({...gr, games: list.filter((g) => g.group === gr.id).sort((a, b) => a.computer - b.computer)}));
  return last.length ? [{id: 'last', name: 'JUST PLAYED', games: last}, ...out] : out;
}
// every word typed must be in the name, the line or the group's name
export function find(query, list = CATALOG) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((g) => { const hay = (g.title + ' ' + g.line + ' ' + GROUPS.find((x) => x.id === g.group).name).toLowerCase().replace(/é/g, 'e'); return words.every((w) => hay.includes(w)); });
}
// the games played last, newest first (main.js and the page both write it)
export const RECENT_KEY = 'arcade.recent';
export function recent(store) { try { const a = JSON.parse((store || localStorage).getItem(RECENT_KEY)); return Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []; } catch (e) { return []; } }
export function played(id, store) { if (!byId(id)) return; try { (store || localStorage).setItem(RECENT_KEY, JSON.stringify([id, ...recent(store).filter((x) => x !== id)].slice(0, 8))); } catch (e) { /* a private window keeps nothing */ } }
