// Shrinks the CC0 Meshy community models into what the game loads: one small binary of geometry per device
// class, and the textures beside it.
//
//   node tools/convert_models.js <folder with ship.glb hunter.glb rock1.glb rock2.glb rock3.glb>
//   writes assets/models/pc/ and assets/models/phone/ (models.json, models.bin, *.webp)
//
// The downloads (30 to 140 MB each, from the pages named below) stay outside the site. gltf-transform resizes
// the pictures and meshoptimizer cuts the triangles (its "Permissive" mode: Meshy's texture atlas is in so
// many pieces that the normal mode stops far above the target); only triangles and pictures are kept, so the
// page needs no glTF loader. Each model is centred, turned so its nose points along +x (the game's angle 0), and scaled
// so its longest side is 1.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const post = id => `https://www.meshy.ai/posts/${id}`;

// turns: quarter turns about the vertical axis that bring the nose to +x. maps: the textures kept.
const MODELS = {
  ship: { title: 'Spaceship', author: 'konradkunkel8', url: post('019d3101-7783-79fe-814b-ada893ee663b'), turns: 2,
    pc: { triangles: 7000, size: 1024, maps: ['map', 'normal', 'emissive'] }, phone: { triangles: 2500, size: 512, maps: ['map', 'emissive'] } },
  hunter: { title: 'UFO Ship', author: 'adanmo43', url: post('019c1096-452b-7e67-b09b-f2d2f65bcba4'), turns: 0,
    pc: { triangles: 5000, size: 1024, maps: ['map', 'normal', 'emissive'] }, phone: { triangles: 2000, size: 512, maps: ['map', 'emissive'] } },
  rock1: { title: 'Riven Asteroid', author: 'tim.mller93', url: post('riven-asteroid-01a070fa-92b6-7044-b363-f72a002463b3'), turns: 0,
    pc: { triangles: 1400, size: 512, maps: ['map', 'normal'] }, phone: { triangles: 1400, size: 512, maps: ['map'] } },
  rock2: { title: 'stone2', author: 'cyberpunk_cucumber', url: post('019bb924-8e33-7089-a1f2-d21e50f64d37'), turns: 0,
    pc: { triangles: 1400, size: 512, maps: ['map', 'normal'] }, phone: { triangles: 1400, size: 512, maps: ['map'] } },
  rock3: { title: 'The Faceted Asteroid', author: 'tim.mller93', url: post('the-faceted-asteroid-01a070f9-c861-779f-9684-ea62cb8b7d94'), turns: 0,
    pc: { triangles: 1400, size: 512, maps: ['map', 'normal'] }, phone: { triangles: 1400, size: 512, maps: ['map'] } },
};

function parseGlb(path) {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
  return { gltf, bin: file.subarray(20 + jsonLength + 8) };
}

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const READERS = { 5121: ['readUInt8', 1], 5123: ['readUInt16LE', 2], 5125: ['readUInt32LE', 4], 5126: ['readFloatLE', 4] };

function read({ gltf, bin }, index) {
  const accessor = gltf.accessors[index], view = gltf.bufferViews[accessor.bufferView];
  const n = SIZES[accessor.type], [method, width] = READERS[accessor.componentType];
  const stride = view.byteStride || n * width, start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  return Array.from({ length: accessor.count }, (_, i) => Array.from({ length: n }, (_, k) => bin[method](start + i * stride + k * width)));
}

function convert(glb, turns, triangles, Simplifier) {
  const { gltf } = glb;
  const position = [], normal = [], uv = [], index = [];
  const primitives = [];
  const walk = (id, moves) => {
    const node = gltf.nodes[id];
    if (node.matrix) throw new Error('a node with a matrix');
    const here = [node, ...moves];
    if (node.mesh !== undefined) for (const p of gltf.meshes[node.mesh].primitives) primitives.push([p, here]);
    for (const child of node.children || []) walk(child, here);
  };
  for (const id of gltf.scenes[gltf.scene || 0].nodes) walk(id, []);
  const rotate = ([x, y, z], [qx, qy, qz, qw] = [0, 0, 0, 1]) => {
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx];
  };
  const quarter = [0, Math.sin(turns * Math.PI / 4), 0, Math.cos(turns * Math.PI / 4)];
  for (const [primitive, moves] of primitives) {
    const first = position.length;
    for (const p of read(glb, primitive.attributes.POSITION)) {
      const moved = moves.reduce((v, m) => rotate(v.map((c, i) => c * (m.scale?.[i] ?? 1)), m.rotation).map((c, i) => c + (m.translation?.[i] ?? 0)), p);
      position.push(rotate(moved, quarter));
    }
    for (const n of read(glb, primitive.attributes.NORMAL)) normal.push(rotate(moves.reduce((v, m) => rotate(v, m.rotation), n), quarter));
    for (const t of read(glb, primitive.attributes.TEXCOORD_0)) uv.push(t);
    for (const [i] of read(glb, primitive.indices)) index.push(i + first);
  }
  const low = [0, 1, 2].map(k => position.reduce((m, p) => Math.min(m, p[k]), Infinity));
  const high = [0, 1, 2].map(k => position.reduce((m, p) => Math.max(m, p[k]), -Infinity));
  const longest = Math.max(...high.map((h, k) => h - low[k]));
  for (const p of position) for (let k = 0; k < 3; k++) p[k] = (p[k] - (low[k] + high[k]) / 2) / longest;

  // corners at one place with one picture coordinate become one vertex, then the triangles are cut down
  const seen = new Map(), from = [];
  const welded = new Uint32Array(index.map(i => {
    const key = `${position[i].map(n => n.toFixed(5))},${uv[i].map(n => n.toFixed(4))}`;
    if (!seen.has(key)) { seen.set(key, from.length); from.push(i); }
    return seen.get(key);
  }));
  const at = new Float32Array(from.flatMap(i => position[i]));
  const attributes = new Float32Array(from.flatMap(i => [...uv[i], ...normal[i]]));
  const [cut] = Simplifier.simplifyWithAttributes(welded, at, 3, attributes, 5, [0.5, 0.5, 0.2, 0.2, 0.2], null, triangles * 3, 1, ['Permissive']);
  const [remap, unique] = Simplifier.compactMesh(cut); // rewrites cut in place to the new numbering
  if (unique > 65535) throw new Error('too many vertices for 16-bit indices');
  const kept = new Array(unique);
  remap.forEach((to, old) => { if (to !== 0xffffffff) kept[to] = from[old]; });
  return { position: kept.flatMap(i => position[i]), normal: kept.flatMap(i => normal[i]), uv: kept.flatMap(i => uv[i]),
    index: cut, size: high.map((h, k) => (h - low[k]) / longest) };
}

// the pictures of the first material, by the names render.js uses
function pictures({ gltf, bin }) {
  const material = gltf.materials[0];
  const slots = { map: material.pbrMetallicRoughness.baseColorTexture, normal: material.normalTexture, emissive: material.emissiveTexture };
  const out = {};
  for (const [name, slot] of Object.entries(slots)) {
    if (!slot) continue;
    const texture = gltf.textures[slot.index];
    const image = gltf.images[texture.source ?? texture.extensions.EXT_texture_webp.source];
    const view = gltf.bufferViews[image.bufferView];
    out[name] = bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
  }
  return out;
}

async function main() {
  const from = process.argv[2];
  if (!from) throw new Error('give the folder that holds the downloaded .glb files');
  const work = mkdtempSync(join(tmpdir(), 'shatterbelt-models-'));
  execSync(`npm install --prefix "${work}" --no-save meshoptimizer@0.25`, { stdio: 'pipe' });
  const { MeshoptSimplifier } = await import(pathToFileURL(join(work, 'node_modules', 'meshoptimizer', 'index.js')).href);
  await MeshoptSimplifier.ready;
  MeshoptSimplifier.useExperimentalFeatures = true;
  for (const set of ['pc', 'phone']) {
    const out = join(HERE, 'assets', 'models', set);
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    const manifest = { source: 'CC0 Meshy community models, shrunk by tools/convert_models.js', models: {} };
    const chunks = [];
    let offset = 0;
    for (const [name, spec] of Object.entries(MODELS)) {
      const { triangles, size, maps } = spec[set];
      const source = join(from, `${name}.glb`), small = join(work, `${name}-${set}.glb`);
      execSync(`npx -y @gltf-transform/cli@4 optimize "${source}" "${small}" --compress false --texture-compress webp --texture-size ${size} ` +
        `--simplify false --palette false`, { stdio: 'pipe' });
      const glb = parseGlb(small);
      const model = convert(glb, spec.turns, triangles, MeshoptSimplifier);
      const entry = { title: spec.title, author: spec.author, licence: 'CC0', url: spec.url, size: model.size.map(v => +v.toFixed(4)), maps: {}, attributes: {} };
      for (const [map, data] of Object.entries(pictures(glb))) {
        if (!maps.includes(map)) continue;
        entry.maps[map] = `${name}_${map}.webp`;
        writeFileSync(join(out, entry.maps[map]), data);
      }
      for (const [attr, itemSize, Type] of [['position', 3, Float32Array], ['normal', 3, Float32Array], ['uv', 2, Float32Array], ['index', 1, Uint16Array]]) {
        const data = new Type(model[attr]);
        entry.attributes[attr] = { itemSize, count: data.length / itemSize, byteOffset: offset, type: Type.name };
        chunks.push(Buffer.from(data.buffer));
        offset += data.byteLength + (data.byteLength % 4 ? 2 : 0); // keep the next block 4-byte aligned
        if (data.byteLength % 4) chunks.push(Buffer.alloc(2));
      }
      manifest.models[name] = entry;
      console.log(`${set.padEnd(5)} ${name.padEnd(6)} ${String(model.index.length / 3).padStart(5)} triangles, size ${entry.size}, ${Object.keys(entry.maps)}`);
    }
    writeFileSync(join(out, 'models.bin'), Buffer.concat(chunks));
    writeFileSync(join(out, 'models.json'), JSON.stringify(manifest, null, 1) + '\n');
  }
  rmSync(work, { recursive: true, force: true });
}

main();
