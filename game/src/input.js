// Gobble Dash — keyboard and mouse input.
// One clear job: turn raw events into game intents, and track clickable
// buttons drawn on the canvas (rectangles in logical coordinates).
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since last poll, consumed once
    this.clicks = [];         // {x, y} logical canvas coords, consumed once
    this.buttons = [];        // {id, x, y, w, h} registered each frame
    this.onFirstGesture = null;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      this._gesture();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      this.clicks.push({ x, y });
      this._gesture();
    });
  }

  _gesture() {
    if (this.onFirstGesture) {
      const fn = this.onFirstGesture;
      this.onFirstGesture = null;
      fn();
    }
  }

  // Register a clickable rectangle for this frame (call every render).
  button(id, x, y, w, h) {
    this.buttons.push({ id, x, y, w, h });
  }

  clickedButton(id) {
    for (const c of this.clicks) {
      for (const b of this.buttons) {
        if (b.id === id && c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
          return true;
        }
      }
    }
    return false;
  }

  clickedAnywhere() {
    return this.clicks.length > 0;
  }

  // True once per physical press.
  wasPressed(...codes) {
    for (const c of codes) if (this.pressed.has(c)) return true;
    return false;
  }

  isDown(...codes) {
    for (const c of codes) if (this.keys.has(c)) return true;
    return false;
  }

  // Clear per-frame state; call at the end of each update.
  endFrame() {
    this.pressed.clear();
    this.clicks.length = 0;
    this.buttons.length = 0;
  }
}
