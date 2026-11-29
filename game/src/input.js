// input.js — keyboard state for both players, plus the shot autopilot hook.
// The world never reads keys directly: it reads a plain input object
// { left, right, up, down, jab, heavy, special } per player, so the live
// keyboard and the scripted screenshot autopilot speak the same language.

export const KEYMAP = {
  p1: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', jab: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jab: 'Comma', heavy: 'Period', special: 'Slash' },
};

const GAME_KEYS = new Set([
  ...Object.values(KEYMAP.p1), ...Object.values(KEYMAP.p2),
  'Enter', 'KeyR', 'KeyP', 'Escape', 'Space',
]);

export class Keyboard {
  constructor() {
    this.pressed = new Set();
    this.justPressed = new Set();
    this.onKeyDown = (e) => {
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (!e.repeat) this.justPressed.add(e.code);
      this.pressed.add(e.code);
    };
    this.onKeyUp = (e) => this.pressed.delete(e.code);
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  // Call once per frame after the world has read the input.
  endFrame() {
    this.justPressed.clear();
  }

  held(code) {
    return this.pressed.has(code);
  }

  tapped(code) {
    return this.justPressed.has(code);
  }

  playerInput(which) {
    const map = KEYMAP[which];
    return {
      left: this.held(map.left),
      right: this.held(map.right),
      up: this.held(map.up),
      down: this.held(map.down),
      jab: this.tapped(map.jab),
      heavy: this.tapped(map.heavy),
      special: this.tapped(map.special),
    };
  }

  anyConfirm() {
    return this.tapped('Enter') || this.tapped('Space');
  }
}

// An empty input: no keys held, nothing tapped.
export function emptyInput() {
  return { left: false, right: false, up: false, down: false, jab: false, heavy: false, special: false };
}
