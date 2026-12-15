// lobby-town: the town buildings that come in two qualities. town/<name>.glb is the light one every phone loads; town/hd/<name>.glb is the
// richer one for High (about three times the triangles, 2048 textures). Same CC0 Meshy community models, credits.json "town".
export const HD = ['gate', 'inn', 'potion', 'gamer', 'tavern', 'townhouse'];
export function townUrl(detail, path) {
  const m = /^town\/(\w+)\.glb$/.exec(path);
  return detail === 'high' && m && HD.includes(m[1]) ? 'town/hd/' + m[1] + '.glb' : path;
}
