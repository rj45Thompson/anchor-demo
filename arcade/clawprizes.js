// THE ONE SWAP POINT for the claw prizes (BURNDOWN 28e/28f). Eight slots plus the secret shiny one. Tripo models drop in later by naming
// a path under arcade/decor/ in `model` (the .glb, plus a same-named .png picture of it that the 2D popup draws: tripo-out/lobby/*.glb rendered by the Tripo-to-PNG step in LOBBY.md); null draws a plain coloured token with the name.
// weight 1 (feather) to 5 (brick): a heavier prize needs a tighter grip (claw.js shifts the sweet-spot band by it).
export const PRIZES = [
  {id: 'bear', name: 'BEAR', weight: 2, model: 'prize-bear.glb', color: '#b8793f'},
  {id: 'robot', name: 'ROBOT', weight: 5, model: 'prize-robot.glb', color: '#7fd0e0'},
  {id: 'duck', name: 'DUCK', weight: 1, model: 'prize-duck.glb', color: '#f2d24a'},
  {id: 'rocket', name: 'ROCKET', weight: 4, model: 'prize-rocket.glb', color: '#e5564a'},
  {id: 'dino', name: 'DINO', weight: 3, model: 'prize-dino.glb', color: '#78d6c0'},
  {id: 'cat', name: 'CAT', weight: 2, model: 'prize-cat.glb', color: '#f0a050'},
  {id: 'pizza', name: 'PIZZA', weight: 1, model: 'prize-pizza.glb', color: '#e8c060'},
  {id: 'ghost', name: 'GHOST', weight: 3, model: 'prize-ghost.glb', color: '#e8e8f0'},
];
// the ninth: shiny and rare (claw.js decides the odds); winning it saves an unlock on this device
export const SECRET = {id: 'secret-prize', name: 'SECRET STAR', weight: 3, model: 'secret-prize.glb', color: '#ffffff', shiny: true};
