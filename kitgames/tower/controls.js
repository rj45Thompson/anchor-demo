// One thumb: tap anywhere (or Space) drops the crate.
let sp = false;
export function read(seat, io) { const k = io.keys.has('Space'), hit = io.pointer.pressed || (k && !sp); if (seat === 0) sp = k; return hit ? { drop: true } : null; }
