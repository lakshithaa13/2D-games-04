/**
 * GYROFORGE — Dynamic Steampunk Wind Simulation System
 */
(function initWind(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class WindSystem {
    constructor() {
      this.maxStrength = 0.65;
      this.reset(0.65);
    }

    /**
     * Resets wind state for a chamber with a chamber-specific max wind intensity.
     * @param {number} [maxStrength=0.65]
     */
    reset(maxStrength = 0.65) {
      this.maxStrength = Math.max(0.2, Math.min(1, maxStrength));
      this.direction = 1;
      this.strength = 0.18;
      this.targetDirection = 1;
      this.targetStrength = Math.min(this.maxStrength, 0.32);
      this.cycleTimer = 4.5;
      this.gustPhase = 0;
    }

    /**
     * Smoothly transitions wind direction and intensity over time.
     * @param {number} dt
     */
    update(dt) {
      if (dt <= 0) return;

      this.gustPhase += dt * 1.9;
      this.cycleTimer -= dt;

      if (this.cycleTimer <= 0) {
        this._pickNextCondition();
      }

      // Smooth exponential interpolation between wind states
      const dirRate = 1 - Math.exp(-0.9 * dt);
      const strRate = 1 - Math.exp(-0.75 * dt);

      this.direction += (this.targetDirection - this.direction) * dirRate;
      this.strength += (this.targetStrength - this.strength) * strRate;
    }

    _pickNextCondition() {
      this.cycleTimer = 5.5 + Math.random() * 4.5;

      // 70% chance to shift/reverse direction on a new wind cycle
      if (Math.random() < 0.7) {
        this.targetDirection = this.targetDirection >= 0 ? -1 : 1;
      }

      const roll = Math.random();
      if (roll < 0.22) {
        // Calm lull
        this.targetStrength = 0.06 + Math.random() * 0.12;
      } else if (roll < 0.62) {
        // Steady forge breeze
        this.targetStrength = Math.min(this.maxStrength, 0.28 + Math.random() * 0.25);
      } else {
        // Strong turbine gust / gale
        this.targetStrength = Math.min(this.maxStrength, 0.58 + Math.random() * 0.37);
      }
    }

    /**
     * Returns instantaneous wind force in [-1, +1] including subtle gust pulsing.
     */
    getSignedForce() {
      const gustRipple = 1 + Math.sin(this.gustPhase) * 0.12;
      return Math.max(-1, Math.min(1, this.direction * this.strength * gustRipple));
    }

    getSnapshot() {
      const signedForce = this.getSignedForce();
      const absStrength = Math.min(1, Math.abs(signedForce));
      const percent = Math.round(absStrength * 100);
      const dirSign = Math.abs(this.direction) < 0.15 || percent < 10 ? 0 : this.direction > 0 ? 1 : -1;
      const label = percent >= 60 ? 'GALE' : percent >= 25 ? 'BREEZE' : 'CALM';

      return {
        direction: this.direction,
        dirSign,
        strength: this.strength,
        signedForce,
        percent,
        label,
      };
    }
  }

  GYROFORGE.WindSystem = WindSystem;
})(window);
