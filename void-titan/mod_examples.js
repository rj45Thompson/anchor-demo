// BossRipperPro Community Game Builder - the built-in example mods on the MODS screen. Each is an ordinary mod: it passes the
// same validateMod a player's or Claude's mod has to pass (mods.test.mjs proves it, then plays each one with CPU heroes).
// They show what the format can do; they are not what the chat is limited to.
export const EXAMPLES = [
  {id: 'ex-moonrush', mod: {format: 'bossripper-mod', version: 1, name: 'Moon Gravity Boss Rush', author: 'built-in',
    description: 'Low gravity, twice the minions, and the bosses come one after another with no break to pick.',
    rules: {gravity: 0.4, bossRush: true, cooldowns: 1.3},
    minions: {count: 2},
    text: {intro: 'the next one is already here', win: 'Every boss fell in one long rush.', lose: 'The rush was too much this time.'}}},
  {id: 'ex-glass', mod: {format: 'bossripper-mod', version: 1, name: 'Glass Cannons', author: 'built-in',
    description: 'Everyone hits two and a half times as hard and abilities come back twice as fast, but heroes have half their health.',
    rules: {heroDamage: 2.5, heroHp: 0.5, bossDamage: 1.5, cooldowns: 2, manaRegen: 2}}},
  {id: 'ex-frostking', mod: {format: 'bossripper-mod', version: 1, name: 'The Frozen Tyrant', author: 'built-in',
    description: 'The Celestial Knight becomes a five-star tyrant with meteors and the Nova Cannon on a staircase stage. Frost and Ember are retuned to fight it.',
    bosses: [{boss: 'knight', name: 'The Frozen Tyrant', stars: 5, hp: 1.6, speed: 1.15, attacks: ['shock', 'halo', 'feathers', 'meteors', 'lance', 'brood'],
      supers: ['nova'], laser: '#7dd3fc', platforms: [[-9.5, -6.5, 1.8], [-5.5, -2.5, 3], [-1.5, 1.5, 4.2], [2.5, 5.5, 3], [6.5, 9.5, 1.8]]}],
    heroes: [{hero: 'Frost', name: 'Winter', hp: 1.3, abilities: [{slot: 1, cd: 10}]},
      {hero: 'Ember', name: 'Thaw', damage: 1.25, abilities: [{slot: 1, from: 'Aegis.1', name: 'Heat Taunt'}]}],
    text: {intro: 'the cold comes with it', win: 'The Tyrant thawed.', lose: 'Frozen solid.'}}},
  {id: 'ex-swarm', mod: {format: 'bossripper-mod', version: 1, name: 'Swarm Night', author: 'built-in',
    description: 'Three times the minions, tougher shield-bearers, a four-minute clock. Thorn trades Vine Root for Sketch\'s Erase.',
    rules: {timeLimit: 240},
    minions: {count: 3, grunt: {hp: 45, speed: 4.2, damage: 6}, shield: {guard: 5}},
    heroes: [{hero: 'Thorn', abilities: [{slot: 0, from: 'Sketch.1'}]}]}},
  {id: 'ex-sprint', mod: {format: 'bossripper-mod', version: 1, name: 'Level Six Sprint', author: 'built-in',
    description: 'Start at level 6 with 1500 gold for the shop, then beat each boss inside two minutes.',
    rules: {startLevel: 6, startGold: 1500, timeLimit: 120, cpuAllies: 3}}},
];
