// Sunset Derby — keyboard and mouse input.
// One object owns every listener so the game loop only reads plain state:
// which keys are held, which were just pressed, and where the mouse aims.

import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'Space', 'KeyX', 'ShiftLeft', 'ShiftRight',
  'KeyP', 'Escape', 'Enter', 'KeyR', 'KeyM',
]);

export function createInput(canvas) {
  const input = {
    held: new Set(),
    // Keys pressed since the last consume, for one-shot actions.
    pressed: new Set(),
    mouse: {
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT / 2,
      inside: false,
      // Edges consumed by the game loop.
      leftClicked: false,
      rightClicked: false,
    },

    isDown(code) {
      return this.held.has(code);
    },

    // True once for the keypress that set it, then clears it.
    consumePressed(code) {
      if (this.pressed.has(code)) {
        this.pressed.delete(code);
        return true;
      }
      return false;
    },

    // Movement direction from WASD or the arrow keys, normalised.
    moveDirection() {
      let x = 0;
      let y = 0;
      if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
      if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
      if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
      if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },

    isSprinting() {
      return this.isDown('ShiftLeft') || this.isDown('ShiftRight');
    },

    isChargingShot() {
      return this.isDown('Space');
    },

    // Mouse position translated into canvas pixels.
    mouseInCanvas(event) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
      };
    },
  };

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.held.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = input.mouseInCanvas(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    input.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = input.mouseInCanvas(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    if (event.button === 0) input.mouse.leftClicked = true;
    if (event.button === 2) input.mouse.rightClicked = true;
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  return input;
}
