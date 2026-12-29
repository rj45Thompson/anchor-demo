// A broken saved game or best score must never stop the board from building.   node games/2048/save.test.cjs
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const srcs = [...html.matchAll(/src="(js\/[^"]+)"/g)].map(m => m[1]).filter(s => !/application/.test(s));
const GS = 'classics.2048.gameState', BS = 'classics.2048.bestScore';
function boot(store) {
  const ls = { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const el = () => ({ classList: { add() {}, remove() {} }, appendChild() {}, textContent: '', innerHTML: '', addEventListener() {}, querySelector: () => el(), getElementsByClassName: () => [el()], style: {}, firstChild: null, removeChild() {}, setAttribute() {} });
  const doc = { querySelector: () => el(), getElementsByClassName: () => [el()], addEventListener() {}, createElement: el, body: el() };
  const ctx = { setTimeout: () => 0, console, window: { localStorage: ls, requestAnimationFrame: f => f(), navigator: { msPointerEnabled: false }, document: doc }, document: doc, localStorage: ls, navigator: { msPointerEnabled: false }, requestAnimationFrame: f => f() };
  vm.createContext(ctx);
  for (const s of srcs) vm.runInContext(fs.readFileSync(path.join(__dirname, s), 'utf8'), ctx, { filename: s });
  vm.runInContext('var gm = new GameManager(4, KeyboardInputManager, HTMLActuator, LocalStorageManager)', ctx);
  ctxOf = ctx; return vm.runInContext('gm', ctx);
}
let ctxOf;
const tile = (x, y, value) => ({ position: { x, y }, value });
const cells = () => [0, 1, 2, 3].map(() => [null, null, null, null]);
const good = () => { const c = cells(); c[1][2] = tile(1, 2, 8); c[3][0] = tile(3, 0, 2); return { grid: { size: 4, cells: c }, score: 40, over: false, won: false, keepPlaying: false, moves: 5 }; };
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const broken = (name, saved, best) => t('broken save, board still builds fresh: ' + name, () => {
  const store = { [BS]: best === undefined ? '120' : best, [GS]: typeof saved === 'string' ? saved : JSON.stringify(saved) };
  const gm = boot(store);
  assert.equal(gm.score, 0); assert.equal(gm.grid.size, 4);
  assert.equal(gm.grid.cells.flat().filter(Boolean).length, 2, 'a fresh game has two start tiles');
  assert.equal(JSON.parse(store[GS]).score, 0, 'the broken save was replaced by the fresh game');   // setup() re-saves after clearing
  if (best === undefined) assert.equal(store[BS], '120', 'best score untouched');
});
broken('truncated json', '{"grid":'); broken('not json', 'not json'); broken('empty object', '{}'); broken('array', '[1,2]');
broken('3x3 grid', Object.assign(good(), { grid: { size: 3, cells: [[null, null, null], [null, null, null], [null, null, null]] } }));
broken('grid size 4 but 3 rows', Object.assign(good(), { grid: { size: 4, cells: cells().slice(0, 3) } }));
broken('a cell that is a string', (() => { const g = good(); g.grid.cells[0][0] = 'x'; return g; })());
broken('a cell that is a number', (() => { const g = good(); g.grid.cells[0][0] = 4; return g; })());
broken('missing score', (() => { const g = good(); delete g.score; return g; })());
broken('NaN score (stored as null)', '{"grid":' + JSON.stringify(good().grid) + ',"score":null}');
broken('string score', Object.assign(good(), { score: '40' }));
t('a broken best score reads as 0 and does not stop the board', () => {
  for (const bad of ['abc', 'NaN', '{}', 'Infinity']) { const gm = boot({ [BS]: bad }); assert.equal(gm.storageManager.getBestScore(), 0, bad); }
});
t('a broken game state leaves a good best score alone', () => { const store = { [BS]: '512', [GS]: 'not json' }; const gm = boot(store); assert.equal(gm.storageManager.getBestScore(), 512); });
t('a good save still loads', () => {
  const store = { [BS]: '120', [GS]: JSON.stringify(good()) };
  const gm = boot(store);
  assert.equal(gm.score, 40); assert.equal(gm.moves, 5);
  assert.equal(gm.grid.cells[1][2].value, 8); assert.equal(gm.grid.cells[3][0].value, 2);
  assert.equal(gm.grid.cells.flat().filter(Boolean).length, 2);
  assert.equal(gm.storageManager.getBestScore(), 120);
});
t('no save starts a fresh game', () => { const gm = boot({}); assert.equal(gm.score, 0); assert.equal(gm.grid.cells.flat().filter(Boolean).length, 2); });
t('a full board with a boulder and no pair is over (the boulder only crumbles on a move, so it must not keep the game alive)', () => {
  const gm = boot({});
  const body = `(function () { var g = new Grid(4); var v = [[2,4,2,4],[4,2,4,2],[2,4,2,4],[4,2,4,-1]];
    for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) g.insertTile(v[y][x] < 0 ? new Tile({x:x,y:y}, -1, 6) : new Tile({x:x,y:y}, v[y][x])); gm.grid = g; return gm.movesAvailable(); })()`;
  assert.equal(vm.runInContext(body, ctxOf), false);
  const body2 = body.replace('[4,2,4,-1]', '[4,2,4,-1]').replace('[2,4,2,4],[4,2,4,2],[2,4,2,4]', '[2,4,2,4],[4,2,4,2],[2,2,2,4]');
  assert.equal(vm.runInContext(body2, ctxOf), true, 'a pair next to each other still counts');
});
console.log('2048 save: ' + n + ' passed');
