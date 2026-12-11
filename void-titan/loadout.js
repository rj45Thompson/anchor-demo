// UC-SBF32 5: the LOADOUT for the next boss fight, bought at the Armory in the lobby with wallet coins (save.js), kept in the save
// (save.data.next.loadout, item ids) and equipped on player 1's hero when a solo or couch fight starts (main.js equip).
// The items are moba.js's ITEMS; the lobby price is the in-fight gold price times COIN_PER_GOLD. Selling back refunds RATE.sell (70 %),
// floored to a whole coin, the same share the between-boss shop gives back in gold. At most MAX_ITEMS (4), no item twice.
// Pure: no DOM, no save writes; `wallet` is wallet.js's adapter (get / add / spend), which saves each change itself.
import {ITEM_BY, MAX_ITEMS, RATE} from './moba.js';

export const COIN_PER_GOLD = 1;   // the conversion from an item's gold price to its lobby price in coins: 1 coin per gold (owner to confirm, 12-11)
export const priceOf = (id) => { const it = ITEM_BY[id]; if (!it) throw new Error('loadout: no item ' + id); return Math.round(it.cost * COIN_PER_GOLD); };
export const refundOf = (id) => Math.floor(priceOf(id) * RATE.sell);

// why an item cannot be bought now, or '' when it can
export function whyNot(list, id, coins) {
 if (!ITEM_BY[id]) return 'no such item';
 if (list.includes(id)) return 'already in your loadout';
 if (list.length >= MAX_ITEMS) return 'your loadout is full (' + MAX_ITEMS + ')';
 if (coins < priceOf(id)) return 'you need ' + (priceOf(id) - coins) + ' more coins';
 return '';
}
export function buy(next, wallet, id) {
 const why = whyNot(next.loadout, id, wallet.get()); if (why) throw new Error('loadout: cannot buy ' + id + ': ' + why);
 const p = priceOf(id); wallet.spend(p, 'armory: ' + id); next.loadout.push(id); return p;
}
export function sell(next, wallet, i) {
 const id = next.loadout[i]; if (!Number.isInteger(i) || id === undefined) throw new Error('loadout: no item in slot ' + i);
 const r = refundOf(id); next.loadout.splice(i, 1); if (r > 0) wallet.add(r, 'armory refund: ' + id); return r;
}
// equip on a hero at the start of a fight through sim.js's own buyItem (S.phase 'select'): the item's gold is handed to the hero first, so
// the hero's gold ends where it began. An item the hero cannot take (a full backpack, one it owns) stays in the loadout for a later fight.
// Returns the ids equipped. buyItem: sim.js buyItem(S, heroId, itemId) -> bool.
export function equip(next, S, hero, buyItem) {
 const done = [];
 for (const id of [...next.loadout]) {
  const it = ITEM_BY[id]; if (!it) throw new Error('loadout: no item ' + id);
  if (hero.items.length >= MAX_ITEMS || hero.items.includes(id)) continue;
  const g0 = hero.gold; hero.gold += it.cost;
  if (!buyItem(S, hero.id, id)) { hero.gold = g0; throw new Error('loadout: the sim refused ' + id + ' (phase ' + S.phase + ')'); }
  if (hero.gold !== g0) throw new Error('loadout: equipping ' + id + ' moved the hero\'s gold ' + g0 + ' -> ' + hero.gold);
  next.loadout.splice(next.loadout.indexOf(id), 1); done.push(id);
 }
 return done;
}
export const iconOf = (id) => { const it = ITEM_BY[id]; if (!it) throw new Error('loadout: no item ' + id); return it.ic; };
export const loadoutChip = (next) => next && next.loadout.length ? next.loadout.map((id) => ITEM_BY[id] ? ITEM_BY[id].ic : '?').join(' ') + ' LOADOUT' : '';
