// Game Agent Montage: plays media/montage.json - title cards, game clips with a live score, a wall of the AI agent's own
// screens - over a music track. The background is a WebGPU shader that pulses with the music (canvas 2D where there is
// no WebGPU). Everything shown comes from real runs; montage.json is built by the recorder (demo_build.py).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var clip = $('clip'), still = $('still'), card = $('card'), hud = $('hud'), flash = $('flash');
  var level = 0, analyser = null, bins = null, M = null, audio = null;

  // ---------- background: WebGPU, audio-reactive ----------
  var bg = $('bg');
  function size() { var d = Math.min(2, window.devicePixelRatio || 1); bg.width = innerWidth * d; bg.height = innerHeight * d; }
  size(); addEventListener('resize', size);
  var t0 = performance.now();
  function measure() {
    if (!analyser) { level *= 0.95; return; }
    analyser.getByteFrequencyData(bins);
    var s = 0; for (var i = 1; i < 12; i++) s += bins[i];
    level = level * 0.6 + (s / (11 * 255)) * 0.4;
  }
  var WGSL = [
    'struct U { t: f32, lvl: f32, w: f32, h: f32 };',
    '@group(0) @binding(0) var<uniform> u: U;',
    '@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {',
    '  var p = array<vec2f, 3>(vec2f(-1., -3.), vec2f(-1., 1.), vec2f(3., 1.)); return vec4f(p[i], 0., 1.); }',
    '@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {',
    '  let uv = (q.xy - 0.5 * vec2f(u.w, u.h)) / u.h;',
    '  let r = length(uv); let a = atan2(uv.y, uv.x);',
    '  let rings = 0.5 + 0.5 * sin(18.0 * r - u.t * 2.2 - u.lvl * 6.0);',
    '  let rays = 0.5 + 0.5 * sin(a * 8.0 + u.t * 0.7);',
    '  let glow = exp(-r * (2.6 - 1.4 * u.lvl));',
    '  let pink = vec3f(1.0, 0.24, 0.6); let cyan = vec3f(0.18, 0.89, 1.0);',
    '  let c = mix(cyan, pink, rays) * (0.10 + 0.55 * u.lvl) * rings * glow + vec3f(0.03, 0.015, 0.06);',
    '  return vec4f(c, 1.0); }'].join('\n');
  function fallback2d() {
    var g = bg.getContext('2d');
    (function draw() {
      measure();
      var w = bg.width, h = bg.height, t = (performance.now() - t0) / 1000;
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * (0.5 + level));
      gr.addColorStop(0, 'rgba(255,61,154,' + (0.15 + level * 0.5) + ')');
      gr.addColorStop(0.5 + 0.1 * Math.sin(t), 'rgba(45,226,255,' + (0.08 + level * 0.3) + ')');
      gr.addColorStop(1, '#07040f');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      requestAnimationFrame(draw);
    })();
  }
  (async function webgpu() {
    try {
      if (!navigator.gpu) return fallback2d();
      var ad = await navigator.gpu.requestAdapter(); if (!ad) return fallback2d();
      var dev = await ad.requestDevice(), ctx = bg.getContext('webgpu'), fmt = navigator.gpu.getPreferredCanvasFormat();
      ctx.configure({ device: dev, format: fmt, alphaMode: 'opaque' });
      var mod = dev.createShaderModule({ code: WGSL });
      var pipe = dev.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' },
        fragment: { module: mod, entryPoint: 'fs', targets: [{ format: fmt }] }, primitive: { topology: 'triangle-list' } });
      var ubuf = dev.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      var bind = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ubuf } }] });
      (function frame() {
        measure();
        dev.queue.writeBuffer(ubuf, 0, new Float32Array([(performance.now() - t0) / 1000, level, bg.width, bg.height]));
        var enc = dev.createCommandEncoder();
        var pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear',
          clearValue: { r: 0, g: 0, b: 0, a: 1 }, storeOp: 'store' }] });
        pass.setPipeline(pipe); pass.setBindGroup(0, bind); pass.draw(3); pass.end();
        dev.queue.submit([enc.finish()]);
        requestAnimationFrame(frame);
      })();
    } catch (e) { console.warn('WebGPU unavailable, using canvas 2D:', e); fallback2d(); }
  })();

  // ---------- the montage ----------
  // time only passes while the page is in front: the show waits with its song (arcade/quiet.js holds the song)
  var wait = function (ms) {
    return new Promise(function (r) {
      var left = ms;
      (function t() {
        var a = performance.now();
        setTimeout(function () {
          if (!document.hidden) left -= Math.min(performance.now() - a, 250);
          if (left <= 0) r(); else t();
        }, Math.min(left, 100));
      })();
    });
  };
  document.addEventListener('visibilitychange', function () {   // a phone leaves a video paused after an app switch
    if (!document.hidden && clip.classList.contains('on') && clip.paused) clip.play().catch(function () {});
  });
  function showCard(html) { card.innerHTML = html; card.classList.add('show'); }
  function hideCard() { card.classList.remove('show'); }
  function pop() { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
  function fmt(v) { return v >= 1000 ? Math.round(v).toLocaleString() : String(Math.round(v * 100) / 100); }

  async function playClip(s) {
    clip.src = s.src; clip.currentTime = 0;
    var ok = await new Promise(function (r) { clip.onloadeddata = function () { r(true); }; clip.onerror = function () { r(false); }; clip.load(); });
    if (!ok) return;   // a clip that will not download is skipped
    clip.currentTime = s.start;
    $('gname').textContent = s.name; $('scorelbl').textContent = s.label || 'score';
    $('score').style.display = s.scores.length ? '' : 'none';   // no reader for this game: no score shown
    hud.hidden = false; clip.classList.add('on'); pop();
    await clip.play();
    var last = null, end = s.start + s.dur;
    await new Promise(function (done) {
      (function tick() {
        var t = clip.currentTime, v = 0;
        for (var i = 0; i < s.scores.length && s.scores[i][0] <= t; i++) v = s.scores[i][1];
        if (v !== last) { $('scoreval').textContent = fmt(v); var sc = $('score'); sc.classList.remove('pop'); void sc.offsetWidth; sc.classList.add('pop'); last = v; }
        if (t >= end || clip.ended) return done();
        requestAnimationFrame(tick);
      })();
    });
    clip.pause(); clip.classList.remove('on'); hud.hidden = true;
  }

  async function playStills(s) {
    for (var i = 0; i < s.srcs.length; i++) {
      still.src = s.srcs[i]; still.classList.remove('kb'); void still.offsetWidth;
      still.classList.add('on', 'kb'); pop();
      await wait(s.each * 1000);
    }
    still.classList.remove('on');
  }

  async function run() {
    $('go').disabled = true;
    audio = new Audio(M.song); audio.crossOrigin = 'anonymous';
    try {
      var ac = new (window.AudioContext || window.webkitAudioContext)();
      var src = ac.createMediaElementSource(audio); analyser = ac.createAnalyser(); analyser.fftSize = 256;
      bins = new Uint8Array(analyser.frequencyBinCount); src.connect(analyser); analyser.connect(ac.destination);
    } catch (e) { console.warn('no analyser:', e); }
    audio.play();
    hideCard();
    for (var i = 0; i < M.scenes.length; i++) {
      var s = M.scenes[i];
      if (s.type === 'card') { showCard(s.html); await wait(s.dur * 1000); hideCard(); await wait(250); }
      else if (s.type === 'clip') await playClip(s);
      else if (s.type === 'stills') await playStills(s);
    }
    var steps = 30; for (var k = 0; k < steps; k++) { audio.volume = 1 - k / steps; await wait(60); }
    audio.pause();
    showCard('<h2>Play it again?</h2><button id="go" type="button">&#9654; Replay</button>');
    $('go').onclick = function () { location.reload(); };
  }

  fetch('media/montage.json?v=3', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (m) {
    M = m; $('songcredit').innerHTML = m.credit; $('go').onclick = run;
  }).catch(function (e) { $('card').innerHTML = '<h2>Could not load the montage</h2><p>' + e + '</p>'; });
})();
