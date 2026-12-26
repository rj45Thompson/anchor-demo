// Storage that cannot stop a page (12-25). When a browser blocks site data, merely reading `localStorage` throws, and a script that does so while loading never
// wires its buttons. This puts a stand-in there that lasts as long as the page: the game starts, it just does not remember. Where storage works it does nothing.
// Use: the FIRST script of the page, before everything else:   <script src="../gameui/safestore.js"></script>   (games/<name>/ : ../../gameui/safestore.js)
(function () {
  ['localStorage', 'sessionStorage'].forEach(function (name) {
    try { window[name].getItem('x'); return; } catch (e) { /* blocked */ }
    var m = new Map();
    var s = { getItem: function (k) { k = String(k); return m.has(k) ? m.get(k) : null; }, setItem: function (k, v) { m.set(String(k), String(v)); }, removeItem: function (k) { m.delete(String(k)); },
      clear: function () { m.clear(); }, key: function (i) { return Array.from(m.keys())[i] || null; }, get length() { return m.size; } };
    try { Object.defineProperty(window, name, { value: s, configurable: true }); } catch (e) { /* nothing more to try */ }
  });
})();
