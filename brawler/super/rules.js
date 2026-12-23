// Close-up boxing super: the rules, no DOM, no clock of its own. All times are seconds on the AUDIO clock.
// A duel is a list of punch slots. For each slot the foe shows a TELL, then commits to a GUARD; you throw a punch on the beat.
export const GUARDS = ['HIGH', 'BODY', 'PARRY'];
export const TYPES = ['STRAIGHT', 'HOOK', 'BODY'];
// type x hand -> usual gym numbers (1 jab 2 cross 3 lead hook 4 rear hook 5 lead uppercut/body 6 rear uppercut/body)
export const NUMBER = {STRAIGHT: {L: 1, R: 2}, HOOK: {L: 3, R: 4}, BODY: {L: 5, R: 6}};
// rock-paper-scissors: WIN connects clean, STOP is blocked, GLANCE connects for little
export const MATRIX = {STRAIGHT: {BODY: 'WIN', PARRY: 'STOP', HIGH: 'GLANCE'}, HOOK: {PARRY: 'WIN', HIGH: 'STOP', BODY: 'GLANCE'}, BODY: {HIGH: 'WIN', BODY: 'STOP', PARRY: 'GLANCE'}};
export const COUNTER_OF = {BODY: 'STRAIGHT', PARRY: 'HOOK', HIGH: 'BODY'};   // the punch that beats each guard
// real combinations a coach calls (sources in SUDS_SUPER_NOTES.md). A bonus opens only for a 3-punch prefix of a listed six.
export const THREES = ['1-2-3', '1-2-5', '5-6-3', '1-2-6', '1-6-3', '3-4-3', '1-1-2', '1-2-1'];
export const SIXES = ['1-2-3-2-1-2', '1-2-3-2-5-6', '1-6-3-2-1-2', '1-6-3-2-3-2', '1-2-5-2-3-2', '5-6-3-4-3-2', '1-1-2-3-2-1', '1-2-1-2-3-2'];
export const WIN_DEALT = 55;   // net = dealt - takenW * taken must reach this
export const net = (d) => d.dealt - CFG.takenW * d.taken + (CFG.throwBonus[throwOf(d)] || 0);   // a super counts as won when you deal this much and are still up
export const GRADE = {perfect: 0.06, good: 0.14, late: 0.26};   // seconds from the beat
export const GRADE_MUL = {perfect: 1.25, good: 1.0, late: 0.6, miss: 0};
export const CFG = {
  stamina: 100, cost: {normal: 18, POWER: 28, RECOVER: 8}, regen: {normal: 0, POWER: 0, RECOVER: 14}, powerTradeP: 0.4, powerTradeMul: 0.8,
  dmg: 20, powerMul: 1.6, recoverMul: 0.85, tiredBelow: 20, tiredMul: 0.6,
  glance: 0.55, counterDmg: 16, counterP: {normal: 0.65, POWER: 0.95, RECOVER: 0.25},
  throwBonus: {WALL: 24, FAR: 36}, afterPowerWin: 0.3, openingP: 0.6, takenW: 1.5, winNet: 68, shortTellMul: 0.7, tellLead: 0.6, beat: 0.7142857, powerDelay: 0.5, recoverDelay: -0.12, lastChanceHp: 0.25, lastChanceWin: 1.5, lastChanceMul: 1.5,
};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const gradeOf = (err, win = 1) => err <= GRADE.perfect * win ? 'perfect' : err <= GRADE.good * win ? 'good' : err <= GRADE.late * win ? 'late' : 'miss';
export const verdict = (type, guard) => MATRIX[type][guard];
export const beatTime = (t0, beat, k) => t0 + k * beat;   // slot k lands on the k-th beat after the super starts; the audio clock owns t0

// the foe's tell for a slot: harder foes (fake 0..0.5) sometimes show one guard first and commit to another (the tell has a 'late' shift)
export function foeSlot(r, level = 0.3, last = null, d = null) {
  let guard = GUARDS[Math.floor(r() * 3)];
  if (last && r() < 0.3) guard = last;   // streaks happen, so a guesser can not rely on "never twice"
  const fake = r() < level * 0.5;
  const shows = fake ? GUARDS[(GUARDS.indexOf(guard) + 1 + Math.floor(r() * 2)) % 3] : guard;
  // a fake shows the wrong pose first, then the true pose is visible for the last 0.15 s before the beat: readable by someone who waits
  const tl = CFG.tellLead * (d && d.shortTell ? CFG.shortTellMul : 1);
  return {guard, shows, fake, tellLead: tl, tellAt: -tl, fixAt: fake ? -0.45 : null};
}

export function newDuel(o = {}) {
  return {hp: o.hp ?? 40, foeHp: o.foeHp ?? 200, hp0: o.hp ?? 40, stamina: CFG.stamina, level: o.level ?? 0.3, r: o.r || rng(o.seed ?? 1),
    punches: [], chain: [], bonus: false, done: false, lastChanceUsed: false, lastChance: false, log: [], slot: 0, outcome: null, last: null, dealt: 0, taken: 0};
}
const key = (a) => a.join('-');
const TYPE_OF = {1: 'STRAIGHT', 2: 'STRAIGHT', 3: 'HOOK', 4: 'HOOK', 5: 'BODY', 6: 'BODY'};
const GUARD_BEATEN_BY = {STRAIGHT: 'BODY', HOOK: 'PARRY', BODY: 'HIGH'};
// numbers a coach could call next after this chain (from the listed combinations)
export function nextNumbers(chain) {
  const k = chain.join('-'), out = new Set();
  for (const c of (chain.length < 3 ? THREES.concat(SIXES) : SIXES)) if (chain.length === 0 || c.startsWith(k + '-') && c.split('-').length > chain.length) out.add(+c.split('-')[chain.length]);
  return [...out];
}
// a hurt foe leaves an opening that fits a real combination (p = 0.6), so reading him well can open the six
export function startSlot(d) {
  const s = foeSlot(d.r, d.level, d.last, d);
  const lastEv = d.punches[d.punches.length - 1];
  if (lastEv && lastEv.verdict === 'WIN' && d.r() < CFG.openingP) {
    const nx = nextNumbers(d.chain);
    if (nx.length) { const n = nx[Math.floor(d.r() * nx.length)]; s.guard = GUARD_BEATEN_BY[TYPE_OF[n]]; s.shows = s.guard; s.fake = false; s.fixAt = null; s.opening = true; }
  }
  d.cur = s; d.last = s.guard; return s;
}

// throw: {type, hand, err (seconds off the beat), mode: 'POWER'|'RECOVER'|null}. returns what happened (events for picture and sound).
export function throwPunch(d, p) {
  const s = d.cur || startSlot(d);
  const mode = p.mode || 'normal';
  const lc = d.lastChance;
  const mode0 = p.mode || 'normal';
  const wmul = (lc ? CFG.lastChanceWin : 1) * (d.prevPower && mode0 !== 'RECOVER' ? CFG.afterPowerWin : 1);   // after planted feet the next window is half as wide unless you recovered
  const grade = p.type ? gradeOf(Math.abs(p.err), wmul) : 'miss';
  const num = p.type ? NUMBER[p.type][p.hand || 'L'] : 0;
  const ev = {slot: d.slot, num, type: p.type, grade, mode, guard: s.guard, fake: s.fake, verdict: null, dmg: 0, counter: 0, slow: false, tired: d.stamina < CFG.tiredBelow, delay: CFG.beat};
  d.stamina = Math.max(0, Math.min(CFG.stamina, d.stamina - CFG.cost[mode] + CFG.regen[mode]));
  if (grade === 'miss') { ev.verdict = 'WHIFF'; }
  else ev.verdict = verdict(p.type, s.guard);
  let m = GRADE_MUL[grade] * (mode === 'POWER' ? CFG.powerMul : mode === 'RECOVER' ? CFG.recoverMul : 1) * (ev.tired ? CFG.tiredMul : 1) * (lc ? CFG.lastChanceMul : 1);
  if (ev.verdict === 'WIN') ev.dmg = CFG.dmg * m;
  else if (ev.verdict === 'GLANCE') ev.dmg = CFG.dmg * m * CFG.glance;
  ev.slow = ev.verdict === 'WIN';   // only a clean connect gets the slow end, so a block is felt before it is seen
  ev.dmg = Math.round(ev.dmg * 10) / 10;
  d.foeHp = Math.max(0, d.foeHp - ev.dmg); d.dealt += ev.dmg;
  if (mode === 'POWER') ev.delay += CFG.powerDelay; else if (mode === 'RECOVER') ev.delay += CFG.recoverDelay;
  // the counter: a punch that did not land clean (STOP or WHIFF) can be answered; POWER leaves you open, RECOVER keeps your hands up
  if (ev.verdict === 'STOP' || ev.verdict === 'WHIFF') {
    if (d.r() < CFG.counterP[mode]) {
      let c = CFG.counterDmg * (mode === 'POWER' && d.prevPowerBlocked ? 2 : 1);   // two blocked POWER punches in a row: double counter
      if (d.hp - c <= 0 && !d.lastChanceUsed && d.hp > 0) { c = d.hp - 1; d.lastChanceUsed = true; d.lastChance = true; ev.lastChance = true; }
      ev.counter = Math.round(c * 10) / 10; d.hp = Math.max(0, d.hp - c); d.taken += ev.counter;
    }
  }
  else if (mode === 'POWER' && ev.verdict === 'WIN' && d.r() < CFG.powerTradeP) {   // planted feet: he answers even through your clean hit
    const c = Math.min(CFG.counterDmg * CFG.powerTradeMul, d.hp - 1); ev.counter = Math.round(c * 10) / 10; ev.trade = true; d.hp -= c; d.taken += ev.counter;
  }
  if (!d.lastChance && !d.lastChanceUsed && d.hp <= d.hp0 * CFG.lastChanceHp && d.hp > 0) { d.lastChance = true; d.lastChanceUsed = true; ev.lastChance = true; }
  d.prevPowerBlocked = mode === 'POWER' && (ev.verdict === 'STOP' || ev.verdict === 'WHIFF');
  d.prevPower = mode === 'POWER';
  ev.lastMode = mode;
  d.shortTell = mode === 'POWER';   // after planted feet he is quicker back: the next tell is shorter
  d.punches.push(ev); d.chain.push(num); d.slot++; d.cur = null;
  if (d.foeHp <= 0) { d.done = true; d.outcome = 'WIN'; }
  else if (d.hp <= 0) { d.done = true; d.outcome = 'LOSS'; }
  else if (d.slot === 3 && !d.bonus) {
    const clean = d.punches.every((x) => x.verdict === 'WIN') && d.punches.filter((x) => x.grade !== 'late').length >= 2;
    if (clean && THREES.includes(key(d.chain)) && SIXES.some((s6) => s6.startsWith(key(d.chain)))) { d.bonus = true; ev.bonusOpen = true; }
    else { d.done = true; d.outcome = 'END'; }
  } else if (d.slot === 6) { d.done = true; d.outcome = 'END'; ev.sixDone = SIXES.includes(key(d.chain)); }
  else if (d.bonus && d.slot > 3 && !SIXES.some((s6) => s6.startsWith(key(d.chain)))) { d.bonus = false; d.done = true; d.outcome = 'END'; ev.bonusBroken = true; }
  return ev;
}
// how the foe is thrown at the end (for start(): the picture reads this)
export function throwOf(d) {
  const six = d.punches.length === 6 && SIXES.includes(d.chain.join('-'));
  const wins = d.punches.filter((p) => p.verdict === 'WIN').length;
  const lastPow = d.punches.length && d.punches[d.punches.length - 1].mode === 'POWER' && d.punches[d.punches.length - 1].verdict === 'WIN';
  // POWER on the last punch is what throws him
  return six && lastPow ? 'FAR' : lastPow && wins >= 3 ? 'WALL' : wins >= 1 ? 'STAGGER' : 'NONE';
}
// The one function the normal brawler calls. Drive: ctx supplies each punch (live input) via next(slotInfo) -> {type,hand,err,mode} | null
export function summarize(d) {
  return {hits: d.punches.filter((p) => p.verdict === 'WIN' || p.verdict === 'GLANCE').length, damage: Math.round(d.dealt), taken: Math.round(d.taken), winner: d.outcome === 'LOSS' ? 'foe' : net(d) >= CFG.winNet ? 'player' : 'foe', throw: throwOf(d), bonus: d.punches.length > 3, chain: d.chain.join('-')};
}
