// For pages without fit.js (which carries the same lines): first script in <head>.
(function () {
  'use strict';
  if (window.arcFit || window.arcAgain) return; window.arcAgain = 1;
  // The web host now and then answers 503 for one file; a module page then hangs on its loading bar for ever. If one of the page's own scripts
  // fails while the page starts (first 30 s), load the page again, at most three times.
  var again = false, tries = 'fitAgain:' + location.pathname;
  function failed(u) {
    if (again || performance.now() > 30000 || (u && new URL(u, location.href).origin !== location.origin)) return;
    var n = 3; try { n = +sessionStorage.getItem(tries) || 0; if (n < 3) sessionStorage.setItem(tries, n + 1); } catch (e) { /* no storage: no second try, or it could loop */ }
    if (n < 3) { again = true; setTimeout(function () { location.reload(); }, 700 * (n + 1)); }
  }
  window.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'SCRIPT' && t.src) failed(t.src); }, true);
  window.addEventListener('unhandledrejection', function (e) { if (/dynamically imported module|Importing a module script failed/i.test(String(e.reason && e.reason.message))) failed(''); });
  setTimeout(function () { if (!again) try { sessionStorage.removeItem(tries); } catch (e) { /* nothing kept */ } }, 31000);
})();
