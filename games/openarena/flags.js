// Capture the flag for somebody who never played it: a sign over each flag, one line that says what to do now, and gold arrows on the floor that lead there.
// The arrows follow data/<arena>.json, a map of the ways the bots walked in our test matches (data/route.py): nodes [x, y, z, on the floor], edges [from, to, cost].
'use strict';
const Flags = (() => {
  const RED = 1, BLUE = 2, POWER = {[RED]: 7, [BLUE]: 8}, ITEM = {[RED]: 'team_CTF_redflag', [BLUE]: 'team_CTF_blueflag'}, G = () => window.quake3.game, sv = () => window.quake3.peek().sv;
  let home = null, node = [], back = [], goal = -1, dist = null, next = null, marks = null, seen = null, box = null, spots = [], hint = null, canvas = null, ink = null;
  async function load(map, at) {
    home = {[RED]: at.red, [BLUE]: at.blue};
    const r = await fetch('data/' + map + '.json'); if (!r.ok) throw new Error(map + '.json ' + r.status); const d = await r.json();
    for (let i = 0; i < d.nodes.length; i += 4) node.push(d.nodes.slice(i, i + 4));
    back = node.map(() => []); for (let i = 0; i < d.edges.length; i += 3) back[d.edges[i + 1]].push([d.edges[i], d.edges[i + 2]]);
    marks = {}; for (const [k, c] of [['own', 'red'], ['their', 'blue']]) { const e = document.createElement('div'); e.className = 'mark ' + c; e.innerHTML = '<i></i><b></b>'; document.getElementById('marks').append(e); marks[k] = e; }
    hint = document.createElement('div'); hint.id = 'turn'; document.getElementById('marks').append(hint); canvas = document.getElementById('trail'); ink = canvas.getContext('2d');
  }
  /** where a flag is now: {at, how: 'home' | 'carried' | 'dropped', by} */
  function flag(team) {
    const cgs = G().cgs, how = team === RED ? cgs.redflag : cgs.blueflag, s = sv();
    if (how === 1) for (let i = 0; i < s.gameClients.length; i++) { const p = s.gameClients[i]?.ps; if (p && p.powerups[POWER[team]] && G().cgs.clientinfo[i].infoValid) return {at: [...p.origin], how: 'carried', by: i}; }
    if (how === 2) for (let i = 64; i < s.num_entities; i++) { const e = s.gentities[i]; if (e.inuse && e.classname === ITEM[team] && away(e.r.currentOrigin, home[team]) > 40) return {at: [...e.r.currentOrigin], how: 'dropped'}; }
    return {at: home[team], how: 'home'};
  }
  const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function look(p) {   // what matters now: `to` is where the arrows lead
    const own = flag(RED), their = flag(BLUE), me = p.clientNum; let to, say;
    if (their.by === me) {
      if (own.how === 'home') { to = home[RED]; say = ['YOU HAVE THEIR FLAG. BRING IT HOME', 'good']; }
      else { to = own.at; say = [own.how === 'dropped' ? 'TOUCH YOUR OWN FLAG, THEN BRING THIS ONE HOME' : 'YOUR FLAG IS STOLEN. GET IT BACK FIRST', 'bad']; }
    } else if (own.how === 'dropped') { to = own.at; say = ['YOUR FLAG LIES HERE. TOUCH IT TO SEND IT HOME', 'bad']; }
    else if (own.how === 'carried') { to = own.at; say = ['THEY TOOK YOUR FLAG. STOP THE RUNNER', 'bad']; }
    else if (their.how === 'carried') { to = their.at; say = ['A FRIEND HAS THEIR FLAG. GUARD HIM', 'good']; }
    else { to = their.at; say = [their.how === 'dropped' ? 'THEIR FLAG LIES HERE. PICK IT UP' : 'TAKE THEIR BLUE FLAG', '']; }
    return {own, their, to, say, carry: their.by === me};
  }
  // ---------- the way ----------
  const nearest = (at, ok) => { let b = -1, bd = 1e9; for (let i = 0; i < node.length; i++) { if (ok && !ok(i)) continue; const n = node[i], d = Math.hypot(n[0] - at[0], n[1] - at[1]) + 2.5 * Math.abs(n[2] - at[2]); if (d < bd) { bd = d; b = i; } } return b; };
  function lead(to) {
    const g = nearest(to); if (g === goal) return; goal = g; dist = node.map(() => 1e9); next = node.map(() => -1); dist[g] = 0; const open = [g];
    while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[k]]) k = i; const n = open.splice(k, 1)[0]; for (const [m, c] of back[n]) if (dist[n] + c < dist[m]) { if (dist[m] === 1e9) open.push(m); dist[m] = dist[n] + c; next[m] = n; } }
  }
  /** the way ahead from `at`: points, at most `far` long */
  function way(at, to, far) {
    lead(to); const out = [[...at, 1]], clear = window.quake3.clear; let long = 0;
    // the nearest place that is not behind a wall, then straight on from there as far as the floor is level and nothing is in between
    const near = []; for (let i = 0; i < node.length; i++) if (dist[i] < 1e9) { const d = Math.hypot(node[i][0] - at[0], node[i][1] - at[1]) + 2.5 * Math.abs(node[i][2] - at[2]); if (d < 420) near.push([d, i]); }
    near.sort((a, b) => a[0] - b[0]); let n = (near.slice(0, 12).find(([, i]) => clear(at, node[i])) || near[0] || [0, nearest(at, (i) => dist[i] < 1e9)])[1];
    for (let i = 0; i < 4 && n >= 0 && next[n] >= 0 && node[next[n]][3] && Math.abs(node[next[n]][2] - at[2]) < 26 && clear(at, node[next[n]]); i++) n = next[n];
    for (let i = 0; n >= 0 && i < 40 && long < far; i++) { const q = node[n], l = out[out.length - 1]; long += away(q, l); out.push(q); n = next[n]; }
    if (n < 0) out.push([...to, 1]);
    return out;
  }
  // ---------- drawing ----------
  function eye() {
    const r = G().cg.refdef, tx = Math.tan(r.fov_x * Math.PI / 360), ty = Math.tan(r.fov_y * Math.PI / 360), a = r.viewaxis, o = r.vieworg;
    return (q) => { const d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], f = d[0] * a[0][0] + d[1] * a[0][1] + d[2] * a[0][2], l = d[0] * a[1][0] + d[1] * a[1][1] + d[2] * a[1][2], u = d[0] * a[2][0] + d[1] * a[2][1] + d[2] * a[2][2], z = Math.max(1, Math.abs(f)); return {f, x: 0.5 - l / z / tx / 2, y: 0.5 - u / z / ty / 2}; };
  }
  function sign(e, see, f, text, main) {
    const s = see([f.at[0], f.at[1], f.at[2] + 62]); let x = s.x, y = s.y, edge = false;
    const lo = 74 / box.width, hiY = 1 - 90 / box.height, top = (box.width < box.height ? 170 : 104) / box.height;
    if (s.f < 1) { x = x < 0.5 ? lo : 1 - lo; y = 0.45; edge = true; }   // behind you: at the side you turn to
    if (x < lo || x > 1 - lo) { x = x < lo ? lo : 1 - lo; edge = true; y = Math.min(0.62, Math.max(0.3, y)); }
    if (edge && touch && box.width > box.height) y = Math.min(x < 0.5 ? 0.4 : 0.31, y);   // clear of the stick and the buttons
    y = Math.max(top, Math.min(hiY, y));
    spots.push([x * box.width, y * box.height]);
    e.style.transform = `translate(${(x * box.width).toFixed(1)}px,${(y * box.height).toFixed(1)}px) translate(-50%,-50%)`;
    const cls = `mark ${e === marks.own ? 'red' : 'blue'}${main ? ' main' : ''}${edge ? (x < 0.5 ? ' toleft' : ' toright') : ''}`; if (e.className !== cls) e.className = cls;
    if (e.lastChild.textContent !== text) e.lastChild.textContent = text; e.hidden = false;
  }
  function trail(see, pts, t) {
    const w = box.width | 0, h = box.height | 0; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ink.clearRect(0, 0, w, h); if (!pts) return;
    const step = 84, first = 110 + t / 9 % step; let run = 0, want = first, n = 0;
    for (let i = 1; i < pts.length && n < 5; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
      while (want < run + l && n < 5) {
        const k = (want - run) / l; want += step; n++; if (!a[3] || !b[3]) continue;
        const z = a[2] + (b[2] - a[2]) * k - 22, cx = a[0] + dx * l * k, cy = a[1] + dy * l * k, P = [[18, 0], [-6, 20], [-16, 20], [6, 0], [-16, -20], [-6, -20]].map(([f, s]) => see([cx + dx * f - dy * s, cy + dy * f + dx * s, z]));
        if (P.some((q) => q.f < 12)) continue;
        ink.beginPath(); P.forEach((q, j) => ink[j ? 'lineTo' : 'moveTo'](q.x * w, q.y * h)); ink.closePath();
        ink.globalAlpha = 0.9 * Math.min(1, (420 - want + step) / 160, (want - step - 84) / 60); ink.fillStyle = '#ffc62e'; ink.strokeStyle = '#3a2400'; ink.lineWidth = 2; ink.fill(); ink.stroke();
      }
      run += l;
    }
    ink.globalAlpha = 1;
  }
  function draw(p, on) {
    on = on && !!G() && p.persistant[3] === RED && p.pm_type !== 3; document.getElementById('marks').hidden = !on; canvas.hidden = !on; if (!on) return;
    spots = []; box = document.getElementById('game').getBoundingClientRect(); hint.style.top = box.height * (box.width < box.height ? 0.64 : 0.42) + 'px'; seen = look(p); const see = eye(), {own, their} = seen;
    sign(marks.own, see, own, seen.carry && own.how === 'home' ? 'HOME' : own.how === 'home' ? 'YOUR FLAG' : own.how === 'dropped' ? 'YOUR FLAG, LOST' : 'STOP HIM', seen.to === own.at || seen.to === home[RED]);
    if (seen.carry) marks.their.hidden = true; else sign(marks.their, see, their, their.how === 'home' ? 'THEIR FLAG' : their.how === 'dropped' ? 'THEIR FLAG, PICK IT UP' : 'FRIEND WITH THEIR FLAG', seen.to === their.at);
    if (spots[1] && Math.hypot(spots[0][0] - spots[1][0], spots[0][1] - spots[1][1]) < 100) (seen.to === their.at ? marks.own : marks.their).hidden = true;   // one behind the other: only the one that matters now
    const pts = away(p.origin, seen.to) > 130 && way(p.origin, seen.to, 460); trail(see, pts, performance.now());
    // the way starts outside the picture: an arrow at the side to turn to
    const q = pts && (pts.find((n, i) => i && away(n, p.origin) > 110) || pts[pts.length - 1]), s = q && see([q[0], q[1], q[2] - 20]), side = s && (s.f < 12 ? (s.x < 0.5 ? 'left' : 'right') : s.x < 0.02 ? 'left' : s.x > 0.98 ? 'right' : '');
    if (hint.className !== (side || '')) hint.className = side || '';
  }
  return {load, draw, eye, task: (p) => p.persistant[3] === RED ? look(p).say : ['', ''], state: () => { const p = G().cg.snap.ps, l = look(p); return {...l, way: way([...p.origin], l.to, 300), score: [G().cgs.scores1, G().cgs.scores2], team: p.persistant[3]}; }};
})();
