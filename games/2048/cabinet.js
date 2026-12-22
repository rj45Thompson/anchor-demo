// Added for the arcade cabinet (the game itself is in js/): fit the screen, on-screen arrows, small sounds.
(function () {
  var box = document.querySelector('.container');
  function fit() {
    var tall = innerHeight > innerWidth * 1.1;
    document.body.classList.toggle('tall', tall);
    var w = tall ? 500 : 820, h = tall ? 860 : 500, v = 0;
    if (tall) { h = Math.max(860, Math.min(1240, Math.floor((innerHeight - 12) / ((innerWidth - 12) / 500)))); v = h - 860; }
    box.style.height = h + 'px'; box.style.setProperty('--v', v + 'px');
    box.style.setProperty('--fit', Math.min((innerWidth - 12) / w, (innerHeight - 12) / h));
    vista(v);
  }
  // the hero picture over the board on tall screens: dusk over a ridge, a balanced cairn. Flat colours, the repo's own rock texture on the stones.
  var rock = new Image(); rock.src = 'art/rock1.webp'; rock.onload = function () { vista(lastV, true); }; var lastV = -1, cv = document.createElement('canvas'); cv.id = 'vista'; box.insertBefore(cv, box.firstChild);
  function vista(v, force) {
    if (!force && v === lastV) return; lastV = v; cv.style.display = v > 40 ? 'block' : 'none'; if (v <= 40) return;
    var W = 500, S = 2; cv.width = W * S; cv.height = v * S; cv.style.height = v + 'px'; var g = cv.getContext('2d'); g.scale(S, S); g.imageSmoothingEnabled = false;
    var bands = ['#2a2438', '#3a2d4a', '#5a3a58', '#8a4a5e', '#c2655a', '#e08a58'], bh = (v * .72) / bands.length;
    bands.forEach(function (c, i) { g.fillStyle = c; g.fillRect(0, i * bh, W, bh + 1); });
    g.fillStyle = '#ffd89a'; g.beginPath(); g.arc(360, v * .56, 34, 0, 7); g.fill(); g.fillStyle = '#fff0cc'; g.beginPath(); g.arc(360, v * .56, 24, 0, 7); g.fill();
    g.fillStyle = '#fff'; for (var i = 0; i < 26; i++) { var q = Math.sin(i * 91.7) * 43758.5; q -= Math.floor(q); var r = Math.sin(i * 12.9) * 9999; r -= Math.floor(r); g.globalAlpha = .4 + r * .5; g.fillRect(q * W, r * v * .3, 2, 2); } g.globalAlpha = 1;
    function ridge(base, amp, col, k) { g.fillStyle = col; g.beginPath(); g.moveTo(0, v); for (var x = 0; x <= W; x += 10) g.lineTo(x, base - Math.abs(Math.sin(x / k + 1)) * amp - Math.sin(x / (k * .37)) * amp * .18); g.lineTo(W, v); g.fill(); }
    ridge(v * .70, v * .28, '#4a3552', 62); ridge(v * .80, v * .2, '#2f2540', 44); ridge(v * .91, v * .1, '#1a1722', 30);
    // the cairn: five stones, each a different size, tilted a little, rock texture tinted by colour
    var cx = 150, base = v - 6, st = [[64, 24, '#8a8478', -.04], [50, 21, '#a39b8c', .05], [38, 18, '#b8b0a0', -.06], [27, 15, '#8f9a86', .07], [17, 12, '#cfc8bd', -.03]], y = base;
    g.fillStyle = '#00000066'; g.beginPath(); g.ellipse(cx + 6, base + 2, 52, 7, 0, 0, 7); g.fill();
    st.forEach(function (s, i) { y -= s[1] * 1.6; g.save(); g.translate(cx + (i % 2 ? 3 : -2), y + s[1] * .8); g.rotate(s[3]); g.beginPath(); g.ellipse(0, 0, s[0], s[1], 0, 0, 7); g.clip(); g.fillStyle = s[2]; g.fillRect(-s[0], -s[1], s[0] * 2, s[1] * 2); if (rock.complete && rock.naturalWidth) { g.globalAlpha = .55; g.globalCompositeOperation = 'multiply'; g.drawImage(rock, -s[0], -s[1], s[0] * 2, s[1] * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } g.fillStyle = '#ffffff30'; g.fillRect(-s[0], -s[1], s[0] * 2, s[1] * .35); g.restore(); g.strokeStyle = '#0006'; g.lineWidth = 2; g.save(); g.translate(cx + (i % 2 ? 3 : -2), y + s[1] * .8); g.rotate(s[3]); g.beginPath(); g.ellipse(0, 0, s[0], s[1], 0, 0, 7); g.stroke(); g.restore(); });
    g.fillStyle = '#e8e2d6'; g.font = '700 44px "Chakra Petch",sans-serif'; g.textAlign = 'right'; g.fillText('CAIRN', W - 18, v - 28); g.fillStyle = '#e0a13a'; g.font = '700 14px "Chakra Petch",sans-serif'; g.fillText('STACK THE STONES TO 2048', W - 18, v - 8);
  }
  addEventListener('resize', fit);
  fit();
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);

  // a recorded tile click (sources in sfx/SOURCES.md), pitched by what the move earned
  var ac = null, muted = localStorage.getItem('classics.muted') === '1', played = 0, tile = null, button = document.querySelector('.sound');
  if (muted) button.textContent = 'Sound off';
  function wake() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!ac && Ctx) {
      ac = new Ctx();
      fetch('sfx/tile.mp3').then(function (r) {
        if (!r.ok) throw new Error('tile.mp3: HTTP ' + r.status);
        return r.arrayBuffer();
      }).then(function (a) { return ac.decodeAudioData(a); }).then(function (b) { tile = b; });
    }
    if (ac && ac.state !== 'running') ac.resume();
  }
  addEventListener('pointerdown', wake, true);
  addEventListener('keydown', wake, true);
  function blip(freq, len) {
    if (muted || !ac || ac.state !== 'running' || !tile) return;
    var s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = tile;
    s.playbackRate.value = Math.min(2, freq / 300);
    g.gain.value = len > 0.1 ? 0.9 : 0.45;
    s.connect(g).connect(ac.destination);
    s.start();
    played++;
  }
  // stone voices made in code: a low thud under every merge (heavier for a bigger stone), a boulder's crash, its crumble
  function thud(w, rumble) {
    if (muted || !ac || ac.state !== 'running') return;
    var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(rumble ? 70 : 140 - w * 8, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    g.gain.setValueAtTime(rumble ? 0.9 : Math.min(0.7, 0.25 + w * 0.05), t); g.gain.exponentialRampToValueAtTime(0.001, t + (rumble ? 0.5 : 0.24));
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.55);
    grit(rumble ? 0.35 : 0.12, rumble ? 900 : 2400);
  }
  function grit(len, hz) {
    var n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = hz; g.gain.value = 0.5; s.buffer = b; s.connect(f).connect(g).connect(ac.destination); s.start();
  }
  function shake() { document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake'); }
  window.__cairnSound = { thud: thud, grit: grit };
  button.addEventListener('click', function () { muted = !muted; try { localStorage.setItem('classics.muted', muted ? '1' : ''); } catch (e) {} button.textContent = muted ? 'Sound off' : 'Sound on'; button.blur(); });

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
  requestAnimationFrame(function () {
    var game = window.game2048, actuate = game.actuator.actuate.bind(game.actuator), last = game.score;
    game.actuator.actuate = function (grid, meta) {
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
  requestAnimationFrame(function () {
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
