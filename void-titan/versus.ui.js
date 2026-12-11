// TEAM VERSUS screens (RJ 12-10): the setup card (teams, stocks, stage), the match HUD (portrait, percent, stocks, team colour per hero) and the
// results card. The rules live in versus.js; this file only draws and collects choices. main.js wires it to the fight (start, rematch, rooms).
//
// Setup rows: {kind:'human'|'cpu'|'remote', ch, team, id?}.  human = a player on THIS device (the first on WASD, the second on the arrow keys / pad 2;
// touch has one), cpu = a computer fighter, remote = a person already in the online room (the host only picks their team).
import {ROSTER, BOSSES, MAX_VS} from './sim.js';
import {TEAMS, vsStages, pctColor, MIN_PLAYERS, vsResults} from './versus.js';

const STOCKS = [1, 2, 3, 4, 5, 7, 9], TIMES = [[0, 'NO LIMIT'], [120, '2 MIN'], [180, '3 MIN'], [300, '5 MIN']];
const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
export const stageName = id => ((BOSSES.find(b => b.id === id) || {}).n || id) + ' ARENA';

export function createVersusUI({$, usable, coarse, onStart, onBack, onRoomStart, awardFor}) {
  const st = {rows: [], stocks: 3, ff: false, tl: 0, stage: 'champion', online: false, msg: ''};
  let lastCfg = null, hudT = 0;
  const open = () => ROSTER.map((_, i) => i).filter(usable);
  const maxHumans = coarse ? 1 : 2;
  const humans = () => st.rows.filter(r => r.kind === 'human');
  const unusedHero = () => {const used = new Set(st.rows.map(r => r.ch)), o = open(); return o.find(i => !used.has(i)) ?? o[Math.floor(Math.random() * o.length)]};

  function openLocal() {
    st.online = false; st.msg = '';
    if (!st.rows.length || st.rows.some(r => r.kind === 'remote')) {
      st.rows = [];
      const add = (kind, team) => st.rows.push({kind, team, ch: unusedHero()});
      add('human', 0); add('cpu', 0); add('cpu', 1); add('cpu', 1);
    }
    render();
  }
  // the room host's setup: the people in the room (from the snapshot) are fixed rows, CPUs are added on top
  function openRoom(snap, myIds) {
    st.online = true; st.msg = '';
    const hs = snap.h.filter(h => !h.cpu);
    st.rows = hs.map((h, i) => ({kind: 'remote', id: h.id, ch: h.ch, team: i % 2, me: myIds.includes(h.id), name: h.dn || ROSTER[h.ch].n}));
    st.rows.push({kind: 'cpu', ch: unusedHero(), team: 1});
    render();
  }

  function check() {
    const n = st.rows.length, a = st.rows.filter(r => r.team === 0).length, b = n - a;
    if (n < MIN_PLAYERS || !a || !b) return 'Each team needs at least one fighter.';
    if (n > MAX_VS) return 'At most ' + MAX_VS + ' fighters.';
    return '';
  }
  function config() {
    return {
      players: st.rows.map(r => ({ch: r.ch, team: r.team, dev: r.kind === 'human' ? humans().indexOf(r) : null, name: r.kind === 'cpu' ? 'CPU ' + ROSTER[r.ch].n : ''})),
      stocks: st.stocks, ff: st.ff, timeLimit: st.tl, stage: st.stage};
  }
  function roomConfig() {
    const teams = {}; for (const r of st.rows) if (r.kind === 'remote') teams[r.id] = r.team;
    return {teams, cpus: st.rows.filter(r => r.kind === 'cpu').map(r => ({ch: r.ch, team: r.team})), stocks: st.stocks, ff: st.ff, tl: st.tl, stage: st.stage};
  }

  function rowHtml(r, i) {
    const c = ROSTER[r.ch], dev = r.kind === 'cpu' ? 'CPU' : r.kind === 'remote' ? (r.me ? 'YOU' : 'ONLINE') : (coarse ? 'TOUCH' : humans().indexOf(r) ? 'P2 ARROWS' : 'P1 WASD');
    const cyc = r.kind !== 'remote';
    return `<div class="vsrow" style="--c:${TEAMS[r.team].col}"><i class="vsic">${c.ic}</i>`
      + (cyc ? `<button data-act="prev" data-i="${i}" aria-label="Previous hero">&#8249;</button>` : '')
      + `<b class="vsnm">${esc(r.name || c.n)}</b>` + (cyc ? `<button data-act="next" data-i="${i}" aria-label="Next hero">&#8250;</button>` : '')
      + `<span class="vsdev">${dev}</span><button data-act="swap" data-i="${i}" aria-label="Move to the other team" title="Swap team">&#8644;</button>`
      + (r.kind !== 'remote' ? `<button data-act="del" data-i="${i}" aria-label="Remove">&#10005;</button>` : '') + `</div>`;
  }
  function render() {
    const rows = st.rows;
    for (const t of [0, 1]) $(t ? '#vsBlue' : '#vsRed').innerHTML = rows.map((r, i) => r.team === t ? rowHtml(r, i) : '').join('') || '<div class="vsempty">empty</div>';
    $('#vsRn').textContent = rows.filter(r => r.team === 0).length; $('#vsBn').textContent = rows.filter(r => r.team === 1).length;
    $('#vsAddP').hidden = st.online; $('#vsAddP').disabled = humans().length >= maxHumans;
    $('#vsAddC').disabled = rows.length >= MAX_VS;
    $('#vsStocks').textContent = st.stocks; $('#vsFF').textContent = st.ff ? 'ON' : 'OFF'; $('#vsTime').textContent = TIMES.find(t => t[0] === st.tl)[1];
    $('#vsStage').textContent = stageName(st.stage);
    const bad = check(); $('#vsMsg').textContent = st.msg || bad; $('#vsGo').disabled = !!bad;
    $('#vsGo').textContent = st.online ? 'START FOR THE ROOM' : 'START MATCH';
  }
  const cycle = (arr, v, d) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
  function act(a, i) {
    const r = st.rows[i];
    if (a === 'prev' || a === 'next') {const o = open(); r.ch = cycle(o, r.ch, a === 'next' ? 1 : -1)}
    else if (a === 'swap') r.team ^= 1;
    else if (a === 'del') st.rows.splice(i, 1);
    else if (a === 'addP') {if (humans().length < maxHumans) st.rows.push({kind: 'human', team: st.rows.filter(x => x.team === 0).length <= st.rows.filter(x => x.team === 1).length ? 0 : 1, ch: unusedHero()})}
    else if (a === 'addC') {if (st.rows.length < MAX_VS) st.rows.push({kind: 'cpu', team: st.rows.filter(x => x.team === 0).length <= st.rows.filter(x => x.team === 1).length ? 0 : 1, ch: unusedHero()})}
    else if (a === 'stocksUp' || a === 'stocksDn') st.stocks = cycle(STOCKS, st.stocks, a === 'stocksUp' ? 1 : -1);
    else if (a === 'ff') st.ff = !st.ff;
    else if (a === 'time') st.tl = cycle(TIMES.map(t => t[0]), st.tl, 1);
    else if (a === 'stage') st.stage = cycle(vsStages(), st.stage, 1);
    st.msg = ''; render();
  }
  $('#vsset').addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    act(b.dataset.act, b.dataset.i != null ? +b.dataset.i : -1);
    const same = b.dataset.i != null ? $(`#vsset [data-act="${b.dataset.act}"][data-i="${b.dataset.i}"]`) : $(`#vsset [data-act="${b.dataset.act}"]`);
    if (same && !same.disabled) {same.classList.add('kf'); same.focus({preventScroll: true})}
  });
  $('#vsGo').onclick = () => {
    const bad = check(); if (bad) {st.msg = bad; render(); return}
    if (st.online) {onRoomStart(roomConfig()); return}
    lastCfg = config(); onStart(lastCfg);
  };
  $('#vsBack').onclick = () => onBack(st.online);

  // ---- the match HUD: per hero a portrait disc in its team colour, the percent (heats with damage), the stocks; team stock totals on top ----
  function hud(s, dt) {
    hudT -= dt; if (hudT > 0) return; hudT = .08;
    const V = s.vs, hs = s.h, by = new Map(hs.map(h => [h.id, h]));
    const rows = V.h.map(v => ({id: v[0], team: v[1], pct: v[2], stocks: v[3], kos: v[4], gone: v[7], out: v[9], hero: by.get(v[0])}));
    const tot = [0, 1].map(t => rows.filter(r => r.team === t).reduce((a, r) => a + r.stocks, 0));
    const left = V.tl ? Math.max(0, V.tl - V.t) : null;
    $('#vsTop').innerHTML = `<span class="vt" style="color:${TEAMS[0].col}">RED ${tot[0]}</span>` + (left != null ? `<span class="vc">${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}</span>` : '<span class="vc">&#9733;</span>') + `<span class="vt" style="color:${TEAMS[1].col}">${tot[1]} BLUE</span>`;
    $('#vsCards').innerHTML = rows.map(r => {
      const c = ROSTER[r.hero.ch], me = (window.__sbf && window.__sbf.app.myIds || []).includes(r.id);
      return `<div class="vsc${r.out ? ' out' : ''}${r.gone && !r.out ? ' gone' : ''}${me ? ' me' : ''}" style="--c:${TEAMS[r.team].col}"><i class="vsic">${c.ic}</i><div class="vsi"><span class="vsn">${r.hero.cpu ? 'CPU ' : ''}${esc(r.hero.dn || c.n)}</span><b class="vsp" style="color:${pctColor(r.pct)}">${r.out ? 'OUT' : Math.floor(r.pct) + '<small>%</small>'}</b><span class="vss">${'<u></u>'.repeat(Math.max(0, r.stocks))}${'<u class="x"></u>'.repeat(Math.max(0, V.s0 - r.stocks))}</span></div></div>`;
    }).join('');
  }

  // ---- results: the winning team, per player KOs / falls / damage dealt, XP and coins ----
  function showResults(s, host) {
    const V = s.vs, R = vsResults({vs: {winner: V.w}, heroes: s.h.map((h, i) => ({id: h.id, name: h.dn || ROSTER[h.ch].n, ch: h.ch, cpu: h.cpu, team: V.h[i][1], kos: V.h[i][4], falls: V.h[i][5], dealt: V.h[i][6], taken: 0, stocks: V.h[i][3]}))});
    const w = V.w, col = w >= 0 ? TEAMS[w].col : '#c4b5fd';
    $('#vrT').textContent = w >= 0 ? TEAMS[w].n + ' TEAM WINS' : 'DRAW'; $('#vrT').style.color = col; $('#vres').style.setProperty('--c', col);
    $('#vrS').textContent = (V.bt2 ? 'Time ran out: most stocks wins. ' : 'Last team standing. ') + Math.floor(V.t / 60) + ' min ' + Math.floor(V.t % 60) + ' s.';
    $('#vrRows').innerHTML = '<div class="vrh"><span></span><span>FIGHTER</span><span>KOs</span><span>FALLS</span><span>DAMAGE</span></div>' + R.map(r => `<div class="vrr${r.won ? ' won' : ''}" style="--c:${TEAMS[r.team].col}"><i class="vsic">${ROSTER[r.ch].ic}</i><span>${r.cpu ? 'CPU ' : ''}${esc(r.name)}</span><b>${r.kos}</b><b>${r.falls}</b><b>${r.dealt}%</b></div>`).join('');
    $('#vrXp').textContent = awardFor(s, R) || '';
    $('#vrAgain').hidden = !(host === 'local' || host === true); $('#vrSetup').hidden = host !== 'local'; $('#vrWait').hidden = host !== false;
  }
  const say = m => {st.msg = m; render()};
  $('#vrAgain').onclick = () => onStart(lastCfg, true);
  return {say, openLocal, openRoom, hud, showResults, get lastCfg() {return lastCfg}, set lastCfg(v) {lastCfg = v}, st};
}
