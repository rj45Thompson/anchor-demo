// Reads a zip (stored or deflated), also a self-extracting one with a program in front, using the browser's own inflate.
export async function unzip(u8) {
  const d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let e = u8.length - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  const n = d.getUint16(e + 10, true), size = d.getUint32(e + 12, true), off = d.getUint32(e + 16, true), base = e - size - off;
  let p = base + off;
  const out = [];
  for (let i = 0; i < n; i++) {
    const method = d.getUint16(p + 10, true), packed = d.getUint32(p + 20, true), full = d.getUint32(p + 24, true);
    const nameLen = d.getUint16(p + 28, true), extra = d.getUint16(p + 30, true), comment = d.getUint16(p + 32, true);
    const local = base + d.getUint32(p + 42, true);
    const path = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen));
    const start = local + 30 + d.getUint16(local + 26, true) + d.getUint16(local + 28, true);
    let contents = u8.slice(start, start + packed);
    if (method === 8) contents = new Uint8Array(await new Response(new Blob([contents]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else if (method !== 0) throw new Error('zip method ' + method);
    if (contents.length !== full) throw new Error('zip entry ' + path + ' is damaged');
    if (!path.endsWith('/')) out.push({path, contents});
    p += 46 + nameLen + extra + comment;
  }
  return out;
}
