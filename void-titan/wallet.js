// pit wallet adapter: EVERY coin read or write by the pit bets, the game hall and the trainer goes through this one object.
// Today it is backed by the saved profile (localStorage 'brp-profile', field coins - already persistent, so progress is kept between sessions).
// When save.js (h-save) lands, repoint the three functions below at its wallet.get / wallet.add / wallet.spend: nothing else changes.
import {addCoins} from './progress.js';

export function createWallet({loadProfile, saveProfile}) {
 const need = () => { const p = loadProfile(); if (!p) throw new Error('wallet: the saved profile could not be read'); return p; };
 return {
  get: () => need().coins,
  add(n, why) { if (!Number.isInteger(n) || n < 0) throw new Error('wallet.add: ' + why + ': a whole number >= 0, got ' + n); const p = addCoins(need(), n); saveProfile(p); return p.coins; },
  spend(n, why) { if (!Number.isInteger(n) || n < 0) throw new Error('wallet.spend: ' + why + ': a whole number >= 0, got ' + n); const p = addCoins(need(), -n); saveProfile(p); return p.coins; },   // addCoins refuses an overdraft
  ready: () => !!loadProfile(),
 };
}
