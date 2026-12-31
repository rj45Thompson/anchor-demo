// The arcade's working machines: cabinets of their own (Tripo models in play3d/models/) standing on the hall's floor. ready: false keeps one out of the hall.
// h: height in the hall, metres; x, z, yaw: where it stands; r: how close a walker may come to its middle.
export const MACHINES3D = [
  {id: 'claw', ready: true, title: 'CLAW MACHINE', about: 'free · grab a prize', sub: 'GRAB A PRIZE', color: 0xff5ad0, url: './play3d/claw/', model: 'claw-cabinet', h: 2.75, x: -6.0, z: 0.1, yaw: 0.22, r: 0.95},
  {id: 'hoops', ready: true, tabLeft: true, title: 'HOOPS', about: 'free · 45 seconds, sink all you can', sub: 'SHOOT HOOPS', color: 0xff7a2f, url: './play3d/hoops/', model: 'hoops-cabinet', h: 2.9, x: 6.1, z: -0.2, yaw: -0.22, r: 1.15},
  {id: 'skee', ready: true, tabLeft: true, title: 'SKEE BALL', about: 'free · nine balls', sub: 'ROLL FOR 100', color: 0xa855f7, url: './play3d/skee/', model: 'skee-cabinet', h: 2.0, x: 10.7, z: 0.5, yaw: -0.3, r: 1.3},
  {id: 'whack', ready: true, title: 'MOLE BONK', about: 'free · 40 seconds', sub: 'TAP THE MOLES', color: 0x84cc16, url: './play3d/whack/', model: 'whack-cabinet', h: 2.3, x: -10.5, z: 0.4, yaw: 0.28, r: 1.05},
].filter((m) => m.ready).map((m) => ({...m, released: '2026-12-17', keepEsc: true, machine: true}));
