// Wait till the browser is ready to render the game (avoids glitches)
window.cairnBoot = function () { if (!window.game2048) window.game2048 = new GameManager(4, KeyboardInputManager, HTMLActuator, LocalStorageManager); };
// challenge-ui.js (a module) seeds the game and then boots it; if it cannot load, boot plain after 3 s
setTimeout(function () { window.cairnBoot(); }, 3000);
