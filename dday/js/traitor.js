// Keep shooting your own side and one of your own crew turns round and ends it.
const CSS = `
#traitor { position: fixed; inset: 0; z-index: 70; display: none; overflow: hidden; background: #000; }
#traitor.on { display: block; }
#traitor img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: contrast(1.2) brightness(.85); animation: tr-in 1.25s ease-in forwards; }
#traitor .flash { position: absolute; inset: 0; background: #fff; opacity: 0; animation: tr-flash .5s 1.2s ease-out; }
#traitor canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; animation: tr-blood .25s 1.3s forwards; mix-blend-mode: multiply; }
#traitor .dark { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 45%, #2b000088, #000d 80%); opacity: 0; animation: tr-blood 1.4s 1.5s forwards; }
#traitor p { position: absolute; left: 0; right: 0; top: 34%; margin: 0; text-align: center; font: min(64px, 11vw) var(--stencil); letter-spacing: .08em; color: #e8ddc4; text-shadow: 0 0 26px #b00, 0 3px 0 #000; opacity: 0; animation: tr-blood .4s 1.75s forwards; }
#traitor .btn { position: absolute; left: 50%; top: 66%; transform: translateX(-50%); opacity: 0; visibility: hidden; animation: tr-btn .4s 2.8s forwards; }
@keyframes tr-in { from { transform: scale(1.02) rotate(0); } to { transform: scale(1.3) rotate(-2deg); } }
@keyframes tr-flash { 0% { opacity: 1; } 100% { opacity: 0; } }
@keyframes tr-blood { to { opacity: 1; } }
@keyframes tr-btn { to { opacity: 1; visibility: visible; } }
@media (prefers-reduced-motion: reduce) { #traitor img { animation: none; } #traitor .flash { display: none; } }`;

function splatter(c) {
  const w = c.width = 640, h = c.height = 360, g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 26; k++) {
    const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() ** 2 * 90;
    g.fillStyle = `rgba(${120 + Math.random() * 60 | 0}, 0, 0, ${0.65 + Math.random() * 0.35})`;
    g.beginPath();
    for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.283, q = r * (0.7 + Math.random() * 0.6); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.fill();
    for (let d = 0; d < 9; d++) { const a = Math.random() * 6.283, q = r * (1.2 + Math.random() * 2); g.beginPath(); g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, 2 + Math.random() * r * 0.14, 0, 7); g.fill(); }
    if (r > 40) g.fillRect(x - 3, y, 5 + Math.random() * 6, r + Math.random() * 140);
  }
}

export function makeTraitor({S, sound, retry}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  let box = null, masked = 0, run = null;
  function kill() {
    S.mode = 'traitor'; S.firing = false;
    document.body.dataset.mode = 'traitor';
    document.exitPointerLock?.();
    box = document.createElement('div');
    box.id = 'traitor'; box.className = 'on';
    box.innerHTML = `<img src="${new URL('../art/traitor.jpg', import.meta.url).href}" alt=""><canvas></canvas><div class="dark"></div><div class="flash"></div><p>Die, traitor.</p><button class="btn" type="button">Try again</button>`;
    splatter(box.querySelector('canvas'));
    document.body.append(box);
    // the engines run on until the shot, then everything stops
    const mine = box;
    setTimeout(() => { if (box === mine) { sound.gun(); sound.boom(40); } }, 1200);
    setTimeout(() => { if (box === mine) sound.mood('paused'); }, 2700);
    box.querySelector('.btn').onclick = () => { box.remove(); box = null; retry(); };
  }
  return {
    kill,
    update(dt, battle, mode, firingAtOwnShip) {
      if (battle !== run) { run = battle; masked = 0; }
      if (mode !== 'play' || battle.phase !== 'run' || box) return;
      masked = Math.max(0, masked + (firingAtOwnShip ? dt : -dt * 0.25));
      const hits = battle.squad.ships.reduce((n, s) => n + (s.escort ? s.ff * 2 : s.ff), 0);
      if (masked > 3 || hits >= 70) kill();
    },
  };
}
