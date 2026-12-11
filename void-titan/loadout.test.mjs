// UC-SBF32: the lobby's set-up for the next fight, with the wallet arithmetic exact: the Armory loadout (buy, sell back 70 %, equip on a real
// sim hero) and the Pit's slip for the next fight (place, re-place, cancel, take), both through wallet.js over a real save.js Save.
import {COIN_PER_GOLD, priceOf, refundOf, whyNot, buy, sell, equip, loadoutChip} from './loadout.js';
import {placeNext, cancelNext, takeNext, rowsFor, slipChip, slipTotal, multiplier, BET_ORDER} from './bets.js';
import {ITEMS, ITEM_BY, MAX_ITEMS, RATE} from './moba.js';
import {Save, SAVE_KEY, nextOf, validate, newSave} from './save.js';
import {createWallet} from './wallet.js';
import {newState, addHero, buyItem, sellItem, pickBoss, BOSSES} from './sim.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL loadout:', m); } }; const throws = (f, m) => { let e = null; try { f(); } catch (x) { e = x; } ok(e, m + ' (should throw)'); return e; };
const mem = (init = {}) => { const d = {...init}; return {getItem: (k) => k in d ? d[k] : null, setItem: (k, v) => { d[k] = String(v); }, d}; };
function fresh(coins) { const st = mem(), s = new Save(st, () => 1000); s.load(); s.data.wallet.coins = coins; s.data.wallet.earned = coins; s.save('seed'); return {s, st, w: createWallet({save: s, wallet: s.wallet}), n: nextOf(s.data)}; }
const stored = (st) => JSON.parse(st.d[SAVE_KEY]);

// prices: one named constant, whole coins, the refund is the in-run share floored
ok(COIN_PER_GOLD === 1, 'COIN_PER_GOLD is 1 coin per gold (owner to confirm)');
for (const it of ITEMS) { ok(priceOf(it.id) === Math.round(it.cost * COIN_PER_GOLD) && Number.isInteger(priceOf(it.id)), it.id + ' price'); ok(refundOf(it.id) === Math.floor(priceOf(it.id) * RATE.sell), it.id + ' refund 70%'); }
ok(RATE.sell === 0.7, 'the in-run sell share is 70 %'); ok(refundOf('trophy') === 56 && refundOf('sword') === 203, 'trophy 80 -> 56, sword 290 -> 203: ' + refundOf('trophy') + ',' + refundOf('sword'));
throws(() => priceOf('nope'), 'an unknown item has no price');

// buy: the wallet falls by exactly the price, the save on disk holds both the coins and the loadout
{const {s, st, w, n} = fresh(1000);
 ok(buy(n, w, 'sword') === 290 && w.get() === 710 && n.loadout.join() === 'sword', 'buy sword: 1000 -> 710');
 s.save('lo'); ok(stored(st).wallet.coins === 710 && stored(st).next.loadout.join() === 'sword', 'the save on disk: 710 coins and the sword');
 buy(n, w, 'trophy'); buy(n, w, 'thermos'); buy(n, w, 'app'); ok(w.get() === 1000 - 290 - 80 - 100 - 130 && n.loadout.length === MAX_ITEMS, 'four items: ' + w.get());
 ok(/full/.test(whyNot(n.loadout, 'kettle', 999)), 'a fifth is refused: full'); throws(() => buy(n, w, 'kettle'), 'buying a fifth');
 ok(w.get() === 400 && n.loadout.length === 4, 'the refused buy changed nothing');
 // sell back: exactly 70 % floored
 ok(sell(n, w, 0) === 203 && w.get() === 603 && n.loadout.join() === 'trophy,thermos,app', 'sell the sword: +203 -> 603');
 ok(/already/.test(whyNot(n.loadout, 'trophy', 999)), 'an item twice is refused'); throws(() => sell(n, w, 7), 'selling an empty slot');
 const log = s.data.wallet; ok(log.spent === 600 && log.earned === 1000 + 203, 'spent 600, earned 1203 (refunds count as coins in): ' + log.spent + ',' + log.earned);
 ok(loadoutChip(n) === [ITEM_BY.trophy.ic, ITEM_BY.thermos.ic, ITEM_BY.app.ic].join(' ') + ' LOADOUT', 'chip: ' + loadoutChip(n));}
{const {w, n} = fresh(79); ok(/79|1 more/.test(whyNot(n.loadout, 'trophy', w.get())) && /1 more coins/.test(whyNot(n.loadout, 'trophy', 79)), 'too poor: says how many more'); throws(() => buy(n, w, 'trophy'), 'a buy the purse cannot pay'); ok(w.get() === 79 && !n.loadout.length, 'nothing moved');}

// equip on a real sim hero at the start of a fight: the items are the hero's, its gold is unchanged, the loadout is spent
{const {s, w, n} = fresh(2000); buy(n, w, 'sword'); buy(n, w, 'tele'); const coins = w.get();
 const S = newState(), h = addHero(S, {owner: 'local0', ch: 0}); ok(S.phase === 'select', 'a new fight starts in boss select'); const g0 = h.gold, dmg0 = h.mod.dmg;
 const got = equip(n, S, h, buyItem);
 ok(got.join() === 'sword,tele' && h.items.join() === 'sword,tele' && h.gold === g0 && !n.loadout.length, 'equipped, gold ' + g0 + ' -> ' + h.gold);
 ok(h.mod.dmg > dmg0, 'the sword counts: dmg ' + dmg0 + ' -> ' + h.mod.dmg); ok(w.get() === coins, 'equipping moves no coins');
 // in the run the items are the run's: the between-boss shop sells them for fight gold at 70 % (unchanged)
 ok(sellItem(S, h.id, 0) && h.gold === g0 + Math.floor(ITEM_BY.sword.cost * RATE.sell) && w.get() === coins, 'in-run sell: gold, not coins');
 // a hero with a full backpack keeps the rest in the loadout
 buy(n, w, 'trophy'); h.items = ['kettle', 'vest', 'gaunt', 'sheet']; ok(equip(n, S, h, buyItem).length === 0 && n.loadout.join() === 'trophy', 'a full backpack: the trophy stays saved');
 h.items = []; pickBoss(S, BOSSES[0].id); throws(() => equip(n, S, h, buyItem), 'equipping after the fight began (the sim refuses, never silently)'); ok(n.loadout.join() === 'trophy' && h.gold === g0 + 203, 'the refused equip changed nothing');}

// the Pit's slip for the next fight
{const {s, st, w, n} = fresh(300), lv = 1, stars = 2, boss = BOSSES[1].id;
 const rows = rowsFor(n, boss); ok(rows.length === BET_ORDER.length && rows.every((r) => r.stake === 0), 'a new card opens with no stakes');
 rows[0].stake = 40; rows[2].stake = 30;
 const sl = placeNext(n, w, {rows, boss, stars, level: lv}); ok(w.get() === 230 && slipTotal(sl) === 70 && sl.bets[0].mult === multiplier('win', null, stars, lv), 'placed 70: 300 -> 230');
 s.save('slip'); ok(stored(st).next.slip.boss === boss && stored(st).wallet.coins === 230, 'the slip is in the save on disk'); ok(!!validate(stored(st)), 'a save with a slip validates');
 ok(slipChip(n, (id) => id) === '2 BETS · 70 ON ' + boss.toUpperCase(), 'chip: ' + slipChip(n, (id) => id));
 // re-place: the old stake comes back in full first, then the new one leaves
 const r2 = rowsFor(n, boss); ok(r2[0].stake === 40 && r2[2].stake === 30, 'the card reopens on the saved slip'); r2[0].stake = 100;
 placeNext(n, w, {rows: r2, boss, stars, level: lv}); ok(w.get() === 300 - 130, 're-placed at 130: ' + w.get());
 throws(() => { const r3 = rowsFor(n, boss); r3[1].stake = 1000; placeNext(n, w, {rows: r3, boss, stars, level: lv}); }, 'a slip over the purse'); ok(w.get() === 170 && slipTotal(n.slip) === 130, 'the refused slip changed nothing');
 ok(takeNext(n, BOSSES[3].id) === null && n.slip, 'a fight against another boss does not take it (alternate 1b)');
 ok(cancelNext(n, w) === 130 && w.get() === 300 && n.slip === null, 'cancelled: the full 130 back, 300 again');
 ok(cancelNext(n, w) === 0, 'cancelling no slip moves nothing');
 rows[0].stake = 50; placeNext(n, w, {rows: rowsFor(n, boss).map((r, i) => i === 0 ? {...r, stake: 50} : r), boss, stars, level: lv});
 const t = takeNext(n, boss); ok(t && t.bets.length === 1 && n.slip === null && w.get() === 250, 'the fight takes the slip; the stake stays spent until settlement');
 throws(() => placeNext(n, w, {rows: rowsFor(n, boss), boss, stars, level: lv}), 'an empty slip is not placed');
 const wl = s.data.wallet; ok(wl.coins === wl.earned - wl.spent, 'coins = earned - spent: ' + JSON.stringify([wl.coins, wl.earned, wl.spent]));}

// the save: an old save without `next` still loads; a bad `next` is refused by name
{const old = newSave(); delete old.next; ok(!!validate(old), 'a save from before UC-SBF32 (no next) validates'); const d = {...old}; ok(nextOf(d).loadout.length === 0 && d.next.slip === null, 'nextOf adds the empty record');
 for (const [bad, why] of [[{slip: null, loadout: 'x'}, 'loadout'], [{slip: null, loadout: ['a', 'a']}, 'loadout'], [{slip: {boss: 'k', bets: [{type: 'win', param: null, stake: 0, mult: 2}]}, loadout: []}, 'slip bet'], [{slip: {boss: 'k', bets: []}, loadout: []}, 'slip']])
  ok(new RegExp('next\\.' + why.replace(' ', ' ')).test(throws(() => validate({...newSave(), next: bad}), 'bad next ' + why)?.message || ''), 'bad next names ' + why);}

console.log(fails ? `loadout: ${fails} FAILED` : 'loadout: all passed'); if (fails) process.exit(1);
