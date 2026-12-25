// A fighter you shot down, watched going in: a couple of seconds from alongside him, a wing tearing away. Now and then only,
// never while somebody is close enough to be hitting us, and any key or touch ends it.
import * as THREE from 'three';
const LEN = 2.6, EVERY = 22;

export function makeKillcam(scene, camera, blocked = () => false) {
  const hint = document.createElement('div');
  hint.id = 'killcam'; hint.hidden = true;
  hint.textContent = 'Skip';
  hint.style.cssText = 'position:fixed;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:25;pointer-events:none;font:11px "Special Elite",monospace;letter-spacing:.2em;color:#bdb397;text-shadow:0 1px 4px #000;';
  document.body.append(hint);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(5, 0.22, 1.5), new THREE.MeshStandardMaterial({color: 0x3c4038, roughness: 0.6, metalness: 0.5}));
  wing.visible = false; scene.add(wing);
  let who = null, t = 0, wait = 8, kills = 0, run = null, dir = 1, hold = null;
  const seen = new Set(), at = new THREE.Vector3(), v = new THREE.Vector3();
  function end() { who = null; wing.visible = false; hint.hidden = true; wait = EVERY; hold = null; }
  const skip = () => { if (who && t > 0.35) end(); };
  addEventListener('keydown', skip, true); addEventListener('pointerdown', skip, true);
  return {
    get active() { return !!who; },
    frame(dt, battle, S) {
      if (battle !== run) { run = battle; end(); wait = 8; kills = battle.kills; seen.clear(); }
      if (S.mode !== 'play' || battle.phase !== 'run') { if (who) end(); return false; }
      wait -= dt;
      if (battle.kills > kills) {
        kills = battle.kills;
        const e = battle.enemies.filter((x) => x.state === 'down' && !seen.has(x.id)).pop();
        const danger = battle.enemies.some((x) => x.state !== 'down' && (x.firing || Math.hypot(...x.p) < 650));
        if (e && wait <= 0 && !who && !danger && !blocked()) { who = e; t = 0; dir = e.p[0] > 0 ? 1 : -1; hold = battle.damage; hint.hidden = false; }
        for (const x of battle.enemies) if (x.state === 'down') seen.add(x.id);
      }
      if (!who) return false;
      t += dt;
      if (t > LEN || !battle.enemies.includes(who)) { end(); return false; }
      battle.damage = Math.min(battle.damage, hold);   // nobody is hurt while you are watching
      battle.lull = 0;
      at.fromArray(who.p);
      const k = t / LEN, a = 0.7 + k * 0.9;
      camera.position.set(at.x + Math.sin(a) * 34 * dir, at.y + 9 - k * 5, at.z + Math.cos(a) * 34);
      camera.up.set(0, 1, 0); camera.lookAt(at); camera.rotateZ(0.12 * dir * k);
      // the wing lets go half a second in and tumbles away behind him
      wing.visible = t > 0.5;
      const w = Math.max(0, t - 0.5);
      v.set(-dir * (3 + 16 * w), 1 + 5 * w - 6 * w * w, 4 + 26 * w);
      wing.position.copy(at).add(v); wing.rotation.set(w * 7, w * 4, w * 9);
      return true;
    },
    hide() { if (who) for (const c of camera.children) if (!c.userData.keepVisible) c.visible = false; },
  };
}
