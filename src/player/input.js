/**
 * Keyboard + mouse input with pointer-lock and a drag-look fallback
 * (the fallback also keeps the game playable when pointer lock is
 * unavailable, e.g. inside an embedded frame).
 */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mdx = 0;
    this.mdy = 0;
    this.locked = false;
    this.dragLook = false;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.handlers = { break: null, place: null, slot: null, toggleView: null, interact: null, wheel: null };

    this._onKeyDown = (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'KeyV' && this.handlers.toggleView) this.handlers.toggleView();
      if (e.code === 'KeyF' && this.handlers.interact) this.handlers.interact();
      if (e.code.startsWith('Digit')) {
        const n = parseInt(e.code.slice(5), 10);
        if (n >= 1 && n <= 9 && this.handlers.slot) this.handlers.slot(n - 1);
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onBlur = () => this.keys.clear();

    this._onMouseMove = (e) => {
      if (this.locked) {
        this.mdx += e.movementX || 0;
        this.mdy += e.movementY || 0;
      } else if (this.dragging) {
        this.mdx += e.clientX - this.lastX;
        this.mdy += e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    };

    this._onMouseDown = (e) => {
      if (e.button === 0 || e.button === 2) {
        if (!this.locked) {
          this.requestLock();
          this.dragging = true;
          this.lastX = e.clientX;
          this.lastY = e.clientY;
          return;
        }
        if (e.button === 0 && this.handlers.break) this.handlers.break();
        if (e.button === 2 && this.handlers.place) this.handlers.place();
      }
    };

    this._onMouseUp = () => {
      this.dragging = false;
    };

    this._onWheel = (e) => {
      e.preventDefault();
      if (this.handlers.wheel) this.handlers.wheel(Math.sign(e.deltaY));
    };

    this._onContext = (e) => e.preventDefault();
    this._onPointerLockChange = () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (this.locked) this.dragLook = false;
    };
    this._onPointerLockError = () => {
      this.locked = false;
      this.dragLook = true;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('contextmenu', this._onContext);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('pointerlockerror', this._onPointerLockError);
    canvas.addEventListener('mousedown', this._onMouseDown);
    canvas.addEventListener('wheel', this._onWheel, { passive: false });
  }

  requestLock() {
    // Ask for pointer lock just after the initiating event finishes dispatching.
    // Requesting it synchronously inside the click handler leaves Chromium
    // holding the lock request open, which stalls the initiating action and can
    // block the first frame from rendering.
    setTimeout(() => {
      if (this.locked) return;
      try {
        const p = this.canvas.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(() => { this.dragLook = true; });
      } catch (err) {
        this.dragLook = true;
      }
    }, 0);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  takeMouse() {
    const dx = this.mdx;
    const dy = this.mdy;
    this.mdx = 0;
    this.mdy = 0;
    return [dx, dy];
  }

  clearMouse() {
    this.mdx = 0;
    this.mdy = 0;
  }
}
