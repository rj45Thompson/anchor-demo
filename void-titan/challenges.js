// The challenge board in Boss Ripper's town: fights to win your own way, gold for each, once per boss. Nothing is staked and nothing can be lost:
// a challenge missed costs nothing and can be tried again. (The coin games and the fight bets are behind ?bets=1, records.js betsOn.)
// Pure rules and a small store; main.js shows the board and settles a finished solo or couch fight. The result is the pit tracker's (bets.js).
export const CHALLENGES = [
  {id: 'clean', name: 'NOBODY GOES DOWN', text: 'Win without anyone on your side going down', gold: 60, holds: (r) => r.win && r.deaths === 0},
  {id: 'fast', name: 'UNDER A MINUTE', text: 'Win in under 60 seconds', gold: 80, holds: (r) => r.win && r.el < 60},
  {id: 'combo', name: 'STRING OF 30', text: 'String 30 hits together', gold: 50, holds: (r) => r.topCombo >= 30},
  {id: 'finisher', name: 'BIG FINISH', text: 'Land the last blow with a heavy or a special', gold: 40, holds: (r) => r.win && !!r.finisher},
];
export const KEY = 'brp-challenges';
const read = (store) => { try { const d = JSON.parse(store.getItem(KEY)); return d && d.done && typeof d.done === 'object' ? d : {done: {}}; } catch (_) { return {done: {}}; } };
// which challenges this fight completed for the first time against this boss: [{id, name, gold}]; records them. The caller pays the gold.
export function settleChallenges(store, boss, res) {
  const rec = read(store), won = [];
  for (const c of CHALLENGES) {
    const k = boss + ':' + c.id;
    if (!rec.done[k] && c.holds(res)) { rec.done[k] = 1; won.push({id: c.id, name: c.name, gold: c.gold}); }
  }
  if (won.length) { try { store.setItem(KEY, JSON.stringify(rec)); } catch (_) {} }   // review 70: a full or blocked store must not stop the result card; the gold is still paid, the slip is simply not remembered
  return won;
}
// the board's rows: each challenge with how many of the bosses it has been done on
export function boardRows(store, bossIds) {
  const rec = read(store);
  return CHALLENGES.map((c) => ({...c, done: bossIds.filter((b) => rec.done[b + ':' + c.id]).length, of: bossIds.length}));
}
