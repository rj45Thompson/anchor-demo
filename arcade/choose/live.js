// the moving pictures of CHOOSE GAME: ONE WebGPU canvas (three.js WebGPURenderer, which falls back to WebGL2 by itself) over the whole list.
// Each card's picture in view gets a flat quad that steps through its game's strip (clips/<id>.webp: 16 frames of real play, 4 x 4).
// The still <img> stays underneath: while the list scrolls the canvas is hidden (a canvas lags a phone's own scrolling), and with no GPU the stills are all there is.
export const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.175.0/build/three.webgpu.js';
export const FPS = 8, FRAMES = 16, COLS = 4, KEEP = 24;
export async function createLive(canvas, base) {
  const T = await import(THREE_URL);
  const r = new T.WebGPURenderer({canvas, alpha: true, antialias: false}); await r.init();
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.setClearColor(0x000000, 0);
  const scene = new T.Scene(), cam = new T.OrthographicCamera(0, 1, 0, -1, -10, 10), geo = new T.PlaneGeometry(1, 1), loader = new T.TextureLoader();
  const made = new Map();   // id -> {mesh, tex, ready, at}
  let W = 0, H = 0;
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (w === W && h === H) return; W = w; H = h; r.setSize(w, h, false); cam.right = w; cam.bottom = -h; cam.updateProjectionMatrix(); }
  function get(id) {
    let m = made.get(id); if (m) return m;
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({color: 0xffffff})); mesh.visible = false; scene.add(mesh);
    m = {mesh, tex: null, ready: false, at: 0}; made.set(id, m);
    loader.load(new URL('clips/' + id + '.webp', base).href, (t) => { if (made.get(id) !== m) { t.dispose(); return; } t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.repeat.set(1 / COLS, 1 / COLS); mesh.material.map = t; mesh.material.needsUpdate = true; m.tex = t; m.ready = true; }, undefined, () => { /* no strip: the still stays */ });
    return m;
  }
  function drop(id) { const m = made.get(id); if (!m) return; made.delete(id); scene.remove(m.mesh); m.mesh.material.dispose(); if (m.tex) m.tex.dispose(); }
  return {
    backend: r.backend && r.backend.isWebGPUBackend ? 'webgpu' : 'webgl2',
    // items: [{id, el}] = the pictures in view now
    draw(items, time) {
      size(); const now = new Set(), frame = Math.floor(time * FPS); let shown = 0;
      for (const {id, el} of items) {
        const b = el.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > H) continue;
        const key = el.dataset.key || id, m = get(id); now.add(id); m.at = time; if (!m.ready || m.key && m.key !== key && now.has(m.key)) continue; m.key = key;
        const f = (frame + id.length * 3) % FRAMES; m.tex.offset.set((f % COLS) / COLS, 1 - (Math.floor(f / COLS) + 1) / COLS);
        m.mesh.scale.set(b.width, b.height, 1); m.mesh.position.set(b.left + b.width / 2, -(b.top + b.height / 2), 0); m.mesh.visible = true; shown++;
      }
      for (const [id, m] of made) if (!now.has(id)) m.mesh.visible = false;
      if (made.size > KEEP) for (const [id] of [...made].filter(([id]) => !now.has(id)).sort((a, b) => a[1].at - b[1].at).slice(0, made.size - KEEP)) drop(id);
      r.render(scene, cam); return shown;
    },
    dispose() { for (const id of [...made.keys()]) drop(id); geo.dispose(); r.dispose(); },
  };
}
