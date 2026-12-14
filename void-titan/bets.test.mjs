// pit-bets: the maths of the five bets, the wallet moving by exactly the payout, the crowd's favour rules, and the tracker on real sim fights.
import {BET_ORDER, PIT_STAKES, TIMES, COMBOS, STAKE_STEP, multiplier, stakeCap, nudgeStake, makeSlip, slipTotal, settle, holds, createTracker, createFavour, FAVOUR, callLine, CALLS, threatOf, COMBO_GAP, heroFrac, xpSegments, heroGain, heroGainText, heroProgressText, noteLevel, gainWords} from './bets.js';
import {newProfile} from './progress.js';
import {Save, SAVE_KEY} from './save.js';
import {BOSSES, newState, addHero, step, snapshot, cpuInput, pickBoss} from './sim.js';
import {createWallet, STARTER_COINS} from './wallet.js';
// a purse as plain data for the pure maths below (the real coins live in save.js's wallet; see the adapter test)
const purse0 = () => ({...newProfile(), coins: STARTER_COINS}); const addCoins = (p, n) => { if (!Number.isInteger(n)) throw new Error('whole coins'); if (p.coins + n < 0) throw new Error('overdraft'); return {...p, coins: p.coins + n}; };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } }; const throws = (f, m) => { let e = null; try { f(); } catch (x) { e = x; } ok(e, m + ' (should throw)'); };

// odds: harder boss pays more, a higher level pays less, every table entry exists, and a missing one is an error
for (const t of BET_ORDER) {
 const ps = t === 'fast' ? TIMES : t === 'combo' ? COMBOS : [null];
 for (const p of ps) {
  let prev = 0; for (let st = 1; st <= 5; st++) { const m = multiplier(t, p, st, 1); ok(m >= prev, `${t} ${p}: stars ${st} pays no less than ${st - 1}`); prev = m; }
  ok(multiplier(t, p, 3, 1) > multiplier(t, p, 3, 40), `${t} ${p}: level 1 pays more than level 40`); ok(multiplier(t, p, 1, 50) >= 1.1, `${t} ${p}: never pays below 1.1`);
  ok(Math.abs(multiplier(t, p, 2, 7) * 20 - Math.round(multiplier(t, p, 2, 7) * 20)) < 1e-9, `${t} ${p}: odds are in 0.05 steps`);
 }
}
for (let i = 1; i < TIMES.length; i++) ok(multiplier('fast', TIMES[i - 1], 2, 1) > multiplier('fast', TIMES[i], 2, 1), 'a tighter clock pays more');
for (let i = 1; i < COMBOS.length; i++) ok(multiplier('combo', COMBOS[i], 2, 1) > multiplier('combo', COMBOS[i - 1], 2, 1), 'a longer string pays more');
throws(() => multiplier('fast', 77, 1, 1), 'an odds entry that does not exist'); throws(() => multiplier('nope', null, 1, 1), 'an unknown bet'); throws(() => multiplier('win', null, 0, 1), 'stars 0');
ok(multiplier('win', null, 1, 1) === 1.5 && multiplier('win', null, 5, 1) === 2.2, 'WIN pays 1.5 at 1 star / level 1 (1.5 x 0.9 x 1.12 = 1.512) and 2.2 at 5 stars: ' + multiplier('win', null, 5, 1));

// settlement: each bet type, won and lost, at its boundary
const R = (o) => ({win: true, el: 50, deaths: 0, topCombo: 20, finisher: true, ...o});
const one = (type, param, stake = 40) => ({bets: [{type, param, stake, mult: 2.5}]});
const pays = (type, param, res) => settle(one(type, param), res).payout;
ok(pays('win', null, R()) === 100, 'WIN pays floor(40 x 2.5)'); ok(pays('win', null, R({win: false})) === 0, 'WIN loses on a defeat');
ok(pays('fast', 60, R({el: 59.9})) === 100, 'under 60 s wins at 59.9'); ok(pays('fast', 60, R({el: 60})) === 0, 'exactly 60 s is not under 60'); ok(pays('fast', 60, R({el: 10, win: false})) === 0, 'a fast LOSS is not a win under');
ok(pays('clean', null, R()) === 100, 'NO DEATHS wins with 0 deaths'); ok(pays('clean', null, R({deaths: 1})) === 0, 'NO DEATHS loses with 1 death'); ok(pays('clean', null, R({win: false})) === 0, 'NO DEATHS needs the win');
ok(pays('combo', 30, R({topCombo: 30})) === 100, 'TOP COMBO 30 wins at exactly 30'); ok(pays('combo', 30, R({topCombo: 29})) === 0, 'TOP COMBO loses at 29'); ok(pays('combo', 30, R({topCombo: 45, win: false})) === 100, 'TOP COMBO pays even in a defeat');
ok(pays('finisher', null, R()) === 100, 'FINISHER wins'); ok(pays('finisher', null, R({finisher: false})) === 0, 'FINISHER loses without the blow'); ok(pays('finisher', null, R({win: false, finisher: true})) === 0, 'FINISHER needs the win');
{ const sl = {bets: [{type: 'win', param: null, stake: 10, mult: 1.55}, {type: 'combo', param: 15, stake: 25, mult: 1.4}, {type: 'clean', param: null, stake: 7, mult: 2.2}]};
 const o = settle(sl, R({deaths: 2, topCombo: 16})); ok(o.rows.map(r => r.payout).join() === '15,35,0', 'floors per bet: ' + o.rows.map(r => r.payout)); ok(o.payout === 50 && o.staked === 42 && o.net === 8, 'totals ' + JSON.stringify([o.payout, o.staked, o.net])); }
throws(() => holds({type: 'zzz'}, R()), 'holds on an unknown bet');

// the wallet moves by exactly the payout: stake leaves at placing, the payout comes back at settling, nothing else
for (const res of [R(), R({win: false, deaths: 3, topCombo: 4, finisher: false}), R({el: 20, topCombo: 31, finisher: false})]) {
 const sl = makeSlip([{type: 'win', stake: 30}, {type: 'fast', param: 45, stake: 20}, {type: 'combo', param: 30, stake: 10}, {type: 'clean', stake: 0}], 3, 12);
 ok(sl.bets.length === 3, 'a zero stake is not on the slip'); let p = purse0(); const w0 = p.coins;
 p = addCoins(p, -slipTotal(sl)); ok(p.coins === w0 - 60, 'the stake left the wallet'); const o = settle(sl, res); p = addCoins(p, o.payout);
 ok(p.coins === w0 + o.net, 'wallet = start + net (' + p.coins + ' vs ' + (w0 + o.net) + ')'); ok(p.coins === w0 - 60 + o.payout, 'wallet changed by exactly the payout');
}
throws(() => addCoins(purse0(), -STARTER_COINS - 1), 'a stake the wallet cannot cover'); throws(() => addCoins(purse0(), 1.5), 'fractional coins');
const q = purse0(); const before = JSON.stringify(q); addCoins(q, 5); ok(JSON.stringify(q) === before, 'addCoins never mutates');

// stake chips: steps, the cap at the wallet, MAX is the exact remainder (not a multiple of the step), 2a: can't afford -> capped
ok(stakeCap(100, 0) === 100 && stakeCap(100, 60) === 40 && stakeCap(100, 100) === 0 && stakeCap(100, 130) === 0, 'stakeCap');
ok(nudgeStake(0, 1, 100) === STAKE_STEP && nudgeStake(10, -1, 100) === 0 && nudgeStake(0, -1, 100) === 0, 'chips step and floor at 0');
ok(nudgeStake(95, 1, 99) === 99 && nudgeStake(99, 1, 99) === 99, 'the last chip goes to the cap exactly'); ok(nudgeStake(0, 1, 4) === 4, 'a cap under one chip is still reachable'); ok(nudgeStake(0, 1, 0) === 0, 'a cap of 0 stakes nothing');
ok(threatOf(1) === 'LIGHT' && threatOf(5) === 'DEADLY' && threatOf(9) === 'DEADLY', 'threat labels');

// the crowd's favour: style raises it, passivity lowers it, a throw at the top, the heal when someone is hurt
{ const F = createFavour(), v0 = F.v; F.event(['hit']); ok(F.v === v0 + FAVOUR.hit, 'a hit raises favour'); F.event(['team']); ok(F.v === v0 + FAVOUR.hit + FAVOUR.team, 'a team move raises it more');
 F.event(['counter', 'juggle', 'string']); ok(F.v > v0 + 40, 'counters, juggles and strings raise it'); const v1 = F.v; F.event(['down']); ok(F.v === v1 + FAVOUR.down && FAVOUR.down < 0, 'a hero going down costs favour'); F.event(['hurt', 'kill', 'nothing']); ok(F.v === v1 + FAVOUR.down, 'events with no value change nothing');
 const G = createFavour(); G.v = 60; G.idle = 0; for (let i = 0; i < 60; i++) G.tick(1 / 60, 1); ok(G.v === 60, 'a second of action loses nothing'); for (let i = 0; i < 60 * 4; i++) G.tick(1 / 60, 1); ok(G.v < 60 && G.v > 40, 'passivity bleeds slowly at first: ' + G.v.toFixed(1)); const g1 = G.v; for (let i = 0; i < 60 * 3; i++) G.tick(1 / 60, 1); ok(g1 - G.v > 20, 'and faster once it is long');
 const H = createFavour(); H.cd = 0; H.v = 99; H.event(['hit']); ok(H.v <= 100, 'favour tops out at 100'); ok(H.tick(1 / 60, 1) === 'pouch', 'a healthy team gets a coin pouch'); ok(H.v === FAVOUR.afterThrow && H.throws === 1, 'the throw spends the favour');
 H.v = 99; ok(H.tick(1 / 60, 1) === null, 'no second throw inside the cooldown'); H.cd = 0; H.v = 99; ok(H.tick(1 / 60, 0.3) === 'heal', 'a hurt hero gets a health pickup'); const L = createFavour(); L.v = 0; L.event(['down']); ok(L.v === 0, 'favour never goes below 0'); }

// the wallet adapter (the one place coins move): a thin layer over save.js's wallet, one save, the starter purse granted once, an overdraft refused
{ const m = new Map(); const st = {getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v))}; const sv = new Save(st, () => 5000); sv.load();
 const W = createWallet({save: sv, wallet: sv.wallet});
 ok(W.get() === 0 && W.ready(), 'a fresh save holds nothing until the starter purse'); ok(sv.isFresh(), 'fresh before the grant');
 ok(W.grantStarter() === true && W.get() === STARTER_COINS && sv.wallet.get() === STARTER_COINS, 'the starter purse is granted once, into the save wallet'); ok(sv.isFresh() && sv.data.wallet.earned === 0, 'the grant is not earnings and a fresh save stays fresh');
 ok(JSON.parse(m.get(SAVE_KEY)).wallet.starter === true && JSON.parse(m.get(SAVE_KEY)).wallet.coins === STARTER_COINS, 'the grant is recorded in the save and saved at once'); ok([...m.keys()].join() === SAVE_KEY, 'no localStorage key but brp-save');
 ok(W.grantStarter() === false && W.get() === STARTER_COINS, 'never granted twice');
 ok(W.spend(30, 'test') === 70 && W.get() === 70 && JSON.parse(m.get(SAVE_KEY)).wallet.coins === 70, 'spend leaves the wallet and is saved'); ok(W.add(50, 'test') === 120 && JSON.parse(m.get(SAVE_KEY)).wallet.coins === 120, 'add is saved at once');
 throws(() => W.spend(121, 'test'), 'an overdraft'); ok(W.get() === 120, 'a refused spend changes nothing'); throws(() => W.add(-1, 'x'), 'a negative add'); throws(() => W.spend(1.5, 'x'), 'a fractional spend'); ok(W.add(0, 'x') === 120 && W.spend(0, 'x') === 120, '0 is a no-op');
 ok(sv.data.wallet.earned === 50 && sv.data.wallet.spent === 30, 'the save counts earned and spent');
 { const m3 = new Map(); const s3 = new Save({getItem: k => m3.has(k) ? m3.get(k) : null, setItem: (k, v) => m3.set(k, String(v))}, () => 7); s3.load(); s3.wallet.add(5, 'pickup'); const W3 = createWallet({save: s3, wallet: s3.wallet});
 ok(W3.grantStarter() === false && W3.get() === 5 && s3.data.wallet.starter === true, 'a wallet that already held coins is marked and gets no second purse'); }
 const m2 = new Map([[SAVE_KEY, '{broken']]); const bad = new Save({getItem: k => m2.get(k) ?? null, setItem() { throw new Error('no'); }}, () => 1); bad.load(); const B = createWallet({save: bad, wallet: bad.wallet}); ok(!B.ready() && B.grantStarter() === false, 'an unreadable save is not ready and gets no grant (nothing is overwritten)'); }

// the tracker on synthetic snapshots: hits, strings broken by a pause and by being hit, deaths, the finisher
const snap = (hp, o = {}) => ({el: o.el || 0, tm: o.tm || 0, ph: 'play', win: null, b: {hp, max: 1000}, h: [{id: 1, hp: o.hp ?? 100, down: !!o.down, act: o.act === undefined ? {k: 'atk', v: 0} : o.act}]});
{ const T = createTracker([1]); let hp = 1000; T.feed(snap(hp), 1 / 60);
 for (let i = 0; i < 12; i++) { hp -= 10; T.feed(snap(hp), 0.2); } ok(T.combo === 12 && T.topCombo === 12, 'twelve quick hits make a string of 12, got ' + T.topCombo);
 T.feed(snap(hp), COMBO_GAP + 0.1); ok(T.combo === 0 && T.topCombo === 12, 'a pause breaks the string, the top stays'); hp -= 10; T.feed(snap(hp), 0.2); hp -= 10; T.feed(snap(hp, {hp: 90}), 0.1); ok(T.combo === 0, 'being hit in the same frame as your hit breaks the string');
 hp -= 10; T.feed(snap(hp), 0.2); T.feed(snap(hp, {hp: 70}), 0.2); ok(T.combo === 0 && T.ev.includes('hurt'), 'being hit breaks the string'); hp -= 0.5; T.feed(snap(hp), 0.2); ok(!T.ev.includes('hit'), 'a burn tick under the hit threshold is not a hit');
 const U = createTracker([1]); U.feed(snap(500, {act: null}), 0.1); U.feed(snap(400, {act: null}), 0.1); ok(U.hits === 0, 'damage with none of your heroes acting is a teammate or a burn, not yours');
 const D = createTracker([1]); D.feed(snap(500), .1); D.feed(snap(500, {down: true}), .1); D.feed(snap(500, {down: true}), .1); ok(D.deaths === 1, 'a hero going down is one death, not one per frame'); D.feed(snap(500, {down: false}), .1); D.feed(snap(500, {down: true}), .1); ok(D.deaths === 2, 'going down again after a revive is a second death');
 const E1 = createTracker([1]); E1.feed(snap(30, {act: {k: 'atk', v: 2}}), .1); E1.feed(snap(0, {act: {k: 'atk', v: 2}}), .1); ok(E1.finisher && E1.result({win: true, el: 5}).finisher, 'a heavy landing the last blow is a finisher');
 const E2 = createTracker([1]); E2.feed(snap(30, {act: {k: 'atk', v: 0}}), .1); E2.feed(snap(0, {act: {k: 'atk', v: 0}}), .1); ok(!E2.finisher, 'a light jab landing the last blow is not');
 const E3 = createTracker([1]); E3.feed(snap(30, {act: {k: 'cast', v: 0}}), .1); E3.feed(snap(0, {act: {k: 'cast', v: 0}}), .1); ok(E3.finisher, 'a special landing the last blow is a finisher'); }
for (const k of Object.keys(CALLS)) { ok(CALLS[k].length >= 1 && CALLS[k].every(l => l.length > 3), 'announcer has lines for ' + k); ok(callLine(k, 0) !== callLine(k, 1) || CALLS[k].length === 1, 'consecutive calls differ for ' + k); }
throws(() => callLine('zzz', 0), 'an announcer call that does not exist');

// the tracker on REAL sim fights (CPU heroes; the first is "ours"): a won fight, and a lost one where the team is struck down
const DT = 1 / 60; const fight = (bossId, n, kill) => {
 const S = newState({pace: 1}), ids = []; for (let i = 0; i < n; i++) ids.push(addHero(S, {ch: i * 3, cpu: true}).id); pickBoss(S, bossId); const T = createTracker(ids);
 let t = 0; while (S.phase === 'play' && t < 300) { const inp = {}; for (const h of S.heroes) inp[h.id] = cpuInput(S, h, DT); step(S, DT, inp); S.fx.length = 0; t += DT; if (kill && t > 6) S.heroes.forEach(h => { h.hp = 0; h.down = true; h.downT = 0; h.revive = 0; }); T.feed(snapshot(S), DT); }
 return {S, T, res: T.result(snapshot(S))}; };
{ const w = fight('champion', 3, false); ok(w.res.win && w.res.el > 5, 'a CPU trio wins vs the Cosmic Champion'); ok(w.res.topCombo >= 5 && w.T.hits >= w.res.topCombo, 'real fight: a string of ' + w.res.topCombo + ' from ' + w.T.hits + ' hits');
 const s = settle(makeSlip([{type: 'win', stake: 10}, {type: 'fast', param: 90, stake: 10}, {type: 'combo', param: 15, stake: 10}], 1, 1), w.res); ok(s.rows[0].won && s.rows[1].won === (w.res.el < 90), 'settles a real win');
 const l = fight('vharaxis', 2, true); ok(!l.res.win && l.res.deaths === 2, 'a struck-down team: 2 deaths, no win (got ' + JSON.stringify(l.res) + ')');
 const sl = settle(makeSlip([{type: 'win', stake: 10}, {type: 'clean', stake: 10}], 4, 1), l.res); ok(sl.payout === 0 && sl.net === -20, 'a lost fight pays nothing, the stake is gone'); }

// per-hero XP bars: segments fill in order, a level-up ends a segment at 1 and the next starts at 0
ok(heroFrac(1, 0) === 0 && heroFrac(1, 60) === 0.5 && heroFrac(2, 120) === 0 && heroFrac(10, 99999) === 1, 'heroFrac');
{ const g = xpSegments({lv: 1, xp: 0}, {lv: 1, xp: 60}); ok(g.length === 1 && g[0].a === 0 && g[0].b === 0.5 && g[0].up === null, 'no level: one segment 0 -> 0.5');
 const h = xpSegments({lv: 1, xp: 60}, {lv: 3, xp: 390}); ok(h.length === 3 && h[0].a === 0.5 && h[0].b === 1 && h[0].up === 2 && h[1].a === 0 && h[1].b === 1 && h[1].up === 3 && h[2].a === 0 && h[2].b === 0.375 && h[2].up === null, 'two level-ups: ' + JSON.stringify(h));
 ok(xpSegments({lv: 10, xp: 3440}, {lv: 10, xp: 3600}).length === 1, 'the top level is one full segment'); throws(() => xpSegments({lv: 2, xp: 200}, {lv: 1, xp: 50}), 'a hero cannot lose XP'); }
{ ok(heroGain({lv: 1, xp: 0}, {lv: 1, xp: 61.6}) === 62 && heroGain({lv: 3, xp: 400}, {lv: 3, xp: 400}) === 0, 'end-hero-bar-blank: the XP of this fight only');
 ok(heroGainText(62) === '+62 XP' && heroGainText(0) === '+0 XP', 'end-hero-bar-blank: the row text'); }
ok(heroProgressText(1, 0) === '0 / 120 XP' && heroProgressText(2, 133) === '13 / 180 XP' && heroProgressText(1, 119.6) === '119 / 120 XP' && heroProgressText(10, 3600) === 'MAX', 'end-hero-xp-numbers: progress inside the level, never full early, MAX at the top');
// end-hero-level-gain
{ const r = {}, step = (lv, maxHp, mm) => noteLevel(r, {lv, maxHp, mm});
 step(1, 100, 40); step(1, 190, 80);                       // a shop buy: no level, not counted
 step(2, 197, 86); step(2, 200, 86); step(4, 214, 98);     // one level, a talent rise, then two levels at once
 ok(r.hp === 21 && r.mana === 18, 'end-hero-level-gain: only what levels gave, summed: ' + r.hp + ' ' + r.mana);
 ok(gainWords(21, 18) === '+21 HP +18 MANA' && gainWords(7, 0) === '+7 HP' && gainWords(0, 0) === '', 'end-hero-level-gain: the words'); }
console.log(fails ? `FAIL bets.test: ${fails}` : 'PASS bets.test: odds, settlement for all 5 bets, wallet = payout exactly, stake chips, favour rules, tracker on real fights');
process.exit(fails ? 1 : 0);
