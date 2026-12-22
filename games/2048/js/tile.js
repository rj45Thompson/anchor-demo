function Tile(position, value, life) {
  this.x                = position.x;
  this.y                = position.y;
  this.value            = value || 2;
  this.life             = this.value < 0 ? (life || 6) : 0; // a boulder crumbles after this many moves

  this.previousPosition = null;
  this.mergedFrom       = null; // Tracks tiles that merged together
}

Tile.prototype.savePosition = function () {
  this.previousPosition = { x: this.x, y: this.y };
};

Tile.prototype.updatePosition = function (position) {
  this.x = position.x;
  this.y = position.y;
};

Tile.prototype.serialize = function () {
  return {
    position: {
      x: this.x,
      y: this.y
    },
    value: this.value,
    life: this.life
  };
};
