window.fakeStorage = {
  _data: {},

  setItem: function (id, val) {
    return this._data[id] = String(val);
  },

  getItem: function (id) {
    return this._data.hasOwnProperty(id) ? this._data[id] : undefined;
  },

  removeItem: function (id) {
    return delete this._data[id];
  },

  clear: function () {
    return this._data = {};
  }
};

function LocalStorageManager() {
  this.bestScoreKey     = "classics.2048.bestScore";
  this.gameStateKey     = "classics.2048.gameState";

  var supported = this.localStorageSupported();
  this.storage = supported ? window.localStorage : window.fakeStorage;
}

LocalStorageManager.prototype.localStorageSupported = function () {
  var testKey = "test";

  try {
    var storage = window.localStorage;
    storage.setItem(testKey, "1");
    storage.removeItem(testKey);
    return true;
  } catch (error) {
    return false;
  }
};

// Best score getters/setters
LocalStorageManager.prototype.getBestScore = function () {
  var best = Number(this.storage.getItem(this.bestScoreKey) || 0);
  return isFinite(best) ? best : 0;   // a broken best score reads as 0
};

LocalStorageManager.prototype.setBestScore = function (score) {
  this.storage.setItem(this.bestScoreKey, score);
};

// Game state getters/setters and clearing
LocalStorageManager.prototype.getGameState = function () {
  var stateJSON = this.storage.getItem(this.gameStateKey);
  if (!stateJSON) return null;
  var state = null;
  try { state = JSON.parse(stateJSON); } catch (error) { state = null; }
  if (!this.validGameState(state)) {
    this.clearGameState();   // a broken saved game is dropped; the best score is left alone
    return null;
  }
  return state;
};

// A saved game must be a 4x4 grid of empty cells or tiles with a numeric value, and a numeric score
LocalStorageManager.prototype.validGameState = function (state) {
  if (!state || typeof state !== "object" || typeof state.score !== "number" || !isFinite(state.score)) return false;
  var grid = state.grid;
  if (!grid || grid.size !== 4 || !Array.isArray(grid.cells) || grid.cells.length !== 4) return false;
  for (var x = 0; x < 4; x++) {
    var row = grid.cells[x];
    if (!Array.isArray(row) || row.length !== 4) return false;
    for (var y = 0; y < 4; y++) {
      var tile = row[y];
      if (tile === null || tile === undefined) continue;
      if (typeof tile !== "object" || typeof tile.value !== "number" || !isFinite(tile.value) ||
          !tile.position || typeof tile.position.x !== "number" || typeof tile.position.y !== "number") return false;
    }
  }
  return true;
};

LocalStorageManager.prototype.setGameState = function (gameState) {
  this.storage.setItem(this.gameStateKey, JSON.stringify(gameState));
};

LocalStorageManager.prototype.clearGameState = function () {
  this.storage.removeItem(this.gameStateKey);
};
