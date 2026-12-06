/**
 * GYROFORGE — 2D Smooth Follow Camera with Parallax & Screen Shake
 */
(function initCamera(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class Camera2D {
    /**
     * @param {Object} options
     * @param {number} options.viewWidth
     * @param {number} options.viewHeight
     * @param {number} options.worldWidth
     * @param {number} options.worldHeight
     */
    constructor({ viewWidth, viewHeight, worldWidth, worldHeight }) {
      this.viewWidth = viewWidth;
      this.viewHeight = viewHeight;
      this.worldWidth = worldWidth;
      this.worldHeight = worldHeight;

      this.x = 0;
      this.y = 0;
      this.shakeTime = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;
      this.offsetX = 0;
      this.offsetY = 0;
    }

    setWorldSize(worldWidth, worldHeight) {
      this.worldWidth = worldWidth;
      this.worldHeight = worldHeight;
      this._clamp();
    }

    /**
     * Snaps the camera immediately around a target world coordinate.
     * @param {number} targetX
     * @param {number} targetY
     */
    snapTo(targetX, targetY) {
      this.x = targetX - this.viewWidth * 0.5;
      this.y = targetY - this.viewHeight * 0.5;
      this._clamp();
    }

    /**
     * Smoothly follows a target world coordinate and updates camera shake.
     * @param {number} targetX
     * @param {number} targetY
     * @param {number} dt
     */
    update(targetX, targetY, dt) {
      const desiredX = targetX - this.viewWidth * 0.5;
      const desiredY = targetY - this.viewHeight * 0.5;
      const followRate = 1 - Math.exp(-6.5 * dt);

      this.x += (desiredX - this.x) * followRate;
      this.y += (desiredY - this.y) * followRate;
      this._clamp();

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        const decay = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
        const mag = this.shakeIntensity * decay;
        this.offsetX = (Math.random() * 2 - 1) * mag;
        this.offsetY = (Math.random() * 2 - 1) * mag;
      } else {
        this.offsetX = 0;
        this.offsetY = 0;
      }
    }

    addShake(intensity = 6, duration = 0.22) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeDuration = duration;
      this.shakeTime = duration;
    }

    _clamp() {
      const maxX = Math.max(0, this.worldWidth - this.viewWidth);
      const maxY = Math.max(0, this.worldHeight - this.viewHeight);
      this.x = Math.max(0, Math.min(maxX, this.x));
      this.y = Math.max(0, Math.min(maxY, this.y));
    }

    getRenderPosition() {
      return {
        x: this.x + this.offsetX,
        y: this.y + this.offsetY,
      };
    }
  }

  GYROFORGE.Camera2D = Camera2D;
})(window);
