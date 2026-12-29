// The one-minute test on our test pages: a small line of numbers to copy. Nothing is sent anywhere.
export function tester(line, text) {
  const d = document.createElement('div'); d.innerHTML = '<style>#tst{position:fixed;left:0;right:0;bottom:0;z-index:5;background:#14100ce6;color:#e8dcc0;font:600 14px/1.35 system-ui,sans-serif;padding:8px 12px max(8px,env(safe-area-inset-bottom));display:flex;gap:12px;align-items:center}#tst p{margin:0;flex:1}#tst small{display:block;color:#bfb08d;font-weight:500;user-select:text;-webkit-user-select:text}#tst button{font:700 15px system-ui,sans-serif;min-height:48px;padding:0 16px;color:#14100c;background:#e8dcc0;border:0;border-bottom:4px solid #a8987a}</style><p><span></span><small></small></p><button type="button">COPY</button>'; d.id = 'tst'; document.body.append(d);
  d.querySelector('span').textContent = line; const s = d.querySelector('small'), b = d.querySelector('button'); setInterval(() => { s.textContent = text(); }, 500);
  b.onclick = async () => { const t = text(); try { await navigator.clipboard.writeText(t); b.textContent = 'COPIED'; } catch { const r = document.createRange(); s.textContent = t; r.selectNodeContents(s); const q = getSelection(); q.removeAllRanges(); q.addRange(r); b.textContent = 'MARKED'; } setTimeout(() => { b.textContent = 'COPY'; }, 1500); };
  return d;
}
