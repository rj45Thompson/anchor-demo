// green-leaf-ovals: the game's own changes to single layers of a pack effect (fx/fx.json map.tune, written in polish/tools/fx_map.json).
// The pack numbers in effects stay as built; this applies the choices once, when the file is loaded.
//   size: factor on the particle size   rate: factor on particles per second   smooth: smooth texture edges instead of hard pixels
//   color: rgb of the layer's flat colour (red-flat-teardrop)
//   fade: alpha over the particle's life, [t, a] keys   tex: the game's own copy of the layer's texture (aegis-discs-cover-party)
export function tuneFx(doc) {
  for (const [id, layers] of Object.entries(doc.map.tune || {})) {
    if (id === '_about') continue;
    for (const [name, t] of Object.entries(layers)) {
      const [em, nth] = name.split('#');   // green-orbs-down-boss-centre: a pack can name two layers alike; 'Name#1' is the second one
      const L = doc.effects[id] && doc.effects[id].layers.filter(l => l.emitter === em)[nth === undefined ? 0 : +nth];
      if (!L) throw new Error('fx: tune names no layer ' + id + '/' + name);
      for (const key of Object.keys(t)) {
        if (key === 'size' || key === 'rate') {
          if (!Array.isArray(L[key])) throw new Error('fx: tune ' + key + ' needs a [min, max] on ' + id + '/' + name);
          L[key] = L[key].map(v => v * t[key]);
        } else if (key === 'smooth') L.nearest = !t.smooth;
        else if (key === 'tex') {
          if (typeof L.tex !== 'string' || typeof t.tex !== 'string') throw new Error('fx: tune tex needs a file name on ' + id + '/' + name);
          L.tex = t.tex;
        }
        else if (key === 'color') {   // red-flat-teardrop: the layer's own flat colour (rgb), its alpha kept
          if (!L.color || !Array.isArray(L.color.color) || !Array.isArray(t.color) || t.color.length !== 3) throw new Error('fx: tune color needs [r, g, b] and a flat colour on ' + id + '/' + name);
          L.color.color = [...t.color, L.color.color[3]];
        }
        else if (key === 'fade') {
          if (L.colorOverLife) throw new Error('fx: ' + id + '/' + name + ' already fades; tune would replace the pack curve');
          L.colorOverLife = {alpha: t.fade};
        } else throw new Error('fx: unknown tune key ' + key + ' on ' + id + '/' + name);
      }
    }
  }
  return doc;
}
