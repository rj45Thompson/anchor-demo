// fxscale.js - how much larger an effect is drawn so it keeps its size on screen (FX_UC.md UC-FX1 step 3). No 3D library, so the
// unit tests can run it. Effects are authored in squares; a frame that shows many squares across a small screen draws each one
// small, and a splash that is 100 px on a desktop was 20 px on a phone (measured 12-15, phone landscape).
export const REF_PX = 40, MAX_SCALE = 1.7;      // AUTHORED: pixels a square has on a 1440 px desktop frame; the most an effect grows

/** UC-FX1 step 3: the factor for effects born while a square is `pxPerSquare` pixels wide on screen: 1 at REF_PX or more, growing as
 *  the square shrinks, never past MAX_SCALE. */
export function effectScale(pxPerSquare) {
  if (!(pxPerSquare > 0) || !Number.isFinite(pxPerSquare)) throw new RangeError('effectScale: a square is ' + pxPerSquare + ' px wide');
  return Math.min(MAX_SCALE, Math.max(1, REF_PX / pxPerSquare));
}
