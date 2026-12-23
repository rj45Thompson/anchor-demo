// The Party Room's decor (12-23): the beach festival of the party games, loaded only when this room is open (hall.js imports it on demand).
// Placeholder until the party session's light block arrives: a sea band along the back wall, a row of bunting, plank signs.
export async function dressParty({T, live, canvas, HALL}) {
  const w = HALL.x * 2, back = HALL.back;
  const sea = new T.Mesh(new T.PlaneGeometry(w, 3.2), new T.MeshBasicMaterial({color: 0x2fb8cf}));
  sea.position.set(0, 1.9, back + 0.12); live.add(sea);
  const cols = [0xff4d6d, 0xffd23f, 0x3bceac, 0x4cc9f0, 0xf72585];
  for (let i = 0; i < 28; i++) { const f = new T.Mesh(new T.CircleGeometry(0.3, 3), new T.MeshBasicMaterial({color: cols[i % cols.length], side: T.DoubleSide}));
    f.rotation.z = Math.PI; f.position.set(-w / 2 + 0.6 + i * (w - 1.2) / 27, 6.4 - Math.sin(i / 27 * Math.PI) * 0.5, back + 0.3); live.add(f); }
  return (t) => { sea.position.y = 1.9 + Math.sin(t * 0.8) * 0.05; };
}
