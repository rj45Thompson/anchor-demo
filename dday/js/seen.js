// The films (loading film, newsreel, intro) play once per device; after that the run starts at once. ?film plays them again.
const forced = () => new URLSearchParams(location.search).has('film');
const sitting = new Set();   // also remembered here: a browser may keep nothing
export const seenFilm = (k) => { if (forced()) return false; if (sitting.has(k)) return true; try { return localStorage.getItem('dday-seen-' + k) === '1'; } catch { return false; } };
export const markFilm = (k) => { sitting.add(k); try { localStorage.setItem('dday-seen-' + k, '1'); } catch { /* not kept: the film plays again on the next visit */ } };
