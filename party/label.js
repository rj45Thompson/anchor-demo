const T = new Proxy({}, { get: (_, k) => globalThis.THREE[k] });
// text on a plane (canvas texture); set(text,color) only redraws when changed
export function label(S, w, h, parent) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d'), tex = new T.CanvasTexture(c);
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true })); (parent || S.root).add(m); let last = '';
  m.set = (txt, col = '#fff7e0', bg) => { const k = txt + col + bg; if (k === last) return; last = k; x.clearRect(0, 0, c.width, c.height); if (bg) { x.fillStyle = '#20123a'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = bg; x.fillRect(8, 8, c.width - 16, c.height - 16); }
    x.fillStyle = col; x.font = `700 ${Math.floor(c.height * .62)}px PartyFace, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, c.width / 2, c.height / 2 + 4); tex.needsUpdate = true; }; return m; }
