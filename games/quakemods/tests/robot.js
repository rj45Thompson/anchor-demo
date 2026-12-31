// A test player for the free game: finds a way through the level on the engine's own walls, says which keys to hold (window.__bot.want) and where to look.
// The keys themselves are pressed by the test (a real keyboard or real touches). It fights what it sees. Used by level.py only.
window.__bot = (() => {
  const E = PR.entvars, me = () => SV.svs.clients[0].edict, v = (e, k) => [0, 1, 2].map((i) => e.v_float[k + i]), str = (e, k) => PR.GetString(e.v_int[k]), sub = (a, b) => a.map((x, i) => x - b[i]), len = (a) => Math.hypot(...a);
  const live = () => SV.server.edicts.filter((e, i) => i && i < SV.server.num_edicts && !e.free);
  const MOVES = /^(door|func_door|func_plat|plat|func_button|func_door_secret|func_train|trigger|button)/, mid = (e) => v(e, E.absmin).map((x, i) => (x + e.v_float[E.absmax + i]) / 2);
  let walls = [], plats = [], path = [], goal = null, since = 0, best = 1e9, log = [], fights = 0, foe = null, foeSince = 0, skip = new Map(), plan = 0, jumpAt = 0;
  const hull = () => SV.server.worldmodel.hulls[1];
  function tr(a, b) {
    let t = {fraction: 1, allsolid: true, endpos: [...b], plane: {normal: [0, 0, 0], dist: 0}}; const h = hull(); SV.RecursiveHullCheck(h, h.firstclipnode, 0, 1, a, b, t);
    for (const w of walls) { const u = SV.ClipMoveToEntity(w, a, [-16, -16, -24], [16, 16, 32], b); if (u.startsolid || u.fraction < t.fraction) t = u; }
    return t;
  }
  const wet = (p) => { const c = SV.PointContents(p); return c === -3 || c === -4; }, hot = (p) => SV.PointContents([p[0], p[1], p[2] - 20]) <= -5;
  const G = 24, key = (p) => Math.round(p[0] / G) + ',' + Math.round(p[1] / G) + ',' + Math.round(p[2] / 20), down = (p, n) => { const t = tr(p, [p[0], p[1], p[2] - n]); return t.startsolid || t.fraction === 1 ? null : t.endpos; };
  function next(p) {
    const out = [], swim = wet(p);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c = [(Math.round(p[0] / G) + x) * G, (Math.round(p[1] / G) + y) * G];
      if (swim) for (const dz of [0, 24, -24]) { const q = [c[0], c[1], p[2] + dz], t = tr(p, q); if (!t.startsolid && t.fraction === 1 && wet(q)) out.push([q, 30]); }
      for (const [up, cost] of [[17, 0], [42, 60], [swim ? 60 : 0, 40]]) {
        if (!up) continue; const a = tr(p, [p[0], p[1], p[2] + up]); if (a.startsolid) continue; const b = tr(a.endpos, [c[0], c[1], a.endpos[2]]); if (b.fraction < 1) continue;
        const d = wet(b.endpos) ? b.endpos : down(b.endpos, 1500); if (d && !hot(d)) { out.push([d, Math.hypot(d[0] - p[0], d[1] - p[1]) + cost + Math.max(0, p[2] - d[2]) * 0.3]); break; }
      }
    }
    for (const l of plats) if (p[0] > l.x0 && p[0] < l.x1 && p[1] > l.y0 && p[1] < l.y1) for (const z of [l.lo, l.hi]) if (Math.abs(p[2] - z) > 30) out.push([[(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, z], 200, 'lift']);
    return out;
  }
  function find(to, near = 30) {
    const from = v(me(), E.origin), open = [[0, from]], seen = new Map([[key(from), {g: 0, p: from}]]); let n = 0, close = [1e9, from];
    // a lift with a name waits, up, until something calls it: a floor until then
    const asleep = (e) => /plat/.test(str(e, E.classname)) && PR.GetString(PR.functions[e.v_int[E.use]]?.name || 0) === 'plat_use';
    walls = live().filter((e) => e.v_float[E.solid] === 4 && (asleep(e) || !MOVES.test(str(e, E.classname))));
    plats = live().filter((e) => /plat/.test(str(e, E.classname)) && e.v_float[E.solid] === 4 && !asleep(e)).map((e) => { const a = v(e, E.mins), b = v(e, E.maxs), z1 = e.v_float[PR.ed_pos1 + 2], z2 = e.v_float[PR.ed_pos2 + 2]; return {x0: a[0], x1: b[0], y0: a[1], y1: b[1], lo: b[2] + Math.min(z1, z2) + 24, hi: b[2] + Math.max(z1, z2) + 24}; });
    while (open.length && n++ < 60000) {
      let i = 0; for (let j = 1; j < open.length; j++) if (open[j][0] < open[i][0]) i = j; const [, p] = open.splice(i, 1)[0], here = seen.get(key(p)); if (here.done) continue; here.done = true;
      const d = Math.hypot(p[0] - to[0], p[1] - to[1]) + Math.abs(p[2] - to[2]) * 0.5; if (d < close[0]) close = [d, p];
      if (Math.hypot(p[0] - to[0], p[1] - to[1]) < near && Math.abs(p[2] - to[2]) < 50) { const out = []; for (let k = here; k; k = k.from) out.unshift({p: k.p, how: k.how}); return {path: out, n}; }
      for (const [q, c, how] of next(p)) { const k = key(q), g = here.g + c, o = seen.get(k); if (!o || g < o.g - 0.01) { seen.set(k, {g, p: q, from: here, how}); open.push([g + len(sub(q, to)) * 0.9, q]); } }
    }
    return {path: null, n, close};
  }
  PR.ed_pos1 = PR.entvars.ED_POS1; const fld = (n) => ED.FindField(n)?.ofs; PR.ed_pos1 = fld('pos1'); PR.ed_pos2 = fld('pos2');
  const want = {w: false, jump: false, fire: false}, sees = (a, e) => { const b = mid(e), t = SV.Move(a, [0, 0, 0], [0, 0, 0], b, 0, me()); return t.fraction > 0.97 || t.ent === e; };
  function look(d) { const a = CL.state.viewangles; V.StopPitchDrift(); a[1] = Math.atan2(d[1], d[0]) * 180 / Math.PI; a[0] = Math.max(-70, Math.min(80, -Math.atan2(d[2], Math.hypot(d[0], d[1])) * 180 / Math.PI)); }
  function tick() {
    const e = me(), now = SV.server.time, o = v(e, E.origin), eye = [o[0], o[1], o[2] + 22]; want.w = want.fire = want.jump = false;
    if (!goal || e.v_float[E.health] <= 0 || CL.state.intermission) return;
    const ms = live().filter((m) => (m.v_float[E.flags] & 32) && m.v_float[E.health] > 0 && !(skip.get(m) > now) && len(sub(mid(m), eye)) < 900 && sees(eye, m)).sort((a, b) => len(sub(mid(a), eye)) - len(sub(mid(b), eye)));
    if (ms[0]) { if (foe !== ms[0]) { foe = ms[0]; foeSince = now; fights++; } const hp = foe.v_float[E.health]; if (hp !== tick.hp) { tick.hp = hp; foeSince = now; } if (now - foeSince > 4) skip.set(foe, now + 12); /* no harm done for a while: it is behind something, go on */ look(sub(mid(foe), eye)); want.fire = true; since = now; return; }
    foe = null;
    if (!path.length || now > plan) { const f = find(goal.at, goal.near); plan = now + 6; path = f.path || []; if (!f.path) { log.push(`no way to ${goal.name} from ${o.map(Math.round)} (${f.n} looked at, nearest ${f.close[1].map(Math.round)})`); plan = now + 2; return; } }
    while (path.length > 1 && Math.hypot(path[0].p[0] - o[0], path[0].p[1] - o[1]) < 20 && Math.abs(path[0].p[2] - o[2]) < 40) path.shift();
    const p = path[0], d = sub(p.p, o), flat = Math.hypot(d[0], d[1]);
    if (p.how === 'lift' && flat < 30) return;                              // stand still on the lift
    look([d[0], d[1], wet(o) ? d[2] * 2 : 0]); want.w = flat > 4 || wet(o); if (d[2] > 20 || wet(o) && d[2] > -5) want.jump = now % 0.6 < 0.3;
    const g = len(sub(goal.at, o)); if (len(sub(o, tick.o || [0, 0, 0])) > 20) { tick.o = o; since = now; } if (now - since > 1.5) { want.jump = now % 0.8 < 0.3; } if (now - since > 4) { path = []; plan = 0; since = now; log.push(`stuck at ${o.map(Math.round)} going to ${p.p.map(Math.round)}`); }
  }
  setInterval(() => { try { if (SV.server.active && CL.cls.signon === 4) tick(); } catch (x) { log.push(String(x.stack).slice(0, 200)); } }, 16);
  return {want, log, get fights() { return fights; }, go(name, at, near) { goal = {name, at, near}; path = []; plan = 0; }, at: () => v(me(), E.origin), info: () => ({at: v(me(), E.origin).map(Math.round), hp: me().v_float[E.health], items: me().v_float[E.items], left: path.length, kills: PR.globals_float[PR.globalvars.killed_monsters], total: PR.globals_float[PR.globalvars.total_monsters], level: PR.GetString(PR.globals_int[PR.globalvars.mapname]), foe: foe && str(foe, E.classname)}), find, live, str, v};
})();
