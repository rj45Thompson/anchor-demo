// GRADER / TEST HOOK for Smashed TV. Loaded ONLY with ?test=1 (index.html imports this file behind that query); a normal page never requests it, nobody can reach it by playing.
//   window.__smashed.dodge(true | false, {shoot: true | false})   seat 1 is played by the DODGE-ONLY bot (the one the strict counter uses): it reacts to what was on the screen 0.25 s ago, never walks for prizes;
//                                                                 with {shoot: true} it also shoots at the NEAREST living foe, and when a room is cleared walks to the prizes and the exit door (a whole round).
//   window.__smashed.state()                                      {on, shoot, state, room, lives, hits, hitsTotal, deaths, cash, foes, queue, t, hitLog: [{t, room, cause, source, wayOut, why}]}
//   window.__smashed.verdicts()                                   {hits, wayOut, noWayOut, share}: how many hits had a way out (strict verdict b) and how many did not (a or b)
// The verdict is the STRICT one of tests/unavoidable2.py (same evaluator): a hit is 'unavoidable' (wayOut false) only if there was no >= 0.5 s visible warning in the picture, or no escape path at 7.6 m/s with bodies as obstacles.
// Hits caused by a boss's own attacks have no warning model there: they are logged with wayOut null and are not counted either way.
export function install(S) {
  const PS = 7.6, PR = .35, DT = 1 / 30, AXp = 13.5, AZp = 8.5, LUNGE_V = 8.5, LUNGE_N = 10, REACT = 8;
  const dirs = []; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; dirs.push([Math.sin(a), Math.cos(a)]); } dirs.push([0, 0]);
  const H = (h, j) => h[Math.max(0, Math.min(j, h.length - 1))];
  const blocked = (h, j, x, z) => { for (const f of H(h, j).foes) if (Math.hypot(x - f.x, z - f.z) < f.r + PR - .05) return true; return false; };
  const step = (h, j, p, d) => { const nx = Math.max(-AXp, Math.min(AXp, p[0] + d[0] * PS * DT)), nz = Math.max(-AZp, Math.min(AZp, p[1] + d[1] * PS * DT)); return blocked(h, j, nx, nz) ? p : [nx, nz]; };
  const otherLunge = (h, j, p, exceptId) => { for (const f of H(h, j).foes) if (f.id !== exceptId && f.at === 'lunge' && Math.hypot(p[0] - f.x, p[1] - f.z) < f.r + PR) return true; return false; };
  function evalLunge(h, hitIdx, id) {
    const foe = (j) => H(h, j).foes.find((f) => f.id === id);
    let iL = -1; for (let j = Math.min(hitIdx, h.length - 1); j >= 1; j--) { const f = foe(j), g = foe(j - 1); if (f && f.at === 'lunge' && (!g || g.at !== 'lunge')) { iL = j; break; } }
    if (iL < 0) return {un: true, why: 'a: no wind-up before this touch'};
    let iW = iL; while (iW > 0 && foe(iW - 1) && foe(iW - 1).at === 'wind') iW--;
    const nW = iL - iW; if (nW < 14) return {un: true, why: 'a: wind-up only ' + (nW / 30).toFixed(2) + ' s'};
    for (let j = iW; j < iL; j++) if (!foe(j).vis) return {un: true, why: 'a: outside the picture during the wind-up'};
    const iR = Math.min(iL, iW + 8), P0 = H(h, iR).P, F0 = foe(iL), r = F0.r, LV = F0.lv || LUNGE_V, LN = F0.ln || LUNGE_N;   // a boss or the mascot charges faster and longer than a melee lunge
    for (const a of dirs) { let p = P0.slice(); for (let j = iR; j < iL; j++) p = step(h, j + 1, p, a);
      let dx = F0.dirx !== undefined ? F0.dirx : p[0] - F0.x, dz = F0.dirz !== undefined ? F0.dirz : p[1] - F0.z; const dd = Math.hypot(dx, dz) || 1; dx /= dd; dz /= dd;
      for (const b of dirs) { let q = p.slice(), ok = true;
        for (let k = 1; k <= LN && ok; k++) { q = step(h, iL + k, q, b); const sx = F0.x + dx * LV * DT * k, sz = F0.z + dz * LV * DT * k; if (Math.hypot(q[0] - sx, q[1] - sz) < r + PR || otherLunge(h, iL + k, q, id)) ok = false; }
        if (ok) return {un: false, why: 'b: a way out existed (' + nW + ' wind frames)'}; } }
    return {un: true, why: 'b: no way out from the lane (bodies/walls/lanes)'};
  }
  function evalShot(h, hitIdx, sid) {
    const sh = (j) => (H(h, j).shots || []).find((s) => s.id === sid);
    let iS = hitIdx; while (iS > 0 && sh(iS - 1)) iS--;
    const ow = (sh(iS) || {}).ow; let gl = 0;
    if (ow) { for (let j = iS - 1; j >= Math.max(0, iS - 24); j--) { const f = H(h, j).foes.find((q) => q.id === ow); if (f && f.aim && f.vis) gl++; else break; } }
    const n = hitIdx - iS + gl; if (n < 14) return {un: true, why: 'a: shot visible only ' + (n / 30).toFixed(2) + ' s'};
    for (let j = Math.max(iS, hitIdx - 15); j <= hitIdx; j++) { const s = sh(j); if (s && !s.vis) return {un: true, why: 'a: shot outside the picture'}; }
    const iR = Math.min(hitIdx, iS - gl + 8), P0 = H(h, iR).P, last = sh(hitIdx) || sh(hitIdx - 1) || sh(iS);
    const at = (j) => { const s = sh(j); if (s) return [s.x, s.z]; return [last.x + last.vx * DT * (j - hitIdx), last.z + last.vz * DT * (j - hitIdx)]; };
    const T = Math.max(1, hitIdx - iR + 2), half = Math.floor(T / 2);
    for (const a of dirs) for (const b of dirs) { let p = P0.slice(), ok = true;
      for (let k = 1; k <= T && ok; k++) { p = step(h, iR + k, p, k <= half ? a : b); const s = at(iR + k); if (Math.hypot(p[0] - s[0], p[1] - s[1]) < .6 || otherLunge(h, iR + k, p, -1)) ok = false; }
      if (ok) return {un: false, why: 'b: a way out existed (shot)'}; }
    return {un: true, why: 'b: no way out of the shot (bodies/walls/lanes)'};
  }
  // a boss slam or a rain of shells: the floor shows the circle(s) for the whole 'tel' stage; a way out exists if the player can be outside all of them when it lands
  function evalArea(h, hitIdx) {
    const atkAt = (j) => { const b = H(h, j).foes.find((f) => f.kind === 'boss'); return b && b.atk && (b.atk.type === 'slam' || b.atk.type === 'shells') ? b.atk : null; };
    let iT1 = Math.min(hitIdx, h.length - 1); while (iT1 > 0 && !(atkAt(iT1) && atkAt(iT1).stage === 'tel')) iT1--;
    if (!atkAt(iT1)) return {un: true, why: 'a: no boss attack found before this hit'};
    let iT0 = iT1; while (iT0 > 0 && atkAt(iT0 - 1) && atkAt(iT0 - 1).stage === 'tel') iT0--;
    const nT = iT1 - iT0 + 1; if (nT < 14) return {un: true, why: 'a: boss warning only ' + (nT / 30).toFixed(2) + ' s'};
    const A = atkAt(iT1), disks = A.type === 'slam' ? [[A.cx, A.cz, A.R]] : A.spots.map((s) => [s[0], s[1], 2.1]);
    for (let j = iT0; j <= iT1; j++) { const a = atkAt(j); if (a && !a.vis) return {un: true, why: 'a: boss warning outside the picture'}; }
    const iR = Math.min(iT1, iT0 + 8), P0 = H(h, iR).P;
    for (const a of dirs) { let p = P0.slice(); for (let j = iR; j < iT1; j++) p = step(h, j + 1, p, a);
      if (disks.every((d) => Math.hypot(p[0] - d[0], p[1] - d[1]) > d[2] + PR + .05)) return {un: false, why: 'b: a way out existed (' + A.type + ', ' + nT + ' warning frames)'}; }
    return {un: true, why: 'b: no way out of the ' + A.type + ' (bodies/walls)'};
  }
  function evalMine(h, hitIdx, mid) {
    const mn = (j) => (H(h, j).mines || []).find((m) => m.id === mid);
    let iS = hitIdx; while (iS > 0 && mn(iS - 1)) iS--;
    const m0 = mn(hitIdx) || mn(hitIdx - 1) || mn(iS); if (!m0) return {un: true, why: 'a: mine not seen in the history'};
    const n = hitIdx - iS;
    for (let j = Math.max(iS, hitIdx - 15); j <= hitIdx; j++) { const m = mn(j); if (m && !m.vis) return {un: true, why: 'a: mine outside the picture'}; }
    if (n < 14) return {un: true, why: 'a: mine visible only ' + (n / 30).toFixed(2) + ' s'};
    const iR = Math.min(hitIdx, iS + 8), P0 = H(h, iR).P, T = Math.max(1, hitIdx - iR + 3), half = Math.floor(T / 2);
    for (const a of dirs) for (const b of dirs) { let p = P0.slice(), ok = true;
      for (let k = 1; k <= T && ok; k++) { p = step(h, iR + k, p, k <= half ? a : b); if (Math.hypot(p[0] - m0.x, p[1] - m0.z) < .86) ok = false; }
      if (ok) return {un: false, why: 'b: a way out existed (mine)'}; }
    return {un: true, why: 'b: no way round the mine (bodies/walls)'};
  }
  // ---- the recorder and the bot
  let lastSeenHit = null, on = false, shoot = false, oldDev = null, hist = [], lastRec = -1, nid = 1, sid = 1, ph = 0, pl = 0, deaths = 0;
  const hitLog = [];
  const P0 = () => S.players[0];
  const snap = () => { const P = P0(); return {P: [P.x, P.z],
    foes: S.foes.map((f) => { f.__id ||= nid++; const o = {id: f.__id, x: f.x, z: f.z, r: f.r || .5, at: f.at, aim: f.aimT > 0, kind: f.kind || 'boss', vis: S.onScreen(f.x, f.z, 1)};
      if (f.kind === 'mascot') { o.at = f.cs === 'warn' ? 'wind' : f.cs === 'charge' ? 'lunge' : undefined; o.lv = 10.5; o.ln = 45; o.dirx = Math.sin(f.aim || 0); o.dirz = Math.cos(f.aim || 0); }
      if (f.boss) { const a = f.atk; o.kind = 'boss'; if (a) { o.aim = a.type === 'volley' && a.stage === 'tel';
          if (a.type === 'charge') { o.at = a.stage === 'tel' ? 'wind' : a.stage === 'go' ? 'lunge' : undefined; o.lv = 17; o.ln = 23; o.dirx = Math.sin(a.aim); o.dirz = Math.cos(a.aim); }
          if (a.type === 'slam' || a.type === 'shells') o.atk = {type: a.type, stage: a.stage, R: a.R, cx: f.x, cz: f.z, spots: a.spots, vis: a.type === 'slam' ? S.onScreen(f.x, f.z, .1) : (a.spots || []).every((s) => S.onScreen(s[0], s[1], .1))}; } }
      return o; }).concat(S.fuses.map((u) => { u.__id ||= nid++; return {id: u.__id, x: u.x, z: u.z, r: .3, at: undefined, aim: true, kind: 'orbfuse', vis: S.onScreen(u.x, u.z, .5)}; })),
    mines: S.mines.map((m) => { m.__id ||= sid++; return {id: m.__id, x: m.x, z: m.z, vis: S.onScreen(m.x, m.z, .2)}; }),
    shots: S.enemyShots.map((e) => { e.__id ||= sid++; if (e.from) e.from.__id ||= nid++; return {id: e.__id, ow: e.from && e.from.__id, x: e.m.position.x, z: e.m.position.z, vx: e.vx, vz: e.vz, vis: S.onScreen(e.m.position.x, e.m.position.z, 1)}; })}; };
  function judge(P) {
    const lh = S.lastHit, hi = hist.length - 1, hP = hist[hi - 1] || hist[hi]; if (!hP) return null;
    const cause = lh ? lh.cause : 'unknown'; let src = null, r;
    if ((cause === 'lunge' || cause === 'charge' || cause === 'bosscharge') && lh.by && lh.by.__id) src = {k: 'lunge', id: lh.by.__id, kind: cause === 'bosscharge' ? 'boss' : lh.by.kind};
    else if (cause === 'boss') src = {k: 'area'};
    else if (cause === 'shot') { let bd = 1e9, bid = null; for (const q of hP.shots) { const d = Math.hypot(lh.by.x - q.x, lh.by.z - q.z); if (d < bd) { bd = d; bid = q.id; } } let ok_ = null; if (bid !== null) { const sq = hP.shots.find((q) => q.id === bid); if (sq && sq.ow) for (let j = hist.length - 1; j >= 0 && !ok_; j--) { const f = hist[j].foes.find((q) => q.id === sq.ow); if (f) ok_ = f.kind; } } src = bid !== null ? {k: 'shot', id: bid, kind: ok_ || 'unknown'} : {k: 'shot?', id: 0}; }
    else if (cause === 'mine') { let bd = 1e9, bid = null; for (const q of hP.mines || []) { const d = Math.hypot(lh.by.x - q.x, lh.by.z - q.z); if (d < bd) { bd = d; bid = q.id; } } src = bid !== null ? {k: 'mine', id: bid} : {k: 'mine?', id: 0}; }
    else src = {k: cause, kind: lh && lh.by && lh.by.kind};
    if (src.k === 'lunge') r = evalLunge(hist, hi, src.id); else if (src.k === 'area') r = evalArea(hist, hi); else if (src.k === 'shot') r = evalShot(hist, hi, src.id); else if (src.k === 'mine') r = evalMine(hist, hi, src.id);
    else if (src.k === 'contact') r = {un: true, why: 'a: touched with no wind-up (' + src.kind + ')'};
    else return {src: src.k + (src.kind ? ':' + src.kind : ''), wayOut: null, why: 'not judged: ' + src.k + ' has no warning model here'};
    return {src: src.k + (src.kind ? ':' + src.kind : ''), wayOut: !r.un, why: r.why};
  }
  const nearestFoe = (P) => { let best = null, bd = 1e9; for (const f of S.foes) { if (f.hp <= 0 || !S.onScreen(f.x, f.z, 1)) continue; const d = (f.x - P.x) ** 2 + (f.z - P.z) ** 2 - (f.boss ? 9 : 0); if (d < bd) { bd = d; best = f; } } return best; };
  function botInput(P) {
    const now = S.clock;
    if (lastRec < 0 || now - lastRec >= DT - 1e-4) { lastRec = now; hist.push(snap()); if (hist.length > 120) hist.shift(); }
    if (P.hits < ph || P.lives < pl) {   // a hit happened since the last call
      if (P.lives < pl) deaths += pl - P.lives;
      const stale = !S.lastHit || S.lastHit === lastSeenHit, by = S.lastHit && S.lastHit.by, v = stale ? {src: 'STALE', wayOut: null, why: 'the hit points went down without a new damage record (hits ' + ph + '->' + P.hits + ', lives ' + pl + '->' + P.lives + ', alive ' + P.alive + ')'} : judge(P); hitLog.push({stale, t: +now.toFixed(2), room: S.room + 1, byKind: by ? (by.kind || (by.boss ? 'boss' : 'point')) : null, byAt: by && by.at ? by.at : null, byCs: by && by.cs ? by.cs : null, lastHitT: S.lastHit ? +S.lastHit.t.toFixed(2) : null, cause: S.lastHit ? S.lastHit.cause : 'unknown', source: v ? v.src : null, wayOut: v ? v.wayOut : null, why: v ? v.why : 'no history yet', hitsLeft: P.hits, lives: P.lives});
    }
    ph = P.hits; pl = P.lives; lastSeenHit = S.lastHit;
    let mx = 0, mz = 0, ax = 0, az = 0;
    const d = hist.length ? hist[Math.max(0, hist.length - 1 - REACT)] : null;
    if (d) {   // the dodge-only bot of the strict counter: it acts on what the picture showed 0.25 s ago
      let best = dirs[16], bs = -1e9;
      for (const dir of dirs) { let x = P.x, z = P.z; for (let k = 0; k < 4; k++) { x = Math.max(-AXp, Math.min(AXp, x + dir[0] * PS * DT * 3)); z = Math.max(-AZp, Math.min(AZp, z + dir[1] * PS * DT * 3)); }
        let sc = 5; sc = Math.min(sc, (AXp - Math.abs(x)) + 1.5, (AZp - Math.abs(z)) + 1.5);
        for (const f of d.foes) { if (!f.vis) continue; const dd = Math.hypot(x - f.x, z - f.z); if (f.at === 'wind') sc = Math.min(sc, dd - (3.6 + f.r)); else if (f.at === 'lunge') sc = Math.min(sc, dd - (f.r + PR)); else sc = Math.min(sc, dd - (f.r + .35) - .2); }
        for (const m of d.mines) { if (!m.vis) continue; sc = Math.min(sc, Math.hypot(x - m.x, z - m.z) - 1.3); }
        for (const q of d.shots) { if (!q.vis) continue; const rx = x - q.x, rz = z - q.z, sp = Math.hypot(q.vx, q.vz) || 1, al = (rx * q.vx + rz * q.vz) / sp; if (al > 0 && al < 12) { const lat = Math.abs(rx * q.vz - rz * q.vx) / sp; sc = Math.min(sc, lat - .9); } }
        if (dir[0] === 0 && dir[1] === 0) sc += .15; if (sc > bs) { bs = sc; best = dir; } }
      mx = best[0]; mz = best[1];
    }
    if (shoot) {
      const f = nearestFoe(P);
      if (f) { ax = f.x - P.x; az = f.z - P.z; }
      else if (S.foes.length === 0 && S.queue.length === 0) {   // the room is clear: prizes first, then the exit door (the arrow)
        let tgt = null, bd = 1e9; for (const it of S.items) { if (it.fly) continue; const dd = (it.g.position.x - P.x) ** 2 + (it.g.position.z - P.z) ** 2; if (dd < bd) { bd = dd; tgt = {x: it.g.position.x, z: it.g.position.z}; } }
        if (!tgt && S.exitDoor) tgt = {x: S.exitDoor.x, z: S.exitDoor.z};
        if (tgt) { const dx = tgt.x - P.x, dz = tgt.z - P.z, l = Math.hypot(dx, dz) || 1; mx = dx / l; mz = dz / l; }
      }
    }
    return {mx, mz, ax, az};
  }
  window.__smashedInput = (p) => botInput(p);
  const api = {
    dodge(flag, opts = {}) {
      const P = P0(); if (!P) return false;
      if (flag) { if (P.dev === null && S.join) S.join('keys'); if (P.dev !== 'hook') oldDev = P.dev; shoot = !!opts.shoot; on = true; hist = []; lastRec = -1; ph = P.hits; pl = P.lives; P.dev = 'hook'; }
      else { on = false; if (P.dev === 'hook') P.dev = oldDev; }
      return on;
    },
    reset() { hitLog.length = 0; deaths = 0; hist = []; lastRec = -1; },   // a new run: the hit log starts again
    state() { const P = P0() || {}; return {on, shoot, state: S.state, room: S.room + 1, lives: P.lives, hits: P.hits, hitsTotal: hitLog.length, deaths, cash: P.cash, foes: S.foes.length, queue: S.queue.length, t: +(S.clock || 0).toFixed(1), hitLog: hitLog.slice()}; },
    verdicts() { const j = hitLog.filter((h) => h.wayOut !== null); const w = j.filter((h) => h.wayOut).length; return {hits: hitLog.length, judged: j.length, wayOut: w, noWayOut: j.length - w, share: j.length ? +((j.length - w) / j.length).toFixed(3) : 0}; },
  };
  window.__smashed = api;
  return api;
}
