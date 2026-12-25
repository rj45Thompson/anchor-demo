// Added for the arcade cabinet (the game itself is in js/): fit the screen, on-screen arrows, small sounds.
(function () {
  // the game is booted by challenge-ui.js (or a plain boot after 3 s): run a callback once it exists
  function whenGame(fn) { (function w() { if (window.game2048) requestAnimationFrame(fn); else requestAnimationFrame(w); })(); }
  var box = document.querySelector('.container');
  function fit() {
    var tall = innerHeight > innerWidth * 1.1;
    document.body.classList.toggle('tall', tall);
    var w = tall ? 500 : 820, h = tall ? 650 : 500, v = 0;
    if (tall) { h = Math.max(650, Math.min(1240, Math.floor((innerHeight - 12) / ((innerWidth - 12) / 500)))); v = h - 650; }
    box.style.height = h + 'px'; box.style.setProperty('--v', v + 'px');
    box.style.setProperty('--fit', Math.min((innerWidth - 12) / w, (innerHeight - 12) / h));
    vista(v);
  }
  // the hero picture over the board on tall screens: dusk over a ridge, a balanced cairn. Flat colours, the repo's own rock texture on the stones.
  var rock = new Image(); rock.src = 'art/rock1.webp'; rock.onload = function () { vista(lastV, true); }; var nStones = 1, dropK = 1, lastV = -1, cv = document.createElement('canvas'); cv.id = 'vista'; box.insertBefore(cv, box.firstChild);
  function vista(v, force) {
    if (!force && v === lastV) return; lastV = v; cv.style.display = v > 40 ? 'block' : 'none'; if (v <= 40) return;
    var W = 500, S = 2; cv.width = W * S; cv.height = v * S; cv.style.height = v + 'px'; var g = cv.getContext('2d'); g.scale(S, S); g.imageSmoothingEnabled = false;
    var bands = ['#2a2438', '#3a2d4a', '#5a3a58', '#8a4a5e', '#c2655a', '#e08a58'], bh = (v * .72) / bands.length;
    bands.forEach(function (c, i) { g.fillStyle = c; g.fillRect(0, i * bh, W, bh + 1); });
    g.fillStyle = '#ffd89a'; g.beginPath(); g.arc(360, v * .56, 34, 0, 7); g.fill(); g.fillStyle = '#fff0cc'; g.beginPath(); g.arc(360, v * .56, 24, 0, 7); g.fill();
    g.fillStyle = '#fff'; for (var i = 0; i < 26; i++) { var q = Math.sin(i * 91.7) * 43758.5; q -= Math.floor(q); var r = Math.sin(i * 12.9) * 9999; r -= Math.floor(r); g.globalAlpha = .4 + r * .5; g.fillRect(q * W, r * v * .3, 2, 2); } g.globalAlpha = 1;
    function ridge(base, amp, col, k) { g.fillStyle = col; g.beginPath(); g.moveTo(0, v); for (var x = 0; x <= W; x += 10) g.lineTo(x, base - Math.abs(Math.sin(x / k + 1)) * amp - Math.sin(x / (k * .37)) * amp * .18); g.lineTo(W, v); g.fill(); }
    ridge(v * .70, v * .28, '#4a3552', 62); ridge(v * .80, v * .2, '#2f2540', 44); ridge(v * .91, v * .1, '#1a1722', 30);
    // the cairn grows with the biggest stone on the board: one stone per doubling (2 = 1 stone ... 2048 = 11)
    var N = Math.max(1, Math.min(11, nStones)), cx = 150, base = v - 6, avail = v * .8, step = Math.min(34, avail / N), cols = ['#8a8478', '#a39b8c', '#b8b0a0', '#8f9a86', '#cfc8bd', '#a89080', '#b8a8c8', '#c9b27a', '#9ab0c0', '#d8c0a8', '#e8e2d6'];
    g.fillStyle = '#00000066'; g.beginPath(); g.ellipse(cx + 6, base + 2, 52, 7, 0, 0, 7); g.fill();
    var y = base, kk = dropK < 1 ? dropK : 1;
    for (var i = 0; i < N; i++) { var top = i === N - 1 && dropK < 1, rx = 64 * Math.pow(.86, i) * Math.min(1, step / 24 + .35), ry = Math.max(8, step * .62), tilt = Math.sin(i * 2.3) * .07; y -= step * .86; var dy = top ? -(1 - kk) * (1 - kk) * 120 : 0;
      g.save(); g.globalAlpha = top ? Math.min(1, kk * 2.2) : 1; g.translate(cx + (i % 2 ? 3 : -2), y + dy); g.rotate(tilt); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.save(); g.clip(); g.fillStyle = cols[i]; g.fillRect(-rx, -ry, rx * 2, ry * 2); if (rock.complete && rock.naturalWidth) { g.globalAlpha *= .55; g.globalCompositeOperation = 'multiply'; g.drawImage(rock, -rx, -ry, rx * 2, ry * 2); g.globalCompositeOperation = 'source-over'; } g.restore(); g.fillStyle = '#ffffff30'; g.beginPath(); g.ellipse(0, -ry * .4, rx * .8, ry * .35, 0, 0, 7); g.fill(); g.strokeStyle = '#0006'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.stroke(); g.restore(); }
    g.fillStyle = '#e8e2d6'; var small = v < 150; g.font = '700 ' + (small ? 30 : 44) + 'px "Chakra Petch",sans-serif'; g.textAlign = small ? 'center' : 'right'; g.fillText('CAIRN', small ? W * .56 : W - 18, v - (small ? 26 : 28)); g.textAlign = 'right'; g.fillStyle = '#e0a13a'; g.font = '700 14px "Chakra Petch",sans-serif'; g.fillText('STACK THE STONES TO 2048', W - 18, v - 8);
  }
  function maxTile() { var m = 2; document.querySelectorAll('.tile-container .tile:not(.tile-boulder) .tile-inner').forEach(function (e) { var n = parseInt(e.textContent, 10); if (n > m) m = n; }); return m; }
  function grow() { var n = Math.round(Math.log(maxTile()) / Math.LN2); if (n !== nStones) { var up = n > nStones; nStones = n; if (up) { dropK = 0; (function tick() { dropK += .06; vista(lastV, true); if (dropK < 1) requestAnimationFrame(tick); else { dropK = 1; vista(lastV, true); } })(); } else vista(lastV, true); } }
  new MutationObserver(grow).observe(document.querySelector('.tile-container'), { childList: true, subtree: true });
  // re-fit whenever the screen can have changed: phones report their real size late, rotate, or show/hide the address bar
  addEventListener('resize', fit); addEventListener('orientationchange', function () { setTimeout(fit, 120); }); addEventListener('load', fit); addEventListener('pageshow', fit);
  if (window.visualViewport) visualViewport.addEventListener('resize', fit);
  fit(); setTimeout(fit, 150); setTimeout(fit, 600); setTimeout(fit, 1800);
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);

  // a recorded tile click (sources in sfx/SOURCES.md), pitched by what the move earned
  var ac = null, muted = window.__auMute ? window.__auMute.muted() : (function () { try { return localStorage.getItem('classics.muted') === '1'; } catch (e) { return false; } })(), played = 0, tile = null, button = document.querySelector('.sound');
  if (muted) button.textContent = 'Sound off';
  if (window.__auMute) window.__auMute.on(function (m) { muted = m; button.textContent = m ? 'Sound off' : 'Sound on'; });
  if (window.__auMute) button.style.display = 'none';   // the shared plate speaker button (arcade/mutebtn.js) is the one control; no second 'Sound' button   // 12-25 pilot: the one shared switch (audio/mute.js)
  function wake() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!ac && Ctx) {
      ac = new Ctx();
      fetch('sfx/tile.mp3').then(function (r) {
        if (!r.ok) throw new Error('tile.mp3: HTTP ' + r.status);
        return r.arrayBuffer();
      }).then(function (a) { return ac.decodeAudioData(a); }).then(function (b) { tile = b; });
      setTimeout(function () { stoneKeys().forEach(stoneLoad); }, 300);   // the stone takes load right after the first touch
    }
    if (ac && ac.state !== 'running') ac.resume();
  }
  addEventListener('pointerdown', wake, true);
  addEventListener('keydown', wake, true);
  var outG = null; function out() { if (!outG) { outG = ac.createGain(); outG.gain.value = 0.42; outG.connect(ac.destination); } return outG; }   // 12-25: -7.5 dB for every sound here (the peak was 0.0 dB, then -2.6 at -6 dB; the house limit is -3)
  function blip(freq, len) {
    if (muted || !ac || ac.state !== 'running' || !tile) return;
    var s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = tile;
    s.playbackRate.value = Math.min(2, freq / 300);
    g.gain.value = len > 0.1 ? 0.9 : 0.45;
    s.connect(g).connect(out());
    s.start();
    played++;
  }
  // bank sounds for the moments that were silent: win, game over, a move that changed nothing (sfx/SOURCES.md)
  var bank = {}, bankLoading = {}, seq = 0, actedSeq = 0;
  function bankPlay(name, takes, gain) {
    window.__snd = window.__snd || {}; window.__snd[name] = (window.__snd[name] || 0) + 1;   // debug counter: every time a bank sound is asked for

    if (muted || !ac || ac.state !== 'running') return;
    var pick = 1 + Math.floor(Math.random() * takes), key = name + '-' + pick;
    if (name === 'refused') gain *= [1.0, 0.42][pick - 1];                // the two takes have different peaks: both land about 6 dB under the tile blip
    function go(b) { var src = ac.createBufferSource(), g = ac.createGain(); src.buffer = b; g.gain.value = gain; src.connect(g).connect(out()); src.start(); played++; }
    if (bank[key]) { go(bank[key]); return; }
    if (bankLoading[key]) return; bankLoading[key] = 1;
    fetch('sfx/' + key + '.mp3').then(function (r) { return r.arrayBuffer(); }).then(function (a) { return ac.decodeAudioData(a); }).then(function (b) { bank[key] = b; go(b); }).catch(function () { /* sound is optional */ });
  }
  function trackMove(game) {                                    // a move the board did not take: no actuate within 90 ms
    var my = ++seq;
    setTimeout(function () { if (actedSeq < my && !game.isGameTerminated()) bankPlay('refused', 2, 1.0); }, 90);
  }
  // stone voices: recorded takes (sfx/SOURCES.md); the voices made in code below play only until a take has loaded, so a missing file is never silence
  var stones = {}, stoneLoading = {}, lastCrumble = -1;
  function stoneLoad(key) {
    if (!ac || stones[key] || stoneLoading[key]) return; stoneLoading[key] = 1;
    fetch('sfx/' + key + '.mp3').then(function (r) { if (!r.ok) throw new Error(key + ': HTTP ' + r.status); return r.arrayBuffer(); })
      .then(function (a) { return ac.decodeAudioData(a); }).then(function (b) { stones[key] = b; }).catch(function () { /* the code voice stays */ });
  }
  function stoneKeys() { return ['thud-1', 'thud-2', 'thud-3', 'thud-4', 'boulder-1', 'boulder-2', 'crumble-1', 'crumble-2', 'crumble-3']; }
  function stonePlay(key, gain) {
    var b = stones[key]; if (!b) { stoneLoad(key); return false; }
    window.__snd = window.__snd || {}; window.__snd[key] = (window.__snd[key] || 0) + 1;
    var src = ac.createBufferSource(), g = ac.createGain(); src.buffer = b; g.gain.value = gain; src.connect(g).connect(out()); src.start(); played++; return true;
  }
  function thud(w, rumble) {
    if (muted || !ac || ac.state !== 'running') return;
    if (rumble) { if (stonePlay('boulder-' + (1 + Math.floor(Math.random() * 2)), 0.9)) return; }
    else if (stonePlay('thud-' + (1 + Math.min(3, Math.floor(w / 3))), Math.min(0.7, 0.25 + w * 0.05) * 1.4)) return;
    thudSynth(w, rumble);
  }
  function grit(len, hz) {
    if (muted || !ac || ac.state !== 'running') return;
    var k = Math.floor(Math.random() * 3); if (k === lastCrumble) k = (k + 1 + Math.floor(Math.random() * 2)) % 3; lastCrumble = k;   // never the same take twice
    if (stonePlay('crumble-' + (k + 1), 0.5)) return;
    gritSynth(len, hz);
  }
  function thudSynth(w, rumble) {
    var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(rumble ? 70 : 140 - w * 8, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    g.gain.setValueAtTime(rumble ? 0.9 : Math.min(0.7, 0.25 + w * 0.05), t); g.gain.exponentialRampToValueAtTime(0.001, t + (rumble ? 0.5 : 0.24));
    o.connect(g).connect(out()); o.start(t); o.stop(t + 0.55);
    gritSynth(rumble ? 0.35 : 0.12, rumble ? 900 : 2400);
  }
  function gritSynth(len, hz) {
    var n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = hz; g.gain.value = 0.5; s.buffer = b; s.connect(f).connect(g).connect(out()); s.start();
  }
  function shake() { document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake'); }
  window.__cairnSound = { thud: thud, grit: grit };
  button.addEventListener('click', function () { if (window.__auMute) { window.__auMute.set(!muted); button.blur(); return; } muted = !muted; try { localStorage.setItem('classics.muted', muted ? '1' : ''); } catch (e) {} button.textContent = muted ? 'Sound off' : 'Sound on'; button.blur(); });

  // full screen, for phones: the browser's own bars go away (hidden where a browser cannot)
  var full = document.getElementById('full');
  full.hidden = !document.fullscreenEnabled;
  full.addEventListener('click', function () {
    full.blur();
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen({navigationUI: 'hide'}).catch(function () {});
  });

  document.querySelectorAll('.arrows button').forEach(function (b) {
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); window.game2048.move(+b.dataset.dir); });
  });
  // a sound for each move that did something: higher when tiles merged
  whenGame(function () {
    var game = window.game2048, actuate = game.actuator.actuate.bind(game.actuator), last = game.score;
    var im = game.inputManager, emit0 = im.emit.bind(im), move0 = game.move.bind(game);
    im.emit = function (ev, data) { if (ev === 'move') trackMove(game); return emit0(ev, data); };
    game.move = function (dir) { trackMove(game); return move0(dir); };
    game.actuator.actuate = function (grid, meta) {
      actedSeq = seq; if (meta.terminated) { if (meta.over) bankPlay('over', 1, 0.8); else if (meta.won) bankPlay('win', 2, 0.8); }
      var gained = meta.score - last;
      last = meta.score;
      blip(gained > 0 ? 330 + 70 * Math.log2(gained) : 220, gained > 0 ? 0.14 : 0.05);
      if (gained > 0) thud(Math.log2(gained), false);
      if (meta.rockfall === 'drop') { thud(0, true); shake(); } else if (meta.rockfall === 'crumble') { grit(0.3, 3000); }
      if (gained >= 128) shake();
      actuate(grid, meta);
    };
  });

  // R sits next to WASD: a game with points in it is only thrown away on a second press
  whenGame(function () {
    var game = window.game2048, on = game.inputManager.events.restart, go = on[0];
    var b = document.querySelector('.restart-button'), armed = 0, t = 0;
    function calm() { armed = 0; clearTimeout(t); b.textContent = 'New Game'; }
    on[0] = function () {
      if (game.score > 0 && !game.isGameTerminated() && !armed) {
        armed = Date.now(); b.textContent = 'Press again to erase';
        t = setTimeout(calm, 3000);
        return;
      }
      calm(); go();
    };
  });

  // the win and game-over cards fade in after 1.2 s: until they can be read, a thumb still swiping does not press their buttons
  var card = document.querySelector('.game-message'), up = 0;
  new MutationObserver(function () {
    var on = /game-(won|over)/.test(card.className);
    if (on && !up) up = Date.now(); else if (!on) up = 0;
  }).observe(card, {attributes: true, attributeFilter: ['class']});
  ['touchend', 'click'].forEach(function (t) {
    card.addEventListener(t, function (e) {
      if (up && Date.now() - up < 1900) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  });

  // for the browser check
  window.__2048 = function () {
    var g = window.game2048;
    return {score: g.score, over: g.over, cells: JSON.stringify(g.grid.serialize().cells.map(function (c) { return c.map(function (t) { return t && t.value; }); })),
      sounds: played, audio: ac && ac.state};
  };
})();

// About: how-to and the MIT credit sit behind one button on tall screens
(function () {
  var box = document.querySelector('.container'), btn = document.createElement('button'), ov = document.createElement('div');
  btn.id = 'aboutbtn'; btn.type = 'button'; btn.textContent = 'ABOUT'; ov.id = 'about'; ov.hidden = true;
  ov.innerHTML = '<div class="aboutcard"><h2>HOW TO PLAY</h2>' + document.querySelector('.touchhow').outerHTML + '<h2>CREDIT</h2>' + document.querySelector('.credit').outerHTML + '<button type="button" id="aboutx">CLOSE</button></div>';
  box.appendChild(btn); document.body.appendChild(ov);
  btn.onclick = function () { ov.hidden = false; }; ov.querySelector('#aboutx').onclick = function () { ov.hidden = true; };
})();
