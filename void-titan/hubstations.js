// The screens of Boss Ripper's menu (hub.js): each row is an id (the menu button's data-st), its title and how it opens (sheet: hub.js
// shows #hubsheet with these words; direct: main.js's action for the id). No DOM: hub.test.mjs reads it.
// the one gambling store (RJ 12-13): coin games and the boss bet; its id stays 'pit' (the bookie, the tools)
export const STATIONS = [
  {id: 'notice', hint: 'Your records, your history and your save.', label: 'NOTICE PILLAR', verb: 'PROFILE + SAVE', open: 'direct'},
  {id: 'mirror', hint: 'Choose the hero you play.', label: 'HERO MIRROR', verb: 'CHANGE HERO', open: 'direct'},
  {id: 'workshop', hint: 'Suggest a change, or build your own mod.', label: 'BUILD WITH US', verb: 'SUGGEST + FORK', open: 'direct'},
  {id: 'theatre', hint: 'Watch the intro again, or read who made the game.', label: 'THEATRE', verb: 'THEATRE', open: 'sheet', kick: 'THE THEATRE', text: 'Watch the intro again, or read who made the game.'},
  {id: 'pit', hint: 'Coin games, and bets on your next fight.', label: 'CASINO', verb: 'ENTER THE CASINO', open: 'direct'},
  {id: 'gate', hint: 'Pick a boss and fight it.', label: 'BOSS GATE', verb: 'FIGHT', open: 'sheet', kick: 'THE BOSS GATE', text: 'Pick a boss and fight. Go alone, or two players on this device; no CPU heroes come along.'},
  {id: 'armory', hint: 'Spend gold on a loadout for your next fight.', label: 'ARMORY', verb: 'ENTER THE ARMORY', open: 'direct'},
  {id: 'training', hint: 'Spar with a dummy, or pay the coach for a level.', label: 'TRAINING GROUNDS', verb: 'TRAIN', open: 'sheet', kick: 'THE TRAINING GROUNDS', text: 'Spar with a dummy that never hits back, or pay the coach to train you up a level.'},
  {id: 'party', hint: 'Play with friends online, or two on this device.', label: 'PARTY BOARD', verb: 'PARTY BOARD', open: 'sheet', kick: 'THE PARTY BOARD', text: 'Open a room for your friends, join theirs with its code, or play two on this device.'},
  {id: 'versus', hint: 'Team against team, heroes on both sides.', label: 'VERSUS ARENA', verb: 'TEAM VERSUS', open: 'sheet', kick: 'THE VERSUS ARENA', text: 'Team against team, heroes on both sides.'},
  {id: 'shrine', hint: 'Sound, controls and other options.', label: 'SETTINGS SHRINE', verb: 'SETTINGS', open: 'direct'},
];
export const byId = Object.fromEntries(STATIONS.map((s) => [s.id, s]));
