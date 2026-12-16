// Some browser setups (seen as a black sky and black aircraft in Brave) let WebGPU run but stop it copying pictures into textures.
// Asked once at start-up, with a red square. If the square does not arrive, pictures go in as plain pixels instead, still on WebGPU.
export async function ensureImageUploads() {
  if (!navigator.gpu || !self.GPUQueue) return 'no-webgpu';
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return 'no-webgpu';
  const device = await adapter.requestDevice();
  const src = new OffscreenCanvas(4, 4), g = src.getContext('2d');
  g.fillStyle = '#ff0000'; g.fillRect(0, 0, 4, 4);
  const arrives = async () => {
    const tex = device.createTexture({size: [4, 4], format: 'rgba8unorm', usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC | GPUTextureUsage.RENDER_ATTACHMENT});
    const buf = device.createBuffer({size: 1024, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ});
    try { device.queue.copyExternalImageToTexture({source: await createImageBitmap(src)}, {texture: tex}, [4, 4]); }
    catch (e) { console.warn('D-Day: copying a picture to the GPU threw', e); return false; }
    const enc = device.createCommandEncoder();
    enc.copyTextureToBuffer({texture: tex}, {buffer: buf, bytesPerRow: 256}, [4, 4]);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const px = new Uint8Array(buf.getMappedRange());
    return px[0] > 128 && px[3] > 128;
  };
  if (await arrives()) { device.destroy(); return 'direct'; }
  console.warn('D-Day: this browser is not copying pictures to the GPU; uploading them as pixels instead');
  GPUQueue.prototype.copyExternalImageToTexture = function (source, destination, size) {
    const [w, h] = Array.isArray(size) ? size : [size.width, size.height];
    const o = source.origin || {}, ox = o.x ?? o[0] ?? 0, oy = o.y ?? o[1] ?? 0;
    const c = new OffscreenCanvas(w, h), ctx = c.getContext('2d', {willReadFrequently: true});
    if (source.flipY) { ctx.translate(0, h); ctx.scale(1, -1); }
    ctx.drawImage(source.source, ox, oy, w, h, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    if (String(destination.texture.format).startsWith('bgra')) for (let i = 0; i < data.length; i += 4) { const r = data[i]; data[i] = data[i + 2]; data[i + 2] = r; }
    if (destination.premultipliedAlpha) for (let i = 0; i < data.length; i += 4) { const a = data[i + 3] / 255; data[i] *= a; data[i + 1] *= a; data[i + 2] *= a; }
    this.writeTexture(destination, data, {bytesPerRow: w * 4, rowsPerImage: h}, [w, h, 1]);
  };
  const ok = await arrives();
  device.destroy();
  return ok ? 'pixels' : 'failed';
}
