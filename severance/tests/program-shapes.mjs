// What makes the shader program of each creature's materials differ: read straight from the .glb files (no GPU).
// node severance/tests/program-shapes.mjs
import { readFileSync } from 'node:fs';
const M = { flayed: 'the-husk', bloated: 'the-gravid', hollow: 'the-listener-v2', gaunt: 'the-reliquary-v2', cantor: 'the-cantor', warden: 'the-warden-boss', scuttler: 'hunched-scuttler', skitter: 'skitterer', crawler: 'ceiling-crawler', worm: 'vent-worm', spider: 'spider-rivet', spiderBone: 'spider-bone', spiderSac: 'spider-sac' };
const KIND_RIM = { warden: 'boss 1.6r', gaunt: '1 (armoured variant 0.08)', hollow: '1 (blind variant 0.8 tint)', skitter: '1', default: '1' };
function glb(name) { const b = readFileSync(new URL(`../models/${name}.glb`, import.meta.url)); const len = b.readUInt32LE(12); return JSON.parse(b.slice(20, 20 + len).toString('utf8')); }
const shapes = new Map();
for (const [kind, file] of Object.entries(M)) {
  let j; try { j = glb(file); } catch (e) { console.log(kind, 'unreadable', e.message); continue; }
  const skinnedMeshes = new Set((j.nodes || []).filter((n) => n.skin !== undefined && n.mesh !== undefined).map((n) => n.mesh));
  const uses = new Map();   // material index -> {skinned, vcol, uv1, morph}
  (j.meshes || []).forEach((m, mi) => m.primitives.forEach((p) => { const k = p.material ?? -1, u = uses.get(k) || { skinned: false, vcol: false, uv1: false, morph: false }; u.skinned ||= skinnedMeshes.has(mi); u.vcol ||= 'COLOR_0' in p.attributes; u.uv1 ||= 'TEXCOORD_1' in p.attributes; u.morph ||= !!(p.targets && p.targets.length); uses.set(k, u); }));
  console.log(`\n${kind} (${file}.glb): ${(j.materials || []).length} material(s), ${(j.meshes || []).length} mesh(es), skins ${(j.skins || []).length}`);
  (j.materials || []).forEach((m, i) => {
    const u = uses.get(i) || { skinned: false, vcol: false, uv1: false, morph: false }, pb = m.pbrMetallicRoughness || {};
    const maps = [pb.baseColorTexture && 'map' + (pb.baseColorTexture.texCoord ? '@uv1' : ''), m.normalTexture && 'normalMap', m.emissiveTexture && 'emissiveMap', m.occlusionTexture && 'aoMap'].filter(Boolean);   // metallicRoughness map is dropped by the game
    const ext = Object.keys(m.extensions || {}).map((e) => e.replace('KHR_materials_', ''));
    const sig = [u.skinned ? 'skinned' : 'static', u.vcol ? 'vertexColors' : '', u.morph ? 'morph' : '', maps.join('+') || 'no maps', ext.join('+'), m.alphaMode && m.alphaMode !== 'OPAQUE' ? 'alpha:' + m.alphaMode : '', m.doubleSided ? 'doubleSided' : ''].filter(Boolean).join(' | ');
    console.log(`  [${i}] ${sig}`); const arr = shapes.get(sig) || []; arr.push(kind + '#' + i); shapes.set(sig, arr);
  });
}
console.log(`\n=== ${shapes.size} distinct material shapes across ${Object.keys(M).length} models ===`);
for (const [sig, who] of [...shapes].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(who.length).padStart(3)} x ${sig}   <- ${who.join(', ')}`);
