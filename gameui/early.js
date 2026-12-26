// The first frame of the camera games (Ring Roll, Rim Riot, Whomp Hollow), before the models are there: the title picture and both PLAY buttons at once.
// A tap before the game can start is remembered and done as soon as it can. A plain script right behind #menu: it must not wait for a module.
//   <script src="../gameui/early.js" data-pic="art/title"></script>   pictures: art/title-up.webp and art/title-side.webp (made by arcade/tests/title-pics.mjs)
// fewer.js takes the two buttons over and calls __early.ready(); the picture goes when the live title has been drawn, or the game has started.
(function () {
  'use strict';
  var d = document, me = d.currentScript, $ = function (i) { return d.getElementById(i); }, menu = $('menu'), cam = $('cam'); if (!menu || !cam) return;
  var plate = function (fill, edge, rivet) { var c = d.createElement('canvas'); c.width = c.height = 44; var g = c.getContext('2d'); if (!g) return 'none'; g.fillStyle = edge; g.fillRect(0, 0, 44, 44); g.fillStyle = fill; g.fillRect(3, 3, 38, 38); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(3, 3, 38, 2); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(3, 39, 38, 2); g.fillStyle = rivet; [[7, 7], [37, 7], [7, 37], [37, 37]].forEach(function (p) { g.fillRect(p[0] - 1, p[1] - 1, 3, 3); }); return 'url(' + c.toDataURL() + ')'; };   // as plate() in camsetup.js
  [['--plate', '#e8dcc0', '#14100c', '#8a7d63'], ['--platedn', '#cdbf9d', '#14100c', '#8a7d63'], ['--plateq', '#3a3026', '#e8dcc0', '#b3441f']].forEach(function (p) { d.documentElement.style.setProperty(p[0], plate(p[1], p[2], p[3])); });
  var mk = function (id, text) { var b = d.createElement('button'); b.type = 'button'; b.id = id; b.className = 'btn alt'; b.textContent = text; return b; }, touch = mk('touch1', 'PLAY ON TOUCH'), more = mk('tmore', 'MORE');
  cam.after(touch); menu.append(more); more.onclick = function () { more.textContent = menu.classList.toggle('tmore') ? 'BACK' : 'MORE'; };
  var base = new URL(me.dataset.pic, location.href).href, side = matchMedia('(min-aspect-ratio:11/10)'), pic = $('tpic') || d.createElement('div'), h1 = menu.querySelector('h1');
  pic.id = 'tpic'; pic.style.cssText = 'position:fixed;inset:0;pointer-events:none;background-size:cover;background-repeat:no-repeat;transition:opacity .25s'; if (!pic.parentNode) menu.before(pic);   // the page brings it along with a tiny blurred picture of itself (title-tiny.py), so the first frame is never dark
  var show = function () { if (!pic) return; var u = base + (side.matches ? '-side.webp' : '-up.webp'), im = new Image(); pic.style.backgroundPosition = side.matches ? 'left center' : 'center top'; h1.style.visibility = 'visible'; im.onload = function () { if (pic) { pic.style.backgroundImage = 'url("' + u + '")'; pic.dataset.sharp = 1; h1.style.visibility = ''; } }; im.src = u; };   // until the picture is here the name stands as plain letters
  show(); side.addEventListener('change', show);
  var isReady = false, want = null, words = '';
  addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#menu .btn'); if (isReady || !b || b === more) return;
    e.stopPropagation(); e.preventDefault(); if (want) want.textContent = words; want = b; words = b.textContent; if (b.id) b.textContent = 'LOADING...';
  }, true);
  var gone = function () { if (!pic) return; var p = pic; pic = null; h1.style.visibility = ''; p.style.opacity = 0; setTimeout(function () { p.remove(); }, 300); };
  window.__early = {
    get wanted() { return want && (want.id || want.dataset.n); }, get pic() { return !!pic; }, gone: gone,
    ready: function () { if (isReady) return; isReady = true; if (want) { want.textContent = words; want.click(); } var t = setInterval(function () { if (menu.hidden) requestAnimationFrame(gone); if (!pic) clearInterval(t); }, 50); }
  };
})();
