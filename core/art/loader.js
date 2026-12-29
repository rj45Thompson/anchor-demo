// A tiny art loader for every game: a texture or a model reaches the scene only when it is really there.
//   const art = createArt({ THREE, retries: 1, maxSize: 1024 });        three.js is passed in (no import here), so a node test can pass a fake
//   const slot = art.texture(url, { max, colorSpace });                  slot.texture is a stand-in (a 1x1 picture) at once; when the file arrives its image is swapped in and
//                                                                        needsUpdate is set THEN, never before. slot.loaded / slot.failed; await slot.ready (always resolves)
//   const gltf = await art.model(url);                                   the loaded model, after one retry; rejects when the retry fails too: the caller keeps its stand-in
//   art.dispose();                                                       on leaving: pending loads are dropped, every texture and loaded model is freed
// A weak phone: pass maxSize (or max per texture); a picture wider than that is shrunk before it is uploaded.
export function createArt({ THREE, retries = 1, retryDelay = 400, maxSize = 0, loadImage = defaultLoadImage, loadModel = null, scaleImage = defaultScale, makeStandIn = defaultStandIn } = {}) {
  const textures = [], models = []; let gone = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function attempt(fn) {
    let err;
    for (let i = 0; i <= retries; i++) { try { return await fn(); } catch (e) { err = e; if (i < retries) await wait(retryDelay); } }
    throw err;
  }
  function texture(url, { max = maxSize, colorSpace = null, standIn = null } = {}) {
    const tex = standIn || new THREE.Texture(makeStandIn());
    textures.push(tex);
    const slot = { texture: tex, loaded: false, failed: false, error: null, ready: null };
    slot.ready = attempt(() => loadImage(url)).then(async (img) => {
      if (gone) return slot;
      if (max && img && img.width > max) img = await scaleImage(img, max);
      if (gone) return slot;
      tex.image = img; if (colorSpace) tex.colorSpace = colorSpace; tex.needsUpdate = true; slot.loaded = true; return slot;
    }).catch((e) => { slot.failed = true; slot.error = e; return slot; });
    return slot;
  }
  async function model(url) {
    if (!loadModel) throw new Error("createArt: no loadModel given");
    const gltf = await attempt(() => loadModel(url));
    if (gone) { freeModel(gltf); throw new Error("art was disposed"); }
    models.push(gltf); return gltf;
  }
  function freeModel(gltf) {
    const root = gltf && gltf.scene; if (!root || !root.traverse) return;
    root.traverse((o) => { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m && m.map && m.map.dispose) m.map.dispose(); if (m && m.dispose) m.dispose(); } });
  }
  function dispose() { gone = true; for (const t of textures) if (t.dispose) t.dispose(); textures.length = 0; for (const g of models) freeModel(g); models.length = 0; }
  return { texture, model, dispose, get disposed() { return gone; } };
}
function defaultLoadImage(url) {
  return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("could not load " + url)); im.src = url; });
}
function defaultScale(img, max) {
  const k = max / img.width, c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c;
}
function defaultStandIn() {
  if (typeof document === "undefined") return { width: 1, height: 1 };
  const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d"); g.fillStyle = "#14101c"; g.fillRect(0, 0, 1, 1); return c;
}
