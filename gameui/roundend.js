// The end of a round at a hall machine (Hoops, Skee Ball, Whack a Mole): the same scene as in Ring Roll (endstage.js): you on the podium, paper from the roof, the sign with the stars, NEW BEST, PLAY AGAIN.
// It is fetched after the machine runs, so the start stays as quick as it was. Not there yet, or never: the machine's own line and PLAY AGAIN do.
//   const RE = roundEnd(scene, loader, { r, cam, go, base: '../../../', color, ball: () => mesh, stars: [20, 40], to, toName, free: () => no throw is under way, tone: (freq) => beep, wide: how much of the height the group fills sideways });
//   RE.open(score, best, fresh)     every frame, camera placed: RE.tick(ms)     RE.close() when a round starts
const plate = new URL('../arcade/ui/plate.svg', import.meta.url).href;
const CSS = `body.ended .plate.hud{opacity:0}#paper{position:fixed;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}#paper[hidden],#menu[hidden],#menu [hidden]{display:none!important}
#menu{position:fixed;inset:0;z-index:4;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:12px;padding:12px 12px calc(env(safe-area-inset-bottom) + 24px);pointer-events:none}#menu:not(.scene) #cam{display:none}
#menu .btn{pointer-events:auto;position:static;box-sizing:border-box;min-width:140px;min-height:52px;padding:6px 20px;border:8px solid transparent;border-image:url(${plate}) 12 fill;background:none;color:#fff;font:400 22px Impact,"Haettenschweiler","Arial Narrow Bold",sans-serif;letter-spacing:.06em;line-height:1.25;white-space:pre;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent}#menu #go{min-width:210px;min-height:66px;font-size:clamp(26px,7vw,32px)}`;
export function roundEnd(scene, loader, { r, cam, go, base, color, ball, stars, to, toName, free, tone, wide }) {
  const mk = (tag, id, text) => { const e = document.createElement(tag); if (id) e.id = id; if (text) e.textContent = text; return e; }, st = mk('style'); st.textContent = CSS; document.head.append(st);
  const menu = mk('div', 'menu'), row = mk('div', 'arow'), other = mk('button', 'cam', toName), paper = mk('canvas', 'paper'); menu.hidden = paper.hidden = true; other.type = 'button'; other.className = go.className = 'btn'; go.textContent = 'PLAY AGAIN'; other.onclick = () => { location.href = to; };
  row.append(go); menu.append(row, other); document.body.append(paper, menu); const g = paper.getContext('2d'); let END = null, want = null;
  const show = () => { if (!END || !want) return; const { score, best, fresh } = want; want = null; document.querySelector('#say').classList.remove('on'); document.body.classList.add('ended'); paper.hidden = false;
    END.open(menu, { players: [{ color, mark: 'YOU', score }], stars: score >= stars[1] ? 3 : score >= stars[0] ? 2 : score > 0 ? 1 : 0, text: `${score} POINTS`, line: fresh ? 'NEW BEST!' : `BEST: ${best}`, tone }); };
  setTimeout(() => import('./endstage.js').then((m) => m.endStage(scene, loader, { base, ball, renderer: r, free, dist: 1.2, wide })).then((e) => { END = e; show(); return e.warm(1); }).catch((e) => console.warn('round end:', e)), 600);
  return {
    get on() { return !!END?.on; },
    open(score, best, fresh) { want = { score, best, fresh }; menu.hidden = false; show(); },
    close() { want = null; menu.hidden = paper.hidden = true; document.body.classList.remove('ended'); END?.close(); },
    tick(ms) { if (!END?.on) return; const W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1); if (paper.width !== Math.round(W * d) || paper.height !== Math.round(H * d)) { paper.width = Math.round(W * d); paper.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); END.tick(cam, ms, g, W, H); },
  };
}
