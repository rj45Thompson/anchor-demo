// The Puzzle room: the arcade's fourth room (RJ 12-21 "a PUZZLE ROOM in the arcade lobby: bright, cute voxel look"): a light floor, pastel walls,
// the puzzle cabinets with space between them and a wall of posters. Same pattern as the Quake room (quakeroom.js): the room is the hall's code with
// this list (places.js picks it when the page says window.ARCADE_ROOM = 'puzzle'), reached through a door frame at the front middle of the hall.
// Air hockey is NOT here (it goes to the party zone). No import of three: node tests load places.js, which loads this.
import {CABINETS} from './room.js';

// the cabinets are the arcade's own rows (room.js), so their links, titles and cards stay one thing. Word Wheel joined on 12-21.
export const PUZZLE_IDS = ['popstack', 'gembrawl', 'wordwheel'];
export const PUZZLE_ROOM = CABINETS.filter((c) => PUZZLE_IDS.includes(c.id));
// the Camera room (12-22): the hall was full at 11 + 11 machines, so the four camera games stand in a room of their own, same shell as this one
// THE CAMERA ROOM (12-29): a beach like Saltwater Slam's (party/dressbeach.js + partyroom.js), every game that really opens the camera in play stands here.
// ADD A GAME = ONE LINE: put its cabinet id (a cabinet of room.js) in CAMERA_IDS below. It takes the first free place of the arc and one COMING SOON crate goes away.
// (The first id is the big one in the middle; air hockey is a table, keep it first after it. Six places are free now: CAMERA_SLOTS minus the games on the arc.)
// Left out on purpose: Guitar (a page of its own, not an arcade cabinet), Juke Box Legend (microphone only), Doom Mods (no camera), Boss Ripper and the rest (touch and keys).
export const CAMERA_IDS = ['whomp', 'airhockey', 'grabnight', 'rimriot', 'ringroll', 'severance'];
export const CAMERA_DARK = ['severance'];        // Don't Move (horror) has a dark corner of its own, away from the children's games; it also stays in the hall
export const CAMERA_ALSO_HALL = ['severance'];   // these cabinets stand in the hall as well; Rim Riot, Ring Roll and Air Hockey also stand in the Party Room
export const CAMERA_SLOTS = 10;                  // free places on the arc, besides the dark corner (places.js ARC)
export const CAMERA_ROOM = CAMERA_IDS.map((id) => CABINETS.find((c) => c.id === id)).filter(Boolean);
export const CAMERA_SOON = Math.max(0, CAMERA_SLOTS - CAMERA_ROOM.filter((c) => c.id !== CAMERA_IDS[0] && !CAMERA_DARK.includes(c.id)).length);   // the COMING SOON crates
export const CAMERA_BOARD = ['CAMERA ROOM', 'Stand up, prop your phone, move', 'Walk up to a cabinet', 'Your hands are the controller'];
export const CAMERA_POSTERS = [
  {file: 'whomp', x: -4.0, y: 4.8, z: -6.55, yaw: 0, w: 2.8}, {file: 'grabnight', x: 4.0, y: 4.8, z: -6.55, yaw: 0, w: 2.8},
];
// the Party Room (12-23): the beach festival of the party games, with the party cabinets. Party Games is the big one in the middle (the first id)
export const PARTY_IDS = ['partygames', 'airhockey', 'wobbletower', 'rimriot', 'ringroll', 'volley', 'hurdle', 'coinrain'];
export const PARTY_ROOM = PARTY_IDS.map((id) => CABINETS.find((c) => c.id === id)).filter(Boolean);
export const PARTY_BOARD = ['PARTY ROOM', 'Beach games for up to four', 'Walk up to a cabinet', 'Party Games is the big one'];
export const PUZZLE_NEON = {PINK: '#ff2f8a', CYAN: '#5fd4ff', GOLD: '#ffc93d', VIO: '#a98bff'};   // candy tubes on pastel walls
export const PUZZLE_BOARD = ['PUZZLE ROOM', 'Swap, drop, chain, win', 'Walk up to a cabinet', 'Posters: the games'];
export const PASTEL = {floor: '#9fe3d0', wall: '#e98cc4', skirt: '#ffb3d9'};
export const BEACH = {floor: '#f0d49a', wall: '#6fcdf0', skirt: '#ffd36b'};   // the Party Room: sand, sky, bunting yellow   // flat bright colours

// the poster wall: real pictures of the games (thumbs/), each a flat quad in a candy frame. {file, x, y, z, yaw, w}
export const POSTERS = [
  {file: 'wordwheel', x: 0, y: 5.2, z: -6.55, yaw: 0, w: 2.8}, {file: 'popstack', x: -7.0, y: 4.5, z: -6.55, yaw: 0, w: 2.8}, {file: 'gembrawl', x: 7.0, y: 4.5, z: -6.55, yaw: 0, w: 2.8},
  {file: 'popstack-menu', x: -10.5, y: 3.4, z: -2.2, yaw: Math.PI / 2, w: 2.4}, {file: 'gembrawl-menu', x: 10.5, y: 3.4, z: -2.2, yaw: -Math.PI / 2, w: 2.4},
];
// the Tripo pieces already in the site: the fighters and gems of the games themselves (puzzle/shared/models/). file (no .glb), height, x, z, yaw
export const PIECES = [
  ['../puzzle/shared/models/fighter-bunny', 2.0, -7.6, -4.4, 0.45], ['../puzzle/shared/models/fighter-foxcat', 2.0, 7.6, -4.4, -0.45],
  ['../puzzle/shared/models/fighter-bear', 1.5, -9.0, 4.6, 1.2], ['../puzzle/shared/models/fighter-frog', 1.3, 9.0, 4.6, -1.2],
  ['../puzzle/shared/models/gem-red', 0.9, -9.2, 0.8, 0.5], ['../puzzle/shared/models/gem-blue', 0.9, 9.2, 0.8, 0.2],
  ['../puzzle/shared/models/gem-green', 0.7, -8.7, 2.7, 0.9], ['../puzzle/shared/models/gem-yellow', 0.7, 8.7, 2.7, 0.3],
  ['../puzzle/shared/models/gem-purple', 0.8, -4.9, -5.6, 0.6], ['../puzzle/shared/models/gem-yellow', 0.8, 4.9, -5.6, 0.1],
];

export function dressPuzzle({T, live, posters = POSTERS}) {
  const frame = new T.MeshStandardMaterial({color: 0xffffff, roughness: 0.5, metalness: 0.0});
  const tl = new T.TextureLoader();
  for (const p of posters) {
    const h = p.w / 1.6, g = new T.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; live.add(g);
    const pic = new T.Mesh(new T.PlaneGeometry(p.w, h), new T.MeshBasicMaterial({color: 0xeeeeee}));
    tl.load(new URL('../thumbs/' + p.file + '.jpg', import.meta.url).href, (t) => { t.colorSpace = T.SRGBColorSpace; pic.material.map = t; pic.material.color.set(0xffffff); pic.material.needsUpdate = true; });
    pic.position.z = 0.06; g.add(pic);
    for (const [w, hh, x, y] of [[p.w + 0.3, 0.15, 0, h / 2 + 0.07], [p.w + 0.3, 0.15, 0, -h / 2 - 0.07], [0.15, h, -p.w / 2 - 0.07, 0], [0.15, h, p.w / 2 + 0.07, 0]]) {
      const b = new T.Mesh(new T.BoxGeometry(w, hh, 0.14), frame); b.position.set(x, y, 0.05); g.add(b);
    }
  }
  if (posters === CAMERA_POSTERS) {   // Ring Roll and Rim Riot moved to the Party Room (12-23): a sign says so
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = '#7a4a22'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#fff3d0'; g.font = '900 78px "Space Grotesk", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('RIM RIOT, RING ROLL:', 512, 90, 960); g.fillText('PARTY ROOM', 512, 180, 960);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
    const sg = new T.Mesh(new T.PlaneGeometry(4.4, 1.1), new T.MeshBasicMaterial({map: t})); sg.position.set(-9.2, 1.6, -5.6); sg.rotation.y = 0.5; live.add(sg);
  }
  return null;
}
