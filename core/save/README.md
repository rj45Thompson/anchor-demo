# core/save: a save that cannot stop a game or lose progress

```js
import { createStore } from '../../core/save/save.js';      // puzzle/fight/main.js is the first user
const store = createStore({ ns: 'mygame', version: 2,
  upgrades: { 1: (all) => ({ ...all, cfg: { ...all.cfg, lv: 2 } }) },       // upgrades[n] turns version n into n+1, run in order, once
  legacy: [{ key: 'mygame-best', entry: 'best', read: (raw) => Number(raw) }] });   // an old key: read when the new entry does not exist, never changed or deleted
store.get('cfg', { hu: 1 });  store.set('cfg', v);  store.update('rec', (r) => ..., {});  store.remove('x');  store.names();  store.broken;  store.error;
```
- `get`/`set`/`update`/`remove` never throw. `set` returns false when the value could not be kept on the device (full, blocked); it is still readable until the page closes.
- One key per entry (`sv1:<ns>:e:<name>`): an entry that cannot be read goes in `store.broken`, the others load. A broken entry is copied to `<name>.bad` before it is replaced.
- Versions: the number lives in `sv1:<ns>:v`. Entries without one count as version 0. A step that throws is retried entry by entry; an entry a step drops is kept as `<name>.pre<step>`. Saved by a newer game: readable, the version is not lowered (`store.ahead`).
- Old keys: nobody loses progress because the old key stays exactly as it was, so an older copy of the game still finds it.
- No game words, no family or account data. Names are `A-Z a-z 0-9 _ . -`, up to 60. Storage is injectable (`storage:`) for tests; default `localStorage`, else memory.
- Test: `node core/save/save.test.mjs`.
