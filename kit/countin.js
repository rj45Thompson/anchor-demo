// 3-2-1-GO: wraps the shared gameui/countin.js (not rewritten). Use: const c = makeCountIn(skip); c.start(); each frame c.tick(dt) / c.draw(g, [{x,y,w,h}])
export { CountIn as makeCountInClass } from '../gameui/countin.js';
import { CountIn } from '../gameui/countin.js';
export const makeCountIn = (skip) => new CountIn(skip);
