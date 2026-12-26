// UC-SBF15 steps 1-3: the hero and boss select screens as 3D carousels, drawn inside the game's own scene.
//
// Reused from the owner's projects:
//  - jukebox/js/menu3d.js: the ring (items on a circle, short way round, selected faces the camera, neighbours turned and dimmer,
//    exponential ease toward the target, a pick helper). Panels became hero pedestals; the dimming multiplies each material's base colour.
//  - houseofcars/camera_rig.js: the spring-arm idea (the camera follows its target with lag instead of snapping), here as an exponential
//    lag on the eye and the look point, plus a small punch-in on every turn.
//  - houseofcars/app.js selection screen: glass panels with a neon frame in the item's colour, kicker + title, one accent button.
//
// view.js hands this file the frame (view.showcase.setHook) while a select screen is up: the stage, the boss model, the hero builder (dressHero
// through showcaseHero) and the bloom/grade stack are the fight's own, so a boss is shown at scale against its own stage set.
import {ic} from './icons.js';
import {ROSTER, BOSSES, BOSS_ATTACKS, BOSS_Z, REST} from './sim.js';

const $ = (s) => document.querySelector(s);
const mod = (a, n) => ((a % n) + n) % n;
const shortest = (d, n) => mod(d + n / 2, n) - n / 2;
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ROLE_COL = { TANK: '#e2e8f0', HEAL: '#86efac', SUP: '#7dd3fc', DPS: '#fb7185' };
const ROLE_NAME = { TANK: 'TANK', HEAL: 'HEALER', SUP: 'SUPPORT', DPS: 'DAMAGE' };

// ring geometry for the hero select (world units: the deck is 28 wide, hero height 2.9)
const HR = { R: 7.2, STEP: 0.47, Z0: 1.4, SHOW: 3.3 };
const STAND = 0.41;   // rj-tripo-8: height of the pedestal's top, where the hero's feet go

export function createSelect3d({ view, sfx, usable }) {
  const V = view.showcase, T = V.THREE, scene = V.scene, cam = V.camera;
  let story = null;
  // story.json is optional until the story helper's file lands: a 404 means "not there yet" and the card shows the ROSTER tip instead.
  // Any other failure (server error, broken JSON) is a real fault and is logged.
  fetch('story.json').then((r) => r.status === 404 ? null : r.ok ? r.json() : Promise.reject(new Error('story.json: HTTP ' + r.status)))
    .then((j) => { story = j; if (mode === 'hero') heroText(); if (mode === 'boss') bossText(); })
    .catch((e) => console.error('story.json', e));

  let mode = null;                 // 'hero' | 'boss' | null
  let wasMode = null;
  const cb = { heroChange: null, bossPick: null };
  const px = { x: 0 };             // camera lag state shared by both screens
  const eye = new T.Vector3(), look = new T.Vector3(), eyeT = new T.Vector3(), lookT = new T.Vector3();
  let kick = 0, entered = 0, t = 0;

  /* ======================= hero ring ======================= */
  const ring = new T.Group(); ring.visible = false; scene.add(ring);
  const slots = ROSTER.map((r, ch) => {
    const holder = new T.Group();
    const col = new T.Color(r.col);

    const rim = new T.Mesh(new T.TorusGeometry(1.02, 0.045, 8, 64), new T.MeshBasicMaterial({ color: col.clone(), toneMapped: false }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; rim.scale.setScalar(1.24); holder.add(rim);
    const disc = new T.Mesh(new T.CircleGeometry(0.74, 40), new T.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.25), toneMapped: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = STAND + 0.005; holder.add(disc);
    ring.add(holder);
    return { ch, r, holder, rim, disc, stone: [], hero: null, loading: false, mats: [], meshes: [], dark: null, k: 0, lockedNow: null };
  });
  // rj-tripo-8: each hero stands on props/hero-select-pedestal.glb, dimmed with its hero; the hero's colour is the inlay on top and a ring round the foot.
  V.loader.load('props/hero-select-pedestal.glb', (gl) => {
    const m = gl.scene, b = new T.Box3().setFromObject(m), n = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
    m.position.set(-c.x, -b.min.y, -c.z);
    for (const s of slots) {
      const p = new T.Group(), q = m.clone(); p.add(q); p.scale.set(2.45 / n.x, 0.47 / n.y, 2.45 / n.z);
      q.traverse((o) => { if (!o.isMesh) return; o.material = o.material.clone(); o.receiveShadow = true; s.stone.push({ m: o.material, base: o.material.color.clone() }); });
      s.holder.add(p);
    }
    view.prewarm(slots.map((s) => s.holder), false).catch((e) => console.error('select3d: pedestal shader warm-up failed', e));
  }, undefined, (e) => console.error('select3d: prop hero-select-pedestal failed to load', e));
  // The spot stays in the scene at intensity 0 off the hero screen: three.js keys every material's shader on the number of lights,
  // so hiding it rebuilt every shader in the scene at each screen change (a 2 s freeze, measured).
  const SPOT_I = 260, spot = new T.SpotLight(0xffffff, 0, 26, 0.5, 0.7, 2); scene.add(spot, spot.target);
  const cone = new T.Mesh(new T.CylinderGeometry(0.6, 1.9, 9, 28, 1, true), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.035, depthWrite: false, blending: T.AdditiveBlending, forceSinglePass: true, side: T.DoubleSide, toneMapped: false }));
  cone.visible = false; scene.add(cone);
  let hTo = 0, hAt = 0, hSel = 0, hDrag = null;

  function loadSlot(s) {
    if (s.hero || s.loading) return s.p;
    s.loading = true;
    return s.p = V.showcaseHero(s.ch).then((h) => {
      s.hero = h; h.group.position.y = STAND; h.group.rotation.y = s.r.stick ? -1.1 : 0; s.holder.add(h.group);
      const seen = new Set();
      h.group.traverse((n) => { if (n.isMesh) { s.meshes.push(n); n.userData.orig = n.material; if (!seen.has(n.material)) { seen.add(n.material); s.mats.push(n.material); n.material.userData.base = n.material.color.clone(); } } });
      s.lockedNow = null;
      view.prewarm([s.holder], false).catch((e) => console.error('select3d: hero ' + s.r.n + ' shader warm-up failed', e));   // select-model-pop: compiled before the card shows it
    }).catch((e) => { s.loading = false; console.error('select3d: hero ' + s.r.n + ' did not load', e); });
  }
  function look3(s, k) {            // dim by k; a locked hero is a dark silhouette
    const locked = !usable(s.ch);
    if (locked !== s.lockedNow) {
      s.lockedNow = locked;
      if (locked && !s.dark) s.dark = new T.MeshStandardMaterial({ color: 0x0b0716, emissive: 0x2a1650, emissiveIntensity: 0.55, roughness: 0.9, metalness: 0 });
      for (const m of s.meshes) m.material = locked ? s.dark : m.userData.orig;
    }
    if (locked) s.dark.emissiveIntensity = 0.2 + 0.5 * k;
    else for (const m of s.mats) m.color.copy(m.userData.base).multiplyScalar(k);
  }
  function placeHeroes(dt) {
    const n = slots.length;
    hAt += shortestTo(hAt, hTo, n) * ease(dt, 8.5);
    for (const s of slots) {
      const d = shortest(s.ch - hAt, n), a = d * HR.STEP, ad = Math.abs(d);
      const show = ad < HR.SHOW && (!s.r.stick || ad < 0.6);   // br-select-mannequin: beside a modelled hero a stick figure reads as a model that never loaded
      s.holder.visible = show;
      if (!show) continue;
      if (ad < HR.SHOW - 0.4) loadSlot(s);
      const near = Math.max(0, 1 - ad), k = 0.22 + 0.78 * near;
      s.holder.position.set(Math.sin(a) * HR.R, 0, HR.Z0 - HR.R + Math.cos(a) * HR.R);
      s.holder.rotation.y = -a * 0.75;
      const sc = 0.88 + 0.14 * near; s.holder.scale.setScalar(sc);
      s.k = k;
      s.rim.material.color.set(s.r.col).multiplyScalar(0.25 + 1.6 * near);
      s.disc.material.color.set(s.r.col).multiplyScalar(0.06 + 0.4 * near);
      for (const p of s.stone) p.m.color.copy(p.base).multiplyScalar(k);
      if (s.hero) {
        look3(s, k);
        s.hero.update(dt, t);
        s.hero.group.rotation.y = (s.r.stick ? -1.1 : 0) + near * Math.sin(t * 0.6) * 0.35;
      }
    }
    const cur = slots[hSel];
    spot.intensity = SPOT_I; cone.visible = true;
    const c = new T.Color(cur.r.col).lerp(new T.Color(0xffffff), 0.55);
    spot.color.copy(c); cone.material.color.copy(c);
    const p = cur.holder.position;
    spot.position.set(p.x * 0.5, 10.5, p.z + 3.2); spot.target.position.copy(p).y += 1.3; spot.target.updateMatrixWorld();
    cone.position.set(p.x, 4.8, p.z);
  }
  const shortestTo = (a, b, n) => shortest(b - a, n);

  // card-phone-overflow (AAA loop): the team-play line and backstory scroll inside the hero card; fade the last line while more is below
  function storyFade() {
    const e = $('#dmore');
    if (e) e.classList.toggle('more', e.scrollHeight - e.clientHeight - e.scrollTop > 2);
  }
  if (typeof document !== 'undefined' && $('#dmore')) {
    $('#dmore').addEventListener('scroll', storyFade, { passive: true });
    addEventListener('resize', () => requestAnimationFrame(storyFade));
  }

  function heroText() {
    const r = ROSTER[hSel], open = usable(hSel), st = story && story.heroes && story.heroes[r.n];
    $('#dname').innerHTML = ic(r.ic) + ' ' + esc(r.n); $('#dname').style.color = r.col;
    const rl = $('#drole'); rl.textContent = ROLE_NAME[r.role]; rl.style.color = rl.style.borderColor = ROLE_COL[r.role];
    $('#dtag').textContent = st ? st.tagline : '';
    $('#dstory').textContent = st && open ? st.backstory : '';
    const tip = $('#dtip');
    tip.textContent = !open ? (st && st.unlockLine ? st.unlockLine : 'Beat the Mega Boss, the Void Colossus, to unlock ' + r.n + '.')
      : st ? 'Team play: ' + st.teamHook : 'Team play: ' + r.tip;
    tip.classList.toggle('lockmsg', !open);
    $('#bFight').disabled = !open;
    // super-badge: the super gets a gold edge and a SUPER tag instead of the word "SUPER:" inside its text
    $('#detail').innerHTML = open ? r.ab.map((a) => `<div${a.sup ? ' class="su"' : ''}><strong>${ic(a.ic)} ${esc(a.n)} <span>· ${a.cd}s</span>${a.sup ? '<em class="sutag">SUPER</em>' : ''}</strong>${esc(a.sup ? a.d.replace(/^SUPER:\s*(.)/, (m, c) => c.toUpperCase()) : a.d)}</div>`).join('')
      : r.ab.map(() => `<div class="lk"><strong>${ic('🔒')} ???</strong>Locked</div>`).join('');
    $('#dmore').scrollTop = 0; requestAnimationFrame(storyFade);   // card-phone-overflow: a new hero's text starts at its top
    $('#select').style.setProperty('--c', r.col);
    $('#hcount').textContent = (hSel + 1) + ' / ' + ROSTER.length;   // ui-hero-count: a number a thumb can read; the 22 dots are for a mouse
    const dots = $('#hdots').children; for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i === hSel);
  }
  function buildDots() {
    const box = $('#hdots'); box.innerHTML = '';
    ROSTER.forEach((r, i) => { const b = document.createElement('button'); b.tabIndex = -1; b.title = usable(i) ? r.n : 'Locked'; b.style.setProperty('--c', r.col); b.className = usable(i) ? '' : 'lk'; b.onclick = () => heroGo(i); box.appendChild(b); });
  }
  function heroGo(i, quiet) {
    i = mod(i, ROSTER.length);
    if (i === hSel && quiet) return;
    const moved = i !== hSel;
    hSel = i; hTo = hAt + shortest(i - hAt, ROSTER.length);
    kick = 1; heroText();
    if (moved && !quiet) sfx.play('ui_click');
    if (cb.heroChange) cb.heroChange(i);
  }
  // a float target while a finger drags; the selection is the nearest hero
  function heroDragTo(f) { hTo = f; const i = mod(Math.round(f), ROSTER.length); if (i !== hSel) { hSel = i; kick = 0.6; heroText(); sfx.play('ui_click'); if (cb.heroChange) cb.heroChange(i); } }

  /* ======================= boss select ======================= */
  let seeded = false, seedFor = null, bSel = 0, shown = null, bx = 0, bState = 'in', bDir = 1, info = { done: [], n: 0 };
  const open = (id) => { const d = BOSSES.find((b) => b.id === id); return !(info.done.includes(id)) && !(d.mega && info.n < 5); };
  const sigs = (id) => Object.values(BOSS_ATTACKS).filter((a) => a.sig === id).map((a) => a.n);

    // rj-ui-boss-star-pips: difficulty as carved pip images (ui/pip_on, ui/pip_off), on the info card and under each tile
    const pips = (n) => `<span class="pips" role="img" aria-label="Difficulty ${n} of 5">${'<b class="on"></b>'.repeat(n)}${'<b></b>'.repeat(5 - n)}</span>`;
    // rj-ui-boss-lock-padlock: a locked tile wears the carved padlock (ui/padlock) and how far the player is from opening it
    const padlock = () => `<span class="padlock" role="img" aria-label="Locked: ${info.n} of 5 bosses beaten"><b></b>${info.n}/5</span>`;
  function bossText() {
    const d = BOSSES[bSel], st = story && story.bosses && story.bosses[d.id], beaten = info.done.includes(d.id), lockd = d.mega && info.n < 5;
    $('#bname').textContent = (d.mega ? 'MEGA · ' : '') + d.n; $('#bname').style.color = d.laser;
    $('#bstars').innerHTML = pips(d.stars);
    $('#btitle').textContent = st ? st.title : '';
    $('#bstory').textContent = st ? st.backstory : d.tip;
    $('#bsig').innerHTML = '<b>SIGNATURE MOVES</b>' + sigs(d.id).map((n) => `<span>${esc(n)}</span>`).join('');
    $('#bsel').style.setProperty('--c', d.laser);
    $('#bstamp').hidden = !beaten; $('#bchain').hidden = !lockd;
    $('#bsFight').disabled = beaten || lockd;
    $('#bsFight').textContent = beaten ? 'DEFEATED' : lockd ? 'BEAT THE FIVE FIRST' : 'FIGHT ' + (d.n.includes(' the ') ? d.n.split(' ')[0] : d.n.split(' ').slice(-1)[0]).toUpperCase();   // "Vharaxis the World Eater" is VHARAXIS
    [...$('#bthumbs').children].forEach((b, i) => b.classList.toggle('sel', i === bSel));
  }
  function bossGo(i, quiet) {
    i = mod(i, BOSSES.length);
    if (i === bSel) return;
    bDir = shortest(i - bSel, BOSSES.length) >= 0 ? 1 : -1;
    bSel = i; bState = 'out'; kick = 1; bossText();
    if (!quiet) sfx.play('ui_click');
  }
  function applyBossLook() {
    const d = BOSSES.find((b) => b.id === shown); if (!d) return;
    const beaten = info.done.includes(d.id), lockd = d.mega && info.n < 5;
    // a beaten boss is a dark shape (final pass 2026-12-10): at 0.08 the sunset stage's strong key light still drew the Champion in full colour
    // (polish/out/final/beaten_*); 0.015 keeps the silhouette and the rim readable and the colour gone
    const k = lockd ? 0 : beaten ? 0.015 : 1;
    for (const m of V.boss.mats) { m.color.setScalar(k); m.emissiveIntensity = lockd ? 0 : (beaten ? 0 : 0.5 * Math.min(1, V.bossGlow)); }
  }
  function placeBoss(dt) {
    const want = BOSSES[bSel].id;
    if (bState === 'out' && shown) {
      bx += bDir * -1 * dt * (30 + Math.abs(bx) * 6);
      if (Math.abs(bx) >= 50) { bx = bDir * 50; V.setStage(want); V.setBoss(want); if (V.bossId === want) { shown = want; bState = 'in'; } }
    } else if (shown !== want || V.bossId !== want) {
      V.setStage(want); V.setBoss(want); if (V.bossId === want) { shown = want; bState = 'in'; }
    } else bx += (0 - bx) * ease(dt, 6.5);
    const def = BOSSES.find((b) => b.id === (V.bossId || want));
    V.bossRoot.position.set(bx, 0, BOSS_Z);
    V.boss.pivot.position.y = REST * def.h / 40 + Math.sin(t * 1.3) * 0.25;
    V.boss.pivot.rotation.set(0, Math.sin(t * 0.3) * 0.18 + bx * 0.03, 0);
    V.boss.pivot.visible = V.bossId === shown && !!shown;
    V.tickStage(dt);
    applyBossLook();
  }
  function buildThumbs() {
    const box = $('#bthumbs'); box.innerHTML = '';
    BOSSES.forEach((d, i) => {
      const b = document.createElement('button'), beaten = info.done.includes(d.id), lockd = d.mega && info.n < 5;
      b.className = 'bt' + (beaten ? ' done' : '') + (lockd ? ' lock' : '') + (d.mega ? ' mega' : '');
      b.style.setProperty('--c', d.laser); b.title = d.n; b.tabIndex = -1;
      b.innerHTML = `<img src="bosses/${d.id}.webp" alt=""><i>${beaten ? '✓' : lockd ? padlock() : pips(d.stars)}</i>`;
      b.onclick = () => bossGo(i); box.appendChild(b);
    });
  }

  /* ======================= frame ======================= */
  // STACK layout (index.html, @media (max-aspect-ratio:5/4)): the info card sits under the carousel, so the 3D picture is framed in the
  // band between the title and the card. stackArea() reads that band from the DOM; the arrows take its centre line (--s3cy).
  const STACK_ASPECT = 1.25;
  const STACK_DIR = new T.Vector3(0, 1.35, 9.1).normalize();     // the hero camera's view direction (eye minus look), unchanged from the wide layout
  const stackDist = (h, ppu, fov) => (h / ppu) / (2 * Math.tan(fov * Math.PI / 360));
  function stackArea(w, h) {
    const side = $(mode === 'hero' ? '#hside' : '#bsel'), ttl = $(mode === 'hero' ? '#selTitle' : '#bsTitle');
    const top = ttl ? ttl.getBoundingClientRect().bottom + 4 : 40, bot = side.getBoundingClientRect().top - 8;
    const a = { top, bot: Math.max(top + 120, bot) }; a.h = a.bot - a.top; a.cy = (a.top + a.bot) / 2;
    const box = $(mode === 'hero' ? '#select' : '#bosssel'), v = Math.round(a.cy) + 'px';
    if (box.style.getPropertyValue('--s3cy') !== v) box.style.setProperty('--s3cy', v);
    return a;
  }
  function clearArrowLine() { for (const id of ['#select', '#bosssel']) { const b = $(id); if (b.style.getPropertyValue('--s3cy')) b.style.removeProperty('--s3cy'); } }
  let fitAt = -9, fitBox = { w: 26, h: 16, cy: 7 };
  function bossFit() {            // the boss's world box, re-measured twice a second while it stands still at the centre (the model streams in after the stage)
    if (V.bossId && V.bossId === shown && bState === 'in' && Math.abs(bx) < 0.05 && t - fitAt > 0.5) {
      fitAt = t; const b = new T.Box3().setFromObject(V.boss.pivot);
      if (isFinite(b.min.y) && b.max.y > 1) { const lo = Math.max(b.min.y, 0) - 0.8; fitBox = { w: b.max.x - b.min.x, h: b.max.y - lo, cy: (b.max.y + lo) / 2 }; }   // only what stands above the floor shows
    }
    return fitBox;
  }
  // how far the picture moves left to make room for the side panel. From 1.9:1 up it is the original tuned number (the wide look); below that
  // it blends toward whatever puts the scene's centre in the middle of the space the panel leaves (a 4:3 window used to leave the hero under the panel).
  function aspectShift() {
    const w = innerWidth, asp = w / innerHeight, orig = Math.min(0.2, 0.06 + 0.1 * Math.max(0, Math.min(1, (asp - 1.2) / 1.0)));
    const side = $(mode === 'hero' ? '#hside' : '#bsel'), t = Math.max(0, Math.min(1, (asp - 1.7) / 0.2));
    if (t >= 1 || !side) return orig;
    return Math.max(0, 0.5 - side.offsetLeft / (2 * w)) * (1 - t) + orig * t;
  }
  function frame(dt) {
    dt = Math.min(dt, 0.1); t += dt; entered = Math.min(1, entered + dt * 1.6); kick *= Math.exp(-dt * 3.2);
    pollPad(dt);
    const w = innerWidth, h = innerHeight, asp = w / h, narrow = Math.max(0, Math.min(1, (1.7 - asp) / 0.9));
    cam.aspect = asp;
    const stack = asp <= STACK_ASPECT, area = stack ? stackArea(w, h) : null;
    if (stack) cam.setViewOffset(w, h, 0, h / 2 - area.cy, w, h); else { cam.setViewOffset(w, h, w * aspectShift(), 0, w, h); clearArrowLine(); }
    const intro = 1 - (1 - entered) ** 3;       // the camera swoops in from further back and higher on entering
    if (mode === 'hero') {
      V.setStage('void'); V.setBoss('colossus');
      V.bossRoot.position.set(0, 0, BOSS_Z - (stack ? 26 : 0)); V.boss.pivot.visible = !!V.bossId; V.boss.pivot.position.y = REST + Math.sin(t * 1.3) * 0.25; V.boss.pivot.rotation.set(0, Math.sin(t * 0.3) * 0.2, 0);
      for (const m of V.boss.mats) { m.emissiveIntensity = stack ? 0.04 : 0.25; m.color.setScalar(stack ? 0.07 : 0.3); }   // tall window: the backdrop sits further back and darker, the heroes read first
      placeHeroes(dt);
      const p = slots[hSel].holder.position;
      if (stack) {
        // tall window: the chosen hero (pedestal + figure, 3.5 world units) fills 80% of the space above the card, and no more than 60% of the width for a figure with a 3.6 unit reach (arms, staffs, flames)
        cam.fov = 34;
        const ppu = Math.min(0.8 * area.h / 3.5, 0.6 * w / 3.6), d = stackDist(h, ppu, cam.fov) * (1 + (1 - intro) * 0.5);
        lookT.set(p.x * 0.5, 1.75, HR.Z0 - 0.5);
        eyeT.copy(STACK_DIR).multiplyScalar(d).add(lookT);
        eyeT.x += Math.sin(t * 0.35) * 0.25 - p.x * 0.15; eyeT.z -= kick * 0.9;
      } else {
        cam.fov = 37 + narrow * 8;
        eyeT.set(p.x * 0.35 + Math.sin(t * 0.35) * 0.25, 3.1 + narrow * 0.5 + (1 - intro) * 2.2, HR.Z0 + 8.6 + narrow * 3.2 - kick * 0.9 + (1 - intro) * 5);
        lookT.set(p.x * 0.5, 1.75, HR.Z0 - 0.5);
      }
    } else {
      placeBoss(dt);
      if (stack) {
        // tall window: the part of the boss that stands above the floor (see bossFit) fills 84% of the space above the card, or the whole width
        const fit = bossFit();
        cam.fov = 40;
        const ppu = Math.min(0.84 * area.h / fit.h, 1.0 * w / fit.w), d = stackDist(h, ppu, cam.fov) * (1 + (1 - intro) * 0.4);
        lookT.set(0, fit.cy, BOSS_Z);
        eyeT.set(Math.sin(t * 0.3) * 0.7, fit.cy + 4.5 + (1 - intro) * 2.5, BOSS_Z + d - kick * 1.4);   // a little above the middle: the floor under the boss stays in frame
      } else {
        cam.fov = 48 + narrow * 6;
        eyeT.set(Math.sin(t * 0.3) * 0.7, 3.2 + (1 - intro) * 2.5, 14 + narrow * 4 - kick * 1.4 + (1 - intro) * 7);
        lookT.set(0, 7.5, BOSS_Z);
      }
    }
    const f = ease(dt, 5.5);                    // the spring-arm lag (houseofcars/camera_rig.js)
    if (!px.init) { eye.copy(eyeT); look.copy(lookT); px.init = true; }
    eye.lerp(eyeT, f); look.lerp(lookT, f);
    cam.position.copy(eye); cam.lookAt(look); cam.updateProjectionMatrix();
    V.bloom.strength += (0.1 - V.bloom.strength) * ease(dt, 4);
    V.heroLight.position.set(0, 6, 6);
    V.tickFx(dt);
    V.draw();
  }

  /* ======================= input ======================= */
  const padPrev = {}; let padT = 0;
  function pollPad(dt) {
    padT -= dt;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) {
      if (!g) continue;
      const B = (n) => !!(g.buttons[n] && g.buttons[n].pressed), p = padPrev[g.index] || (padPrev[g.index] = {a: true, b: true});   // review 32: a pad seen for the first time counts as holding A and B
      const dir = (g.axes[0] > 0.55 || B(15)) ? 1 : (g.axes[0] < -0.55 || B(14)) ? -1 : 0;
      if (dir && (dir !== p.dir || padT <= 0)) { step(dir); padT = 0.28; }
      if (!dir) padT = Math.min(padT, 0);
      p.dir = dir;
      if (B(0) && !p.a) confirm(); if (B(1) && !p.b) back();
      p.a = B(0); p.b = B(1);
    }
  }
  const step = (d) => mode === 'hero' ? heroGo(hSel + d) : bossGo(bSel + d);
  const confirm = () => { const b = mode === 'hero' ? $('#bFight') : $('#bsFight'); if (b && !b.disabled) b.click(); else if (b) b.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 240 }); };
  const back = () => { const b = mode === 'hero' ? $('#bBack') : $('#bsLeave'); if (b) b.click(); };
  let leaveAsked = -1e9;
  addEventListener('keydown', (e) => {
    if (!mode || e.target.tagName === 'INPUT') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { step(-1); e.preventDefault(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { step(1); e.preventDefault(); }
    else if (e.code === 'Enter' || e.code === 'Space') { if (!(e.target.tagName === 'BUTTON')) { confirm(); e.preventDefault(); } }
    else if (e.code === 'Escape') {
      if (document.body.classList.contains('inshop')) return;   // the shop is over this screen: its own close takes the press
      e.preventDefault(); e.stopImmediatePropagation();
      // 4: in a shared room one stray press must not drop you out of it: the first press asks
      if (mode !== 'hero' && document.body.dataset.room && performance.now() - leaveAsked > 3000) { leaveAsked = performance.now(); const b = $('#bsRoomT'); if (b) b.textContent = 'Press again to leave the room'; return; }
      back(); }   // this press only leaves the screen (it also opened the pause sheet)
  }, true);
  let wheelT = 0;
  function wire(el) {
    let d = null;
    el.addEventListener('pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, at: mode === 'hero' ? hTo : bSel, moved: false, id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch (_) { } el.classList.add('grab'); });
    el.addEventListener('pointermove', (e) => {
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x; if (Math.abs(dx) > 8) d.moved = true;
      if (!d.moved) return;
      const unit = Math.max(70, innerWidth * (mode === 'hero' ? 0.1 : 0.16));
      if (mode === 'hero') heroDragTo(d.at - dx / unit);
      else { const i = Math.round(d.at - dx / unit); if (i !== bSel && i >= 0 && i < BOSSES.length) bossGo(i); }
    });
    const up = (e) => {
      if (!d) return; const was = d; d = null; el.classList.remove('grab');
      if (mode === 'hero') hTo = hAt + shortest(hSel - hAt, ROSTER.length);   // let go: settle on the nearest hero
      if (!was.moved) tap(e.clientX, e.clientY);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); const n = performance.now(); if (n - wheelT < 140) return; wheelT = n; step(e.deltaY > 0 || e.deltaX > 0 ? 1 : -1); }, { passive: false });
  }
  function tap(x, y) {
    if (mode === 'hero') {         // a tap on a neighbour turns the ring to it; a tap on the front hero is a double-tap-to-fight
      const best = { i: -1, d: 1e9 }, v = new T.Vector3();
      for (const s of slots) { if (!s.holder.visible) continue; v.copy(s.holder.position).setY(1.6).project(cam); const sx = (v.x * 0.5 + 0.5) * innerWidth, dd = Math.abs(sx - x); if (dd < best.d) { best.d = dd; best.i = s.ch; } }
      if (best.i >= 0 && best.d < innerWidth * 0.1) { if (best.i === hSel) { const now = performance.now(); if (now - tapT < 450) confirm(); tapT = now; } else heroGo(best.i); }
    }
  }
  let tapT = 0;
  addEventListener('resize', () => { if (mode) { cam.aspect = innerWidth / innerHeight; } });

  wire($('#select .s3hit')); wire($('#bosssel .s3hit'));
  $('#hPrev').onclick = () => heroGo(hSel - 1); $('#hNext').onclick = () => heroGo(hSel + 1);
  $('#bPrev').onclick = () => bossGo(bSel - 1); $('#bNext').onclick = () => bossGo(bSel + 1);
  buildDots();

  /* ======================= probe (polish/tools/select_layout.py measures the layout through this) ======================= */
  const corner = new T.Vector3();
  function screenRect(obj, aboveFloor) {       // the object's bounding box (only what stands above the floor, if asked) projected to CSS pixels
    obj.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(obj, true), r = { l: 1e9, t: 1e9, r: -1e9, b: -1e9 };
    if (aboveFloor) b.min.y = Math.max(b.min.y, 0);
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam);
      const x = (corner.x * 0.5 + 0.5) * innerWidth, y = (0.5 - corner.y * 0.5) * innerHeight;
      r.l = Math.min(r.l, x); r.r = Math.max(r.r, x); r.t = Math.min(r.t, y); r.b = Math.max(r.b, y);
    }
    return r;
  }
  function probe() {
    if (mode === 'hero') {
      const sel = screenRect(slots[hSel].holder), ring = { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }, heroes = [];
      for (const s of slots) {
        if (!s.holder.visible || Math.abs(shortest(s.ch - hAt, slots.length)) > 1.5) continue;
        const q = screenRect(s.holder); heroes.push(q); ring.l = Math.min(ring.l, q.l); ring.t = Math.min(ring.t, q.t); ring.r = Math.max(ring.r, q.r); ring.b = Math.max(ring.b, q.b);
      }
      return { mode, subject: sel, sticks: slots.filter((s) => s.r.stick && s.holder.visible && s.hero).map((s) => s.r.n), base: screenRect(slots[hSel].holder.children[0]), carousel: ring, heroes, settled: Math.abs(hAt - hTo) < 0.01 && kick < 0.02 && entered >= 1 && !!slots[hSel].hero, ready: !!slots[hSel].hero, loaded: slots.filter((s) => s.hero).length };   // ready: select-model-pop (shot_selpop.py)
    }
    const q = screenRect(V.boss.pivot, true);
    return { mode, subject: q, carousel: q, settled: Math.abs(bx) < 0.05 && bState === 'in' && kick < 0.02 && entered >= 1 };
  }
  window.__sbfSelect3d = { probe, goHero(i) { heroGo(i, true); hAt = hTo; buildDots(); heroText(); } };   // goHero: a fixed hero for the layout shots

  /* ======================= public ======================= */
  function setMode(m) {
    if (m === mode) return;
    if (mode && !m) { V.setHook(null); cam.clearViewOffset(); V.bossRoot.position.x = 0; ring.visible = false; spot.intensity = 0; cone.visible = false; dispatchEvent(new Event('resize')); }
    if (!mode && m) { V.setHook(frame); entered = 0; px.init = false; t = t || 0; for (const k of Object.keys(padPrev)) padPrev[k] = {a: true, b: true}; }   // review 32: the A that opened the ring is still down: it must be let go before it picks
    mode = m;
    ring.visible = m === 'hero'; spot.intensity = m === 'hero' ? SPOT_I : 0; cone.visible = m === 'hero';
    if (m === 'boss') { bState = 'out'; shown = null; bx = 0; }
    if (m === 'hero') { V.boss.pivot.visible = true; }
  }
  return {
    screen(id) { setMode(id === '#select' ? 'hero' : id === '#bosssel' ? 'boss' : null); },
    heroes: {
      get index() { return hSel; },
      set onChange(f) { cb.heroChange = f; },
      go(i) { const first = mode !== 'hero'; heroGo(i, true); if (first || true) { hAt = hTo; } buildDots(); heroText(); },
      refresh() { buildDots(); if (mode === 'hero') heroText(); },
      text: heroText,
      // select-model-pop: load hero i and the neighbours the ring shows beside it (HR.SHOW - 0.4 = 2.9 slots) before the card opens
      warm(i) { const n = slots.length; Promise.resolve(view.holdFetch(loadSlot(slots[mod(i, n)]))).then(() => { for (const d of [-1, 1, -2, 2]) loadSlot(slots[mod(i + d, n)]); }); },   // the opening hero alone first: five at once shared the bandwidth with the boss preloads and none arrived in time (shot_selpop.py --net)
    },
    bosses: {
      // info = {done:[ids], n:beaten of the five, guest:bool}; pick(id) starts that fight
      set(i, pick) {
        info = i; cb.bossPick = pick; for (const d of BOSSES) view.loadBoss(d.id);
        // the first boss screen of a visit opens on the boss picked last (save.picks.boss); UC-SBF32 2: a slip on the next fight (info.seed) opens on its boss, once per slip
        const want = info.seed && info.seed !== seedFor ? info.seed : !seeded ? info.last : null; seeded = true; if (info.seed) seedFor = info.seed;
        if (want) { const k = BOSSES.findIndex((b) => b.id === want && open(b.id)); if (k >= 0) { bSel = k; shown = null; } }
        buildThumbs();
        if (!open(BOSSES[bSel].id)) { const k = BOSSES.findIndex((b) => open(b.id)); if (k >= 0) { bSel = k; shown = null; } }
        bossText();
        $('#bsSub').textContent = info.sub || '';
      },
      get selected() { return BOSSES[bSel].id; },
      fight() { if (cb.bossPick && open(BOSSES[bSel].id)) cb.bossPick(BOSSES[bSel].id); },
    },
  };
}
