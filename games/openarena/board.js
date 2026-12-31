// The numbers over the picture, the line of words under them, and the table at the end (and under TAB): ours, drawn by the page from the engine's own state.
'use strict';
const Board = (() => {
  const el = (id) => document.getElementById(id), st = () => window.quake3.game;   // {cg, cgs}: the running match, there from the first picture on
  const team = () => st().cgs.gametype >= 3, set = (e, html) => { if (e.shown !== html) { e.shown = html; e.innerHTML = html; } };
  const safe = (s) => String(s).replace(/\^./g, '').replace(/_/g, ' ').replace(/[<>&"]/g, '');
  const who = (n) => st().cgs.clientinfo[n];
  function left() { const {cg, cgs} = st(), t = Math.max(0, Math.ceil(cgs.timelimit * 60 - (cg.time - cgs.levelStartTime) / 1000)); return `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; }
  let was = [0, 0], cheer = 0, cry = '', told = 0;
  const GUN = ['', 'BLADE', 'MACHINE GUN', 'SHOTGUN', 'GRENADES', 'ROCKETS', 'LIGHTNING', 'RAIL GUN', 'PLASMA', 'BFG'];
  // health, armour and the gun with its bullets: our plate. The engine's own words (gun names, things picked up, who you got) are taken over here before it draws them
  function body(p, cg) {
    cg.weaponSelectTime = 0; cg.itemPickupTime = 0;
    if (cg.centerPrintTime) { const m = /You fragged (.+)/.exec(cg.centerPrint); if (m && cg.centerPrintTime !== told) { cry = ['YOU GOT ' + safe(m[1].split('\n')[0]).toUpperCase(), 'good']; cheer = performance.now() + 2200; } told = cg.centerPrintTime; cg.centerPrintTime = 0; }
    const hp = Math.max(0, p.stats[0]), armour = p.stats[3], left = p.ammo[p.weapon];
    set(el('body'), `<div><span>HEALTH</span><b${hp <= 30 ? ' class="low"' : ''}>${hp}</b>${armour > 0 ? `<span>ARMOUR</span><b>${armour}</b>` : ''}</div><div><span class="gun">${GUN[p.weapon] || ''}</span>${left > -1 ? `<b${left < 10 ? ' class="low"' : ''}>${left}</b>` : ''}</div>`);
  }
  // the engine's medals lay under our plates. It still calls them out and keeps their time; the page takes the number of pictures from it (0: it draws none) and shows them itself
  let shown = 0, until = 0;
  function medals(cg, media) {
    const box = el('medals'), now = performance.now();
    if (cg.rewardTime !== shown) {
      shown = cg.rewardTime; const n = cg.rewardCount[0], name = n > 0 && ['Impressive', 'Excellent', 'Gauntlet', 'Defend', 'Assist', 'Capture'].find((k) => media['medal' + k] === cg.rewardShader[0]); cg.rewardCount[0] = 0;
      if (name) { const img = `<img src="ui/medal-${name.toLowerCase()}.webp" alt="${name}">`; set(box, n > 5 ? `${img}<b>${n}</b>` : img.repeat(n)); until = now + 2800; }
    }
    box.hidden = now > until;
  }
  function draw(p, on) {
    const g = st(); el('score').hidden = !on; el('body').hidden = !on || !g; el('tab').hidden = !(on && g?.cg.showScores); if (!on || !g) { el('word').hidden = el('medals').hidden = true; return; }
    body(p, g.cg); medals(g.cg, g.cgs.media);
    const {cg, cgs} = g, mine = p.persistant[0], none = (n) => n === -9999 ? 0 : n, clock = left();
    if (team()) set(el('score'), `<b class="red">${none(cgs.scores1)}</b><span>YOU ARE RED</span><b class="blue">${none(cgs.scores2)}</b><span>TO ${cgs.capturelimit}</span><b>${clock}</b>`);
    else set(el('score'), `<span>YOU</span><b class="own">${mine}</b><span>BEST FOE</span><b>${none(cgs.scores1 === mine && p.persistant[2] % 0x4000 === 0 ? cgs.scores2 : cgs.scores1)}</b><span>TO ${cgs.fraglimit}</span><b>${clock}</b>`);
    if (cg.showScores) fill(el('tab').firstElementChild);
    // one line at a time: who got you, a flag brought home, the end drawing near, or what to do now (flags.js)
    const now = [none(cgs.scores1), none(cgs.scores2)];
    if (team() && now[0] !== was[0] || team() && now[1] !== was[1]) { if (now[0] + now[1] > 0) { cry = now[0] > was[0] ? ['YOUR TEAM BROUGHT A FLAG HOME', 'good'] : ['THEY BROUGHT YOUR FLAG HOME', 'bad']; cheer = performance.now() + 3500; } was = now; }
    let line = ['', ''];
    if (p.pm_type === 3) line = [`${cg.killerName ? safe(cg.killerName) + ' GOT YOU' : 'YOU ARE DOWN'}. ${touch ? 'TAP FIRE' : 'CLICK'} TO GO ON`, 'bad'];
    else if (performance.now() < cheer) line = cry;
    else if (Aim.loading()) line = ['EMPTY. LOADING THE GUN', 'bad'];
    else if (clock === '0:00') line = [team() ? 'NEXT FLAG WINS' : 'NEXT ONE WINS', 'good'];
    else if (team()) line = Flags.task(p);
    const w = el('word'); w.hidden = !line[0]; w.className = line[1]; if (w.textContent !== line[0]) w.textContent = line[0];
  }
  function fill(box) {
    const {cg, cgs} = st(), all = cg.scores.slice(0, cg.numScores).filter((s) => who(s.client).infoValid), me = cg.snap.ps.clientNum;
    const row = (s, i) => `<tr${s.client === me ? ' class="me"' : ''}><td>${i + 1}</td><td>${s.client === me ? 'YOU' : safe(who(s.client).name).toUpperCase()}</td><td>${s.score}</td></tr>`;
    const list = (t, head, cls) => `<table class="${cls}"><thead><tr><th colspan="2">${head[0]}</th><th>${head[1]}</th></tr></thead><tbody>${all.filter((s) => !t || who(s.client).team === t).map(row).join('')}</tbody></table>`;
    set(box, team() ? list(1, ['YOUR TEAM', cgs.scores1], 'red') + list(2, ['THEIR TEAM', cgs.scores2], 'blue') : list(0, ['', 'POINTS'], ''));
  }
  function verdict(p) {
    const {cgs} = st();
    if (team()) return cgs.scores1 === cgs.scores2 ? 'A DRAW' : cgs.scores1 > cgs.scores2 ? 'YOUR TEAM WON' : 'YOUR TEAM LOST';
    const place = p.persistant[2] % 0x4000 + 1; return place === 1 ? 'YOU WON THE MATCH' : `YOU CAME ${['', '1ST', '2ND', '3RD', '4TH'][place] || place + 'TH'}`;
  }
  return {draw, fill, verdict, friend: (n, p) => !!st() && team() && who(n)?.team === p.persistant[3]};
})();
