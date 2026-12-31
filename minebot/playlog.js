// The play log (the idea of brawler/playlog.js): always on, cheap, a ring of the last 600 lines, kept on this device and on window.__minebotLog.
// SEND MY GAME LOG in the pause card and the end card hands it to the phone's own share sheet, or copies it. Nothing leaves the device by itself.
const KEY = 'minebot.playlog', MAX = 600;
export function createPlayLog() {
  const lines = []; let dirty = false, saveT = 0, slow = 0, frames = 0;
  const keep = () => { try { localStorage.setItem(KEY, lines.slice(-300).join('\n')); } catch { /* full or blocked: the log lives on the page only */ } };
  const log = {
    lines, text: () => lines.join('\n'),
    push(t, s) { lines.push('t=' + (+t || 0).toFixed(1) + ' ' + s); if (lines.length > MAX) lines.shift(); dirty = true; },
    // a long frame and the share of slow ones are what "it stutters" looks like in a log
    tick(t, dt) { frames++; if (dt > 0.034) slow++; if (dt > 0.1) log.push(t, 'HITCH ' + Math.round(dt * 1000) + ' ms'); if (frames >= 1800) { log.push(t, 'FRAMES slow ' + (100 * slow / frames).toFixed(1) + '%'); frames = slow = 0; } saveT += dt; if (dirty && saveT > 4) { saveT = 0; dirty = false; keep(); } },
    async send(button) {
      const head = 'MINEBOT GAME LOG\nscreen ' + innerWidth + 'x' + innerHeight + ' ratio ' + devicePixelRatio + '\n', text = head + log.text(), say = (s) => { const was = 'SEND MY GAME LOG'; button.textContent = s; setTimeout(() => { button.textContent = was; }, 2200); };
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({title: 'Minebot game log', text}); say('SENT'); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(text); say('COPIED: PASTE IT'); } catch { const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;left:-999px'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* no clipboard at all */ } a.remove(); say(ok ? 'COPIED: PASTE IT' : 'COULD NOT COPY'); }
    },
  };
  globalThis.__minebotLog = lines; addEventListener('pagehide', keep); return log;
}
