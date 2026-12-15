// Reads an LHA archive (-lh0- and -lh5-, header levels 0 and 1): the format of resource.1, the file id's own installer
// (install.bat / deice.exe) unpacks. So the browser can install Quake from the package as published; nothing is run to do it.
const CRC = Uint16Array.from({length: 256}, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xa001 ^ (c >>> 1) : c >>> 1; return c; });
const crc16 = (u8) => { let c = 0; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return c; };

function lh5(src, size) {
  const out = new Uint8Array(size);
  let at = 0, buf = 0, have = 0;
  const peek = (n) => { while (have < n) { buf = ((buf << 8) | (at < src.length ? src[at] : 0)) >>> 0; at++; have += 8; } return (buf >>> (have - n)) & ((1 << n) - 1); };
  const skip = (n) => { peek(n); have -= n; };
  const bits = (n) => { if (!n) return 0; const v = peek(n); have -= n; return v; };

  // canonical Huffman codes, looked up 16 bits at a time
  function huffman() {
    const len = new Uint8Array(512), table = new Uint16Array(65536);
    let only = -1;
    return {
      len,
      single(sym) { only = sym; },
      build(n) {
        only = -1;
        let p = 0;
        for (let l = 1; l <= 16; l++) for (let s = 0; s < n; s++) if (len[s] === l) { table.fill(s, p, p + (65536 >> l)); p += 65536 >> l; }
        if (p !== 65536) throw new Error('lh5: bad code table');
      },
      read() { if (only >= 0) return only; const s = table[peek(16)]; skip(len[s]); return s; },
    };
  }
  const codes = huffman(), small = huffman();

  function readSmall(n, nbit, special) {
    const count = bits(nbit);
    small.len.fill(0);
    if (!count) { small.single(bits(nbit)); return; }
    for (let i = 0; i < count;) {
      let c = bits(3);
      if (c === 7) while (bits(1)) c++;
      small.len[i++] = c;
      if (i === special) i += bits(2);
    }
    small.build(n);
  }
  function readCodes() {
    const count = bits(9);
    codes.len.fill(0);
    if (!count) { codes.single(bits(9)); return; }
    for (let i = 0; i < count;) {
      const c = small.read();
      if (c > 2) codes.len[i++] = c - 2;
      else i += c === 0 ? 1 : c === 1 ? bits(4) + 3 : bits(9) + 20;
    }
    codes.build(510);
  }

  let left = 0;
  for (let o = 0; o < size;) {
    if (!left) {
      left = bits(16);
      readSmall(19, 5, 3);
      readCodes();
      readSmall(14, 4, -1);
    }
    left--;
    const c = codes.read();
    if (c < 256) { out[o++] = c; continue; }
    const j = small.read(), back = (j ? (1 << (j - 1)) + bits(j - 1) : 0) + 1;
    for (let n = c - 253; n > 0 && o < size; n--, o++) out[o] = o >= back ? out[o - back] : 32;
  }
  return out;
}

/** every file of the archive (names in capitals, / between folders), or only those want() picks; each one's checksum is verified */
export function unlha(u8, want = () => true) {
  const d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), ascii = (a, b) => String.fromCharCode(...u8.subarray(a, b));
  let p = 0;
  // a self-extracting archive has a program in front: the first header is 2 bytes before the first "-lh"
  while (p + 22 < u8.length && !(u8[p + 2] === 0x2d && u8[p + 3] === 0x6c && u8[p + 4] === 0x68 && u8[p + 6] === 0x2d && (u8[p + 20] === 0 || u8[p + 20] === 1))) p++;
  const out = [];
  while (p + 22 < u8.length && u8[p]) {
    const header = u8[p] + 2, method = ascii(p + 2, p + 7), level = u8[p + 20], nameLen = u8[p + 21];
    let packed = d.getUint32(p + 7, true), start = p + header;
    const size = d.getUint32(p + 11, true), path = ascii(p + 22, p + 22 + nameLen).replace(/\\/g, '/').toUpperCase(), crc = d.getUint16(p + 22 + nameLen, true);
    if (level === 1) for (let next = d.getUint16(start - 2, true); next; next = d.getUint16(start - 2, true)) { start += next; packed -= next; }
    if (want(path)) {
      const data = u8.subarray(start, start + packed);
      if (method !== '-lh5-' && method !== '-lh0-') throw new Error('lha method ' + method);
      const contents = method === '-lh5-' ? lh5(data, size) : data.slice(0, size);
      if (crc16(contents) !== crc) throw new Error('lha entry ' + path + ' is damaged');
      out.push({path, contents});
    }
    p = start + packed;
  }
  return out;
}
