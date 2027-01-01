// The page's only logic: which computer is this, which files are ready (versions.json), and what is written on the buttons.
(function () {
  var $ = function (q, el) { return (el || document).querySelector(q); }, all = function (q) { return [].slice.call(document.querySelectorAll(q)); };
  var ua = navigator.userAgent, ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var kind = ios ? 'iphone' : /Android/.test(ua) ? 'android' : /Windows/.test(ua) ? 'pc' : 'other';
  var order = {pc: ['pc', 'android', 'iphone'], android: ['android', 'pc', 'iphone'], iphone: ['iphone', 'android', 'pc'], other: ['pc', 'android', 'iphone']}[kind];
  $('#you').textContent = {pc: 'You are on a Windows PC, so its downloads come first.', android: 'You are on Android, so its app comes first.', iphone: 'You are on an iPhone or iPad.', other: 'There is no download for this computer. You can play in the browser.'}[kind];
  var box = $('#cards'); order.forEach(function (k) { all('.card[data-for="' + k + '"]').forEach(function (c) { box.appendChild(c); }); });

  // a phone hands the page's address to its own share sheet; without one the address is copied
  var phone = kind === 'android' || kind === 'iphone', url = location.origin + location.pathname, send = $('#send'), word = $('b', send); $('#toPhone').hidden = phone; $('#toPc').hidden = !phone;
  send.onclick = function () {
    if (navigator.share) return navigator.share({title: 'Download the arcade', url: url}).catch(function () {});
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { word.textContent = 'LINK COPIED'; }, function () { prompt('Copy this link', url); });
  };

  function size(n) { return n >= 1e9 ? (n / 1e9).toFixed(2) + ' GB' : Math.round(n / 1e6) + ' MB'; }
  function day(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? +m[3] + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m[2] - 1] + ' ' + m[1] : ''; }
  function plate(cls, href, head, line) {
    var a = document.createElement(href ? 'a' : 'div'); a.className = 'plate ' + cls; if (href) a.href = href;
    var b = document.createElement('b'), s = document.createElement('span'); b.textContent = head; s.textContent = line; a.appendChild(b); a.appendChild(s); return a;
  }
  function show(v) {
    all('.card[data-item]').forEach(function (c) {
      var i = v && v.items && v.items[c.dataset.item], get = $('.get', c), ok = i && i.state === 'ready' && i.file && i.tag && i.bytes > 0 && /^[0-9a-f]{64}$/.test(i.sha256 || '');
      if (i && i.state === 'hidden') { c.hidden = true; return; }
      get.textContent = '';
      if (ok) {
        get.appendChild(plate('gold', 'https://github.com/' + v.repo + '/releases/download/' + encodeURIComponent(i.tag) + '/' + encodeURIComponent(i.file), 'DOWNLOAD', size(i.bytes) + (/\.apk$/.test(i.file) ? ', Android app' : ', zip file')));
        $('[data-fine]', c).textContent = 'Version ' + i.version + ', ' + day(i.date) + '. File ' + i.file + ', ' + i.bytes.toLocaleString('en-US') + ' bytes. SHA-256: ' + i.sha256;
      } else if (v) get.appendChild(plate('off', '', 'COMING', 'Not ready to download yet'));
      else get.appendChild(plate('', 'https://github.com/rj45Thompson/anchor-demo/releases', 'LIST OF DOWNLOADS', 'The buttons could not be loaded'));
    });
    var first = v && Object.keys(v.items).map(function (k) { return v.items[k]; }).filter(function (i) { return i.state === 'ready' && /\.zip$/.test(i.file); })[0];
    if (first) $('#hash').textContent = 'certutil -hashfile ' + first.file + ' SHA256';
  }
  fetch('versions.json', {cache: 'no-cache'}).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(show, function () { show(null); });
})();
