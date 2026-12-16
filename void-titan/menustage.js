// rj-menu-3 (AAA backlog, RJ 12-16): the main menu's stage and its hint line.
// Use case - actor: a player on Boss Ripper's main menu; goal: see who they will play and know what an entry does before pressing it.
//  1. The menu opens on a wide screen -> the hero they picked last stands on the stage left of the panel, which sits to the right (CSS, same query as WIDE).
//  2. They put the cursor, keyboard focus or the pad on an entry -> one line under the entries says what that entry does (FIGHT's line when none).
//  3. They press an entry -> it opens at once; the stage is handed back before the next screen draws.
//  Alternates: a narrow or tall window -> no hero, the panel stays centred; touch or a short window -> no hint line; reduced motion -> no ease-in (CSS).
import {byId} from './hubstations.js';

export const WIDE = '(min-width:1100px) and (min-aspect-ratio:3/2)';
const BACK_HINT = 'Back to the arcade.';
export const hintFor = (b) => !b ? byId.gate.hint : b.dataset.st ? byId[b.dataset.st].hint : BACK_HINT;

export function createMenuStage({view, heroFor}) {
  const V = view.showcase, T = V.THREE, cam = V.camera, mq = matchMedia(WIDE);
  const card = document.querySelector('#gamemenu'), line = document.querySelector('#gmHint');
  const HZ = 1.4, stand = new T.Group();
  const held = new Map();   // hero index -> {hero, ready}
  let id = null, on = false, t = 0, cur = null, bossWas = false;

  let hover = null, kfWas = null;   // whichever moved last wins: the cursor, or the keyboard/pad mark (.kf)
  function say() {
    const k = card.querySelector('button.kf'); if (k !== kfWas) { kfWas = k; if (k) hover = null; }
    const f = hover || k || (document.activeElement && card.contains(document.activeElement) && document.activeElement.matches('button:focus-visible') ? document.activeElement : null);
    const s = hintFor(f); if (line.textContent !== s) line.textContent = s;
  }
  card.addEventListener('pointerover', (e) => { hover = e.target.closest('button'); say(); });
  card.addEventListener('pointerleave', () => { hover = null; say(); });
  card.addEventListener('focusin', say);
  new MutationObserver(say).observe(card, {subtree: true, attributes: true, attributeFilter: ['class']});
  say();

  function want(ch) {
    if (held.has(ch)) return held.get(ch);
    const s = {hero: null, ready: false}; held.set(ch, s);
    V.showcaseHero(ch).then((h) => {
      s.hero = h;
      return view.prewarm([h.group], false).then(() => { s.ready = true; });
    }).catch((e) => { held.delete(ch); console.error('menustage: hero ' + ch + ' did not load', e); });
    return s;
  }
  function frame(dt) {
    dt = Math.min(dt, 0.1); t += dt;
    const w = innerWidth, h = innerHeight, p = card.querySelector('.in').getBoundingClientRect();
    V.setStage('void'); V.boss.pivot.visible = false;
    if (cur.ready && cur.hero.group.parent !== stand) { stand.clear(); stand.add(cur.hero.group); }
    if (cur.ready) { cur.hero.update(dt, t); cur.hero.group.rotation.y = 0.35 + Math.sin(t * 0.5) * 0.2; }
    cam.aspect = w / h; cam.fov = 32;
    cam.setViewOffset(w, h, w / 2 - p.left * 0.52, 0, w, h);   // the hero's place on screen: the middle of the space left of the panel
    cam.position.set(Math.sin(t * 0.3) * 0.15, 2.05, HZ + 8.2); cam.lookAt(0, 1.55, HZ); cam.updateProjectionMatrix();
    V.tickStage(dt); V.tickFx(dt); V.draw();
  }
  function start() {
    on = true; cur = want(heroFor());
    stand.clear(); stand.position.set(0, 0, HZ); V.scene.add(stand);
    bossWas = V.boss.pivot.visible; V.setHook(frame);
  }
  function stop() {
    on = false; V.scene.remove(stand); stand.clear();
    V.boss.pivot.visible = bossWas;
    if (V.hook === frame) V.setHook(null);
    cam.clearViewOffset(); dispatchEvent(new Event('resize'));
  }
  const sync = () => { const should = id === '#gamemenu' && mq.matches; if (should && !on) start(); else if (!should && on) stop(); };
  mq.addEventListener('change', sync);
  window.__sbfMenuStage = {state: () => ({on, ready: !!cur && cur.ready, hooked: V.hook === frame})};
  return {
    // main.js show(): called with the next card BEFORE select3d takes or leaves the frame, so two screens never hold it at once
    leave(next) { if (on && next !== '#gamemenu') { id = next; stop(); } },
    screen(next) { id = next; hover = null; say(); if (next === '#gamemenu' && on) cur = want(heroFor()); sync(); },
  };
}