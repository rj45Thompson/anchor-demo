// pit wallet adapter: EVERY coin read or write by the pit bets, the game hall and the trainer goes through this one object, and it is a thin
// layer over save.js's wallet (the one coin store, the one save 'brp-save'). No coin store and no localStorage live here.
//   get()          coins now (save.wallet.get)
//   add(n, why)    n whole number >= 0 (0 is a no-op); save.wallet.add, then save.save('bet'); returns the new balance
//   spend(n, why)  n whole number >= 0 (0 is a no-op); save.wallet.spend; an overdraft THROWS (the caller shows it) and changes nothing; then save.save('bet')
//   ready()        the save is readable (a broken save is shown by main.js, and the pit then plays unbet)
// STARTER PURSE: save.js has no starting grant, so a new player's 100 coins (STARTER_COINS, authored for the pit) are granted ONCE, recorded in the
// save as data.wallet.starter = true, never again (a spent-down wallet is not refilled), and only to a wallet that has never held a coin (an older
// player's migrated purse or earnings count: they are marked and get no second 100). It does not count as 'earned' (Coins collected stays real
// pickups) and a fresh save stays fresh (NEW GAME) until a fight is played.
export const STARTER_COINS = 100;
const whole = (n, what, why) => { if (!Number.isInteger(n) || n < 0) throw new Error(what + ': ' + why + ': a whole number >= 0, got ' + n); };

export function createWallet({save, wallet}) {
 return {
  get: () => wallet.get(),
  add(n, why) { whole(n, 'wallet.add', why); if (n === 0) return wallet.get(); const c = wallet.add(n, why); save.save('bet'); return c; },
  spend(n, why) {
   whole(n, 'wallet.spend', why); if (n === 0) return wallet.get();
   if (!wallet.spend(n, why)) throw new Error('wallet.spend: ' + why + ': the wallet holds ' + wallet.get() + ', cannot take ' + n);
   save.save('bet'); return wallet.get(); },
  ready: () => !save.broken,
  // the one-time starter grant: call once at start-up; returns true when it granted
  grantStarter() {
   const w = save.data.wallet; if (save.broken || w.starter) return false;
   // a failed save is reported by save.js (save.error, the 'error' event); blocked storage shows it and play continues in memory
   if (w.coins || w.earned || w.spent) { w.starter = true; save.save('starter purse not needed'); return false; }   // a wallet that has ever held coins is marked, never granted
   w.starter = true; w.coins += STARTER_COINS; w.log.push({why: 'starter purse', d: STARTER_COINS, at: save.now()}); while (w.log.length > 20) w.log.shift();
   save.save('starter purse');
   save.emit('wallet', {coins: w.coins, d: STARTER_COINS, why: 'starter purse'}); return true; },
};
}
