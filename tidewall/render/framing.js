// framing.js - camera framing rules that need no 3D library, so the unit tests can run them (camera.js applies them).
// AUTHORED (POLISH_UC.md UC-PL3 steps 2 and 4): a second ship joins the lone gunner's frame while it asks for at most SECOND_IN
// times the distance of the frame without it, and leaves only past SECOND_OUT (the gap stops the camera pumping at the limit)
export const SECOND_IN = 1.2, SECOND_OUT = 1.35;

/** UC-PL3 steps 2 and 4: is the optional target framed? tight, wide: camera distances without and with it; was: framed now. */
export const keepsSecond = (tight, wide, was) => wide <= tight * (was ? SECOND_OUT : SECOND_IN);
