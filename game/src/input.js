// Pointer and keyboard input for SPROUTSPIRE: hover a column, left-click to mine, right-click to place
// the selected block, 1/2/3 to choose loam, stone or a seed, WASD to walk, R to restart, M to mute.
// Input only records intent; main.js decides what the world makes of it.

export class Input {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.hover = null;
    this.pointer = { x: -1, y: -1 };
    this.keys = new Set();
    this.lastKey = null;

    canvas.addEventListener('pointermove', (event) => this.onMove(event));
    canvas.addEventListener('pointerleave', () => {
      this.hover = null;
      if (this.handlers.onHover) this.handlers.onHover(null);
    });
    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
  }

  /** Canvas-local pixel coordinates from a pointer event. */
  local(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  onMove(event) {
    const p = this.local(event);
    this.pointer = p;
    if (this.handlers.onPointer) this.handlers.onPointer(p);
  }

  onPointerDown(event) {
    event.preventDefault();
    const p = this.local(event);
    this.pointer = p;
    if (this.handlers.onPointer) this.handlers.onPointer(p);
    if (this.handlers.onAction) this.handlers.onAction(event.button === 2 ? 'place' : 'mine', p);
  }

  onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
      this.keys.add(key);
      this.lastKey = key;
    }
    if (this.handlers.onKey) this.handlers.onKey(key, event);
  }

  /** The direction the held keys ask for, as one grid step {dx, dy}; null for none. */
  moveStep() {
    const dirs = {
      w: [-1, -1],
      arrowup: [-1, -1],
      s: [1, 1],
      arrowdown: [1, 1],
      a: [-1, 1],
      arrowleft: [-1, 1],
      d: [1, -1],
      arrowright: [1, -1],
    };
    const held = [...this.keys].filter((k) => dirs[k] !== undefined);
    if (held.length === 0) return null;
    // The most recent direction wins, so a diagonal hold never becomes a stumble.
    const key = held.includes(this.lastKey) ? this.lastKey : held[held.length - 1];
    const [dx, dy] = dirs[key];
    return { dx, dy };
  }
}
