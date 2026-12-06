/**
 * GYROFORGE — Modular Input System (Keyboard + Pointer/Touch mapped to Logical Canvas)
 */
(function initInput(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class InputManager {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {number} logicalWidth
     * @param {number} logicalHeight
     */
    constructor(canvas, logicalWidth, logicalHeight) {
      this.canvas = canvas;
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;

      this.keysDown = new Set();
      this.keysJustPressed = new Set();

      this.pointer = {
        active: false,
        justPressed: false,
        x: logicalWidth * 0.5,
        y: logicalHeight * 0.5,
      };

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onBlur = this._handleBlur.bind(this);
      this._onPointerDown = this._handlePointerDown.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerUp = this._handlePointerUp.bind(this);

      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);

      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);
    }

    _handleKeyDown(event) {
      const { code } = event;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        event.preventDefault();
      }
      if (!this.keysDown.has(code)) {
        this.keysJustPressed.add(code);
      }
      this.keysDown.add(code);
    }

    _handleKeyUp(event) {
      if (event.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
        event.preventDefault();
      }
      this.keysDown.delete(event.code);
    }

    _handleBlur() {
      this.keysDown.clear();
      this.keysJustPressed.clear();
      this.pointer.active = false;
      this.pointer.justPressed = false;
    }

    _updatePointerCoords(event) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const normX = (event.clientX - rect.left) / rect.width;
      const normY = (event.clientY - rect.top) / rect.height;

      this.pointer.x = Math.max(0, Math.min(this.logicalWidth, normX * this.logicalWidth));
      this.pointer.y = Math.max(0, Math.min(this.logicalHeight, normY * this.logicalHeight));
    }

    _handlePointerDown(event) {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      this._updatePointerCoords(event);
      this.pointer.active = true;
      this.pointer.justPressed = true;
    }

    _handlePointerMove(event) {
      if (!this.pointer.active) return;
      this._updatePointerCoords(event);
    }

    _handlePointerUp() {
      this.pointer.active = false;
    }

    /**
     * Returns gyroscope outer ring rotation input (-1 for Q/U, +1 for E/O).
     * Isolated from player movement keys.
     * @returns {number}
     */
    getGyroCrankAxis() {
      let dir = 0;
      if (this.keysDown.has('KeyQ') || this.keysDown.has('KeyU')) dir -= 1;
      if (this.keysDown.has('KeyE') || this.keysDown.has('KeyO')) dir += 1;
      return dir;
    }

    /**
     * Returns gyroscope inner ring rotation input (-1 for Z/J, +1 for C/L).
     * Isolated from player movement keys.
     * @returns {number}
     */
    getGyroTrimAxis() {
      let dir = 0;
      if (this.keysDown.has('KeyZ') || this.keysDown.has('KeyJ')) dir -= 1;
      if (this.keysDown.has('KeyC') || this.keysDown.has('KeyL')) dir += 1;
      return dir;
    }

    /**
     * Returns true once per discrete press of any gyroscope control key.
     * @returns {boolean}
     */
    wasGyroActivationJustPressed() {
      return (
        this.keysJustPressed.has('KeyQ') ||
        this.keysJustPressed.has('KeyE') ||
        this.keysJustPressed.has('KeyU') ||
        this.keysJustPressed.has('KeyO') ||
        this.keysJustPressed.has('KeyZ') ||
        this.keysJustPressed.has('KeyC') ||
        this.keysJustPressed.has('KeyJ') ||
        this.keysJustPressed.has('KeyL')
      );
    }

    /**
     * Returns horizontal axis (-1, 0, +1) from A/D and Left/Right Arrow keys.
     * @returns {number}
     */
    getHorizontalAxis() {
      let x = 0;
      if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) x -= 1;
      if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) x += 1;
      return x;
    }

    /**
     * Returns true on the exact frame W, ArrowUp, or Space is pressed.
     * @returns {boolean}
     */
    wasJumpJustPressed() {
      return (
        this.keysJustPressed.has('KeyW') ||
        this.keysJustPressed.has('ArrowUp') ||
        this.keysJustPressed.has('Space')
      );
    }

    /**
     * Returns true while W, ArrowUp, or Space is held down.
     * @returns {boolean}
     */
    isJumpHeld() {
      return (
        this.keysDown.has('KeyW') ||
        this.keysDown.has('ArrowUp') ||
        this.keysDown.has('Space')
      );
    }

    /**
     * Returns normalized 2D movement vector from WASD / Arrow keys.
     * @returns {{ x: number, y: number }}
     */
    getMovementVector() {
      let x = 0;
      let y = 0;

      if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) x -= 1;
      if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) x += 1;
      if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) y -= 1;
      if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) y += 1;

      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }

      return { x, y };
    }

    /**
     * @param {string} code
     * @returns {boolean}
     */
    isKeyDown(code) {
      return this.keysDown.has(code);
    }

    /**
     * @param {string} code
     * @returns {boolean}
     */
    wasKeyJustPressed(code) {
      return this.keysJustPressed.has(code);
    }

    /**
     * @returns {{ active: boolean, justPressed: boolean, x: number, y: number }}
     */
    getPointerState() {
      return { ...this.pointer };
    }

    /**
     * Clears single-frame edge triggers at the end of each update tick.
     */
    endFrame() {
      this.keysJustPressed.clear();
      this.pointer.justPressed = false;
    }

    destroy() {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);

      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
    }
  }

  GYROFORGE.InputManager = InputManager;
})(window);
