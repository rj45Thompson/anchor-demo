import {trainOnce, WAGER, clampWager, nudgeWager, FLIP_PAYS, coinFlip, hiloOdds, hiloPlay, HILO_RTP, STRIP, PAYTABLE, slotsPay, slotsSpin, slotsReturn, trainCost, trainOffer, TRAIN_CAP, trainTotalToCap} from './hall.js';
import {newProfile, addXp, xpToNext, LEVEL_CAP} from './progress.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } }; const throws = (f, m) => { let e = null; try { f(); } catch (x) { e = x; } ok(e, m + ' (should throw)'); };
const newProfile0 = newProfile; const purse0 = () => ({...newProfile0(), coins: 100}); const addCoins = (p, n) => { if (p.coins + n < 0) throw new Error('overdraft'); return {...p, coins: p.coins + n}; };
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

// the wager clamp
ok(clampWager(1, 500) === 5, 'under the minimum goes up to it'); ok(clampWager(9999, 5000) === WAGER.max, 'over the maximum goes down'); ok(clampWager(80, 30) === 30, 'never more than the purse (30 is a step)');
ok(clampWager(80, 33) === 30, 'a purse of 33 clamps to 30, a whole step'); ok(clampWager(80, 4) === 0 && clampWager(80, 0) === 0, 'a purse under the minimum cannot play'); ok(clampWager(47, 500) === 45, 'steps of 5');
ok(nudgeWager(5, -1, 100) === 5 && nudgeWager(200, 1, 1000) === 200 && nudgeWager(10, 1, 100) === 15, 'chips stay inside the clamp'); throws(() => clampWager(NaN, 10), 'a wager that is not a number');
for (let w = 0; w <= 400; w += 7) for (let want = 0; want <= 300; want += 11) { const c = clampWager(want, w); ok(c === 0 || (c >= WAGER.min && c <= Math.min(w, WAGER.max) && c % WAGER.step === 0), `clamp(${want},${w}) = ${c}`); }

// coin flip: even odds, a win pays floor(1.9 x), the exact return is 0.95
ok(coinFlip(seq(.2), 'heads', 100).won && coinFlip(seq(.2), 'heads', 100).payout === 190, 'heads wins 190 on 100'); ok(!coinFlip(seq(.7), 'heads', 100).won && coinFlip(seq(.7), 'heads', 100).payout === 0, 'tails loses a heads guess');
ok(coinFlip(seq(.7), 'tails', 35).payout === 66, 'floor(35 x 1.9) = 66'); throws(() => coinFlip(seq(.1), 'edge', 10), 'a guess that is not a face'); ok(FLIP_PAYS / 2 === 0.95, 'coin flip returns 95 %');

// hi-lo: exact odds by enumeration; the return never beats the hall's cut and the multiplier is a floor in 0.05 steps
for (let card = 1; card <= 13; card++) for (const g of ['hi', 'lo']) {
 const o = hiloOdds(card, g); const ways = g === 'hi' ? 13 - card : card - 1;
 if (ways === 0) { ok(o === null, `${g} on ${card} is not offered`); continue; }
 ok(o.ways === ways, `${g} on ${card} has ${ways} ways`); const rtp = o.mult * ways / 13; ok(rtp <= HILO_RTP + 1e-9 && rtp > HILO_RTP - 0.05 * ways / 13 - 1e-9, `${g} on ${card}: return ${rtp.toFixed(3)} sits just under ${HILO_RTP}`);
 let w = 0; for (let n = 1; n <= 13; n++) if (g === 'hi' ? n > card : n < card) w++; ok(w === ways, 'enumerated ways match');
}
ok(hiloPlay(seq((8 - 1) / 13 + .001), 7, 'hi', 100).won === true && hiloPlay(seq(6 / 13 + .001), 7, 'hi', 100).next === 7 && !hiloPlay(seq(6 / 13 + .001), 7, 'hi', 100).won, 'a tie loses'); throws(() => hiloPlay(seq(.5), 13, 'hi', 10), 'cannot bet higher than a king'); throws(() => hiloOdds(14, 'hi'), 'card 14');
{ const o = hiloOdds(7, 'hi'); ok(o.mult === 2.05 && hiloPlay(seq(.99), 7, 'hi', 40).payout === 82, 'hi on a 7: 6/13 pays x2.05 (0.95 x 13 / 6 = 2.058 -> 2.05): ' + o.mult); }

// slots: the paytable is the whole story, so its exact return is enumerated and held to a band
ok(STRIP.length === 10, 'ten stops'); const rtp = slotsReturn(); ok(rtp > 0.9 && rtp < 0.97, 'slots return ' + rtp.toFixed(4) + ' is between 90 % and 97 %');
ok(slotsPay(['seven', 'seven', 'seven']) === 40 && slotsPay(['cherry', 'cherry', 'cherry']) === 4 && slotsPay(['cherry', 'cherry', 'bell']) === 1 && slotsPay(['cherry', 'bar', 'bell']) === .5 && slotsPay(['bar', 'bell', 'gem']) === 0, 'the paytable');
ok(slotsPay(['cherry', 'bell', 'cherry']) === 1, 'two cherries anywhere'); throws(() => slotsPay(['x', 'x', 'x']), 'an unknown symbol'); throws(() => slotsPay(['bell', 'bell']), 'two reels');
{ const s = slotsSpin(seq(.99, .99, .99), 20); ok(s.reels.join() === 'seven,seven,seven' && s.payout === 800, '777 pays 40x'); const m = slotsSpin(seq(0, 0, .65), 20); ok(m.reels.join() === 'cherry,cherry,bar' && m.payout === 20, 'two cherries on 20 pay 20 back'); }
{ let seed = 12345; const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296; let staked = 0, back = 0; for (let i = 0; i < 200000; i++) { staked += 10; back += slotsSpin(rng, 10).payout; } ok(Math.abs(back / staked - rtp) < 0.02, 'simulated return ' + (back / staked).toFixed(3) + ' matches the enumerated ' + rtp.toFixed(3)); }

// the wallet: a hall play moves the purse by exactly (payout - wager)
{ let p = purse0(); const w0 = p.coins; p = addCoins(p, -20); const s = slotsSpin(seq(0, 0, 0), 20); p = addCoins(p, s.payout); ok(p.coins === w0 - 20 + s.payout && s.payout === 80, 'wallet = start - wager + payout (three cherries pay 4x)'); }

// the trainer: priced by the XP a level takes, closed at TRAIN_CAP, and it moves the same profile the fights do
ok(trainCost(1) === 180 && trainCost(2) === Math.round(xpToNext(2) * 1.5), 'level 1 -> 2 costs 180'); for (let l = 1; l < LEVEL_CAP; l++) ok(trainCost(l + 1) > trainCost(l), 'each level costs more than the last: ' + l);
throws(() => trainCost(0), 'level 0'); const poor = purse0(); ok(trainOffer(poor).why && trainOffer(poor).cost === 180, 'a starter purse cannot afford it, and says how many coins short'); ok(/80 more coins/.test(trainOffer(poor).why), 'short by 80: ' + trainOffer(poor).why);
ok(!trainOffer({...poor, coins: 180}).why && trainOffer({...poor, coins: 180}).to === 2, 'with 180 coins level 2 is offered'); ok(/only takes you to level 12/.test(trainOffer({...poor, level: TRAIN_CAP}).why), 'closed at the cap with the reason'); ok(/top level/.test(trainOffer({...poor, level: LEVEL_CAP}).why), 'closed at the top');
{ // buying a level = coins out, one level up with the bar empty, fights untouched
 let p = {...purse0(), coins: 1000, xp: 50}; const r = trainOnce(p); ok(r.profile.level === 2 && r.profile.xp === 0 && r.profile.coins === 820 && r.profile.fights === p.fights, 'one level, the purse paid 180, no fight counted');
 ok(r.profile.total === p.total + 70, 'the XP it replaces (120 - 50) is added to the lifetime total'); ok(p.level === 1 && p.coins === 1000, 'trainOnce never mutates');
 throws(() => trainOnce({...purse0(), coins: 100}), 'cannot afford it'); throws(() => trainOnce({...newProfile(), level: TRAIN_CAP, coins: 99999}), 'past the cap');
 let q = {...purse0(), coins: 99999}; let n = 0; while (!trainOffer(q).why) { q = trainOnce(q).profile; n++; } ok(q.level === TRAIN_CAP && n === TRAIN_CAP - 1, 'the trainer stops at the cap after ' + n + ' purchases'); }
{ const t = trainTotalToCap(); let xp = 0; for (let l = 1; l < TRAIN_CAP; l++) xp += xpToNext(l); let rest = 0; for (let l = TRAIN_CAP; l < LEVEL_CAP; l++) rest += xpToNext(l);
 ok(rest / (rest + xp) > 0.97, `fights still earn ${(100 * rest / (rest + xp)).toFixed(1)} % of the XP road`); console.log(`trainer: levels 1..${TRAIN_CAP} cost ${t} coins in all (${xp} XP of ${xp + rest} XP, ${(100 * xp / (xp + rest)).toFixed(1)} % of the road); level costs ${Array.from({length: TRAIN_CAP - 1}, (_, i) => trainCost(i + 1)).join(', ')}`); }
console.log(fails ? `FAIL hall.test: ${fails}` : 'PASS hall.test: wager clamp, coin flip, hi-lo odds by enumeration, slots return, trainer price table, wallet = payout exactly');
process.exit(fails ? 1 : 0);
