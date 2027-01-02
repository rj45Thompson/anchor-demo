// arcade/choose/: the list as a page of its own. One tap opens the game; WALK THERE puts you in front of its machine in the lobby.
import {createChooser} from './chooser.js';
import {ARCADE, played} from './catalog.js';
const lobby = new URL('index.html', ARCADE);
const chooser = createChooser({
  closeText: 'THE LOBBY',
  onPlay(g) { played(g.id); location.assign(new URL(g.url, ARCADE).href); },
  onWalk(g) { const u = new URL(lobby); u.searchParams.set('machine', g.id); location.assign(u.href); },
  onClose() { location.assign(lobby.href); },
});
chooser.open();
document.getElementById('plain').remove();
addEventListener('pageshow', (e) => { if (e.persisted) { chooser.open(); } });   // back from a game
