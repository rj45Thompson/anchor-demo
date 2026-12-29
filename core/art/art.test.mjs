import test from "node:test"; import assert from "node:assert/strict"; import { createArt } from "./loader.js";
class Texture { constructor(image) { this.image = image; this.needsUpdate = false; this.disposed = false; } dispose() { this.disposed = true; } }
const THREE = { Texture }, standIn = () => ({ width: 1, height: 1, stand: true }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
test("a delayed file: the stand-in first, needsUpdate only after the picture is there", async () => {
  const art = createArt({ THREE, makeStandIn: standIn, loadImage: async () => { await wait(40); return { width: 8, height: 8 }; } });
  const slot = art.texture("a.webp"); assert.equal(slot.texture.image.stand, true); assert.equal(slot.texture.needsUpdate, false); assert.equal(slot.loaded, false);
  await slot.ready; assert.equal(slot.loaded, true); assert.equal(slot.texture.image.width, 8); assert.equal(slot.texture.needsUpdate, true);
});
test("a file that fails once is tried again", async () => {
  let n = 0; const art = createArt({ THREE, makeStandIn: standIn, retryDelay: 5, loadImage: async () => { if (n++ === 0) throw new Error("net"); return { width: 4, height: 4 }; } });
  const slot = await art.texture("b.webp").ready; assert.equal(n, 2); assert.equal(slot.loaded, true);
});
test("a file that always fails: the stand-in stays and nothing is thrown", async () => {
  const art = createArt({ THREE, makeStandIn: standIn, retryDelay: 5, loadImage: async () => { throw new Error("404"); } });
  const slot = await art.texture("c.webp").ready; assert.equal(slot.failed, true); assert.equal(slot.loaded, false); assert.equal(slot.texture.image.stand, true); assert.equal(slot.texture.needsUpdate, false);
});
test("a big picture is shrunk for a weak phone before it is used", async () => {
  let scaled = null; const art = createArt({ THREE, makeStandIn: standIn, maxSize: 512, loadImage: async () => ({ width: 2048, height: 1024 }), scaleImage: async (img, max) => (scaled = { width: max, height: img.height * max / img.width }) });
  const slot = await art.texture("d.webp").ready; assert.deepEqual(scaled, { width: 512, height: 256 }); assert.equal(slot.texture.image.width, 512);
});
test("a model comes after one retry or it rejects", async () => {
  let n = 0; const ok = createArt({ THREE, retryDelay: 5, loadModel: async () => { if (n++ === 0) throw new Error("net"); return { scene: null }; } }); assert.ok(await ok.model("m.glb")); assert.equal(n, 2);
  const bad = createArt({ THREE, retryDelay: 5, loadModel: async () => { throw new Error("404"); } }); await assert.rejects(bad.model("x.glb"), /404/);
});
test("leaving frees the textures and drops the loads still pending", async () => {
  const art = createArt({ THREE, makeStandIn: standIn, loadImage: async () => { await wait(30); return { width: 2, height: 2 }; } });
  const slot = art.texture("e.webp"); art.dispose(); await slot.ready;
  assert.equal(slot.texture.disposed, true); assert.equal(slot.loaded, false); assert.equal(slot.texture.needsUpdate, false);
});
