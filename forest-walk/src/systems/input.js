// Keyboard (WASD / arrows) and a floating touch joystick on the left half
// of the screen. The joystick appears where the thumb lands and vanishes on
// release; it is the only interface element in the game.

const DEAD_ZONE = 0.12;
const RADIUS = 56; // px of travel for full speed

export class Input {
  constructor(dom) {
    this.keys = new Set();
    this.vec = { x: 0, y: 0 };
    this.touch = null; // { id, ox, oy, x, y }
    this._buildJoystick();

    window.addEventListener('keydown', (e) => {
      if (KEYMAP[e.code]) { this.keys.add(e.code); e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this._end(); });

    const opts = { passive: false };
    dom.addEventListener('touchstart', (e) => this._onStart(e), opts);
    dom.addEventListener('touchmove', (e) => this._onMove(e), opts);
    dom.addEventListener('touchend', (e) => this._onEnd(e), opts);
    dom.addEventListener('touchcancel', (e) => this._onEnd(e), opts);
    // block page gestures, pinch zoom, double-tap zoom and context menus
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'selectstart', 'dblclick']) {
      document.addEventListener(ev, (e) => e.preventDefault(), opts);
    }
    document.addEventListener('touchmove', (e) => e.preventDefault(), opts);
  }

  _buildJoystick() {
    const base = document.createElement('div');
    base.className = 'joy-base';
    const knob = document.createElement('div');
    knob.className = 'joy-knob';
    base.appendChild(knob);
    document.body.appendChild(base);
    this.base = base;
    this.knob = knob;
  }

  _onStart(e) {
    e.preventDefault();
    if (this.touch) return;
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth / 2) {
        this.touch = { id: t.identifier, ox: t.clientX, oy: t.clientY, x: t.clientX, y: t.clientY };
        this.base.style.transform = `translate(${t.clientX}px, ${t.clientY}px)`;
        this.knob.style.transform = 'translate(-50%, -50%)';
        this.base.classList.add('on');
        break;
      }
    }
  }

  _onMove(e) {
    e.preventDefault();
    if (!this.touch) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== this.touch.id) continue;
      this.touch.x = t.clientX;
      this.touch.y = t.clientY;
      let dx = t.clientX - this.touch.ox, dy = t.clientY - this.touch.oy;
      const d = Math.hypot(dx, dy);
      if (d > RADIUS) { dx *= RADIUS / d; dy *= RADIUS / d; }
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }
  }

  _onEnd(e) {
    if (!this.touch) return;
    for (const t of e.changedTouches) if (t.identifier === this.touch.id) this._end();
  }

  _end() {
    this.touch = null;
    this.base.classList.remove('on');
  }

  /** Returns {x, y}: x = right, y = forward, magnitude <= 1. */
  read() {
    let x = 0, y = 0;
    for (const k of this.keys) { x += KEYMAP[k][0]; y += KEYMAP[k][1]; }
    const kl = Math.hypot(x, y);
    if (kl > 0) { x /= kl; y /= kl; }   // diagonal is never faster
    if (this.touch) {
      const dx = (this.touch.x - this.touch.ox) / RADIUS;
      const dy = -(this.touch.y - this.touch.oy) / RADIUS;
      let m = Math.hypot(dx, dy);
      if (m > DEAD_ZONE) {
        const s = Math.min(1, (m - DEAD_ZONE) / (1 - DEAD_ZONE)) / m;
        x = dx * s; y = dy * s;
      }
    }
    this.vec.x = x;
    this.vec.y = y;
    return this.vec;
  }
}

const KEYMAP = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
