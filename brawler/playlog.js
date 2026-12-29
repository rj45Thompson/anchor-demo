// The play log (RJ 12-25: "add logs, then we can play test and review"). Always on, cheap: a ring of the last 600 lines, kept in localStorage ('suds.playlog') and on window.__sudsLog.
// With ?log=1 a small LOG button copies it to the clipboard. What it writes: a line per street / door / buy / ko / hit-run / zone, and a WARNING line for the things a player calls "messed up":
//   BACKWARD  a fighter walked backward (velocity against its facing) for over 0.3 s
//   WRONGWAY  a free hero faced against a pushed stick for over 0.25 s
//   ARMS      a hand more than 1.25 arm-lengths from its shoulder, or on the floor, or inside the body, for over 0.2 s
//   HITCH     a frame over 100 ms
export function createPlayLog() {
  const lines = []; let t = 0, dirty = false, saveT = 0; const st = new Map();
  const push = (s) => { lines.push(`t=${t.toFixed(1)} ${s}`); if (lines.length > 600) lines.shift(); dirty = true; };
  const log = { lines, text: () => lines.join('\n'), push };
  globalThis.__sudsLog = lines;
  const track = (key, bad, hold, make) => { let s = st.get(key); if (!s) st.set(key, s = {run: 0, said: false}); if (bad) { s.run += log.dt; if (s.run > hold && !s.said) { s.said = true; push(make()); } } else { s.run = 0; s.said = false; } };
  log.tick = (g, dt, view, inputs, area) => {
    t += dt; log.dt = dt;
    if (view?.facingFixes?.length) for (const l of view.facingFixes.splice(0)) push('WARNING ' + l);   // the picture's last word (core/facing): a body drawn the wrong way was set right, and this says in which state
    if (dt > 0.1) push(`HITCH ${Math.round(dt * 1000)} ms in ${area}`);
    for (const f of g.fighters) {
      if (f.state === 'ko' || f.away) continue; const id = f.id, name = f.player >= 0 ? `P${f.player + 1} ${f.kind}` : f.kind;
      track('b' + id, f.state === 'walk' && Math.abs(f.vx) > 0.5 && f.vx * f.face < 0, 0.3, () => `WARNING BACKWARD ${name} x=${f.x.toFixed(1)} face=${f.face} vx=${f.vx.toFixed(1)} in ${area}`);
      if (f.player >= 0) { const sx = Math.abs(inputs?.[f.player]?.x || 0) > 0.15 ? Math.sign(inputs[f.player].x) : 0; track('w' + id, (f.state === 'walk' || f.state === 'idle') && sx && f.face !== sx && !g.door, 0.25, () => `WARNING WRONGWAY ${name} face=${f.face} stick=${sx} state=${f.state}`); }
      const p = view?.puppets?.get(id), B = p?.actor?.bones;
      if (B && f.state !== 'down' && f.state !== 'getup' && !f.zh) {
        p.root.updateMatrixWorld(true);
        for (const [sh, el, ha] of [['LeftArm', 'LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm', 'RightHand']]) {
          if (!B[sh] || !B[ha]) continue; const a = B[sh].getWorldPosition(log._a ||= new B[sh].position.constructor()), h = B[ha].getWorldPosition(log._h ||= new B[sh].position.constructor()), e = B[el]?.getWorldPosition(log._e ||= new B[sh].position.constructor());
          const arm = e ? a.distanceTo(e) + e.distanceTo(h) : 0.6 * p.root.scale.x, reach = a.distanceTo(h), root = p.root.position.y;
          track(`a${id}${sh}`, f.state !== 'ko' && ((arm && reach > arm * 1.25) || h.y < root + 0.08), 0.2, () => `WARNING ARMS ${name} ${sh} reach=${reach.toFixed(2)} arm=${arm.toFixed(2)} handY=${(h.y - root).toFixed(2)} state=${f.state} move=${f.move || '-'} gear=${(f.gear || []).join('+')}`);
        }
      }
    }
    saveT += dt; if (dirty && saveT > 4) { saveT = 0; dirty = false; try { localStorage.setItem('suds.playlog', lines.slice(-300).join('\n')); } catch (e) { /* full */ } }
  };
  log.event = (e, g, area) => {
    switch (e.type) {
      case 'area': push(`AREA ${e.id || area}`); break;
      case 'door': case 'doorEnd': push(`${e.type.toUpperCase()}`); break;
      case 'buy': push(`BUY ${e.item} money=${g.money}`); break;
      case 'ko': { const f = g.fighters.find((o) => o.id === e.id); push(`KO ${f ? (f.player >= 0 ? 'P' + (f.player + 1) : f.kind) : e.id}`); break; }
      case 'zone': push(`ZONE ${e.on ? 'start' : 'end'}`); break;
      case 'behind': push(`BEHIND-CUE ${e.side}`); break;
      case 'boss': push(`BOSS ${e.kind}`); break;
      case 'over': push('GAME-OVER'); break;
    }
  };
  addEventListener('pagehide', () => { try { localStorage.setItem('suds.playlog', lines.slice(-300).join('\n')); } catch (e) { /* full */ } });
  if (new URLSearchParams(location.search).get('log') === '1') {
    const b = document.createElement('button'); b.textContent = 'LOG'; b.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99;padding:4px 8px;font:700 12px sans-serif;opacity:.6'; b.onclick = () => { navigator.clipboard?.writeText(log.text()); b.textContent = 'COPIED ' + lines.length; setTimeout(() => (b.textContent = 'LOG'), 1500); }; document.body.appendChild(b);
  }
  return log;
}
