// pit-hall DOM: the panel inside the lobby hub card: coin flip, hi-lo, slots, and the trainer. Rules: hall.js.
// UC-SBF32 4/6: two places open it. The Pit's booth opens the COIN GAMES (open('games'), the game hall diorama behind it); the Training Grounds
// open THE TRAINER (open('trainer'), the training yard behind it). The two never share a panel: the trainer is not a tab of the games.
// Every play moves the same wallet as the pit bets: the wager leaves when you play, the payout comes back, and what you see is what the profile holds.
import {WAGER, clampWager, nudgeWager, coinFlip, hiloDeal, hiloOdds, hiloPlay, RANK, slotsSpin, SYM, STRIP, trainOffer, trainOnce, FLIP_PAYS, PAYTABLE} from './hall.js';
import {ringFor} from './progress.js';
import {showBackdrop, hideBackdrop} from './backdrops.js';

export function createHall({$, sfx, loadProfile, saveProfile, wallet, showLevel, rng = Math.random, onBets = null}) {   // every coin goes through `wallet` (wallet.js)
 const root = $('#hall'), inner = $('#hallIn'); let tab = 'flip', wager = 10, card = null, busy = false, p = null, mode = 'games';
 const TABS = [['flip', 'COIN FLIP'], ['hilo', 'HI-LO'], ['slots', 'SLOTS']];
 const ODDS = `<div class="cpays">${Object.entries(PAYTABLE).map(([k, m]) => `<span>${SYM[k].repeat(3)}<b>x${m}</b></span>`).join('')}</div>`;
 const purse = () => wallet.get();
 const msg = (t, cls = '') => { const e = $('#hlMsg'); e.textContent = t; e.className = cls; };
 function pay(delta) { if (delta < 0) wallet.spend(-delta, 'pit hall wager'); else wallet.add(delta, 'pit hall payout'); }   // the one place the hall changes the wallet
 function body() {
  const w = clampWager(wager, purse()); wager = w || WAGER.min;
  const wagerRow = `<div class="hlw"><span>WAGER</span><button data-a="wm" aria-label="less">&minus;</button><b id="hlW">${w}</b><button data-a="wp" aria-label="more">+</button><button data-a="wmax" class="mx">MAX</button></div>`;
  const dis = busy || !w ? 'disabled' : '';
  if (tab === 'flip') return `${wagerRow}<div class="hlg"><div id="hlCoin" class="coin">?</div></div><div class="hlb"><button data-a="heads" ${dis}>HEADS</button><button data-a="tails" ${dis}>TAILS</button></div><p class="hln">A win pays x${FLIP_PAYS}.</p>`;
  if (tab === 'hilo') { if (card == null) card = hiloDeal(rng); const hi = hiloOdds(card, 'hi'), lo = hiloOdds(card, 'lo');
   return `${wagerRow}<div class="hlg"><div id="hlCard" class="pcard">${RANK(card)}</div></div><div class="hlb"><button data-a="hi" ${dis || !hi ? 'disabled' : ''}>HIGHER${hi ? ' x' + hi.mult : ''}</button><button data-a="lo" ${dis || !lo ? 'disabled' : ''}>LOWER${lo ? ' x' + lo.mult : ''}</button></div><p class="hln">A tie loses. Cards run A (low) to K (high).</p>`; }
  if (tab === 'slots') return `${wagerRow}<div class="hlg"><div class="reels">${[0, 1, 2].map(i => `<span class="reel" id="hlR${i}">${SYM.bell}</span>`).join('')}</div></div><div class="hlb"><button data-a="spin" class="go" ${dis}>SPIN</button></div><p class="hln">777 pays x${PAYTABLE.seven}. Three of a kind pays; two cherries return your wager; one returns half.</p>`;
  const o = trainOffer({...p, coins: purse()});
  return `<div class="hlt"><b>LEVEL ${p.level}</b><small>${p.xp} XP into it</small></div><p class="hln">${o.why && !o.cost ? o.why : `Train to level ${o.to} for <b>${o.cost}</b> gold.${o.why ? ' ' + o.why : ''}`}</p><div class="hlb"><button data-a="train" class="go" ${o.why ? 'disabled' : ''}>${o.cost ? 'TRAIN · ' + o.cost : 'TRAINER CLOSED'}</button></div>`;
 }
 function paint(keepMsg) {
  const m = keepMsg ? $('#hlMsg') && $('#hlMsg').textContent : '', c = keepMsg ? $('#hlMsg') && $('#hlMsg').className : '';
  const tabs = mode === 'trainer' ? '' : `<div class="hltabs">${TABS.map(([k, n]) => `<button data-a="tab" data-k="${k}" aria-pressed="${k === tab}">${n}</button>`).join('')}${onBets ? '<button data-a="bets" class="go">BOSS BET</button>' : ''}</div>`;
  inner.innerHTML = `<div class="hlh"><b>${mode === 'trainer' ? 'THE TRAINER' : 'THE CASINO'}</b><span id="hlPurse">GOLD <b>${purse()}</b></span><button data-a="close" aria-label="close">&times;</button></div>
   ${tabs}<div class="hlbody">${body()}</div>${mode === 'games' && tab === 'slots' ? ODDS : ''}<div id="hlMsg" class="${c}">${m || ''}</div><div class="hlback"><button data-a="close">BACK TO TOWN</button></div>`;
 }
 function open(m = 'games') {
  if (m !== 'games' && m !== 'trainer') throw new Error('hall: open games or trainer, got ' + m);
  p = loadProfile(); if (!p) return; mode = m; root.hidden = false; root.dataset.mode = m; tab = m === 'trainer' ? 'train' : 'flip'; card = null; busy = false; paint(); sfx.play('ui_click'); showBackdrop(m === 'trainer' ? 'trainer' : 'hall');
  const f = root.querySelector('button[data-a="heads"]') || root.querySelector('button'); if (f) f.focus({preventScroll: true});
 }
 function close() { root.hidden = true; inner.innerHTML = ''; hideBackdrop('hall'); hideBackdrop('trainer'); }
 const wait = ms => new Promise(r => setTimeout(r, ms));
 async function act(a, el) {
  if (busy) return;
  if (a === 'close') { close(); return; }
  if (a === 'bets') { onBets(); return; }
  if (a === 'tab') { tab = el.dataset.k; card = null; p = loadProfile(); paint(); return; }
  if (a === 'wm' || a === 'wp') { wager = nudgeWager(wager, a === 'wp' ? 1 : -1, purse()); paint(true); sfx.play('chip'); return; }
  if (a === 'wmax') { wager = clampWager(WAGER.max, purse()) || WAGER.min; paint(true); sfx.play('chip'); return; }
  const w = clampWager(wager, purse()); if (!w) { msg('You need at least ' + WAGER.min + ' gold to play.', 'bad'); return; }
  if (a === 'train') { const r = trainOnce({...p, coins: purse()}); wallet.spend(r.cost, 'trainer'); p = {...loadProfile(), level: r.level, xp: 0, total: r.profile.total}; saveProfile(p); showLevel(); paint(); msg(`LEVEL ${r.level} · ${r.title.toUpperCase()}${ringFor(r.level) !== ringFor(r.level - 1) ? ' · new ring style' : ''}`, 'win'); sfx.play('levelup'); return; }
  busy = true; pay(-w); paint(); let res, label;
  try {
   if (a === 'heads' || a === 'tails') { res = coinFlip(rng, a, w); const c = $('#hlCoin'); c.classList.add('spin'); sfx.play('coin_flip'); await wait(700); c.classList.remove('spin'); sfx.play('coin_land'); c.textContent = res.face === 'heads' ? 'H' : 'T'; label = res.face.toUpperCase(); }
   else if (a === 'hi' || a === 'lo') { res = hiloPlay(rng, card, a, w); sfx.play('card_deal'); await wait(250); $('#hlCard').textContent = RANK(res.next); label = 'NEXT: ' + RANK(res.next); card = res.next; }
   else if (a === 'spin') { res = slotsSpin(rng, w); const els = [0, 1, 2].map(i => $('#hlR' + i)); let n = 0;
    const cyc = setInterval(() => { n++; els.forEach((e, i) => { if (n < 8 + i * 5) e.textContent = SYM[STRIP[(n * 3 + i * 7) % STRIP.length]]; if (n === 8 + i * 5) sfx.play('reel_stop'); }); sfx.play('reel_tick'); }, 90);
    await wait(90 * 8 + 90 * 10 + 60); clearInterval(cyc); els.forEach((e, i) => e.textContent = SYM[res.reels[i]]); label = res.mult ? 'x' + res.mult : 'NO LINE'; }
  } finally { busy = false; }
  if (res.payout) pay(res.payout);
  paint(); if (a === 'heads' || a === 'tails') { const c = $('#hlCoin'); c.textContent = res.face === 'heads' ? 'H' : 'T'; }
  if (a === 'spin') res.reels.forEach((s, i) => $('#hlR' + i).textContent = SYM[s]);
  msg(res.won ? `${label} · WIN +${res.payout} (wager ${w})` : `${label} · lost ${w}`, res.won ? 'win' : 'bad'); sfx.play(res.won ? 'casino_win' : 'casino_lose');
  root.dataset.last = JSON.stringify({wager: w, payout: res.payout, purse: purse()});
 }
 root.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.a && !b.disabled) act(b.dataset.a, b).catch(err => { console.error('hall', err); msg('Hall error: ' + err.message, 'bad'); }); });
 // while the hall is open the lobby's walking keys are the hall's: Esc closes it first, the rest do not move the avatar behind it
 addEventListener('keydown', e => { if (root.hidden || e.target.tagName === 'INPUT') return; if (e.code === 'Escape') { close(); e.preventDefault(); } e.stopImmediatePropagation(); }, true);
 new MutationObserver(() => { if ($('#lobby').hidden && !root.hidden) close(); }).observe($('#lobby'), {attributes: true, attributeFilter: ['hidden']});
 return {open, close, get open_() { return !root.hidden; }, get tab() { return tab; }, get mode() { return mode; }};
}
