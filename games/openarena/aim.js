// Help for a thumb: turns the view toward a fighter in plain sight, brings it back to level while you walk, and shows where the nearest foe is.
// Only on a touch screen, and by how hard the fighters are. A mouse gets none of it.
'use strict';
const Aim = (() => {
  // cone: how far off (degrees) a foe may be when FIRE is held. pull: how fast the view turns to him then (degrees a second). soft and drift: the same with FIRE not held.
  // keep: seconds the gun goes on after FIRE is let go while a foe is in the sight (a tap is one bullet otherwise)
  // self: the gun fires by itself while a foe is this near the middle (EASY only). stick: how much of a stroke counts while a foe is held, so a wild thumb does not tear the view off him
  // weak: the health the foe you aim at has at most: until your first kill, your second, your third. After that he is as strong as any. It starts again after two deaths without a kill
  // lead: a wall you walk into turns you to the open side, and an empty gun is loaded again (EASY)
  // none of it plays for you: with no thumb on the screen for AWAY milliseconds the view stays where it is and the gun is silent
  const HELP = {1: {cone: 100, pull: 240, soft: 80, drift: 130, keep: 0.9, self: 11, stick: 0.3, weak: [8, 35, 60], lead: true}, 3: {cone: 18, pull: 90, soft: 7, drift: 20, keep: 0.3, self: 0, stick: 0.75}, 5: {cone: 9, pull: 45, soft: 0, drift: 0, keep: 0, self: 0, stick: 1}};
  const el = (id) => document.getElementById(id), EYE = 26, CHEST = 6, AWAY = 1500, KILLED = 8;   // KILLED: where the engine counts your deaths
  let mark = null, side = null, target = null, last = 0, own = false, since = 0, stuck = 0, goal = null, empty = 0, help = {k: 0, d: 0, step: 0};
  function shoot(on) { if (on === own) return; own = on; if (!firing) cmd(on ? '+attack' : '-attack'); }
  const by = () => HELP[skill] || HELP[1];
  /** the living foes in plain sight: {at, a: degrees to the left, b: degrees down, off, far} */
  function seen(s, p) {
    const eye = [p.origin[0], p.origin[1], p.origin[2] + (p.viewheight || EYE)], v = window.quake3.game?.cg.predictedPlayerState?.viewangles || p.viewangles, out = [];
    for (const o of foes(s, p)) {
      const dx = o[0] - eye[0], dy = o[1] - eye[1], dz = o[2] + CHEST - eye[2], far = Math.hypot(dx, dy), a = wrap(Math.atan2(dy, dx) * 57.2958 - v[1]), b = -Math.atan2(dz, far) * 57.2958 - wrap(v[0]);
      if (window.quake3.clear(eye, [o[0], o[1], o[2] + CHEST])) out.push({at: o, a, b, off: Math.hypot(a, b * 0.7), far});
    }
    return out;
  }
  function step(s, p, now, thumb) {
    const dt = Math.min(0.05, (now - last) / 1000), r = real(); last = now; target = null;
    count(p); load(p, now);
    if (!touch || p.pm_type !== 0 || now - thumb.last > AWAY) { shoot(false); stuck = 0; goal = null; return; }
    const h = by(), all = seen(s, p), cone = thumb.fire ? h.cone : h.soft, speed = thumb.fire ? h.pull : h.drift;
    // the one nearest the middle, and of two there the one that is closer
    for (const f of all) if (f.off < cone && (!target || f.off + f.far / 90 < target.off + target.far / 90)) target = f;
    if (target) soften(target.at[3]);
    if (target && speed) turn(r * clamp(target.a * 6 * dt, speed * dt), r * clamp(target.b * 6 * dt, speed * 0.7 * dt));
    // nobody looks at the floor on purpose while walking: level again as soon as the thumb is off, or rests
    else if (!target && now - thumb.nod > (!thumb.walk ? 1000 : thumb.look ? 300 : 60)) { const v = window.quake3.game?.cg.predictedPlayerState?.viewangles || p.viewangles, x = wrap(v[0]); if (Math.abs(x) > 1.5) turn(0, r * clamp(-x * 3 * dt, 50 * dt)); }
    if (h.lead) lead(p, now, dt, thumb, r);
    // a moment in the sight first: you see him before the gun speaks
    since = target && target.off < h.self + (own ? 5 : 0) ? since || now : 0; shoot(!!since && now - since > 160);
  }
  // nose to the wall and still walking on: the view goes round to the nearest open way, the one on the side of the next foe first. A stroke of your own ends it
  function lead(p, now, dt, thumb, r) {
    const v = window.quake3.game?.cg.predictedPlayerState?.viewangles || p.viewangles, eye = [p.origin[0], p.origin[1], p.origin[2] + (p.viewheight || EYE)];
    const open = (a, d) => { const y = (v[1] + a) / 57.2958; return window.quake3.clear(eye, [eye[0] + Math.cos(y) * d, eye[1] + Math.sin(y) * d, eye[2]]); };
    if (target || !thumb.ahead || now - (thumb.turned || 0) < 250) { stuck = 0; goal = null; return; }
    if (goal === null) {
      if (Math.hypot(p.velocity[0], p.velocity[1]) > 80 && open(0, 90)) { stuck = 0; return; }
      stuck ||= now; if (now - stuck < 320) return;
      const n = nearest(p), side = n && wrap(Math.atan2(n[1] - eye[1], n[0] - eye[0]) * 57.2958 - v[1]) < 0 ? -1 : 1, a = [40, -40, 70, -70, 100, -100, 140, -140, 180].map((x) => x * side).find((x) => open(x, 240)) ?? 180;
      goal = wrap(v[1] + a);
    }
    const left = wrap(goal - v[1]); if (Math.abs(left) < 5) { goal = null; stuck = 0; return; }
    turn(r * clamp(left * 7 * dt, 260 * dt), 0);
  }
  // no bullet left in any gun: two and a half seconds later the machine gun has fifty again. It is one match on this machine, so the page may
  function load(p, now) {
    if (!by().lead || p.pm_type !== 0 || p.persistant[KILLED] === undefined) { empty = 0; return; }
    let any = false; for (let w = 2; w < 11; w++) if ((p.stats[2] >> w & 1) && (p.ammo[w] > 0 || p.ammo[w] === -1)) any = true;   // stats[2]: the guns he has, a bit each
    if (any) { empty = 0; return; }
    empty ||= now; if (now - empty < 2500) return;
    const q = window.quake3.peek().sv.gameClients[p.clientNum]?.ps; if (!q) return;
    q.stats[2] |= 1 << 2; q.ammo[2] = 50; empty = 0; cmd('weapon 2');
  }
  // how far the weak-foe help is used up: a step a kill
  function count(p) {
    const k = p.persistant[0], d = p.persistant[KILLED];
    if (d < help.d) help = {k, d, step: 0};   // a new match
    if (k > help.k) { help.step++; help.d = d; } else if (d - help.d >= 2) { help.step = 0; help.d = d; }
    help.k = k;
  }
  function soften(n) {
    const most = by().weak?.[help.step]; if (!most || !window.quake3.game) return; const sv = window.quake3.peek().sv, q = sv.gameClients[n]?.ps, g = sv.gentities[n];
    if (q && g && g.health > most) { g.health = most; q.stats[0] = most; }
  }
  // the nearest living foe anywhere: it is one match on this machine, the page knows them all
  function nearest(p) {
    const sv = window.quake3.peek().sv; let b = null, bd = 1e9;
    for (let i = 0; i < sv.gameClients.length; i++) { const q = sv.gameClients[i]?.ps; if (!q || i === p.clientNum || q.pm_type !== 0 || !(q.stats[0] > 0) || !window.quake3.game.cgs.clientinfo[i].infoValid) continue; const d = Math.hypot(q.origin[0] - p.origin[0], q.origin[1] - p.origin[1], 2 * (q.origin[2] - p.origin[2])); if (d < bd) { bd = d; b = q.origin; } }
    return b;
  }
  /** the red signs: over the nearest foe in sight, else at the side to turn to. Not on HARD. With flags the gold arrows lead, and only the sign over a foe is shown. */
  function draw(s, p, on, flags) {
    if (!mark) { mark = document.createElement('i'); mark.id = 'foe'; side = document.createElement('i'); side.id = 'foeSide'; el('foes').append(mark, side); }
    on = on && touch && skill !== '5' && p.pm_type === 0 && !!window.quake3.game; el('foes').hidden = !on; if (!on) return;
    const see = Flags.eye(), box = el('game').getBoundingClientRect(), all = seen(s, p).sort((a, b) => a.far - b.far), f = target || all[0], q = f && see([f.at[0], f.at[1], f.at[2] + 44]), inside = q && q.f > 1 && q.x > 0.02 && q.x < 0.98 && q.y > 0 && q.y < 1;
    mark.hidden = !inside; if (inside) mark.style.transform = `translate(${(q.x * box.width).toFixed(1)}px,${(q.y * box.height).toFixed(1)}px) translate(-50%,-100%)`;
    let way = '';
    if (!inside && !flags) { const n = f ? f.at : nearest(p); if (n) { const r = see(n); if (r.f < 1 || r.x < 0.06 || r.x > 0.94) way = r.x < 0.5 ? 'left' : 'right'; } }
    if (side.className !== way) side.className = way;
  }
  return {help: () => help.step, loading: () => empty > 0, stick: () => target ? by().stick : 1, own: () => own, step, draw, stop: () => { own = false; since = 0; stuck = 0; goal = null; }, keep: () => target && target.off < 9 ? by().keep : 0, target: () => target};
})();
