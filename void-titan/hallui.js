// pit-hall DOM: the panel inside the lobby hub card: coin flip, hi-lo, slots, and the trainer. Rules: hall.js.
// UC-SBF32 4/6: two places open it. The Pit's booth opens the COIN GAMES (open('games'), the game hall diorama behind it); the Training Grounds
// open THE TRAINER (open('trainer'), the training yard behind it). The two never share a panel: the trainer is not a tab of the games.
// Every play moves the same wallet as the pit bets: the wager leaves when you play, the payout comes back, and what you see is what the profile holds.
import {WAGER, clampWager, nudgeWager, coinFlip, hiloDeal, hiloOdds, hiloPlay, RANK, slotsSpin, STRIP, trainOffer, trainOnce, FLIP_PAYS, PAYTABLE} from './hall.js';
import {ringFor} from './progress.js';
import {showBackdrop, hideBackdrop} from './backdrops.js';

// the reel symbols and the card suits are drawn here: OS emoji and font glyphs look different on every phone
const O = 'stroke="#2a1410" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
const ART = {
 cherry: `<path d="M14 27C16 16 22 9 31 6C30 14 32 21 33 28" fill="none" stroke="#3f6b2a" stroke-width="2.6" stroke-linecap="round"/><path d="M31 6C36 3 42 5 44 10C39 13 34 12 31 6Z" fill="#5d9a38" ${O}/><circle cx="13" cy="34" r="10" fill="#c22432" ${O}/><circle cx="34" cy="35" r="10" fill="#9d1422" ${O}/><path d="M8 31q1-4 5-5M29 32q1-4 5-5" fill="none" stroke="#ffd9d2" stroke-width="2.4" stroke-linecap="round"/>`,
 bell: `<circle cx="24" cy="41" r="5" fill="#8a5410" ${O}/><path d="M6 38C12 32 11 26 12 19C13 2 35 2 36 19C37 26 36 32 42 38Z" fill="#e8a91f" ${O}/><path d="M29 10C35 17 32 28 36 35H26C30 26 33 18 29 10Z" fill="#b97912"/><path d="M17 27C16 19 17 13 21 10" fill="none" stroke="#fff0b0" stroke-width="3" stroke-linecap="round"/>`,
 bar: `<rect x="3" y="12" width="42" height="24" rx="6" fill="#241a38" ${O}/><rect x="6.5" y="15.5" width="35" height="17" rx="3.5" fill="none" stroke="#e8b93c" stroke-width="2"/><path d="M11 30V18h4.5a3 3 0 0 1 0 6H11h5a3 3 0 0 1 0 6H11M20 30l4.2-12l4.2 12M21.5 26h5.6M31 30V18h4.5a3.2 3.2 0 0 1 0 6.4H31M35 24.4l3 5.6" fill="none" stroke="#ffe7a0" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>`,
 gem: `<path d="M12 7H36L45 19L24 43L3 19Z" fill="#35b6d6" ${O}/><path d="M12 7L17 19L24 7L31 19L36 7ZM3 19H45M17 19L24 43L31 19" fill="none" stroke="#0d5266" stroke-width="1.6" stroke-linejoin="round"/><path d="M17 19H31L24 43Z" fill="#9be8f5" opacity=".65"/>`,
 seven: `<path d="M7 6H42V14C32 24 28 33 27 43H14C16 32 21 24 29 16H16V21H7Z" fill="#c22432" ${O}/><path d="M10 9.5H38" fill="none" stroke="#ff9a8f" stroke-width="2.4" stroke-linecap="round"/>`,
};
const SYM = Object.fromEntries(Object.entries(ART).map(([k, a]) => [k, `<svg data-sym="${k}" viewBox="0 0 48 48" role="img" aria-label="${k}">${a}</svg>`]));
const SUITS = [['spades', '#1d1a22', 'M12 2C7 8 2 11 2 16a5 5 0 0 0 9 3L9 23h6l-2-4a5 5 0 0 0 9-3C22 11 17 8 12 2Z'], ['hearts', '#a5131f', 'M12 22C6 16 2 12 2 8a5 5 0 0 1 10-2a5 5 0 0 1 10 2C22 12 18 16 12 22Z'], ['clubs', '#1d1a22', 'M12 2a5 5 0 0 1 3.500 8.500A5 5 0 1 1 13 16l2 7H9l2-7A5 5 0 1 1 8.500 10.500A5 5 0 0 1 12 2Z'], ['diamonds', '#a5131f', 'M12 1L21 12L12 23L3 12Z']];
const face = c => { const [n, col, d] = SUITS[suit]; return `<span style="color:${col}">${RANK(c)}</span><svg data-suit="${n}" viewBox="0 0 24 24" aria-label="${n}"><path fill="${col}" d="${d}"/></svg>`; };
let suit = 0;   // for the look only: hi-lo compares ranks
const REST = ['bell', 'seven', 'bar'];   // what the reels show before a spin: a line that pays nothing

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
  if (tab === 'hilo') { if (card == null) { card = hiloDeal(rng); suit = Math.random() * 4 | 0; } const hi = hiloOdds(card, 'hi'), lo = hiloOdds(card, 'lo');
   return `${wagerRow}<div class="hlg"><div id="hlCard" class="pcard">${face(card)}</div></div><div class="hlb"><button data-a="hi" ${dis || !hi ? 'disabled' : ''}>HIGHER${hi ? ' x' + hi.mult : ''}</button><button data-a="lo" ${dis || !lo ? 'disabled' : ''}>LOWER${lo ? ' x' + lo.mult : ''}</button></div><p class="hln">A tie loses. Cards run A (low) to K (high).</p>`; }
  if (tab === 'slots') return `${wagerRow}<div class="hlg"><div class="reels">${[0, 1, 2].map(i => `<span class="reel" id="hlR${i}">${SYM[REST[i]]}</span>`).join('')}</div></div><div class="hlb"><button data-a="spin" class="go" ${dis}>SPIN</button></div><p class="hln">777 pays x${PAYTABLE.seven}. Three of a kind pays; two cherries return your wager; one returns half.</p>`;
  const o = trainOffer({...p, coins: purse()});
  return `<div class="hlt"><b>LEVEL ${p.level}</b><small>${p.xp} XP into it</small></div><p class="hln">${o.why && !o.cost ? o.why : `Train to level ${o.to} for <b>${o.cost}</b> gold.${o.why ? ' ' + o.why : ''}`}</p><div class="hlb"><button data-a="train" class="go" ${o.why ? 'disabled' : ''}>${o.cost ? 'TRAIN · ' + o.cost : 'TRAINER CLOSED'}</button></div>`;
 }
 function paint(keepMsg) {
  const m = keepMsg ? $('#hlMsg') && $('#hlMsg').textContent : '', c = keepMsg ? $('#hlMsg') && $('#hlMsg').className : '';
  const tabs = mode === 'trainer' ? '' : `<div class="hltabs">${TABS.map(([k, n]) => `<button data-a="tab" data-k="${k}" aria-pressed="${k === tab}">${n}</button>`).join('')}${onBets ? '<button data-a="bets" class="go">BOSS BET</button>' : ''}</div>`;
  inner.innerHTML = `<div class="hlh"><b>${mode === 'trainer' ? 'THE TRAINER' : 'THE BET BOOTH'}</b><span id="hlPurse">GOLD <b>${purse()}</b></span><button data-a="close" aria-label="close">&times;</button></div>
   ${tabs}<div class="hlbody">${body()}</div>${mode === 'games' && tab === 'slots' ? ODDS : ''}<div id="hlMsg" class="${c}">${m || ''}</div><div class="hlback"><button data-a="close">BACK</button></div>`;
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
   else if (a === 'hi' || a === 'lo') { res = hiloPlay(rng, card, a, w); sfx.play('card_deal'); await wait(250); suit = Math.random() * 4 | 0; $('#hlCard').innerHTML = face(res.next); label = 'NEXT: ' + RANK(res.next); card = res.next; }
   else if (a === 'spin') { res = slotsSpin(rng, w); const els = [0, 1, 2].map(i => $('#hlR' + i)); let n = 0;
    const cyc = setInterval(() => { n++; els.forEach((e, i) => { if (n < 8 + i * 5) e.innerHTML = SYM[STRIP[(n * 3 + i * 7) % STRIP.length]]; if (n === 8 + i * 5) sfx.play('reel_stop'); }); sfx.play('reel_tick'); }, 90);
    await wait(90 * 8 + 90 * 10 + 60); clearInterval(cyc); els.forEach((e, i) => e.innerHTML = SYM[res.reels[i]]); label = res.mult ? 'x' + res.mult : 'NO LINE'; }
  } finally { busy = false; }
  if (res.payout) pay(res.payout);
  paint(); if (a === 'heads' || a === 'tails') { const c = $('#hlCoin'); c.textContent = res.face === 'heads' ? 'H' : 'T'; }
  if (a === 'spin') res.reels.forEach((s, i) => $('#hlR' + i).innerHTML = SYM[s]);
  msg(res.won ? `${label} · WIN +${res.payout} (wager ${w})` : `${label} · lost ${w}`, res.won ? 'win' : 'bad'); sfx.play(res.won ? 'casino_win' : 'casino_lose');
  root.dataset.last = JSON.stringify({wager: w, payout: res.payout, purse: purse()});
 }
 root.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.a && !b.disabled) act(b.dataset.a, b).catch(err => { console.error('hall', err); msg('Hall error: ' + err.message, 'bad'); }); });
 // while the hall is open the lobby's walking keys are the hall's: Esc closes it first, the rest do not move the avatar behind it
 addEventListener('keydown', e => { if (root.hidden || e.target.tagName === 'INPUT') return; if (e.code === 'Escape') { close(); e.preventDefault(); } e.stopImmediatePropagation(); }, true);
 new MutationObserver(() => { if ($('#lobby').hidden && !root.hidden) close(); }).observe($('#lobby'), {attributes: true, attributeFilter: ['hidden']});
 return {open, close, get open_() { return !root.hidden; }, get tab() { return tab; }, get mode() { return mode; }};
}
